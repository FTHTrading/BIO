# BIO · Research data dictionary

Every published protocol writes a CSV to `research/data/` with a consistent column set. This document defines each column so a reader can interpret the CSVs directly.

## Common columns (all protocols)

| Column | Type | Meaning |
| --- | --- | --- |
| `seed` | int | Deterministic seed for the `Dish` and its RNG. One row per (seed, condition). Same seed → same substrate weights + electrode mapping. |
| `condition` | string | `REAL` = stimulus labels match stimuli. `NULL` = labels randomly reassigned via `default_rng(seed + 1000).integers(0, 2, N)`. The null discriminator. |
| `baseline_signed_movement` | float | (own_target_share − other_target_share) averaged over both classes, measured BEFORE training. Baseline separability from random init. Positive = classes already tend to fire on their own target electrodes; negative = anti-separated by chance. |
| `trained_signed_movement` | float | Same measure AFTER training. Compare to baseline to see if training moved output in the class-appropriate direction. |
| `delta_signed_movement` | float | `trained_signed_movement − baseline_signed_movement`. Positive = training pushed toward correct target; negative = training pushed away. |
| `baseline_normalized` | float | `baseline_signed_movement / baseline_total_activity`. Normalizes for activity level so a decaying network doesn't look like it improved just because absolute values shrunk. |
| `trained_normalized` | float | Same normalization on trained-side. |
| `delta_normalized` | float | The primary substrate-quality metric. This is what the verdict statistics operate on. |
| `baseline_total_activity` | float | Sum of spike counts across all output electrodes, averaged over both class samples, per unit measurement window. Pre-training. |
| `trained_total_activity` | float | Same, post-training. |
| `delta_total_activity` | float | Positive = network became more active under training; negative = decayed. Almost always negative under FEP+STDP (see PROTOCOL-001 for the pattern). |

## Additional columns (per protocol)

| Protocol | Column | Values | Meaning |
| --- | --- | --- | --- |
| PROTOCOL-002 (planned) | `trainer` | `bindsnet_postpre`, `bindsnet_mstdp`, `gradient_snn_inhouse` | Which trainer produced this row. Substrate held constant vs PROTOCOL-001. |
| PROTOCOL-003 (planned) | `topology` | `random`, `spatial_gaussian_sigma_0.15`, ... | Which topology produced this row. Trainer held constant vs PROTOCOL-001. |
| PROTOCOL-010 (planned, gated on hardware) | `backend` | `cortical_cl1`, `finalspark_cloud` | Which real biological backend produced this row. |
| PROTOCOL-010 (planned, gated on hardware) | `mode_flag` | `PHYSICAL`, `CLOUD` (never `SIMULATED`) | Where the computation actually happened. Load-bearing for downstream persistence — a SIMULATED result must never be persisted through this column. |
| PROTOCOL-010 (planned, gated on hardware) | `culture_id` | opaque string | Which culture instance. Same culture across seeds is a within-culture proxy for cross-seed variance; declare explicitly. |
| PROTOCOL-010 (planned, gated on hardware) | `culture_age_days_at_run` | int | Days since culture initialization. Confound to control for. |

## Aggregation

Every protocol reports aggregate statistics that operate on `delta_normalized`:

- `median REAL` — median of `delta_normalized` values from `REAL` rows
- `median NULL` — median of `delta_normalized` values from `NULL` rows
- `mean REAL`, `mean NULL`, `std REAL`, `std NULL` — same
- **Verdict**: `|median REAL − median NULL|` compared against the pre-registered threshold (currently `±0.02` across all protocols in the series for direct comparability). Verdict is one of:
  - `STEERING (REAL beats NULL)` — median REAL exceeds median NULL by more than threshold
  - `ANTI-STEERING (NULL beats REAL)` — median NULL exceeds median REAL by more than threshold
  - `NO STEERING` — within threshold

## Reading a row correctly

The delta_normalized column is the primary evidence. All other columns exist to (a) let you reproduce, (b) let you sanity-check that the primary column is not being driven by an artifact (e.g., activity decay).

**Rule of thumb**: if `|delta_total_activity| < 5 spikes`, the network barely moved. On those rows, `delta_normalized` reflects randomness on a nearly-frozen dish; treat as low-information. If `delta_total_activity ≈ -50 spikes`, substantial change is happening and `delta_normalized` reflects real substrate response to training.

PROTOCOL-001's data shows six of ten seeds in the "barely moved" regime — six identical REAL/NULL rows. This is not a coincidence; it's a property of the random 15% topology under this trainer. When PROTOCOL-002 (different trainer) or PROTOCOL-003 (different topology) run, this ratio may shift; watch it.

## Versioning

The column set is stable across protocol versions. When a protocol adds a column (PROTOCOL-002 adding `trainer`, PROTOCOL-003 adding `topology`, PROTOCOL-010 adding backend fields), all prior columns remain. A reader can safely `pandas.concat` multiple protocol CSVs on the common column set, with per-protocol columns as NaN where absent.

## Provenance

Every CSV is written by a protocol-specific `research/scripts/reproduce_*.py`. Regenerating the CSV requires (a) the wetware library at the anchored version, (b) the seed list frozen in the script, (c) the config values frozen in the script. If any of these three change, the CSV changes and the protocol has been invalidated — issue a `NNN-a` follow-up rather than overwriting the historical CSV.
