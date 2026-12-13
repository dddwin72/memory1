import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const L = createRequire(import.meta.url)('./logic.js');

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
const dish = (over = {}) => ({
  name: '김치찌개', summary: '얼큰한 찌개', minutes: 25, difficulty: '쉬움',
  have: ['김치', '두부'], missing: ['돼지고기'], photo: 'kimchi-jjigae', ...over,
});

test('buildMenuPrompt carries ingredients, meal, exclusions and photo ids, and asks for no steps', () => {
  const p = L.buildMenuPrompt({ ingredients: ['계란', '두부'], meal: 'breakfast', exclude: ['계란말이'], photos: [{ id: 'gyeran-jjim', name: '계란찜' }] });
  for (const s of ['계란', '두부', '아침', '계란말이', 'gyeran-jjim', '계란찜', '10가지']) assert.ok(p.includes(s), s);
  assert.ok(!p.includes('"steps"'));
});
test('buildMenuPrompt rejects an empty ingredient list and an unknown meal', () => {
  assert.throws(() => L.buildMenuPrompt({ ingredients: [], meal: 'lunch', exclude: [], photos: [] }));
  assert.throws(() => L.buildMenuPrompt({ ingredients: ['a'], meal: 'brunch', exclude: [], photos: [] }));
});
test('normalizeMenu accepts {dishes:[...]} or a bare array and returns exactly 10', () => {
  const ten = Array.from({ length: 10 }, (_, i) => dish({ name: 'r' + i }));
  assert.equal(L.RECIPE_COUNT, 10);
  assert.equal(L.normalizeMenu({ dishes: ten }, ['kimchi-jjigae']).length, 10);
  assert.equal(L.normalizeMenu([...ten, dish({ name: 'extra' })], ['kimchi-jjigae']).length, 10);
});
test('normalizeMenu throws when fewer than 10 usable dishes', () => {
  assert.throws(() => L.normalizeMenu({ dishes: Array(9).fill(dish()) }, []));
  assert.throws(() => L.normalizeMenu('죄송합니다', []));
  assert.throws(() => L.normalizeMenu(null, []));
  assert.throws(() => L.normalizeMenu([...Array(9).fill(dish()), dish({ name: '' })], []));
});
test('normalizeMenu drops unknown photo ids and repairs loose fields', () => {
  const r = L.normalizeMenu([
    dish({ photo: 'nope' }),
    dish({ minutes: '30분', difficulty: '매우 어려움', have: null, missing: 'x', summary: 7 }),
    ...Array(8).fill(dish()),
  ], ['kimchi-jjigae']);
  assert.equal(r[0].photo, null);
  assert.equal(r[1].photo, 'kimchi-jjigae');
  assert.equal(r[1].minutes, 30);
  assert.equal(r[1].difficulty, '보통');
  assert.deepEqual(r[1].have, []);
  assert.deepEqual(r[1].missing, []);
  assert.equal(r[1].summary, '');
});
test('buildRecipePrompt names the chosen dish, the fridge ingredients and the meal', () => {
  const p = L.buildRecipePrompt({ dish: dish(), ingredients: ['김치', '두부'], meal: 'dinner' });
  for (const s of ['김치찌개', '얼큰한 찌개', '김치', '두부', '저녁', '"steps"']) assert.ok(p.includes(s), s);
  assert.throws(() => L.buildRecipePrompt({ dish: { name: '' }, ingredients: ['a'], meal: 'dinner' }));
});
test('normalizeDetail repairs amounts and steps, and throws without steps', () => {
  const d = L.normalizeDetail({ ingredients: ['소금 약간', { name: '물', amount: 2 }, { amount: '1' }], steps: ['1. 썬다', '', 3, '2) 볶는다'], tip: 5 });
  assert.deepEqual(d.ingredients, [{ name: '소금 약간', amount: '', kcal: null }, { name: '물', amount: '2', kcal: null }]);
  assert.deepEqual(d.steps, ['썬다', '볶는다']);
  assert.equal(d.tip, '');
  assert.throws(() => L.normalizeDetail({ steps: [] }));
  assert.throws(() => L.normalizeDetail('미안'));
  assert.throws(() => L.normalizeDetail(null));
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
test('buildRecipePrompt sizes the amounts for 2 servings when none is given', () => {
  const p = L.buildRecipePrompt({ dish: dish(), ingredients: ['김치'], meal: 'dinner' });
  assert.match(p, /2인분/);
  assert.equal(L.DEFAULT_SERVINGS, 2);
});
test('buildRecipePrompt sizes the amounts for the chosen servings', () => {
  const p = L.buildRecipePrompt({ dish: dish(), ingredients: ['김치'], meal: 'dinner', servings: 4 });
  assert.match(p, /4인분/);
  assert.doesNotMatch(p, /2인분/);
});
test('normalizeServings keeps 1 to 6 and falls back to 2 for anything else', () => {
  assert.deepEqual(L.SERVINGS, [1, 2, 3, 4, 5, 6]);
  assert.equal(L.normalizeServings(3), 3);
  assert.equal(L.normalizeServings('4'), 4);
  for (const bad of [undefined, null, 0, 7, 2.5, 'two', -1]) assert.equal(L.normalizeServings(bad), 2, String(bad));
});
test('menu prompt asks for kcal per serving and normalizeMenu keeps a sane number', () => {
  const p = L.buildMenuPrompt({ ingredients: ['계란'], meal: 'lunch', exclude: [], photos: [] });
  assert.match(p, /"kcal"/);
  const r = L.normalizeMenu([dish({ kcal: 450 }), dish({ kcal: '320kcal' }), dish({ kcal: -5 }), dish({ kcal: 99999 }), ...Array(6).fill(dish())], []);
  assert.deepEqual(r.slice(0, 5).map((d) => d.kcal), [450, 320, null, null, null]);
});
test('recipe prompt asks for kcal per ingredient of the whole recipe', () => {
  const p = L.buildRecipePrompt({ dish: dish(), ingredients: ['김치'], meal: 'dinner', servings: 3 });
  assert.match(p, /"kcal"/);
  assert.match(p, /3인분 전체/);
});
test('calories adds up ingredient kcal and divides by servings', () => {
  const d = L.normalizeDetail({ ingredients: [
    { name: '밥', amount: '2공기', kcal: 600 }, { name: '계란', amount: '2개', kcal: '150' },
    { name: '소금', amount: '약간', kcal: 0 }, { name: '물', amount: '1컵' }, { name: '이상', amount: '1', kcal: -3 },
  ], steps: ['볶는다'] });
  assert.deepEqual(d.ingredients.map((i) => i.kcal), [600, 150, 0, null, null]);
  assert.deepEqual(L.calories(d, 2), { total: 750, perServing: 375 });
  assert.deepEqual(L.calories(d, 3), { total: 750, perServing: 250 });
  assert.equal(L.calories(L.normalizeDetail({ ingredients: [{ name: '물', amount: '1컵' }], steps: ['끓인다'] }), 2), null);
});
test('buildPlatePrompt asks for each food in the photo with its amount and kcal', () => {
  const p = L.buildPlatePrompt();
  assert.match(p, /"foods"/);
  assert.match(p, /"kcal"/);
});
test('normalizePlate keeps named foods, sums known kcal and keeps a short note', () => {
  const r = L.normalizePlate({ foods: [
    { name: '김치찌개', amount: '1그릇', kcal: 250 }, { name: '쌀밥', amount: '1공기', kcal: '300kcal' },
    { name: '깍두기', amount: '약간' }, { name: '', kcal: 50 }, '김',
  ], note: ' 국물은 빼고 계산 ' });
  assert.deepEqual(r.foods.map((f) => f.name), ['김치찌개', '쌀밥', '깍두기', '김']);
  assert.equal(r.total, 550);
  assert.equal(r.note, '국물은 빼고 계산');
});
test('normalizePlate gives an empty result for a photo without food', () => {
  assert.deepEqual(L.normalizePlate({ foods: [] }), { foods: [], total: null, note: '' });
  assert.deepEqual(L.normalizePlate('음식이 아닙니다'), { foods: [], total: null, note: '' });
});
