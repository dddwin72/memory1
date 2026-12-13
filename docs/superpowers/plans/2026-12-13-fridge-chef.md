# 냉장고 요리사 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 재료(태그·사진)와 끼니를 넣으면 Claude가 요리 3가지와 레시피를 추천하고 예시 사진을 붙여 보여주는 claude.ai 아티팩트.

**Architecture:** 정적 한 페이지. 순수 로직(`logic.js`)과 화면(`index.html`)을 나누고, Claude 호출은 아티팩트 `sample` 기능(`images:true`)으로 한다. 요리 사진은 아티팩트 파일로 함께 싣는다.

**Tech Stack:** HTML/CSS/vanilla JS, node:test, Playwright(1회 화면 확인), claude-artifacts publish_files.

**Spec:** `docs/superpowers/specs/2026-12-13-fridge-chef-design.md`

## Global Constraints
- 외부 이미지·fetch 금지(아티팩트 CSP). 글꼴은 Google Fonts만.
- Claude가 준 값은 textContent로만 넣는다.
- 한국어, 모바일 우선, 밝은/어두운 테마 모두.
- 사진은 JPEG, 위키미디어 공용, 출처 표기.

## Review Focus
- Claude가 JSON이 아닌 답·요리 3개 미만·빠진 필드를 줄 때 → 정상화하거나 다시 시도 안내.
- 목록에 없는 사진 id → 이름 판으로 대체.
- 재료 중복·공백·쉼표 구분 입력 → 정리해서 태그 하나씩.
- sample 없음/거부/한도 초과 → 안내 문구, 무한 재시도 없음.
- 큰 사진 업로드 → 축소 후 전송, 이미지가 아닌 파일은 거부.

---

### Task 1: 요리 사진 묶음
**Files:** Create `fridge-chef/photos/*.jpg`, `fridge-chef/photos.json` (`[{id,name,file,credit,license,source}]`)
- [ ] 한식 가정식 40~50종을 위키미디어 공용에서 찾아 640px JPEG로 저장
- [ ] 사진을 눈으로 확인해 요리와 맞지 않는 것은 제외
- [ ] Commit

### Task 2: 순수 로직
**Files:** Create `fridge-chef/logic.js`, Test `fridge-chef/logic.test.mjs`
**Produces:** `parseIngredients(text, existing) -> string[]`, `defaultMeal(hour) -> 'breakfast'|'lunch'|'dinner'` (5–10 아침, 11–15 점심, 그 외 저녁), `buildRecipePrompt({ingredients, meal, exclude, photos}) -> string`, `normalizeRecipes(value, photoIds) -> Recipe[]`(정확히 3개 아니면 throw), `buildVisionPrompt() -> string`, `normalizeIngredientList(value) -> string[]`
- [ ] 위 Review Focus 앞의 세 줄을 포함한 실패하는 테스트 작성 → 실패 확인
- [ ] 구현 → 통과 확인 → Commit

### Task 3: 화면과 Claude 연결
**Files:** Create `fridge-chef/index.html`
**Consumes:** Task 2 함수, `photos.json`
- [ ] 입력(태그, 사진 업로드·축소), 끼니 선택, 결과 카드 3장, 다시 추천, 오류·미지원 안내, 사진 출처
- [ ] sample을 흉내 낸 상태로 화면을 1회 확인하고 고칠 점 반영 → Commit

### Task 4: 게시
- [ ] publish_files로 게시 → declare_capabilities `{sample:{images:true}}` → 푸시
