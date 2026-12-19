# Main Task — Architecture (v1.1)

```mermaid
flowchart LR
  ar-1["Client View Store<br/>index.html"]
  ar-2["Local Runtime<br/>server.mjs"]
  ar-3["Diff Guard Sandbox<br/>src/__studio_preview__/"]
  ar-1 -->|"assets"| ar-2
  ar-2 -->|"watch"| ar-3
```

## Boundaries & Decisions
- **Ownership**: Keep UI state inside index.html view module; avoid introducing new runtime dependencies.
- [LOCKED] **Boundary**: Do not add mutating routes to server.mjs unless multi-tab persistence is approved.
- **Guard**: Apply idempotent interaction lock so rapid repeated clicks emit only one telemetry event.
