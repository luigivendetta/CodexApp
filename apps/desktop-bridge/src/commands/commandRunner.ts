import { spawn } from "node:child_process";
import {
  classifyCommand,
  redactSecrets,
  type CommandDecision,
  type CommandResult
} from "@agentdock/shared";
import { createId } from "../types/ids.js";

export class CommandRunner {
  async evaluate(command: string, args: string[]): Promise<CommandDecision> {
    return classifyCommand(command, args);
  }

  async run(input: {
    projectId: string;
    projectPath: string;
    command: string;
    args: string[];
    confirmed?: boolean;
    commandExecutionEnabled: boolean;
  }): Promise<CommandResult> {
    if (!input.commandExecutionEnabled) {
      throw new Error("Command execution is disabled for this bridge.");
    }

    const decision = classifyCommand(input.command, input.args);
    if (decision.risk === "blocked") {
      throw new Error(decision.reason);
    }
    if (decision.risk === "confirm" && !input.confirmed) {
      throw new Error(`Confirmation required: ${decision.reason}`);
    }

    return runProcess(input.projectId, input.projectPath, input.command, input.args);
  }
}

function runProcess(
  projectId: string,
  cwd: string,
  command: string,
  args: string[]
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const startedAt = new Date().toISOString();
    const child = spawn(command, args, { cwd, shell: false, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (exitCode) => {
      resolve({
        commandId: createId("cmd"),
        projectId,
        command: [command, ...args].join(" "),
        exitCode,
        stdout: redactSecrets(stdout),
        stderr: redactSecrets(stderr),
        startedAt,
        completedAt: new Date().toISOString()
      });
    });
  });
}
