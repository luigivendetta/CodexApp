# ADR-001: Stack Selection

## Status

Accepted for MVP.

## Decision

Use a TypeScript-first monorepo:

- Mobile: React Native with Expo Dev Client.
- Desktop bridge: Node.js/TypeScript daemon, packaged later with Tauri.
- Backend: Fastify/TypeScript with PostgreSQL and Redis planned for production metadata and presence.
- Shared contracts: TypeScript package with Zod schemas.
- Realtime: WebSocket relay carrying encrypted envelopes.
- Push: APNs and FCM fanout from backend.

## Rationale

TypeScript keeps the mobile, backend, desktop bridge, and shared event schemas aligned. Expo accelerates iOS/Android delivery while still allowing native modules for Keychain, Keystore, camera QR pairing, and notifications. Node.js is the most direct fit for spawning Codex CLI processes, speaking JSON-RPC over stdio, and integrating with the VS Code/Codex ecosystem. Fastify keeps the backend small and explicit for an MVP while remaining compatible with production hardening.

## Consequences

The first release favors developer velocity and shared contracts over maximum native polish. If desktop packaging, sandboxing, or native update guarantees become the bottleneck, the bridge shell moves to Tauri while preserving the TypeScript core.
