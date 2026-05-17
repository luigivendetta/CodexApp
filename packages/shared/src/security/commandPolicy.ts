import type { CommandDecision } from "../schemas/commands.js";

const SAFE_COMMANDS = new Set([
  "git status",
  "git diff",
  "npm test",
  "npm run test",
  "npm run lint",
  "pytest",
  "python manage.py test",
  "go test ./...",
  "cargo test"
]);

const CONFIRM_PATTERNS = [
  /^npm install(?:\s|$)/,
  /^pip install(?:\s|$)/,
  /^docker compose up(?:\s|$)/,
  /^git checkout(?:\s|$)/,
  /^git merge(?:\s|$)/,
  /^git rebase(?:\s|$)/,
  /\bmigrate\b/i,
  /\bmigration\b/i
];

const BLOCK_PATTERNS = [
  /\brm\s+-rf\b/,
  /^sudo(?:\s|$)/,
  /\bchmod\s+(-R|777|[0-7]{3,4})\b/,
  /\bchown\s+-R\b/,
  /\bdeploy\b/i,
  /\bproduction\b.*\b(database|db)\b/i,
  /\b(export|printenv)\b.*(KEY|TOKEN|SECRET|PASSWORD)/,
  /\bcurl\b.*\|\s*(sh|bash)/
];

export function normalizeCommand(command: string, args: string[] = []): string {
  return [command, ...args].join(" ").replace(/\s+/g, " ").trim();
}

export function classifyCommand(command: string, args: string[] = []): CommandDecision {
  const normalizedCommand = normalizeCommand(command, args);

  if (BLOCK_PATTERNS.some((pattern) => pattern.test(normalizedCommand))) {
    return {
      risk: "blocked",
      reason: "Command matches a blocked destructive or secret-exfiltration pattern.",
      normalizedCommand
    };
  }

  if (SAFE_COMMANDS.has(normalizedCommand)) {
    return {
      risk: "safe",
      reason: "Command is in the safe default allowlist.",
      normalizedCommand
    };
  }

  if (CONFIRM_PATTERNS.some((pattern) => pattern.test(normalizedCommand))) {
    return {
      risk: "confirm",
      reason: "Command can change dependencies, branches, services, or database state.",
      normalizedCommand
    };
  }

  return {
    risk: "confirm",
    reason: "Unknown commands require explicit confirmation by default.",
    normalizedCommand
  };
}
