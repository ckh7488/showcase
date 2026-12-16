"""Reproduce the ATLAS comparison from measurements/bench-2026 at 4028d78. No instrument I/O."""
import argparse
import csv
import io
import json
from pathlib import Path

import numpy as np

from build_probe_reliability import OCT, SITE, archive, db, digest, require, rows

OUT = SITE / 'reports/rf-probe-resonance'
REF = SITE / 'reports/rf-probe-reliability/sweep.csv'
NOV = 'probe/20261106_gnd_bridge_test/'


def build(repo):
    files = archive(repo)
    meta = {r['file']: r for r in rows(files, 'sweeps.csv')}
    cal = meta[OCT+'fixture_through_head_loaded.s2p']['calibration_sha256']

    def read(name, channel):
        source = files[name]
        r = meta[name]
        require(r['read'] == channel and r['public_sha256'] == digest(source), name)
        require(b'# Hz S RI R 50' in source and b'[Two-Port Data Order]' not in source, name)
        raw = np.loadtxt(io.BytesIO(source), comments=['!', '#'])
        require(raw.shape == (int(r['points']), 9) and np.all(np.isfinite(raw)), name)
        if name.startswith(OCT):
            require(r['calibration_sha256'] == cal and r['excitation'] == 'P1' and r['receiver'] == 'P2', name)
        else:
            require(r['excitation'] == 'P2' and r['receiver'] == 'P1', name)
        return raw[:, 0], raw[:, 1::2] + 1j * raw[:, 2::2]

    # Touchstone 1.x two-port order: S11, S21, S12, S22.
    repeats = [f'reseat_repeat0{i}' for i in range(1, 6)]
    aligned = [f'positionmatch_repeat0{i}' for i in range(1, 4)] + ['positionmatch_repeat04_final']
    transfers = ['reseat_baseline01', *repeats, *aligned, 'Lm20']
    throughs = ['fixture_through_head_loaded', 'fixture_through_head_loaded_repeat01']
    names = throughs + ['probe_transfer_' + name for name in transfers]
    sweep = np.loadtxt(REF, encoding='utf-8-sig', delimiter=',', skiprows=1)
    with REF.open(encoding='utf-8-sig') as f:
        header = next(csv.reader(f))
    require(header[16] == '장착 통과 S21 dB' and header[1] == '재장착 전 기준 S21 dB', 'sweep.csv')
    require(header[2:11] == [s+' S21 dB' for s in repeats+aligned], 'sweep.csv order')
    hz = sweep[:, 0]
    require(len(hz) == 1198 and np.all(np.diff(hz) == 124375), 'unexpected grid')
    mask = (hz >= 68e6) & (hz <= 84e6)
    band = hz[mask].astype(int)
    check_cols = [16, None, *range(1, 11), None]
    series = []
    columns = {'Hz': band}
    for name, col in zip(names, check_cols, strict=True):
        freqs, s = read(OCT+name+'.s2p', 'S21')
        np.testing.assert_array_equal(freqs[:len(hz)], hz)
        amp = db(s[:len(hz), 1])
        if col is not None:
            np.testing.assert_allclose(sweep[:, col], amp, atol=1e-9, rtol=0)
        part = s[:len(hz)][mask]
        for key, values in [('S21', part[:, 1])] + ([('S22', part[:, 3])] if name in throughs else []):
            columns[name+'_'+key+'_Re'] = values.real
            columns[name+'_'+key+'_Im'] = values.imag
        columns[name+'_S21_dB'] = amp[mask]
        series.append(amp[mask])

    # Relative shape only. Neither the actual load reflection nor loaded K is assumed.
    a, b = (int(np.argmin(abs(band-x))) for x in (74e6, 75.75e6))
    require(list(band[[0, a, b, -1]]) == [68038125, 74008125, 75749375, 83958125], 'anchors')
    for name, tr in zip(transfers, series[2:], strict=True):
        shape = tr - series[0]
        columns[name+'_ratio_change_dB'] = shape - shape[0]
    print('Actual Hz:', band[[0, a, b, -1]], 'through width:', np.ptp(series[0]),
          'largest upward step:', np.diff(series[0]).max())
    for i in [0, 1, 2, -1]:
        v = series[i]
        print(names[i], 'change from first:', v[[a, b]] - v[0], 'B-A:', v[b]-v[a])
    for i in (2, -1):
        q = series[i] - series[0]
        print(names[i], 'ratio B-A:', q[b]-q[a])
    np.testing.assert_allclose([v[b]-v[a] for v in [series[0],series[2],series[2]-series[0]]],
                               [-.045, 3.200, 3.245], atol=.0005, rtol=0)
    for name, target in [('B_connected', .429), ('N_disconnected', .231), ('A_removed', 6.417)]:
        f, s = read(NOV+name+'_01_narrow_01.s2p', 'S12')
        span = np.ptp(db(s[(f >= 72e6) & (f <= 86e6), 2]))
        print(name, 'S12 width:', span)
        np.testing.assert_allclose(span, target, atol=.0005, rtol=0)
    f, s = read(NOV+'N_disconnected_01_wide.s2p', 'S12')
    low = (f > 60e6) & (f < 72e6)
    require(f[low][np.argmin(abs(s[low, 2]))] == 66918750, 'November minimum')

    data = dict(hz=band.tolist(), a=a, b=b, names=names,
                values=[v.round(9).tolist() for v in series])
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator='\n')
    writer.writerow(columns)
    writer.writerows(zip(*columns.values(), strict=True))
    return {'october.js': 'window.OCTOBER_PAIR = '+json.dumps(data, separators=(',', ':'), allow_nan=False)+';\n',
            'october.csv': buf.getvalue()}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repo', type=Path, help='Local Git repository containing the pinned measurements')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    for filename, content in build(args.repo).items():
        path = OUT / filename
        if args.check:
            require(path.read_text(encoding='utf-8') == content, filename)
        else:
            path.write_bytes(content.encode('utf-8'))
