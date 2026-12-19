# Main Task — Data Model (v1.1)

```mermaid
erDiagram
  SessionState {
    string id PK
    int____0 heartbeats
    int____0 resets_count
    ISO_8601_ last_reset_at
  }
  TelemetryEvent {
    string event_id PK
    string session_id FK
    _ping___reset_ event_type
    int prev_value
  }
  SessionState ||--o{ TelemetryEvent : "1 : N"
```

## Invariants & Rules
- [LOCKED] **Invariant**: Identifiers remain immutable once persisted and are never reused after removal.
- **Retention**: Bound transient client history buffers cleanly to avoid unbounded memory growth.
