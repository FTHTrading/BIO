---
protocol_id: RESEARCH-PROTOCOL-003
version: 0.1
status: DESIGN
first_run: pending
depends_on: RESEARCH-PROTOCOL-001
principal: UnyKorn LLC (operator)
methodology: 10-seed sweep · shuffled-label null control · normalized signed movement · SAME trainer as PROTOCOL-001 · DIFFERENT topology
verdict: NOT YET RUN
artifacts_planned:
  - research/scripts/reproduce_curated_topology.py
  - research/data/curated-topology-10seed-<UTC-date>.csv
  - research/data/run-log-curated-<UTC-date>.txt
answers_open_question_from: PROTOCOL-001 §5.2 — "can this substrate learn under any topology?"
---

# RESEARCH-PROTOCOL-003 · Curated topology under FEP+STDP — DESIGN

**Status**: DESIGN v0.1. No data yet.

## 0 · What this closes

[PROTOCOL-001](RESEARCH-PROTOCOL-001-substrate-finding.md) failed on random 15% topology. This protocol asks: **is the topology the bottleneck?** Same trainer, same seeds, same measurement — but the connectivity is deliberately structured so that class-A input electrodes have a preferential path to class-A output electrodes at initialization. If FEP+STDP now steers, topology was the problem. If it still fails, the substrate + trainer combination cannot solve this task regardless of what STDP has to work with.

## 1 · Research question

Does the BIO FreeEnergyTrainer + LIF+STDP simulator learn stimulus→response mapping when the initial connectivity is spatially structured (nearby input electrodes preferentially wire to nearby output electrodes), on the same 10 seeds and the same null-discriminator methodology as PROTOCOL-001?

## 2 · Hypothesis

**H0**: Curated-topology REAL training produces the same-or-smaller normalized signed movement as curated-topology NULL. Same threshold: `|median REAL − median NULL| < 0.02`.

**H1**: Curated-topology REAL beats curated-topology NULL by ≥ +0.02 at median across 10 seeds.

The comparison is REAL-vs-NULL under the new topology, not curated-vs-random. Random-vs-curated will drop out of the aggregate table naturally; the primary result is whether curated shows learning above its own null.

## 3 · Method

### 3.1 · Curated connectivity — design

Ship a `DishConfig.topology` parameter accepting `"random"` (default, PROTOCOL-001 behaviour) or `"spatial"`. Under `spatial`:

- Input electrodes are laid out in a 1D grid: electrode `i` at position `x = i / n_input_electrodes`.
- Output electrodes similarly: electrode `j` at position `x = j / n_output_electrodes`.
- Every neuron has a random 1D position in `[0, 1]`.
- Connection probability between neurons at positions `x1`, `x2` follows a Gaussian: `p ∝ exp(-((x1-x2)/σ)²)` with `σ = 0.15` (tuneable via `DishConfig.spatial_sigma`).
- Overall connectivity fraction still hits ~15% (normalize `p` after computing the Gaussian mask).

The result: class A (which drives input electrodes 0–7) has a differential path to output electrodes 0–1 (its "own" target group per PROTOCOL-001's mask), because positions 0–7 are spatially closer to output positions 0–1 than to 2–3.

### 3.2 · Trainer, stimulus, measurement, seeds, null — identical to PROTOCOL-001

Keeps every other variable constant. The only change is topology.

### 3.3 · Additional data column

CSV rows add `topology` field with values `random` (baseline replication of PROTOCOL-001 with same script for sanity check) or `spatial_gaussian_sigma_0.15`.

### 3.4 · Two-phase run

- **Phase A**: Re-run PROTOCOL-001 exactly (topology=random) with the updated script to verify the numbers reproduce byte-for-byte. If they don't, halt — the substrate has drifted and PROTOCOL-001 needs re-anchoring.
- **Phase B**: Same run with `topology=spatial`. Report both aggregates. Verdict compares curated REAL vs curated NULL.

## 4 · Results (v1.0 revision, when run)

Same table shape as PROTOCOL-001, with `topology` as an additional column and 40 rows total (10 seeds × 2 topologies × REAL/NULL).

## 5 · Discussion (v1.0 revision, when run)

To include:

- Direct comparison of curated-REAL and curated-NULL medians
- Direct comparison of random-REAL (from Phase A) to PROTOCOL-001's published median — sanity check for substrate drift
- Direct comparison of curated-REAL to random-REAL — the "curation effect"
- Which of {H_substrate needs topology, H_trainer fundamentally can't learn} the evidence supports

## 6 · Reproduction protocol

```bash
export PYTHONPATH=/path/to/wetware/src
python research/scripts/reproduce_curated_topology.py
```

Two CSVs written: `topology=random` and `topology=spatial_gaussian_sigma_0.15`. Concatenated into one file at `research/data/curated-topology-10seed-<UTC-date>.csv`.

## 7 · Next steps

- If curated STEERS → substrate is fine given structure; STDP+FEP is a valid learner when the topology gives it something to sharpen. Publish v1.0 with STEERING; consider making `spatial` the default `topology` in `DishConfig` and re-issuing PROTOCOL-001 as `-a` with the new default.
- If curated DOES NOT STEER → both random and structured topology fail under FEP+STDP. Combined with PROTOCOL-002 result, this narrows the diagnosis. If BOTH curated-topology and BindsNET (from PROTOCOL-002) fail, the FEP-feedback signal itself may be the bottleneck. If curated fails but BindsNET succeeded on random, curated-topology exploration was the wrong intervention direction.
- Either way: publishing this protocol closes a real question about what the wetware simulator can and cannot do.

## 8 · Version history

| Version | Date | Change |
| --- | --- | --- |
| 0.1 | 2026-08-10 | DESIGN. Protocol defined, `DishConfig.topology` not yet implemented, no data. |

## 9 · Attribution

- Operator: UnyKorn LLC (Wyoming)
- Protocol drafted 2026-08-10
- License: MIT
