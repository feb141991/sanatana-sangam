import { describe, expect, it } from "vitest";
import { marketingTraditions } from "@/config/marketing";
import { MAJOR_FESTIVAL_SLUGS_FOR_SEO, TOP_DIASPORA_CITIES } from "./festival-seo-pages";
import { isUnknownPublicPath, resolveFestivalName, TRADITION_SLUGS } from "./festival-routes";

describe("made-up addresses are refused", () => {
  it("refuses an unknown festival, city or tradition", () => {
    for (const path of [
      "/festivals/not-a-festival/delhi",
      "/festivals/not-a-festival",
      "/festivals/diwali/atlantis",
      "/festivals/diwali/2027",
      "/festivals/2027",
      "/festivals/diwali/constructor",
      "/festivals/diwali/%E0%A4%A",
      "/traditions/not-real",
    ]) {
      expect(isUnknownPublicPath(path), path).toBe(true);
    }
  });

  it("lets through every address the sitemap lists", () => {
    for (const slug of MAJOR_FESTIVAL_SLUGS_FOR_SEO) {
      expect(resolveFestivalName(slug), slug).not.toBeNull();
      expect(isUnknownPublicPath(`/festivals/${slug}`), slug).toBe(false);
      for (const city of TOP_DIASPORA_CITIES) {
        expect(isUnknownPublicPath(`/festivals/${slug}/${city}`), `${slug}/${city}`).toBe(false);
      }
    }
    for (const path of ["/festivals", "/traditions", "/festivals/diwali/delhi", "/festival/anything", "/panchang/x"]) {
      expect(isUnknownPublicPath(path), path).toBe(false);
    }
  });

  it("lists the same traditions as the marketing pages", () => {
    expect([...TRADITION_SLUGS].sort()).toEqual(marketingTraditions.map((t) => t.slug).sort());
  });
});
