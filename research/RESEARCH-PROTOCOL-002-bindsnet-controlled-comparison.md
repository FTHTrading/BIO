---
protocol_id: RESEARCH-PROTOCOL-002
version: 0.1
status: DESIGN
first_run: pending
depends_on: RESEARCH-PROTOCOL-001
principal: UnyKorn LLC (operator)
methodology: 10-seed sweep · shuffled-label null control · normalized signed movement · SAME seed list as PROTOCOL-001
verdict: NOT YET RUN
artifacts_planned:
  - research/scripts/reproduce_bindsnet_comparison.py
  - research/data/bindsnet-comparison-10seed-<UTC-date>.csv
  - research/data/run-log-bindsnet-<UTC-date>.txt
answers_open_question_from: PROTOCOL-001 §5.2 — "substrate limitation vs trainer limitation?"
---

# RESEARCH-PROTOCOL-002 · BindsNET controlled comparison — DESIGN

**Status**: DESIGN v0.1. No data yet. This document defines the protocol so it can be executed and its verdict written into a v1.0 revision.

## 0 · What this closes

[PROTOCOL-001](RESEARCH-PROTOCOL-001-substrate-finding.md) established that the BIO FreeEnergyTrainer + LIF+STDP simulator does not learn stimulus→response mapping on random 15% connectivity, above a shuffled-label null. It could not distinguish two hypotheses for why:

- **H_substrate**: The random 15% topology has no differential path for any trainer to sharpen. No trainer will succeed here.
- **H_trainer**: The hand-rolled STDP + FEP feedback loop is too weak. A more capable trainer would succeed on the same topology.

This protocol distinguishes them. Same topology, same seeds, same measurement — different trainer. If BindsNET flips the verdict to STEERING, the substrate is fine and PROTOCOL-001's failure is a trainer limitation. If BindsNET also reports NO STEERING, the substrate is the bottleneck and PROTOCOL-001 was correctly diagnosing a topology defect.

## 1 · Research question

Does a gradient-trained spiking neural network ([BindsNET](https://bindsnet-docs.readthedocs.io/), PyTorch backend) learn the same stimulus→response mapping that PROTOCOL-001 failed at, on the SAME random 15% connectivity, using the SAME 10 seeds and null-discriminator methodology?

## 2 · Hypothesis

**H0**: BindsNET-trained SNN produces the same-or-smaller normalized signed movement as the shuffled-label null. Same threshold as PROTOCOL-001: `|median REAL − median NULL| < 0.02`.

**H1**: BindsNET beats null by ≥ +0.02 normalized signed movement at median across 10 seeds.

Threshold justification: identical to PROTOCOL-001 so the two verdicts are directly comparable. Same effect size that would have counted as evidence there counts as evidence here.

## 3 · Method

### 3.1 · Substrate — identical to PROTOCOL-001

Same LIF neurons, same connectivity structure, same Dale's-principle E/I split, same 15% sparse random topology. The point of the protocol is to keep the substrate identical so the trainer is the only variable.

Use the wetware library's `Dish` for the neuron dynamics but replace the STDP-based weight updates with BindsNET's `PostPre` learning rule (or equivalent gradient-trained rule). Two viable implementations:

**Option A** — Ship a `BindsNETBackend` implementing the `WetwareBackend` Protocol. BindsNET internally maintains its own `Network` with the identical connectivity mask exported from a same-seed `Dish`. Stimulate / read cycles route through BindsNET's simulator; weights update via BindsNET learning rules.

**Option B** — Ship a `bindsnet_dish_trainer.py` that takes an existing `Dish` instance, extracts weights + mask, hands them to a BindsNET `Network`, trains, hands weights back to the `Dish`. Reads spike counts through the `Dish` as normal.

Option A is cleaner (real second `WetwareBackend`). Option B is faster to write and keeps the measurement path identical. **Choose A** for the published run.

### 3.2 · Trainer

BindsNET `PostPre` learning rule as a first pass (closest to STDP but PyTorch-native and better numerical behaviour). If NO STEERING, escalate to reward-modulated STDP (`MSTDP`) which is BindsNET's closest analog to FEP. Report both if reached.

Feedback signal: identical to PROTOCOL-001 FEP — correct output → rhythmic 40 Hz gamma reward stimulation; incorrect → 60 Hz Poisson chaos. Whether the trainer USES the feedback is trainer-specific; PostPre doesn't, MSTDP does.

### 3.3 · Stimulus + measurement — identical to PROTOCOL-001

Same `PAT_A / PAT_B` disjoint 16-electrode patterns. Same `TGT_A / TGT_B` two-electrodes-per-class output masks. Same normalized-signed-movement measure. Same 8-sample baseline / 20-trial training / 8-sample trained measurement structure.

### 3.4 · Seeds — identical to PROTOCOL-001

`[7, 11, 13, 17, 19, 23, 29, 31, 37, 41]` — no re-selection, no tuning. Using the same seeds means direct per-seed comparison is possible: if seed 29 was the wild outlier at +0.65 for FEP+STDP, seed 29 under BindsNET is testable at the same starting weights.

### 3.5 · Null control — identical to PROTOCOL-001

Same shuffled-label control via `default_rng(seed + 1000).integers(0, 2, 40)`. Everything held constant except real-vs-shuffled labels.

## 4 · Results (v1.0 revision, when run)

To be filled with:

- Per-seed × condition table (20 rows)
- Aggregate table (median / mean / std for REAL and NULL)
- Verdict: STEERING or NO STEERING with the delta
- If STEERING: per-seed effect sizes, seed-level plots optional
- If NO STEERING: closes H_substrate; PROTOCOL-003 (curated topology) becomes the next question

## 5 · Discussion (v1.0 revision, when run)

To include, based on the verdict:

- Direct comparison to PROTOCOL-001 aggregate at the same seeds
- Any per-seed disagreement (e.g., seed 29 under BindsNET vs seed 29 under FEP+STDP)
- Extrapolation boundaries (still only for random 15% connectivity; still only for this stimulus set)
- Which of {H_substrate, H_trainer} the evidence supports

## 6 · Reproduction protocol (design)

```bash
# 1. Install BindsNET (torch pulled in, ~2 GB)
pip install bindsnet

# 2. Point at the wetware library
export PYTHONPATH=/path/to/wetware/src

# 3. Run
python research/scripts/reproduce_bindsnet_comparison.py
```

Deterministic given frozen seeds. Expected runtime: 2–15 minutes depending on whether PyTorch runs on CPU or GPU. Writes CSV to `research/data/bindsnet-comparison-10seed-<UTC-date>.csv` with identical column set to PROTOCOL-001 data plus one added column: `trainer` (values: `bindsnet_postpre` or `bindsnet_mstdp`).

### 6.1 · Known reproducibility hurdle (verified 2026-08-10)

Attempting `pip install bindsnet` on this workstation succeeded but `import bindsnet` fails against modern PyTorch:

```
File ".../bindsnet/datasets/collate.py", line 11, in <module>
    from torch._six import container_abcs, string_classes, int_classes
ModuleNotFoundError: No module named 'torch._six'
```

`torch._six` was removed in PyTorch ≥ 1.11 (early 2022). The published BindsNET package on PyPI has not been updated to reflect this. Three real options for anyone running this protocol:

1. **Install PyTorch ≤ 1.10** alongside a fresh Python 3.9 environment. This is a substantial regression in tooling and unlikely to survive contact with any modern GPU driver stack.
2. **Install BindsNET from `master`** on GitHub if that branch has patched the imports — needs verification per commit.
3. **Vendor a minimal SNN-with-gradient-updates implementation** in `wetware.trainers.gradient_snn` — small enough to write without pulling in an unmaintained dependency. This is the currently-preferred path because it removes the third-party maintenance risk.

The DESIGN choice for v1.0 depends on which of these paths delivers a working test in bounded time. Kevan-facing recommendation: option 3 — write a minimal gradient-SNN trainer as a wetware module, drop the BindsNET dependency, keep the substrate/measurement identical. Same scientific comparison, no dependency hell.

If pursued, this protocol would be renamed at v1.0 to `RESEARCH-PROTOCOL-002 · Gradient-SNN controlled comparison` and the trainer implementation would ship at `dev/ai-agents/wetware/src/wetware/gradient_snn.py`.

## 7 · Next steps

- If BindsNET STEERS → publish v1.0 with STEERING verdict; the substrate is fine, hand-rolled STDP was the bottleneck. Consider upgrading `FreeEnergyTrainer` to use a similar rule or delegating training to BindsNET while keeping the wetware `Dish` as the substrate abstraction.
- If BindsNET DOES NOT STEER → publish v1.0 with NO STEERING verdict; the substrate is the bottleneck. Proceed to PROTOCOL-003 (curated topology) to test whether topology, not trainer, is the required intervention.
- Either way: this protocol's completion changes what BIO can honestly say about "the wetware simulator can learn X." The current claim is "cannot" — that survives only if PROTOCOL-002 confirms.

## 8 · Version history

| Version | Date | Change |
| --- | --- | --- |
| 0.1 | 2026-08-10 | DESIGN. Protocol defined, dependencies not yet installed, no data. |

## 9 · Attribution

- Operator: UnyKorn LLC (Wyoming)
- Protocol drafted in the BIO project session, 2026-08-10
- Depends on: BindsNET (BSD-3), PyTorch (BSD-style)
- License: All rights reserved (this protocol + accompanying scripts)
