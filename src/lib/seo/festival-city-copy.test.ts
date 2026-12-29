import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildFestivalCityCopy, festivalCityAbout, festivalCityAboutFrom } from '@/lib/seo/festival-city-copy';
import { lookupFestivalData, resolveFestivalText } from '@/lib/festival-data';

const input = {
  festivalName: 'Diwali', cityName: 'Toronto (GTA)', year: 2026, festivalDate: '2026-11-08', timezone: 'America/Toronto',
};
const UNSUPPORTED = /astrometry|drigganita|surya siddhanta|dharmasindhu|real-time|horizon-verified|choghadiya|location-specific|exact coordinates|bio-energetic|puja window|muhurta \|/i;

function allText(copy: ReturnType<typeof buildFestivalCityCopy>): string {
  return Object.values(copy).flat().join(' ');
}

describe('festival city page copy', () => {
  it('gives the Ujjain reference date and never claims a date for the city', () => {
    const copy = buildFestivalCityCopy(input);
    expect(copy.overview[0]).toBe(
      "Shoonaya's published date for Diwali 2026 is Sunday, 8 November 2026, worked out for the Ujjain reference location.",
    );
    expect(copy.overview[1]).toContain('does not yet publish a separate date for Toronto (GTA)');
    expect(copy.timingNote).toContain('does not yet work out a separate date for Toronto (GTA)');
    expect(copy.sunriseLabel).toBe('Local sunrise');
    expect(allText(copy)).not.toMatch(UNSUPPORTED);
  });

  it('does not say a date is published in the title or summaries of an undated year', () => {
    const copy = buildFestivalCityCopy({ ...input, year: 2027, festivalDate: null });
    for (const text of [copy.metaTitle, copy.metaDescription, copy.jsonLdDescription, copy.heroLine, copy.heroBadge]) {
      expect(text).not.toMatch(/published date|reference date|Date & Sunrise/i);
    }
    expect(copy.metaDescription).toContain('has not published a date for Diwali in 2027');
    expect(buildFestivalCityCopy(input).metaTitle).toBe('Diwali 2026 in Toronto (GTA): Date & Sunrise | Shoonaya');
  });

  it('gives no date and labels the timings as today when none is published', () => {
    const copy = buildFestivalCityCopy({ ...input, festivalDate: null });
    expect(allText(copy)).not.toMatch(/\d{1,2} (January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d/);
    expect(copy.overview[0]).toContain('has not published a date for Diwali in 2026');
    expect(copy.sunriseLabel).toBe('Local sunrise today');
    expect(copy.sunsetLabel).toBe('Local sunset today');
    expect(allText(copy)).not.toMatch(UNSUPPORTED);
  });

  it('shows reviewed significance verbatim, and nothing for a festival whose text is not reviewed', () => {
    const about = festivalCityAbout('nirjala-ekadashi');
    expect(about?.significance).toBe(resolveFestivalText(lookupFestivalData('nirjala-ekadashi')!.significance));
    expect(about?.href).toBe('/festival/nirjala-ekadashi');
    // Shani Jayanti's card is held for want of a book, so it is a real card whose text is not reviewed.
    expect(lookupFestivalData('shani-jayanti')).toBeTruthy();
    expect(festivalCityAbout('shani-jayanti')).toBeNull();
    expect(festivalCityAbout('no-such-festival')).toBeNull();
  });

  it('links nothing for a festival whose rituals are still under review, even with reviewed significance', () => {
    const festival = lookupFestivalData('nirjala-ekadashi')!;
    expect(festivalCityAboutFrom(festival)).not.toBeNull();
    const unpublished = { ...festival, rituals: { ...festival.rituals, status: 'pending_source' } } as typeof festival;
    expect(festivalCityAboutFrom(unpublished)).toBeNull();
  });

  it('is what the city page shows: no model-written text', () => {
    const page = readFileSync('src/app/(marketing)/festivals/[slug]/[city]/page.tsx', 'utf8');
    expect(page).toContain('buildFestivalCityCopy(');
    expect(page).toContain('festivalCityAbout(');
    expect(page).not.toContain('generateFestivalSeoCampaign');
    expect(page).not.toContain('campaign.');
    expect(page).not.toMatch(UNSUPPORTED);
  });
});
