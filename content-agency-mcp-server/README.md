# content-agency-mcp-server

동네 예약형 매장(미용실, 필라테스, 네일샵 등)의 블로그·플레이스·인스타 콘텐츠 대행 업무를 Claude가 직접 관리할 수 있게 해 주는 MCP 서버입니다.

데이터는 JSON 파일 하나(`data.json`)에 저장되고, 외부 API나 API 키는 필요 없습니다. 저장소의 `.mcp.json` 설정으로는 이 파일을 GitHub의 `agency-data` 브랜치에 보관합니다(아래 "데이터 보관" 참고).

## 도구

| 도구 | 하는 일 |
|---|---|
| `agency_create_client` | 고객 매장 등록 (업종, 지역, 채널, 월 요금, 월 발행 건수, 톤) |
| `agency_update_client` | 매장 정보·상태 변경 (`active` / `paused` / `churned`) |
| `agency_list_clients` | 매장 목록 (상태·채널·검색어 필터, 페이지 나눔) |
| `agency_delete_client` | 매장과 그 매장의 콘텐츠를 영구 삭제 (매장 이름을 정확히 입력해야 실행) |
| `agency_get_client` | 매장 상세 + 콘텐츠 현황 + 최근 콘텐츠 10개 |
| `agency_create_content` | 콘텐츠 저장 (blog / place / instagram, 해시태그, 예약일) |
| `agency_update_content` | 수정, 작업 단계 이동: draft → review → approved → scheduled → published |
| `agency_delete_content` | 콘텐츠 영구 삭제 |
| `agency_get_content` | 콘텐츠 본문 보기 |
| `agency_list_contents` | 콘텐츠 목록 (매장·채널·상태·검색어·기간 필터) |
| `agency_get_schedule` | 기간별 발행 캘린더 + 승인됐지만 날짜 없는 글 |
| `agency_monthly_report` | 월 매출, 매장별 발행/약속 건수, 부족분 경고 |

목록·조회 도구는 `response_format`으로 `markdown`(기본) 또는 `json`을 고를 수 있습니다.

## 설치

Node.js 20 이상이 필요합니다.

```bash
cd content-agency-mcp-server
npm install
npm run build
```

## Claude Code에 연결

저장소 루트에서:

```bash
claude mcp add content-agency -- node content-agency-mcp-server/dist/index.js
```

데이터 파일 위치를 바꾸려면 (기본값 `~/.content-agency/data.json`):

```bash
claude mcp add content-agency -e CONTENT_AGENCY_DATA=/path/to/data.json -- node content-agency-mcp-server/dist/index.js
```

## 데이터 보관

환경 변수로 저장 방식을 정합니다.

| 변수 | 뜻 |
|---|---|
| `CONTENT_AGENCY_GIT_BRANCH` | 설정하면 `data.json`을 이 git 브랜치에 보관 (저장소 `.mcp.json`은 `agency-data`) |
| `CONTENT_AGENCY_WORKTREE` | 그 브랜치를 꺼내 두는 폴더 (기본 `~/.content-agency/worktree`) |
| `CONTENT_AGENCY_GIT_REMOTE` | push할 원격 저장소 (기본 `origin`) |
| `CONTENT_AGENCY_DATA` | 브랜치를 쓰지 않을 때 데이터 파일 위치 (기본 `~/.content-agency/data.json`) |

브랜치 보관을 켜면:

- 서버는 저장소와 별도의 worktree 폴더에 브랜치를 꺼내 두므로, 작업 중인 코드 checkout은 건드리지 않습니다.
- 변경할 때마다 먼저 원격의 최신 데이터를 받고, 바꾼 뒤 커밋해서 push합니다. 변경 하나가 커밋 하나입니다.
- 다른 세션이 먼저 push했으면 최신 데이터 위에 그 변경을 다시 적용합니다(최대 8번).
- GitHub에서 최신 데이터를 받지 못하거나 push에 실패하면, 그 변경은 되돌리고 "Not saved" 오류로 알려 줍니다. GitHub에 올라간 변경만 저장된 것으로 칩니다.

## Claude Desktop에 연결

`claude_desktop_config.json`에 추가:

```json
{
  "mcpServers": {
    "content-agency": {
      "command": "node",
      "args": ["/절대경로/content-agency-mcp-server/dist/index.js"]
    }
  }
}
```

## 사용 예

- "강남 라온 헤어살롱을 월 30만원, 블로그+인스타 월 4건으로 등록해줘"
- "라온 헤어살롱 톤에 맞춰 겨울 레이어드컷 블로그 글 써서 초안으로 저장해줘"
- "이번 주 발행 일정 보여줘"
- "이번 달 실적 보고서 만들어줘, 발행 건수 모자란 매장 알려줘"

## 확인

```bash
npm run build && npm run smoke
```

`npm run sync-test`는 임시 git 원격 저장소를 만들어, 두 세션이 동시에 쓴 변경이 모두 남는지 확인합니다.

`smoke`는 임시 데이터 파일로 서버를 띄워 등록 → 작성 → 발행 → 일정 → 보고서 흐름 전체를 호출해 봅니다. 대화형으로 살펴보려면 `npx @modelcontextprotocol/inspector node dist/index.js`를 실행하세요.
