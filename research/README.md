# BIO · Research

Numbered research protocols. Each protocol is:

- A formal document (`RESEARCH-PROTOCOL-NNN-*.md`) with question, method, real data, aggregate result, verdict, and reproduction instructions.
- A standalone reproduction script (`scripts/reproduce_*.py`) that anyone can run.
- A verbatim run log (`data/run-log-*.txt`) captured from the authoritative run.
- A machine-readable CSV (`data/*.csv`) of the per-seed results.

If a page on the BIO site cites a finding, the finding traces back to a numbered protocol here. If it doesn't, it's marketing, not research — flag it.

## Layout

```
research/
├── README.md                                       ← this file
├── RESEARCH-PROTOCOL-001-substrate-finding.md      ← v1.0 · 2026-08-10 · verdict NO STEERING
├── scripts/
│   └── reproduce_substrate_finding.py              ← run to reproduce PROTOCOL-001
└── data/
    ├── run-log-2026-08-10.txt                      ← verbatim stdout from the authoritative run
    └── substrate-finding-10seed-2026-08-10.csv     ← per-seed × condition rows
```

## Published protocols

| ID | Title | Status | Verdict |
| --- | --- | --- | --- |
| 001 | Substrate finding — LIF+STDP on random topology, real vs shuffled-label null | v1.0 (2026-08-10) | **NO STEERING** |

## Planned protocols

| ID | Title | Trigger |
| --- | --- | --- |
| 002 | BindsNET as controlled comparison — same seeds, gradient-trained SNN | Choice, not blocked |
| 003 | Curated (spatially-structured) topology — same trainer under different wiring | Choice, not blocked |
| 010 | Real biological execution via CorticalShim | Hardware access (CL1 or FinalSpark) + Batch 2 gates (mode flag, tier ceiling, receipts) |

## How to run any protocol

```bash
git clone https://github.com/FTHTrading/BIO.git
cd BIO

# Point at your wetware library, or pip install it:
export PYTHONPATH=/path/to/wetware/src

python research/scripts/reproduce_substrate_finding.py
```

Expected stdout matches the committed run log byte-for-byte (modulo timestamps). New CSV is written to `research/data/`; compare against the committed CSV. If they don't match, the substrate has changed — the protocol has been invalidated; issue a follow-up protocol (`NNN-a`) capturing the new evidence rather than "fixing" the script.

## Discipline this section carries

Documented in [`docs/test-discipline.html`](../docs/test-discipline.html). Summary:

- **Every substrate-quality claim needs**: (a) distribution across ≥10 seeds, (b) a null-hypothesis control that shares everything except the thing being tested, (c) normalization against total activity so decay-with-bias can't disguise itself as steering.
- **Every finding needs two tests**: one guarding against death (anti-collapse), one guarding against absence of the property (null discriminator). Both green = working. Either red = defect.
- **Retract single-seed claims**: if a single seed shows an effect, that is not evidence. A distribution across ≥10 seeds, beating a null control, is.

## Related

- **Moltbook thread**: `~/.finn/corpus/ai_systems/Bio__moltbook__threads__001-substrate-finding-2026-08-10.md`
- **Notebook entry**: `~/.finn/notebooks/bio/sources/protocol-001-substrate-finding.md`
- **Live docs Research page**: <https://fthtrading.github.io/BIO/research.html>
