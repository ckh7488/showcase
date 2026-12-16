# ATLAS · Interactive Library

**[ATLAS 열기](https://ckh7488.github.io/showcase/)** · [PALA720](https://ckh7488.github.io/showcase/reports/porta-pcb/) · [Balun · 길이와 대칭](https://ckh7488.github.io/showcase/reports/balun-routing/)

설계·실험·분석을 직접 탐색하는 라이브러리입니다. Collections는 기본으로 컬렉션별 보기를 엽니다. 날짜별로 전환하면 현재 폴더와 하위 폴더의 메인 글을 최신순으로 보여 줍니다. 전체 메인 글을 날짜순으로 보려면 상단 경로에서 Collections를 선택합니다. 제목, 설명과 태그를 검색할 수 있습니다.

화면 이름은 **ATLAS**, 부제는 **Interactive Library**, 목록 제목은 **Collections**로 통일합니다. 저장소·공개 URL의 `showcase`와 기존 `showcase-update` 배포 명령은 그대로 사용합니다.

**HTML을 선택한 가장 큰 이유는 인터랙션입니다.** 모델을 돌려 보고, 결과를 선택하고, 조건을 바꾸며 이해할 수 있는 보고서를 만듭니다. 모든 문서는 랜딩페이지와 이어지는 차분한 문서형 톤을 사용합니다.

**[공통 디자인·인터랙션 규칙 → DESIGN.md](DESIGN.md)** — 다른 AI도 보고서를 만들기 전에 이 규칙을 읽습니다. 밝은 회색/흰색 바탕, 짙은 글자, 청록색 강조와 공통 글꼴·여백을 사용하며, `assets/theme.v1.css`를 연결합니다.

## 새 보고서 추가하기

1. `reports/<고유한-이름>/`에 완성된 보고서를 넣습니다. 시작 파일은 `index.html`입니다.
2. 보고서가 사용하는 CSS, JavaScript, 이미지, 3D 모델, 데이터, 글꼴도 같은 보고서 폴더 안에 넣습니다.
3. 실제 보고서 화면을 보여주는 썸네일을 `cover.png` 또는 `cover.webp`로 저장합니다.
4. 루트 `reports.json`의 `reports` 배열에 아래 형식으로 항목을 추가합니다. 최신 날짜가 먼저 나오며 같은 날짜는 등록 순서를 따릅니다.
5. 검증과 브라우저 확인 후 커밋·푸시합니다. `main`에 반영되면 GitHub Actions가 검사하고 Pages에 배포합니다.

```json
{
  "id": "new-report",
  "title": "보고서 제목",
  "summary": "어떤 대상을 다루고 무엇을 확인할 수 있는지 한두 문장.",
  "category": "하드웨어 · 통신",
  "date": "2026-09-10",
  "path": "reports/new-report/",
  "cover": "reports/new-report/cover.png",
  "coverAlt": "썸네일 화면에 나타난 내용을 설명하는 문장",
  "tags": ["3D", "시뮬레이션"]
}
```

`id`는 중복되지 않는 영문 소문자·숫자·하이픈 이름입니다. 폴더 이름과 같아야 합니다. 날짜는 보고서 작성/갱신일이며 `YYYY-MM-DD` 형식입니다. 예시의 필드는 필수이며 태그가 없으면 `[]`를 씁니다. 새 카드 추가를 위해 `index.html`이나 `assets/catalog.js`를 수정할 필요는 없습니다.

## 컬렉션과 하위 폴더

컬렉션은 **폴더**입니다. 열면 현재 위치와 하위 폴더, 개별 문서를 보여 줍니다. 소개가 필요하면 README처럼 반 페이지 안팎의 글을 덧붙일 수 있습니다. 소개가 없어도 되고, 문서가 하나인 폴더도 바로 그 문서로 이동하지 않습니다.

`reports.json`의 `projects`에 최상위 폴더를 등록합니다. RF 전류 프로브 항목에서 실제 구성을 확인할 수 있습니다.

| 필드 | 용도 |
| --- | --- |
| `id`, `title`, `summary` | 같은 단계에서 고유한 영문 소문자·숫자·하이픈 ID, 이름, 카드 한두 문장. 최상위에는 `category`도 씁니다. |
| `intro` | 선택 사항. 일반 텍스트 문단을 배열로 넣습니다. |
| `folders`, `members` | 하위 폴더 배열과 직접 포함할 보고서 ID 배열입니다. 둘 중 하나 이상을 채웁니다. 같은 구조로 더 나눌 수 있습니다. |
| `shortcuts` | 다른 글의 특정 절로 가는 `title`과 `path` 배열입니다. 별도 바로가기 영역에만 표시합니다. |

한 보고서는 한 폴더의 `members`에만 넣습니다. 다른 곳에서 연결할 때는 `shortcuts`를 사용합니다. 폴더는 첫 글의 표지와 가장 최근 글의 날짜를 사용합니다. 자료 목록에서 메인 글과 내부 자료를 함께 검색할 수 있습니다. 날짜별 목록은 검색 중에도 메인 글만 셉니다. 보고서 원본과 주소는 그대로 두고 분류만 바꿀 수 있습니다.

### 메인 글과 내부 자료

보고서에서 `kind`를 생략하면 `main`입니다. `resource`는 폴더에 딸린 자료로, 날짜별 목록에서 제외합니다. 여기서 내부 자료는 목록 구분입니다. 배포한 파일은 직접 주소로도 열 수 있습니다. 이미 다른 글의 폴더에 있는 조립서처럼 주소를 유지해야 할 때만 `owner`에 그 글의 ID를 쓰고 경로는 `reports/<owner>/<파일명>.html`로 둡니다. 표지도 같은 폴더에 둡니다.

### 실험 흐름도

`flow`가 있는 프로젝트는 흐름도를 먼저 엽니다. 기존 폴더는 자료 목록에서 그대로 열립니다. `flow.steps`에는 관련 문서를 묶어 독자가 읽을 순서로 3~6단계를 배치합니다. 실험 날짜는 개별 문서에 기록합니다.

단계마다 `name`, `icon`을 쓰고, `entries`에 문서 1~6개의 `id`, 짧은 `title`, `caption`을 넣습니다. 특정 절을 가리키면 `anchor`를 추가합니다. 별도 조사는 `branch`에 `id`, `name`과 가지를 뻗을 앞 단계 번호 `after`를 넣습니다. 흐름도의 연결은 다른 폴더의 문서를 옮기거나 날짜별 항목을 추가하지 않습니다.

아직 연결할 문서가 없는 예정 단계는 `planned: true`로 표시합니다. 이미 작성된 시험 계획서는 보고서 항목에 `kind: "resource"`와 `planned: true`를 함께 넣습니다. 흐름도와 자료 목록에서는 ‘시험 예정’으로 열 수 있고 날짜별 메인 글에서는 제외됩니다.

RF 전류 프로브 사용 설명서는 A19 원본에서 추린 코어·권선, 지그, 프레임을 필요할 때 나눠 불러옵니다. 원본 `reports/rf-current-probe/assembly-a19.json`을 바꾸면 `python -B scripts/build_probe_manual_meshes.py`로 세 파일을 다시 만들고 `--check`로 좌표와 면 인덱스를 대조합니다. 조립서는 전체 원본을 사용합니다.

RF 전류 프로브의 구매 부품표와 실측 발췌를 갱신할 때는 로컬 원본이 있는 환경에서 `python -B scripts/build_probe_records.py <RF_작업_폴더>`를 실행합니다. [구매 목록](scripts/probe_allocations.csv)에 입고를 대조한 시판품과 PCB만 등록합니다. 출력품은 제작 명세에서 읽습니다. 동일 품번은 한 행으로 모으고 공용품은 구매 총량과 배정을 구분합니다. A03 지그의 단품 구성은 별도로 설치표에서 읽습니다. 원본 메일과 주문·결재 정보는 사이트에 넣지 않습니다. 측정 파일은 12월 10일 세션의 해시를 확인한 뒤 S21만 추출합니다. [구매 부품표](reports/rf-probe-bom/)와 [공진 조사와 F/R 측정 비교](reports/rf-probe-resonance/#sweep)의 데이터를 갱신하면서 기존 다운로드 주소도 유지합니다. CAD 표시용 메시와 이전 설계 문서는 이 명령으로 바뀌지 않습니다.

## 보고서 규칙

- **직접 열리는 HTML:** 클릭 후 별도 설치나 실행 명령 없이 보고서가 열려야 합니다. 서버가 필요한 앱은 정적 배포본을 먼저 만듭니다. 이 사이트에는 Python/Node 백엔드가 없습니다.
- **인터랙션 보존:** 3D 회전·확대, 차트 선택, 슬라이더 등 원래 기능을 유지합니다. HTML을 스크린샷이나 PDF 한 장으로 대체하지 않습니다.
- **폴더 안에 완결:** 공통 스타일 `../../assets/theme.v1.css`와 ATLAS 파비콘 `../../assets/favicon.svg`를 제외하면 다른 보고서나 로컬 작업 폴더에 의존하지 않습니다. 사용하는 버전의 라이브러리와 라이선스를 함께 보관합니다. 임의 CDN 최신 버전으로 바꾸지 않습니다.
- **상대 경로:** `./viewer.js`, `assets/model.glb`처럼 씁니다. `/assets/...`는 GitHub Pages의 `/showcase/` 경로를 벗어나므로 피합니다. 파일명 대소문자도 정확히 맞춥니다.
- **목록 복귀:** 보고서 상단에 `<a href="../../" aria-label="ATLAS 라이브러리로 돌아가기">← ATLAS</a>`를 둡니다. 새 탭을 강제하지 않아 브라우저 뒤로 가기도 자연스럽게 동작하게 합니다.
- **가독성:** 제목·목적·핵심 시각화·결과를 먼저 보여주고, 상세 가정과 출처는 접을 수 있게 구성합니다. 휴대폰에서도 페이지 전체가 가로로 넘치지 않게 합니다.
- **근거 보존:** 시뮬레이션과 실측, 가정과 확정값, 단위·조건·출처를 구분합니다. 한 주파수의 계산값을 전 대역 합격으로 바꾸지 않습니다.
- **게시 범위:** 해당 보고서와 필요한 자료만 올립니다. 비밀 키, 사용자 PC 경로, 원본 설계 전체, 관계없는 문서, 대형 solver 실행 폴더를 무작정 복사하지 않습니다. 이 저장소와 Pages는 공개되어 있습니다.
- **주소 유지:** 게시한 폴더 이름은 그대로 유지합니다. 기존 보고서를 새 보고서로 덮어쓰지 않습니다.

## 로컬 확인

Python 3.10 이상, 추가 패키지 없이 실행할 수 있습니다.

```sh
python scripts/validate.py
python -m http.server 8000
```

`http://localhost:8000/`에서 확인합니다. 파일을 더블클릭한 `file://` 방식은 목록 JSON이나 모델 불러오기를 막을 수 있습니다.

- 카드의 제목/이미지를 클릭해 보고서가 열리는지 확인
- 3D 회전·확대, 구간 전환, 슬라이더 등 실제 기능 확인
- 상세 출처 링크와 이미지/모델 요청에 404가 없는지 확인
- 휴대폰 너비와 큰 화면 모두 확인
- 목록으로 돌아오기 및 직접 보고서 URL 접속 확인

검사기는 등록 항목, 중복 이름, 날짜, 파일 존재, HTML/CSS 상대 링크, 대소문자, 큰 파일을 확인합니다. **JavaScript 실행·동적으로 불러오는 파일·외부 링크의 응답·수치 분석의 타당성은 브라우저/내용 검토로 별도 확인해야 합니다.**

## 배포

### FreeBSD · Bastille jail

**[처음 설치와 갱신 방법](deploy/freebsd/README.md)**

로컬에서 보고서를 수정해 `push`한 뒤, jail 안에서 `showcase-update` 한 번 실행하면 최신 보고서와 목록을 반영합니다. 별도 폴더에서 검사·빌드한 후 웹 루트를 교체하므로 실패하면 기존 사이트가 유지됩니다. 상태 확인과 이전 버전 복구도 지원합니다.

```sh
# 처음 설치 후, Bastille 호스트에서 실행
bastille cmd JAIL_NAME /usr/local/bin/showcase-update
```

### GitHub Pages

`.github/workflows/pages.yml`이 `main` 푸시 때 검증 → 정적 파일 묶기 → GitHub Pages 배포를 실행합니다. PR에서는 검증만 합니다. 검증에 실패하면 새 배포를 진행하지 않습니다.

처음 설정할 때 저장소 **Settings → Pages → Source: GitHub Actions**를 선택합니다. 이후에는 보고서 추가와 푸시만 하면 됩니다. 배포 상태는 **Actions → Validate and publish reports**에서 확인합니다.

`python scripts/build.py`는 배포할 파일만 `_site/`에 복사합니다. 기존 `_site/`가 없는 깨끗한 체크아웃에서 실행합니다. README·스크립트·개발 의존성은 사이트 배포 묶음에 포함하지 않습니다.

참고: [GitHub Pages 공식 문서](https://docs.github.com/en/pages) · [GitHub 공식 정적 사이트 배포 워크플로](https://github.com/actions/starter-workflows/blob/main/pages/static.yml)

## 구조

```text
index.html                 # 보고서 목록 화면
reports.json               # 카드 등록부: 새 보고서마다 한 항목
assets/                    # 목록 화면·공통 문서 테마
reports/
  porta-pcb/
    index.html             # 이번 통합 보고서
    assembly.html          # 전체 기구 3D
    viewer.js              # PCB 3D
    cover.png
    vendor/                # 이 보고서가 사용하는 라이브러리
    records/               # 상세 해석 기록의 정적 스냅샷
scripts/                   # 검증·배포 파일 묶기
deploy/freebsd/             # jail용 갱신 도구·Nginx 설정·설치 안내
.github/workflows/         # 자동 검증·배포
```

## 다른 AI에게 전달할 요청 예시

> 이 저장소의 AGENTS.md, README.md, DESIGN.md를 읽고, HTML 보고서를 reports/새이름/에 추가해 줘. 공통 테마를 연결해 기존 문서와 톤을 맞추고, 핵심 구조·비교를 직접 조작할 수 있게 만들어 줘. reports.json에 카드 한 개를 등록하고, 수치의 근거를 유지하면서 로컬 검증과 브라우저 테스트 후 배포해 줘. 배포 완료와 실제 URL 동작까지 확인해 줘.
