# ADR-002: Security Model

## Status

Accepted for MVP.

## Decision

Use a least-privilege remote-control model:

- Mobile devices pair with a desktop through short-lived QR challenges.
- Each mobile device owns a public/private key pair.
- The backend relays encrypted envelopes and stores metadata only by default.
- Desktop bridge enforces workspace allowlists and command policy.
- Project code execution and mutation happen only on the desktop.
- Device revocation is enforced by backend routing and desktop trust state.

## Rationale

The backend must not become a source-code store or a trusted actor that can impersonate a paired device. The desktop remains the security boundary for private repositories because it owns project files, Codex credentials, command execution, and workspace policy.

## Consequences

Some UX features, such as full offline diffs and searchable task history, require explicit encrypted cloud sync. The default product stays private and relay-oriented.
