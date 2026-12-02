# 01: Every backend function is on Node.js 24 at synthesis

**What to build:** When the backend is synthesized, none of its Lambda functions is on Node.js 22 any more. The Archive's five functions and Amplify's branch linker come out on Node.js 24, by one rule over the whole backend. The Archive's own function definitions keep Node.js 22 as their bundling input, so their code assets do not change (manager's decision, 2026-12-01, ticket 02's option (b)). Nothing else about any function changes. (Spec: "Implementation Decisions", and "Testing Decisions" seams 1 and 2; stories 1 to 7, 26, 28, 30, 31.)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Read first:** the spec. For the rule, the owner's TinCan app (the Podcasts repo, main branch) has the same rule and its tests in production: copy the approach, not the file layout. The cost-tag module and its tests are this repo's prior art for a module applied to the backend's root stack and tested at the synthesized template.

- [x] The backend's Node.js version, 24, is named in one place
- [x] A rule taking the backend's root stack raises every Lambda function on an older Node.js to that version at synthesis, and the backend definition applies it once
- [x] Tests on made-up stacks, reading the synthesized template, show: a function on Node.js 22 comes out on 24; one on 24 is unchanged; one on a newer Node.js is unchanged; one on another language is unchanged; one in a nested stack is covered; one made after the rule was applied is covered; one made as a raw resource is covered
- [x] A test shows a stack with and without the rule has the same resource ids and differs only in runtimes
- [x] The Archive's five function definitions keep `Runtime.NODEJS_22_X` as on `main`, as the bundling input, with a comment saying the deployed runtime comes from the rule; no Node.js 24 runtime is named in them (replaces "take their runtime from that one version", by the manager's decision of 2026-12-01)
- [x] A test synthesizes the real Archive resources with bundling off and, with the rule applied as the backend applies it, shows every Lambda function in them on Node.js 24 and the same six function ids as the spec's inventory; without the rule, the five definitions still show Node.js 22
- [x] Unchanged: the bundles' compile target and bundling inputs, each function's memory, timeout, architecture, permissions, environment and triggers, every handler, every dependency, and the Node.js version of the build and the tooling
- [x] The existing suite passes with no test changed, in both store modes, and the typecheck passes
- [x] Nothing is deployed

## Comments

- 2026-12-01, implementer: Done (merged to `lambda-node24-implementation` as 93152c7). Version and rule in `amplify/node-runtime.ts` (`BACKEND_NODE_VERSION = 24`, `BACKEND_NODE_RUNTIME`, `raiseNodeRuntime`, a mutating Aspect covering `CfnFunction` and raw `AWS::Lambda::Function`); applied once in `amplify/backend.ts` after cost tags; both Archive definitions use `BACKEND_NODE_RUNTIME`. Tests in `tests/node-runtime.test.ts`: 6 on made-up stacks, plus the real Archive synthesized with bundling off and without the rule (so the definitions themselves are checked), asserting the six production ids all on `nodejs24.x`. Bundle `target: 'node22'` untouched. Full suite 85/85 (78 existing + 7 new) in both store modes; typecheck passes. Sanity synth of the whole backend (fake app id, bundling off, no AWS) showed all 8 functions on `nodejs24.x`, branch linker included; ticket 02 owns the real Check 3. Note: `npm ci` fails on this lock (known, see `amplify.yml`); installed with `npm install` as the build does, lock unchanged. Nothing deployed.
- 2026-12-01, implementer: Reworked after the manager chose ticket 02's option (b): unchanged code assets take precedence over the definitions naming the deployed version. Both Archive `NodejsFunction` definitions are back to `lambda.Runtime.NODEJS_22_X` exactly as on `main`, with a comment that this is the bundling input and the deployed runtime comes from the backend's rule; `BACKEND_NODE_RUNTIME` is removed, and `BACKEND_NODE_VERSION` stays the one place naming the deployed version. `archive-resources.ts` differs from `main` by those two comments only. The real-Archive test now synthesizes the Archive with bundling off twice: with the rule applied, as the backend does, all six ids on `nodejs24.x`; without it, the five definitions on `nodejs22.x` and the CDK's provider on `nodejs24.x`. The made-up-stack tests are unchanged. Spec and this ticket's body and checklist updated to match. Typecheck passes; full suite 86/86 (78 existing + 8) in both store modes on Node 22.23.5 and on 24.23.0. Ticket 02's synthesis proof was not rerun here. Nothing deployed.
