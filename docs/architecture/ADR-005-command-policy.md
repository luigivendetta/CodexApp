# ADR-005: Command Policy

## Status

Accepted for MVP.

## Decision

Commands are categorized before execution:

- Safe: allowed by default and audited.
- Confirmation required: blocked until the mobile user confirms and desktop policy allows it.
- Blocked: denied by default.

Project owners can tighten or disable command execution per workspace from the desktop bridge.

## Rationale

Remote command execution is the highest-risk feature. The bridge must make command intent visible, enforce defaults locally, and keep an audit trail independent of mobile UI state.

## Consequences

Unknown commands are treated as requiring confirmation or blocked depending on project policy. The MVP exposes a conservative policy and avoids general terminal access.
