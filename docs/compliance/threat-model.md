# Threat Model

## Assets

- Private source code and diffs.
- Desktop Codex credentials.
- Paired device keys and relay tokens.
- Command execution capability.
- Project allowlist and task audit logs.

## Trust Boundaries

- Mobile app: trusted after pairing, but revocable per device.
- Desktop bridge: local authority for repositories, command execution, and Codex.
- Backend relay: trusted for routing, auth, rate limits, and metadata, but not trusted with plaintext source content.
- Push providers: trusted only with minimal notification payloads.

## Primary Risks

- Stolen mobile device attempts remote commands.
- Backend compromise attempts to read prompts or diffs.
- Malicious prompt tries to exfiltrate secrets through logs or diffs.
- User accidentally runs destructive commands remotely.
- Unstable Codex internals break session access.

## Mitigations

- Per-device key pairs, short-lived tokens, and revocation.
- End-to-end encrypted relay envelopes for sensitive payloads.
- Secret redaction before logs, diagnostics, push payloads, or optional sync.
- Desktop-side workspace allowlist and command policy.
- Use documented Codex App Server and CLI surfaces only.
- Audit every remote task, approval, command, and revocation.
