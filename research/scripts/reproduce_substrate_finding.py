#!/usr/bin/env python3
"""reproduce_substrate_finding.py — single-file reproduction of the
BIO substrate finding (RESEARCH-PROTOCOL-001).

Run:
    pip install numpy
    # from the BIO repo root:
    PYTHONPATH=path/to/wetware/src python research/scripts/reproduce_substrate_finding.py

Or, if you have the wetware library installed:
    python research/scripts/reproduce_substrate_finding.py

Prints to stdout in the same format as the committed run-log-2026-08-10.txt.
Writes CSV to research/data/substrate-finding-<seeds>-<UTC-date>.csv.

Deterministic: identical seed list -> identical output. The single point
where numbers can differ is the wetware library version; that is why the
test is anchored to the tagged commit.
"""

from __future__ import annotations

import csv
import os
import time
from pathlib import Path

import numpy as np

# The library is not shipped in this repo. Callers point PYTHONPATH at it
# or `pip install` it locally. This import failure is the FIRST thing that
# should tell a reader they are missing a dep, not a runtime surprise.
try:
    from wetware import Dish, DishConfig, FreeEnergyTrainer
except ImportError as e:
    raise SystemExit(
        "\n  wetware library not importable. Set PYTHONPATH to the wetware src/ dir,\n"
        "  or `pip install -e` the wetware package. See the RESEARCH-PROTOCOL-001\n"
        "  document for the anchored library commit.\n"
        f"\n  ImportError: {e}\n"
    )


# ---------- protocol constants (frozen; RESEARCH-PROTOCOL-001) ------------

SEEDS = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41]
N_TRIALS_PER_CONDITION = 20            # stims list is [pat_a, pat_b] * 20
BASELINE_SAMPLES = 8                    # per class
STIMULUS_DURATION_MS = 40.0
SETTLE_DURATION_MS = 20.0

DISH_CFG = dict(
    n_neurons=384,
    n_input_electrodes=16,
    n_output_electrodes=4,
    homeostatic_target_row_sum=10.0,
    weight_decay=0.002,
)

PAT_A = np.array([10.0] * 8 + [0.0] * 8, dtype=np.float32)
PAT_B = np.array([0.0] * 8 + [10.0] * 8, dtype=np.float32)
TGT_A = np.array([1, 1, 0, 0], dtype=np.float32)   # class A "owns" outputs 0, 1
TGT_B = np.array([0, 0, 1, 1], dtype=np.float32)   # class B "owns" outputs 2, 3


# ---------- measurement ----------------------------------------------------

def sample(d: Dish, pat: np.ndarray, own_mask: np.ndarray, n: int = BASELINE_SAMPLES) -> tuple[float, float]:
    """Measure signed movement (own_share - other_share) and total activity."""
    d.stimulate(np.zeros(16, dtype=np.float32), duration_ms=SETTLE_DURATION_MS, plasticity=False)
    acc = np.zeros(d.cfg.n_output_electrodes, dtype=np.float64)
    for _ in range(n):
        d.stimulate(pat, duration_ms=STIMULUS_DURATION_MS, plasticity=False)
        acc += d.read_spikes()
    acc /= n
    own = float((acc * own_mask).sum() / own_mask.sum())
    other = float((acc * (1 - own_mask)).sum() / (1 - own_mask).sum())
    return (own - other), float(acc.sum())


def run_one_seed(seed: int, shuffle_labels: bool) -> dict:
    """One condition (REAL or NULL) for one seed. Returns all measured fields."""
    cfg = DishConfig(seed=seed, **DISH_CFG)
    d = Dish(cfg)
    t = FreeEnergyTrainer(d)

    # baseline (pre-training) measurement
    base_a, tot_a0 = sample(d, PAT_A, TGT_A)
    base_b, tot_b0 = sample(d, PAT_B, TGT_B)
    baseline = (base_a + base_b) / 2
    baseline_activity = (tot_a0 + tot_b0) / 2
    baseline_norm = baseline / (baseline_activity + 1e-9)

    # train
    stimuli = [PAT_A, PAT_B] * N_TRIALS_PER_CONDITION
    if shuffle_labels:
        rng = np.random.default_rng(seed + 1000)
        targets = rng.integers(0, 2, len(stimuli)).tolist()
    else:
        targets = [0, 1] * N_TRIALS_PER_CONDITION
    t.train(stimuli, targets, epochs=1)

    # trained (post-training) measurement
    tr_a, tot_a1 = sample(d, PAT_A, TGT_A)
    tr_b, tot_b1 = sample(d, PAT_B, TGT_B)
    trained = (tr_a + tr_b) / 2
    trained_activity = (tot_a1 + tot_b1) / 2
    trained_norm = trained / (trained_activity + 1e-9)

    return {
        "seed": seed,
        "condition": "NULL" if shuffle_labels else "REAL",
        "baseline_signed_movement": baseline,
        "trained_signed_movement": trained,
        "delta_signed_movement": trained - baseline,
        "baseline_normalized": baseline_norm,
        "trained_normalized": trained_norm,
        "delta_normalized": trained_norm - baseline_norm,
        "baseline_total_activity": baseline_activity,
        "trained_total_activity": trained_activity,
        "delta_total_activity": trained_activity - baseline_activity,
    }


# ---------- driver ---------------------------------------------------------

def main() -> None:
    started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    csv_path = Path(os.environ.get(
        "BIO_CSV_OUT",
        str(Path(__file__).parent.parent / "data" / f"substrate-finding-10seed-{time.strftime('%Y-%m-%d')}.csv"),
    ))

    print("=== BIO Substrate Finding — 10-seed sweep with shuffled-label null ===")
    print(f"started_at:  {started}")
    print(f"protocol:    RESEARCH-PROTOCOL-001")
    print(f"library:     wetware (LIF+STDP simulator)")
    print(f"config:      n_neurons={DISH_CFG['n_neurons']}  "
          f"connectivity=15%  n_in={DISH_CFG['n_input_electrodes']}  n_out={DISH_CFG['n_output_electrodes']}")
    print(f"trainer:     FreeEnergyTrainer  homeostasis={DISH_CFG['homeostatic_target_row_sum']}  "
          f"decay={DISH_CFG['weight_decay']}")
    print(f"seeds:       {SEEDS}")
    print(f"trials:      {N_TRIALS_PER_CONDITION * 2} per seed  ({N_TRIALS_PER_CONDITION} real + {N_TRIALS_PER_CONDITION} null)")
    print("---")

    rows = []
    print(f"{'seed':>5} {'cond':>7} {'base_dsm':>9} {'train_dsm':>10} {'delta_dsm':>10} {'delta_norm':>11} {'activity_delta':>15}")
    for s in SEEDS:
        r_real = run_one_seed(s, shuffle_labels=False)
        r_null = run_one_seed(s, shuffle_labels=True)
        for r in (r_real, r_null):
            print(f"{r['seed']:>5} {r['condition']:>7} "
                  f"{r['baseline_signed_movement']:>+9.3f} "
                  f"{r['trained_signed_movement']:>+10.3f} "
                  f"{r['delta_signed_movement']:>+10.3f} "
                  f"{r['delta_normalized']:>+11.4f} "
                  f"{r['delta_total_activity']:>+15.2f}")
        rows.extend([r_real, r_null])

    print("---")
    real = [r for r in rows if r["condition"] == "REAL"]
    null = [r for r in rows if r["condition"] == "NULL"]
    real_dn = [r["delta_normalized"] for r in real]
    null_dn = [r["delta_normalized"] for r in null]
    real_da = [r["delta_total_activity"] for r in real]
    null_da = [r["delta_total_activity"] for r in null]
    print(f"REAL delta_normalized:  median {np.median(real_dn):+.4f}   mean {np.mean(real_dn):+.4f}   std {np.std(real_dn):.4f}")
    print(f"NULL delta_normalized:  median {np.median(null_dn):+.4f}   mean {np.mean(null_dn):+.4f}   std {np.std(null_dn):.4f}")
    print(f"REAL delta_activity:    median {np.median(real_da):+.2f}   mean {np.mean(real_da):+.2f}")
    print(f"NULL delta_activity:    median {np.median(null_da):+.2f}   mean {np.mean(null_da):+.2f}")

    diff = float(np.median(real_dn) - np.median(null_dn))
    verdict = "NO STEERING" if abs(diff) < 0.02 else ("STEERING (REAL beats NULL)" if diff > 0 else "ANTI-STEERING (NULL beats REAL)")
    print(f"---\nverdict:  {verdict}  (median REAL - median NULL = {diff:+.4f}; threshold ±0.02)")

    csv_path.parent.mkdir(parents=True, exist_ok=True)
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)
    print(f"wrote_csv:   {csv_path}")
    print(f"finished_at: {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}")


if __name__ == "__main__":
    main()
