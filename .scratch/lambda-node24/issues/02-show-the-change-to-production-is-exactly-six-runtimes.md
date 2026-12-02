# 02: Show the change to production is exactly six runtimes

**What to build:** Proof, before the merge, that deploying ticket 01 changes six function runtimes in production and nothing else, and that the Archive's code runs on Node.js 24. The manager can approve the merge from this evidence. Nothing is built: the result is recorded in Comments and carried into the pull request. (Spec: "What the deploy changes in production", "Testing Decisions" seam 2 and check 3, "Infrastructure and cost"; stories 8, 20, 21, 25, 27, 29.)

**Blocked by:** 01

**Status:** ready-for-agent

**Read first:** the spec's "Further Notes", for the deployed inventory and how the whole backend is synthesized locally.

No AWS calls are needed and none that write are allowed: no sandbox, no pipeline, no deploy.

- [ ] The whole backend is synthesized locally with production's app and branch identity, once from `main` and once from ticket 01's work, with bundling off
- [ ] Both give the same templates and the same resource ids
- [ ] The only differences are the six runtimes in the spec, from `nodejs22.x` to `nodejs24.x`, and the root stack's pointer to the Archive template
- [ ] No function is left on Node.js 22, and the three functions already on Node.js 24 are unchanged
- [ ] Synthesized again with bundling on, all five of the Archive's functions bundle, and their code assets are compared before and after. A difference is reported with its cause, not hidden; none is expected
- [ ] The existing suite, unchanged, passes on Node.js 24 in both store modes. A test failing only on Node.js 24 is fixed at its cause and reported
- [ ] Comments hold the command used to synthesize, so the manager can repeat it, and the nine functions with their runtimes before and after
- [ ] Comments hold the text for the pull request: no infrastructure added, removed or replaced; the expected cost change and what about it is not measured; the two functions the deploy moves without running; and that the spec's post-merge and deferred checklists are the manager's
- [ ] If the difference is anything other than the six runtimes, the work stops there: it is written up in Comments and is not widened or worked around
- [ ] No account id appears in Comments or the pull request

## Comments
