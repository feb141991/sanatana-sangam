import { isEditorialFieldDisplayable, type FestivalContent } from '@/lib/festival-data';
import type { LocalizedEditorialField } from '../../contracts/observance-series-contract';

/**
 * A published story is a second copy of a festival's text, with its own approval. That approval does not clear what the
 * card has withheld, and it does not outrank card text approved over the story (`replacesStory`). The app's festival
 * page applies this field by field (Native `lib/festival-content-helpers.ts`; keep the two in step). Home's story card
 * prints the story itself, so the server has to apply it before sending one.
 */
export interface StoryCopy {
  teaser?: string | null;
  origin?: string | null;
  significance?: string | null;
  rituals?: unknown;
  verse?: unknown;
}

/** `serve: false` means no card at all; otherwise `rituals` and `verse` say whether those two may be sent with it. */
export type StoryGate = { serve: false } | { serve: true; rituals: boolean; verse: boolean };

type CardField = LocalizedEditorialField<{ en: string | string[]; hi?: string | string[]; pa?: string | string[] }> & {
  replacesStory?: boolean;
};

const tidy = (line: string) => line.replace(/\s+/g, ' ').trim();

/** Every line, in every language, of a card field the card has not cleared (withheld, or a translation still pending). */
function withheldLines(field: CardField | undefined): Set<string> {
  if (!field) return new Set();
  const displayable = isEditorialFieldDisplayable(field);
  return new Set(
    (['en', 'hi', 'pa'] as const)
      .filter((lang) => !displayable || field.translationStatus?.[lang] === 'pending')
      .flatMap((lang) => field.value[lang] ?? [])
      .map(tidy),
  );
}

const strings = (values: unknown[]): string[] => values.filter((value): value is string => typeof value === 'string' && value !== '');

const repeats = (field: CardField | undefined, lines: string[]): boolean => {
  const withheld = withheldLines(field);
  return lines.some((line) => withheld.has(tidy(line)));
};

const replaced = (field: CardField | undefined): boolean => Boolean(field?.replacesStory && isEditorialFieldDisplayable(field));

function repeatsMantra(mantra: FestivalContent['mantra'], verses: unknown[]): boolean {
  if (!mantra) return false;
  if (replaced(mantra.translation)) return true;
  const withheld = withheldLines(mantra.translation);
  const cleared = isEditorialFieldDisplayable(mantra.translation);
  if (!cleared) {
    withheld.add(tidy(mantra.sanskrit));
    withheld.add(tidy(mantra.transliteration));
  }
  return verses.some((verse) => {
    if (!verse || typeof verse !== 'object') return false;
    const { original, transliteration, translation } = verse as Record<string, unknown>;
    // A cleared translation clears the original and transliteration with it; only a pending language can still be copied.
    return strings(cleared ? [translation] : [original, transliteration, translation]).some((line) => withheld.has(tidy(line)));
  });
}

/**
 * `copies` is every language of the story, because a Hindi story can copy a withheld English line. The origin is checked
 * against the card's significance: published stories carry the same paragraph in both.
 */
export function gatePublishedStory(card: FestivalContent | null, copies: StoryCopy[]): StoryGate {
  if (!card) return { serve: true, rituals: true, verse: true };

  const teasers = strings(copies.map((copy) => copy.teaser));
  const narratives = strings(copies.flatMap((copy) => [copy.significance, copy.origin]));
  if (
    replaced(card.tagline) || repeats(card.tagline, teasers)
    || replaced(card.significance) || repeats(card.significance, narratives)
  ) {
    return { serve: false };
  }

  const ritualLines = strings(copies.flatMap((copy) => (Array.isArray(copy.rituals) ? copy.rituals : [])));
  return {
    serve: true,
    rituals: !repeats(card.rituals, ritualLines),
    verse: !repeatsMantra(card.mantra, copies.map((copy) => copy.verse)),
  };
}
