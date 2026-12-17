# On Catalogue (`on-catalogue-test`) 작업 지침

## 1. Figma 소스 및 기준 좌표계
- **Figma 파일**: `fileKey: qvnmmxu45itHW31SvUsDLB` (`Page 1`, `node-id=0-1`)
- **스프레드 기준 프레임**: `1440 × 1024`
- `src/data/testBuildFolders.ts`의 모든 컷아웃 좌표(`x`, `y`, `width`, `height`)는 실제 이미지 픽셀 크기가 아니라 **`1440 × 1024` 디자인 좌표계** 기준으로 작성한다.

## 2. 룩북 이미지 에셋 추출 및 교체 규칙
- **전체 페이지(스프레드) 해상도**:
  - 1x(`1440×1024`) 추출 금지. Figma에서 스프레드 프레임을 추출할 때는 반드시 **3x (`4320 × 3072`, `defaultScale: 3`, `defaultFormat: "png"`)**로 먼저 내보낸다.
  - Retina(2x) 디스플레이 표시 및 핀치 줌 확대 시에도 텍스트·사진이 선명하게 유지되어야 한다.
- **변환 및 용량 제한**:
  - 추출한 3x PNG는 `sips -s format jpeg -s formatOptions 90`으로 고품질 JPG 변환 후 `public/assets/<folder>/`에 저장한다(`sRGB IEC61966-2.1` 프로파일 유지).
  - `vite.config.ts`의 PWA Workbox 프리캐시 상한(`5MB`)을 넘지 않도록 모든 이미지 파일은 **5MB 미만**으로 유지한다.
  - 변환 후 `sips -g pixelWidth -g pixelHeight`로 `4320 × 3072`인지 확인하고, 배경이 흰색으로 정상 합성되었는지 확인한다.
- **화면 표시용 이미지 (`public/assets/display/`, 자동 생성)**:
  - `npm run dev` / `npm run build` 직전에 `scripts/build-display-images.mjs`가 3x 원본에서 `2880 × 2048` JPG를 자동 생성·정리한다. 직접 편집하거나 커밋하지 않는다(`.gitignore` 대상).
  - 평소 화면은 이 파일을, 핀치 줌은 3x 원본을 쓴다. `testBuildFolders.ts`의 `src`에는 지금처럼 원본 경로만 적는다.
- **캐시 무효화 및 미사용 파일 정리**:
  - 기존 스프레드 이미지를 수정·교체할 때는 파일명 버전을 올리거나 확장자를 변경(예: `AD-v3.jpg`, `TR-v3.jpg`)하여 브라우저 및 PWA Service Worker 캐시가 즉시 갱신되게 한다.
  - 교체 후 더 이상 참조하지 않는 이전 이미지 파일은 `public/assets/`에서 삭제해 프리캐시 용량 낭비를 막는다.
- **개별 컷아웃 샷 (`public/assets/cutouts/*.jpg`)**:
  - 탭 확대용 개별 샷은 3x~4x 고해상도 JPG를 유지한다.

## 3. 고해상도 렌더링 및 GPU 합성 규칙 (Safari / iPadOS 대응)
- **3D `perspective` 격리**:
  - `perspective`는 전체 스테이지나 이미지 스택 부모 요소에 걸지 않는다.
  - 실제로 3D 회전 애니메이션이 일어나는 요소(예: 폴더 앞덮개 flap 전용 래퍼)에만 국한해 적용한다.
- **`will-change: transform` 상시 고정 금지**:
  - 정지 상태의 스프레드 카드에 `willChange: 'transform'`을 상시 적용하지 않고, 움직이는 동안에만 활성화한다.
  - 핀치 줌 컨테이너(`PinchZoomPreview`)에도 `willChange: 'transform'`을 고정하지 않는다(Safari/WebKit이 초기 1x 텍스처로 래스터를 고정해 확대 시 흐려지는 현상 방지).

- **스프레드·컷아웃은 `<img>` 대신 `BitmapCanvas`로 표시**:
  - 디코딩은 워커(`src/lib/bitmapWorker.ts`)에서 미리 끝내고, 완성된 캔버스를 `src/lib/bitmapStore.ts`가 보관했다가 옮겨 붙인다. 큰 이미지를 `<img>`나 `new Image()`로 직접 띄우면 디코딩 때문에 화면이 멈춘다.
  - 애니메이션 중에는 `holdPrefetch()`로 미리 디코딩을 멈춘다(WebKit은 디코딩과 합성이 겹치면 끊긴다).

## 4. 변경 후 검증 절차
- 이미지나 코드 수정 후 반드시 아래 검증을 통과시킨다:
  1. `npx tsc --noEmit && npm run build` — 타입 에러, 빌드 오류, Workbox 프리캐시 경고 없음 확인
  2. `sips -g pixelWidth -g pixelHeight dist/assets/all-day/* dist/assets/train/*` — 모든 스프레드 해상도가 `4320 × 3072`인지 확인

## 5. GitHub Pages 배포 규칙
- **라이브 URL**: `https://outofthisweird.github.io/on-catalogue-test/`
- `main`에 변경 사항을 커밋·푸시할 때는 **항상 `gh-pages` 브랜치도 함께 갱신·푸시**해 라이브 사이트에 즉시 반영되도록 한다.
- 배포 빌드 명령:
  - `VITE_BASE_PATH=/on-catalogue-test/ npm run build`
  - `dist/` 결과물과 `.nojekyll` 파일을 `gh-pages` 브랜치 루트에 반영 후 `git push origin gh-pages` 실행
- 배포 전 `dist/index.html`의 에셋 경로가 `/on-catalogue-test/`로 시작하는지 확인한다.

## 6. QR 스티커 규격 및 Figma QR 관리 규칙
- **QR 데이터(페이로드)**: 제품명이 아니라 **On 11자리 SKU(품번)** 문자열을 그대로 인코딩한다 (`[카테고리 1/2/3][성별 M/W/U][세대 E/F/G][시즌+모델ID 4자리][컬러코드 4자리]`, 예: `1WG31542563`).
- **스티커 PNG 규격 (`public/assets/qr/*.png`)**:
  - 캔버스 `450 × 522`, 순백색 배경(`#FFFFFF`), QR `327 × 327` (`x=63, y=63`, `M` 에러 보정, 보간 없음), 하단 중앙 영문 카테고리 라벨(`Inter`/`Helvetica Neue`, `37px`).
  - 생성 후 반드시 바코드 디코더(macOS Vision 등)로 SKU 문자열이 정확히 읽히는지 검증한다.
- **Figma QR 이미지 fill 크롭/스케일 버그 주의**:
  - 기존 `IMAGE` fill의 `scaleMode`를 바꿀 때 `{ ...f, scaleMode: 'FIT' }`처럼 스프레드 복사하면 기존 `scalingFactor: 0.5`나 `imageTransform`(CROP 잔여값)이 남아 캔버스에서 1/4만 잘려 보이는 이슈가 발생한다.
  - 수정 시 `scalingFactor`/`imageTransform`을 제거한 순수 fill(`{ type: 'IMAGE', scaleMode: 'FIT', imageHash }`)로 교체하거나, 문제가 남는 노드는 삭제 후 새 `RECTANGLE`을 만들어 깨끗한 `public/assets/qr/*.png`를 `upload_assets`로 재업로드한다.
- **Figma QR 섹션 레이아웃 규격**:
  - 각 페이지의 QR 섹션(`ADQR`, `TRQR`, `PRQR`, `PTEQR`, `POQR`)은 `#F4F4F5` 배경 + 가로 Auto Layout(`gap 20px`, `padding 32×28px`)으로 정리하며, 각 카드는 상단 고정 높이 제품명(`176×36px`, 중앙·하단 정렬) + 하단 흰색 둥근 QR 카드(`r=8`, `#E4E4E7` 테두리) 구조를 유지한다.

## 7. 레코드 크레이트 룩북 (`src/crate/`, 사이트 첫 화면)
- **진입 경로**: 사이트는 크레이트(`CrateApp`) 하나뿐이다. 이전 폴더 룩북(파일철 화면, `?view=folder`)과 그보다 이전 버전(`?legacy=1`)은 main에서 지웠고, 지우기 직전 상태가 원격 브랜치 `archive/folder-lookbook`에 그대로 보관돼 있다. 되살릴 때는 그 브랜치에서 파일을 꺼내 온다.
- **오프라인 캐시**: `CrateApp`이 처음 열릴 때 화면용 이미지를 미리 받은 뒤(`warmDisplayBytes`) 서비스 워커를 등록한다(`registerServiceWorker`). 이 호출을 지우면 매장 iPad의 오프라인 캐시가 동작하지 않는다.
- **스타일**: main은 **B(종이 비침, 넘어가는 카드가 뒤집혀 종이 뒷면이 비침)** 하나만 있다. 비교용 C(앞면만)와 B/C 전환 스위치 코드는 main에서 완전히 제거했고 `redesign/crate` 브랜치에만 남아 있다. C 작업은 그 브랜치에서 하고, main에 C 코드나 스위치를 다시 넣지 않는다. 그 브랜치를 main에 그대로 병합하면 C가 다시 들어오므로 병합하지 않는다.
- **파일 구성**:
  - `crateItems.ts`: 카드 목록. 카테고리 순서는 그대로 두고 **카테고리 안에서는 표지가 앞, 딸린 페이지가 뒤**가 되도록 뒤집은 슬롯 순서(`STACK_ORDER`/`STACK_ITEMS`/`SLOT_OF`)를 쓴다. `CrateApp`의 `current`·`openIndex`는 슬롯 번호이고, 전체화면 뷰어는 원래 항목 번호로 동작하므로 경계에서 `SLOT_OF`로 변환한다.
  - `crateLayout.ts`: `poseCard()`가 카드 하나의 각도·위치·겹침 순서·블러 단계를 계산한다. 조절값 기본값은 `DEFAULT_PARAMS`.
  - `crateEngine.ts`: 드래그·플릭·휠·키보드 물리와 스프링. React 렌더 없이 자체 rAF로 돈다. `settle`(앞 카드가 솟는 정도)과 `tilt`(멈춤 자세↔넘김 자세 각도 비율)를 따로 낸다.
  - `CrateViewer.tsx`: 전체화면(좌우 넘김, 아래/위 쓸기·탭으로 닫기, 카테고리 선택, 남/녀 정렬 토글, 컷아웃·QR·핀치 줌).
  - `ProgressiveBlur.tsx`: 화면 가장자리 점진 배경 흐림(반경이 커지는 `backdrop-filter` 여러 겹 + 겹치는 마스크). 탐색 화면 위아래와 전체화면 양옆에 쓴다.
  - `TunePanel.tsx`: 개발 서버에서 `?tune=1`일 때만 뜨는 조절 패널. 배포 빌드에는 절대 나오지 않게 유지한다.
- **카드별 피사계심도 블러**: `scripts/build-display-images.mjs`가 빌드 때 `public/assets/display/blur{1,2,3}/…webp`(가우시안, 투명 여백+옅은 테두리 포함)를 만든다. 선명한 층은 항상 불투명하게 두고 블러 층을 그 위에 겹쳐 페이드한다(카드가 비쳐 보이지 않게). 블러 층의 `visibility`는 `'visible'`이 아니라 `''`로 둔다. `'visible'`로 두면 숨긴 카드의 층이 화면에 남아 이미지가 화면을 가리는 버그가 난다.
- **겹침 순서(B)**: 아래로 나가는 카드는 옆으로 완전히 선(`skimCross`) 뒤에야 들어오는 카드 뒤로 간다(`stackRank`). 절반 지점에서 바꾸면 느린 움직임에서 덜컹거린다.
- **대기 모드**: 처음 열 때와 60초 동안 입력이 없을 때 한 장씩 부드럽게 넘어가며 끝에서 처음으로 돌아간다(`goTo(i, soft=true)`). 전체화면이 열려 있으면 먼저 닫는다. 입력이 들어오면 바로 사람에게 조작을 넘긴다. 기울기는 이동 전체에 걸쳐 고르게 바뀌어야 하고, B에서 카드가 뒤집히는 순간이 정확히 옆으로 선 때와 맞아야 덜컹이지 않는다.
- **글자 레이어**: 제목·카테고리·페이지 번호는 `TEXT_Z`(4000)로 모든 카드·효과 위에 둔다(카드 최대 2000, 전체화면 5000).
- **대상 화면**: 가로 화면(iPad, 가로로 든 휴대폰)만 상정한다. 세로 화면은 고려하지 않는다.
- **미리보기 사이트**: `https://outofthisweird.github.io/on-catalogue-crate/`(저장소 `outofthisweird/on-catalogue-crate`, `gh-pages`에 빌드 결과물만 있음). `redesign/crate` 브랜치에서 `VITE_BASE_PATH=/on-catalogue-crate/ VITE_CRATE_SITE=1 npm run build`로 만들고(main은 루트가 이미 크레이트라 `VITE_CRATE_SITE`가 필요 없다), **준하님이 명시적으로 요청할 때만** 올린다. 현재 올라가 있는 것은 B 고정 이전의 B/C 비교 버전이다.
