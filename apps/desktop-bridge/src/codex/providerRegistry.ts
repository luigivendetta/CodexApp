import type { TaskProvider } from "@agentdock/shared";
import { CodexAppServerProvider } from "./appServerProvider.js";
import { CodexExecJsonProvider } from "./execJsonProvider.js";
import { MockCodexProvider } from "./mockProvider.js";
import type { CodexProvider } from "./provider.js";

export class ProviderRegistry {
  private readonly providers: CodexProvider[] = [
    new CodexAppServerProvider(),
    new CodexExecJsonProvider(),
    new MockCodexProvider()
  ];

  async select(preferred?: TaskProvider): Promise<CodexProvider> {
    if (preferred) {
      const provider = this.providers.find((candidate) => candidate.name === preferred);
      if (provider && (await provider.isAvailable())) return provider;
    }

    const mode = process.env.AGENTDOCK_CODEX_PROVIDER as TaskProvider | undefined;
    if (mode) {
      const provider = this.providers.find((candidate) => candidate.name === mode);
      if (provider && (await provider.isAvailable())) return provider;
    }

    const appServerEnabled = process.env.AGENTDOCK_CODEX_APP_SERVER_ENABLED !== "false";
    for (const provider of this.providers) {
      if (provider.name === "codex-app-server" && !appServerEnabled) continue;
      if (await provider.isAvailable()) return provider;
    }

    return new MockCodexProvider();
  }
}
