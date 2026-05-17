# AgentDock Mobile

AgentDock Mobile is a TypeScript-first monorepo for a secure mobile companion that controls Codex workflows running on a paired laptop or desktop. The mobile app never executes project code, never streams VS Code, and does not upload source code by default.

## Workspaces

- `apps/mobile` - Expo React Native app for iOS and Android.
- `apps/desktop-bridge` - local desktop bridge daemon for pairing, projects, Codex providers, Git, commands, and diagnostics.
- `apps/backend` - relay backend for auth, device registration, pairing, presence, encrypted message relay, and push fanout.
- `packages/shared` - Zod schemas, event names, command policy, diff parsing, and redaction helpers.
- `packages/ui` - shared React Native UI primitives.

## Local Development

```bash
npm install
npm run typecheck
npm run test
npm run dev:backend
npm run dev:desktop
npm run dev:mobile
```

`pnpm-workspace.yaml` is included for teams that prefer pnpm, but this environment currently has npm available by default.

## Security Defaults

- Source code and full diffs stay on the desktop unless encrypted cloud sync is explicitly enabled.
- Desktop workspace access is allowlisted per project.
- Commands are policy-gated and audited.
- Pairing uses short-lived challenges and per-device public keys.
- Sensitive values are redacted before logs, diagnostics, push payloads, or optional sync.

## Codex Integration

The bridge abstracts Codex behind providers:

1. `CodexAppServerProvider` for the official App Server protocol.
2. `CodexExecJsonProvider` for `codex exec --json` fallback.
3. `MockCodexProvider` for development and CI.

No implementation reads private Codex storage or scrapes VS Code UI.
