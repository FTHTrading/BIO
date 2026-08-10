"""examples/closed_loop_smoke.py — minimal cl-sdk-shaped closed-loop demo.

Shows the smallest complete stimulate → read → infer cycle against
the wetware Harness. Same call sites work when the backend is swapped
to CorticalShim(endpoint='cortical-cloud', api_key=...) — no code
changes needed at the call site.
"""

from __future__ import annotations

import numpy as np


def main() -> None:
    from wetware import Dish, DishConfig, Harness, route, TaskKind  # type: ignore

    # 1. build a dish; 32 input electrodes, 8 output electrodes
    dish = Dish(DishConfig(seed=7332))

    # 2. wrap it in the cl-sdk-shaped Harness
    with Harness(dish) as h:
        # 3. classify the task first — deterministic router, not an LLM
        task = "classify this stimulus vector"
        r = route(task)
        print(f"route(): kind={r.kind.value} backend={r.backend} confidence={r.confidence}")
        assert r.kind == TaskKind.PATTERN
        assert r.backend == "wetware"

        # 4. stimulate: 32 electrodes, first half hot
        stim = np.array([8.0] * 16 + [0.0] * 16, dtype=np.float32)
        h.stimulate(stim, duration_ms=30.0)

        # 5. read: per-electrode spike counts over the window
        spikes = h.read()
        print(f"read(): spike_counts={spikes.tolist()}  total={spikes.sum()}")

        # 6. or the one-liner: stimulate + argmax
        prediction = h.infer(stim, duration_ms=30.0)
        print(f"infer(): predicted class = {prediction}")

        # 7. persistence: save / load round-trips bit-identically
        path = dish.save("_dish_smoke.npz")
        print(f"save(): {path}")

    print("\nOK -- when a CL1 arrives, swap `Dish(...)` for "
          "`CorticalShim(endpoint=..., api_key=...)`. Nothing else changes.")


if __name__ == "__main__":
    main()
