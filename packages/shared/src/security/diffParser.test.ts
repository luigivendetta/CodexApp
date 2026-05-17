import { describe, expect, it } from "vitest";
import { parseUnifiedDiff } from "./diffParser.js";

describe("parseUnifiedDiff", () => {
  it("parses changed files and line counts", () => {
    const diff = `diff --git a/src/a.ts b/src/a.ts
index 111..222 100644
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,2 +1,2 @@
-old
+new
 context`;
    const parsed = parseUnifiedDiff("project-1", diff);
    expect(parsed.files).toHaveLength(1);
    expect(parsed.files[0]?.path).toBe("src/a.ts");
    expect(parsed.files[0]?.additions).toBe(1);
    expect(parsed.files[0]?.deletions).toBe(1);
  });
});
