/* '사진 칼로리' 화면: 완성된 요리 사진 한 장을 올리면 음식별 열량과 합계를 보여 준다.
   주소 끝이 #kcal 이면 이 화면, 아니면 냉장고 요리 화면을 보여 준다. */
(function () {
  'use strict';
  var L = window.FridgeLogic;
  var C = window.FridgeClient;
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  var kcalText = function (n) { return n.toLocaleString('ko-KR') + 'kcal'; };
  var busy = false;
  var shotUrl = null;

  function showView() {
    var onKcal = location.hash === '#kcal';
    $('fridge-page').hidden = onKcal;
    $('kcal-page').hidden = !onKcal;
    $(onKcal ? 'tab-kcal' : 'tab-fridge').setAttribute('aria-current', 'page');
    $(onKcal ? 'tab-fridge' : 'tab-kcal').removeAttribute('aria-current');
    document.title = onKcal ? '사진 칼로리 · 냉장고 요리사' : '냉장고 요리사';
  }

  function setStatus(text, isError) {
    $('kcal-status').textContent = text;
    $('kcal-status').classList.toggle('error', !!isError);
  }

  function showShot(blob) {
    if (shotUrl) URL.revokeObjectURL(shotUrl);
    shotUrl = blob ? URL.createObjectURL(blob) : null;
    $('kcal-shot').hidden = !blob;
    if (blob) $('kcal-shot').src = shotUrl;
  }

  function renderResult(plate) {
    var box = $('kcal-result');
    box.replaceChildren();
    box.hidden = !plate;
    if (!plate) return;
    var total = el('p', 'kcal-total');
    total.appendChild(el('b', null, '약 ' + kcalText(plate.total)));
    total.appendChild(el('span', null, '사진 속 음식 전체'));
    box.appendChild(total);
    var list = el('ul', 'kcal-foods');
    plate.foods.forEach(function (food) {
      var li = el('li');
      li.appendChild(el('strong', null, food.name));
      li.appendChild(el('span', null, food.kcal == null ? '알 수 없음' : kcalText(food.kcal)));
      if (food.amount) li.appendChild(el('em', null, food.amount));
      list.appendChild(li);
    });
    box.appendChild(list);
    if (plate.note) box.appendChild(el('p', 'kcal-note', plate.note));
    box.appendChild(el('p', 'kcal-note', '사진만 보고 양과 재료를 짐작한 추정치입니다. 실제 열량과 다를 수 있습니다.'));
  }

  async function readPlate(fileList) {
    if (busy) return;
    var file = Array.prototype.find.call(fileList, function (f) { return f.type.indexOf('image/') === 0; });
    if (!file) { setStatus('사진 파일(JPG, PNG 등)만 올릴 수 있습니다.', true); return; }
    busy = true;
    $('kcal-input').disabled = true;
    renderResult(null);
    setStatus('사진 속 음식의 열량을 계산하는 중입니다. 20초쯤 걸립니다…');
    try {
      var blob;
      try { blob = await C.shrink(file); }
      catch (err) { throw C.friendly('이 사진은 열 수 없습니다. JPG나 PNG로 다시 올려 주세요.'); }
      showShot(blob);
      var plate = L.normalizePlate(await C.ask('plate', {}, [blob]));
      if (!plate.foods.length) { setStatus('사진에서 음식을 찾지 못했습니다. 요리가 잘 보이게 다시 찍어 올려 주세요.', true); return; }
      if (plate.total == null) { setStatus('음식은 찾았지만 열량을 계산하지 못했습니다. 다시 올려 주세요.', true); return; }
      renderResult(plate);
      setStatus('음식 ' + plate.foods.length + '가지를 찾았습니다.');
    } catch (err) {
      console.error('사진 칼로리 실패', err);
      setStatus(C.explain(err), true);
    } finally {
      busy = false;
      $('kcal-input').disabled = false;
      $('kcal-input').value = '';
    }
  }

  $('kcal-input').addEventListener('change', function (event) { if (event.target.files.length) readPlate(event.target.files); });
  var drop = $('kcal-drop');
  ['dragenter', 'dragover'].forEach(function (type) {
    drop.addEventListener(type, function (event) { event.preventDefault(); drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (type) {
    drop.addEventListener(type, function (event) { event.preventDefault(); drop.classList.remove('over'); });
  });
  drop.addEventListener('drop', function (event) { if (event.dataTransfer && event.dataTransfer.files.length) readPlate(event.dataTransfer.files); });
  window.addEventListener('hashchange', showView);
  showView();
})();
