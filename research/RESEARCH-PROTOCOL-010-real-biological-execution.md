---
protocol_id: RESEARCH-PROTOCOL-010
version: 0.1
status: DESIGN · gated on hardware
first_run: pending (contingent on hardware access + Batch 2 gates)
depends_on: RESEARCH-PROTOCOL-001, RESEARCH-PROTOCOL-002 (or gradient-SNN equivalent), RESEARCH-PROTOCOL-003
principal: UnyKorn LLC (operator)
methodology: 10-seed sweep · shuffled-label null control · normalized signed movement · SAME as PROTOCOL-001, executed against real biological backend
verdict: NOT YET RUN
artifacts_planned:
  - research/scripts/reproduce_biological_execution.py
  - research/data/biological-<backend>-10seed-<UTC-date>.csv
  - research/data/run-log-biological-<backend>-<UTC-date>.txt
gates_before_execution:
  - Hardware access (Cortical Labs CL1 OR FinalSpark cloud account)
  - Mode-flag surfacing (SIMULATED / CLOUD / PHYSICAL) in every response payload AND every UI panel
  - Tier ceiling on estate data (nothing sensitive routes to a third-party wet lab)
  - Per-request receipts for every routing decision (endpoint, mode, request hash, timestamp)
---

# RESEARCH-PROTOCOL-010 · Real biological execution via CorticalShim — DESIGN

**Status**: DESIGN v0.1. GATED on hardware access + Batch 2 gates. Do not execute until every gate below is met.

## 0 · Why the jump from 003 to 010

The protocol series leaves 004–009 open for interventions on the simulator (different neuron models, different trainers, different topologies, different feedback formulations). Protocol 010 is the first that touches real biology. The gap in numbering reflects that real biology is a categorically different substrate, not the next iteration of the same lever.

## 1 · Research question

Does the closed-loop stimulate → read → train interface produce measurable stimulus→response learning when the backend is a real biological substrate — cultured neurons on a microelectrode array (Cortical Labs CL1) or living organoids (FinalSpark cloud) — on a task functionally equivalent to PROTOCOL-001's disjoint two-class discrimination?

## 2 · Hypothesis

**H0**: Real biological backend produces normalized signed movement statistically indistinguishable from a shuffled-label null control at threshold `|median REAL − median NULL| < 0.02` across 10 independent culture instances (if available; otherwise 10 independent training runs on the same culture with weight-reset between).

**H1**: Real biological backend beats null by ≥ +0.02 at median. This would replicate the Kagan et al. (2022) DishBrain result on the BIO measurement framework.

Threshold justification: identical to PROTOCOL-001 for direct verdict comparability.

## 3 · Method

### 3.1 · Substrate

Real biological, one of:

- **Option A — Cortical Labs CL1**: bench-local device with ~800K human iPSC-derived neurons on a Maxwell Biosystems MEA. Interface via `cl-sdk` (`pip install cl-sdk`). CorticalShim already implements the WetwareBackend Protocol for this path — `WETWARE_BACKEND=cortical` env var switches it in.

- **Option B — FinalSpark Neuroplatform**: cloud-hosted brain organoids (Lausanne, Switzerland). Interface via REST API. Requires additional `CorticalShim` variant (`WETWARE_BACKEND=finalspark`) — not yet implemented; a new `class FinalSparkBackend` implementing WetwareBackend is on the design surface.

Report which is used. Both are valid; results are not directly comparable across backends (different cell sources, different topologies, different lab conditions).

### 3.2 · Sample size caveat

Ten independent seeds on a simulator costs ~2 minutes and $0. Ten independent cultures on CL1 or FinalSpark costs weeks and thousands to tens of thousands of dollars. A practical first run may use **1 culture, 10 training-runs with weight-reset between** as a within-culture proxy for cross-seed variance. Report the reduction explicitly; it changes what the statistics mean.

### 3.3 · Stimulus + measurement — mapped from PROTOCOL-001

Same PAT_A / PAT_B / TGT_A / TGT_B logic, mapped to the real device's electrode grid. CL1 exposes hundreds of electrodes; select the 16 input + 4 output subset that best approximates the disjoint layout PROTOCOL-001 uses.

Measurement identical: normalized signed movement, baseline (no plasticity) vs trained (after 20 FEP training trials), aggregated across seeds/runs.

### 3.4 · Feedback

Same 40 Hz rhythmic reward / 60 Hz Poisson chaos feedback pattern PROTOCOL-001 uses. Real cultures should respond to this — it's the same signal Kagan et al. used.

### 3.5 · Null control

Real biology + shuffled labels. Should produce different dynamics from real biology + real labels ONLY if the culture is actually learning stimulus→response. If null matches real, the culture is not learning what the labels asked for.

### 3.6 · Data-out concern

**Any data sent to the biological backend crosses a process boundary. In the CLOUD case (FinalSpark), it leaves the machine and enters a third-party wet lab in another jurisdiction.** For research stimuli (PAT_A / PAT_B), this is fine — they're random-looking float vectors with no estate content. For any future protocol that would route real estate data through wetware, the mode flag surfacing and tier ceiling gates in §gates_before_execution are not optional; they are load-bearing.

## 4 · Results (v1.0 revision, when run)

Same table shape as PROTOCOL-001, with additional columns: `backend` (`cortical_cl1` | `finalspark_cloud`), `culture_id`, `culture_age_days_at_run`, `mode_flag` (must be `PHYSICAL` or `CLOUD`, never `SIMULATED`).

If STEERING: this is a big result. Would replicate DishBrain-style learning on the BIO measurement framework. Publish v1.0 with data + comparison to PROTOCOL-001 (simulator) medians.

If NO STEERING: also useful — either the measurement is too sensitive to setup details (culture-specific), the protocol is under-powered at n=1 culture, or the specific stimulus mapping to electrode layout was wrong. Do not overclaim.

## 5 · Discussion (v1.0 revision, when run)

- Comparison to Kagan et al. 2022 methodology and their reported effect size
- Comparison to PROTOCOL-001 (simulator) medians — is the biology qualitatively different?
- Comparison to PROTOCOL-002 (gradient-SNN, if run) and PROTOCOL-003 (curated topology, if run) — where does biology sit on the trainer × topology grid?
- Extrapolation boundaries — this is one task on one culture (or one device); do NOT generalize to "cortical labs / finalspark can/cannot learn"

## 6 · Reproduction protocol

### 6.1 · Prerequisites (in addition to Python + wetware)

- Hardware access (either Option A or Option B above)
- Batch 2 gates met (see frontmatter)
- Approved data-out review — even for this protocol's inert stimuli — because it establishes the precedent for future real-data flows

### 6.2 · Commands

```bash
export PYTHONPATH=/path/to/wetware/src
export WETWARE_BACKEND=cortical              # or finalspark
export CL_API_KEY=<key>                       # or FINALSPARK_API_KEY

python research/scripts/reproduce_biological_execution.py
```

### 6.3 · Expected timing

- CL1 (bench-local): 30–60 minutes per culture per training run, hours to days end-to-end
- FinalSpark (cloud): comparable; network latency + scheduler queueing added

## 7 · Next steps

Do not queue additional biological protocols before v1.0 of this one is published. One real-biology result is worth ten more design docs.

- If v1.0 STEERS: publish. Announce with attribution to Kagan et al. Then queue protocols 011+ for parameter sensitivity, task complexity progression, etc.
- If v1.0 does NOT STEER: publish with the honest verdict. Do not re-run different configurations until a specific hypothesis about what to change is documented. "Try more stuff" is not a protocol.

## 8 · Version history

| Version | Date | Change |
| --- | --- | --- |
| 0.1 | 2026-08-10 | DESIGN. Hardware gates unmet. `FinalSparkBackend` not implemented. |

## 9 · Attribution

- Operator: UnyKorn LLC (Wyoming)
- Protocol drafted 2026-08-10
- Substrate: real biological (attribution to hardware provider on publication)
- License: All rights reserved (this protocol)
