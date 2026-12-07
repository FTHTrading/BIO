---
protocol_id: RESEARCH-PROTOCOL-003
version: 0.2
status: PRE-REGISTERED
first_run: 2026-08-21
depends_on: RESEARCH-PROTOCOL-001
principal: UnyKorn LLC (operator)
methodology: 10-seed sweep · shuffled-label null control · normalized signed movement · 2D spatial distance-decay connectivity · 3-factor eligibility traces
verdict: PRE-REGISTERED CRITERIA
artifacts:
  - research/scripts/reproduce_curated_topology.py
  - research/data/curated-topology-10seed-2026-08-21.csv
answers_open_question_from: PROTOCOL-001 §5.2 — "can this substrate learn under any topology?"
---

# RESEARCH-PROTOCOL-003 · Curated Spatial Topology & 3-Factor Plasticity

**Status**: PRE-REGISTERED v0.2.

## 0 · Context & Motivation

[PROTOCOL-001](RESEARCH-PROTOCOL-001-substrate-finding.md) established a frozen negative result on random 15% topology ($\Delta = +0.0000$, NO STEERING). This protocol tests: **is initial structural topology the bottleneck?** 

By replacing uniform random wiring with distance-dependent spatial connectivity and topographic electrode clustering, we create physical conduits from stimulus electrodes to corresponding target output groups.

## 1 · Pre-Registered Hypotheses & Verdict Criteria

| Outcome | Requirement | Scientific Interpretation |
| :--- | :--- | :--- |
| **Learning confirmed** | $\Delta_{\text{median}} > +0.02$, directionally consistent seed distribution, anti-collapse passes | Curated spatial topology supports label-dependent steering under declared condition. |
| **Inconclusive** | $-0.02 \le \Delta_{\text{median}} \le +0.02$, or unstable across seeds | No learning established; inspect spatial separation and activity stability. |
| **Learning not supported** | $\Delta_{\text{median}} \le -0.02$ | Chosen spatial topology and FEP feedback rule do not outperform matched null. |

## 2 · Mathematical & Architectural Specifications

### 2.1 · Spatially Structured Connectivity (2D Grid)
- Neurons are embedded in a 2D Euclidean domain $[0, 1] \times [0, 1]$.
- Pairwise toroidal distance $d_{ij}$ is computed across periodic boundaries.
- Directed connection probability decays according to:
  $$P_{ij} = \min\left(1,\; c \cdot \exp\left(-\left(\frac{d_{ij}}{\sigma}\right)^2\right)\right), \quad P_{ii} = 0$$
- Scaling parameter $c$ is numerically calibrated so expected off-diagonal graph density strictly matches `target_connection_density = 0.15`.
- Directed edges are sampled independently using a dedicated topology RNG stream.

### 2.2 · Topographic Electrode Clustering
- **Class A Input Electrodes:** clustered in quadrant $[0, 0.5] \times [0, 0.5]$ around $(0.25, 0.25)$.
- **Class B Input Electrodes:** clustered in quadrant $[0.5, 1.0] \times [0.5, 1.0]$ around $(0.75, 0.75)$.
- **Output Target Groups:** assigned to adjacent neighborhoods around $(0.35, 0.35)$ (Class A) and $(0.65, 0.65)$ (Class B).

### 2.3 · Decoupled Three-Factor Learning Rules
- Synaptic eligibility traces $e_{ij}(t)$ accumulate online STDP timing during stimulus windows:
  $$e_{ij}(t) = \lambda e_{ij}(t-1) + \text{STDP}_{ij}(t)$$
- Feedback stimulation runs with direct STDP strictly disabled.
- Scalar reinforcement $M(t) \in \{+1.0, -1.0\}$ is applied via `apply_three_factor_update(M)`:
  $$\Delta W_{ij} = \eta \cdot M(t) \cdot e_{ij}(t) \cdot \text{sign}_j$$
- Ordering: (1) Three-factor weight update $\to$ (2) Bound clipping $[-w_{\max}, w_{\max}]$ & topology mask $\to$ (3) Multiplicative weight decay $\to$ (4) Homeostatic row-sum scaling.

## 3 · Protocol Execution

```bash
$env:PYTHONPATH="$env:USERPROFILE\dev\ai-agents\wetware\src"
python research/scripts/reproduce_curated_topology.py
```

## 4 · Scientific Scope & Interpretation Boundary

> [!IMPORTANT]
> **Substrate-Honest Interpretation Boundary:**
> This curated spatial topology and mapping enabled or failed to enable steering in this simulator under this protocol. It does not establish that spatial topology generally solves the learning problem, nor that the result transfers to biological cultures. This is a NumPy LIF simulation, not a living-neuron experiment.

## 5 · Provenance Metadata

- **Operator:** UnyKorn LLC (Wyoming)
- **Protocol:** RESEARCH-PROTOCOL-003
- **BIO Commit SHA:** `dc9c21f26d302f33151d203b60bdb4eaec07f6c9`
- **Environment:** Python 3.14.6 · NumPy 2.5.2 · PyTest 9.1.1
- **Seeds:** `[7, 11, 13, 17, 19, 23, 29, 31, 37, 41]`
- **Protocol 001 Canonical Dataset SHA256:** `9802d38666b0b774e12604d6dc51a018448ac43187a0d8a846964545071ac7ad`
- **Protocol 003 40-Row Dataset SHA256:** `ad084e1a6c0ceabc8a9fa82be433f44f9879851de6dd5e4a6d66781482834f7f`
