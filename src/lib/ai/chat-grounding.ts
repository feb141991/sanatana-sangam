import {
  dharamVeerRetriever,
  festivalRulesRetriever,
  retrievePathshalaContext,
  type RetrievalChunk,
} from '@/lib/ai/retrieval';
import { hasPendingSourceContent } from '@sangam/pramana-serve';

// Common English function words filtered out when extracting topical tokens
const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'this', 'that', 'these', 'those', 'it', 'its', 'of', 'in', 'on', 'at',
  'to', 'for', 'and', 'or', 'but', 'not', 'no', 'do', 'does', 'did',
  'what', 'why', 'how', 'when', 'where', 'who', 'which', 'with', 'by',
  'from', 'as', 'if', 'so', 'than', 'then', 'there', 'here', 'i', 'you',
  'he', 'she', 'we', 'they', 'my', 'your', 'his', 'her', 'our', 'their',
  'about', 'into', 'over', 'under', 'again', 'further', 'can', 'will',
  'just', 'should', 'now', 'have', 'has', 'had', 'me', 'us', 'them',
  'tell', 'explain', 'give', 'know', 'mean', 'meaning', 'want', 'please',
  'hello', 'hi', 'hey', 'say', 'says', 'said',
]);

const FIGURE_ALIASES: Record<string, string> = {
  'shivaji': 'chhatrapati-shivaji',
  'chhatrapati shivaji': 'chhatrapati-shivaji',
  'chhatrapati': 'chhatrapati-shivaji',
  'rani lakshmibai': 'rani-lakshmibai',
  'rani laxmibai': 'rani-lakshmibai',
  'lakshmibai': 'rani-lakshmibai',
  'laxmibai': 'rani-lakshmibai',
  'jhansi': 'rani-lakshmibai',
  'guru gobind singh': 'guru-gobind-singh',
  'guru nanak': 'guru-nanak-dev',
  'guru tegh bahadur': 'guru-tegh-bahadur',
  'guru arjan dev': 'guru-arjan-dev',
  'bhishma': 'bhishma',
  'chanakya': 'chanakya',
  'kautilya': 'chanakya',
  'ashoka': 'emperor-ashoka',
  'emperor ashoka': 'emperor-ashoka',
  'lord mahavira': 'lord-mahavira',
  'mahavira': 'lord-mahavira',
  'mahavir': 'lord-mahavira',
  'siddhartha gautama': 'siddhartha-gautama',
  'gautama buddha': 'siddhartha-gautama',
  'swami vivekananda': 'swami-vivekananda',
  'vivekananda': 'swami-vivekananda',
  'ramakrishna': 'ramakrishna',
  'sri ramakrishna': 'ramakrishna',
  'tulsidas': 'tulsidas',
  'goswami tulsidas': 'tulsidas',
  'sant kabir': 'kabir',
  'kabir': 'kabir',
  'tukaram': 'tukaram',
  'sant tukaram': 'tukaram',
  'ramanujacharya': 'ramanujacharya',
  'ramanuja': 'ramanujacharya',
  'maharana pratap': 'maharana-pratap',
  'harishchandra': 'harishchandra',
  'raja harishchandra': 'harishchandra',
  'prahlad': 'prahlad',
  'bhakta prahlad': 'prahlad',
  'prahlada': 'prahlad',
  'dhruv': 'dhruv',
  'dhruva': 'dhruv',
  'bhakta dhruva': 'dhruv',
  'hanuman': 'hanuman',
  'bodhidharma': 'bodhidharma',
  'parshvanatha': 'parshvanatha',
  'rishabhanatha': 'rishabhanatha',
  'sanghamitra': 'sanghamitra',
  'sariputta': 'sariputta',
  'moggallana': 'moggallana',
  'milinda': 'milinda',
  'xuanzang': 'xuanzang',
  'shabari': 'shabari',
};

const FESTIVAL_TERMS = [
  'ekadashi', 'diwali', 'deepavali', 'holi', 'navratri', 'karva chauth',
  'shivratri', 'mahashivratri', 'amavasya', 'purnima', 'janmashtami',
  'raksha bandhan', 'dussehra', 'vijayadashami', 'chhath', 'chath',
  'vrat', 'fasting rule', 'tithi', 'muhurta', 'parana', 'sankranti',
  'makar sankranti', 'guru purnima', 'hanuman jayanti', 'ram navami',
];

const DHARMIC_CONCEPTS = new Set([
  'gita', 'bhagavad', 'upanishad', 'upanishads', 'veda', 'vedas', 'vedanta', 'ramayana',
  'mahabharata', 'dhammapada', 'sutra', 'sutras', 'purana', 'puranas', 'shastra', 'scripture',
  'krishna', 'arjuna', 'shiva', 'vishnu', 'brahma', 'devi', 'durga', 'kali', 'lakshmi',
  'saraswati', 'ganesha', 'hanuman', 'rama', 'sita', 'radha', 'narayana', 'ishvara', 'bhagavan',
  'karma', 'dharma', 'adharma', 'moksha', 'mukti', 'atman', 'brahman', 'bhakti', 'jnana', 'gyan',
  'yoga', 'yogi', 'maya', 'samsara', 'rebirth', 'reincarnation', 'meditation', 'dhyan', 'dhyana',
  'samadhi', 'detachment', 'vairagya', 'renunciation', 'tyaga', 'duty', 'swadharma', 'soul',
  'death', 'grief', 'desire', 'kama', 'anger', 'angry', 'krodha', 'greed', 'lobha', 'ego', 'ahankara',
  'mind', 'wavering', 'restless', 'manas', 'buddhi', 'senses', 'indriyas', 'gunas', 'sattva', 'rajas', 'tamas',
  'purusha', 'prakriti', 'surrender', 'sharanagati', 'ahimsa', 'satya', 'truth', 'compassion',
  'karuna', 'peace', 'shanti', 'seva', 'simran', 'jap', 'japa', 'mantra', 'om', 'aum',
  'guru', 'shishya', 'parampara', 'sampradaya', 'advaita', 'dvaita', 'vishishtadvaita',
  'tirthankara', 'jain', 'jainism', 'sikh', 'sikhism', 'gurbani', 'buddha', 'buddhism', 'dhamma',
  'nirvana', 'eightfold', 'sangha', 'waheguru', 'hukam', 'naam', 'katha', 'vrat', 'upavas', 'puja', 'fasting', 'festival'
]);

const GITA_TERMS = ['bhagavad gita', 'bhagavad', 'gita'];
const UPANISHAD_TERMS = [
  'upanishad', 'upanishads', 'vedanta', 'mandukya', 'katha upanishad', 'nachiketa',
  'isha upanishad', 'ishavasya', 'kena upanishad', 'mundaka', 'prashna upanishad',
  'chandogya', 'brihadaranyaka', 'aitareya', 'taittiriya', 'shvetashvatara', 'svetasvatara',
];
// The kandas of the Ramayana, as the repo's own content spells them: "Bal Kanda"
// (not "Bala") is the commonest, "Kand" and joined forms ("Sunderkand") are routine
// in Hindi usage, and slugs are hyphenated.
const RAMAYANA_KANDA_STEMS = [
  'bala', 'bal', 'ayodhya', 'aranya', 'kishkindha', 'kishkinda', 'sundara', 'sundar',
  'sunder', 'yuddha', 'yudh', 'lanka', 'uttara', 'uttar',
];
const RAMAYANA_TERMS = [
  'ramayana', 'valmiki',
  ...RAMAYANA_KANDA_STEMS.flatMap((stem) =>
    ['kanda', 'kand'].flatMap((suffix) => [' ', '-', ''].map((joiner) => `${stem}${joiner}${suffix}`))
  ),
];
// Titles come from src/lib/data/sikh-nitnem-banis.ts. Bare "jaap", "chaupai" and
// "sohila" are deliberately absent: they are common words and names on their own.
const SIKH_SCRIPTURE_TERMS = [
  'gurbani', 'guru granth', 'japji', 'rehras', 'rehraas', 'rahras', 'jaap sahib',
  'tav prasad', 'tav-prasad', 'chaupai sahib', 'anand sahib', 'kirtan sohila',
  'waheguru', 'shabad',
];
const BUDDHIST_SCRIPTURE_TERMS = [
  'buddha', 'buddhism', 'dhamma', 'dhammapada', 'eightfold', 'nirvana',
];
const JAIN_SCRIPTURE_TERMS = [
  'jain', 'jainism', 'tirthankara', 'tattvartha', 'saman suttam', 'anekantavada',
  'navkar', 'namokar',
];
const PANCHATANTRA_TERMS = [
  'panchatantra', 'panchtantra', 'vishnu sharma', 'panchatantra fable', 'hitopadesha',
];
const KABIR_TERMS = [
  'kabir', 'sant kabir', 'kabir dohe', 'bijak',
];
const TIRUKKURAL_TERMS = [
  'tirukkural', 'thirukkural', 'kural', 'tiruvalluvar', 'thiruvalluvar',
];
const SHANTI_PARVA_TERMS = [
  'shanti parva', 'shantiparva', 'bhisma stuti',
];
const SHAIVA_KASHMIR_TERMS = [
  'shiva sutras', 'shiva sutra', 'kashmir shaivism', 'vasugupta', 'spanda karika',
];
const PRABANDHAM_TERMS = [
  'divya prabandham', 'prabandham', 'alvars', 'alvar',
];
const TIRUVACHAKAM_TERMS = [
  'tiruvachakam', 'thiruvachakam', 'manikkavasagar',
];
const DASAM_GRANTH_TERMS = [
  'dasam granth', 'chandi di var', 'akal ustat', 'bachittar natak',
];
const YOGA_SUTRAS_TERMS = [
  'yoga sutras', 'yoga sutra', 'patanjali', 'chitta vritti', 'chittavritti', 'ashtanga yoga', 'yama niyama', 'pratyahara', 'kaivalya', 'kriya yoga',
];
const BHAKTI_SUTRAS_TERMS = [
  'narada bhakti sutra', 'narada bhakti sutras', 'bhakti sutra', 'bhakti sutras', 'anirvachaniya prema',
];
const JYOTISH_CLASSICS_TERMS = [
  'brihat parashara', 'parashara hora', 'hora shastra', 'bphs', 'phaladeepika', 'mantreswara',
];
const VEDIC_SUKTAS_TERMS = [
  'purusha sukta', 'nasadiya sukta', 'sri sukta', 'shri sukta', 'aditya hridaya', 'adityahridayam', 'mahamrityunjaya', 'shiva tandava', 'hanuman chalisa',
];
const DHARMASINDHU_TERMS = [
  'dharmasindhu', 'dharma sindhu', 'dharmsindhu', 'dharmasindhusara', 'kashinatha upadhyaya',
];
/** The name people type -> how the verse's own source name begins. */
const VRAT_PURANA_BOOKS: Readonly<Record<string, string>> = {
  'padma purana': 'Padma Purāṇa',
  'narada purana': 'Nārada Purāṇa',
  'bhavishya purana': 'Bhaviṣya Purāṇa',
  'skanda purana': 'Skanda Purāṇa',
  'agni purana': 'Agni Purāṇa',
};
const VRAT_PURANA_TERMS = Object.keys(VRAT_PURANA_BOOKS);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function includesTerm(text: string, term: string): boolean {
  return new RegExp(`\\b${escapeRegExp(term)}\\b`, 'i').test(text);
}

export interface ScriptureRoute {
  corpus: string;
  terms: readonly string[];
  pattern: RegExp;
}

function scriptureRoute(corpus: string, terms: readonly string[]): ScriptureRoute {
  return { corpus, terms, pattern: new RegExp(`\\b(?:${terms.map(escapeRegExp).join('|')})\\b`, 'i') };
}

/**
 * The one table that says which corpus a named scripture belongs to. Both the
 * Dharmic-intent gate and the corpus choice read it, so a text the router can
 * route can never be refused by the gate (that is how "Rehras Sahib" and
 * "Bala Kanda" used to fall through to ungrounded chat). Order matters: the first
 * family named in a message wins.
 */
export const SCRIPTURE_ROUTES: readonly ScriptureRoute[] = [
  scriptureRoute('pathshala_gita', GITA_TERMS),
  scriptureRoute('pathshala_upanishads', UPANISHAD_TERMS),
  scriptureRoute('valmiki_ramayana', RAMAYANA_TERMS),
  scriptureRoute('sikh_gurbani', SIKH_SCRIPTURE_TERMS),
  scriptureRoute('buddhist_dhamma', BUDDHIST_SCRIPTURE_TERMS),
  scriptureRoute('jain_dharma', JAIN_SCRIPTURE_TERMS),
  scriptureRoute('bhakti_panchatantra', PANCHATANTRA_TERMS),
  scriptureRoute('sant_kabir', KABIR_TERMS),
  scriptureRoute('tamil_tirukkural', TIRUKKURAL_TERMS),
  scriptureRoute('mahabharata_shanti', SHANTI_PARVA_TERMS),
  scriptureRoute('shaiva_kashmir', SHAIVA_KASHMIR_TERMS),
  scriptureRoute('tamil_prabandham', PRABANDHAM_TERMS),
  scriptureRoute('tamil_tiruvachakam', TIRUVACHAKAM_TERMS),
  scriptureRoute('sikh_dasam_granth', DASAM_GRANTH_TERMS),
  scriptureRoute('yoga_sutras', YOGA_SUTRAS_TERMS),
  scriptureRoute('bhakti_sutras', BHAKTI_SUTRAS_TERMS),
  scriptureRoute('jyotish_classics', JYOTISH_CLASSICS_TERMS),
  scriptureRoute('vedic_suktas_stotras', VEDIC_SUKTAS_TERMS),
  scriptureRoute('dharmasindhu', DHARMASINDHU_TERMS),
  scriptureRoute('vrat_purana_verses', VRAT_PURANA_TERMS),
];

/**
 * Corpora recognised by name but with no source-audited passages yet. For these the
 * fail-closed "coverage unavailable" notice must be what the model receives, so no
 * other grounding path (a hero's biography, say) may answer in its place.
 */
const WITHHELD_CORPORA: ReadonlySet<string> = new Set([]);

/** The corpus of the first scripture family named in the text, or null if none is. */
export function findNamedScriptureCorpus(text: string): string | null {
  return SCRIPTURE_ROUTES.find((route) => route.pattern.test(text))?.corpus ?? null;
}

const NARRATIVE_REQUEST = /\b(?:katha|kahani|story|stories|satyanarayan)\b/i;

/**
 * Sources whose passages nobody outside Shoonaya has checked, or that are only a selection. The model is told
 * so, because the generic instruction calls every passage part of "the approved corpus".
 */
const SELECTED_PASSAGE_NOTES: Readonly<Record<string, string>> = {
  dharmasindhu: 'The whole book was read, but many passages are shortened. The English is Shoonaya\'s own translation and has not been checked by a pandit: say so once, briefly. Passages on caste, widow-burning, restrictions on women, sacrifice and health advice are held back for review: if asked about these, say that they are not available here, never that the book is silent. Cite the passages as "Dharmasindhu, part 1", "part 2" or "part 3" (the first number of the label), never by the label itself. They are general rules: do not work out a date from them, and do not say that the calendar\'s date is wrong. Say that local and family custom can differ. If the passages do not answer the question, say so.',
  vrat_purana_verses: 'These are single verses, not whole chapters. The English has not been checked by a pandit. Cite the book, chapter and verse given in the source name, never the label after it. If the verses do not answer the question, say so.',
};

/**
 * How many passages the model is shown, where three are too few. The Dharmasindhu has 1,616 short passages and often
 * several on one rite. On 52 questions the right one was among the first three for 43 and the first six for 50 (2026-12-27).
 */
const PASSAGES_SHOWN: Readonly<Record<string, number>> = { dharmasindhu: 6 };

/**
 * Subjects whose Dharmasindhu passages are held back for a reviewer (founder's decision, 2026-12-26). A question on one
 * gets this notice and no passages: the closest open ones are about something else and would read as the book's answer.
 */
const DHARMASINDHU_HELD_SUBJECTS = new RegExp([
  'sati|castes?|varnas?|shudras?|sudras?|chandalas?|dalits?|untouchab\\w*|menstru\\w*|rajaswala|rajasvala',
  'periods|(?:her|my|monthly) period',
  'widows? (?:burn\\w*|remarr\\w*|marr\\w*|tonsure)|widow remarriage|burn\\w* (?:a |the )?widows?',
  '(?:animal|human|goat|buffalo) sacrifices?|child marriages?|suicide|slaves?|slavery|lepers?|leprosy',
].map((part) => `\\b(?:${part})\\b`).join('|'), 'i');

const DHARMASINDHU_NOT_AVAILABLE = [
  '=== DHARMASINDHU: NO PASSAGE AVAILABLE ===',
  'Shoonaya has no reviewed Dharmasindhu passage to show for this question. Say that plainly and briefly.',
  'Do not say what the Dharmasindhu rules on this from memory, do not quote it, and do not say that the book is silent.',
  'You may still answer the person with care in your own words, making clear that it does not come from this book, and suggest a trusted pandit or elder. Any safety guidance above still comes first.',
].join('\n');

function includesAnyTerm(text: string, terms: readonly string[]): boolean {
  return terms.some((term) => includesTerm(text, term));
}

/**
 * Minimum dense cosine for grounding a question that names no Dharmic concept. Measured on
 * the Gita index (MiniLM, `scripts/eval_retrieval_quality.ts` corpus): 30 everyday and
 * borderline life questions ("what should I eat for breakfast", "I feel anxious about my
 * exams") score at most 0.40 (median 0.19), while scripture questions the word list used
 * to refuse have a median of 0.50. At 0.50 none of the 30 controls is admitted (0.10 clear
 * of the highest) and 12 of 22 blocked questions are, with the right verse among the three
 * shown for 10 of them. Raise it to be stricter; do not lower it below ~0.45.
 */
const UNPROMPTED_GROUNDING_MIN_SCORE = 0.5;

/**
 * The question as the dense retriever should read it: the whole sentence, minus the
 * scripture's own name. "in the Gita" already routed the question to the Gita corpus, and no
 * verse's meaning contains it, so to an embedding of the verse alone it is pure noise
 * (it pushed 6.26 from rank 1 to 14 for "what does Krishna say about the wavering mind in the
 * Gita?"). Falls back to the original when nothing meaningful would be left.
 */
export function toDenseQuery(message: string): string {
  const stripped = message
    .replace(/\b(?:in\s+)?(?:the\s+)?(?:bhagavad\s+gita|bhagavad|gita)\b/gi, ' ')
    .replace(/\b(?:what\s+does\s+|according\s+to\s+|in\s+)?(?:the\s+)?dharma?\s?sindhu(?:sara)?(?:\s+says?(?:\s+about)?)?\b\s*[:,]?/gi, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([?.!,])/g, '$1')
    .trim();
  return extractMeaningfulTokens(stripped).length >= 1 ? stripped : message;
}

export interface ChatGroundingResult {
  isGrounded: boolean;
  corpus: string | null;
  documents: RetrievalChunk[];
  groundingPromptText: string | null;
}

/**
 * Extracts non-stopword tokens of length > 2
 */
export function extractMeaningfulTokens(text: string): string[] {
  const words = (text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+(?:\.[a-z0-9\u0900-\u097f]+)*/g) || []);
  return words.filter((w) => !STOPWORDS.has(w) && (w.length > 2 || w === 'om'));
}

/**
 * Checks if a query is directly targeting a known Dharm Veer figure
 */
export function matchDharmVeerFigure(text: string): string | null {
  const lower = text.toLowerCase();
  const aliases = Object.keys(FIGURE_ALIASES).sort((a, b) => b.length - a.length);
  for (const alias of aliases) {
    const pattern = new RegExp(`\\b${alias}\\b`, 'i');
    if (pattern.test(lower)) {
      return FIGURE_ALIASES[alias];
    }
  }
  return null;
}

/**
 * Checks if a query is asking about festival/vrat rules or calendar reasons
 */
/**
 * Checks if a query is asking for a narrative katha or puranic story
 */
export function isKathaQuery(text: string): boolean {
  return includesAnyTerm(text, [
    'katha', 'vrat katha', 'satyanarayan', 'purana', 'puranic', 'prahlada',
    'dhruva', 'gajendra', 'sudama', 'veervati', 'mahishasura mardini',
  ]);
}

export function isFestivalRuleQuery(text: string): boolean {
  return includesAnyTerm(text, FESTIVAL_TERMS);
}

/**
 * Checks if a query contains Dharmic/philosophical inquiry intent
 */
export function hasDharmicIntent(text: string, meaningfulTokens: string[]): boolean {
  if (/\b(?:verse|chapter)\s+\d+(?:[.:]\d+)*\b/i.test(text)) return true;
  if (isFestivalRuleQuery(text) || isKathaQuery(text)) return true;
  // Naming a scripture is itself scriptural intent, whatever else the message holds.
  if (findNamedScriptureCorpus(text) !== null) return true;
  return meaningfulTokens.some((token) => DHARMIC_CONCEPTS.has(token));
}

function buildCorpusGroundingPrompt(targetCorpus: string, documents: RetrievalChunk[]): string {
  const passages = documents
    .map((doc) => {
      const ref = doc.metadata?.chunkId ? ` (${doc.metadata.chunkId})` : '';
      const sourceName = doc.metadata?.sourceName || 'Source';
      return `- [${sourceName}${ref}]:\n${doc.content}`;
    })
    .join('\n\n');

  // Corpus-level fallback is deliberate defense-in-depth: even if Ramayana's
  // index metadata were ever reset, this still catches it. The metadata check
  // itself is shared with context-builder.ts's Pathshala-explain builders
  // (hasPendingSourceContent) so this governance decision can't silently
  // diverge between the chat path and the explain path again.
  const hasPendingSource = hasPendingSourceContent(documents);
  const hasCuratedMaterial = targetCorpus === 'bhakti_katha' || documents.some((doc) =>
    ['curated_lesson', 'narrative'].includes(doc.metadata?.sourceClass ?? '')
  );

  if (hasPendingSource) {
    return [
      '=== SOURCE-AUDIT-PENDING STUDY MATERIAL ===',
      `The following explicitly requested Shoonaya study material (${targetCorpus}) has not yet been approved as canonical Pramana. Its source or rights audit remains pending:`,
      passages,
      '=== INSTRUCTIONS FOR DHARMA MITRA ===',
      'Use this only as clearly labelled study context. Paraphrase with attribution to Shoonaya study notes; do not present it as a verified canonical quotation or imply source approval. State that source verification is pending. Do not invent quotations or claims beyond this material.',
    ].join('\n');
  }

  if (hasCuratedMaterial) {
    return [
      '=== CURATED DEVOTIONAL STUDY MATERIAL ===',
      `The following source-cleared Shoonaya curated material (${targetCorpus}) is a devotional retelling or study lesson, not a verbatim scripture translation:`,
      passages,
      '=== INSTRUCTIONS FOR DHARMA MITRA ===',
      'Use this as a clearly labelled Shoonaya retelling or study lesson. Do not describe its wording as a direct scripture quotation. Cite the named story or traditional reference when present, and do not invent quotations or claims beyond this material.',
    ].join('\n');
  }

  const selectedNote = SELECTED_PASSAGE_NOTES[targetCorpus];
  return [
    '=== SOURCE-BACKED SCRIPTURAL PASSAGES (PRAMANA GROUNDING) ===',
    selectedNote
      ? `The following passages (${targetCorpus}) are the closest ones to this question:`
      : `The following source-backed passages from the approved corpus (${targetCorpus}) directly address this topic:`,
    passages,
    '=== INSTRUCTIONS FOR DHARMA MITRA ===',
    selectedNote
      ? `Ground your answer in these passages. ${selectedNote} Do not invent quotations outside these passages.`
      : 'Ground your answer in these passages. Cite the scripture and verse reference (for example, "[Bhagavad Gita 6.26]" or "[Isha Upanishad 1]") where helpful. Do not invent quotations outside these passages.',
  ].join('\n');
}

/**
 * Intelligently retrieves relevant Pramana passages to ground Dharma Mitra chat
 */
export async function retrieveDharmaChatGrounding(input: {
  message: string;
  tradition: string | null;
}): Promise<ChatGroundingResult> {
  const message = input.message.trim();
  if (!message) {
    return { isGrounded: false, corpus: null, documents: [], groundingPromptText: null };
  }

  const meaningfulTokens = extractMeaningfulTokens(message);
  const hasVersePattern = /\b\d+(?:[.:]\d+)+\b/.test(message);
  const namedSource = findNamedScriptureCorpus(message);
  // The Purana source holds single verses, not stories. "Tell me the Satyanarayan katha from
  // the Skanda Purana" must keep going to the stories, as it did before that source existed.
  const namedCorpus = namedSource === 'vrat_purana_verses' && NARRATIVE_REQUEST.test(message) ? null : namedSource;

  if (namedCorpus === 'dharmasindhu' && DHARMASINDHU_HELD_SUBJECTS.test(message)) {
    return { isGrounded: false, corpus: 'dharmasindhu', documents: [], groundingPromptText: DHARMASINDHU_NOT_AVAILABLE };
  }

  // 1. Check for Dharm Veer historical hero mention. A hero's name must not
  // answer in place of an explicitly named scripture the user asked about
  // ("Hanuman" in the Ramayana/Sundara Kanda): that would present a modern hero
  // biography when the user explicitly inquired about the scripture text.
  const sourceIsWithheld = namedCorpus !== null && WITHHELD_CORPORA.has(namedCorpus);
  const matchedHero = (namedCorpus !== null || sourceIsWithheld) ? null : matchDharmVeerFigure(message);
  if (matchedHero) {
    try {
      const res = await dharamVeerRetriever.retrieve({
        text: message,
        filters: { title: matchedHero },
        topK: 3,
      });

      if (res.documents && res.documents.length > 0) {
        const passages = res.documents
          .map((doc) => `- [${doc.metadata?.sourceName || 'Dharm Veer'}]: ${doc.content}`)
          .join('\n\n');

        const promptText = [
          '=== AUTHENTIC DHARMIC SOURCE PASSAGES (PRAMANA GROUNDING) ===',
          `The following verified historical/biographical records for this hero were retrieved from Shoonaya\'s Pramana repository:`,
          passages,
          '=== INSTRUCTIONS FOR DHARMA MITRA ===',
          'Ground your response in these authentic passages. Mention key facts from them naturally. Do not fabricate historical events or claims beyond approved sources.',
        ].join('\n');

        return {
          isGrounded: true,
          corpus: 'dharam_veer',
          documents: res.documents as RetrievalChunk[],
          groundingPromptText: promptText,
        };
      }
    } catch {
      // Fail closed to ungrounded standard chat
    }
  }

  // 2. Check for Festival & Vrat rule questions (when not explicitly asking for the full narrative katha)
  const kathaRequested = isKathaQuery(message);
  // Someone who names the Dharmasindhu wants what the book says, not the calendar's rule list.
  if (isFestivalRuleQuery(message) && !kathaRequested && namedCorpus !== 'dharmasindhu') {
    try {
      const res = await festivalRulesRetriever.retrieve({
        text: message,
        topK: 3,
      });

      if (res.documents && res.documents.length > 0) {
        const passages = res.documents
          .map((doc) => `- [${doc.metadata?.sourceName || 'Calendar Rules'}]: ${doc.content}`)
          .join('\n\n');

        const promptText = [
          '=== GOVERNED CALENDAR & FESTIVAL RULES (PRAMANA GROUNDING) ===',
          `The following governed rules and citations from Shoonaya\'s calendar engine apply to this question:`,
          passages,
          '=== INSTRUCTIONS FOR DHARMA MITRA ===',
          'Explain the reason or observance rule clearly using these governed passages. State the traditional citation if present. Do not guess or invent dates.',
        ].join('\n');

        return {
          isGrounded: true,
          corpus: 'calendar_festival_rules',
          documents: res.documents as RetrievalChunk[],
          groundingPromptText: promptText,
        };
      }
    } catch {
      // Fail closed to ungrounded standard chat
    }
  }

  // 3. Check for general Dharmic / scriptural intent
  // If the query is off-topic, emotional check-in, or daily life without spiritual context, do not force scripture
  if (meaningfulTokens.length === 0) {
    return { isGrounded: false, corpus: null, documents: [], groundingPromptText: null };
  }
  const hasIntent = hasDharmicIntent(message, meaningfulTokens);
  // A spiritual question can be phrased without any word on the Dharmic-concepts list
  // ("why does God take birth age after age"): on the 44-case Gita gold set the word
  // list alone stopped 22 questions before retrieval, so half of them were never grounded.
  // Rather than refuse those outright, the default dense Gita corpus gets one chance, and
  // only a confident match is accepted (UNPROMPTED_GROUNDING_MIN_SCORE, below). It is
  // never tried for a saved non-Hindu tradition (their corpora score on a different scale)
  // or for bare verse-like numbers ("app version 2.47"), which would be mistaken for a citation.
  const canProbeWithoutIntent = namedCorpus === null
    && !hasVersePattern
    && input.tradition !== 'sikh'
    && input.tradition !== 'buddhist'
    && input.tradition !== 'jain';
  if (!hasIntent && !canProbeWithoutIntent) {
    return { isGrounded: false, corpus: null, documents: [], groundingPromptText: null };
  }

  // 4. Scripture named in the current message takes precedence over a saved
  // profile tradition. Tradition is only a fallback when the user did not
  // explicitly identify a source family in this question.
  let targetCorpus = 'pathshala_gita';

  if (namedCorpus !== null) {
    targetCorpus = namedCorpus;
  } else if (kathaRequested) {
    targetCorpus = 'bhakti_katha';
  } else if (input.tradition === 'sikh') {
    targetCorpus = 'sikh_gurbani';
  } else if (input.tradition === 'buddhist') {
    targetCorpus = 'buddhist_dhamma';
  } else if (input.tradition === 'jain') {
    targetCorpus = 'jain_dharma';
  }

  // A probe that finds nothing confident must look exactly like the old gate refusing:
  // no corpus is reported for a question that was never recognised as scriptural.
  const ungroundedCorpus = hasIntent ? targetCorpus : null;
  const noPassageNotice = targetCorpus === 'dharmasindhu' ? DHARMASINDHU_NOT_AVAILABLE : null;

  try {
    const isDenseRoutedCorpus = targetCorpus === 'pathshala_gita'
      || targetCorpus === 'pathshala_upanishads'
      || targetCorpus === 'valmiki_ramayana'
      || targetCorpus === 'sikh_gurbani'
      || targetCorpus === 'buddhist_dhamma'
      || targetCorpus === 'jain_dharma'
      || targetCorpus === 'bhakti_katha'
      || targetCorpus === 'bhakti_panchatantra'
      || targetCorpus === 'sant_kabir'
      || targetCorpus === 'tamil_tirukkural'
      || targetCorpus === 'mahabharata_shanti'
      || targetCorpus === 'shaiva_kashmir'
      || targetCorpus === 'tamil_prabandham'
      || targetCorpus === 'tamil_tiruvachakam'
      || targetCorpus === 'sikh_dasam_granth'
      || targetCorpus === 'yoga_sutras'
      || targetCorpus === 'bhakti_sutras'
      || targetCorpus === 'jyotish_classics'
      || targetCorpus === 'vedic_suktas_stotras'
      || targetCorpus === 'dharmasindhu'
      || targetCorpus === 'vrat_purana_verses';
    // The sparse TF-IDF corpora match on keywords, so they get the meaningful tokens
    // (stopwords would dilute them). The dense corpora match on meaning: a sentence
    // embedding reads the whole question, and stripping it to "work worrying results"
    // costs retrieval quality (33 vs 35 of 44 gold queries found in the top 5). Verse
    // numbering is kept either way.
    const queryForSearch = hasVersePattern
      ? message
      : isDenseRoutedCorpus
        ? toDenseQuery(message)
        : (meaningfulTokens.length >= 2 ? meaningfulTokens.join(' ') : message);

    let docs = await retrievePathshalaContext({
      title: queryForSearch,
      tradition: input.tradition,
      corpus: targetCorpus,
      topK: targetCorpus === 'vrat_purana_verses' ? 100 : PASSAGES_SHOWN[targetCorpus],
    });

    // This source mixes several Puranas. A question about one of them must not be answered with a
    // verse from another; with no close verse from that book, the stories are searched as before.
    if (targetCorpus === 'vrat_purana_verses') {
      const books = VRAT_PURANA_TERMS.filter((term) => includesTerm(message, term)).map((term) => VRAT_PURANA_BOOKS[term]);
      docs = docs.filter((doc) =>
        (doc.score ?? 0) >= 0.3 && books.some((book) => doc.metadata?.sourceName?.startsWith(book)));
      if (docs.length === 0) {
        targetCorpus = 'bhakti_katha';
        docs = await retrievePathshalaContext({ title: queryForSearch, tradition: input.tradition, corpus: targetCorpus });
      }
    }

    if (!docs || docs.length === 0) {
      return { isGrounded: false, corpus: ungroundedCorpus, documents: [], groundingPromptText: noPassageNotice };
    }

    const topScore = docs[0]?.score ?? 0;
    // Relevance check: verse pattern requires 0.15+, topical text query requires
    // 0.05+ for the still-sparse corpora, 0.3+ for the now dense-routed ones.
    //
    // pathshala_gita/pathshala_upanishads were cut over to PramanaDenseEmbeddingRetriever
    // (retrieval.ts, plan step 5); every other corpus (Gurbani, Buddhist, Jain, etc.)
    // still returns sparse TF-IDF scores through retrievePathshalaContext, so the
    // 0.04 floor stays correct for them and must not be raised. Dense cosine scores
    // run on a fundamentally different scale: real-data analysis (plan step 4) found
    // off-topic negative-control queries ("capital of France", "chocolate cake
    // recipe") scoring up to ~0.21 on pure noise against both dense indexes -- well
    // above the sparse-tuned 0.04 floor, which would let noise through ungated on a
    // dense-routed corpus. 0.3 sits with a deliberate lean toward false-negative/
    // ungrounded-fallback over false-positive grounding, since this gate is what
    // allows citing scripture at all. hasVersePattern queries need no branching here:
    // PramanaDenseEmbeddingRetriever itself now detects a bare chapter.verse
    // reference and routes to the manifest/heuristic retriever before ever running a
    // dense query, so hasVersePattern's topScore is a manifest-lookup score (0.6-1.0
    // range) regardless of which corpus -- the existing 0.15 floor already covers it.
    const isRelevant = !hasIntent
      ? topScore >= UNPROMPTED_GROUNDING_MIN_SCORE
      : hasVersePattern
        ? topScore >= 0.15
        : topScore >= (isDenseRoutedCorpus ? 0.3 : 0.04);

    if (!isRelevant) {
      return { isGrounded: false, corpus: ungroundedCorpus, documents: [], groundingPromptText: noPassageNotice };
    }

    const topDocs = docs.slice(0, PASSAGES_SHOWN[targetCorpus] ?? 3);
    const promptText = buildCorpusGroundingPrompt(targetCorpus, topDocs);

    return {
      isGrounded: true,
      corpus: targetCorpus,
      documents: topDocs,
      groundingPromptText: promptText,
    };
  } catch {
    return { isGrounded: false, corpus: ungroundedCorpus, documents: [], groundingPromptText: null };
  }
}
