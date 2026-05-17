const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/(OPENAI_API_KEY|API_KEY|TOKEN|SECRET|PASSWORD)\s*=\s*["']?[^"'\s]+/gi, "$1=[REDACTED]"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]"],
  [/\bsk-[A-Za-z0-9_-]{20,}\b/g, "[REDACTED_OPENAI_KEY]"],
  [/\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g, "[REDACTED_GITHUB_TOKEN]"],
  [/\b[A-Za-z0-9._%+-]+:[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "[REDACTED_CREDENTIAL_URL]"]
];

export function redactSecrets(input: string): string {
  return SECRET_PATTERNS.reduce(
    (current, [pattern, replacement]) => current.replace(pattern, replacement),
    input
  );
}

export function hasLikelySecret(input: string): boolean {
  return redactSecrets(input) !== input;
}
