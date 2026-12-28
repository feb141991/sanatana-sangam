import { describe, expect, it } from 'vitest';
import festivalContent from '../../../packages/dharma-rules/src/festivals/festival-content.json';

// 2026-12-28: fourteen Ekadashi cards credited a chapter of the Padma Purana while their text named another Purana
// (Bhavishya, Brahmanda, Skanda, Varaha, Brahma, Brahmavaivarta, Bhavishyottara). None of those chapters names the
// other book. A card that names a Purana in approved text credits that Purana on the same field.
// (docs/content-reviews/card-approval-2026-12-28.md)

const PURANAS: Record<string, { en: string; hi: string[] }> = {
  Padma: { en: 'Padma', hi: ['पद्म'] },
  Bhavishya: { en: 'Bhavishya', hi: ['भविष्य'] },
  Bhavishyottara: { en: 'Bhavishyottara', hi: ['भविष्योत्तर'] },
  Brahmanda: { en: 'Brahmanda', hi: ['ब्रह्मांड', 'ब्रह्माण्ड'] },
  Skanda: { en: 'Skanda', hi: ['स्कंद', 'स्कन्द'] },
  Varaha: { en: 'Varaha', hi: ['वराह'] },
  Brahmavaivarta: { en: 'Brahma[ -]?vaivarta', hi: ['ब्रह्मवैवर्त', 'ब्रह्म वैवर्त'] },
  Brahma: { en: 'Brahma', hi: ['ब्रह्म'] },
  Bhagavata: { en: 'Bhagavata', hi: ['भागवत'] },
  Vishnu: { en: 'Vishnu', hi: ['विष्णु'] },
  Shiva: { en: 'Shiva', hi: ['शिव'] },
  Narada: { en: 'Narada', hi: ['नारद'] },
  Matsya: { en: 'Matsya', hi: ['मत्स्य'] },
  Kurma: { en: 'Kurma', hi: ['कूर्म'] },
  Markandeya: { en: 'Markandeya', hi: ['मार्कंडेय', 'मार्कण्डेय'] },
  Agni: { en: 'Agni', hi: ['अग्नि'] },
  Linga: { en: 'Linga', hi: ['लिंग'] },
  Garuda: { en: 'Garuda', hi: ['गरुड़', 'गरुड'] },
  Vamana: { en: 'Vamana', hi: ['वामन'] },
};

/** The Puranas a line names as books ("the Padma Purana", "पद्म पुराण"), not the deities or sages of the same name. */
function puranasNamed(line: string): string[] {
  return Object.entries(PURANAS)
    .filter(([, forms]) =>
      new RegExp(`\\b${forms.en}\\s+Pur[aā][nṇ]a`, 'i').test(line)
      || forms.hi.some((word) => new RegExp(`(?<![\\u0900-\\u097F])${word}\\s*पुराण`).test(line)))
    .map(([name]) => name);
}

type Field = {
  status?: string;
  value?: Record<string, string | string[]>;
  sourceRefs?: { sourceName?: string; textName?: string; pageOrSection?: string }[];
};
type Card = { definitionKey: string } & Record<string, unknown>;

// A Purana read only as another book quotes it is credited where the locator says so: "quoting the Skanda Purana".
// Any other mention in a locator is not a credit.
const QUOTED = /quoting the (?:\w+[ -])?\w+ Pur[aā][nṇ]a/gi;

const FIELDS = ['name', 'tagline', 'significance', 'rituals', 'dos', 'donts', 'pujaItems'];

function uncredited(cards: Card[]): string[] {
  const found = new Set<string>();
  for (const card of cards) {
    for (const name of FIELDS) {
      const field = card[name] as Field | undefined;
      if (!field?.value || field.status !== 'council_reviewed_editorial') continue;
      const credited = new Set(
        (field.sourceRefs ?? []).flatMap((ref) =>
          puranasNamed([ref.sourceName, ref.textName, ...(ref.pageOrSection?.match(QUOTED) ?? [])].join(' | '))),
      );
      for (const line of Object.values(field.value).flat()) {
        for (const purana of puranasNamed(line)) {
          if (!credited.has(purana)) found.add(`${card.definitionKey}.${name}: ${purana}`);
        }
      }
    }
  }
  return [...found];
}

// Named but not credited, and not yet checked against a source. This list may only shrink.
const NOT_YET_CHECKED: string[] = [];

describe('the Puranas named on the festival cards', () => {
  it('are credited on the field that names them', () => {
    expect(uncredited(festivalContent.festivals as unknown as Card[])).toEqual(NOT_YET_CHECKED);
  });

  it('counts a book credited as quoted in another, and no other mention in a locator', () => {
    const card = (pageOrSection: string): Card => ({
      definitionKey: 'x',
      significance: {
        status: 'council_reviewed_editorial',
        value: { en: 'The Skanda Purana says' },
        sourceRefs: [{ sourceName: 'Nirnayasindhu', pageOrSection }],
      },
    });
    expect(uncredited([card('Ashadha, quoting the Skanda Purana')])).toEqual([]);
    expect(uncredited([card('Ashadha, not found in the Skanda Purana')])).toEqual(['x.significance: Skanda']);
  });

  it('catches a book named over another book’s credit, in either language', () => {
    const card = (en: string, hi: string): Card => ({
      definitionKey: 'x',
      significance: {
        status: 'council_reviewed_editorial',
        value: { en, hi },
        sourceRefs: [{ sourceName: 'Padma Purana, Uttara Khanda' }],
      },
    });
    expect(uncredited([card('In the Bhavishya Purana, Mura ...', 'भविष्योत्तर पुराण के अनुसार')]))
      .toEqual(['x.significance: Bhavishya', 'x.significance: Bhavishyottara']);
    expect(uncredited([card('The Brahma Vaivarta Purana says', 'पद्म पुराण के अनुसार')]))
      .toEqual(['x.significance: Brahmavaivarta']);
    expect(uncredited([card('In the Padma Purana, Lord Vishnu tells Narada', 'पद्म पुराण में भगवान विष्णु')])).toEqual([]);
  });
});
