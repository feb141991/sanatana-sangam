import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BRAND_DESCRIPTION, BRAND_PROMISE, BRAND_SIGNATURE, BRAND_TITLE } from "@/lib/brand";

const RETIRED =
  /daily spiritual sanctuary|shoonaya spiritual sanctuary|modern doorway|daily path to sadhana|spiritual companion|(?<!is )\bad-free\b|zero ads|spiritual learning for everyday life/i;

// Files that may hold these words, each for a reason that is not describing Shoonaya.
const ALLOWED = new Set([
  "src/app/api/japa/completion-insight/route.ts", // the assistant's own role
  "src/app/api/journal/reflect/route.ts", // the assistant's own role
  "src/lib/brand.ts", // tells the AI writers what not to say
  "src/lib/email.test.ts", // checks the old line is absent
  "src/lib/festival-stories.ts", // a line about Gautama Swami, not the app
  "src/lib/marketing/brand-voice.test.ts",
  "src/lib/marketing/diaspora/claims.ts", // records why the claim is not allowed
  "src/lib/marketing/diaspora/copy-check.ts", // refuses the claim
  "src/lib/marketing/diaspora/copy-check.test.ts",
  "src/lib/marketing/diaspora/diaspora.test.ts",
]);

const files = execFileSync("git", ["ls-files", "src", "public", "scripts/og-card-template.html"], { encoding: "utf8", maxBuffer: 1 << 26 })
  .split("\n")
  .filter((file) => /\.(tsx?|html|json|txt)$/.test(file) && !file.startsWith("src/lib/data/") && !ALLOWED.has(file));

describe("one brand voice (docs/marketing/BRAND_MESSAGING.md)", () => {
  it("no page, prompt or public file uses a retired line", () => {
    expect(files.length).toBeGreaterThan(500);
    const found = files.flatMap((file) =>
      readFileSync(file, "utf8").split("\n").flatMap((line, i) => (RETIRED.test(line) ? [`${file}:${i + 1} ${line.trim().slice(0, 90)}`] : [])),
    );
    expect(found).toEqual([]);
  });

  it("the guide holds the exact lines the code uses", () => {
    const guide = readFileSync("docs/marketing/BRAND_MESSAGING.md", "utf8");
    for (const line of [BRAND_PROMISE, BRAND_SIGNATURE, BRAND_TITLE, BRAND_DESCRIPTION]) expect(guide).toContain(line);
    expect(BRAND_TITLE.length).toBeLessThanOrEqual(30);
  });
});
