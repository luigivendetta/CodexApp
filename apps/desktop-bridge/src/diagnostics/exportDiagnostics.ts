import { redactSecrets } from "@agentdock/shared";
import type { BridgeConfig } from "../config/bridgeConfig.js";

export function exportDiagnostics(config: BridgeConfig): Record<string, unknown> {
  return {
    bridgeName: config.bridgeName,
    backendBaseUrl: config.backendBaseUrl,
    commandExecutionEnabled: config.commandExecutionEnabled,
    projectCount: config.projects.length,
    projects: config.projects.map((project) => ({
      id: project.id,
      name: redactSecrets(project.name),
      remoteEnabled: project.remoteEnabled,
      commandExecutionEnabled: project.commandExecutionEnabled
    })),
    node: process.version,
    platform: process.platform
  };
}
