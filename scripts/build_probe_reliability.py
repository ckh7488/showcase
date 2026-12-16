"""Build the self-contained ATLAS report from a pinned probe repository and S21 export.

Requires NumPy 2.x. No instrument I/O, checkout or network access.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile

import numpy as np

SITE = Path(__file__).resolve().parents[1]
DEST = SITE / 'reports/rf-probe-reliability'
DEC = SITE / 'reports/rf-probe-resonance/s21.json'
COMMIT = '4028d78b1ad690d71b36f915cca259af8fec1c29'
OCT = 'probe/20261028_164117_probe/'
SHA_DEC = '4742e48c9bfe7b93409f9456608465bd8d9431b9e6e3ae0e6764b9d97aaa1e40'


def require(condition, label):
    if not condition:
        raise ValueError(label)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def db(ratio):
    return 20 * np.log10(np.abs(ratio))


def archive(repo):
    # Read blobs as committed even on a Windows checkout with automatic CRLF.
    data = subprocess.check_output(['git', '-C', str(repo), '-c', 'core.autocrlf=false',
                                    'archive', '--format=zip', COMMIT + ':measurements/bench-2026'])
    files = {}
    with ZipFile(io.BytesIO(data)) as zipped:
        for line in zipped.read('SHA256SUMS').decode().splitlines():
            sha, name = line.split('  ', 1)
            raw = zipped.read(name)
            require(name not in files and sha == digest(raw), name)
            files[name] = raw
    require(len(files) == 133, 'unexpected archive')
    return files


def rows(files, path):
    return list(csv.DictReader(io.StringIO(files[path].decode('utf-8-sig'))))


def area(x, low, high):
    hz = x[:, 0]
    mask = (hz >= low * 1e6) & (hz <= high * 1e6)
    f = hz[mask]
    require(len(f) > 1 and (f[0], f[-1]) == (low * 1e6, high * 1e6)
            and np.all(np.diff(f) > 0) and np.all(x[mask, 1:] >= 0), 'PSD endpoints or order')
    return np.trapezoid(x[mask, 1:], f, axis=0)


def field(files, tables):
    review = json.loads(files['observation/review.json'])
    records = rows(files, 'observation/record_features.csv')
    out = {}
    result = [['시험', '구간 MHz', '기준 mV RMS', '비교 mV RMS', '변화 dB', '평균제곱 전압 증감 기여율 %']]
    for name, label in [('sensor', '센서 꺼짐에서 켜짐'), ('motor', '약 36 rpm에서 정지')]:
        x = np.loadtxt(io.BytesIO(files[f'observation/{name}_psd.csv']), delimiter=',', skiprows=1)
        total = area(x, 1, 150)
        notch = area(x, 70, 86)
        # Sum two disjoint intervals before taking the square root.
        kept = area(x, 1, 70) + area(x, 86, 150)
        np.testing.assert_allclose(kept + notch, total)
        bands = {}
        for code, range_mhz, watts in [('all', '1~150', total), ('low', '1~3', area(x, 1, 3)),
                                       ('skip', '1~70 및 86~150', kept), ('peak', '70~86', notch)]:
            before, after = np.sqrt(watts) * 1e3
            delta = db(after / before)
            share = 100 * (watts[1] - watts[0]) / (total[1] - total[0])
            bands[code] = [before, after, delta, share]
            result.append([label, range_mhz, before, after, delta, share])
        groups = review[name]['groups']
        for band, column in [('all', 'rms_1to150MHz_mV_from_mean_PSD'), ('low', 'rms_1to3MHz_mV_from_mean_PSD')]:
            np.testing.assert_allclose(bands[band][:2], [g[column] for g in groups])
        limits = [g['individual_1to150MHz_mV_range'] for g in groups]
        lower, upper = sorted(limits)
        selected = x[(x[:,0] >= 1e6) & (x[:,0] <= 150e6)]
        np.testing.assert_array_equal(selected[:,0], np.arange(1e6, 150e6 + 1, 125000))
        density = (10 * np.log10(selected[:,1:].T * 1e12)).round(6)
        out[name] = dict(bands=bands, limits=limits, gap=db(upper[0] / lower[1]),
                         density=density.tolist(), stepMHz=0.125)
    points = [[float(r['rms_1to150MHz_mV']) for r in records
               if r['group'] == group and float(r['duration_us']) == 40] for group in ('rotating', 'stopped')]
    require([len(g) for g in points] == [3, 3], 'motor samples')
    np.testing.assert_allclose([[min(g), max(g)] for g in points], out['motor']['limits'])
    out['motor']['points'] = points
    tables['field.csv'] = result
    return out


def steps(files, tables):
    result = [['주파수 MHz', '시작 설정 dBm', '끝 설정 dBm', '시작 기본파 mV RMS', '끝 기본파 mV RMS',
               '기본파 변화 dB', '설정 변화와의 차이 dB', '9~11 dB 이내', '원본 경로']]
    data = []
    for group, freq, level, volt in [('low', 'frequency_hz', 'nominal_generator_dbm', 'fundamental_mvrms_at_scope'),
                                     ('band', 'frequency_requested_hz', 'nominal_source_dbm', 'fundamental_mvrms')]:
        prefix = f'scope/fixture_{group}'
        path = prefix + '_voltage_results.csv'
        readings = {(int(r[freq]), float(r[level])): float(r[volt]) for r in rows(files, path)
                    if r['source_off'] == 'False'}
        for r in rows(files, prefix + '_level_steps.csv'):
            hz = int(r['frequency_hz'])
            first, last = (int(float(r[k + '_nominal_dbm'])) for k in ['from', 'to'])
            v0, v1 = (readings[hz, power] for power in [first, last])
            rise = db(v1 / v0)
            np.testing.assert_allclose([last - first, rise], [10, float(r['measured_fundamental_change_db'])])
            row = [hz / 1e6, first, last, v0, v1, rise]
            data.append(row)
            result.append(row + [rise - 10, '예' if 9 <= rise <= 11 else '아니오', path])
    tables['steps.csv'] = result
    return data


def october(read, files, tables):
    hz, empty = read('fixture_through_empty')
    use = (hz >= 1e6) & (hz <= 150e6)
    f = hz[use].astype(int)

    def s(name):
        grid, s21 = read(name)
        np.testing.assert_array_equal(grid, hz)
        return s21[use]

    loss = db(empty[use] / s('fixture_through_head_loaded'))
    base = db(s('probe_transfer_reseat_baseline01'))
    first = [f'reseat_repeat0{i}' for i in range(1, 6)]
    matched = [f'positionmatch_repeat0{i}' for i in range(1, 4)] + ['positionmatch_repeat04_final']
    samples = np.array([db(s('probe_transfer_' + n)) for n in first + matched])
    main, aligned = samples[:5], samples[5:]
    # First saved pre-remount reference for both groups. The later four have no new baseline.
    spans, maxima = [], []
    for group in (main, aligned):
        spans.append(np.ptp(group, axis=0))
        maxima.append(np.max(np.abs(group - base), axis=0))
    table = [['주파수 Hz', '재장착 전 기준 S21 dB'] +
             [name + ' S21 dB' for name in first + matched] +
             ['최초 최대 절대 편차 dB', '정렬 최대 절대 편차 dB', '최초 전체 폭 dB', '정렬 전체 폭 dB',
              '빈 지그 S21 dB', '장착 통과 S21 dB', '장착 추가 손실 dB']]
    values = np.column_stack([base, *samples, *maxima, *spans, db(empty[use]), db(s('fixture_through_head_loaded')), loss])
    table.extend([[int(h), *v] for h, v in zip(f, values)])
    tables['sweep.csv'] = table
    pair = np.array([74100000, 75750000])
    # Only this historical two-point comparison uses complex linear interpolation.
    static = s('probe_transfer_positionmatch_repeat04_final_static01')
    vna = db(np.interp(pair, f, static))
    scope = {int(r['frequency_hz']): float(r['fixture_mvrms'])
             for r in rows(files, 'scope/relative_voltage_ratios.csv')}
    v = [scope[h] for h in pair]
    review = json.loads(files['reviews.json'])
    np.testing.assert_allclose([vna[1]-vna[0], db(v[1]/v[0])],
                               [review['scope']['VNA_74p1_to75p75MHz_transfer_difference_dB'],
                                review['scope']['scope_74p1_to75p75MHz_voltage_ratio_dB']])
    np.testing.assert_allclose([loss.min(), loss.max()], review['through']['additional_loss_db_range_1_150MHz'])
    return dict(hz=f.tolist(), base=base.round(8).tolist(), first=main.round(8).tolist(), aligned=aligned.round(8).tolist(),
                worst=[float(np.max(m)) for m in maxima], widths=[float(np.max(s)) for s in spans],
                over=[int(sum(m>1)) for m in maxima], impossible=int(sum(spans[0]>2)),
                loss=[loss.min(), loss.max()], pair=dict(vna=vna.tolist(), scope=v))


def setup(read, dec_path, raw, tables):
    info = [['일자', '측정 조건', '항목', '72~86 MHz 최솟값 위치 MHz', '최소 dB', '최대−최소 dB', '원본 파일명', '비고']]
    for folder, name, label in [
        ('gnd_bridge_test','B_connected_01_narrow_01','외피 양끝 연결'),
        ('gnd_bridge_test','N_disconnected_01_narrow_01','외피 한쪽 연결'),
        ('gnd_bridge_test','A_removed_01_narrow_01','연결선 제거'),
        ('cable_layout_test','B_spread_middle_01','큰 U자'),
        ('cable_layout_test','A_return_middle_01','나란히 복귀')]:
        path = f'probe/20261106_{folder}/{name}.s2p'
        hz, s12 = read(path, 'S12')
        mask = (hz >= 72e6) & (hz <= 86e6)
        y = db(s12[mask])
        info.append(['2026-11-06', label, 'S12', hz[mask][np.argmin(y)] / 1e6, y.min(), np.ptp(y), path, '첫 반복'])
    raw_json = dec_path.read_bytes().replace(b'\r\n', b'\n')
    require(digest(raw_json) == SHA_DEC, 'S21 export changed, review source first')
    source = json.loads(raw_json)
    require(source['calibration'] == 'None', 'December calibration')
    hz = source['startHz'] + np.arange(1601) * source['stepHz']
    mask = (hz >= 72e6) & (hz <= 86e6)
    traces = {}
    notes = {'F0':'J1, 세부 배치 미기록', 'R1':'J2, 동축 겹침 적음, 프로브 이동 보고',
             'F1':'J1 복귀, 일부 나란함', 'R2':'역방향 보고, 배치 미확인', 'F3':'실제 단자와 배치 미확인'}
    for key, trace in source['traces'].items():
        ri = np.array(trace['s21'])
        require(ri.shape == (len(hz), 2), key)
        if raw is not None:
            path = raw / source['session'] / trace['raw']
            require(digest(path.read_bytes()) == trace['sha256'], key)
            a = np.loadtxt(path, comments=('#','!'))
            np.testing.assert_allclose(a[:,0]*1e9, hz, rtol=0, atol=.01)
            np.testing.assert_allclose(ri, a[:,3:5], rtol=0, atol=1e-12)
        traces[key] = db(ri[:,0]+1j*ri[:,1])
        y = traces[key][mask]
        info.append(['2026-12-10', key, 'S21', hz[mask][np.argmin(y)]/1e6, y.min(), np.ptp(y),
                     trace['raw'], '미교정 · '+notes[key]])
    i = int(np.flatnonzero(hz == 79225000)[0])
    info[0].append('12월 79.225 MHz S21 dB')
    for row in info[1:]:
        row.append(traces[row[1]][i] if row[2] == 'S21' else '11월 S12 비교')
    tables['layout.csv'] = info
    return dict(inputGap=traces['R1'][i]-traces['F1'][i],
                reverseMax=np.max(np.abs(traces['R2']-traces['R1'])),
                wire=[info[i][5] for i in (3,1)], route=[info[i][3] for i in (4,5)],
                dec={k:traces[k][i] for k in traces})



def ledger(data):
    fields, trials, sweep, layout = (data[name] for name in ('field','steps','repeat','setup'))
    increases = [row[-1] for row in trials]
    vna, scope = sweep['pair'].values()
    first, aligned = sweep['worst']
    sensor, motor = fields['sensor'], fields['motor']
    return [
        ['백서 항목 또는 관찰', '측정일 2026년', '이번 판단 기준', '실측에서 확인한 값', '현재 결론', '남은 확인', '관련 자료'],
        ['센서 전원', '10월 30일', '이번 기록의 1~150 MHz 전압 범위 분리',
         f"꺼짐→켜짐 {sensor['bands']['all'][2]:+.3f} dB, 범위 간격 {sensor['gap']:.3f} dB",
         '기록 분리', '다른 날 재현성 및 신호 원인', 'field.csv'],
        ['모터 운전', '10월 30일', '스트리밍 유지 중 1~150 MHz 전압 범위 분리',
         f"회전→정지 {motor['bands']['all'][2]:+.3f} dB, 범위 간격 {motor['gap']:.3f} dB",
         '기록 분리', '반복 전환과 독립 관측', 'field.csv'],
        ['T01 조립', '10월 28일', '구조·절연·접속', '납땜부 재확인 2.1 Ω',
         '일부 기록', '절연과 체결 안정성, C04B·F12 사용 보류', 'bench-2026/probe'],
        ['T02 지그 경로', '10월 29일', '반사·손실·위상과 장착 영향', f"빈 지그 및 장착 통과 {len(sweep['hz'])}점 분석",
         '기준 기록 있음', '정·역방향 일치와 반복성, 작업 로드 반사, 깊은 신호 저하', 'sweep.csv'],
        ['T03 전달 임피던스', '10월 29일', '1~150 MHz 전류 정확도 ±2 dB', '한 방향의 장착 통과 및 프로브 전달',
         '전류 환산 보류', '정·역방향 쌍, 작업 로드 반사, 코어 전류 비, 픽업, 불확도', 'sweep.csv'],
        ['T04 입력 변화', '10월 29일', '10 dB 증가 시 9~11 dB, 주파수당 3레벨 이상',
         f"{len(increases)}회 {min(increases):.3f}~{max(increases):.3f} dB", '관측한 변화량은 목표 이내',
         '1·10 MHz 외 10개 주파수에 세 번째 레벨 및 실제 전류 확인', 'steps.csv'],
        ['T05 재장착', '10월 29일', '1~150 MHz 기준 대비 ±1 dB, 같은 조건에서 5회 이상',
         f"최초 5회 최대 {first:.3f} dB, 정렬 4회 최대 {aligned:.3f} dB", '최초 초과, 정렬 후 횟수 부족',
         '정렬 상태로 기준부터 다시 잡고 완전 개폐 5회 이상', 'sweep.csv'],
        ['T06 위치', '10월 29일', '중심·가장자리·중심 비교', '재장착 시 위치 정렬 기록', '통제 시험 미확인',
         '귀환과 일차 전류를 유지하고 위치만 변경', 'sweep.csv'],
        ['T07 상쇄', '미확인', '1~100 MHz 상쇄 20 dB 이상', '동일 전류 단선·왕복선 대조 기록 미확인',
         '미판정', '동일한 일차 전류로 정규화', 'plan.html'],
        ['T08 누설과 잡음', '10월 29일', '직접 유입은 신호보다 20 dB 이상 낮게, 신호 대 잡음 10 dB 이상',
         '신호원 OFF 기록 있음', '누설 분리 미확인', '신호원을 켜고 도체를 코어 밖으로 빼서 대조', 'bench-2026/scope'],
        ['T09 수신 경로', '10월 29일', '같은 두 주파수의 변화량 비교',
         f"74.10→75.75 MHz VNA 보간 {vna[1]-vna[0]:+.3f} dB, 스코프 {db(scope[1]/scope[0]):+.3f} dB",
         '경로 간 차이 관측', '같은 주파수와 입력 전류에서 수신 조건 대조', 'bench-2026/scope'],
        ['T10 삽입 영향', '10월 29일', '장착 전후 통과 손실',
         '1~150 MHz 추가 손실 %.3f~%.3f dB' % tuple(sweep['loss']), '지그에서 영향 관측',
         '실제 케이블의 통신 영향', 'sweep.csv'],
        ['T11 과도 응답', '미확인', '알려진 펄스에 대한 응답', '통제 펄스 자료 미확인',
         '미판정', '입력 펄스와 출력 동시 확인', 'plan.html'],
        ['T12 전후 점검', '미확인', '사용 전후 동일한 지그 기준', '대응되는 한 쌍 미확인',
         '미판정', '사용 전후 같은 결선과 설정으로 비교', 'plan.html'],
        ['동축 배치', '11월 6일', '72~86 MHz 최저점 이동',
         '첫 S12 기록 %.4f→%.4f MHz' % tuple(layout['route']), '배치별 위치 차이 관측', '배치 복귀 대조', 'layout.csv'],
        ['결선 비교', '12월 10일', '79.225 MHz 수신 차이',
         f"R1−F1 {layout['inputGap']:+.3f} dB, R1·R2 1~150 MHz 최대 차이 {layout['reverseMax']:.3f} dB",
         '미교정, 방향과 배치 동시 변경', '같은 단자에서 배치만 변경 후 복귀', 'layout.csv']
    ]


def build(repo, raw, check):
    files = archive(repo)
    tables = {}
    index = {r['file']: r for r in rows(files, 'sweeps.csv')}

    def read(name, parameter='S21'):
        path = OCT + name + '.s2p' if '/' not in name else name
        record = index[path]
        require(record['read'] == parameter and b'# Hz S RI R 50' in files[path], path)
        a = np.loadtxt(io.BytesIO(files[path]), comments=('!', '#'))
        require(a.shape == (int(record['points']), 9) and np.all(np.diff(a[:,0]) > 0), path)
        i = {'S21': 3, 'S12': 5}[parameter]
        return a[:,0], a[:,i] + 1j * a[:,i+1]

    data = dict(field=field(files, tables), steps=steps(files, tables), repeat=october(read, files, tables),
                setup=setup(read, DEC, raw, tables))
    tables['results.csv'] = ledger(data)
    data['tests'] = [entry[:6] for entry in tables['results.csv'][1:]]
    items = {'data.js': 'const RF_DATA=' + json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + ';\n'}
    for name, records in tables.items():
        stream = io.StringIO()
        csv.writer(stream, lineterminator='\n').writerows(records)
        items[name] = '\ufeff' + stream.getvalue()
        print(name, len(records)-1)
    for name, text in items.items():
        path = DEST / name
        if check:
            require(path.read_text(encoding='utf-8') == text, f'{name} is stale')
        else:
            path.write_text(text, encoding='utf-8', newline='\n')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('repo', type=Path, help='local git repository containing the pinned measurement archive')
    cli.add_argument('--raw', type=Path, help='optionally verify December against the local raw session')
    cli.add_argument('--check', action='store_true', help='compare without writing')
    args = cli.parse_args()
    build(args.repo, args.raw, args.check)
