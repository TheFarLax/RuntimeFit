# RuntimeFit
**Evidence-based release compatibility gate using GenLayer Intelligent Contracts.**

Teams often evaluate software releases against natural-language deployment constraints that cannot be reduced to a version-number check. RuntimeFit pins a policy, a designated release submitter, a full commit identifier and bounded evidence excerpts. GenLayer evaluates each requirement independently and determines whether the release is eligible, blocked or needs evidence. Only the policy owner can approve an eligible release.

## Workflow
1. Policy owner calls `publish_policy(key, submitter, requirements)`, where requirements is a JSON array of 1–5 strings.
2. Designated submitter calls `submit_release(case_id, policy_id, revision, evidence)`. Revision is a lowercase 40-digit Git commit identifier; evidence is a JSON array of 1–8 excerpts.
3. Owner calls `evaluate_release(case_id)`. Validators each run the same classification task from the stored inputs, and compare the categorical answer, not simply the JSON format.
4. All supported → eligible; any conflict → blocked; otherwise missing or ambiguous evidence → needs_evidence.
5. Owner calls `approve_release` only if eligible. Ineligible reviews cannot be approved. A corrected release must use a new unique case ID; previous data remains unchanged.
6. Read `get_policy`, `get_review` and `info` without a wallet.

## Verify on StudioNet
- Chain ID: 61999
- [Contract explorer](https://explorer-studio.genlayer.com/address/0xB1369C82422e8409ff690236e3F63999f5fED867)
- [Deployment transaction](https://explorer-studio.genlayer.com/tx/0xf4c5feb5c8cfcfe3eb4019a9d529c7002fd482c216653e11ac39b23fcf01b8cd)
- See [STUDIONET.json](STUDIONET.json) for transaction statuses, readbacks, and exact deployed source SHA-256. A hash alone is not proof of a successful transaction.

The test inputs use fictional release evidence and a synthetic commit ID. The contract reviews statements submitted by a designated party; it does not fetch or authenticate Git commits, inspect actual dependencies, execute software, or automatically deploy releases. Its approvals are evidence-review decisions, not security or compatibility guarantees. Validators can disagree; no successful consensus means the state does not advance. Public inputs must not contain secrets.

Source: [contracts/runtimefit.py](contracts/runtimefit.py). [GenLayer equivalence principle](https://docs.genlayer.com/developers/intelligent-contracts/equivalence-principle).

## Reproduce
Install Node.js 22+ and run `npm install`, then `npm run smoke`. This deploys a **new** contract on StudioNet and uses newly generated disposable funded test accounts. The script writes its result to `SMOKE_RESULT.json`, does not save or print private keys, and checks the chain ID and per-transaction test fee before writing. No mainnet funds are used. If StudioNet cannot finalize a transaction, the run stops without claiming success.

## Host-side regression checks
Run `python tests/test_logic.py -v` (Python 3.10+). Ten tests simulate independent leader/validator results and verify authorization, immutability, disagreement, uncertainty and approval gates. These are test doubles, not GenVM execution. The separate StudioNet evidence records real network results.
