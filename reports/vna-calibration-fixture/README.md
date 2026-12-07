# 평판 교정지그 · A03

ATLAS의 독립 보고서다. 프로브를 올리기 전 **빈 A03 평판 지그 자체**의 PCB 구조와 1–500 MHz S-파라미터(openEMS 해석 vs VNA 실측 Sim→Real)를 다룬다.

프로브 장착 후 발생한 75–79 MHz 외피 공진 추적은 `rf-probe-resonance`, 분할 코어·하우징 조립과 사용법은 `rf-current-probe`, 이더넷 케이블용 발룬 지그는 `ethernet-vna-fixture`에서 각각 다룬다.

## 내용과 상호작용

- **01 PCB 구조:** 실제 A03 PCB에서 추출한 앞/뒤 동박, 외곽·두 창·홀. SIG(중앙 브리지)와 GND(창 바깥 귀환) 강조, 중앙 확대, 전체 복귀.
- **02 빈 지그 Sim → Real:** 1–500 MHz `openEMS`(직각·수직 SMA 모델)의 `S21`, `S11`, `∠S21`, `K` 탐색과 1–150 MHz 빈 지그 실측 `|S21|` 대조(최대 0.13 dB 차).
- **03 차이 원인:** PEC/무손실 대비 실제 손실, FR-4 유전율/기준면 위상 오차, 직각 SMA 론치 기생 성분 요약 및 1–500 MHz 풀 2포트 `.s2p` 재측정 계획.
- **04 제작·BOM:** A03 단품 4행 BOM(`bom.csv`, `bom.json`)과 원본 해시 링크.

## 데이터 파일

- `board-data.js`, `board-source.json`: A03 KiCad PCB 원본 좌표(뒷면은 앞면 투시). 제조 원본을 대체하지 않는다.
- `sim-curves.js`: `sma_port_repair_20261027`의 직각·수직 SMA openEMS 복소 결과(1–500 MHz)와 빈 지그 실측 `|S21|`(1–150 MHz).
- `results.json`, `results.js`: 초기 9개 빈 지그 변형 모델(100/300/500 MHz) 보존 데이터.
- `bom.csv`, `bom.json`: A03 1대 설치 수량.

## 변경 이력

- 2026-12-07: 프로브 교정 절차·공진 설명 중복을 제거하고 빈 지그 A03 독립 보고서(Sim→Real 중심)로 개편. 1–500 MHz 풀 2포트 `.s2p` 재측정 후 `sim-curves.js`의 실측 `S11`/`S21`/위상/손실 데이터를 추가 예정.
