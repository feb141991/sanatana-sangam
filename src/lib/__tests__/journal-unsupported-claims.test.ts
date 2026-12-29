import { describe, expect, it } from 'vitest';
import { getAllJournalEssays } from '../../config/journal';

/**
 * On 2026-12-22 eleven citations in the journal could not be found anywhere (journals that do not exist, or papers that
 * those journals never printed), about ten essays stated brain, hormone and body effects as fact, and a dozen lines
 * credited "the Shastras" with rules without naming a text. Sources read: docs/content-reviews/unsupported-claims-sources-2026-12-22.md.
 */
const essays = getAllJournalEssays();
const shown = (essay: (typeof essays)[number]) => {
  const { slug: _slug, relatedSlugs: _related, ...rest } = essay;
  return JSON.stringify(rest);
};

const BODY_CLAIM =
  /nervous system|parasympath|neurobiolog|neurolog|neuro-|neurochem|neural|default mode|melatonin|cortisol|amygdala|dopamine|endocrine|(?:alpha|theta|brain)[- ]?waves?|bio-?electric|bio-?magnetic|electromagnetic|cellular|vagal|adrenal|decibel|immunity/gi;

/** Essays that may use one of these words, because they cite a real study or say the claim is not supported. */
const ALLOWED: Record<string, RegExp> = {
  'the-sacred-science-of-brahma-muhurta-astronomy-and-awakening': /^(cortisol|melatonin|brain waves)$/i,
  'alchemy-of-the-name-japa': /^default mode$/i,
  'metta-in-age-of-reaction': /^neural$/i,
  'surya-arghya-the-sacred-science-of-offering-water-to-the-sun': /^(melatonin|cortisol)$/i,
  'shankha-and-ghanta-sacred-sound-at-the-home-altar': /^(brainwaves?|electromagnetic)$/i,
  'pitru-paksha-and-mahalaya-ancestral-tarpan-science': /^electromagnetic$/i,
  'amavasya-vs-purnima-navigating-lunar-polarities-and-consciousness': /^(neurochem|melatonin)$/i,
};

describe('the journal does not state unsupported body claims or cite papers that cannot be found', () => {
  it('body, brain and hormone claims appear only where a real study is cited', () => {
    expect(essays.length).toBeGreaterThan(100);
    const found = essays.flatMap((essay) =>
      (shown(essay).match(BODY_CLAIM) ?? [])
        .filter((word) => !ALLOWED[essay.slug]?.test(word))
        .map((word) => `${essay.slug}: ${word}`),
    );
    expect(found).toEqual([]);
  });

  it('none of the citations that could not be found is printed', () => {
    const missing =
      /Agamic Studies, Vol|Contemplative Neuroscience|Inter-Religious Understanding, Vol|Default Mode Network Down-Regulation|Cognitive Load and Digital Hoarding|Circadian Rhythmicity, Lunar Phases|Neural Plasticity and Compassion|Brain and Cognition Journal|Sacred Geometry of 108 in|Epistemic Humility and Cognitive|Serious Playfulness/i;
    expect(essays.filter((essay) => missing.test(shown(essay))).map((essay) => essay.slug)).toEqual([]);
  });

  it('a study is cited with its authors and year, never by the name of a journal alone', () => {
    const journalOnly = essays.flatMap((essay) =>
      essay.citations
        .filter((c) => /\b(Journal|Frontiers|Neuroscience|Psychology|Biology|Medicine|Reviews?)\b/.test(c.reference))
        .filter((c) => !/(19|20)\d\d/.test(c.reference))
        .map((c) => `${essay.slug}: ${c.reference}`),
    );
    expect(journalOnly).toEqual([]);
  });

  it('a rule is credited to a named text, not to "the Shastras"', () => {
    const vague =
      /(Shastras|Agamas|classical texts) (declare|state|mandate|recogni[sz]e|provide|prescribe|caution|command|record)|by the Shastras/i;
    expect(essays.filter((essay) => vague.test(shown(essay))).map((essay) => essay.slug)).toEqual([]);
  });

  it('no quotation is credited to a passage that was read and does not contain it', () => {
    // Read on 2026-12-22: these chapters are about something else (Matsya 205 is the gift of a cow, Brihat Samhita 56 is glue).
    const wrong =
      /Mayamata, Chapter 18|Pravachanasara, Chapter 2|Matsya Purana, (Chapter|Adhyaya) 205|Linga Purana, Purva Bhaga, Chapter 85|Brahma Khanda, Chapter (7|14)\b|Preta Khanda, Chapters? 10|Upasana Khanda, Chapter 13|Subhashita Prakarana|Chapter 3, Verse 232|Prasada Lakshana, Chapter 56|Shanti Parva, Chapter 181|Salok Varan Te Vadheek/;
    const quotes = essays.flatMap((essay) =>
      essay.sections.flatMap((section) => (section.quote ? [`${essay.slug}: ${section.quote.source}`] : [])),
    );
    expect(quotes.length).toBeGreaterThan(90);
    expect(quotes.filter((line) => wrong.test(line))).toEqual([]);
  });

  it('a day rule is not credited to a digest chapter nobody has read', () => {
    // 2026-12-23: these essays credited the Nirnaya Sindhu, or Hari Bhakti Vilasa 7, 8, 12, 13, 15 and 17, with rules that
    // were never opened there. The rules were read in the Dharmasindhu and are credited to it.
    const unread = /Kamalakara Bhatta, Nirnaya Sindhu, Pariccheda|Hari Bhakti Vilasa, Vilasa (7|8|12|13|15|17)\b|canonical rules of the Nirnaya/;
    expect(essays.filter((essay) => unread.test(shown(essay))).map((essay) => essay.slug)).toEqual([]);
  });

  it('no quotation was printed under a translator who did not write it', () => {
    const reworded =
      /two extremes should not be followed by one who has gone forth\.\.\.|aggregate of virtue; Right Effort|these are the five vows|repeating the sacred Gayatri until the sun appears|dare not approach the one who utters/;
    expect(essays.filter((essay) => reworded.test(shown(essay))).map((essay) => essay.slug)).toEqual([]);
  });

  it("a verse credited to Burgess is in Burgess's words", () => {
    const known = [
      'Time is the destroyer of the worlds; another Time has for its nature to bring to pass.',
      'Six respirations make a vinadi, sixty of these a nadi; and sixty nadis make a sidereal day and night.',
      'Sixty seconds (vikala) make a minute (kala); sixty of these, a degree (bhaga)',
      'a lunar day (tithi) is to be regarded as corresponding to twelve degrees of motion.',
    ];
    const burgess = essays.flatMap((essay) =>
      essay.sections.flatMap((section) => (section.quote?.source.includes('Burgess') ? [section.quote.text] : [])),
    );
    expect(burgess).toHaveLength(5);
    for (const text of burgess) expect(known.some((line) => text.includes(line)), text).toBe(true);
  });

  it('AI agents are not told that every source was verified', async () => {
    const { NextRequest } = await import('next/server');
    const { GET } = await import('../../app/api/content-negotiation/route');
    const url = 'https://www.shoonaya.com/api/content-negotiation?path=/journal/alchemy-of-the-name-japa';
    const body = await (await GET(new NextRequest(url, { headers: { accept: 'text/markdown' } }))).text();
    expect(body).toContain('Reviewed by:');
    expect(body).not.toMatch(/sources verified/i);
  });

  it('the food lines say what Gita 17.8-10 says', () => {
    const fasting = essays.find((essay) => essay.slug.startsWith('dietary-purity'))!;
    const gita = [
      ...fasting.keyTakeaways.filter((line) => line.startsWith('The Three Gunas')),
      ...fasting.sections.find((section) => section.heading.includes('Gunas'))!.paragraphs,
    ];
    expect(gita).toHaveLength(5);
    expect(gita.join(' ')).not.toMatch(/inflammat|anxiety|depress|mental fog|paranoia|bloodstream|microwave|energy drink/i);
  });
});
