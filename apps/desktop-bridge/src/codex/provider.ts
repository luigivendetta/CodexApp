import type { DiffSummary, TaskMode, TaskProvider } from "@agentdock/shared";

export type CodexTaskInput = {
  sessionId: string;
  projectId: string;
  projectPath: string;
  instruction: string;
  mode: TaskMode;
};

export type CodexTaskEvent =
  | { type: "started"; provider: TaskProvider }
  | { type: "delta"; stream: "stdout" | "stderr" | "assistant"; delta: string }
  | { type: "requires_approval"; approvalId: string; message: string }
  | { type: "completed"; finalMessage: string; diffSummary?: DiffSummary }
  | { type: "failed"; error: string };

export interface CodexProvider {
  readonly name: TaskProvider;
  isAvailable(): Promise<boolean>;
  runTask(input: CodexTaskInput): AsyncGenerator<CodexTaskEvent>;
  cancel?(sessionId: string): Promise<void>;
}
