import { existsSync } from "node:fs";
import { basename, resolve } from "node:path";
import fastify from "fastify";
import websocket from "@fastify/websocket";
import {
  TaskRunResponseSchema,
  TaskCreatePayloadSchema,
  type Project
} from "@agentdock/shared";
import { CommandRunner } from "./commands/commandRunner.js";
import type { BridgeConfig } from "./config/bridgeConfig.js";
import { saveBridgeConfig } from "./config/bridgeConfig.js";
import { ProviderRegistry } from "./codex/providerRegistry.js";
import { exportDiagnostics } from "./diagnostics/exportDiagnostics.js";
import { WorkspaceWatcher } from "./filesystem/fileWatcher.js";
import { GitService } from "./git/gitService.js";
import { PairingService } from "./pairing/pairingService.js";
import { CodexRealtimeService } from "./realtime/codexRealtimeService.js";
import { TaskSessionStore } from "./sessions/taskSessionStore.js";
import { createId } from "./types/ids.js";

export function createBridgeServer(config: BridgeConfig) {
  const app = fastify({ logger: true });
  const git = new GitService();
  const commands = new CommandRunner();
  const providers = new ProviderRegistry();
  const pairing = new PairingService(config);
  const sessions = TaskSessionStore.fromConfigPath(config.configPath);
  const watcher = new WorkspaceWatcher();
  const realtime = new CodexRealtimeService({
    getProjects: () => config.projects,
    logger: app.log,
    codexBinary: process.env.CODEX_BINARY
  });

  app.register(websocket);

  app.addHook("onClose", async () => {
    watcher.closeAll();
    realtime.close();
  });

  app.get("/health", async () => ({
    ok: true,
    service: "agentdock-desktop-bridge",
    bridgeName: config.bridgeName,
    desktopDeviceId: config.desktopDeviceId,
    timestamp: new Date().toISOString()
  }));

  app.get("/", async () => ({
    name: "AgentDock Desktop Bridge",
    health: `http://${config.host}:${config.port}/health`,
    projects: `http://${config.host}:${config.port}/projects`,
    pairing: `http://${config.host}:${config.port}/pairing/start`
  }));

  app.get("/projects", async () => ({ projects: config.projects }));

  app.after(() => {
    app.get("/realtime", { websocket: true }, (socket) => {
      realtime.attach(socket);
    });
  });

  app.get<{ Querystring: { projectId?: string } }>("/sessions", async (request) => ({
    sessions: sessions.list(request.query.projectId)
  }));

  app.get<{ Params: { id: string } }>("/sessions/:id", async (request, reply) => {
    const session = sessions.get(request.params.id);
    if (!session) return reply.code(404).send({ code: "not_found", message: "Session not found." });
    return { session };
  });

  app.post<{ Body: { path: string; name?: string } }>("/projects", async (request, reply) => {
    const projectPath = resolve(request.body.path);
    if (!existsSync(projectPath)) {
      return reply.code(400).send({ code: "project_missing", message: "Project path does not exist." });
    }
    const project: Project = {
      id: createId("project"),
      name: request.body.name ?? basename(projectPath),
      path: projectPath,
      remoteEnabled: true,
      commandExecutionEnabled: config.commandExecutionEnabled,
      lastOpenedAt: new Date().toISOString()
    };
    const gitHead = await git.head(projectPath);
    const gitBranch = await git.branch(projectPath);
    if (gitHead) project.gitHead = gitHead;
    if (gitBranch) project.gitBranch = gitBranch;
    config.projects.push(project);
    saveBridgeConfig(config);
    watcher.watch(project.id, project.path, (changedPath) => {
      app.log.info({ projectId: project.id, changedPath }, "workspace file changed");
    });
    return { project };
  });

  app.post("/pairing/start", async () => pairing.start());

  app.post("/pairing/confirm", async (request) => pairing.confirmFromMobilePayload(request.body));

  app.get<{ Params: { id: string } }>("/projects/:id/status", async (request, reply) => {
    const project = getProject(config, request.params.id);
    if (!project) return reply.code(404).send({ code: "not_found", message: "Project not found." });
    return { status: await git.status(project.path) };
  });

  app.get<{ Params: { id: string }; Querystring: { filePath?: string } }>(
    "/projects/:id/diff",
    async (request, reply) => {
      const project = getProject(config, request.params.id);
      if (!project) return reply.code(404).send({ code: "not_found", message: "Project not found." });
      return git.diff(project.id, project.path, request.query.filePath);
    }
  );

  app.post<{
    Body: { projectId: string; command: string; args?: string[]; confirmed?: boolean };
  }>("/commands/run", async (request, reply) => {
    const project = getProject(config, request.body.projectId);
    if (!project) return reply.code(404).send({ code: "not_found", message: "Project not found." });
    const runInput = {
      projectId: project.id,
      projectPath: project.path,
      command: request.body.command,
      args: request.body.args ?? [],
      commandExecutionEnabled: project.commandExecutionEnabled
    };
    if (request.body.confirmed !== undefined) {
      return commands.run({ ...runInput, confirmed: request.body.confirmed });
    }
    return commands.run(runInput);
  });

  app.post<{ Body: unknown }>("/tasks", async (request, reply) => {
    const payload = TaskCreatePayloadSchema.parse(request.body);
    const project = getProject(config, payload.projectId);
    if (!project) return reply.code(404).send({ code: "not_found", message: "Project not found." });
    if (!project.remoteEnabled) {
      return reply.code(403).send({ code: "project_remote_disabled", message: "Remote access is disabled." });
    }

    const provider = await providers.select(payload.preferredProvider);
    const sessionId = createId("session");
    sessions.create({
      sessionId,
      project,
      instruction: payload.instruction,
      mode: payload.mode,
      provider: provider.name
    });
    const events = [];
    for await (const event of provider.runTask({
      sessionId,
      projectId: project.id,
      projectPath: project.path,
      instruction: payload.instruction,
      mode: payload.mode
    })) {
      events.push(event);
    }
    const session = sessions.complete(sessionId, events);
    return TaskRunResponseSchema.parse({ session });
  });

  app.get("/diagnostics", async () => exportDiagnostics(config));

  return app;
}

function getProject(config: BridgeConfig, projectId: string): Project | undefined {
  return config.projects.find((project) => project.id === projectId);
}
