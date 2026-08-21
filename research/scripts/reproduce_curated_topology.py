#!/usr/bin/env python3
"""reproduce_curated_topology.py — Two-phase reproduction of Protocol 003
(Curated Spatial Topology vs Random Topology under FEP+STDP).

Run:
    PYTHONPATH=path/to/wetware/src python research/scripts/reproduce_curated_topology.py

Phase A: Protocol 001 baseline (topology='random')
Phase B: Protocol 003 spatial topology (topology='spatial')
"""

from __future__ import annotations

import csv
import os
import time
from pathlib import Path

import numpy as np

try:
    from wetware import Dish, DishConfig, FreeEnergyTrainer
except ImportError as e:
    raise SystemExit(
        f"\n  wetware library not importable. Set PYTHONPATH to wetware src/.\n  Error: {e}\n"
    )

SEEDS = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41]
N_TRIALS_PER_CONDITION = 20
BASELINE_SAMPLES = 8
STIMULUS_DURATION_MS = 40.0
SETTLE_DURATION_MS = 20.0

BASE_DISH_CFG = dict(
    n_neurons=384,
    n_input_electrodes=16,
    n_output_electrodes=4,
    homeostatic_target_row_sum=10.0,
    weight_decay=0.002,
)

PAT_A = np.array([10.0] * 8 + [0.0] * 8, dtype=np.float32)
PAT_B = np.array([0.0] * 8 + [10.0] * 8, dtype=np.float32)
TGT_A = np.array([1, 1, 0, 0], dtype=np.float32)
TGT_B = np.array([0, 0, 1, 1], dtype=np.float32)


def sample(d: Dish, pat: np.ndarray, own_mask: np.ndarray, n: int = BASELINE_SAMPLES) -> tuple[float, float]:
    d.stimulate(np.zeros(16, dtype=np.float32), duration_ms=SETTLE_DURATION_MS, plasticity=False)
    acc = np.zeros(d.cfg.n_output_electrodes, dtype=np.float64)
    for _ in range(n):
        d.stimulate(pat, duration_ms=STIMULUS_DURATION_MS, plasticity=False)
        acc += d.read_spikes()
    acc /= n
    own = float((acc * own_mask).sum() / own_mask.sum())
    other = float((acc * (1 - own_mask)).sum() / (1 - own_mask).sum())
    return (own - other), float(acc.sum())


def run_one_seed(seed: int, topology: str, shuffle_labels: bool) -> dict:
    cfg = DishConfig(seed=seed, topology=topology, spatial_sigma=0.15, **BASE_DISH_CFG)
    d = Dish(cfg)
    t = FreeEnergyTrainer(d)

    base_a, tot_a0 = sample(d, PAT_A, TGT_A)
    base_b, tot_b0 = sample(d, PAT_B, TGT_B)
    baseline = (base_a + base_b) / 2
    baseline_activity = (tot_a0 + tot_b0) / 2
    baseline_norm = baseline / (baseline_activity + 1e-9)

    stimuli = [PAT_A, PAT_B] * N_TRIALS_PER_CONDITION
    if shuffle_labels:
        rng = np.random.default_rng(seed + 1000)
        targets = rng.integers(0, 2, len(stimuli)).tolist()
    else:
        targets = [0, 1] * N_TRIALS_PER_CONDITION
    t.train(stimuli, targets, epochs=1)

    tr_a, tot_a1 = sample(d, PAT_A, TGT_A)
    tr_b, tot_b1 = sample(d, PAT_B, TGT_B)
    trained = (tr_a + tr_b) / 2
    trained_activity = (tot_a1 + tot_b1) / 2
    trained_norm = trained / (trained_activity + 1e-9)

    return {
        "seed": seed,
        "topology": topology,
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


def evaluate_topology(topology: str) -> tuple[list[dict], dict]:
    rows = []
    print(f"\n--- Topology: {topology} ---")
    print(f"{'seed':>5} {'cond':>7} {'base_dsm':>9} {'train_dsm':>10} {'delta_dsm':>10} {'delta_norm':>11} {'activity_delta':>15}")
    for s in SEEDS:
        r_real = run_one_seed(s, topology, shuffle_labels=False)
        r_null = run_one_seed(s, topology, shuffle_labels=True)
        for r in (r_real, r_null):
            print(f"{r['seed']:>5} {r['condition']:>7} "
                  f"{r['baseline_signed_movement']:>+9.3f} "
                  f"{r['trained_signed_movement']:>+10.3f} "
                  f"{r['delta_signed_movement']:>+10.3f} "
                  f"{r['delta_normalized']:>+11.4f} "
                  f"{r['delta_total_activity']:>+15.2f}")
        rows.extend([r_real, r_null])

    real = [r for r in rows if r["condition"] == "REAL"]
    null = [r for r in rows if r["condition"] == "NULL"]
    real_dn = [r["delta_normalized"] for r in real]
    null_dn = [r["delta_normalized"] for r in null]
    real_da = [r["delta_total_activity"] for r in real]
    null_da = [r["delta_total_activity"] for r in null]

    summary = {
        "real_median_norm": float(np.median(real_dn)),
        "null_median_norm": float(np.median(null_dn)),
        "real_mean_norm": float(np.mean(real_dn)),
        "null_mean_norm": float(np.mean(null_dn)),
        "diff_median": float(np.median(real_dn) - np.median(null_dn)),
    }
    print(f"REAL delta_normalized:  median {summary['real_median_norm']:+.4f}   mean {summary['real_mean_norm']:+.4f}")
    print(f"NULL delta_normalized:  median {summary['null_median_norm']:+.4f}   mean {summary['null_mean_norm']:+.4f}")
    print(f"REAL delta_activity:    median {np.median(real_da):+.2f}")
    print(f"NULL delta_activity:    median {np.median(null_da):+.2f}")
    return rows, summary


def main() -> None:
    started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    csv_path = Path(os.environ.get(
        "BIO_CURATED_CSV_OUT",
        str(Path(__file__).parent.parent / "data" / f"curated-topology-10seed-{time.strftime('%Y-%m-%d')}.csv"),
    ))

    print("=== BIO Research Protocol 003 — Curated Spatial Topology Sweep ===")
    print(f"started_at:  {started}")
    print(f"seeds:       {SEEDS}")
    print("==================================================================")

    rows_random, sum_random = evaluate_topology("random")
    rows_spatial, sum_spatial = evaluate_topology("spatial")

    all_rows = rows_random + rows_spatial
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(all_rows[0].keys()))
        w.writeheader()
        w.writerows(all_rows)

    diff_spatial = sum_spatial["diff_median"]
    verdict_spatial = "STEERING (REAL beats NULL)" if diff_spatial > 0.02 else ("NO STEERING" if abs(diff_spatial) <= 0.02 else "ANTI-STEERING")

    print("\n========================= FINAL VERDICT =========================")
    print(f"Phase A (Random):  Median REAL - NULL = {sum_random['diff_median']:+.4f}")
    print(f"Phase B (Spatial): Median REAL - NULL = {sum_spatial['diff_median']:+.4f} -> {verdict_spatial}")
    print(f"wrote_csv:   {csv_path}")
    print(f"finished_at: {time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}")


if __name__ == "__main__":
    main()
