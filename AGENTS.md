# AGENTS.md

This file (`AGENTS.md`) is the source of truth; `CLAUDE.md` only imports it, so edit this file, not that one.

## Graphify

Work from this worktree's root. Before exploring unfamiliar code, run `graphify query "feature or symbol" --budget 600`. Apply this to delegated investigations too. For shared changes, check `graphify callers NAME` or `graphify affected "NAME"`. Verify against source and use direct search if results are incomplete or unavailable.

Run `graphify update .` if the graph is missing or stale and before handing off uncommitted code. Keep graphs local. Once per clone, run `uv tool install graphifyy==0.9.132` and `bash scripts/setup-graphify.sh` to index this checkout and refresh on checkout, commit, merge and rewrite across linked worktrees.

## Communication

All messages to the user should be concise. Sacrifice grammar for concision.

## Git

- `main` is what Amplify deploys; every push to it goes live.
- Work on a branch, then fast-forward `main` to it and push. Do this only after the user approves that specific push in chat.
- Never force-push `main`.
- Whenever opening a PR that includes infrastructure changes, tell the user what infrastructure is being added and its cost implications, including any uncertainty in cost estimates.

## Cost tracking

- `amplify/cost-tags.ts` applies `project=COST_TAG` (default `family-photos`) to taggable backend resources, including nested Archive resources. Main deployments tag the current Hosting app through a restricted deployment-only custom resource; previews/sandboxes leave Hosting alone. Keep COST_TAG app-wide across branches. Setup, costs and historical limits: [docs/cost-tags.md](docs/cost-tags.md).

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, recorded as `Status:` lines in issue files. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one root `CONTEXT.md` plus `docs/adr/`, created lazily. See `docs/agents/domain.md`.

## Deployment monitoring

When you merge a change that should deploy, confirm that every expected deployment starts for the merged commit. Follow each target through all stages, including downstream jobs, rollout, and applicable live checks. If a stage fails, stalls, or never starts, inspect the logs, fix the cause within your authority, and retry safely. Follow any corrective release through the same checks. Report success only after verifying the deployed revision and all required checks for every target. If blocked, report what passed, what remains unverified, and the specific action needed to continue.
