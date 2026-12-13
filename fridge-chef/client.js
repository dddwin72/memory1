/* 냉장고 요리사: Claude 에 묻는 부분과 사진 줄이기. 두 화면(냉장고 요리, 사진 칼로리)이 같이 쓴다.
   claude.ai 아티팩트 안에서는 window.claude 로, 일반 웹사이트에서는 우리 서버(/api/ask)로 묻는다. */
(function () {
  'use strict';
  var L = window.FridgeLogic;
  var PHOTOS = window.FRIDGE_PHOTOS || [];
  var MAX_PHOTO_SIDE = 1280;
  var samplePromise = null;

  function getSample() {
    if (!samplePromise) {
      samplePromise = window.claude && window.claude.use ? window.claude.use('sample') : Promise.resolve(null);
    }
    return samplePromise;
  }
  function explain(err) {
    var code = err && err.code;
    if (code === 'no_sample') return 'Claude에 연결되지 않았습니다. claude.ai에 로그인한 상태로 이 페이지를 열어 주세요.';
    if (code === 'not_granted') return 'Claude 사용을 허용하지 않아 추천할 수 없습니다. 다시 눌러 허용해 주세요.';
    if (code === 'rate_limited') return '요청이 많아 잠시 쉬어야 합니다. 1~2분 뒤에 다시 눌러 주세요.';
    if (code === 'aborted') return '취소했습니다.';
    if (code === 'offline') return '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.';
    if (code === 'server_message') return err.message;
    if (err && err.friendly) return err.message;
    return '답을 받는 중에 문제가 생겼습니다. 다시 눌러 주세요.';
  }
  function friendly(message) { var e = new Error(message); e.friendly = true; return e; }
  var IS_ARTIFACT = !!(window.claude && window.claude.use);
  var API_URL = '/api/ask';
  var PROMPTS = {
    menu: function (input) { return L.buildMenuPrompt(Object.assign({}, input, { photos: PHOTOS })); },
    recipe: function (input) { return L.buildRecipePrompt(input); },
    vision: function () { return L.buildVisionPrompt(); },
    plate: function () { return L.buildPlatePrompt(); }
  };
  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result).split(',')[1] || ''); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(blob);
    });
  }
  async function askServer(kind, input, blobs) {
    var body = Object.assign({ kind: kind }, input);
    if (blobs) body.images = await Promise.all(blobs.map(toBase64));
    var response, reply;
    try {
      response = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      reply = await response.json();
    } catch (err) { throw Object.assign(new Error('offline'), { code: 'offline' }); }
    if (reply && reply.ok) return reply.data;
    var error = (reply && reply.error) || {};
    if (error.code === 'rate_limited') throw Object.assign(new Error('rate limited'), { code: 'rate_limited' });
    if (error.code === 'bad_request' || error.code === 'refused') throw Object.assign(new Error(String(error.message || '')), { code: 'server_message' });
    throw new Error('server ' + response.status);
  }
  /* noImagesText: 이 환경에서 사진을 못 읽을 때 보여 줄 말 */
  async function ask(kind, input, blobs, noImagesText) {
    if (!IS_ARTIFACT) return askServer(kind, input, blobs);
    var sample = await getSample();
    if (!sample) throw Object.assign(new Error('no sample'), { code: 'no_sample' });
    if (blobs) {
      var limits = await sample.limits();
      if (!limits || !limits.images) throw friendly(noImagesText || '지금은 사진을 읽을 수 없습니다.');
    }
    return sample.json(PROMPTS[kind](input), blobs ? { cache: false, images: blobs } : { cache: false, modelTier: 'default' });
  }

  /* 올린 사진을 긴 변 1280px 이하의 JPEG 로 줄인다. 투명한 곳은 흰색으로 채운다. */
  async function shrink(file) {
    var bitmap = await createImageBitmap(file);
    var size = L.fitWithin(bitmap.width, bitmap.height, MAX_PHOTO_SIDE);
    var canvas = document.createElement('canvas');
    canvas.width = size.width; canvas.height = size.height;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    if (bitmap.close) bitmap.close();
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) { blob ? resolve(blob) : reject(new Error('encode')); }, 'image/jpeg', 0.85);
    });
  }

  window.FridgeClient = {
    isArtifact: IS_ARTIFACT,
    getSample: getSample,
    ask: ask,
    explain: explain,
    friendly: friendly,
    shrink: shrink
  };
})();
