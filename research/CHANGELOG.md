# BIO · Research changelog

Chronological log of research protocol publications, revisions, and retractions. Every entry names a protocol ID, a version, a date, and the change. Retractions stay in the log — they are not erased. This is how the discipline stays enforceable across sessions and contributors.

## 2026-08-10

- **RESEARCH-PROTOCOL-001 v1.0** — PUBLISHED. Substrate finding: LIF+STDP on random 15% connectivity does not learn stimulus→response mapping above shuffled-label null. Median REAL − median NULL = +0.0000 across 10 seeds. Verdict: NO STEERING. Run anchor 2026-08-10T12:08:44Z.
- **RESEARCH-PROTOCOL-002 v0.1** — DESIGN. BindsNET controlled comparison drafted. Known reproducibility hurdle documented: BindsNET's PyPI package imports `torch._six` (removed from PyTorch ≥ 1.11), so `pip install bindsnet` succeeds but `import bindsnet` fails on any modern PyTorch. Design recommends pivoting to an in-house gradient-SNN trainer at `wetware.gradient_snn` to remove the third-party maintenance risk.
- **RESEARCH-PROTOCOL-003 v0.1** — DESIGN. Curated (spatially-structured) topology under FEP+STDP drafted. Implementation depends on adding `DishConfig.topology = "spatial"` parameter to the wetware library.
- **RESEARCH-PROTOCOL-010 v0.1** — DESIGN. Real biological execution via CorticalShim drafted. Status: GATED on hardware access + Batch 2 gates (SIMULATED/CLOUD/PHYSICAL mode-flag surfacing, tier ceiling, per-request receipts).
- **Data dictionary** — DATA-DICTIONARY.md published. Defines every column in every protocol CSV.
- **Citation file** — CITATION.cff published. Enables `Cite this repository` on GitHub.

## Retracted / superseded (kept for the record)

*(none yet)*

## Conventions

- **Version bumps**: `0.1` → `0.2` for design iteration. `0.x` → `1.0` for first published run. `1.0` → `1.1` for typo / clarification. `1.0` → `2.0` for method changes that make comparisons across versions incorrect (rare).
- **Retractions**: When a claim in a published protocol is found to be wrong, issue a follow-up protocol `NNN-a` capturing the new evidence. Leave the original v1.0 in place with a `RETRACTED` badge in its frontmatter and a link to `NNN-a`. Never silently rewrite prior evidence.
- **Substrate drift**: If a reproduction attempt reports a different verdict than the original, the substrate has changed. Do not "fix" the script. Anchor the original to a specific library commit hash, issue `NNN-a` with the new evidence at the new commit, and record both.
