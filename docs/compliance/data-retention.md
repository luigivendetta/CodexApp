# Data Retention

## Default Retention

- Account and device metadata: retained until account deletion.
- Pairing challenges: expire after 5 minutes.
- Presence records: expire automatically after missed heartbeats.
- Audit logs: retained for 90 days by default.
- Task metadata: retained until deleted by the user.

## Not Stored By Default

- Source code.
- Full file contents.
- Full diffs.
- Secret values.

## Deletion

Account deletion removes user records, device registrations, pairing records, task metadata, audit records, and push tokens according to legal retention requirements.
