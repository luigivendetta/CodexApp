# ADR-003: Codex Integration

## Status

Accepted for MVP.

## Decision

Implement Codex through a provider abstraction:

1. `CodexAppServerProvider` speaks the official App Server protocol when available.
2. `CodexExecJsonProvider` runs `codex exec --json` as a fallback.
3. `MockCodexProvider` supports local development, tests, and demos.

The bridge never reads private Codex session storage and never scrapes VS Code UI.

## Rationale

The Codex CLI currently exposes App Server, remote-control, MCP server, and JSONL exec surfaces. App Server is the intended UI-friendly protocol, while `codex exec --json` provides a practical fallback for one-shot tasks.

## Consequences

Interactive approval support depends on provider capability. The mobile app should show rich approvals when the App Server provider exposes them and degrade to post-task diff review for exec fallback.
