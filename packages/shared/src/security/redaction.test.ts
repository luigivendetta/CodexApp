import { describe, expect, it } from "vitest";
import { hasLikelySecret, redactSecrets } from "./redaction.js";

describe("redactSecrets", () => {
  it("redacts environment-style secrets", () => {
    const redacted = redactSecrets("OPENAI_API_KEY=sk-abc12345678901234567890");
    expect(redacted).toContain("[REDACTED");
    expect(hasLikelySecret("TOKEN=abc123456789")).toBe(true);
  });
});
