# Hooks plan

Create each hook in the Kiro IDE with "Ask Kiro to create a hook" and paste the description below, so Kiro writes `.kiro/hooks/<name>.json` with the exact trigger names. Do not hand-type trigger names: the docs' hooks page and hook types page spell them differently.

| Name | Trigger | Matcher | Action | Why |
| --- | --- | --- | --- | --- |
| pack-conformance | File Save | `packs/.*` | command: `npm run conformance -- <pack-id from path>` | Any pack edit is checked against the contract (demo: red → green) |
| solver-props | Post Task Execution | — | command: `npx vitest run core/solver` | Spec tasks can't silently break the solver |
| price-has-evidence | Post Tool Use | `@sourcing` | agent: "Reject any price without source, URL, currency and date" | Enforces `steering/evidence.md` |
| typecheck-on-stop | Agent Stop | — | command: `npm run typecheck && npm run lint` | Keeps the repo green between sessions |
| list-packs | Session Start | — | command: `ls packs` | Kiro knows which packs exist |

Caveats (from kiro-depth research):
- File Save and Post Task Execution work in the IDE and CLI V3 only, not Kiro Web.
- The docs describe File Save as firing when the agent saves or modifies files. Test whether a human save triggers it before filming.
