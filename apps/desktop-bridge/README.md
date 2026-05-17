# AgentDock Desktop Bridge

The desktop bridge is the local authority for repository access, command execution, Git state, and Codex provider selection. It exposes a localhost-only dashboard/API for setup and connects to the backend relay for paired mobile control.

Development server:

```bash
npm --workspace @agentdock/desktop-bridge run dev
```

Default dashboard/API: `http://127.0.0.1:4318`.
