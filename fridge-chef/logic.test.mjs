import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('./logic.js');

const good = (over = {}) => ({
  name: '김치찌개', summary: '얼큰한 찌개', minutes: 25, difficulty: '쉬움',
  have: ['김치', '두부'], missing: ['돼지고기'],
  ingredients: [{ name: '김치', amount: '1컵' }],
  steps: ['김치를 볶는다', '물을 붓고 끓인다'], photo: 'kimchi-jjigae', tip: '신김치가 좋다', ...over,
});

test('parseIngredients splits on commas, newlines and trims', () => {
  assert.deepEqual(L.parseIngredients(' 계란, 두부\n대파 ,, ', []), ['계란', '두부', '대파']);
});
test('parseIngredients drops duplicates, also against existing ones', () => {
  assert.deepEqual(L.parseIngredients('계란, 계란 , 양파', ['양파']), ['계란']);
});
test('parseIngredients caps a name at 20 characters and the list at 40', () => {
  assert.equal(L.parseIngredients('가'.repeat(50), [])[0].length, 20);
  const many = Array.from({ length: 60 }, (_, i) => 'x' + i).join(',');
  assert.equal(L.parseIngredients(many, []).length, 40);
  assert.equal(L.parseIngredients('a,b', Array.from({ length: 39 }, (_, i) => 'y' + i)).length, 1);
});
test('defaultMeal follows the clock', () => {
  assert.equal(L.defaultMeal(5), 'breakfast');
  assert.equal(L.defaultMeal(10), 'breakfast');
  assert.equal(L.defaultMeal(11), 'lunch');
  assert.equal(L.defaultMeal(15), 'lunch');
  assert.equal(L.defaultMeal(16), 'dinner');
  assert.equal(L.defaultMeal(2), 'dinner');
});
test('buildRecipePrompt carries ingredients, meal, exclusions and photo ids', () => {
  const p = L.buildRecipePrompt({ ingredients: ['계란', '두부'], meal: 'breakfast', exclude: ['계란말이'], photos: [{ id: 'gyeran-jjim', name: '계란찜' }] });
  for (const s of ['계란', '두부', '아침', '계란말이', 'gyeran-jjim', '계란찜', '5가지']) assert.ok(p.includes(s), s);
});
test('buildRecipePrompt rejects an empty ingredient list and an unknown meal', () => {
  assert.throws(() => L.buildRecipePrompt({ ingredients: [], meal: 'lunch', exclude: [], photos: [] }));
  assert.throws(() => L.buildRecipePrompt({ ingredients: ['a'], meal: 'brunch', exclude: [], photos: [] }));
});
test('normalizeRecipes accepts {recipes:[...]} or a bare array and returns exactly 5', () => {
  const five = ['a', 'b', 'c', 'd', 'e'].map((name) => good({ name }));
  assert.equal(L.RECIPE_COUNT, 5);
  assert.equal(L.normalizeRecipes({ recipes: five }, ['kimchi-jjigae']).length, 5);
  assert.equal(L.normalizeRecipes([...five, good({ name: 'f' })], ['kimchi-jjigae']).length, 5);
});
test('normalizeRecipes throws when fewer than 5 usable recipes', () => {
  assert.throws(() => L.normalizeRecipes({ recipes: [good(), good(), good(), good()] }, []));
  assert.throws(() => L.normalizeRecipes('죄송합니다', []));
  assert.throws(() => L.normalizeRecipes(null, []));
  assert.throws(() => L.normalizeRecipes([good(), good(), good(), good(), good({ steps: [] })], []));
  assert.throws(() => L.normalizeRecipes([good(), good(), good(), good(), good({ name: '' })], []));
});
test('normalizeRecipes drops unknown photo ids and repairs loose fields', () => {
  const r = L.normalizeRecipes([
    good({ photo: 'nope' }),
    good({ minutes: '30분', difficulty: '매우 어려움', have: null, missing: 'x', tip: 5 }),
    good({ ingredients: ['소금 약간', { name: '물', amount: 2 }, { amount: '1' }], steps: ['1. 썬다', '', 3] }),
    good(), good(),
  ], ['kimchi-jjigae']);
  assert.equal(r[0].photo, null);
  assert.equal(r[1].photo, 'kimchi-jjigae');
  assert.equal(r[1].minutes, 30);
  assert.equal(r[1].difficulty, '보통');
  assert.deepEqual(r[1].have, []);
  assert.deepEqual(r[1].missing, []);
  assert.equal(r[1].tip, '');
  assert.deepEqual(r[2].ingredients, [{ name: '소금 약간', amount: '' }, { name: '물', amount: '2' }]);
  assert.deepEqual(r[2].steps, ['썬다']);
});
test('normalizeIngredientList cleans what the photo reading returns', () => {
  assert.deepEqual(L.normalizeIngredientList({ ingredients: ['계란', ' 계란', '', 3, '대파'] }), ['계란', '대파']);
  assert.deepEqual(L.normalizeIngredientList(['두부']), ['두부']);
  assert.deepEqual(L.normalizeIngredientList('모르겠어요'), []);
  assert.deepEqual(L.normalizeIngredientList(null), []);
});
test('fitWithin scales down keeping the ratio and never scales up', () => {
  assert.deepEqual(L.fitWithin(4000, 3000, 1280), { width: 1280, height: 960 });
  assert.deepEqual(L.fitWithin(600, 1200, 1280), { width: 600, height: 1200 });
  assert.deepEqual(L.fitWithin(1000, 4000, 1280), { width: 320, height: 1280 });
});
