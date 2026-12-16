# 79 MHz 공진 조사 · 측정과 계산 근거

[공진 조사 본문](./) · [10월 ①·② 그래프](./#october) · [10~11월 결선, 사진, 해석](evidence.html) · [12월 5회 전 대역 비교](./#sweep)

## 10월 29일 · A03 장착 통과와 헤드 전달

[10월 구간 CSV](october.csv)에는 68~84 MHz의 실측 129점, 복소 S21과 ①의 S22, S21 크기 dB가 있다. `_ratio_change_dB`는 각 ②를 첫 ①로 나눈 뒤 첫 주파수 기준으로 정규화한 계산값이다. 화면은 ①을 바꾸면 [실측 곡선](october.js)에서 다시 계산한다.

측정 묶음 4028d78의 `probe/20261028_164117_probe/` 아래 S2P를 읽었다. 폴더는 28일에 시작했고 아래 시각은 **29일 파일 헤더의 저장 시각**이다. P1 구동, P2 수신, 1~200 MHz 선형 1,601점, 간격 124.375 kHz, −20 dBm, IF 1 kHz, 평균 4회. 같은 임시 SOLT 교정을 재사용했고 추가 어댑터의 영향은 포함돼 있다.

| 구분 | S2P 이름 | 저장 시각 KST |
|---|---|---|
| ① 첫 장착 통과 | `fixture_through_head_loaded` | 07:19:02 |
| ① 장착 통과 반복 | `fixture_through_head_loaded_repeat01` | 07:20:16 |
| ② 오전 최초 전달 | `probe_transfer_Lm20` | 07:38:49 |
| ② 재장착 전 기준 | `probe_transfer_reseat_baseline01` | 14:26:50 |

②의 나머지 9개는 `probe_transfer_reseat_repeat01~05`, `probe_transfer_positionmatch_repeat01~03`, `probe_transfer_positionmatch_repeat04_final`이다. ① 첫 측정과 ② 재장착 전 기준·9개 반복을 [기존 주파수별 표](../rf-probe-reliability/sweep.csv)의 같은 열과 1,198점씩 대조했다. ① 반복과 ② 오전 기록은 별도 원본에서 더 읽었다.

### 계산 · 첫 ①과 재장착 전 ②

각 S21의 실수와 허수에서 `20 log10 |S21|`을 구했다. 가장 가까운 **실측 주파수**를 쓰고 보간하지 않았다. 첫 지점을 각각 0 dB로 맞췄다. 비의 크기를 dB로 표시할 때는 ②에서 ①을 뺀다.

| MHz | ① 변화 dB | ② 변화 dB | ②÷① 변화 dB |
|---|---:|---:|---:|
| 68.038125 | 0 | 0 | 0 |
| 74.008125 | −0.148462 | −0.983354 | −0.834892 |
| 75.749375 | −0.193425 | +2.216751 | +2.410176 |
| 마지막 두 점 차이 | **−0.044963** | **+3.200105** | **+3.245068** |

①은 대역 전체 폭이 0.398913 dB다. 이웃한 두 점 사이에 최대 0.001504 dB 오른 곳도 있다. ② 오전 기록을 쓰면 같은 두 주파수의 ② 변화는 +3.213051 dB, ②÷① 변화는 +3.258014 dB다. 재장착에 따라 봉우리가 이동하므로 고정 두 점 차이와 대역 내 최대−최소를 구분한다.

두 결선 모두 측정했지만, 사이에 동축 배치가 유지됐다는 기록이 없다. ①과 ②의 P2 연결점도 다르다. 같은 로드의 유효한 ΓL과 해당 장착 상태의 K까지 적용한 감도는 확인되지 않았다. 이 비교만으로 중앙 전류의 변화량이나 특정 부품의 공진을 단정하지 않는다.

ATLAS 루트에서 Python 3.10 이상과 NumPy 2.x로 `python -B scripts/build_probe_ratio.py <프로브 Git 저장소> --check`를 실행한다. 신뢰성 결과와 동일한 4028d78 커밋에서 `measurements/bench-2026`의 133개 원본 파일을 읽는다. SHA-256 원장과 입력 파일, 기존 CSV, 10월 변화량과 11월 납선 폭, 그래프 데이터가 맞는지 검사한다. `--check`를 빼면 이 보고서의 `october.csv`와 `october.js`만 다시 쓴다.

## 12월 10일 · 정방향과 역방향

다섯 파일 모두 ② 전달 결선이다. 한 S2P의 역방향 파라미터를 읽어도 지그 출구에 P2를 연결한 ①이 되지 않는다. ①이 없어 골의 상쇄 여부는 미판정이다.

LibreVNA 1.6.5, 활성 교정 없음, 1~150 MHz 선형 1,601점, 간격 93.125 kHz, −30 dBm, IF 대역폭 1 kHz, 평균 4회. 저장한 S2P 한 개가 한 회차다. 평균 4회는 장비 내부 설정이다. P1이 지그를 구동하고 P2가 프로브 출력을 받는다. 지그 반대쪽은 공칭 50 Ω으로 종단한다.

[5회 복소 S21 및 각 S2P의 SHA-256](s21.json)에 실수와 허수가 측정 순서대로 있다. 해당 세션의 원본 S2P와 배치 기록은 측정 프로젝트의 `measurements/raw/20261210_resonance_01/`, `measurements/records/20261210_resonance_01/`에서 대조했다. 이 보고서에는 12월 원본 S2P 파일을 복제하지 않았다.

| KST | 회차 | 입력과 배치 | 72~86 MHz 최솟값 위치 | 최대−최소 | 79.225 MHz |
|---|---|---|---:|---:|---:|
| 15:23:26 | F0 | J1, 첫 장착, 배치 미기록 | 80.063125 MHz | 6.083 dB | −20.644 dB |
| 15:27:51 | R1 | J2, 동축 겹침 적음 | 72.054375 MHz | 1.683 dB | −18.376 dB |
| 15:33:31 | F1 | J1 복귀, 동축 일부 나란함 | 79.225000 MHz | 7.350 dB | −24.437 dB |
| 17:42:37 | R2 | 역방향 보고, J2로 추정 | 73.265000 MHz | 1.831 dB | −18.203 dB |
| 17:56:54 | F3 | 작업자 회차명, 단자 미확인 | 80.528750 MHz | 6.112 dB | −17.674 dB |

R1의 최솟값은 표시 대역의 첫 표본이다. 각 행의 최솟값 위치를 공진 주파수로 해석하지 않는다. F0, R1, F1에는 외피 점퍼가 없었다. R1에서 프로브가 조금 움직였고 F1에서는 R1의 프로브와 P2 위치를 유지했다고 보고됐다. R2와 F3는 배치와 점퍼 상태가 불명확하다. F3와 F1의 1~50 MHz 절대 위상차 중앙값은 0.17°, F3와 R2는 179.07°였다. 저주파 극성으로 단자를 확인할 수는 없다.

아래 코드는 보고서 폴더에서 실행한다. [본문 그래프](resonance.js)는 [12월 복소 S21](december.js)에서 신호 크기와 위상을 계산한다. 전체 대역에는 1,601점, 확대 구간인 72~86 MHz에는 150점이 들어간다. [11월 측정점](measured.js)은 Hz와 dB로 저장했다.

```python
import json
import math
from pathlib import Path

data = json.loads(Path("s21.json").read_text(encoding="utf-8"))
db = {}
for key, run in data["traces"].items():
    db[key] = {data["startHz"] + i * data["stepHz"]: 20 * math.log10(math.hypot(re, im))
               for i, (re, im) in enumerate(run["s21"])}
    band = {f: v for f, v in db[key].items() if 72e6 <= f <= 86e6}
    assert len(band) == 150
    print(key, min(band, key=band.get), max(band.values()) - min(band.values()), band[79225000])
print("R1 - F1, dB", db["R1"][79225000] - db["F1"][79225000])
print("R1 vs R2 max, dB", max(abs(v - db["R2"][f]) for f, v in db["R1"].items()))
```

## 실물 결선 사진

사용자가 F/R 시험 때 촬영한 사진 여섯 장을 제공했다. 사진 파일에 촬영 시각이 없어 측정 순번과 일대일로 연결하지 않았다. 사진의 좌우는 VNA를 위로 놓았을 때를 기준으로 한다.

A03 SMA R2 제작 도면의 J1은 (72, 12) mm에 있는 IN 단자이고, J2는 (72, 80.7) mm에 있는 OUT / EXT 50R 단자다. 실물의 OUT / EXT 50R과 NO GND UNDER CENTER BRIDGE 인쇄 방향을 확인했다. 사진의 단자 위치 표시는 화면 위에 겹쳐 그렸으며 확대하면 원본이 열린다.

[왼쪽 J2 구동](reverse.jpg) · [오른쪽 J1 구동](forward.jpg) · [헤드와 지그 측면](head-output.jpg) · [J1 동축](fixture-in.jpg) · [J2 종단](fixture-load.jpg) · [지지대를 넘는 선](lead-over-core.jpg)

## 10월 28~29일 · 두 수신기

[측정 묶음 4028d78](https://github.com/ckh7488/rf_current_probe/tree/4028d78b1ad690d71b36f915cca259af8fec1c29/measurements/bench-2026)의 `probe/20261028_164117_probe/probe_transfer_positionmatch_repeat04_final_static01.s2p`와 `scope/relative_voltage_ratios.csv`를 비교했다.

VNA는 74.10 MHz와 75.75 MHz에서 복소 S21을 보간한 기존 분석 결과로 +3.687 dB다. 스코프는 지그 경로의 `fixture_mvrms` 두 값에 20 log₁₀(나중 값 / 처음 값)을 적용해 −0.033 dB다. 직결 경로와의 전압비를 사용하지 않았다. 스코프에는 10 dB 감쇠기가 있었고 당시 VNA 감쇠기 상태는 미확인이다. 두 점 사이의 좁은 변화를 배제할 수 없다.

## 11월 5~6일 · 코어, 납선, 동축 배치

위 측정 묶음의 `sweeps.csv`에서 공개본 SHA-256과 S12 조건을 대조했다. P2 구동, P1 수신, −20 dBm, SOLT_12 교정이다. Touchstone의 Hz, S, RI 형식에서 주파수 다음 세 번째 복소수인 S12를 읽고 20 log₁₀|S12|로 바꿨다.

| 실험 | 원본 위치와 파일 | 본문 표시 |
|---|---|---|
| 코어 | `probe/20261105_174000_reverse_probe_jig/` 아래 `ruler_removed_R1_wide_Pm20_01.s2p`, `core_open_C_wide_Pm20_01.s2p` | 닫힘과 열림, 1~100 MHz. 두 회차 모두 자를 1 m 넘게 치웠다. 이 파일명의 R1은 12월 R1과 관계없다. |
| 납선 | `probe/20261106_gnd_bridge_test/` 아래 `B_connected_01`, `N_disconnected_01`, `A_removed_01` | 그래프는 각 이름에 `_wide.s2p`를 붙인 파일의 60~90 MHz, 72~86 MHz 폭은 별도 `_narrow_01.s2p`의 첫 반복에서 0.429 / 0.231 / 6.417 dB. |
| 동축 | `probe/20261106_cable_layout_test/` 아래 `B_spread_middle_01.s2p`, `A_return_middle_01.s2p` | 72~86 MHz, 첫 반복의 최솟값은 78.125 / 79.2125 MHz. 차이 1.0875 MHz. 반복 범위에는 각 `_02.s2p`도 포함했다. |

납선 시험은 ②에 해당하는 전달 결선만 기록했다. 한쪽만 연결한 `N_disconnected_01_wide.s2p`의 60~72 MHz 최저점은 66.91875 MHz다. 외피 경로가 바뀌어 골이 72~86 MHz 밖으로 이동했을 가능성과 골이 약해졌을 가능성을 열어 둔다. 10월의 75 MHz 봉우리와 11~12월의 79 MHz 골이 같은 현상인지는 미확인이다.

## 11월 5일 · 78.7 MHz의 출처

측정 묶음 4028d78의 `probe/20261105_2050_sa_tracking_crosscheck_v3/VNA_after_SA_01.s2p`는 스펙트럼 분석기 트래킹 시험 후 다시 기록한 VNA 데이터다. `sweeps.csv`에 기록된 시각은 20:50:33 KST다.

- **실측**　72~86 MHz에서 복소 S12의 크기가 가장 작은 표본은 79.6875 MHz다.
- **실측에 모델을 맞춰 추정**　`reviews.json`의 `SA.VNA_after_fit`에는 같은 대역의 극점 주파수 78.72132253143003 MHz와 Q 38.38470652가 남아 있다. `model_limits.measured_current_pole_MHz`와 `measured_current_Q`가 인용한 값과 일치한다.
- **근사 모델 계산**　`model_limits.model_mismatch`의 정전기·회로 결합 모델은 약 88.6 MHz, Q 약 507이다. 공진 중심과 폭이 모두 다르다. 11월 6일 선 배치 시험과 12월 10일의 79.225 MHz는 별도 기록이다.

## 해석의 범위

전송선 단면은 [NARS의 동축 안팎 전류 설명](https://www.n1fd.org/2022/07/25/transmission-lines/)을 참고한 개념도다. 외피 근사 모델은 [실측과 해석의 차이](evidence.html#sim)에 남겼다. 위상 예시는 크기 1과 0.5인 사인파의 합으로 합성 진폭은 √(1.25 + cos φ)다. 12월 S21에서 외피 성분을 분리한 값이 아니다.

실사용 전류는 같은 주파수에서 수신 경로를 보정한 헤드 출력 전압을 검증된 감도로 나누어 구한다. F/R의 6.06 dB 차이를 절대 전달 임피던스의 오차나 실제 케이블 전류 변화로 사용하지 않는다.
