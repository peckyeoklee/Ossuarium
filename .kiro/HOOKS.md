# Hooks

The hooks live in `.kiro/hooks/skeleton.json` (Kiro v1 hook schema: `version`, `hooks[].trigger`, `matcher`, `action`). Trigger names follow https://kiro.dev/docs/ide/whats-new-v1/hooks/.

| Name | Trigger | Matcher | Action | Why |
| --- | --- | --- | --- | --- |
| list-packs | SessionStart | — | prints the packs | Kiro knows which packs exist |
| core-laws | PostFileSave | `core/*.ts` | `npx vitest run core` | engine edits cannot silently break the solver, tree or reconstruction laws |
| pack-conformance | PostFileSave | `packs/<id>/…` | `npm run conformance -- <id>` via `scripts/conformance-for-file.mjs` | every pack edit is checked against the contract (demo: red → green) |
| spec-sync | PostFileSave | `.kiro/specs/*/requirements.md` | agent prompt | design and tasks stay in step with requirements |
| check-after-task | PostTaskExec | — | `npm run check` (typecheck + tests) | spec tasks keep the repo green |
| typecheck-on-stop | Stop | — | `npm run typecheck` | the repo is green between sessions |
| price-has-evidence | PostToolUse | `sourcing` | agent prompt | enforces `steering/evidence.md` once the sourcing server exists |

Manual command: `.kiro/steering/reconstruct-eval.md` runs as `/reconstruct-eval`.

Caveats:
- File triggers fire when the agent saves a file. Test whether a human save triggers them before filming.
- `PostFileSave` and `PostTaskExec` work in the IDE and CLI V3, not Kiro Web.
- The sourcing MCP server is not built, so `.kiro/settings/mcp.json` registers no server yet.
