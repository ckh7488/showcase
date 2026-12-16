"""Build the public BOM and the S21-only extract from a local RF project."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PROBE = ROOT / 'reports/rf-current-probe'
BOM = ROOT / 'reports/rf-probe-bom'
RESONANCE = ROOT / 'reports/rf-probe-resonance'
SWEEP = ROOT / 'reports/rf-probe-sweep'
FIXTURE = ROOT / 'reports/vna-calibration-fixture'
REVISION = '2a78b3e84ad9f5ba41dde81403b184abee7a1a67'
RUN = '20261210_resonance_01'


def write_json(path, data, compact=False):
    options = dict(separators=(',', ':')) if compact else dict(indent=2)
    path.write_text(json.dumps(data, ensure_ascii=False, **options)+'\n', encoding='utf8', newline='\n')


def write_csv(path, rows):
    with path.open('w', encoding='utf-8-sig', newline='') as stream:
        csv.writer(stream).writerows(rows)


def export_bom(repo):
    def blob(name):
        return subprocess.check_output(['git', '-C', str(repo), 'show', REVISION+':'+name])

    text = blob('release/assembly-bom.md').decode('utf8')
    table = [list(map(str.strip, row.strip('|').split('|'))) for row in text.splitlines()
             if re.match(r'^\| [PEFRT]\d\d \|', row)]
    assert len(table) == len({r[0] for r in table}) == 57
    # The installation list supplies fixture positions, never a list of purchases.
    design = {key:dict(label=label, quantity=qty, spec=spec) for key,label,qty,spec in table}
    with (ROOT/'scripts/probe_allocations.csv').open(encoding='utf-8-sig', newline='') as stream:
        reader = csv.reader(stream)
        next(reader)
        lines = [dict(id=key, group=group, label=label, spec=spec, quantity=int(qty), unit=unit, note=note)
                 for key,group,label,spec,qty,unit,note in reader]
    manifest = json.loads(blob('reviews/base_a19_20260930/PRINT_MANIFEST.json'))
    prints = manifest['parts']
    assert len(prints) == 15 and sum(p['quantity'] for p in prints) == 20
    for entry in prints:
        part, spec = entry['id'], entry['file']
        source = design[part]
        if Path(spec).name != spec or not spec.endswith('.stl'):
            raise ValueError(spec)
        folder = 'base_A19_DRAFT' if part == 'P05' else 'assembly_A18_DRAFT'
        data = blob(f'mechanical/{folder}/parts/{spec}')
        assert (spec, entry['quantity'], entry['sha256']) == (
            source['spec'], int(source['quantity'].split()[0]), hashlib.sha256(data).hexdigest())
        # Keep previously shared CAD download URLs working.
        paths = [folder/'files/parts'/spec for folder in (BOM, PROBE)]
        for path in paths:
            if path.exists() and path.read_bytes() != data:
                raise ValueError(f'Preserve existing CAD file {path}')
        for path in paths:
            if not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(data)
        lines.append(dict(id=part, group='P', label=source['label'], spec=spec,
                          quantity=entry['quantity'], unit='개', note=entry['supplier_material'],
                          file='files/parts/'+spec, sha256=entry['sha256']))
    if len(lines) != 44 or len({p['id'] for p in lines}) != 44 or any(p['quantity'] <= 0 for p in lines):
        raise ValueError('Expected 44 distinct RF purchase lines with positive quantities')
    write_json(BOM/'parts.json', dict(sourceCommit=REVISION, source='scripts/probe_allocations.csv',
               printManifest='reviews/base_a19_20260930/PRINT_MANIFEST.json',
               quantityBasis='purchased', receiptBasis='2026-10-21', items=lines))
    keys = 'id label spec quantity unit note'.split()
    write_csv(BOM/'parts.csv', [['ID','품목','품번·규격','구매 수량','단위','배정·용도'],
                                 *[[row[k] for k in keys] for row in lines]])
    for name in ['parts.json','parts.csv']:
        (PROBE/name).write_bytes((BOM/name).read_bytes())
    populate_fixture(design)


def populate_fixture(rows):
    fixture = json.loads((FIXTURE/'bom.json').read_bytes())
    fixture['sourceCommit'] = REVISION
    assert [row['id'] for row in fixture['items']] == ['E03','E04','F13','F14']
    pcb, sma, screw, nut = fixture['items']
    for item in (pcb,screw,nut):
        item['quantity_per_fixture'] = int(rows[item['id']]['quantity'].split()[0])
    pcb['mpn'] = 'RFCP_Fixture_Flat_A03_SMA_R2_DRAFT'
    sma.update(quantity_per_fixture=int(rows['E04']['quantity'].split()[0])-1,
               note='Two of three design positions. Four GCT received. Two Samtec SMA-J-P-H-RA-TH1 selected from a separate lot for the fixture test. Confirm mounted parts per run.')
    nut.update(name='Fixture hex nut', manufacturer='Essentra', mpn=rows['F14']['spec'],
               spec='PA66 M3 x 0.5 mm', note='RF integrated BOM F14, same part as F04. Do not double-count purchases.')
    fixture['shared_equipment'][-1] = 'BaseCenter A19 support (P05)'
    write_json(FIXTURE/'bom.json', fixture)
    keys = 'id name manufacturer mpn spec quantity_per_fixture unit note'.split()
    write_csv(FIXTURE/'bom.csv', [keys]+[[item.get(k,'') for k in keys] for item in fixture['items']])


def export_measurements(work):
    directory = work/'measurements/raw'/RUN
    meta = sorted((json.loads(p.read_bytes()) for p in directory.glob('*.json')),key=lambda d:d['timestamp'])
    values = {}
    for key, record in zip(['F0','R1','F1','R2','F3'], meta, strict=True):
        raw = (directory/record['raw_file']).read_bytes()
        if hashlib.sha256(raw).hexdigest() != record['raw_sha256'] or record['settings']['calibration'] != 'None':
            raise ValueError(key)
        header, *lines = raw.decode('ascii').splitlines()
        assert header.split() == ['#','GHZ','S','RI','R','50.000000000000'] and len(lines)==1601
        pairs = []
        for i, line in enumerate(lines):
            cols = list(map(float,line.split()))
            assert len(cols)==9 and abs(cols[0]*1e9-(1_000_000+93_125*i)) < 1e-4
            pairs.append(cols[3:5])
        values[key] = dict(raw=record['raw_file'], sha256=record['raw_sha256'], s21=pairs)
    write_json(RESONANCE/'s21.json', dict(session=RUN, startHz=1000000, stepHz=93125, format='S21 RI', calibration='None', traces=values), True)
    data = (RESONANCE/'s21.json').read_bytes()
    # Also work when opening the report directly via file://.
    (RESONANCE/'december.js').write_bytes(b'const december = ' + data.rstrip() + b';\n')
    for legacy in (PROBE, SWEEP):
        (legacy/'s21.json').write_bytes(data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('workspace', type=Path, help='Local RF workspace with repository/ and measurements/raw/')
    work = parser.parse_args().workspace
    export_bom(work/'repository')
    export_measurements(work)
