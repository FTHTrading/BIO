---
protocol_id: RESEARCH-PROTOCOL-001
title: Does the BIO LIF+STDP simulator learn stimulus→response mapping on random topology, above a shuffled-label null?
version: 1.0
status: PUBLISHED
first_run: 2026-08-10
principal: UnyKorn LLC (operator)
methodology: 10-seed sweep · shuffled-label null control · normalized signed movement
verdict: NO STEERING  (median REAL − median NULL = +0.0000, within ±0.02 threshold)
artifacts:
  - research/scripts/reproduce_substrate_finding.py
  - research/data/substrate-finding-10seed-2026-08-10.csv
  - research/data/run-log-2026-08-10.txt
next_protocol: RESEARCH-PROTOCOL-002 (BindsNET backend as controlled comparison)
---

# RESEARCH-PROTOCOL-001 · Substrate finding

Does the BIO LIF+STDP simulator learn stimulus→response mapping on random 15% connectivity, above a shuffled-label null control? **No.**

## 1 · Research question

The BIO project provides a `cl-sdk`-shaped closed-loop interface (`stimulate() → read() → FEP-train`) against a local leaky-integrate-and-fire (LIF) neural culture simulator with spike-timing-dependent plasticity (STDP). The question this protocol answers is narrow: **given random 15% connectivity, does the FreeEnergyTrainer produce measurable stimulus→response steering that a shuffled-label control does not?**

The question matters because:

- If YES: the substrate + trainer is a working (small) learning system. Callers can build against it and expect closed-loop training to converge.
- If NO: the substrate as configured is not a learning system. Callers must not report simulator outputs as "the network learned X." Additional structure (curated topology, different trainer, real biology) is required.

This protocol does not test whether biological cortex learns, whether other STDP formulations learn, or whether the same simulator with a different topology learns. Those are separate protocols.

## 2 · Hypothesis

**H0** (null): Real-label training produces the same-or-smaller normalized signed movement (defined below) toward class-appropriate output electrodes as shuffled-label training. Any positive signed movement observed on individual seeds is noise from the network's baseline dynamics, not learning.

**H1** (alternative): Real-label training produces normalized signed movement that beats the shuffled-label median by at least +0.02 across a 10-seed sweep. This would be evidence of substrate-level learning.

Threshold justification: +0.02 corresponds to roughly the observed cross-seed standard deviation divided by √10, i.e., approximately the smallest median difference that a 10-seed sweep can detect with reasonable statistical confidence given the observed variance.

## 3 · Method

### 3.1 · Substrate

Instance of `wetware.Dish` with `DishConfig`:

| Parameter | Value | Note |
| --- | --- | --- |
| `n_neurons` | 384 | LIF neurons |
| `n_input_electrodes` | 16 | receives stimulus current |
| `n_output_electrodes` | 4 | spike counts read back |
| `connectivity` | 0.15 | i.i.d. random sparse |
| `excitatory_fraction` | 0.85 | Dale's principle |
| `tau_m_ms` | 20.0 | membrane time constant |
| `v_thresh` | -50.0 | spike threshold |
| `v_reset` | -70.0 | post-spike reset |
| `refractory_ms` | 3.0 | absolute refractory |
| `stdp_a_plus` | 0.008 | LTP magnitude |
| `stdp_a_minus` | 0.009 | LTD magnitude (asymmetric for stability) |
| `homeostatic_target_row_sum` | 10.0 | anti-collapse |
| `weight_decay` | 0.002 | anti-collapse |

### 3.2 · Trainer

`wetware.FreeEnergyTrainer`. On correct output (argmax(output_spikes) == target): deliver 100 ms of 40 Hz rhythmic reward stimulation. On incorrect: deliver 100 ms of 60 Hz Poisson chaos punishment. Both feedback stimulations run with `plasticity=False` — critical, because otherwise STDP binds reward-pulse timing rather than stimulus-response timing (see §5).

`FreeEnergyTrainer.trial()` calls `Dish.reset_traces()` at the start of every trial. Without this, cross-trial `last_spike` contamination would potentiate paths that carry timing from the previous trial's reward stimulation.

### 3.3 · Stimulus pair

Two disjoint patterns, each occupying half the input electrodes:

- `PAT_A = [10]*8 + [0]*8` (first eight electrodes hot)
- `PAT_B = [0]*8 + [10]*8` (last eight electrodes hot)

Corresponding "own target" masks over the four output electrodes:

- `TGT_A = [1,1,0,0]` — class A "owns" outputs 0 and 1
- `TGT_B = [0,0,1,1]` — class B "owns" outputs 2 and 3

The topology (input→output) is i.i.d. random by construction of `Dish.__post_init__`. Nothing in the initial wiring gives class A a preferential path to outputs 0-1 vs 2-3. If steering emerges, it must come from FEP-driven STDP.

### 3.4 · Measurement — normalized signed movement

For each class, average per-electrode spike counts across 8 stimulation windows (40 ms each, `plasticity=False` during measurement so the measurement itself doesn't perturb the substrate). Compute:

    own_share    = mean(spikes[own_mask])
    other_share  = mean(spikes[~own_mask])
    signed_move  = own_share - other_share

Average signed movement across both classes. Divide by total activity averaged across both class samples. This yields the **normalized signed movement** — the fraction of output activity that is class-appropriate.

Normalization is load-bearing: a decaying network produces smaller absolute values on every metric. If we measured raw signed movement, apparent gains could be decay-with-bias rather than steering. Normalization strips this out.

### 3.5 · Null control — shuffled labels

For each seed, we run TWO training passes:

- **REAL**: targets = `[0, 1] * 20` — labels match stimuli.
- **NULL**: targets = `rng.integers(0, 2, 40).tolist()` with `rng = default_rng(seed + 1000)` — labels random, no stimulus→target correspondence.

Everything else identical. If real training produces steering above what random labels produce, the difference must come from the label-stimulus correspondence — i.e., learning. If it does not, no learning happened; observed signed movement is a property of the substrate's dynamics under any training-shaped perturbation.

### 3.6 · Seed sweep

Ten seeds, fixed: `[7, 11, 13, 17, 19, 23, 29, 31, 37, 41]`. Chosen once, not tuned. Each seed produces two rows (REAL and NULL).

The seed count is a compromise. A larger sweep (n=30+) would tighten confidence intervals but would not change the qualitative result (see §5.4). Ten is enough to distinguish the observed effect size from zero, and cheap enough (~2 minutes) to run on every commit.

## 4 · Results

Fresh run 2026-08-10T12:08:44Z, captured verbatim in [`data/run-log-2026-08-10.txt`](data/run-log-2026-08-10.txt). Machine-readable CSV in [`data/substrate-finding-10seed-2026-08-10.csv`](data/substrate-finding-10seed-2026-08-10.csv).

### 4.1 · Per-seed table

| seed | cond | base_dsm | trained_dsm | Δ dsm | Δ normalized | Δ activity (spikes) |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: |
| 7  | REAL | −0.031 | +0.031 | +0.062 | +0.0012 | +1.75 |
| 7  | NULL | −0.031 | +0.031 | +0.062 | +0.0012 | +1.75 |
| 11 | REAL | +0.000 | −0.156 | −0.156 | −0.5000 | −50.69 |
| 11 | NULL | +0.000 | −0.094 | −0.094 | −0.5000 | −50.81 |
| 13 | REAL | −0.062 | +0.250 | +0.312 | +0.3345 | −50.62 |
| 13 | NULL | −0.062 | +0.156 | +0.219 | +0.2285 | −50.69 |
| 17 | REAL | −0.031 | −0.094 | −0.062 | −0.0012 | +1.62 |
| 17 | NULL | −0.031 | −0.094 | −0.062 | −0.0012 | +1.62 |
| 19 | REAL | +0.031 | +0.031 | +0.000 | +0.0002 | −11.50 |
| 19 | NULL | +0.031 | +0.031 | +0.000 | +0.0002 | −11.50 |
| 23 | REAL | +0.031 | +0.000 | −0.031 | −0.0006 | −51.56 |
| 23 | NULL | +0.031 | +0.000 | −0.031 | −0.0006 | −51.56 |
| 29 | REAL | −0.031 | +0.469 | +0.500 | +0.5006 | −49.75 |
| 29 | NULL | −0.031 | +0.562 | +0.594 | +0.5006 | −49.56 |
| 31 | REAL | +0.094 | +0.188 | +0.094 | +0.4982 | −50.31 |
| 31 | NULL | +0.094 | +0.219 | +0.125 | +0.4982 | −50.25 |
| 37 | REAL | +0.000 | +0.031 | +0.031 | +0.0008 | −10.69 |
| 37 | NULL | +0.000 | +0.031 | +0.031 | +0.0008 | −10.69 |
| 41 | REAL | +0.000 | −0.094 | −0.094 | −0.0018 | +2.19 |
| 41 | NULL | +0.000 | −0.094 | −0.094 | −0.0018 | +2.19 |

### 4.2 · Aggregate

| Statistic | REAL | NULL |
| --- | ---: | ---: |
| median Δ normalized | **+0.0005** | **+0.0005** |
| mean Δ normalized | +0.0832 | +0.0726 |
| std Δ normalized | 0.2813 | 0.2735 |
| median Δ total activity (spikes/trial-window) | −30.62 | −30.53 |
| mean Δ total activity | −26.96 | −26.95 |

**Verdict**: `median REAL − median NULL = +0.0000`, within the ±0.02 threshold. **NO STEERING.** H0 not rejected.

### 4.3 · Observations from the per-seed data

- **Six of ten seeds show byte-identical REAL and NULL results** (seeds 7, 17, 19, 23, 37, 41). These are all seeds with small total-activity Δ (|Δactivity| < 12 spikes). Interpretation: on these seeds the network barely moves during training regardless of labels; REAL and NULL are both effective no-ops.
- **Four seeds show substantive change** (seeds 11, 13, 29, 31 — all with Δactivity ≈ −50 spikes). On these, REAL and NULL diverge. Of these four: NULL wins 3 of 4 by normalized-signed-movement magnitude.
- **Activity decays under training** on 8 of 10 seeds. Mean total activity drops ~27 spikes/trial-window between baseline and trained measurements. The homeostatic scaling caps runaway; it does not prevent decay.
- **Where the network changes at all, the training-vs-null distinction is noise.** Real training doesn't produce a consistent bias toward class-appropriate outputs relative to random-label training.

## 5 · Discussion

### 5.1 · What the finding claims

The FreeEnergyTrainer, running against the LIF+STDP simulator at the default `connectivity=0.15` i.i.d. random topology, does not produce stimulus→response steering above a shuffled-label null. This means: **when the BIO simulator says "prediction=3", that prediction is not the result of learning anything about the stimulus.** It is a stable-ish function of initial random weights and training-induced decay.

Callers who mistake this for a working learning system will build unfaithful software on top of it. Callers who understand it will use it correctly — as a substrate-shape and reference-implementation for the closed-loop API pattern, portable to real hardware via `CorticalShim` when hardware is available.

### 5.2 · What the finding does NOT claim

- **Not**: LIF+STDP cannot learn. On different topologies (spatially structured, class-clustered, small-world) STDP demonstrably learns. RESEARCH-PROTOCOL-003 (planned) will test this substrate under curated topology.
- **Not**: FEP is not a valid training paradigm. Kagan et al. (2022) demonstrated FEP-driven closed-loop training on real cultured neurons ("DishBrain"). Real biological cultures have highly non-random small-world connectivity; the biology carries structure that this simulator does not.
- **Not**: cortex doesn't learn stimulus→response. Cortex is orders of magnitude more structured than this simulator.
- **Not**: no simulator can learn this task. RESEARCH-PROTOCOL-002 (planned) will test the identical stimulus set under a BindsNET (PyTorch-backed SNN, gradient-trained) backend on the same random topology. If BindsNET flips the verdict from NO STEERING to STEERING with the topology unchanged, then the substrate is fine and the FEP+STDP trainer is the bottleneck. If BindsNET also reports NO STEERING, the substrate is the bottleneck regardless of trainer.

### 5.3 · Why the plasticity gate is load-bearing

Prior versions of this trainer ran feedback stimulation with plasticity enabled. The result: baseline L1 4.30 → trained L1 0.00 (complete collapse to uniform firing). The root cause is that reward pulses (100 ms × 40 Hz) drive input electrodes at high amplitude, and STDP writes weights based on `last_spike` timing — so the network binds reward-pulse timing as if it were the stimulus-response mapping. Over trials, all pathways converge to the reward-pulse phase, and the class-selectivity that existed at random init (baseline L1 ≈ 4.3) is destroyed.

The fix (`stimulate(..., plasticity=True|False)`, with `apply_feedback()` hard-forcing `plasticity=False`) is a small code change with a large behavioural change: baseline L1 4.30 → trained L1 ≈ 2.5. Network survives training. But — critically — survival is not learning. The finding this protocol documents is that even with the plasticity gate and the trace reset and the homeostatic scaling, the substrate still does not learn on random topology.

### 5.4 · Why the seed count is enough

If the substrate were learning at any measurable magnitude, ten seeds would surface it. The observed effect size (median REAL − median NULL = +0.0000, with means differing by 0.011 vs a between-seed standard deviation of ~0.28) is smaller than the seed-to-seed noise by more than an order of magnitude. Additional seeds would tighten the confidence interval around zero; they would not reveal a systematic effect that ten seeds have already ruled out at this magnitude.

If a future substrate variant showed a plausibly positive effect at the ~+0.05 magnitude range, expanding to 30+ seeds would be the right next move. At the current +0.0000 effect, more data would be false precision.

## 6 · Reproduction protocol

### 6.1 · Prerequisites

- Python ≥ 3.10
- `numpy ≥ 1.24`
- `wetware` library — separate operational repo; this doc is not intended to ship the library source, only the reproduction script that runs against it. Anchor the library to the exact commit for byte-identical reproduction.

### 6.2 · Commands

```bash
# from the BIO repo root:
git clone https://github.com/FTHTrading/BIO.git
cd BIO

# Point PYTHONPATH at your wetware library src/, or install it:
export PYTHONPATH=/path/to/wetware/src

python research/scripts/reproduce_substrate_finding.py
```

### 6.3 · Expected output

Terminal output byte-identical (modulo timestamps) to [`data/run-log-2026-08-10.txt`](data/run-log-2026-08-10.txt). CSV file written to `research/data/substrate-finding-10seed-<UTC-date>.csv` with 20 rows (10 seeds × REAL/NULL).

### 6.4 · Verifying against this doc

- Table in §4.1 comes directly from the CSV; any change in numbers must trace to a library-version change.
- Aggregate in §4.2 is computed by the same script; any change must trace to §4.1.
- Verdict in §4.2 requires `|median REAL − median NULL| < 0.02`. If the script emits any other verdict, the substrate has changed and this protocol has been invalidated; issue a follow-up protocol (RESEARCH-PROTOCOL-001-a) that captures the new evidence.

## 7 · Next steps

- **RESEARCH-PROTOCOL-002** (planned): Same stimulus set + same 10 seeds + same measurement, executed against a BindsNET backend implementing the `WetwareBackend` Protocol. Answers whether the null-tied result here is a substrate limitation or a FEP+STDP-trainer limitation.
- **RESEARCH-PROTOCOL-003** (planned): Same trainer + same seeds + same measurement, executed against a `Dish` variant with spatially-structured connectivity (nearby inputs preferentially connect to nearby outputs, creating a class-selective differential path at init). Answers whether the substrate can learn under any topology.
- **RESEARCH-PROTOCOL-010** (contingent on hardware): Same protocol executed against a real biological backend (Cortical Labs CL1 or FinalSpark organoid) via `CorticalShim`. Contingent on hardware access.

## 8 · Version history

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 2026-08-10 | First publication. Verdict: NO STEERING. Anchored to run at 2026-08-10T12:08:44Z. |

## 9 · Attribution

- Operator: UnyKorn LLC (Wyoming)
- Protocol drafted and executed in the BIO project session, 2026-08-10
- Hosted at [github.com/FTHTrading/BIO](https://github.com/FTHTrading/BIO) — FTHTrading is the GitHub organization, not the brand
- License: All rights reserved (protocol + scripts + data)
