# WebSocket Events

The relay endpoint is `WS /relay`.

Every envelope includes:

- `schemaVersion`
- `messageId`
- `timestamp`
- `senderDeviceId`
- `targetDeviceId`
- `direction`
- `type`
- `payload`

Sensitive payloads should be encrypted before entering the backend. The backend validates envelope shape, checks routing authorization, updates presence, and forwards messages to the target device.

Mobile-to-desktop events include `project.list`, `task.create`, `task.message`, `task.cancel`, `diff.request`, `command.request`, `approval.accept`, `approval.reject`, and `device.revoke`.

Desktop-to-mobile events include `desktop.online`, `desktop.offline`, `project.list.result`, `task.started`, `task.output.delta`, `task.requires_approval`, `task.changed_files`, `task.completed`, `task.failed`, `diff.result`, `command.output.delta`, `command.completed`, and `security.warning`.
