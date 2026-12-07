#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "=== BIO verification ==="

python3 - <<'PY'
import csv
import pathlib
import py_compile
import re
import sys

root = pathlib.Path(".")

required = [
    "README.md",
    "LICENSE",
    "SECURITY.md",
    "CITATION.cff",
    "docs/index.html",
    "docs/.nojekyll",
    "research/DATA-DICTIONARY.md",
]
for rel in required:
    p = root / rel
    if not p.is_file():
        sys.exit(f"Missing required file: {rel}")

py_files = sorted(list((root / "examples").glob("*.py")) + list((root / "research/scripts").glob("*.py")))
if not py_files:
    sys.exit("No Python files found to compile")
for pf in py_files:
    py_compile.compile(str(pf), doraise=True)
    print(f"  [OK] py_compile {pf}")

csv_files = sorted((root / "research/data").glob("*.csv"))
if not csv_files:
    sys.exit("No CSV files found in research/data")
for cf in csv_files:
    with cf.open("r", encoding="utf-8", newline="") as f:
        rows = list(csv.reader(f))
    if len(rows) < 2:
        sys.exit(f"CSV {cf} has fewer than 2 rows")
    print(f"  [OK] CSV {cf} ({len(rows)-1} data rows)")

# Discipline checks from BOOTSTRAP.md (excluding BOOTSTRAP.md which documents the patterns)
doc_files = [p for p in list(root.glob("*.md")) + list((root / "docs").glob("*.html")) if p.name != "BOOTSTRAP.md"]
css_files = list((root / "docs/_ds").glob("*.css"))

for p in doc_files + css_files:
    txt = p.read_text(encoding="utf-8")
    if "\u00b7 **Internal**" in txt:
        sys.exit(f"Discipline violation (Internal marker) in {p}")
    if re.search(r"UNYKORN 7777|TROPTIONS", txt):
        sys.exit(f"Discipline violation (deprecated brand) in {p}")

for p in doc_files:
    txt = p.read_text(encoding="utf-8")
    if re.search(r":(9092|7777|7332)\b|\b(9092|7777)\b", txt):
        sys.exit(f"Discipline violation (live port reference) in {p}")

readme = (root / "README.md").read_text(encoding="utf-8")
if re.search(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]", readme):
    sys.exit("README.md must not contain emojis")

# Secret hygiene gate across tracked files
import subprocess
tracked = subprocess.check_output(["git", "ls-files"], text=True).splitlines()
env_re = re.compile(r"(?:^|/)(?:\.env(?:\.[^/]+)?|\.dev\.vars(?:\.[^/]+)?)$", re.IGNORECASE)
safe_env = {".env.example", ".env.template", ".env.sample", ".env.schema", ".dev.vars.example"}
secret_res = [
    re.compile(r"\bsEd[1-9A-HJ-NP-Za-km-z]{25,35}\b"),
    re.compile(r"\bS[A-Z2-7]{55}\b"),
    re.compile(r"\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b"),
    re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b"),
    re.compile(r"\bxai-[A-Za-z0-9_-]{20,}\b"),
    re.compile(r"\bsk-ant-[A-Za-z0-9_-]{20,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----"),
]
for rel in tracked:
    if rel == "scripts/verify.sh":
        continue
    base = pathlib.Path(rel).name.lower()
    if env_re.search(rel) and base not in safe_env:
        sys.exit(f"Secret hygiene failure (env file): {rel}")
    p = root / rel
    if not p.is_file():
        continue
    raw = p.read_bytes()
    if b"\x00" in raw[:4096]:
        continue
    txt = raw.decode("utf-8", errors="replace")
    if any(r.search(txt) for r in secret_res):
        sys.exit(f"Secret hygiene failure (secret pattern): {rel}")
print("  [OK] Secret hygiene gate passed")

print("PASS: BIO verification completed")
PY
