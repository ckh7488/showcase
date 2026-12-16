"""Export the saved simulations. Run with the RF project root as the only argument."""
from pathlib import Path
import hashlib
import json
import sys

import numpy as np
from shapely import union_all
from shapely.geometry import LineString, Point, Polygon

ROOT = Path(sys.argv[1]).resolve()
OUT = Path(__file__).resolve().parents[1]
SEP = ROOT / "reviews/fixture_loaded_compare_20260930"
OCT = ROOT / "reviews/sma_port_repair_20261027"
hashes = {}


def record(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    hashes[path.relative_to(ROOT).as_posix()] = digest
    return digest


def read(path):
    record(path)
    return json.loads(path.read_text(encoding="utf-8-sig"))


def write(name, key, data):
    js = json.dumps(data, separators=(",", ":"), allow_nan=False)
    (OUT / name).write_text(f"window.{key} = {js};\n", encoding="utf-8")


def contours(shape):
    def ring(line):
        return [[round(x, 5), round(y, 5)] for x, y in list(line.coords)[:-1]]
    shape = shape.simplify(.03, preserve_topology=True)
    assert shape.is_valid
    return [[ring(poly.exterior), *[ring(i) for i in poly.interiors]]
            for poly in getattr(shape, "geoms", [shape]) if not poly.is_empty]


def board(g):
    # Match simulate.py's copper unions and pad reference planes.
    def poly(x):
        return Polygon(x["outer"], x["holes"])
    def disc(x, diameter):
        return Point(*x["xy"]).buffer(diameter / 2, quad_segs=8)
    openings = union_all([disc(q, q["drill"]) for q in g["pads"] if q["drill"] and not q["plated"]])
    base = union_all([poly(q) for q in g["outline"]]).difference(openings)
    result = dict(base=contours(base), ports=g["ports"], height=g["thickness"])
    for side, layer in [("top", "F.Cu"), ("bottom", "B.Cu")]:
        for net in ("SIG", "GND"):
            parts = [poly(p) for z in g["zones"] if z["net"] == net and z["layer"] == layer for p in z["polygons"]]
            parts += [poly(p) for q in g["pads"] if q["net"] == net and layer in q["layers"] for p in q["polygons"]]
            parts += [disc(q, q["diameter"]) for q in g["vias"] if q["net"] == net]
            parts += [LineString([q["start"], q["stop"]]).buffer(q["width"]/2, quad_segs=8)
                      for q in g["tracks"] if q["net"] == net and q["layer"] == layer]
            result[side + net] = contours(union_all(parts).difference(openings))
    return result


def series(path):
    record(path)
    with np.load(path, allow_pickle=False) as x:
        freq = x["frequency_hz"] / 1e6
        assert np.all(np.diff(freq) > 0)
        assert np.allclose(x["K"], x["Icore"] / x["Iout"], atol=1e-10, rtol=1e-10)
        if "finite_time_valid" in x:
            assert len(freq) == 208 and x["finite_time_valid"].all()
        def db(z):
            return 20 * np.log10(abs(z))
        fields = dict(k=abs(x["K"]), db=db(x["K"]), phase=np.angle(x["K"], deg=True), s21=db(x["S21"]))
        if "ZT" in x:
            fields.update(zt=abs(x["ZT"]), s31=db(x["S31"]))
        return freq, fields


def rounded(fields):
    return {name: values.round(9).tolist() for name, values in fields.items()}


def sample(freq, fields, mhz):
    i, = np.flatnonzero(freq == mhz)
    return {name: round(float(values[i]), 9) for name, values in fields.items()}


initial = read(ROOT / "reviews/fixture_a03_output_reference_20260923/k_factor_results.json")
variants = [item for item in initial["cases"].values() if item["fixture"] == "A03"]
assert len(variants) == 9
early = {}
for mhz in (100, 300, 500):
    values = [point for case in variants for point in case["anchors"] if point["f_MHz"] == mhz]
    assert len(values) == 9
    early[mhz] = {k: [min(p[k] for p in values), max(p[k] for p in values)]
                  for k in ("K_dB", "Icore_over_Iincident_dB")}

controls = read(SEP / "empty_control_comparison.json")["boards"]
decision = read(SEP / "selection_decision.json")
assert decision["selected_fixture"] == "A03"
record(SEP / "simulate.py")
record(SEP / "analyze.py")
geom = {}
traces = {}
for tag, runs in controls.items():
    g = read(SEP / (tag.lower() + "_geometry.json"))
    geom[tag] = board(g)
    meshes = []
    for state in ("empty", "loaded"):
        d = SEP / "runs" / runs[state + "_run"]
        m = read(d / "model.json")
        assert m["board_sha256"] == g["sha256"] and m["ports"] == g["ports"]
        meshes.append(m["mesh"])
        if state == "loaded":
            winding = m["winding_points_mm"]
            assert geom.setdefault("wire", winding) == winding
        audit = d / ("audit_final" if state == "loaded" else "audit_control_final")
        info = read(audit / "audit.json")
        assert info["points"] == info["stable_points"] == 208
        if state == "empty":
            assert record(audit / "audit.json") == runs["empty_audit_sha256"]
        for trace, digest in info["raw_sha256"].items():
            assert record(audit / trace) == digest
        freq, fields = series(audit / "audited_results.npz")
        assert traces.setdefault("mhz", freq.tolist()) == freq.tolist()
        for point in runs["anchors"]:
            p = sample(freq, fields, point["f_MHz"])
            assert abs(p["db"] - point[state + "_K_db"]) < 1e-7
            assert abs(p["s21"] - point[state + "_S21_db"]) < 1e-7
        traces[tag + "_" + state] = rounded(fields)
    assert meshes[0] == meshes[1]
geom["core"] = [[q["x0"], q["x1"], np.round(q["profile_original_xy"], 6).tolist()]
                for q in read(SEP / "core_slices.json")["slabs"]]
valid = read(OCT / "VALIDATION.json")
assert valid["passed"] and valid["target_MHz"] == [1, 150]
sma = {}
for tag, case in (("ra","ra_3g_12ns"), ("vt","vertical_3g_12ns")):
    d = OCT / "runs" / case
    assert read(d / "model.json")["source_board_sha256"] == read(SEP / "a03_geometry.json")["sha256"]
    freq, fields = series(d / "results.npz")
    sma[tag] = {x: sample(freq, fields, x) for x in (30, 100, 150)}

write("traces.js", "PROBE_RUNS", dict(early=early, september=traces, october=sma))
write("geometry.js", "PROBE_GEOMETRY", geom)
(OUT / "sources.json").write_text(json.dumps({"classification": "SIMULATED", "sha256": hashes},
                                             indent=2) + "\n", encoding="utf-8")
print("Verified", len(hashes), "source files,", len(traces["mhz"]), "samples per September 30 run.")
