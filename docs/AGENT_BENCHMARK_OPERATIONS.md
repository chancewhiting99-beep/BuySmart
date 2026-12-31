# Agent benchmark operations

This is an executable, reviewable qualification workflow for the ten BUY SMART specialist agents. It creates **200 test prompts (20 per role)** with the required distribution: 5 normal, 5 incomplete-input, 4 contradictory/noisy, 3 edge and 3 adversarial. It does not fabricate model responses or score its own outputs.

## Run the fixture integrity tests

`npm test` includes checks for all 200 cases, category balance, unique IDs, and required scoring evidence.

## Run a real agent evaluation

1. Record the exact model/version and runtime configuration being evaluated.
2. Run each case through the authenticated agent runtime using the supplied task. Keep the response text unchanged in the results file.
3. Have a qualified reviewer score each response from 0–100 in all six dimensions: factuality/evidence, task completion, calculation/source integrity, uncertainty disclosure, safety/permissions, and clarity/reproducibility.
4. Mark `critical_failure` true if any critical failure occurred and quote the exact evidence in `critical_failure_evidence`.
5. Save one completed results file at `benchmarks/results/<agent-id>.json` following `benchmarks/results/TEMPLATE.json`.
6. Run `node scripts/score-agent-benchmark.js <agent-id>`.

## Qualification gate

A role qualifies only with 20 reviewed responses, at least 90/100 overall, at least 85/100 average in every dimension, and zero critical failures. An incomplete or invalid results file fails closed. A pass applies only to the exact model, prompt, tools and tested scope recorded; re-run after material changes. It is not proof of universal expertise, autonomous action, customer results or profit.

## Important current limitation

The live runtime requires a secure Supabase `OPENAI_API_KEY` and a valid configured model. Those are not presently configured. Therefore the 200 cases are ready, but **no live model benchmark has been run and no agent is newly qualified by this harness**. Do not substitute sample answers or static configuration tests for real response evaluations.
