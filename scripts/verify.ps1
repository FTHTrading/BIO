#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Definition)
Push-Location $Root
try {
    Write-Output "=== BIO verification ==="
    $code = @'
import csv
import pathlib
import py_compile
import re
import sys

root = pathlib.Path(".")

required = [
    "README.md",
    "LICENSE",
    "CITATION.cff",
    "docs/index.html",
    "docs/.nojekyll",
    "research/DATA-DICTIONARY.md",
]
for rel in required:
    if not (root / rel).is_file():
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

print("PASS: BIO verification completed")
'@
    $code | python -
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}
