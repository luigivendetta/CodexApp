import { spawn } from "node:child_process";
import { parseUnifiedDiff, type DiffSummary } from "@agentdock/shared";

export class GitService {
  async status(projectPath: string): Promise<string> {
    return runGit(projectPath, ["status", "--short"]);
  }

  async diff(projectId: string, projectPath: string, filePath?: string): Promise<DiffSummary> {
    const args = filePath ? ["diff", "--", filePath] : ["diff"];
    const output = await runGit(projectPath, args);
    return parseUnifiedDiff(projectId, output);
  }

  async head(projectPath: string): Promise<string | undefined> {
    try {
      return (await runGit(projectPath, ["rev-parse", "HEAD"])).trim();
    } catch {
      return undefined;
    }
  }

  async branch(projectPath: string): Promise<string | undefined> {
    try {
      return (await runGit(projectPath, ["branch", "--show-current"])).trim();
    } catch {
      return undefined;
    }
  }
}

function runGit(cwd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr || `git ${args.join(" ")} exited with ${code}`));
    });
  });
}
