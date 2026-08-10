"""examples/pattern_binary.py — illustrative closed-loop trainer.

Public illustration of the closed-loop API shape. The wetware library
itself (Dish, Harness, FreeEnergyTrainer, Router, CorticalShim) lives
in a separate operational repository; this script shows the shape of
the caller-side code so an outside reader can see what building
against BIO looks like.

Reports baseline vs trained L1 distance between mean output-spike
vectors for two disjoint stimulus classes. If trained L1 > baseline,
the substrate widened class separation (learning). If it stays close,
the anti-collapse infrastructure worked but the substrate lacks the
topology to actually improve. If it dropped substantially, the
stability knobs need re-tuning.

Corresponds to the substrate finding — on random 15% topology, the
honest verdict is 'anti-collapse held, no substrate-level improvement'.
See docs/substrate-finding.html for the full write-up.

Requires the `wetware` package. This example does not install it — it
assumes the reader already has it, or has a compatible cl-sdk / other
WetwareBackend implementation available.
"""

from __future__ import annotations

import numpy as np


def mean_spike_vec(dish, pat: np.ndarray, n: int = 10) -> np.ndarray:
    dish.stimulate(np.zeros_like(pat), duration_ms=20.0, plasticity=False)
    acc = np.zeros(dish.cfg.n_output_electrodes, dtype=np.float64)
    for _ in range(n):
        dish.stimulate(pat, duration_ms=40.0, plasticity=False)
        acc += dish.read_spikes()
    return acc / n


def main() -> None:
    from wetware import Dish, DishConfig, FreeEnergyTrainer  # type: ignore

    cfg = DishConfig(
        n_neurons=384,
        n_input_electrodes=16,
        n_output_electrodes=4,
        homeostatic_target_row_sum=10.0,   # cap STDP runaway (see docs)
        weight_decay=0.002,                # slow forgetting
        seed=7332,
    )
    dish = Dish(cfg)
    trainer = FreeEnergyTrainer(dish)

    pat_a = np.array([10.0] * 8 + [0.0] * 8, dtype=np.float32)
    pat_b = np.array([0.0] * 8 + [10.0] * 8, dtype=np.float32)

    baseline_a = mean_spike_vec(dish, pat_a)
    baseline_b = mean_spike_vec(dish, pat_b)
    baseline_l1 = float(np.abs(baseline_a - baseline_b).sum())
    print(f"[baseline]  A={baseline_a}  B={baseline_b}  L1={baseline_l1:.2f}")

    stimuli = [pat_a, pat_b] * 30
    targets = [0, 1] * 30

    def on_trial(result: dict, i: int) -> None:
        if i % 15 == 0:
            print(f"  trial {i:>3}: pred={result['prediction']} target={result['target']} "
                  f"spikes={result['spike_counts']}")

    print("[pattern_binary] training...")
    stats = trainer.train(stimuli, targets, epochs=1, on_trial=on_trial)
    print(f"\n[training]  {stats.correct}/{stats.trials} trials matched argmax "
          f"(acc={stats.accuracy:.1%})")

    trained_a = mean_spike_vec(dish, pat_a)
    trained_b = mean_spike_vec(dish, pat_b)
    trained_l1 = float(np.abs(trained_a - trained_b).sum())
    print(f"[trained]   A={trained_a}  B={trained_b}  L1={trained_l1:.2f}")

    change = trained_l1 - baseline_l1
    verdict = (
        "converged - training widened class separation"
        if change > 0.0
        else "anti-collapse held - no substrate-level improvement"
        if trained_l1 > 0.3 * baseline_l1
        else "COLLAPSED - stability knobs need re-tuning"
    )
    print(f"[verdict]   delta L1 = {change:+.2f}  ->  {verdict}")


if __name__ == "__main__":
    main()
