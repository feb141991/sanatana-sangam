import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUIDES_2027, guidesForFestival } from "./guides-2027";
import { findJournalEssay } from "./journal";

const landing = readFileSync("public/landing.html", "utf8");

describe("2027 guides", () => {
  it("points only at published essays", () => {
    for (const guide of GUIDES_2027) expect(findJournalEssay(guide.slug), guide.slug).toBeDefined();
  });

  it("is what the homepage links to, one for one", () => {
    const section = landing.slice(landing.indexOf('id="guides-2027"'), landing.indexOf('id="community"'));
    const linked = [...section.matchAll(/<a href="\/journal\/([^"]+)">([^<]+)<\/a>/g)].map((m) => ({ slug: m[1], label: m[2] }));
    expect(linked).toEqual([...GUIDES_2027]);
  });

  it("shows a festival its own guide, or all of them when it has none", () => {
    expect(guidesForFestival("diwali").map((g) => g.slug)).toEqual(["diwali-2027-dates-dhanteras-lakshmi-puja-bhai-dooj"]);
    expect(guidesForFestival("hanuman-jayanti")).toEqual(GUIDES_2027);
  });
});
