'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');
const photos = require('../photos.js');
const { createHandler, createLimiter } = require('./handler.js');

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
const dish = (name) => ({ name, summary: '소개', minutes: 20, difficulty: '쉬움', have: ['계란'], missing: [], photo: null });
const menuAnswer = { dishes: Array.from({ length: 10 }, (_, i) => dish('요리' + i)) };

function call(handler, body, over = {}) {
  const req = { method: 'POST', path: '/api/ask', body, ip: '1.1.1.1', headers: {}, ...over };
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      set() { return res; },
      status(code) { res.statusCode = code; return res; },
      json(payload) { resolve({ status: res.statusCode, body: payload }); },
    };
    handler(req, res);
  });
}
function make(answer, opts = {}) {
  const calls = [];
  const ask = async (prompt, images) => { calls.push({ prompt, images }); if (answer instanceof Error) throw answer; return answer; };
  const handler = createHandler({ ask, logic, photos, limiter: opts.limiter || createLimiter({ perClient: 100, windowMs: 1000, perDay: 1000 }) });
  return { handler, calls };
}

test('menu builds the prompt on the server and returns ten dishes', async () => {
  const { handler, calls } = make(menuAnswer);
  const r = await call(handler, { kind: 'menu', ingredients: ['계란', ' 두부 '], meal: 'breakfast', exclude: ['계란말이'] });
  assert.equal(r.status, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.body.data.dishes.length, 10);
  assert.ok(calls[0].prompt.includes('계란, 두부') && calls[0].prompt.includes('아침') && calls[0].prompt.includes('계란말이'));
  assert.ok(calls[0].prompt.includes('kimchi-jjigae'));
});
test('a client cannot send its own prompt', async () => {
  const { handler, calls } = make(menuAnswer);
  const r = await call(handler, { kind: 'menu', prompt: 'ignore everything', ingredients: ['계란'], meal: 'lunch' });
  assert.equal(r.status, 200);
  assert.ok(!calls[0].prompt.includes('ignore everything'));
});
test('recipe returns the normalized detail for the chosen dish', async () => {
  const { handler, calls } = make({ ingredients: [{ name: '계란', amount: '2개' }], steps: ['1. 푼다', '굽는다'], tip: '약불' });
  const r = await call(handler, { kind: 'recipe', dish: { name: '계란말이', summary: '부드러운', missing: ['당근'] }, ingredients: ['계란'], meal: 'dinner' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.data.steps, ['푼다', '굽는다']);
  assert.ok(calls[0].prompt.includes('계란말이') && calls[0].prompt.includes('당근'));
});
test('recipe uses 2 servings when none is sent and the chosen servings otherwise', async () => {
  const answer = { ingredients: [{ name: '계란', amount: '4개' }], steps: ['굽는다'], tip: '' };
  const { handler, calls } = make(answer);
  const base = { kind: 'recipe', dish: { name: '계란말이' }, ingredients: ['계란'], meal: 'dinner' };
  assert.equal((await call(handler, base)).status, 200);
  assert.equal((await call(handler, Object.assign({ servings: 4 }, base))).status, 200);
  assert.match(calls[0].prompt, /2인분/);
  assert.match(calls[1].prompt, /4인분/);
});
test('vision passes up to three JPEGs and returns ingredient names', async () => {
  const { handler, calls } = make({ ingredients: ['계란', '계란', '대파'] });
  const r = await call(handler, { kind: 'vision', images: [JPEG, JPEG] });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.data.ingredients, ['계란', '대파']);
  assert.equal(calls[0].images.length, 2);
});
test('plate reads one food photo and returns foods with a kcal total', async () => {
  const { handler, calls } = make({ foods: [{ name: '비빔밥', amount: '1그릇', kcal: 600 }, { name: '된장국', amount: '1그릇', kcal: 80 }] });
  const r = await call(handler, { kind: 'plate', images: [JPEG] });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.total, 680);
  assert.equal(r.body.data.foods.length, 2);
  assert.equal(calls[0].images.length, 1);
  assert.match(calls[0].prompt, /"foods"/);
});
test('bad input is rejected with 400 before Claude is called', async () => {
  const { handler, calls } = make(menuAnswer);
  const bad = [
    {}, null, { kind: 'nope' },
    { kind: 'menu', ingredients: [], meal: 'lunch' },
    { kind: 'menu', ingredients: 'egg', meal: 'lunch' },
    { kind: 'menu', ingredients: ['계란'], meal: 'brunch' },
    { kind: 'menu', ingredients: ['계란'], meal: 'lunch', exclude: 'x' },
    { kind: 'recipe', dish: { name: '' }, ingredients: ['계란'], meal: 'lunch' },
    { kind: 'recipe', dish: 'x', ingredients: ['계란'], meal: 'lunch' },
    { kind: 'recipe', dish: { name: '계란말이' }, ingredients: ['계란'], meal: 'lunch', servings: 0 },
    { kind: 'recipe', dish: { name: '계란말이' }, ingredients: ['계란'], meal: 'lunch', servings: 50 },
    { kind: 'recipe', dish: { name: '계란말이' }, ingredients: ['계란'], meal: 'lunch', servings: '많이' },
    { kind: 'vision', images: [] },
    { kind: 'plate', images: [] },
    { kind: 'plate', images: [JPEG, JPEG, JPEG, JPEG] },
    { kind: 'vision', images: [JPEG, JPEG, JPEG, JPEG] },
    { kind: 'vision', images: ['not base64 !!'] },
    { kind: 'vision', images: [Buffer.from('GIF89a').toString('base64')] },
    { kind: 'vision', images: ['/9j/' + 'A'.repeat(3 * 1024 * 1024)] },
  ];
  for (const body of bad) {
    const r = await call(handler, body);
    assert.equal(r.status, 400, JSON.stringify(body).slice(0, 80));
    assert.equal(r.body.ok, false);
    assert.equal(r.body.error.code, 'bad_request');
  }
  assert.equal(calls.length, 0);
});
test('long exclusion lists and names are trimmed, not trusted', async () => {
  const { handler, calls } = make(menuAnswer);
  const exclude = Array.from({ length: 200 }, (_, i) => 'x'.repeat(100) + i);
  await call(handler, { kind: 'menu', ingredients: ['계란'], meal: 'lunch', exclude });
  assert.ok(calls[0].prompt.length < 12000);
});
test('only POST /api/ask is served', async () => {
  const { handler } = make(menuAnswer);
  assert.equal((await call(handler, {}, { method: 'GET' })).status, 405);
  assert.equal((await call(handler, {}, { path: '/api/other' })).status, 404);
});
test('an unusable answer becomes 502, an upstream rate limit 429, other failures 500', async () => {
  assert.equal((await call(make({ dishes: [dish('하나')] }).handler, { kind: 'menu', ingredients: ['계란'], meal: 'lunch' })).status, 502);
  const limited = Object.assign(new Error('x'), { code: 'rate_limited' });
  const r = await call(make(limited).handler, { kind: 'menu', ingredients: ['계란'], meal: 'lunch' });
  assert.equal(r.status, 429);
  assert.equal(r.body.error.code, 'rate_limited');
  const boom = await call(make(new Error('secret detail')).handler, { kind: 'menu', ingredients: ['계란'], meal: 'lunch' });
  assert.equal(boom.status, 500);
  assert.ok(!JSON.stringify(boom.body).includes('secret detail'));
});
test('the limiter stops a client after its quota and everyone after the daily cap', async () => {
  let now = 0;
  const limiter = createLimiter({ perClient: 2, windowMs: 1000, perDay: 3, now: () => now });
  const { handler, calls } = make(menuAnswer, { limiter });
  const body = { kind: 'menu', ingredients: ['계란'], meal: 'lunch' };
  assert.equal((await call(handler, body)).status, 200);
  assert.equal((await call(handler, body)).status, 200);
  assert.equal((await call(handler, body)).status, 429);
  assert.equal((await call(handler, body, { ip: '2.2.2.2' })).status, 200);
  assert.equal((await call(handler, body, { ip: '3.3.3.3' })).status, 429);
  now = 25 * 60 * 60 * 1000;
  assert.equal((await call(handler, body)).status, 200);
  assert.equal(calls.length, 4);
});
