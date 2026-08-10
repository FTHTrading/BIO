# Bootstrap · pushing this repo to `FTHTrading/BIO`

The empty repo is already created at <https://github.com/FTHTrading/BIO>. This tree is ready to push.

## One-time push (from this directory)

```powershell
cd C:\Users\Kevan\dev\bio-repo

git init
git add .
git commit -m "seed: BIO repo — colour-coded README, Pages site (6 pages), design system, examples"
git branch -M main
git remote add origin https://github.com/FTHTrading/BIO.git
git push -u origin main
```

## Enable GitHub Pages

1. Open <https://github.com/FTHTrading/BIO/settings/pages>
2. **Source**: `Deploy from a branch`
3. **Branch**: `main` — **folder**: `/docs`
4. **Save**

Site will publish at **<https://fthtrading.github.io/BIO/>** within ~60 seconds.

`docs/.nojekyll` is already committed so the `_ds/` underscore path serves correctly. No Jekyll needed.

## Local preview before pushing

```powershell
cd C:\Users\Kevan\dev\bio-repo
python -m http.server -d docs 8000
# → http://127.0.0.1:8000
```

## What's in the tree

```
bio-repo/
├── README.md              ← root landing; colour-coded callouts, TOC, live-site link
├── LICENSE                ← MIT, © 2026 UnyKorn LLC
├── .gitignore             ← excludes local test artifacts + accidental *INTERNAL* drops
├── BOOTSTRAP.md           ← this file (safe to delete after push, or leave for future you)
├── docs/                  ← GitHub Pages source
│   ├── .nojekyll
│   ├── index.html         ← Overview
│   ├── architecture.html  ← Five modules + Protocol + swap-point + persistence + mode flag
│   ├── substrate-finding.html  ← 10-seed sweep, null discriminator, honest verdict
│   ├── test-discipline.html    ← Two-tests-per-property rule; null-control methodology
│   ├── landscape.html          ← FinalSpark, cl-sdk, BindsNET, Brian2, NEST, NEURON, OpenBCI
│   ├── glossary.html           ← Neuroscience + project + discipline terms
│   ├── _ds/
│   │   ├── tokens.css          ← palette + type + spacing (dark-mode aware)
│   │   ├── shell.css           ← mast + nav + foot
│   │   ├── layout.css          ← content typography
│   │   ├── components.css      ← callouts, badges, cards, TOC, KPI strip
│   │   ├── print.css           ← Ctrl+P → clean printable
│   │   └── nav.js              ← inserts mast/nav/foot on every page (one source of truth)
│   └── _assets/
└── examples/
    ├── pattern_binary.py       ← illustrates FEP training loop against the library
    └── closed_loop_smoke.py    ← minimal cl-sdk-shaped stimulate/read/infer
```

## Discipline checks before push (belt + suspenders)

The `.gitignore` already blocks these patterns, but a quick grep before pushing is cheap:

```powershell
# any accidental Internal markers?
Select-String -Path *.md,docs\*.html,docs\_ds\*.css -Pattern "· \*\*Internal\*\*" -SimpleMatch
# any live ports mentioned that shouldn't be public?
Select-String -Path *.md,docs\*.html -Pattern "9092|7777|7332" -SimpleMatch
# any deprecated brand references?
Select-String -Path *.md,docs\*.html -Pattern "UNYKORN 7777|TROPTIONS" -SimpleMatch
```

All three should return empty. If not, the offending file/line must be scrubbed before push.

## Not published, deliberately

- The `wetware` Python library source (lives in a separate operational repo)
- Any runtime port numbers, auth tokens, receipt paths, or HEARTH ops references
- Anything with the `· **Internal**` marker
- Any deprecated brand references (`UNYKORN 7777 INC.`, `TROPTIONS`)
- The actual test files (their SHAPES are described; the code is not disclosed)

Content boundary is: shape + finding + methodology (SHOW) — no runtime constraints or operational internals (HOLD).
