# Power outline: packsmith (optional, not built)

An outline only. It counts as a deliverable only if a real power directory with `plugin.json` and `skills/new-pack/SKILL.md` installs in a fresh workspace. Until then, do not claim it. Steering is not part of a power, so the pack steps ship as a skill.

```
power-packsmith/
  plugin.json           // name, description, activation keywords: pack, ossuarium, skeleton
  skills/
    new-pack/SKILL.md   // generated from .kiro/steering/new-pack.md
```

`skills/new-pack/SKILL.md` duplicates `steering/new-pack.md`. Generate one from the other so they cannot drift; the steering file is the source.

No `mcp.json` is included: the sourcing server is not built on this branch.
