import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { DEFAULT_BRIDGE_PORT, DEFAULT_RELAY_PORT, type Project } from "@agentdock/shared";

export type BridgeConfig = {
  bridgeName: string;
  host: string;
  port: number;
  backendBaseUrl: string;
  developmentAuthToken: string;
  configPath: string;
  commandExecutionEnabled: boolean;
  projects: Project[];
  desktopDeviceId?: string;
};

type PersistedConfig = Pick<
  BridgeConfig,
  "bridgeName" | "projects" | "commandExecutionEnabled" | "desktopDeviceId"
>;

export function loadBridgeConfig(): BridgeConfig {
  const configPath = resolve(
    process.env.AGENTDOCK_BRIDGE_CONFIG ?? `${homedir()}/.agentdock/bridge.json`
  );
  const persisted = readPersistedConfig(configPath);
  const port = Number(process.env.AGENTDOCK_BRIDGE_PORT ?? DEFAULT_BRIDGE_PORT);
  const config: BridgeConfig = {
    bridgeName: persisted.bridgeName ?? process.env.AGENTDOCK_BRIDGE_NAME ?? "Developer Desktop",
    host: process.env.AGENTDOCK_BRIDGE_HOST ?? "127.0.0.1",
    port,
    backendBaseUrl: process.env.AGENTDOCK_BACKEND_URL ?? `http://127.0.0.1:${DEFAULT_RELAY_PORT}`,
    developmentAuthToken: process.env.AGENTDOCK_DEV_TOKEN ?? "dev-agentdock-token",
    configPath,
    commandExecutionEnabled: persisted.commandExecutionEnabled ?? true,
    projects: persisted.projects ?? []
  };
  if (persisted.desktopDeviceId !== undefined) config.desktopDeviceId = persisted.desktopDeviceId;
  return config;
}

export function saveBridgeConfig(config: BridgeConfig): void {
  const persisted: PersistedConfig = {
    bridgeName: config.bridgeName,
    projects: config.projects,
    commandExecutionEnabled: config.commandExecutionEnabled
  };
  if (config.desktopDeviceId !== undefined) persisted.desktopDeviceId = config.desktopDeviceId;
  mkdirSync(dirname(config.configPath), { recursive: true, mode: 0o700 });
  writeFileSync(config.configPath, `${JSON.stringify(persisted, null, 2)}\n`, { mode: 0o600 });
}

function readPersistedConfig(configPath: string): Partial<PersistedConfig> {
  if (!existsSync(configPath)) return {};
  try {
    return JSON.parse(readFileSync(configPath, "utf8")) as Partial<PersistedConfig>;
  } catch {
    return {};
  }
}
