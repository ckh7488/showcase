"""Split A19 by visible part sets without changing vertices or face indices."""
import argparse
import gzip
import json
from pathlib import Path

BASE = Path(__file__).resolve().parents[1] / 'reports/rf-current-probe'
HEAD = {'FixedCore', 'MovingCore', 'Winding', 'PCB', 'SMAEnvelope'}
JIG = {'FlatPCB', 'SignalCopper', 'ReturnCopper', 'SMAInput', 'SMAOutput'}


def build(check):
    src = json.loads((BASE / 'assembly-a19.json').read_text(encoding='utf-8'))
    groups = {key: [] for key in ('head', 'jig', 'frame')}
    for part in src['objects']:
        name = part[0]
        groups['head' if name in HEAD else 'jig' if name in JIG else 'frame'].append(part)
    for key, expected in [('head', HEAD), ('jig', JIG)]:
        if {part[0] for part in groups[key]} != expected:
            raise ValueError('A19 part names changed in ' + key)
    for key, parts in groups.items():
        path = BASE / 'views' / ('a19-' + key + '.json.gz')
        if not check:
            payload = json.dumps(parts, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
            path.write_bytes(gzip.compress(payload.encode('utf-8'), mtime=0))
        if json.loads(gzip.decompress(path.read_bytes())) != parts:
            raise ValueError('A19 geometry differs in ' + key)
        print(key, len(parts), 'parts,', path.stat().st_size, 'bytes')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--check', action='store_true')
    build(cli.parse_args().check)
