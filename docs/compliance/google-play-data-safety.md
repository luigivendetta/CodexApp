# Google Play Data Safety Draft

## Data Collected

- Account email for authentication.
- Device identifiers for pairing and revocation.
- Project names and paths only when the desktop bridge sends metadata.
- Task metadata such as status, timestamps, and non-sensitive summaries.
- Push notification tokens.
- Crash logs and diagnostics after redaction.

## Data Not Collected By Default

- Source code.
- Full file contents.
- Full diffs.
- Secrets, API keys, tokens, private keys, and SSH keys.

## Data Sharing

Encrypted relay messages are routed between the user's paired devices. Sensitive payloads are encrypted in transit and should not be readable by the backend. Push providers receive notification tokens and minimal notification payloads.

## Permissions

Camera is used only to scan the desktop pairing QR code. Notifications are used to alert when a task completes, fails, requires approval, or changes files.

## User Control

Users can revoke devices, disable command execution from the desktop bridge, request data export, and delete account data.
