# 02: Show the change to production is exactly six runtimes

**What to build:** Proof, before the merge, that deploying ticket 01 changes six function runtimes in production and nothing else, and that the Archive's code runs on Node.js 24. The manager can approve the merge from this evidence. Nothing is built: the result is recorded in Comments and carried into the pull request. (Spec: "What the deploy changes in production", "Testing Decisions" seam 2 and check 3, "Infrastructure and cost"; stories 8, 20, 21, 25, 27, 29.)

**Blocked by:** 01

**Status:** ready-for-agent

**Read first:** the spec's "Further Notes", for the deployed inventory and how the whole backend is synthesized locally.

No AWS calls are needed and none that write are allowed: no sandbox, no pipeline, no deploy.

- [x] The whole backend is synthesized locally with production's app and branch identity, once from `main` and once from ticket 01's work, with bundling off
- [x] Both give the same templates and the same resource ids
- [x] The only differences are the six runtimes in the spec, from `nodejs22.x` to `nodejs24.x`, and the root stack's pointer to the Archive template
- [x] No function is left on Node.js 22, and the three functions already on Node.js 24 are unchanged
- [x] Synthesized again with bundling on, all five of the Archive's functions bundle, and their code assets are compared before and after. A difference is reported with its cause, not hidden; none is expected
- [x] The existing suite, unchanged, passes on Node.js 24 in both store modes. A test failing only on Node.js 24 is fixed at its cause and reported
- [x] Comments hold the command used to synthesize, so the manager can repeat it, and the nine functions with their runtimes before and after
- [x] Comments hold the text for the pull request: no infrastructure added, removed or replaced; the expected cost change and what about it is not measured; the two functions the deploy moves without running; and that the spec's post-merge and deferred checklists are the manager's
- [x] If the difference is anything other than the six runtimes, the work stops there: it is written up in Comments and is not widened or worked around
- [x] No account id appears in Comments or the pull request

## Comments

- 2026-12-01, implementer: **Stopped on a finding: the diff is the six runtimes and the pointer, plus code-asset keys.** The code did not change: the extra lines are asset hashes only. Nothing was widened or worked around, and no code was changed. The manager decides. Details follow.

  **Finding.** Compared from one checkout path and one output dir (the controlled comparison, see "Method"):
  - Bundling on (what `pipeline-deploy` does): there are 2 more differences, `Code.S3Key` of `ArchiveProcessorF7074B7D` and `ArchiveTaggerA3187EC5`. Each pair of bundles is identical file for file (`index.mjs`, `.map`, sharp's `node_modules`) except one line: the `"name"` in npm's hidden lockfile `node_modules/.package-lock.json`, which is the temporary bundling dir name `bundling-temp-<cacheKey>-building`. The CDK's cache key hashes the `NodejsFunction` bundling options, and those include the runtime (its `build-nodejsNN.x` bundling image). Ticket 01 changed the Archive definitions' `runtime` to 24, so the key changes and the zip changes. Only these two functions install `nodeModules` (sharp), so only they carry that file. In production this would make CloudFormation also update the code of Processor and Tagger, in place, with the same code.
  - Bundling off: there are 5 more differences, `Code.S3Key` of all five Archive functions. With bundling skipped, the CDK uses a stand-in hash over the bundling options, which include the runtime. These keys are never deployed.
  - Cause confirmed by experiment (scratch copy only, not committed): with the rule applied but the Archive definitions left on `Runtime.NODEJS_22_X`, both modes give exactly the six runtimes plus the pointer and nothing else (7 differences). That matches the spec's prototype. The extra keys come from the spec's decision that "The Archive's own function definitions name the same version", not from the rule.
  - Context, not verified: the Processor/Tagger key also changes with the absolute output dir. The same `main` commit synthesized to two output dirs gives two keys. If Amplify's build path differs between builds, these two already get re-uploaded on every deploy, and this finding is routine. A read-only check: compare Processor's and Api's `LastModified`/`CodeSha256` against the deploy history.
  - Options for the manager (none taken): (a) accept it. Processor and Tagger get a code update with the same code, in place, with no replacement and no new resources; the PR text below then says "six runtimes, plus a byte-identical code re-upload for Processor and Tagger". (b) Drop the definitions' `runtime` change and rely on the rule alone. That gives exactly six plus the pointer (proven above), but it reverses a spec decision and ticket 01's "source tells the truth" checkbox.

  **Repeatable synth command.** Run from the repo root after `npm install`, on Node 22. It uses no credentials, and `unshare -rn` runs it with no network at all, so no AWS call is possible. It worked offline with bundling on too, because sharp came from the npm cache. Synthesize before and after from the **same checkout path and the same `OUT`** (switch commits with `git checkout --detach main` / `git checkout --detach lambda-node24-implementation`, copying `$OUT` aside between runs). Otherwise bundles with sourcemaps (Api, Janitor, Processor, Tagger) and the bundling-off stand-in hashes differ by path alone. About 7 s with bundling off and about 20 s with it on. For bundling on, drop `,"aws:cdk:bundling-stacks":[]`.

  ```sh
  OUT=/tmp/archive-synth; rm -rf "$OUT"
  env -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN -u AWS_REGION -u AWS_DEFAULT_REGION \
    AWS_PROFILE=no-such-profile AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_EC2_METADATA_DISABLED=true \
    AWS_APP_ID=d1s1o84kp7i9ne AWS_BRANCH=main CDK_OUTDIR="$OUT" \
    CDK_CONTEXT_JSON='{"amplify-backend-namespace":"d1s1o84kp7i9ne","amplify-backend-name":"main","amplify-backend-type":"branch","aws:cdk:bundling-stacks":[]}' \
    unshare -rn npx tsx amplify/backend.ts
  # compare: for n in $(cd before && ls *.template.json); do diff <(jq -S . before/$n) <(jq -S . after/$n); done
  ```

  The run produces 3 templates: root `amplify-d1s1o84kp7i9ne-main-branch-4933e5bc1f`, nested `…Archive40A4AA6D` and nested `…auth949F23ED`. `AWS_APP_ID`/`AWS_BRANCH=main` make the Hosting cost-tag helper appear, as in production. None of the output contains a 12-digit number: the account appears only as `AWS::AccountId`.

  **Method.** `main` = 0d43c6b and integration = 93152c7. Both were synthesized in a detached scratch worktree (same path, same output dir), with bundling off and on. Integration was also synthesized from this worktree's own path. That run shows the same runtime diff, but the asset keys also vary with the path, so it is not used for the asset verdict. A re-synth of `main` at the same path gave 0 differences, so the hashes are deterministic.

  **Diff result (controlled).**
  - Templates: the same 3 on both sides. Resource ids: the same on both sides, with nothing added or removed (root 14, Archive 61, auth 8). The auth template is identical.
  - Root stack: `AmplifyBranchLinkerCustomResourceLambda582AC093.Runtime` 22→24, and the pointer to the Archive template (`ArchiveCB0E4F37.TemplateURL`).
  - Archive stack: `Runtime` 22→24 on `ArchiveApiE2B73998`, `ArchiveProcessorF7074B7D`, `ArchiveTaggerA3187EC5`, `ArchiveJanitor4BEE921D` and `ArchiveCdnKeyFn12286A0F`. Also the extra `Code.S3Key` lines described in the finding: Processor and Tagger with bundling on, all five with bundling off.
  - No other property differs on any resource. The three functions already on 24 have no difference at all.

  **The nine functions** (template id: before → after):

  | Function | Id | Runtime | Code asset, bundling on |
  |---|---|---|---|
  | Api | `ArchiveApiE2B73998` | nodejs22.x → nodejs24.x | same |
  | Processor | `ArchiveProcessorF7074B7D` | nodejs22.x → nodejs24.x | key differs (npm metadata line only) |
  | Tagger | `ArchiveTaggerA3187EC5` | nodejs22.x → nodejs24.x | key differs (npm metadata line only) |
  | Janitor | `ArchiveJanitor4BEE921D` | nodejs22.x → nodejs24.x | same |
  | Signing-key helper | `ArchiveCdnKeyFn12286A0F` | nodejs22.x → nodejs24.x | same |
  | Branch linker handler | `AmplifyBranchLinkerCustomResourceLambda582AC093` | nodejs22.x → nodejs24.x | same |
  | Branch linker provider | `AmplifyBranchLinkerCustomResourceProviderframeworkonEvent3B23F900` | nodejs24.x (unchanged) | same |
  | Signing-key provider | `ArchiveCdnKeyProviderframeworkonEventF56CB728` | nodejs24.x (unchanged) | same |
  | Hosting cost-tag helper | `AWS679f53fac002430cb0da5b7982bd22872D164C4C` | nodejs24.x (unchanged) | same |

  **Assets.** All five Archive functions bundle, with local esbuild and sharp's Linux x64 build installed into the Processor and Tagger bundles. Api, Janitor and the signing-key helper are byte-identical before and after. Processor and Tagger are covered in the finding.

  **Tests**, on the integration branch with no existing test changed (`git diff main -- tests` only adds `tests/node-runtime.test.ts` from 01). `npm test` covers dynalite, then `ARCHIVE_REPO=memory`:
  - Node v24.23.0: 12 files and 85/85 tests in each mode (78 existing plus 01's 7).
  - Node v22.23.5: 12 files and 85/85 tests in each mode.
  - No test fails only on 24, so there was nothing to fix.

  **PR text (draft; the Processor/Tagger line depends on the manager's choice above):**

  > **Infrastructure:** nothing added, removed or replaced. Six existing Lambda functions change `Runtime` from `nodejs22.x` to `nodejs24.x`, in place: the Api, Processor, Tagger, Janitor and signing-key helper in the Archive stack, and Amplify's branch linker in the root stack. The root stack's pointer to the Archive template changes with it. Resource ids, names, permissions, triggers, memory, timeouts and environment are unchanged. Processor and Tagger also get a code re-upload whose code is byte-identical: only npm's hidden-lockfile metadata line differs, because the CDK's bundling cache key includes the runtime. Proven by synthesizing the whole backend locally with production's identity, before and after (ticket 02).
  >
  > **Cost:** expected change about $0/month. Lambda bills by requests and memory-time per architecture, and the runtime version is not a price dimension. Not measured: cold start and run time on Node.js 24. At the family's volume any difference is expected to be cents or less either way, but that is an estimate. Each deploy or rollback is one Amplify build of a few build minutes.
  >
  > **Not run by the deploy:** the signing-key helper (`ArchiveCdnKeyFn`) and Amplify's branch linker run only when CloudFormation creates, updates or deletes their custom resource, and a runtime change does neither. The deploy moves them to Node.js 24 without running them. The evidence for them is their async handler shape and, for the branch linker, the TinCan app, whose branch linker already runs on Node.js 24. Neither is run by hand.
  >
  > **After merge:** the spec's post-merge checklist (read-only AWS checks of the deployed functions) and the deferred checklist (a family member's manual check, last) belong to the manager. They are not part of this PR.
  >
  > Tests: the unchanged suite passes on Node.js 24.23 and 22.23, 85/85 in both store modes.
- 2026-12-01, implementer: The manager chose option (b); ticket 01 is reworked so the Archive definitions keep `Runtime.NODEJS_22_X` as their bundling input. The evidence above is to be rerun against the new integration tip.
- 2026-12-01, verifier: **Rerun on 8086d06 after option (b): exactly the six runtimes plus the pointer, in both bundling modes; every code asset identical.** The remaining checkbox is ticked. The finding above is resolved by the manager's decision: the Archive definitions keep `Runtime.NODEJS_22_X` as their bundling input and the backend's rule sets the deployed runtime.

  **Method.** `main` = 0d43c6b, integration = 8086d06. One detached scratch worktree, `npm install` (lockfile untouched), Node 22.23.5. Synthesized `main`, then `git checkout --detach 8086d06` in the same worktree and synthesized again, with the same path and the same `OUT` for all four runs, bundling off and on. The scratch worktree was removed afterwards. The command is the one in the first Comment, unchanged apart from the value of `OUT`: same env, same `CDK_CONTEXT_JSON`, same `unshare -rn npx tsx amplify/backend.ts`, with no credentials and no network. Every template was compared property by property after parsing, not as text.

  **Result, bundling off:** the same 3 templates and the same resource ids (root 14, Archive 61, auth 8), with nothing added or removed. There are 7 differences:
  - root: `AmplifyBranchLinkerCustomResourceLambda582AC093.Runtime` 22→24, and `ArchiveCB0E4F37.TemplateURL`, the pointer to the Archive template
  - Archive: `Runtime` 22→24 on `ArchiveApiE2B73998`, `ArchiveProcessorF7074B7D`, `ArchiveTaggerA3187EC5`, `ArchiveJanitor4BEE921D` and `ArchiveCdnKeyFn12286A0F`
  - auth: identical
  - No `Code.S3Key` differs, including the bundling-off stand-in hashes.

  **Result, bundling on:** the same 7 differences and nothing else. All five Archive functions bundle. All 8 zip assets in the output have the same asset key on both sides, and every asset directory is byte-identical (`diff -r`): the five Archive functions, both branch-linker functions and the Hosting cost-tag helper. The only other changes in the output are the template asset hashes (in `assets.json`, `manifest.json` and `tree.json`), the runtime in `tree.json`, and stack-trace line numbers in `metadata.json`. The output contains no 12-digit number.

  **The nine functions** (template id; runtime before → after; code asset key, bundling on):

  | Function | Id | Runtime | Code asset |
  |---|---|---|---|
  | Api | `ArchiveApiE2B73998` | nodejs22.x → nodejs24.x | same |
  | Processor | `ArchiveProcessorF7074B7D` | nodejs22.x → nodejs24.x | same |
  | Tagger | `ArchiveTaggerA3187EC5` | nodejs22.x → nodejs24.x | same |
  | Janitor | `ArchiveJanitor4BEE921D` | nodejs22.x → nodejs24.x | same |
  | Signing-key helper | `ArchiveCdnKeyFn12286A0F` | nodejs22.x → nodejs24.x | same |
  | Branch linker handler | `AmplifyBranchLinkerCustomResourceLambda582AC093` | nodejs22.x → nodejs24.x | same |
  | Branch linker provider | `AmplifyBranchLinkerCustomResourceProviderframeworkonEvent3B23F900` | nodejs24.x (unchanged) | same |
  | Signing-key provider | `ArchiveCdnKeyProviderframeworkonEventF56CB728` | nodejs24.x (unchanged) | same |
  | Hosting cost-tag helper | `AWS679f53fac002430cb0da5b7982bd22872D164C4C` | nodejs24.x (unchanged) | same |

  No function is left on Node.js 22. The three already on 24 have no difference at all.

  **Tests on 8086d06**, with no existing test changed (`git diff main -- tests` only adds `tests/node-runtime.test.ts`):
  - `npm run typecheck` on Node 22.23.5: passes.
  - `npm test` on Node 22.23.5: 12 files and 86/86 in each store mode (dynalite, then `ARCHIVE_REPO=memory`).
  - `npm test` on Node 24.23.0: 12 files and 86/86 in each store mode.
  - 86 = 78 existing + 01's 8. No test fails only on 24. The `ThrottlingException` lines in the output are thrown on purpose by the suite's fake in `tests/support/fakes.ts`; they are not failures.

  **PR text (ready to paste):**

  > **Infrastructure:** nothing added, removed or replaced. Six existing Lambda functions change `Runtime` from `nodejs22.x` to `nodejs24.x`, in place: the Api, Processor, Tagger, Janitor and signing-key helper in the Archive stack, and Amplify's branch linker in the root stack. The root stack's pointer to the Archive template changes with it. Nothing else changes: resource ids, names, code, permissions, triggers, memory, timeouts and environment all stay the same. Every function's code asset is byte-identical before and after, so no code is re-uploaded. The deployed runtime is set by one backend rule at synthesis (`amplify/node-runtime.ts`), which raises any Node.js function older than 24. The Archive's own function definitions keep `NODEJS_22_X` on purpose, because the CDK uses it as a bundling input and changing it would change two code assets (manager's decision). Proven by synthesizing the whole backend locally with production's identity, before and after, with bundling off and on (ticket 02).
  >
  > **Cost:** expected change about $0/month. Lambda bills by requests and memory-time per architecture, and the runtime version is not a price dimension. Not measured: cold start and run time on Node.js 24. At the family's volume any difference is expected to be cents or less either way, but that is an estimate. Each deploy or rollback is one Amplify build of a few build minutes.
  >
  > **Not run by the deploy:** the signing-key helper (`ArchiveCdnKeyFn`) and Amplify's branch linker run only when CloudFormation creates, updates or deletes their custom resource, and a runtime change does neither. The deploy moves them to Node.js 24 without running them. The evidence for them is their async handler shape and, for the branch linker, the TinCan app, whose branch linker already runs on Node.js 24. Neither is run by hand.
  >
  > **After merge:** the spec's post-merge checklist (read-only AWS checks of the deployed functions) and the deferred checklist (a family member's manual check, last) belong to the manager. They are not part of this PR.
  >
  > **Tests:** the unchanged suite plus the new runtime tests pass on Node.js 24.23 and 22.23, 86/86 in both store modes, and the typecheck passes.
