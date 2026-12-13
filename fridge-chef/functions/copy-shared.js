'use strict';
/* 배포 직전에 실행: 웹페이지와 같이 쓰는 logic.js, photos.js 를 함수 폴더로 복사한다. */
const fs = require('node:fs');
const path = require('node:path');
['logic.js', 'photos.js'].forEach((name) => {
  fs.copyFileSync(path.join(__dirname, '..', name), path.join(__dirname, name));
});
