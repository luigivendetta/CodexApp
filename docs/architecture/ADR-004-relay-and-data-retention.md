# ADR-004: Relay And Data Retention

## Status

Accepted for MVP.

## Decision

The backend stores account, device, pairing, presence, audit, and minimal task metadata. It does not store source code, full file contents, or full diffs by default.

Sensitive task content and diffs are carried as encrypted envelopes between paired devices. Optional encrypted cloud sync may be added behind an explicit user setting.

## Rationale

Private codebases are the primary use case. A relay architecture keeps the phone useful outside the LAN without making the backend a code hosting surface.

## Consequences

Mobile offline mode is limited to locally cached summaries and diffs that were already received and encrypted on the device.
