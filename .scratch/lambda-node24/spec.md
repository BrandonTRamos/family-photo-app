# Spec: Archive backend functions on Node.js 24

Status: ready-for-agent

## Problem Statement

The Archive's backend runs nine Lambda functions in production. Six of them run on Node.js 22. AWS forecasts the end of Lambda support for Node.js 22 on May 30, 2027, blocks creating such functions from July 29, 2027 and blocks updating them from August 31, 2027. AWS Health keeps reminding the owner until none are left.

The owner wants those six functions on Node.js 24 (supported until April 30, 2028 by AWS's forecast) and wants nothing else to change: the family keeps uploading, browsing the Timeline, searching by Tag and using Albums exactly as today.

One of the six is not defined in this repo. It is Amplify's own branch linker, which Amplify fixes at Node.js 22 in the version this repo locks, which is also the newest published. Changing only the Archive's own function definitions would leave it behind.

## Solution

The backend gets one rule: every Lambda function in it that runs a Node.js older than 24 is raised to Node.js 24 when the backend is synthesized. The rule covers the Archive's five functions, Amplify's branch linker, and anything added later by us, Amplify or the CDK. The rule is the source of truth for the deployed runtime. The Archive's own function definitions keep naming Node.js 22, because the CDK uses that as a bundling input, and changing it would change the code assets (manager's decision, 2026-12-01).

It ships through the existing pipeline: a pull request, merged to `main` by the manager, deployed by Amplify. CloudFormation changes six `Runtime` properties in place. No function is replaced, renamed or re-permissioned, and nothing is added or removed.

After the merge, the manager checks the deployed functions against AWS, and a family member confirms the app still works, last.

## User Stories

### The owner

1. As the Archive's owner, I want every Lambda function of the Archive on a Node.js runtime AWS still supports, so that AWS never blocks me from deploying a fix.
2. As the owner, I want all six Node.js 22 functions moved, including the one Amplify makes, so that AWS's reminders stop for this app.
3. As the owner, I want the change to be a runtime upgrade and nothing else, so that there is one thing to suspect if something breaks.
4. As the owner, I want the functions that were already on Node.js 24 left exactly as they are, so that the change is no wider than it needs to be.
5. As the owner, I want no function replaced or renamed, so that logs, alarms, permissions and queue wiring carry on unbroken.
6. As the owner, I want a function added next year to be on Node.js 24 without anyone remembering to set it, so that the backend does not drift back.
7. As the owner, I want the rule to do nothing once Amplify's own default catches up, so that there is nothing to remember to remove.
8. As the owner, I want to know what infrastructure is added and what it costs, so that the bill holds no surprises.
9. As the owner, I want the deployed result checked against AWS itself and written down, so that "done" means done in production and not only in the code.
10. As the owner, I want to be asked to test by hand only once, at the end, so that my time is used once.
11. As the owner, I want to know which functions the deploy did not actually run on Node.js 24, so that I know what is proven and what is not.
12. As the owner, I want to know what is still on Node.js 22 in my account and belongs to other apps, so that I know why reminders may continue.

### Family members

13. As a family member, I want the Timeline, Albums, Undated and search to open as they do today, so that I notice nothing.
14. As a family member, I want a photo I upload to become a ready Item with its thumbnail and display picture, so that uploading still works.
15. As a family member, I want my photo to still get its AI tags, so that search keeps finding it.
16. As a family member, I want a video I upload to become a ready Item with its poster, so that videos still work.
17. As a family member, I want Items in Recently deleted to still be removed after 30 days and not before, so that restoring keeps working as promised.
18. As a family member, I want an upload that was in flight during the deploy to finish or to fail visibly, so that nothing vanishes.
19. As a family member, I want links to photos and videos I already have open to keep working after the deploy, so that the app does not go blank.

### The manager, who merges and deploys

20. As the manager, I want a pull request whose effect on production is exactly six runtime changes, shown by synthesis, so that I can approve it from evidence.
21. As the manager, I want the pull request to state that no infrastructure is added and what the cost effect is, so that the repo's rule for infrastructure pull requests is met.
22. As the manager, I want a failed deploy to leave production on Node.js 22 by itself, so that a bad deploy needs no rescue.
23. As the manager, I want a rollback that is the ordinary pipeline and touches no stored data, so that undoing it is as routine as doing it.
24. As the manager, I want the checks that need no person to finish before the owner is asked for anything, so that the owner tests something already known to deploy cleanly.
25. As the manager, I want a list of deployed functions with their runtimes before and after, so that I can compare with the inventory I hold.

### The agent doing the work

26. As the implementing agent, I want tests that assert what a deploy would make and not how the rule is written, so that I can change the rule's insides freely.
27. As the implementing agent, I want to synthesize the whole backend on my machine without touching AWS, so that I can prove the six changes before anything is deployed.
28. As the implementing agent, I want the existing test suite to tell me whether the Archive's code runs on Node.js 24, so that I need no new behavioural tests.
29. As the implementing agent, I want to be told not to deploy a personal sandbox, so that I do not leave retained buckets and a table behind.
30. As a later maintainer, I want the backend's Node.js version named in one place, so that the next upgrade is one edit.
31. As a later maintainer, I want a test that fails if a Node.js 22 function appears in the Archive's synthesized resources, so that a regression is caught before a deploy.

## Implementation Decisions

**Scope: the Lambda runtime only.** The owner decided this. The six functions move from Node.js 22 to Node.js 24. Everything in "Out of Scope" stays as it is.

**All six are in scope, the branch linker included.** The manager decided this, from two facts: AWS counts the branch linker among the six, and the same approach already runs in production in the owner's TinCan app, whose branch linker reports Node.js 24.

**One rule over the whole backend.**

- A new backend module holds the backend's Node.js version (24) and one function that takes the backend's root stack. The backend definition calls it once, as it does for cost tags.
- At synthesis, every Lambda function under that stack whose runtime is a Node.js older than the backend's version is raised to it. This reaches nested stacks, functions made after the call (Amplify makes its branch linker after the backend is defined), and functions made as raw resources.
- A function already on that version or a newer one is left alone. So is one on another language. Nothing is ever lowered.
- The rule only changes the runtime property. It adds no resources and renames nothing.
- When Amplify's default catches up, the rule finds nothing to do. It needs no removing.
- Prior art: the TinCan app's backend runtime rule and its tests, on that repo's main branch. Copy the approach, not the file layout.

**The Archive's own function definitions keep their Node.js 22 build input.** The manager decided this on 2026-12-01 (ticket 02's option (b)), reversing this spec's first assumption that the definitions name the same version. The CDK uses a `NodejsFunction`'s runtime as a bundling input: changing it to 24 changed the Processor's and Tagger's code assets, so the deploy would re-upload their code. Keeping it keeps every code asset unchanged and the deploy to six runtimes. So the definitions show what the code is built with, not what runs, and say so in a comment. What runs is set by the rule at synthesis, from the backend's one version, for all five Archive functions and the branch linker.

**The bundles are not retargeted.** The functions' code keeps being compiled as it is today, for Node.js 22, and runs on Node.js 24. Code built for an older Node.js runs on a newer one. This keeps the deployed code as it is, so the runtime is the only thing that changes in production. Raising the compile target is a later change. Expected and to be checked in synthesis: the functions' code assets are unchanged.

**The tooling stays on Node.js 22.** The Amplify build, local development and the type definitions keep their Node.js version. The image library the Processor and Tagger use is a prebuilt binary that does not depend on the Node.js major version, so building on 22 and running on 24 is sound. It allows Node.js 20.9 and later.

**No handler changes are expected.**

- Lambda's Node.js 24 runtime supports async handlers only. Callback-style handlers stop at Node.js 22 (AWS's handler documentation, read 2026-12-01).
- All five of the Archive's handlers return a promise and take no callback (checked 2026-12-01). So does Amplify's branch linker handler, in the locked version.
- The Archive's handlers are ES modules today and stay so.

**The AWS SDK comes from the runtime, so it changes too.** The Archive's five functions do not bundle the AWS SDK. They use the one inside the Lambda runtime. On Node.js 24 that is whatever version the Node.js 24 runtime carries, which AWS does not publish and which can differ from the Node.js 22 one. This is the main unknown. It is covered by the post-merge and deferred checklists, not by local tests. Bundling the SDK would remove the unknown but is out of scope. The branch linker bundles its own SDK and is unaffected.

**What the deploy changes in production.** Proven with a throwaway prototype of the rule on 2026-12-01, by synthesizing the whole backend before and after:

- the same three templates, with the same resource ids
- six `Runtime` properties go from `nodejs22.x` to `nodejs24.x`: the branch linker in the root stack, and the Api, Processor, Tagger, Janitor and signing-key helper in the Archive stack
- the root stack's pointer to the Archive template changes, because that template's content changed
- nothing else

**Deploying** is the existing pipeline. The pull request is merged to `main` by the manager, and Amplify deploys the backend and then the web app. CloudFormation updates each function's runtime in place. Storage, the table, queues, the CDN, sign-in and the HTTP API are untouched. Invocations already running finish; queued messages are picked up by the updated functions.

**If the deploy fails**, CloudFormation rolls the functions back to Node.js 22, the Amplify job fails and the web app is not republished.

**Rolling back after a successful deploy** is reverting the change through the same pipeline: the manager merges the revert, and CloudFormation puts the six functions back on Node.js 22 in place. AWS allows that until the block-update date. No stored data is involved in either direction.

- Work that failed in between is not lost. Failed processing and tagging messages go to their dead-letter queues, kept 14 days, and can be redriven. A failed upload's original stays in staging for 30 days (ADR-0001).
- Because the bundles are unchanged, a single function's runtime could also be set back by hand in an emergency. That makes the deployed stack differ from its template, so it needs the manager's approval and the revert must follow.

**No sandbox deploy.** Deleting a sandbox leaves its two buckets and its table behind, because the Archive retains them on purpose, and it stands up a CDN. Local synthesis of the whole backend replaces it as the proof before merging.

**Infrastructure and cost.**

- Nothing is added, removed or replaced. Six existing functions get a different runtime.
- Expected cost change: about $0 a month. Lambda bills by requests and by memory-time per architecture; the runtime version is not a price dimension.
- Not measured: whether cold starts and run times differ on Node.js 24. At the family's volume any difference is expected to be cents or less either way, but that is an estimate.
- Each deploy or rollback is one Amplify build, a few build minutes.
- The pull request must say this, by the repo's rule for infrastructure changes.

## Testing Decisions

A good test here asserts what a deploy would make, read from the synthesized template, or what the Archive does through its HTTP API. It does not assert how the rule is written.

The manager approved the existing test seams plus checks on synthesized and deployed metadata. No new seam is introduced.

**Seam 1: the synthesized template** (existing; prior art is the cost-tag tests, which build a made-up stack, apply the module and read the template).

- The rule, on made-up stacks:
  - a function on Node.js 22 comes out on Node.js 24
  - a function on Node.js 24 is unchanged
  - a function on a newer Node.js is unchanged
  - a function on another language is unchanged
  - a function in a nested stack is covered
  - a function made after the rule was applied is covered
  - a function made as a raw resource is covered
  - with and without the rule, a stack has the same resource ids and differs only in runtimes
- The real Archive resources, synthesized inside a test with bundling switched off:
  - with the rule applied, as the backend applies it, every Lambda function in them is on Node.js 24
  - the functions are the same six as today, by id, so none was replaced or renamed
  - without the rule, the Archive's five definitions still name Node.js 22, their build input: the rule is what moves them
  - Checked feasible on 2026-12-01: this synthesizes in about two seconds and yields the deployed ids.

**Seam 2: the HTTP API, with the workers running behind it** (existing; the suite in `tests/`).

- No test is added or changed. The whole suite must pass as it does today.
- It is also run once on Node.js 24, on the implementing machine, because the tooling stays on 22. That runs the Api, Processor, Tagger and Janitor handler code and the image library on Node.js 24. On 2026-12-01 the unchanged suite passed on Node.js 24.23: 78 tests, in both store modes.
- A test that fails only on Node.js 24 is a finding. Fix the cause and say so in the pull request.

**Check 3: the whole backend, synthesized** (metadata, not a test).

- Before the pull request is ready, the real backend is synthesized locally with production's app and branch identity, before and after the change. It makes no AWS calls and takes about 15 seconds with bundling off.
- Pass: the same templates and resource ids; exactly the six runtime changes listed above; no function left on Node.js 22; the three functions already on Node.js 24 unchanged.
- Run once more with bundling on, to confirm the functions still bundle and to compare their code assets before and after.
- The result goes in the pull request.

**After the merge: deployed metadata, then a family member.** These are not tickets. The manager owns them, and the user-only part is deferred to the end by the owner's decision. They are the two checklists in "Further Notes". The tickets end when the integration branch is ready to merge.

**Not exercised by any of this**, and said so in the result:

- The signing-key helper and Amplify's branch linker run only when CloudFormation creates, changes or deletes their custom resource. Changing a function's runtime does not do that. So the deploy puts them on Node.js 24 without running them. The evidence for them is their handler shape and, for the branch linker, the TinCan precedent.
- Neither is run by hand. The branch linker changes the Hosting branch, and the helper reads the signing key.

Not tested: synthesizing the whole Amplify backend inside a test. It needs Amplify's deploy context, and Check 3 covers it.

## Out of Scope

- The Node.js version of the Amplify build, of local development, and of the type definitions.
- The compile target of the function bundles.
- Bundling the AWS SDK into the functions.
- Upgrading any dependency, Amplify included.
- The functions' memory, timeouts, architecture, permissions, environment or triggers.
- Any change to what the web app does or shows.
- The known gaps in the README (HEIC photos, the missing video sweeper).
- The owner's other Amplify apps, each scoped in its own repo.
- Node.js 26.
- Merging and deploying, which the manager does.

## Further Notes

**The deployed inventory**, read from AWS on 2026-12-01. App `d1s1o84kp7i9ne`, branch `main` only, us-east-1, last deploy job 28. No sandbox and no preview backends exist.

| Function | Stack | Runtime today | Defined by | Id in the template |
|---|---|---|---|---|
| Api | Archive | nodejs22.x | this repo | `ArchiveApiE2B73998` |
| Processor | Archive | nodejs22.x | this repo | `ArchiveProcessorF7074B7D` |
| Tagger | Archive | nodejs22.x | this repo | `ArchiveTaggerA3187EC5` |
| Janitor | Archive | nodejs22.x | this repo | `ArchiveJanitor4BEE921D` |
| Signing-key helper | Archive | nodejs22.x | this repo | `ArchiveCdnKeyFn12286A0F` |
| Branch linker handler | root | nodejs22.x | Amplify | `AmplifyBranchLinkerCustomResourceLambda582AC093` |
| Branch linker provider | root | nodejs24.x | the CDK | `AmplifyBranchLinkerCustomResourceProviderframeworkonEvent3B23F900` |
| Signing-key provider | Archive | nodejs24.x | the CDK | `ArchiveCdnKeyProviderframeworkonEventF56CB728` |
| Hosting cost-tag helper | root | nodejs24.x | the CDK | `AWS679f53fac002430cb0da5b7982bd22872D164C4C` |

A deployed function's name is `amplify-d1s1o84kp7i9ne-`, a shortened form of its stack and id, and a random suffix. The name stays the same as long as the id does.

Local synthesis of the unchanged backend gives the same nine functions with the same runtimes and the same ids as the deployed stacks.

**Reconciled against the expected count of six.** The count matches. Five of the six are defined in this repo, in two places. The sixth is Amplify's. This repo's source alone would have given five.

**Order of work.** Tickets cover only what can be finished on an integration branch before the merge.

1. **01**: every backend function is on Node.js 24 at synthesis. The rule and its tests; the Archive's definitions keep their build input.
2. **02**: show the change to production is exactly six runtimes. The synthesis proof and the suite on Node.js 24.

Then the manager merges, the pipeline deploys, and the manager works the two checklists below.

### Post-merge checklist (manager)

Read-only AWS calls. Not tickets.

- [ ] The Amplify deploy job for the merge commit succeeded, and the root, Archive and auth stacks finished updating
- [ ] The app has nine functions, all on `nodejs24.x`; none on `nodejs22.x`
- [ ] Each of the nine keeps the id in the inventory above and the name it had before the deploy, is active, and its last update succeeded
- [ ] The processing and tagging dead-letter queues are empty, as they were on 2026-12-01
- [ ] For each function: whether it has run since the deploy and whether it errored, from its CloudWatch invocations and errors. The Janitor runs daily at 07:23 UTC, so it reports within a day
- [ ] A function not yet run is recorded as not yet exercised. That does not hold up closing the work
- [ ] The signing-key helper and the branch linker are recorded as on Node.js 24 but not run by the deploy
- [ ] Anything of this app's still on Node.js 22, or erroring on Node.js 24, becomes a new ticket. Roll back by "Rolling back after a successful deploy" if family members are affected
- [ ] The listing of the nine functions with their runtimes is recorded, with no account id

### Deferred checklist (user-only, last)

Needs a signed-in family member. Deferred by the owner until everything above has passed. Not tickets.

- [ ] Sign in; the Timeline opens with its pictures (Api, and signed links)
- [ ] Upload one photo; it becomes a ready Item (Processor) and gets AI tags (Tagger)
- [ ] Upload one short video; it becomes a ready Item with a poster (Processor, twice)
- [ ] Delete an Item, see it in Recently deleted, restore it (Api)

**Checking the deployed runtimes**, read-only:

```sh
aws lambda list-functions --region us-east-1 --output table \
  --query 'Functions[?contains(FunctionName,`d1s1o84kp7i9ne`)].{Name:FunctionName,Runtime:Runtime,Modified:LastModified}'
```

An ARN holds the account id. Keep it out of ticket files and pull requests.

**Synthesizing the whole backend locally** works by running the backend definition with Amplify's three deploy-context values (namespace: the app id; name: the branch; type: branch) and an output directory, with the Hosting app id and branch set as the build sets them. No credentials are used. Worked out on 2026-12-01; ticket 02 records the command.

**Dates are AWS's forecasts** and AWS says they may move: https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html

**This comes round again.** Node.js 24's Lambda support is forecast to end on April 30, 2028. By then it is one edit to the backend's version.

### Decided without discussion

Made on the owner's behalf while writing this. Each is cheap to change before the work starts.

- ~~The Archive's own function definitions name Node.js 24 as well as being covered by the rule.~~ Reversed by the manager on 2026-12-01 (ticket 02's option (b)): the definitions keep Node.js 22 as their bundling input so the code assets stay unchanged, and the rule alone sets the deployed runtime.
- The bundles keep their Node.js 22 compile target.
- The tooling stays on Node.js 22, read from "Lambda runtime upgrade only".
- No sandbox deploy; local synthesis is the proof before merging.
- The signing-key helper and the branch linker are not run by hand to prove them.
