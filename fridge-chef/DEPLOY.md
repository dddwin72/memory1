# 냉장고 요리사 — Firebase 배포 방법

웹페이지는 Firebase Hosting, 서버(`/api/ask`)는 Cloud Functions(2세대)로 올립니다.
서버가 Claude API를 부르므로 **Claude API 키**와 **Firebase Blaze(종량제) 요금제**가 필요합니다.

## 1. 한 번만 하는 준비

1. <https://console.firebase.google.com> 에서 프로젝트를 만들고 요금제를 Blaze로 바꿉니다.
2. <https://console.anthropic.com> 에서 API 키를 만듭니다.
3. 내 컴퓨터에 Node.js 22를 설치하고, 이 저장소를 내려받은 뒤:

```bash
npm install -g firebase-tools
```

```bash
firebase login
```

```bash
cd fridge-chef
```

프로젝트는 `.firebaserc`에 `cooker-today`로 적혀 있습니다. Firebase 콘솔의 프로젝트 ID가 다르면
(예: `cooker-today-1a2b3`) 아래 명령으로 바꿉니다.

```bash
firebase use --add
```

```bash
cd functions && npm install && cd ..
```

```bash
firebase functions:secrets:set ANTHROPIC_API_KEY
```

마지막 명령은 키를 물어봅니다. 키는 Google Secret Manager에만 저장되고 코드에는 들어가지 않습니다.

## 2. 배포

```bash
firebase deploy
```

끝나면 `https://cooker-today.web.app` 주소로 열립니다.

## 3. hosting.kr 도메인 연결

사이트 주소는 `cooker.today` 입니다.

1. hosting.kr에서 `cooker.today`를 구입합니다.
2. Firebase 콘솔 → Hosting → **커스텀 도메인 추가**에 `cooker.today`를 입력합니다.
   `www.cooker.today`도 쓰려면 한 번 더 추가하고 "cooker.today로 리디렉션"을 고릅니다.
3. Firebase가 보여 주는 레코드(TXT 1개, A 또는 CNAME)를
   hosting.kr → 나의 서비스 → 도메인 관리 → **DNS 레코드 설정**에 그대로 넣습니다.
   (네임서버는 hosting.kr 기본 네임서버 그대로 둡니다.)
4. 몇 분~몇 시간 뒤 Firebase 콘솔에 "연결됨"이 뜨고 HTTPS 인증서가 자동 발급됩니다.

## 사용량 제한

`functions/index.js`에서 바꿀 수 있습니다: 한 사람당 10분에 30번, 전체 하루 500번, 동시에 뜨는 서버 2대.
제한은 서버 메모리에만 있어 서버가 새로 뜨면 초기화됩니다. Anthropic 콘솔에서 월 지출 한도도 함께 걸어 두세요.

## 테스트

```bash
node --test
```
