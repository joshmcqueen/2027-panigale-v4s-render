"""Check the reference library and rendering handoff offline with Python 3.9+."""

import csv
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "references"


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return list(csv.DictReader(stream))


def check(ok, message):
    if not ok:
        raise SystemExit(message)


def csv_form(row):
    return {k: " | ".join(v) if isinstance(v, list) else str(v) for k, v in row.items()}


def verify():
    brief = json.loads((ROOT / "render-brief.json").read_text(encoding="utf-8"))
    rows = read_csv(REF / "catalog.csv")
    catalog = {r["id"]: r for r in rows}
    check(len(catalog) == len(rows) > 0, "Missing or duplicate catalog IDs")
    check(len({r["sha256"] for r in rows}) == len(rows), "Duplicate media")
    for row in rows:
        file = REF / row["file"]
        check(file.is_file(), f"Missing {file}")
        check(hashlib.sha256(file.read_bytes()).hexdigest() == row["sha256"], f"Changed {file}")
        check((REF / row["thumb"]).is_file(), f"Missing thumbnail for {file}")
        check(row["render_role"] in brief["catalog_rules"]["render_role"], f"Unknown role for {file}")
        check(row["source"] and urlsplit(row["url"]).netloc, f"Missing source for {file}")

    # Parse the two JSON literals without running any JavaScript.
    raw = (REF / "_gallery/library.js").read_text(encoding="utf-8")
    library, clips = raw.removeprefix("const library=").split(";\nconst videos=", 1)
    check([csv_form(r) for r in json.loads(library)] == rows, "Gallery and CSV differ")
    videos = json.loads((REF / "video-stills/sources.json").read_text(encoding="utf-8"))
    check(json.loads(clips.strip().removesuffix(";")) == videos, "Video metadata differs")
    stills = {r["file"]: r for r in rows if r["kind"] == "Still"}
    links = []
    for video in videos:
        for shot in video["chapters"]:
            query = parse_qs(urlsplit(shot["url"]).query)
            links.append((shot["url"], shot.get("file", "")))
            check(query.get("v") == [video["id"]] and query.get("t") == [f"{shot['seconds']}s"],
                  f"Invalid timestamp {shot['url']}")
            if shot.get("file"):
                row = stills.pop(shot["file"])
                check(row["url"] == shot["url"] and int(shot["video_time"]) == int(row["seconds"]),
                      f"Still mismatch for {shot['file']}")
    check(not stills, "Some stills are missing from the shot list")
    index = read_csv(REF / "video-stills/timestamps.csv")
    check(links == [(s["url"], s["file"]) for s in index], "Shot index differs")

    for key in re.findall(r"V4S-\d{3}", json.dumps(brief)):
        check(key in catalog, f"Unknown reference {key}")
    wheels = brief["baseline"]["wheels"]
    wheel_ids = {r["id"] for r in rows if r["wheel_reference"] == "factory_forged_aluminum"}
    check(wheel_ids == set(wheels["references"]), "Check the factory wheel selection")
    for entry in brief["launch_comparisons_only"]:
        if entry.get("user_confirmed_optional"):
            options = {r["id"] for r in rows if r["wheel_reference"] == "optional_carbon_fiber"}
            check(options == set(entry["references"]) and not options & wheel_ids, "Check wheel options")
    for page in ROOT.glob("*.md"):
        for link in re.findall(r"\]\(([^()]+)\)", page.read_text(encoding="utf-8")):
            if not urlsplit(link).scheme:
                check((ROOT / urlsplit(link).path).exists(), f"Broken link in {page.name}: {link}")
    print(f"Verified {len(rows)} references, {len(videos)} videos, {len(links)} timestamps and handoff links.")


if __name__ == "__main__":
    verify()
