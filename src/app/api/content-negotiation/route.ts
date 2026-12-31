import { NextRequest, NextResponse } from "next/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { getCanonicalVratData } from "@/lib/vrat-data";
import { getPublishableFestivalContent, resolveFestivalList, resolveFestivalText } from "@/lib/festival-data";
import { findJournalEssay, getAllJournalEssays } from "@/config/journal";
import { FESTIVAL_NAMES, getEssaySlugsForFestival } from "@/config/journal-site-links";
import { calculatePanchang } from "@/lib/panchang";
import { lunarMonthLabel } from "@/lib/calendar/lunar-month-label";
import {
  formatCityCoordinates,
  getFestivalCityFacts,
  getUpcomingFestivals,
  resolveFestivalSeoCity,
  type FestivalCityFacts,
} from "@/lib/seo/festival-city-facts";
import { buildFestivalCityCopy } from "@/lib/seo/festival-city-copy";
import { MAJOR_FESTIVAL_SLUGS_FOR_SEO, TOP_DIASPORA_CITIES } from "@/lib/seo/festival-seo-pages";
import { getTraditionHubData } from "@/lib/seo/tradition-hub";
import { SEED_PATHS } from "@/lib/pathshala-paths";
import { STOTRAMS } from "@/lib/stotrams";
import { getCanonicalKathaId, getKathaById, ALL_KATHAS } from "@/lib/katha-library";

export const runtime = "nodejs";

const BASE_URL = "https://www.shoonaya.com";

const ABOUT_MD = `# About Shoonaya

> Know when tomorrow is sacred. Festival and vrat reminders, Panchang for your city, japa and daily practice for Hindu, Sikh, Buddhist and Jain traditions.

Canonical URL: https://www.shoonaya.com/about

## Our Purpose
Life gets busy, and meaningful days can pass without notice. Shoonaya helps you stay connected to the sacred rhythm of the day: see what is unfolding in your local Panchang, understand the observances that matter to you, and find simple ways to bring reflection and practice into everyday life.

## Living Tools
- **Local Panchang and Sacred Calendar**: Follow daily tithi, nakshatra, and selected timings with astronomy-backed precision.
- **Daily Practice and Japa**: 108-bead digital mala counter for mantra and sadhana with ambient soundscapes.
- **Scripture and Pathshala**: Guided learning across Bhagavad Gita, Upanishads, Gurbani, Dhammapada, and Jain Agamas.
- **Rashiphal and Kundali**: Birth-chart reflections and planetary contexts.
- **Live Darshan & Sacred Places**: Authentic streaming connections to historical temples and gurdwaras.
- **Kul Family Spaces**: Preserve lineage, gotra, meaningful ancestral remembrance, and family milestones.
- **Mandali Community**: Interfaith dialogue and local seeker circles.

## Official Contact (The RDS Ventures)
- Support: support@shoonaya.com
- Privacy & Data Rights: privacy@shoonaya.com
- Suggestions: suggestions@shoonaya.com
- Partnerships: partners@shoonaya.com
- Community Hello: namaste@shoonaya.com
- General & Official: info@shoonaya.com
- Website: https://www.shoonaya.com
`;

const PRICING_MD = `# Shoonaya Pricing & Access Policy

> 100% Free Dharmic Open Access. Core daily practice, sacred time, scripture, and learning carry zero subscription fees.

Canonical URL: https://www.shoonaya.com/pricing

## Seeker Plan: ₹0 / Free Forever
We believe foundational dharmic time, sacred scripture, and daily sadhana belong to every seeker without subscription barriers or commercial pressures.

### What is Included
- High-precision Astronomy-backed Vedic Panchang (Tithi, Nakshatra, Yoga, Karana, Vara)
- Accurate Muhurta calculation (Brahma Muhurta, Abhijit, Rahu Kaal, Yamaganda)
- 82+ Council-ratified Multi-tradition Festivals & Vrats with Parana timings
- Full Bhakti Scripture Library (Stotrams, Kathas, Mantras with audio transliteration)
- Pathshala Guided Scripture Learning (Bhagavad Gita, Guru Granth Sahib, Dhammapada, Jain Agamas)
- 108-bead Digital Japa Mala with custom soundscapes and haptic feedback
- Daily Sadhana and Nitya Seva spiritual routine progress tracking
- Zero advertisements in sacred meditation, Japa, and prayer surfaces

No credit card required. No hidden recurring charges.
`;

const CONTACT_MD = `# Contact Shoonaya

> Support, safety, and community partnerships.

Canonical URL: https://www.shoonaya.com/contact

## Official Inquiries (The RDS Ventures)
- **Account & App Support**: support@shoonaya.com (Account help, app issues, safety, and moderation)
- **Privacy & Data Rights**: privacy@shoonaya.com (Data deletion requests, DPDP/GDPR rights, and grievances)
- **Suggestions & Feedback**: suggestions@shoonaya.com (Feature ideas, calendar improvements, and feedback)
- **Partnerships**: partners@shoonaya.com (Temple organizers, satsang leaders, schools, and educators)
- **Community Hello**: namaste@shoonaya.com (General questions and hello)
- **General & Press**: info@shoonaya.com (Official The RDS Ventures correspondence)
- **Official Website**: https://www.shoonaya.com
- **LinkedIn**: https://www.linkedin.com/company/shoonaya
- **Official YouTube**: https://www.youtube.com/@shoonayaapp
- **Pinterest**: https://www.pinterest.com/shoonayaapp
- **Instagram**: https://www.instagram.com/shoonayaapp
`;

const FEATURES_MD = `# Shoonaya Living Features & Architecture

> Know when tomorrow is sacred. Festival and vrat reminders, Panchang for your city, japa and daily practice for Hindu, Sikh, Buddhist and Jain traditions.

Canonical URL: https://www.shoonaya.com/features

## Core Modules
1. **Sacred Panchang Engine**: Astronomy-backed solar and lunar calculations using Lahiri ayanamsha and Ujjain reference meridian.
2. **Festival Rule Engine**: 82+ council-reviewed observance definitions covering Hindu, Sikh, Buddhist, and Jain calendars.
3. **Digital Japa Mala**: 108-bead touch counter with tactile haptics, chimes, and japa streak tracking.
4. **Bhakti Scripture Library**: Sanskrit stotrams, Gurbani baanis, Buddhist suttas, and Jain prayers with line-by-line translations.
5. **Pathshala**: Modular text study paths through Gita, Sri Guru Granth Sahib, Dhammapada, and Agamas.
6. **Kul Lineage**: Private multi-generational family space honoring Kuldevi/Kuldevata, gotra, and ancestor remembrance.
7. **Dharma Mitra AI**: In-app AI companion for studying scripture. It cites sources where available and can make mistakes.
`;

const TRADITIONS_MD = `# Sacred Traditions Covered in Shoonaya

> Distinct experiences honoring the unique theology, calendar, and scripture of each tradition.

Canonical URL: https://www.shoonaya.com/traditions

## Four Paths
- **Sanatan Dharma (Hindu)**: Vaishnava, Shaiva, and Shakta lineages; Bhagavad Gita, Upanishads, Panchang, Vrats, and Japa.
- **Sikhi (Sikh Dharma)**: Gurmat theology, Guru Granth Sahib, Nitnem baanis, Gurpurabs, Simran, and Langar seva spirit.
- **Bauddha Dharma (Buddhist)**: Theravada and Mahayana paths; Dhammapada, mindfulness meditation, Uposatha lunar observances.
- **Jaina Dharma (Jain)**: Shvetambara and Digambara traditions; Tirthankara Janma Kalyanak, Ahimsa, and Agamas.
`;

const PANCHANG_MD = `# Shoonaya Astronomical Panchang Engine

> High-precision Vedic calendar calculations anchored to traditional meridians.

Canonical URL: https://www.shoonaya.com/panchang

## The Five Limbs (Pancha-Anga)
- **Tithi**: Lunar day determined by 12° increments of longitudinal elongation between Sun and Moon.
- **Nakshatra**: Lunar mansion (one of 27 segments of 13°20' along the sidereal zodiac with Lahiri ayanamsha).
- **Yoga**: Combined solar and lunar sidereal longitude divided into 27 segments of 13°20'.
- **Karana**: Half of a tithi (6° elongation angle); 11 recurring karanas.
- **Vara**: Solar weekday starting at local sunrise.

## Critical Muhurta Windows
- **Brahma Muhurta**: The 14th muhurta of night, beginning 2 muhurtas (96 minutes) prior to local sunrise.
- **Rahu Kaal**: Inauspicious 90-minute daylight segment governed by the planetary weekday order.
- **Abhijit Muhurta**: Midday window (around local solar noon) suitable for starting auspicious endeavours.
`;

export async function GET(req: NextRequest) {
  const targetPath = (req.nextUrl.searchParams.get("path") || "/").replace(/\/$/, "") || "/";

  const headers = {
    "Content-Type": "text/markdown; charset=utf-8",
    "Vary": "Accept",
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  };

  // 1. Core Pages
  if (targetPath === "" || targetPath === "/") {
    try {
      const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
      return new NextResponse(llms, { headers });
    } catch {
      return new NextResponse("# Shoonaya\n\n> Know when tomorrow is sacred. Festival and vrat reminders, Panchang for your city, japa and daily practice for Hindu, Sikh, Buddhist and Jain traditions.", { headers });
    }
  }

  if (targetPath === "/about" || targetPath === "/what-is-shoonaya") {
    return new NextResponse(ABOUT_MD, { headers });
  }

  if (targetPath === "/pricing") {
    return new NextResponse(PRICING_MD, { headers });
  }

  if (targetPath === "/contact") {
    return new NextResponse(CONTACT_MD, { headers });
  }

  if (targetPath === "/features") {
    return new NextResponse(FEATURES_MD, { headers });
  }

  if (targetPath === "/traditions") {
    return new NextResponse(TRADITIONS_MD, { headers });
  }

  if (targetPath.startsWith("/traditions/")) {
    const slug = targetPath.slice("/traditions/".length);
    const hub = getTraditionHubData(slug);
    if (hub) {
      const { tradition, paths, essays, observances } = hub;
      const md = [
        `# ${tradition.name} Path (${tradition.nativeName}) | Shoonaya`,
        "",
        `> ${tradition.description}`,
        "",
        `Canonical URL: ${BASE_URL}/traditions/${tradition.slug}`,
        "",
        "## Commitments",
        ...tradition.commitments.map((c) => `- ${c}`),
        ...(observances.length > 0
          ? [
              "",
              "## Sacred Observances & Calendars",
              ...observances.map((o) => `- [${o.label}](${BASE_URL}${o.href}): ${o.description}`),
            ]
          : []),
        ...(paths.length > 0
          ? [
              "",
              "## Pathshala Scripture Courses",
              ...paths.map((p) => `- [${p.title}](${BASE_URL}/pathshala/${p.id}) — ${p.description}`),
            ]
          : []),
        ...(essays.length > 0
          ? [
              "",
              "## Sanctuary Journal Essays",
              ...essays.map((e) => `- [${e.title}](${BASE_URL}/journal/${e.slug}) — ${e.excerpt}`),
            ]
          : []),
      ].join("\n");

      return new NextResponse(md, { headers });
    }
    return new NextResponse(TRADITIONS_MD, { headers });
  }

  if (targetPath === "/panchang" || targetPath === "/panchang/today" || targetPath === "/panchang/embed") {
    return new NextResponse(PANCHANG_MD, { headers });
  }

  if (targetPath.startsWith("/panchang/")) {
    const citySlug = targetPath.slice("/panchang/".length);
    const resolvedCity = resolveFestivalSeoCity(citySlug);

    if (resolvedCity) {
      const now = new Date();
      const panchang = calculatePanchang(now, resolvedCity.lat, resolvedCity.lon, resolvedCity.tz);
      const month = lunarMonthLabel(now)?.text;
      const md = [
        `# Today's Panchang in ${resolvedCity.name}, ${resolvedCity.country}`,
        "",
        `> Astronomy-backed Vedic Panchang for ${resolvedCity.name} (${resolvedCity.tz}) using Lahiri ayanamsha.`,
        "",
        `Canonical URL: ${BASE_URL}/panchang/${resolvedCity.id}`,
        `Coordinates: ${formatCityCoordinates(resolvedCity)} | Timezone: ${resolvedCity.tz}`,
        "",
        "## Daily Panchang",
        `- **Date**: ${panchang.date}`,
        `- **Tithi**: ${panchang.paksha} ${panchang.tithi} (until ${panchang.tithiUpto})`,
        `- **Nakshatra**: ${panchang.nakshatra} (until ${panchang.nakshatraUpto})`,
        `- **Yoga**: ${panchang.yoga} (until ${panchang.yogaUpto})`,
        `- **Karana**: ${panchang.karana} (until ${panchang.karanaUpto})`,
        `- **Vara**: ${panchang.vara}`,
        `- **Lunar Month / Samvat**: ${month ? `${month} · ` : ""}Vikram Samvat ${panchang.samvatYear}`,
        `- **Sunrise / Sunset**: ${panchang.sunrise} / ${panchang.sunset}`,
        `- **Brahma Muhurta**: ${panchang.brahmaMuhurta}`,
        `- **Abhijit Muhurat**: ${panchang.abhijitMuhurat}`,
        `- **Rahu Kaal**: ${panchang.rahuKaal}`,
        ...(resolvedCity.nearbyAreas?.length
          ? [
              "",
              "## Nearby Areas Covered (~60 km radius)",
              resolvedCity.nearbyAreas.join(", "),
            ]
          : []),
      ].join("\n");

      return new NextResponse(md, { headers });
    }

    return new NextResponse(PANCHANG_MD, { headers });
  }

  if (targetPath === "/festivals") {
    const md = [
      "# Global Hindu Festival Timings by City | Shoonaya",
      "",
      `> Astronomical horizon context across ${TOP_DIASPORA_CITIES.length} cities in 61 countries alongside Shoonaya's published reference festival calendar.`,
      "",
      `Canonical URL: ${BASE_URL}/festivals`,
      "",
      "## Covered Festivals",
      ...MAJOR_FESTIVAL_SLUGS_FOR_SEO.map((slug) => {
        const label = FESTIVAL_NAMES[slug] ?? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        return `- [${label}](${BASE_URL}/festivals/${slug})`;
      }),
    ].join("\n");

    return new NextResponse(md, { headers });
  }

  if (targetPath.startsWith("/festivals/")) {
    const parts = targetPath.slice("/festivals/".length).split("/").filter(Boolean);
    const festivalSlug = parts[0];
    const citySlug = parts[1];

    if (festivalSlug && MAJOR_FESTIVAL_SLUGS_FOR_SEO.includes(festivalSlug)) {
      const festivalName =
        FESTIVAL_NAMES[festivalSlug] ??
        festivalSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

      if (!citySlug) {
        const md = [
          `# ${festivalName} Timings by City | Shoonaya`,
          "",
          `> Select a city across ${TOP_DIASPORA_CITIES.length} global locations to view local sunrise, sunset, and astronomical horizon context for ${festivalName}.`,
          "",
          `Canonical URL: ${BASE_URL}/festivals/${festivalSlug}`,
          "",
          "## Flagship City Pages",
          ...TOP_DIASPORA_CITIES.slice(0, 15).map(
            (slug) => `- [${festivalName} in ${slug}](${BASE_URL}/festivals/${festivalSlug}/${slug})`
          ),
        ].join("\n");

        return new NextResponse(md, { headers });
      }

      const resolvedCity = resolveFestivalSeoCity(citySlug);
      if (resolvedCity) {
        // The same date and facts as the HTML city page, read the same way.
        const pageUrl = `${BASE_URL}/festivals/${festivalSlug}/${citySlug.toLowerCase()}`;

        let year = 0;
        let facts: FestivalCityFacts | null = null;
        try {
          ({ year } = (await getUpcomingFestivals([festivalSlug]))[festivalSlug]);
          facts = await getFestivalCityFacts(festivalSlug, citySlug, year);
        } catch (error) {
          // A failed read is not "no published date" (AGENTS.md section 18).
          console.warn(`Published festival date unavailable for ${pageUrl}:`, error);
        }
        if (!facts) {
          const unavailable = [
            `# ${festivalName} in ${resolvedCity.name}, ${resolvedCity.country}`,
            "",
            "Shoonaya's published calendar could not be read just now. Try again shortly.",
            "",
            `Canonical URL: ${pageUrl}`,
          ].join("\n");
          return new NextResponse(unavailable, { status: 503, headers: { ...headers, "Cache-Control": "no-store" } });
        }

        const copy = buildFestivalCityCopy({
          festivalName,
          cityName: resolvedCity.name,
          year,
          festivalDate: facts.festivalDate,
          timezone: resolvedCity.tz,
        });
        const relatedEssays = getEssaySlugsForFestival(festivalSlug)
          .map((slug) => findJournalEssay(slug))
          .filter((essay): essay is NonNullable<typeof essay> => Boolean(essay));

        const md = [
          `# ${festivalName} ${year} in ${resolvedCity.name}, ${resolvedCity.country}`,
          "",
          // Without a date the HTML page shows today's sunrise, labelled "today". This copy gives no times:
          // saved or quoted text would carry them away from that word.
          ...(facts.festivalDate ? copy.overview : copy.overview.slice(0, 1)).flatMap((p) => [p, ""]),
          `Canonical URL: ${pageUrl}`,
          `Coordinates: ${formatCityCoordinates(resolvedCity)} | Timezone: ${resolvedCity.tz}`,
          "",
          ...(facts.festivalDate
            ? [
                `## ${resolvedCity.name} on the published date`,
                `- **Reference date**: ${facts.festivalDate}`,
                `- **${copy.sunriseLabel}**: ${facts.panchang.sunrise}`,
                `- **${copy.sunsetLabel}**: ${facts.panchang.sunset}`,
                `- **Tithi at local noon**: ${facts.panchang.paksha} ${facts.panchang.tithi}`,
                `- **Nakshatra**: ${facts.panchang.nakshatra}`,
                ...(facts.lunarMonth ? [`- **Masa**: ${facts.lunarMonth.text}`] : []),
                `- ${facts.calculationLabel}`,
                "",
              ]
            : []),
          `- **Daily Panchang**: ${BASE_URL}/panchang/${resolvedCity.id}`,
          ...(resolvedCity.nearbyAreas?.length
            ? [`- **Nearby Areas (~60 km radius)**: ${resolvedCity.nearbyAreas.join(", ")}`]
            : []),
          ...(relatedEssays.length > 0
            ? [
                "",
                "## Related Sanctuary Journal Guides",
                ...relatedEssays.map((essay) => `- [${essay.title}](${BASE_URL}/journal/${essay.slug}) — ${essay.excerpt}`),
              ]
            : []),
        ].join("\n");

        return new NextResponse(md, { headers });
      }
    }
  }

  // 1b. Pathshala Scripture Courses (/pathshala and /pathshala/:id)
  if (targetPath === "/pathshala") {
    const md = [
      "# Pathshala Guided Scripture Courses | Shoonaya",
      "",
      `> ${SEED_PATHS.length} structured study courses across Hindu, Sikh, Buddhist, and Jain sacred scriptures.`,
      "",
      `Canonical URL: ${BASE_URL}/pathshala`,
      "",
      "## Courses",
      ...SEED_PATHS.map(
        (p) => `- [${p.title}](${BASE_URL}/pathshala/${p.id}) (${p.tradition}, ${p.total_lessons} lessons) — ${p.description}`
      ),
    ].join("\n");

    return new NextResponse(md, { headers });
  }

  if (targetPath.startsWith("/pathshala/")) {
    const pathId = targetPath.slice("/pathshala/".length);
    const course = SEED_PATHS.find((p) => p.id === pathId);
    if (course) {
      const md = [
        `# ${course.title}`,
        "",
        `> ${course.description}`,
        "",
        `Canonical URL: ${BASE_URL}/pathshala/${course.id}`,
        `Tradition: ${course.tradition} | Difficulty: ${course.difficulty} | Lessons: ${course.total_lessons}`,
      ].join("\n");

      return new NextResponse(md, { headers });
    }
  }

  // 1c. Bhakti Library (/bhakti, /bhakti/stotram/:id, /bhakti/katha/:id)
  if (targetPath === "/bhakti") {
    const md = [
      "# Shoonaya Bhakti Scripture & Katha Library",
      "",
      `> ${STOTRAMS.length} hymns/stotrams and ${ALL_KATHAS.length} sacred kathas across Hindu, Sikh, Buddhist, and Jain traditions.`,
      "",
      `Canonical URL: ${BASE_URL}/bhakti`,
      "",
      "## Featured Stotrams & Hymns",
      ...STOTRAMS.slice(0, 15).map(
        (s) => `- [${s.title}](${BASE_URL}/bhakti/stotram/${s.id}) (${s.tradition}) — ${s.source}`
      ),
      "",
      "## Featured Sacred Kathas",
      ...ALL_KATHAS.slice(0, 15).map(
        (k) => `- [${k.title}](${BASE_URL}/bhakti/katha/${getCanonicalKathaId(k.id)}) (${k.tradition})`
      ),
    ].join("\n");

    return new NextResponse(md, { headers });
  }

  if (targetPath.startsWith("/bhakti/stotram/")) {
    const stotramId = targetPath.slice("/bhakti/stotram/".length);
    const stotram = STOTRAMS.find((s) => s.id === stotramId);
    if (stotram) {
      const md = [
        `# ${stotram.title} (${stotram.titleDevanagari})`,
        "",
        `> ${stotram.description}`,
        "",
        `Canonical URL: ${BASE_URL}/bhakti/stotram/${stotram.id}`,
        `Tradition: ${stotram.tradition} | Language: ${stotram.language} | Source: ${stotram.source}`,
        "",
        `## Verses (${stotram.verses.length})`,
        ...stotram.verses.slice(0, 10).flatMap((v) => [
          `### Verse ${v.number}`,
          v.transliteration,
          v.meaning,
          "",
        ]),
      ].join("\n");

      return new NextResponse(md, { headers });
    }
  }

  if (targetPath.startsWith("/bhakti/katha/")) {
    const kathaId = targetPath.slice("/bhakti/katha/".length);
    const katha = getKathaById(kathaId);
    if (katha) {
      const canonicalId = getCanonicalKathaId(katha.id);
      const md = [
        `# ${katha.title}`,
        "",
        `> ${katha.preview}`,
        "",
        `Canonical URL: ${BASE_URL}/bhakti/katha/${canonicalId}`,
        `Tradition: ${katha.tradition} | Occasion: ${katha.occasion}`,
        "",
        "## Narrative",
        ...katha.body.flatMap((p) => [p, ""]),
        "## Essence & Moral",
        katha.phal,
      ].join("\n");

      return new NextResponse(md, { headers });
    }
  }

  // 2. Vrat Detail Pages (/vrat/:slug)
  if (targetPath.startsWith("/vrat/")) {
    const slug = targetPath.replace("/vrat/", "").toLowerCase();
    const vrats = getCanonicalVratData();
    const matched = vrats.find((v) => v.id.toLowerCase() === slug);

    if (matched) {
      const md = [
        `# ${matched.name}`,
        "",
        `> ${matched.tagline}`,
        "",
        `Canonical URL: ${BASE_URL}/vrat/${matched.id}`,
        "",
        "## Significance",
        matched.significance,
        "",
        "## Practice Guidance",
        matched.practice,
        "",
        ...(matched.fastingType ? [`- **Fasting Type**: ${matched.fastingType}`] : []),
        ...(matched.breakFastTime ? [`- **Parana Guidance**: ${matched.breakFastTime}`] : []),
        ...(matched.mantra ? [`- **Mantra**: ${matched.mantra}`] : []),
        "",
        "### Recommended Observances (Dos)",
        ...(matched.dos?.map((d) => `- ${d}`) || ["- Maintain devotion and peaceful contemplation"]),
        "",
        "### Things to Avoid (Donts)",
        ...(matched.donts?.map((d) => `- ${d}`) || ["- Avoid heavy foods and negative emotions"]),
        "",
        "### Puja Items",
        ...(matched.pujaItems?.map((p) => `- ${p}`) || ["- Pure water, ghee lamp, and flowers"]),
      ].join("\n");

      return new NextResponse(md, { headers });
    }
  }

  // 3. Festival Detail Pages (/festival/:slug)
  if (targetPath.startsWith("/festival/")) {
    const slug = targetPath.replace("/festival/", "").toLowerCase();
    const festivals = getPublishableFestivalContent();
    const matched = festivals.find((f) => f.definitionKey.toLowerCase() === slug);

    if (matched) {
      const name = resolveFestivalText(matched.name);
      const tagline = resolveFestivalText(matched.tagline);
      const significance = resolveFestivalText(matched.significance);
      const rituals = resolveFestivalList(matched.rituals);
      const dos = resolveFestivalList(matched.dos);
      const donts = resolveFestivalList(matched.donts);
      const pujaItems = resolveFestivalList(matched.pujaItems);

      const md = [
        `# ${name}`,
        "",
        `> ${tagline}`,
        "",
        `Canonical URL: ${BASE_URL}/festival/${matched.definitionKey}`,
        "",
        "## Significance",
        significance,
        "",
        "## Rituals",
        ...(rituals.map((r) => `- ${r}`)),
        "",
        "### Recommended Observances (Dos)",
        ...(dos.map((d) => `- ${d}`)),
        "",
        "### Things to Avoid (Donts)",
        ...(donts.map((d) => `- ${d}`)),
        "",
        "### Puja Items",
        ...(pujaItems.map((p) => `- ${p}`)),
      ].join("\n");

      return new NextResponse(md, { headers });
    }
  }

  // 4. Sanctuary Journal Index & Essays (/journal and /journal/:slug)
  if (targetPath === "/journal") {
    const essays = getAllJournalEssays();
    const md = [
      "# The Sanctuary Journal | Shoonaya",
      "",
      `> ${essays.length} source-verified contemplative, deity, philosophy, and sacred calendar essays across Hindu, Sikh, Buddhist, and Jain traditions.`,
      "",
      `Canonical URL: ${BASE_URL}/journal`,
      "",
      "## Published Essays",
      ...essays.map(
        (essay) => `- [${essay.title}](${BASE_URL}/journal/${essay.slug}) (${essay.tradition}) — ${essay.excerpt}`
      ),
    ].join("\n");

    return new NextResponse(md, { headers });
  }

  if (targetPath.startsWith("/journal/")) {
    const slug = targetPath.slice("/journal/".length);
    const essay = findJournalEssay(slug);

    if (essay) {
      const md = [
        `# ${essay.title}`,
        "",
        `> ${essay.subtitle || essay.excerpt}`,
        "",
        `Canonical URL: ${BASE_URL}/journal/${essay.slug}`,
        `Tradition: ${essay.tradition} | Author: ${essay.author} (${essay.authorRole}) | Published: ${essay.publishedDate}`,
        ...(essay.editorialReview
          ? [`Reviewed by: ${essay.editorialReview.reviewerName}`]
          : []),
        "",
        "## Essential Contemplations",
        ...essay.keyTakeaways.map((point) => `- ${point}`),
        "",
        ...essay.sections.flatMap((section) => [
          `## ${section.heading}`,
          "",
          ...(section.highlights?.length
            ? [...section.highlights.map((h) => `- **${h.label}**: ${h.value}${h.note ? ` (${h.note})` : ""}`), ""]
            : []),
          ...section.paragraphs.flatMap((p) => [p, ""]),
          ...(section.table
            ? [
                ...(section.table.caption ? [`### ${section.table.caption}`] : []),
                `| ${section.table.columns.join(" | ")} |`,
                `| ${section.table.columns.map(() => "---").join(" | ")} |`,
                ...section.table.rows.map((row) => `| ${row.join(" | ")} |`),
                "",
              ]
            : []),
          ...(section.quote
            ? [
                `> "${section.quote.text}" — ${section.quote.source}${section.quote.context ? ` (${section.quote.context})` : ""}`,
                "",
              ]
            : []),
        ]),
        ...(essay.practiceGuidance?.steps?.length
          ? [
              `## Practice Guidance: ${essay.practiceGuidance.title}`,
              ...essay.practiceGuidance.steps.map((step, i) => `${i + 1}. ${step}`),
              "",
            ]
          : []),
        ...(essay.citations?.length
          ? [
              "## Primary Scriptural & Archival Sources",
              ...essay.citations.map((c) => `- **${c.reference}**: ${c.text}`),
            ]
          : []),
      ].join("\n");

      return new NextResponse(md, { headers });
    }
  }

  // Fallback to llms.txt
  try {
    const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
    return new NextResponse(llms, { headers });
  } catch {
    return new NextResponse("# Shoonaya\n\n> Know when tomorrow is sacred. Festival and vrat reminders, Panchang for your city, japa and daily practice for Hindu, Sikh, Buddhist and Jain traditions.", { headers });
  }
}

