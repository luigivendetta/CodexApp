import { describe, expect, it } from "vitest";
import { CommandRunner } from "./commandRunner.js";

describe("CommandRunner", () => {
  it("evaluates safe commands", async () => {
    const runner = new CommandRunner();
    await expect(runner.evaluate("git", ["status"])).resolves.toMatchObject({ risk: "safe" });
  });

  it("blocks destructive commands before execution", async () => {
    const runner = new CommandRunner();
    await expect(
      runner.run({
        projectId: "project_test",
        projectPath: process.cwd(),
        command: "rm",
        args: ["-rf", "dist"],
        commandExecutionEnabled: true
      })
    ).rejects.toThrow(/blocked/i);
  });
});
