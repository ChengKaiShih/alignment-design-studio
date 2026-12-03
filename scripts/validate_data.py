"""Validate the published datasets and selected original-table control points."""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
from collections import Counter
from itertools import product
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker


ROOT = Path(__file__).resolve().parents[1]
HIGHWAY_EDITION = "motc-highway-11507"
TOPICS = {"horizontal", "superelevation", "vertical", "ramp", "cross-section"}
ALL_SPEEDS = {20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120}
MAIN_SPEEDS = set(range(50, 121, 10))
CROWN_CODES = {"NC", "RC", "NC~RC"}


def reject_constant(token):
    raise ValueError(f"JSON does not allow {token}")


def unique_fields(pairs):
    fields = {}
    for name, value in pairs:
        if name in fields:
            raise ValueError(f"duplicate JSON property {name}")
        fields[name] = value
    return fields


def read_json(path):
    return json.loads(
        path.read_text(encoding="utf-8"),
        parse_constant=reject_constant,
        object_pairs_hook=unique_fields,
    )


def validate_schema(data, schema_name, label, errors):
    schema = read_json(ROOT / "schema" / schema_name)
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema, format_checker=FormatChecker())
    schema_errors = list(validator.iter_errors(data))
    for error in schema_errors:
        location = "/".join(map(str, error.absolute_path))
        errors.append(f"{label}/{location}: {error.message}")
    return not schema_errors


def valid_cell(value, kind):
    if value is None or value == "—":
        return True
    numeric = type(value) is int or (type(value) is float and math.isfinite(value))
    if kind == "number":
        return numeric
    if kind == "boolean":
        return isinstance(value, bool)
    if kind == "text":
        return isinstance(value, str) and bool(value.strip())
    return numeric or (isinstance(value, str) and value in CROWN_CODES)


def table_index(table, errors):
    columns = table["columns"]
    names = [column["key"] for column in columns]
    if len(set(names)) != len(names):
        errors.append(f'{table["id"]}: duplicate column key')
    key_names = [column["key"] for column in columns if column["role"] == "key"]
    if not key_names or len(key_names) == len(columns):
        errors.append(f'{table["id"]}: table must have at least one key and one data column')
    row_index = {}
    for position, values in enumerate(table["rows"], 1):
        label = f'{table["id"]} row {position}'
        if len(values) != len(columns):
            errors.append(f"{label}: expected {len(columns)} cells, found {len(values)}")
            continue
        row = dict(zip(names, values))
        for column in columns:
            if not valid_cell(row[column["key"]], column["kind"]):
                errors.append(f'{label}: invalid {column["key"]} cell')
        row_key = tuple(row[name] for name in key_names)
        if any(value is None or value == "—" for value in row_key):
            errors.append(f"{label}: missing key cell")
        if row_key in row_index:
            errors.append(f"{label}: duplicate key {row_key!r}")
        row_index[row_key] = row
    return row_index


def highway_printed_page(pdf_page):
    if 78 <= pdf_page <= 80:
        return f"附錄一之{pdf_page - 77}"
    if pdf_page == 81:
        return "附錄二之1"
    if 82 <= pdf_page <= 84:
        return f"附錄三之{pdf_page - 81}"
    if 85 <= pdf_page <= 91:
        return f"附錄四之{pdf_page - 84}"
    if 92 <= pdf_page <= 93:
        return f"附錄五之{pdf_page - 91}"
    for first_page, chapter in [(57, 4), (28, 3), (16, 2), (5, 1)]:
        if pdf_page >= first_page:
            return f"{chapter}-{pdf_page - first_page + 1}"
    return None


def validate_source(record, dataset, sources, errors):
    source = record["source"]
    pdf_pages = source["pdfPages"]
    if source["sourceId"] != dataset["edition"] or source["sourceId"] not in sources:
        errors.append(f'{record["id"]}: unknown or inconsistent source ID')
        return
    if len(pdf_pages) != len(source["printedPages"]):
        errors.append(f'{record["id"]}: printed and PDF page counts differ')
    if max(pdf_pages) > sources[source["sourceId"]]["pdfPageCount"]:
        errors.append(f'{record["id"]}: page exceeds source PDF')
    if source["sourceId"] == HIGHWAY_EDITION:
        printed = [highway_printed_page(page) for page in pdf_pages]
        if printed != source["printedPages"]:
            errors.append(f'{record["id"]}: printed page mapping differs from official PDF')


def verify_highway(tables, records, errors):
    """Check this edition's coverage, selected source cells and relationships."""
    speed_sets = {
        "h.rmin": ALL_SPEEDS, "h.rs": ALL_SPEEDS, "h.ls-appendix": ALL_SPEEDS,
        "h.same-direction": ALL_SPEEDS, "h.compound-arc": ALL_SPEEDS,
        "s.average-speed": ALL_SPEEDS, "s.friction": ALL_SPEEDS,
        "s.gr": ALL_SPEEDS, "s.rn": ALL_SPEEDS, "v.grade": ALL_SPEEDS,
        "v.curve": ALL_SPEEDS, "v.stop-sight": ALL_SPEEDS,
        "v.passing-sight": ALL_SPEEDS, "v.decision-sight": MAIN_SPEEDS,
        "r.mainline-grade": MAIN_SPEEDS, "r.mainline-curve": MAIN_SPEEDS,
        "r.dt-dp": MAIN_SPEEDS, "r.ds": MAIN_SPEEDS, "r.at-ml": MAIN_SPEEDS,
        "r.nose": MAIN_SPEEDS, "r.grade": {25, 30, 40, 50, 60, 70, 80},
    }
    for name, speeds in speed_sets.items():
        if set(tables.get(name, {})) != {(speed,) for speed in speeds}:
            errors.append(f"{name}: design speed coverage differs from the official axis")

    axes = {
        "r.dl": (MAIN_SPEEDS, {0, 20, 30, 40, 50, 60, 70, 80}),
        "r.al-bl": (MAIN_SPEEDS, {0, 20, 30, 40, 50, 60, 70, 80, 90}),
    }
    widening_radii = {
        15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150,
        200, 250, 300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 2500, 3000,
    }
    for suffix in range(2, 6):
        axes[f"x.widening-{suffix}"] = ({"BUS", "WB15"}, widening_radii, ALL_SPEEDS)

    for name, dimensions in axes.items():
        if set(tables.get(name, {})) != set(product(*dimensions)):
            errors.append(f"{name}: incomplete matrix or unexpected keys")

    for one, two, count in [(1, 2, 41), (3, 4, 29)]:
        a = set(tables.get(f"s.e-table-{one}", {}))
        b = set(tables.get(f"s.e-table-{two}", {}))
        if a != b or len({key[:2] for key in a}) != count:
            errors.append(f"s.e-table-{one}/{two}: mismatched printed radius/speed rows")

    for key, row in tables.get("h.rmin", {}).items():
        radii = [row[f"RminE{e}"] for e in (4, 6, 8, 10) if row[f"RminE{e}"] != "—"]
        if radii != sorted(radii, reverse=True):
            errors.append(f"h.rmin {key}: minimum radius increases with maximum superelevation")
    for key, row in tables.get("v.curve", {}).items():
        if row["crestKRec"] < row["crestKMin"] or row["sagKRec"] < row["sagKMin"]:
            errors.append(f"v.curve {key}: recommended K is below allowable minimum")
    for key, row in tables.get("s.gr", {}).items():
        if not 0 < row["GrMaxDenominator"] <= row["GrRecDenominator"]:
            errors.append(f"s.gr {key}: gradient denominators are inconsistent")
    for key, row in tables.get("r.al-bl", {}).items():
        if isinstance(row["AL"], (int, float)) and isinstance(row["BL"], (int, float)) and row["AL"] < row["BL"]:
            errors.append(f"r.al-bl {key}: AL must be no shorter than BL")

    fixtures = read_json(ROOT / "scripts/source-checks.json")
    for check in fixtures["cells"]:
        row = tables.get(check["table"], {}).get(tuple(check["key"]), {})
        column = check["column"]
        actual = row.get(column)
        if column not in row or actual != check["value"]:
            errors.append(f"{check['table']} {check['key']} {column}: expected {check['value']!r}, got {actual!r}")
    for check in fixtures["operators"]:
        values = records.get(check["rule"], {}).get("values", [])
        if not any(
            value["symbol"] == check["symbol"] and value["operator"] == check["operator"]
            and value["value"] == check["value"] and value["unit"] == check["unit"]
            and value.get("toolDecision", {}).get("operator") == check.get("toolOperator")
            for value in values
        ):
            errors.append(f"{check['rule']}: missing expected comparator for {check['symbol']}")
    return sum(map(len, fixtures.values()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-pdf", type=Path, help="verify digest of the gazette attachment")
    args = parser.parse_args()
    errors = []
    manifest = read_json(ROOT / "data/manifest.json")
    if not validate_schema(manifest, "manifest.schema.json", "manifest", errors):
        print("\n".join(errors), file=sys.stderr)
        return 1

    sources = {source["id"]: source for source in manifest["sources"]}
    if len(sources) != len(manifest["sources"]):
        errors.append("manifest: duplicate source ID")
    if args.source_pdf and hashlib.sha256(args.source_pdf.read_bytes()).hexdigest() != sources[HIGHWAY_EDITION]["sha256"]:
        errors.append("source PDF: SHA-256 differs from official gazette attachment")

    records, tables, highway_records, highway_tables = {}, {}, {}, {}
    coverage = set()
    paths = set()
    counts = Counter()
    for entry in manifest["datasets"]:
        path = entry["path"]
        identity = (entry["edition"], entry["topic"])
        if path in paths or identity in coverage:
            errors.append(f"manifest: duplicate dataset {identity} or path {path}")
        paths.add(path)
        coverage.add(identity)
        dataset = read_json(ROOT / path)
        if not validate_schema(dataset, "dataset.schema.json", path, errors):
            continue
        if identity != (dataset["edition"], dataset["topic"]):
            errors.append(f"{path}: topic or edition differs from manifest")
        if sources.get(dataset["edition"], {}).get("network") != dataset["network"]:
            errors.append(f"{path}: network or edition differs from source")
        for kind in ("tables", "rules", "formulas"):
            for record in dataset[kind]:
                item_id = record["id"]
                record_key = (dataset["edition"], item_id)
                if record_key in records:
                    errors.append(f"{path}: duplicate record ID {item_id}")
                records[record_key] = record
                if dataset["edition"] == HIGHWAY_EDITION:
                    highway_records[item_id] = record
                validate_source(record, dataset, sources, errors)
                for value in record.get("values", []):
                    if "toolDecision" in value:
                        validate_source({"id": item_id, "source": value["toolDecision"]["source"]}, dataset, sources, errors)
                counts[kind] += 1
                if kind == "formulas":
                    symbols = [item["symbol"] for item in record["inputs"]]
                    if len(symbols) != len(set(symbols)):
                        errors.append(f"{item_id}: duplicate formula input")
                if kind == "tables":
                    index = table_index(record, errors)
                    tables[record_key] = index
                    if dataset["edition"] == HIGHWAY_EDITION:
                        highway_tables[item_id] = index
                    counts["rows"] += len(record["rows"])
                    counts["partial"] += record["status"] == "partial"
                    asset = record.get("sourceAsset")
                    if asset and not (ROOT / asset).is_file():
                        errors.append(f"{item_id}: missing source asset {asset}")

    for (edition, item_id), record in records.items():
        for table_id in record.get("relatedTables", []):
            if (edition, table_id) not in tables:
                errors.append(f"{item_id}: unknown related table {table_id}")

    if not {(HIGHWAY_EDITION, topic) for topic in TOPICS}.issubset(coverage):
        errors.append("manifest: missing required 11507 dataset")
    check_count = 0
    if not errors:
        check_count = verify_highway(highway_tables, highway_records, errors)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1

    print(
        f"PASS | {len(paths)} datasets | {counts['tables']} tables | {counts['rows']} rows | "
        f"{counts['rules']} rules | {counts['formulas']} formulas | {check_count} source controls"
    )
    print(f"Partial tables: {counts['partial']} | Source PDF digest: {'PASS' if args.source_pdf else 'not requested'}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError) as error:
        print(f"FAIL | {error}", file=sys.stderr)
        sys.exit(1)
