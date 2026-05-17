import type { CodexProvider, CodexTaskEvent, CodexTaskInput } from "./provider.js";

export class MockCodexProvider implements CodexProvider {
  readonly name = "mock" as const;

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async *runTask(input: CodexTaskInput): AsyncGenerator<CodexTaskEvent> {
    yield { type: "started", provider: this.name };
    yield {
      type: "delta",
      stream: "assistant",
      delta: `Mock task started for ${input.projectId} in ${input.mode} mode.\n`
    };
    yield {
      type: "delta",
      stream: "assistant",
      delta: `Instruction received: ${input.instruction}\n`
    };
    yield {
      type: "completed",
      finalMessage: "Mock Codex provider completed without changing files."
    };
  }
}
