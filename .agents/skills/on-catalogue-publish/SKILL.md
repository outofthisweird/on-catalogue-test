---
name: on-catalogue-publish
description: >-
  Audits Figma lookbook changes against on-catalogue-test, converts only changed spreads,
  cutouts, and QR stickers, runs integrity and build checks, and publishes only the delta
  to main and gh-pages. Use when the user asks to check Figma changes, sync/update the
  catalogue, audit assets, or publish/deploy changes ("변경점 체크", "변경점만 퍼블리싱",
  "피그마 동기화", "카탈로그 배포", "업로드 직전까지").
---

# On Catalogue — Incremental Change Audit & Publish

`on-catalogue-test` 저장소에서 Figma 변경점만 선별해 변환·검증하고, `main`과 `gh-pages`에 변경분만 안전하게 퍼블리싱하는 표준 루틴이다.

## 대상 Figma 구조 및 제외 규칙

- **Figma 파일**: `fileKey: qvnmmxu45itHW31SvUsDLB`
- **반영 대상**: 각 카테고리 페이지(`AD`, `TR`, `PR`, `PTE`, 추후 `PO` 완성 시)의 **정식 섹션 내부** 프레임과 QR 섹션만 반영한다.
- **무시 대상**:
  - 섹션 바깥에 놓인 임시 시안·실험 프레임
  - `PO · 제품 시안`의 원재료 갤러리 프레임, `작업 · 소스` 페이지

## 워크플로우

### 1. Figma 변경점 파악
1. `figma_figma` MCP `get_metadata`로 최상위 페이지 목록을 조회한 뒤, 각 카테고리 페이지 메타데이터를 `src/data/testBuildFolders.ts`와 대조한다.
   - 만약 Figma MCP가 `Unauthorized`를 반환하면, 사용자에게 Plugins Manager에서 Figma 재로그인을 안내하고 멈춘다.
2. 변경·추가된 노드만 식별한다:
   - **스프레드 프레임 (`1440×1024`)**: 새 페이지 추가 또는 레이어/이미지 교체 여부
   - **컷아웃**: 좌표(`1440×1024` 기준) 또는 이미지 변경 여부
   - **QR 섹션**: 새로 추가·교체된 QR 스티커 여부

### 2. 변경된 에셋만 추출 및 변환
변경이 없는 기존 에셋은 건드리지 않는다. 변경·추가된 에셋만 `download_assets`로 내려받은 뒤 [convert-asset.mjs](../../../scripts/convert-asset.mjs)로 변환한다.

- **스프레드 (`3x PNG` → `4320×3072` sRGB JPG, <5MB)**:
  - `download_assets` 호출 시 반드시 `defaultScale: 3, defaultFormat: "png"` 사용 (1x 금지).
  - 기존 스프레드 교체 시 파일명 버전(`-vN`)을 올려 브라우저/PWA 캐시를 무효화한다.
  ```bash
  node scripts/convert-asset.mjs spread <exported-3x.png> public/assets/<folder>/<NAME>-v<N>.jpg
  ```
- **컷아웃 (3x~4x JPG, <5MB)**:
  ```bash
  node scripts/convert-asset.mjs cutout <exported.png> public/assets/cutouts/<id>.jpg
  ```
- **QR 스티커 (`450×522` PNG)**:
  - **중요**: `download_assets`의 `rawImages` 순서는 캔버스 좌→우 순서와 다를 수 있다. 반드시 섹션 `export.png`와 각 `rawImage`를 QR 디코딩(SKU 비교)으로 1:1 대조한 뒤 변환한다.
  ```bash
  node scripts/convert-asset.mjs qr <raw-qr.png> public/assets/qr/<id>.png "<Label>"
  ```
- `src/data/testBuildFolders.ts`에 변경된 경로·좌표·QR 항목만 반영한다.
- 교체로 인해 더 이상 참조하지 않는 이전 파일은 `node scripts/audit-catalogue.mjs --prune`으로 정리한다.

### 3. 점검 및 프리뷰 빌드 (업로드 직전)
```bash
npm run publish:preview
```
[publish-changes.mjs](../../../scripts/publish-changes.mjs)가 아래를 순서대로 자동 수행하고 **커밋·푸시 직전에 멈춘다**:
1. [audit-catalogue.mjs](../../../scripts/audit-catalogue.mjs): 누락 에셋, 미사용 고아 파일, 전체 스프레드 `4320×3072` 해상도, PWA 5MB 상한, QR `450×522` 규격 점검
2. `npx tsc --noEmit` + `VITE_BASE_PATH=/on-catalogue-test/ npm run build` (`prebuild`에서 `build-display-images.mjs`가 변경된 스프레드의 `2880×2048` 표시용 이미지만 증분 생성)
3. `dist/index.html`의 `/on-catalogue-test/` 경로 확인
4. 임시 `git worktree`로 현재 `gh-pages`와 `dist/`의 정확한 델타(추가/수정/삭제 파일) 계산

이 시점에서 **새로 업로드될 변경점 요약(파일 목록, SKU/라벨, 제외 항목)**을 사용자에게 보고하고 확인을 받는다.

### 4. 확인 후 변경점만 퍼블리싱
사용자가 확인하면 아래 명령 한 줄로 `main` 커밋·푸시 및 `gh-pages` 델타 배포를 완료한다:
```bash
npm run publish:execute -- --message "<커밋 메시지>"
```
- `main`에 변경이 없으면 `main` 커밋을 생략하고, `dist/`가 `gh-pages`와 다를 때만 `gh-pages`에 배포한다.
- 배포 후 라이브 URL: `https://outofthisweird.github.io/on-catalogue-test/`
