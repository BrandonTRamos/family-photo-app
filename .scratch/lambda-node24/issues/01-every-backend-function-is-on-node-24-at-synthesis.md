# 01: Every backend function is on Node.js 24 at synthesis

**What to build:** When the backend is synthesized, none of its Lambda functions is on Node.js 22 any more. The Archive's five functions and Amplify's branch linker come out on Node.js 24, by one rule over the whole backend, and the Archive's own function definitions say Node.js 24 too. Nothing else about any function changes. (Spec: "Implementation Decisions", and "Testing Decisions" seams 1 and 2; stories 1 to 7, 26, 28, 30, 31.)

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Read first:** the spec. For the rule, the owner's TinCan app (the Podcasts repo, main branch) has the same rule and its tests in production: copy the approach, not the file layout. The cost-tag module and its tests are this repo's prior art for a module applied to the backend's root stack and tested at the synthesized template.

- [x] The backend's Node.js version, 24, is named in one place
- [x] A rule taking the backend's root stack raises every Lambda function on an older Node.js to that version at synthesis, and the backend definition applies it once
- [x] Tests on made-up stacks, reading the synthesized template, show: a function on Node.js 22 comes out on 24; one on 24 is unchanged; one on a newer Node.js is unchanged; one on another language is unchanged; one in a nested stack is covered; one made after the rule was applied is covered; one made as a raw resource is covered
- [x] A test shows a stack with and without the rule has the same resource ids and differs only in runtimes
- [x] The Archive's five function definitions take their runtime from that one version, and no Node.js 22 runtime is named in the backend
- [x] A test synthesizes the real Archive resources with bundling off and shows every Lambda function in them on Node.js 24, and the same six function ids as the spec's inventory
- [x] Unchanged: the bundles' compile target, each function's memory, timeout, architecture, permissions, environment and triggers, every handler, every dependency, and the Node.js version of the build and the tooling
- [x] The existing suite passes with no test changed, in both store modes, and the typecheck passes
- [x] Nothing is deployed

## Comments

- 2026-12-01, implementer: Done (merged to `lambda-node24-implementation` as 93152c7). Version and rule in `amplify/node-runtime.ts` (`BACKEND_NODE_VERSION = 24`, `BACKEND_NODE_RUNTIME`, `raiseNodeRuntime`, a mutating Aspect covering `CfnFunction` and raw `AWS::Lambda::Function`); applied once in `amplify/backend.ts` after cost tags; both Archive definitions use `BACKEND_NODE_RUNTIME`. Tests in `tests/node-runtime.test.ts`: 6 on made-up stacks, plus the real Archive synthesized with bundling off and without the rule (so the definitions themselves are checked), asserting the six production ids all on `nodejs24.x`. Bundle `target: 'node22'` untouched. Full suite 85/85 (78 existing + 7 new) in both store modes; typecheck passes. Sanity synth of the whole backend (fake app id, bundling off, no AWS) showed all 8 functions on `nodejs24.x`, branch linker included; ticket 02 owns the real Check 3. Note: `npm ci` fails on this lock (known, see `amplify.yml`); installed with `npm install` as the build does, lock unchanged. Nothing deployed.
