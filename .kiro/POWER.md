# Power outline: packsmith (optional)

A Kiro power in the Agent Plugins format. Steering is not part of a power, so pack rules ship as a skill.

```
power-packsmith/
  plugin.json     // name, description, activation keywords: pack, dissect, skeleton
  skills/
    new-pack/SKILL.md   // the /new-pack steps (same as steering/new-pack.md)
  mcp.json        // points at the sourcing server
```

Install from GitHub into a fresh workspace and show "create a third pack" in under a minute in the video.
