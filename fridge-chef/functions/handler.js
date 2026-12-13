'use strict';
/* /api/ask 요청 처리. 프롬프트는 항상 서버가 만들고, 브라우저는 재료·끼니·사진 같은 값만 보낸다. */

const MAX_EXCLUDE = 60;
const MAX_TEXT = 40;
const MAX_SUMMARY = 120;
const MAX_MISSING = 5;
const MAX_IMAGES = 3;
const MAX_IMAGE_CHARS = 2 * 1024 * 1024;   // base64 글자 수, 약 1.5MB 사진
const DAY_MS = 24 * 60 * 60 * 1000;

function badRequest(message) {
  return Object.assign(new Error(message), { code: 'bad_request' });
}

function shortTexts(value, maxItems, maxChars) {
  if (value == null) return [];
  if (!Array.isArray(value)) throw badRequest('목록 형식이 올바르지 않습니다.');
  return value
    .filter((v) => typeof v === 'string')
    .map((v) => v.trim().replace(/\s+/g, ' ').slice(0, maxChars))
    .filter(Boolean)
    .slice(0, maxItems);
}

function readIngredients(logic, value) {
  if (!Array.isArray(value)) throw badRequest('재료 목록이 필요합니다.');
  const names = logic.parseIngredients(value.filter((v) => typeof v === 'string').join(','), []);
  if (!names.length) throw badRequest('재료를 하나 이상 넣어 주세요.');
  return names;
}

function readMeal(logic, value) {
  if (!Object.prototype.hasOwnProperty.call(logic.MEALS, value)) throw badRequest('끼니를 골라 주세요.');
  return value;
}

function readDish(value) {
  if (!value || typeof value !== 'object') throw badRequest('요리를 골라 주세요.');
  const [name] = shortTexts([value.name], 1, MAX_TEXT);
  if (!name) throw badRequest('요리를 골라 주세요.');
  const [summary = ''] = shortTexts([value.summary], 1, MAX_SUMMARY);
  return { name, summary, missing: shortTexts(value.missing, MAX_MISSING, MAX_TEXT) };
}

function readImages(value) {
  if (!Array.isArray(value) || !value.length) throw badRequest('사진을 올려 주세요.');
  if (value.length > MAX_IMAGES) throw badRequest('사진은 ' + MAX_IMAGES + '장까지 올릴 수 있습니다.');
  value.forEach((data) => {
    const isJpeg = typeof data === 'string' && data.startsWith('/9j/') && /^[A-Za-z0-9+/]+=*$/.test(data);
    if (!isJpeg) throw badRequest('JPEG 사진만 받을 수 있습니다.');
    if (data.length > MAX_IMAGE_CHARS) throw badRequest('사진이 너무 큽니다.');
  });
  return value;
}

function readServings(logic, value) {
  if (value == null) return logic.DEFAULT_SERVINGS;
  if (logic.SERVINGS.indexOf(value) < 0) throw badRequest('인분은 ' + logic.SERVINGS[0] + '~' + logic.SERVINGS[logic.SERVINGS.length - 1] + ' 사이로 골라 주세요.');
  return value;
}

/* 요청 종류마다: 입력 확인 → 프롬프트 → 답 정리 */
function planFor(body, logic, photos) {
  const photoIds = photos.map((p) => p.id);
  if (!body || typeof body !== 'object') throw badRequest('요청 형식이 올바르지 않습니다.');
  if (body.kind === 'menu') {
    const prompt = logic.buildMenuPrompt({
      ingredients: readIngredients(logic, body.ingredients),
      meal: readMeal(logic, body.meal),
      exclude: shortTexts(body.exclude, MAX_EXCLUDE, MAX_TEXT),
      photos: photos,
    });
    return { prompt, images: [], finish: (answer) => ({ dishes: logic.normalizeMenu(answer, photoIds) }) };
  }
  if (body.kind === 'recipe') {
    const prompt = logic.buildRecipePrompt({
      dish: readDish(body.dish),
      ingredients: readIngredients(logic, body.ingredients),
      meal: readMeal(logic, body.meal),
      servings: readServings(logic, body.servings),
    });
    return { prompt, images: [], finish: (answer) => logic.normalizeDetail(answer) };
  }
  if (body.kind === 'vision') {
    return {
      prompt: logic.buildVisionPrompt(),
      images: readImages(body.images),
      finish: (answer) => ({ ingredients: logic.normalizeIngredientList(answer) }),
    };
  }
  if (body.kind === 'plate') {
    return {
      prompt: logic.buildPlatePrompt(),
      images: readImages(body.images),
      finish: (answer) => logic.normalizePlate(answer),
    };
  }
  throw badRequest('알 수 없는 요청입니다.');
}

/* 인스턴스 메모리에만 두는 간단한 제한: 한 사람당 일정 시간에 N번, 전체 하루 M번. */
function createLimiter({ perClient, windowMs, perDay, now = Date.now }) {
  const hits = new Map();
  let day = { start: now(), count: 0 };
  return function allow(clientId) {
    const t = now();
    if (t - day.start >= DAY_MS) day = { start: t, count: 0 };
    const recent = (hits.get(clientId) || []).filter((at) => t - at < windowMs);
    if (recent.length >= perClient || day.count >= perDay) { hits.set(clientId, recent); return false; }
    hits.set(clientId, recent.concat([t]));
    day = { start: day.start, count: day.count + 1 };
    if (hits.size > 5000) hits.clear();
    return true;
  };
}

function clientIdOf(req) {
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  const first = typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '';
  return first || req.ip || 'unknown';
}

const FAILURES = {
  bad_request: { status: 400 },
  rate_limited: { status: 429, message: '요청이 많아 잠시 쉬어야 합니다. 1~2분 뒤에 다시 눌러 주세요.' },
  bad_answer: { status: 502, message: '답을 다 받지 못했습니다. 다시 눌러 주세요.' },
  refused: { status: 502, message: '이 요청에는 답을 받지 못했습니다. 재료를 바꿔 다시 해 보세요.' },
  server: { status: 500, message: '서버에서 문제가 생겼습니다. 잠시 뒤에 다시 눌러 주세요.' },
};

function createHandler({ ask, logic, photos, limiter }) {
  function fail(res, code, message) {
    const known = FAILURES[code] || FAILURES.server;
    const safeCode = FAILURES[code] ? code : 'server';
    res.status(known.status).json({ ok: false, data: null, error: { code: safeCode, message: known.message || message } });
  }
  return async function handle(req, res) {
    res.set('Cache-Control', 'no-store');
    if (req.path !== '/api/ask') { res.status(404).json({ ok: false, data: null, error: { code: 'not_found', message: '없는 주소입니다.' } }); return; }
    if (req.method !== 'POST') { res.status(405).json({ ok: false, data: null, error: { code: 'method_not_allowed', message: 'POST만 받습니다.' } }); return; }
    let plan;
    try { plan = planFor(req.body, logic, photos); }
    catch (err) { fail(res, err.code === 'bad_request' ? 'bad_request' : 'server', err.message); return; }
    if (!limiter(clientIdOf(req))) { fail(res, 'rate_limited'); return; }
    try {
      const answer = await ask(plan.prompt, plan.images);
      let data;
      try { data = plan.finish(answer); }
      catch (err) { fail(res, 'bad_answer'); return; }
      res.status(200).json({ ok: true, data: data, error: null });
    } catch (err) {
      console.error('ask failed', err && err.code, err && err.status, err && err.message);
      fail(res, err && err.code);
    }
  };
}

module.exports = { createHandler, createLimiter };
