# Hooks

The hooks live in `.kiro/hooks/skeleton.json` (Kiro v1 hook schema: `version`, `hooks[].trigger`, `matcher`, `action`). Trigger ids were re-fetched on 2 Dec 2026 from [the Kiro v1 hooks page](https://kiro.dev/docs/ide/whats-new-v1/hooks/) (page dated 21 August 2026). Its trigger table lists `SessionStart`, `Stop`, `UserPromptSubmit`, `PreTaskExec`, `PostTaskExec`, `PreToolUse`, `PostToolUse`, `PostFileCreate`, `PostFileSave` and `PostFileDelete`, and the legacy mapping shows `postTaskExecution` becoming `PostTaskExec` and `fileEdited` becoming `PostFileSave`. So all five ids used here appear as written. That page does not say which surfaces run each trigger. Which surfaces run each trigger comes from [the hook types page](https://kiro.dev/docs/hooks/types/).

Every hook has an npm script of the same purpose. The scripts `laws`, `evidence` and `spec-sync` are not in `package.json` yet; they are task T-4.1 in `.kiro/specs/skeleton/tasks.md`. Until that task is done, the hooks that call them (`core-laws`) will fail. Nothing here has been run.

| Name | Trigger | Matcher | Action | npm script | Why |
| --- | --- | --- | --- | --- | --- |
| core-laws | PostFileSave | `core/**/*.ts` | `npm run laws` (`vitest run core`) | `laws` | an engine edit cannot silently break the decision rule, tree or model laws |
| pack-conformance | PostFileSave | `packs/<id>/...` | `npm run conformance` (all packs) | `conformance -- <id>` for one pack | every pack edit is checked against the contract (demo: red, then green) |
| spec-sync | PostFileSave | `core/**/*.ts`, `packs/**/*.ts` | agent prompt: update the matching task's Status, tick only with a green test | `spec-sync` | tasks stay in step with code, and nothing is ticked without a green test |
| check-after-task | PostTaskExec | none | `npm run check` (typecheck + tests) | `check` | spec tasks keep the repo green |
| typecheck-on-stop | Stop | none | `npm run typecheck` | `typecheck` | the repo is green between sessions |
| price-has-evidence | PostToolUse | `sourcing` | agent prompt | `evidence` | kept because rules (g) and (h) are enforced in code and conformance (`definePack` and a law reject a priced option without source and date); the hook catches a bad tool result earlier |

Surfaces:
- File-save and task hooks (`PostFileSave`, `PostTaskExec`) fire in the IDE and CLI V3, not in Kiro Web.
- Kiro Web runs Prompt Submit, Agent Stop, Session Start, Pre Tool Use and Post Tool Use only. There, `core-laws`, `pack-conformance`, `spec-sync` and `check-after-task` do not fire; run the npm scripts by hand.
- `price-has-evidence` needs the sourcing server, which is not registered on this branch (`.kiro/settings/mcp.json` has no server), so it never fires yet.
- The file triggers are documented as firing on saves by the agent. Test whether a human save triggers them before filming.

Manual command: `.kiro/steering/reconstruct-eval.md` runs as `/reconstruct-eval` (baseline unverified).
