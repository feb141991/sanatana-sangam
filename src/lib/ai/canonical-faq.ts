/**
 * Small, source-checked Shoonaya explanations, not verbatim scripture or council
 * rulings. Exact questions only: broader and contextual requests need retrieval.
 * Source checking here does not certify every draft formerly in this catalogue.
 */
export interface CanonicalFaqEntry {
  id: string;
  tradition: 'hindu' | 'sikh' | 'jain' | 'buddhist' | 'all';
  publicationStatus: 'source_checked' | 'withheld';
  contentKind: 'curated_summary';
  questionEn: string;
  questionHi: string;
  aliases?: string[];
  answerEn: string;
  answerHi: string;
  sources: string[];
  reviewNote?: string;
}

const withheld = (
  id: string,
  tradition: CanonicalFaqEntry['tradition'],
  questionEn: string,
  questionHi: string,
  reviewNote: string,
): CanonicalFaqEntry => ({
  id, tradition, questionEn, questionHi, reviewNote,
  publicationStatus: 'withheld', contentKind: 'curated_summary',
  answerEn: '', answerHi: '', sources: [],
});

export const CANONICAL_FAQS: CanonicalFaqEntry[] = [
  {
    id: 'ekadashi-rules', tradition: 'hindu', publicationStatus: 'source_checked', contentKind: 'curated_summary',
    questionEn: 'What are the core fasting rules for Ekadashi?',
    questionHi: 'एकादशी व्रत के मुख्य नियम क्या हैं?',
    aliases: ['What are the fasting rules for Ekadashi?', 'एकादशी व्रत के नियम क्या हैं?'],
    answerEn: 'In the Vaishnava guidance described by ISKCON Bangalore, Ekadashi observance avoids grains and pulses and makes time for remembrance of Vishnu or Krishna. Permitted non-grain foods, fruit, milk or water are options according to the practitioner’s capacity and tradition; a waterless fast should not be assumed for everyone. The fast is broken the following morning after sunrise. Use the calendar’s location- and tradition-qualified parana window and your sampradaya’s guidance for the actual observance. This general explanation does not calculate a date or a personal fasting plan.',
    answerHi: 'इस्कॉन बेंगलुरु द्वारा वर्णित वैष्णव परंपरा में एकादशी पर अनाज और दालों से परहेज करते हुए विष्णु या कृष्ण के स्मरण के लिए समय दिया जाता है। अपनी क्षमता और परंपरा के अनुसार अनुमत अनाज-रहित भोजन, फल, दूध या जल विकल्प हो सकते हैं; निर्जला व्रत सबके लिए अनिवार्य नहीं माना जाना चाहिए। व्रत अगली सुबह सूर्योदय के बाद खोला जाता है। वास्तविक पालन के लिए अपनी जगह और परंपरा के अनुसार कैलेंडर की पारणा अवधि तथा अपनी संप्रदाय का मार्गदर्शन देखें। यह सामान्य परिचय कोई तिथि या व्यक्तिगत उपवास-योजना निर्धारित नहीं करता।',
    sources: ['https://www.iskconbangalore.org/blog/ekadashi/'],
    reviewNote: 'Source-checked 2026-12-04. Replaces the contradictory before-Hari-Vasara instruction; no universal parana instant is asserted.',
  },
  withheld('brahma-muhurta', 'hindu', 'What is Brahma Muhurta and why is it sacred?', 'ब्रह्म मुहूर्त क्या है और इसका क्या महत्व है?',
    'Exact timing and unit claims need source review. The old draft incorrectly equated 96 minutes with two ghatikas.'),
  withheld('gayatri-mantra-timing', 'hindu', 'When should the Gayatri Mantra be chanted?', 'गायत्री मंत्र का जप कब और कैसे करना चाहिए?',
    'Direction, count and eligibility claims require exact references and sampradaya scope.'),
  withheld('tulsi-water-prana-tyag', 'hindu', 'Why are Ganga Jal and Tulsi placed in the mouth during a person’s final moments?', 'प्राण त्याग के समय मुख में गंगाजल और तुलसी क्यों दी जाती है?',
    'Unsupported end-of-life physical-benefit advice removed. Ritual and clinical review are required.'),
  withheld('mool-mantar-meaning', 'sikh', 'What is the Mool Mantar and what does it mean?', 'मूल मंतर क्या है और इसका क्या अर्थ है?',
    'Exact source and translation provenance must be checked before publication; no Punjabi explanation is available here.'),
  {
    id: 'navkar-mantra-meaning', tradition: 'jain', publicationStatus: 'source_checked', contentKind: 'curated_summary',
    questionEn: 'What is the Navkar Mantra and what does it mean?',
    questionHi: 'णमोकार मंत्र का क्या अर्थ है?',
    aliases: ['What does the Navkar Mantra mean?', 'What does the Namokar Mantra mean?'],
    answerEn: 'The Navkar or Namokar Mantra is a Jain prayer of respect for the five revered categories, often called the Pancha Parameshthi: Arihantas, Siddhas, Acharyas, Upadhyayas, and Sadhus and Sadhvis. Its salutations honour enlightened beings, liberated souls, leaders of the monastic community, teachers, and renunciants. The prayer honours their spiritual qualities rather than naming one individual. This is a short explanatory summary, not a translation of the full prayer or a promise of a particular result.',
    answerHi: 'नवकार या णमोकार मंत्र जैन परंपरा की प्रार्थना है, जिसमें पंच परमेष्ठी का आदर किया जाता है: अरिहंत, सिद्ध, आचार्य, उपाध्याय और साधु-साध्वी। इसमें ज्ञानप्राप्त महापुरुषों, मुक्त आत्माओं, संघ के आचार्यों, शिक्षकों तथा संयमी साधकों को नमस्कार किया जाता है। किसी एक व्यक्ति का नाम लेने के बजाय उनके आध्यात्मिक गुणों का सम्मान किया जाता है। यह संक्षिप्त व्याख्या है, पूरी प्रार्थना का अनुवाद या किसी विशेष फल का आश्वासन नहीं।',
    sources: ['https://www.jaina.org/page/NamokarMantra'],
    reviewNote: 'Source-checked against JAINA prayer explanation, 2026-12-04. Shoonaya paraphrase, not verbatim scripture.',
  },
  withheld('pradosh-vrat-timing', 'hindu', 'When is Pradosh Vrat and how should it be performed?', 'प्रदोष व्रत कब होता है और इसकी पूजा विधि क्या है?',
    'Exact ritual window and procedural claims require source and sampradaya review; no fixed 45-minute window is asserted.'),
];

function normalizedQuestion(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(/[?？।]+$/u, '').replace(/\s+/gu, ' ').trim();
}

export function findCanonicalFaqMatch(query: string, languageHint: string = 'en', tradition?: string | null): {
  found: boolean;
  entry?: CanonicalFaqEntry;
  answerText?: string;
  sources?: string[];
} {
  if (!['en', 'hi'].includes(languageHint) || !tradition) return { found: false };
  const normalized = normalizedQuestion(query);
  const entry = CANONICAL_FAQS.find((candidate) =>
    candidate.publicationStatus === 'source_checked'
    && (candidate.tradition === tradition || candidate.tradition === 'all')
    && [candidate.questionEn, candidate.questionHi, ...(candidate.aliases ?? [])].some((question) => normalizedQuestion(question) === normalized),
  );
  if (!entry) return { found: false };
  const answer = languageHint === 'hi' ? entry.answerHi : entry.answerEn;
  const label = languageHint === 'hi' ? 'शून्य की स्रोत-आधारित संक्षिप्त व्याख्या' : 'Shoonaya-curated, source-based explanation';
  return { found: true, entry, answerText: `${label}\n\n${answer}\n\n${languageHint === 'hi' ? 'स्रोत' : 'Sources'}:\n${entry.sources.join('\n')}`, sources: entry.sources };
}
