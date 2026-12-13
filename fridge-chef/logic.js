/* 냉장고 요리사: 화면과 무관한 순수 로직. 브라우저(window.FridgeLogic)와 node(require) 양쪽에서 쓴다. */
(function (root) {
  'use strict';

  var MAX_NAME = 20;
  var MAX_INGREDIENTS = 40;
  var RECIPE_COUNT = 10;
  var MEALS = {
    breakfast: { label: '아침', guide: '아침 식사: 15분 안팎으로 빨리 만들 수 있고 속이 편한 가벼운 요리' },
    lunch: { label: '점심', guide: '점심 식사: 한 그릇으로 든든하고 30분 안에 만들 수 있는 요리' },
    dinner: { label: '저녁', guide: '저녁 식사: 밥과 함께 먹는 든든한 메인 요리나 찌개. 조리 시간이 조금 길어도 좋다' },
  };
  var DIFFICULTIES = ['쉬움', '보통', '어려움'];
  var SERVINGS = [1, 2, 3, 4, 5, 6];
  var DEFAULT_SERVINGS = 2;

  /* 몇 인분인지: 1~6 의 정수만 받고, 없거나 이상하면 2인분 */
  function normalizeServings(value) {
    var n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
    return SERVINGS.indexOf(n) >= 0 ? n : DEFAULT_SERVINGS;
  }

  function cleanName(value) {
    return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME) : '';
  }

  function uniqueNames(values, taken) {
    var seen = new Set(taken);
    var out = [];
    values.forEach(function (v) {
      var name = cleanName(v);
      if (name && !seen.has(name)) { seen.add(name); out.push(name); }
    });
    return out;
  }

  function parseIngredients(text, existing) {
    var room = Math.max(0, MAX_INGREDIENTS - existing.length);
    return uniqueNames(String(text).split(/[,\n、·]+/), existing).slice(0, room);
  }

  function defaultMeal(hour) {
    if (hour >= 5 && hour <= 10) return 'breakfast';
    if (hour >= 11 && hour <= 15) return 'lunch';
    return 'dinner';
  }

  var PANTRY_RULE = '- 소금, 설탕, 간장, 식용유, 참기름, 후추, 고춧가루, 다진 마늘, 물 같은 기본 양념은 집에 있다고 본다.';
  var JSON_ONLY = '아래 JSON만 출력한다. 설명이나 코드 펜스는 쓰지 않는다.';

  /* 1단계: 요리 이름과 요약만 받는다. 조리법은 고른 요리에 대해서만 따로 묻는다. */
  function buildMenuPrompt(opts) {
    var meal = MEALS[opts.meal];
    if (!meal) throw new Error('알 수 없는 끼니입니다.');
    if (!opts.ingredients.length) throw new Error('재료를 하나 이상 넣어 주세요.');
    var photoLines = opts.photos.map(function (p) { return p.id + ' = ' + p.name; }).join('\n');
    return [
      '당신은 한국 가정식에 밝은 요리사입니다. 냉장고 재료로 만들 요리를 정확히 ' + RECIPE_COUNT + '가지 추천하세요. 조리법은 적지 않습니다.',
      '',
      '냉장고 재료: ' + opts.ingredients.join(', '),
      '끼니: ' + meal.guide,
      opts.exclude.length ? '이미 추천한 요리(다시 추천 금지): ' + opts.exclude.join(', ') : '',
      '',
      '규칙:',
      PANTRY_RULE,
      '- 냉장고 재료를 최대한 쓰고, 추가로 사야 하는 재료는 요리마다 2개 이하로 한다.',
      '- ' + RECIPE_COUNT + '가지는 조리법이나 맛이 서로 겹치지 않게 한다. 한식을 우선한다.',
      '- 재료 목록에 음식이 아닌 것이 섞여 있으면 무시한다.',
      '- kcal은 1인분 열량 추정치(정수)다.',
      '',
      '사진 목록(id = 요리). 추천 요리와 같은 요리가 있으면 photo에 그 id를, 없으면 null을 넣는다. 비슷하기만 한 요리의 id는 쓰지 않는다:',
      photoLines,
      '',
      JSON_ONLY,
      '{"dishes":[{"name":"요리 이름","summary":"한 문장 소개","minutes":20,"kcal":450,"difficulty":"쉬움|보통|어려움",' +
        '"have":["냉장고 재료 중 쓰는 것"],"missing":["추가로 필요한 재료"],"photo":"id 또는 null"}]}',
    ].filter(function (line) { return line !== ''; }).join('\n');
  }

  /* 2단계: 고른 요리 하나의 분량과 조리법. */
  function buildRecipePrompt(opts) {
    var meal = MEALS[opts.meal];
    if (!meal) throw new Error('알 수 없는 끼니입니다.');
    if (!opts.dish || !opts.dish.name) throw new Error('요리를 골라 주세요.');
    return [
      '당신은 한국 가정식에 밝은 요리사입니다. 아래 요리의 레시피를 써 주세요.',
      '',
      '요리: ' + opts.dish.name + (opts.dish.summary ? ' (' + opts.dish.summary + ')' : ''),
      '냉장고 재료: ' + opts.ingredients.join(', '),
      opts.dish.missing && opts.dish.missing.length ? '추가로 살 재료: ' + opts.dish.missing.join(', ') : '',
      '끼니: ' + meal.guide,
      '',
      '규칙:',
      PANTRY_RULE,
      '- 위 재료와 기본 양념만 쓴다. 분량은 ' + normalizeServings(opts.servings) + '인분. 재료마다 그 인분에 맞는 양을 g, 개, 큰술처럼 구체적으로 적는다.',
      '- 단계는 4~7개, 한 단계는 한두 문장, 불 세기와 시간을 적는다.',
      '- 재료마다 kcal에 적은 양 전체(' + normalizeServings(opts.servings) + '인분 전체)의 열량을 정수로 적는다. 물·소금처럼 열량이 거의 없으면 0.',
      '',
      JSON_ONLY,
      '{"ingredients":[{"name":"재료","amount":"분량","kcal":120}],"steps":["조리 단계"],"tip":"맛을 살리는 한 줄"}',
    ].filter(function (line) { return line !== ''; }).join('\n');
  }

  function buildVisionPrompt() {
    return [
      '첨부한 사진에서 요리에 쓸 수 있는 식재료를 찾아 한국어 이름으로 나열하세요.',
      '- 눈에 보이는 것만 적고 추측하지 않는다. 포장 식품은 내용물 이름으로 적는다(예: 두부, 우유).',
      '- 그릇, 용기, 사람, 가전은 적지 않는다. 최대 20개.',
      '아래 JSON만 출력한다. 식재료가 없으면 빈 배열.',
      '{"ingredients":["계란","대파"]}',
    ].join('\n');
  }

  function textList(value) {
    if (!Array.isArray(value)) return [];
    return value
      .filter(function (v) { return typeof v === 'string'; })
      .map(function (v) { return v.trim(); })
      .filter(Boolean);
  }

  var MAX_DISH_KCAL = 3000;       // 1인분 열량으로 믿을 수 있는 상한
  var MAX_INGREDIENT_KCAL = 5000; // 재료 한 줄 열량으로 믿을 수 있는 상한

  /* 숫자나 "320kcal" 같은 글에서 열량을 읽는다. 범위를 벗어나면 null. */
  function readKcal(value, min, max) {
    var n = typeof value === 'number' ? Math.round(value) : parseInt(value, 10);
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  }

  /* 재료별 열량을 더해 전체와 1인분 열량을 낸다. 열량을 아는 재료가 하나도 없으면 null. */
  function calories(detail, servings) {
    var known = detail.ingredients.filter(function (item) { return item.kcal != null; });
    if (!known.length) return null;
    var total = known.reduce(function (sum, item) { return sum + item.kcal; }, 0);
    return { total: total, perServing: Math.round(total / normalizeServings(servings)) };
  }

  function normalizeAmounts(value) {
    if (!Array.isArray(value)) return [];
    return value.map(function (item) {
      if (typeof item === 'string') return { name: item.trim(), amount: '', kcal: null };
      if (!item || typeof item.name !== 'string') return null;
      var amount = item.amount == null ? '' : String(item.amount).trim();
      return { name: item.name.trim(), amount: amount, kcal: readKcal(item.kcal, 0, MAX_INGREDIENT_KCAL) };
    }).filter(function (item) { return item && item.name; });
  }

  /* 완성된 요리 사진: 보이는 음식마다 양과 열량을 추정해 받는다. */
  function buildPlatePrompt() {
    return [
      '첨부한 사진은 완성된 요리나 한 끼 상차림입니다. 사진에 보이는 음식의 열량을 추정하세요.',
      '- 보이는 음식마다 한국어 이름, 사진 속 대략의 양(예: 1공기, 반 그릇, 3조각), 그 양의 열량(kcal 정수)을 적는다.',
      '- 사진에 보이는 양만 계산한다. 반찬도 각각 적는다. 최대 12개.',
      '- note에는 추정에 영향을 준 점을 한 문장으로 적는다(예: 소스 양을 알 수 없어 보통으로 계산).',
      '- 음식이 보이지 않으면 foods는 빈 배열.',
      JSON_ONLY,
      '{"foods":[{"name":"음식","amount":"양","kcal":300}],"note":"한 문장"}',
    ].join('\n');
  }

  function normalizePlate(value) {
    var foods = value && typeof value === 'object' ? normalizeAmounts(value.foods).slice(0, 12) : [];
    var known = foods.filter(function (f) { return f.kcal != null; });
    return {
      foods: foods,
      total: known.length ? known.reduce(function (sum, f) { return sum + f.kcal; }, 0) : null,
      note: foods.length && typeof value.note === 'string' ? value.note.trim() : '',
    };
  }

  function normalizeDish(raw, photoIds) {
    if (!raw || typeof raw !== 'object') return null;
    var name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (!name) return null;
    var minutes = parseInt(raw.minutes, 10);
    return {
      name: name,
      summary: typeof raw.summary === 'string' ? raw.summary.trim() : '',
      minutes: minutes > 0 ? minutes : null,
      kcal: readKcal(raw.kcal, 1, MAX_DISH_KCAL),
      difficulty: DIFFICULTIES.indexOf(raw.difficulty) >= 0 ? raw.difficulty : '보통',
      have: textList(raw.have),
      missing: textList(raw.missing),
      photo: photoIds.indexOf(raw.photo) >= 0 ? raw.photo : null,
    };
  }

  function normalizeMenu(value, photoIds) {
    var list = Array.isArray(value) ? value : value && value.dishes;
    if (!Array.isArray(list)) throw new Error('요리 추천을 읽지 못했습니다.');
    var dishes = list.map(function (d) { return normalizeDish(d, photoIds); }).filter(Boolean).slice(0, RECIPE_COUNT);
    if (dishes.length < RECIPE_COUNT) throw new Error('요리 ' + RECIPE_COUNT + '가지를 다 받지 못했습니다.');
    return dishes;
  }

  function normalizeDetail(value) {
    if (!value || typeof value !== 'object') throw new Error('레시피를 읽지 못했습니다.');
    var steps = textList(value.steps).map(function (s) { return s.replace(/^\s*\d+\s*[.)]\s*/, ''); }).filter(Boolean);
    if (!steps.length) throw new Error('레시피에 조리 단계가 없습니다.');
    return {
      ingredients: normalizeAmounts(value.ingredients),
      steps: steps,
      tip: typeof value.tip === 'string' ? value.tip.trim() : '',
    };
  }

  function normalizeIngredientList(value) {
    var list = Array.isArray(value) ? value : value && value.ingredients;
    if (!Array.isArray(list)) return [];
    return uniqueNames(list, []);
  }

  function fitWithin(width, height, max) {
    var scale = Math.min(1, max / Math.max(width, height));
    return { width: Math.round(width * scale), height: Math.round(height * scale) };
  }

  var api = {
    MEALS: MEALS,
    MAX_INGREDIENTS: MAX_INGREDIENTS,
    RECIPE_COUNT: RECIPE_COUNT,
    parseIngredients: parseIngredients,
    defaultMeal: defaultMeal,
    buildMenuPrompt: buildMenuPrompt,
    buildRecipePrompt: buildRecipePrompt,
    SERVINGS: SERVINGS,
    DEFAULT_SERVINGS: DEFAULT_SERVINGS,
    normalizeServings: normalizeServings,
    calories: calories,
    buildPlatePrompt: buildPlatePrompt,
    normalizePlate: normalizePlate,
    buildVisionPrompt: buildVisionPrompt,
    normalizeMenu: normalizeMenu,
    normalizeDetail: normalizeDetail,
    normalizeIngredientList: normalizeIngredientList,
    fitWithin: fitWithin,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FridgeLogic = api;
})(typeof self !== 'undefined' ? self : this);
