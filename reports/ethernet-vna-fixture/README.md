# 이더넷 발룬 보드 설계 · B-RJ2

[ATLAS 보고서](https://ckh7488.github.io/showcase/reports/ethernet-vna-fixture/) · [계산 근거](EVIDENCE.md) · [측정용 Git과 실행 안내](https://github.com/ckh7488/rf_current_probe/blob/main/measurements/ethernet-vna/README.md)

페어를 선택하면 측정 단자와 제작 PCB의 경로가 바뀝니다. 보드 한 장에 대한 openEMS 해석과 네 가지 예측을 담았습니다. 결과 카드를 선택하면 3D 경로와 주파수 응답이 함께 바뀝니다. 슬라이더는 저장된 1601개 주파수 지점을 선택합니다.

전체 계산 입력과 원시 파형은 `rf_current_probe` Git의 보존 묶음에 있습니다. 이 보고서 폴더에는 표시용 데이터·사진·3D 코드와 라이브러리를 둡니다. [2026년 10월 22일 실측](../ethernet-balun-check/)은 양쪽 발룬 보드와 랜선이 모두 포함된 별도 시험입니다. 이 결과로 한 장의 예측을 검증할 수 없습니다. 기존 주소의 절 링크 `#bench`도 실측 문서로 연결합니다.

오프라인 검수용 한 파일을 만들 때 저장소 루트에서 실행합니다.

```sh
python reports/ethernet-vna-fixture/source/export_standalone.py ethernet-vna-review.html
```
