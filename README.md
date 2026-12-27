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

## Verified StudioNet results (27 December 2026)

All eight transactions finalized. The expected invalid approval produced a finalized execution error and left the rejected state unchanged. Both semantic review transactions had three agree votes and two idle, and neither used leader-only execution.

| Case | Final readback | Evidence |
|---|---|---|
| Positive review | `eligible` | [Finalized transaction](https://explorer-studio.genlayer.com/tx/0x41c028b1730c17cd4643690ceadcc6ea9ae6543abe5eee32e29280cdd9b43ae7) |
| Owner approval | `approved` | [Finalized transaction](https://explorer-studio.genlayer.com/tx/0x537d67b389516f9fb968f478ea40abbbfc7e90e12492430feb9322ab5274aee4) |
| Negative review | `blocked` | [Finalized transaction](https://explorer-studio.genlayer.com/tx/0xe00edd6fdf88751a298f97b7305fd8cdd2cd5fbee45c84e8292a9af926ae89cf) |
| Invalid approval | `blocked` | [Finalized transaction](https://explorer-studio.genlayer.com/tx/0xff8ea302b82b5018d7211c088d2917cca8f5dc33fc4f4397e6a50e7827b1ae7f) |

Published contract source SHA-256: `f47526e52a9392ed039765a342cb734c4afeac35b2c5b9878b9e993341d25e12`. The deployment transaction source and local code matched byte-for-byte.
