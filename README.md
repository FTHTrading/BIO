# BIO

**Substrate-honest biological computing infrastructure.** A parallel layer designed to look, from the caller's side, exactly like the [Cortical Labs SDK](https://docs.corticallabs.com/) — but running against a local leaky-integrate-and-fire (LIF) neural culture simulator by default, with a single swap-point that binds to real hardware (CL1, FinalSpark, or any future biological backend) when it becomes available.

Operated by **UnyKorn LLC** (WY). Hosted under the `FTHTrading` GitHub organization for convenience; the org is the host, not the brand.

---

## Live site

**→ [fthtrading.github.io/BIO](https://fthtrading.github.io/BIO/)**

> [!TIP]
> **Before anything else — read [Status: what is real, what is simulated, what is next](https://fthtrading.github.io/BIO/status.html).** This site describes shapes and findings; some are running today, some are class stubs waiting on hardware, some are planned. The status board names the boundary for each so you don't have to reconstruct it from prose.

---

## Table of contents

1. [Status — what is real vs simulated vs next](#status)
2. [Research — numbered protocols with real data](#research)
3. [What this is](#what-this-is)
4. [What this is not](#what-this-is-not)
5. [Architecture](#architecture)
6. [The substrate finding](#the-substrate-finding)
7. [Test discipline](#test-discipline)
8. [Landscape](#landscape)
9. [Roadmap](#roadmap)
10. [Repository layout](#repository-layout)
11. [Getting started](#getting-started)
12. [Attribution & scope](#attribution--scope)

---

## Status

Full scorecard — what is real vs simulated vs next: **[fthtrading.github.io/BIO/status.html](https://fthtrading.github.io/BIO/status.html)**. Summary below.

| State | Meaning | Examples |
| --- | --- | --- |
| **REAL** | Code exists, tests pass, verified | The five library modules, 15-pass + 1-xfail(strict) suite, save/load with RNG bit-state, 10-seed null-discriminator sweep, this documentation site |
| **SIMULATED** | Algorithm, not biology — a "spike" is an integer, not a millivolt | Everything the Dish produces; the substrate finding is about this simulator, not real cortex |
| **SHAPE** | Class / interface / plan exists but has never been bound | `CorticalShim` binding to cl-sdk (raises helpful error when cl-sdk absent), FinalSpark REST integration, SIMULATED/CLOUD/PHYSICAL mode-flag surfacing |
| **PLANNED** | Commitment with a named trigger | BindsNET backend, curated topology, FinalSpark integration (behind mode-flag + tier-ceiling + receipts gates), CL1 integration when hardware arrives |
| **SCOPED OUT** | Deliberately not addressed | Brian 2 / NEST / NEURON simulators, OpenBCI or BCI hardware, product wrapping / SaaS packaging |

---

## Research

Numbered research protocols with real data and reproduction scripts. Every finding on this site traces back to a protocol here. Full index: **[fthtrading.github.io/BIO/research.html](https://fthtrading.github.io/BIO/research.html)**.

Published:

| ID | Title | Version | Verdict | Reproduce |
| --- | --- | --- | --- | --- |
| [001](research/RESEARCH-PROTOCOL-001-substrate-finding.md) | Substrate finding — LIF+STDP on random topology, real vs shuffled-label null | v1.0 · 2026-08-10 | **NO STEERING** (median REAL − median NULL = +0.0000) | [`reproduce_substrate_finding.py`](research/scripts/reproduce_substrate_finding.py) · [run log](research/data/run-log-2026-08-10.txt) · [CSV](research/data/substrate-finding-10seed-2026-08-10.csv) |

Design-published (not yet run):

| ID | Title | Version | Blocker |
| --- | --- | --- | --- |
| [002](research/RESEARCH-PROTOCOL-002-bindsnet-controlled-comparison.md) | BindsNET (gradient-SNN) controlled comparison | v0.1 · 2026-08-10 | BindsNET on PyPI imports removed `torch._six` symbol; pivot to in-house `wetware.gradient_snn` |
| [003](research/RESEARCH-PROTOCOL-003-curated-topology.md) | Curated topology under FEP+STDP | v0.1 · 2026-08-10 | Requires `DishConfig.topology = "spatial"` param in wetware |
| [010](research/RESEARCH-PROTOCOL-010-real-biological-execution.md) | Real biological execution via CorticalShim (CL1 / FinalSpark) | v0.1 · 2026-08-10 | Hardware access + Batch 2 gates (mode flag surfacing, tier ceiling, receipts) |

Series infrastructure:

- [`research/README.md`](research/README.md) — layout · convention · how to run
- [`research/DATA-DICTIONARY.md`](research/DATA-DICTIONARY.md) — every CSV column defined
- [`research/CHANGELOG.md`](research/CHANGELOG.md) — chronological log of publications, revisions, retractions
- [`CITATION.cff`](CITATION.cff) — citation metadata; enables GitHub "Cite this repository"

**Reproduction is a first-class deliverable, not an afterthought.** Every published protocol ships with a standalone Python script that produces byte-identical stdout (modulo timestamps) to a committed run log, plus a machine-readable CSV that anyone can diff against the committed data. If a diff appears, the substrate has changed and the protocol has been invalidated — that is the protocol working correctly; issue a follow-up (`NNN-a`) rather than "fix" the script.

---

## What this is

> [!NOTE]
> **A closed-loop stimulate/read/train interface, shaped like `cl-sdk`, running against a local simulator by default.** Everything the caller does is portable to real hardware without code changes.

Five modules, all pure Python + NumPy:

| Module | Role |
| --- | --- |
| `Dish` | LIF neurons with STDP plasticity. Sparse random topology. Dale's principle. |
| `Harness` | `stimulate() / read() / infer()` closed-loop API, `cl-sdk` shape. |
| `FreeEnergyTrainer` | Right answer → rhythmic reward. Wrong → Poisson chaos. Karl Friston's Free Energy Principle. |
| `Router` | Deterministic classifier — routes `PATTERN` / `CONTROL` tasks to wetware, `LANGUAGE` / `REASONING` to silicon. |
| `CorticalShim` | Single bind-point for real hardware (cl-sdk, FinalSpark REST, etc.). One env var swaps backends. |

See [Architecture](docs/architecture.html) for the mechanics.

---

## What this is not

> [!IMPORTANT]
> This is **not** a claim that the local simulator learns like living neurons do. It is a claim that the *interface* is faithful to the way biological computing is programmed today, and that a system built against it can move to real hardware without redesign.
>
> **The simulator does not learn stimulus→response on random topology.** A 10-seed sweep with a shuffled-label null control shows real FEP training produces the same or smaller toward-target movement than random labels. Any positive movement on a single seed is decay-with-bias, not steering. See [The substrate finding](#the-substrate-finding) — the honest result is more useful than the marketing one.

---

## Architecture

The five modules compose into a two-layer stack: a substrate that could be simulated or biological, and a caller-facing interface that doesn't know which.

```text
                    ┌─────────────────────────────┐
                    │   Task Router (silicon vs.  │
                    │   wetware, deterministic)   │
                    └──────────────┬──────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │        Harness API          │
                    │  stimulate() · read() · fit │
                    └──────────────┬──────────────┘
                                   │
                       ┌───────────┴───────────┐
                       │     CorticalShim      │
                       │  (single swap-point)  │
                       └─────┬───────────┬─────┘
                             │           │
                     ┌───────┴──┐     ┌──┴─────────────────┐
                     │  Dish    │     │  Real biological   │
                     │ (LIF+    │     │  backend           │
                     │  STDP)   │     │  (CL1 / FinalSpark │
                     └──────────┘     │   / future)        │
                                      └────────────────────┘
```

Full write-up: [docs/architecture.html](https://fthtrading.github.io/BIO/architecture.html).

---

## The substrate finding

> [!CAUTION]
> **A single seed is not evidence.** A 10-seed sweep with a shuffled-label null control is.

Bare STDP + reward-pulse feedback collapses the network to uniform firing within tens of trials. Three interventions restore stability without changing the caller-facing interface:

1. **Plasticity gate** — reward and punishment stimulation run with STDP disabled, so the network doesn't bind feedback-pulse timing as if it were stimulus-response timing.
2. **Trace reset per trial** — clears `last_spike` so this trial's STDP only sees THIS trial's timing.
3. **Homeostatic scaling + weight decay** — caps STDP runaway; without these, LTP saturates all pathways over trials.

With those in place, the network SURVIVES training (baseline L1 4.3 → trained 2.5 vs 0.0 without). But the null discriminator answers the question the L1 metric couldn't: does the network *steer*?

| Metric | REAL training | NULL (shuffled labels) |
| --- | --- | --- |
| median normalized signed movement | **+0.0005** | +0.0005 |
| mean normalized signed movement | +0.0832 | +0.0726 |

The null wins. There is no steering on random topology. The infrastructure is honest work; the substrate itself needs curated connectivity (or real biology) to actually learn.

Full write-up: [docs/substrate-finding.html](https://fthtrading.github.io/BIO/substrate-finding.html).

---

## Test discipline

> [!TIP]
> **Every substrate-quality claim needs (a) distribution across ≥10 seeds, (b) a null-hypothesis control that shares everything except the thing being tested, (c) normalization against total activity so decay-with-bias can't disguise itself as steering.**

Two tests, two failure modes named separately:

- **Anti-collapse** — fails if the network collapses to uniform firing (trained L1 < 30% of baseline). Guards against death.
- **Toward-target (with null discriminator)** — currently `xfail(strict=True)`. Fails if real training doesn't beat the shuffled-label null. Guards against absence of learning. Flips to assert-pass when curated topology is added — do not delete or loosen.

Both must go green for the loop to be considered working. Full methodology: [docs/test-discipline.html](https://fthtrading.github.io/BIO/test-discipline.html).

---

## Landscape

> [!NOTE]
> Positioning against the three categories of open biological computing work in 2026.

| Category | Notable | This project |
| --- | --- | --- |
| **Real wetware / organoid** | [FinalSpark Neuroplatform](https://finalspark.com/) (cloud, remote-accessible today) · [Cortical Labs cl-sdk](https://docs.corticallabs.com/) (CL1 device) | Provides the shim shape; both plug in via `CorticalShim` |
| **Biological simulation** | [Brian 2](https://briansimulator.org/) · [NEST](https://www.nest-simulator.org/) · [NEURON](https://neuron.yale.edu/) · [BindsNET](https://bindsnet-docs.readthedocs.io/) (PyTorch SNN) | BindsNET is queued as the third backend — a controlled comparison for the xfail |
| **BCI hardware** | [OpenBCI](https://openbci.com/) | Different layer (inputs, not compute) |

Full survey: [docs/landscape.html](https://fthtrading.github.io/BIO/landscape.html).

---

## Roadmap

> [!IMPORTANT]
> Roadmap is written as commitments-with-conditions, not intentions. Each item names what would flip it green.

- **BindsNET backend** as third `WetwareBackend` implementation. Flips the xfail green (or confirms substrate-not-trainer) — will give a definitive answer to the current substrate finding.
- **FinalSpark backend** behind `CorticalShim`. Requires: SIMULATED / CLOUD / PHYSICAL mode flag surfaced in every response; tier ceiling on estate data; per-request receipts. Not before those.
- **Curated topology** (spatially structured connectivity or electrode-clustered inputs) to test whether the xfail flips green on the LIF simulator itself.
- **Cross-process replay determinism** for `Dish.save()` / `Dish.load()` — already covered by the roundtrip test; extend to multi-process federation.

---

## Repository layout

```text
BIO/
├── README.md                    ← this file
├── LICENSE                      ← All rights reserved
├── docs/                        ← GitHub Pages source
│   ├── index.html
│   ├── status.html
│   ├── architecture.html
│   ├── substrate-finding.html
│   ├── landscape.html
│   ├── test-discipline.html
│   ├── glossary.html
│   ├── .nojekyll                ← lets _ds/ underscore paths serve
│   ├── _ds/                     ← design system (tokens · shell · layout · components · print)
│   └── _assets/
└── examples/                    ← minimal callable illustrations
    ├── pattern_binary.py
    └── closed_loop_smoke.py
```

The Python library (`Dish`, `Harness`, `FreeEnergyTrainer`, `Router`, `CorticalShim`) lives in a separate operational repo and is not published here in full. The `examples/` scripts show the shape of the API; the docs describe the behaviour.

---

## Getting started

Read the docs first — the working code lives elsewhere:

```bash
# clone the docs
git clone https://github.com/FTHTrading/BIO.git
cd BIO

# run one-click verification (Python syntax, CSV integrity, discipline checks)
bash scripts/verify.sh
# Windows PowerShell:
# .\scripts\verify.ps1

# open the site locally
python -m http.server -d docs 8000
# -> http://127.0.0.1:8000
```

---

## Attribution & scope

- **Operator**: UnyKorn LLC (Wyoming), sole active operating entity.
- **GitHub host**: FTHTrading organization — hosting only, not branding.
- **License**: All rights reserved, see `LICENSE`.
- **Contact**: via issues on this repository. No email disclosed publicly.

> [!NOTE]
> This repository is documentation of a design shape and a research finding. It is not a product page, not a solicitation, not investment material. Nothing here should be read as a claim about a specific counterparty or a specific deal.
