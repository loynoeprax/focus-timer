# Main Task — Brief (v1.1)

> [LOCKED] Align product logic, copy, architecture boundaries, and data invariants for "Main Task" before moving to the Design canvas.

## Flow
```mermaid
flowchart LR
  bf-1["User Trigger<br/>click action"]
  bf-2["Validate Policy<br/>client-only"]
  bf-3["Apply Mutation<br/>state update"]
  bf-4["Log & Feedback<br/>inline copy"]
  bf-1 -->|"trigger"| bf-2
  bf-2 -->|"valid"| bf-3
  bf-3 -->|"done"| bf-4
```

## Logic
- Execute primary user action immediately with clear inline feedback and no blocking modal dialog.
- [LOCKED] Preserve existing application state, routes, and unrelated components outside the task scope.
- Surface deterministic empty, loading, and validation states without silent failures.

### Product Narrative & Edge Cases

This task focuses on **Main Task** with clear scope boundaries before any code generation begins. Long-form context is rendered in a calm editorial column (`max-width: 68ch`) with automatic progressive disclosure so primary diagrams stay scannable above the fold.

When requirements span multiple workflows, break rationale into concise paragraphs separated by blank lines. Inline formatting supports **bold emphasis** and `code tokens`, while every section remains clickable for inline redline review (`Mark`, `Strike`, `Lock`, or `Ask`).

Confirmed rules with a blue breathing indicator act as invariants during Design handoff and automated verification.

> **Progressive Disclosure**: Keep high-frequency rules as bullet invariants, long rationale inside collapsible **prose** blocks, and multi-attribute matrices inside scrollable **table** blocks.
