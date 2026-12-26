import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  SCRIPTURE_ROUTES,
  extractMeaningfulTokens,
  findNamedScriptureCorpus,
  matchDharmVeerFigure,
  isFestivalRuleQuery,
  hasDharmicIntent,
  retrieveDharmaChatGrounding,
} from './chat-grounding';

describe('chat-grounding', () => {
  describe('extractMeaningfulTokens', () => {
    it('filters out common English function stopwords', () => {
      const tokens = extractMeaningfulTokens('What does Krishna say about the mind?');
      expect(tokens).toEqual(['krishna', 'mind']);
    });

    it('returns empty array if only stopwords exist', () => {
      const tokens = extractMeaningfulTokens('What why how when where who');
      expect(tokens).toEqual([]);
    });

    it('keeps Om as a complete devotional token without matching it inside other words', () => {
      expect(extractMeaningfulTokens('What is Om?')).toContain('om');
      expect(extractMeaningfulTokens('How do I use my computer?')).toEqual(['use', 'computer']);
    });
  });

  describe('matchDharmVeerFigure', () => {
    it('matches multi-word hero names and aliases', () => {
      expect(matchDharmVeerFigure('Tell me about Rani Lakshmibai of Jhansi')).toBe('rani-lakshmibai');
      expect(matchDharmVeerFigure('Bravery of Chhatrapati Shivaji Maharaj')).toBe('chhatrapati-shivaji');
      expect(matchDharmVeerFigure('Teachings of Guru Gobind Singh')).toBe('guru-gobind-singh');
      expect(matchDharmVeerFigure('Chanakya Neeti quotes')).toBe('chanakya');
    });

    it('returns null for non-hero queries', () => {
      expect(matchDharmVeerFigure('How to practice pranayama daily?')).toBeNull();
    });
  });

  describe('isFestivalRuleQuery', () => {
    it('detects festival and vrat keywords', () => {
      expect(isFestivalRuleQuery('Why do we fast on Karva Chauth?')).toBe(true);
      expect(isFestivalRuleQuery('Significance of Ekadashi vrat')).toBe(true);
      expect(isFestivalRuleQuery('Maha Shivratri fasting rules')).toBe(true);
    });

    it('returns false for non-festival queries', () => {
      expect(isFestivalRuleQuery('What is the meaning of Om?')).toBe(false);
    });
  });

  describe('hasDharmicIntent', () => {
    it('identifies Dharmic concepts and verse patterns', () => {
      expect(hasDharmicIntent('What is Karma yoga?', ['karma', 'yoga'])).toBe(true);
      expect(hasDharmicIntent('Explain verse 2.47', ['verse'])).toBe(true);
      expect(hasDharmicIntent('Dhammapada teachings', ['dhammapada'])).toBe(true);
      expect(hasDharmicIntent('What is Om?', ['om'])).toBe(true);
    });

    it('returns false for mundane or off-topic queries', () => {
      expect(hasDharmicIntent('What should I eat for breakfast?', ['eat', 'breakfast'])).toBe(false);
      expect(hasDharmicIntent('How is the weather today?', ['weather', 'today'])).toBe(false);
      expect(hasDharmicIntent('How do I use my computer?', ['use', 'computer'])).toBe(false);
      expect(hasDharmicIntent('What is the company policy?', ['company', 'policy'])).toBe(false);
      expect(hasDharmicIntent('What changed in app version 2.47?', ['changed', 'app', 'version', '2.47'])).toBe(false);
    });
  });

  describe('retrieveDharmaChatGrounding integration', () => {
    it('grounds Gita topic query with Chapter 6 verse 26 on controlling the mind', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'What does Krishna say about the wavering mind in the Gita?',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe('pathshala_gita');
      expect(res.documents.length).toBeGreaterThan(0);
      // Within the three the model reads, not necessarily first: embedding the verse text
      // alone (retrieval.ts / build-dense-embeddings.mts) moved this one query from rank 1 to
      // a lower place in the top 3, while lifting 16 of the 67 gold queries and slipping 2.
      expect(res.documents.some((d) => d.id?.includes('6.26'))).toBe(true);
      expect(res.groundingPromptText).toContain('PRAMANA GROUNDING');
      expect(res.groundingPromptText).toContain('6.26');
    });

    it('grounds exact verse query with neighboring context', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'Explain Gita 2.47 on action without attachment',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe('pathshala_gita');
      expect(res.documents[0].id).toContain('2.47');
    });

    it('grounds Dharm Veer hero queries with authentic source passages', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'Tell me about the bravery of Rani Lakshmibai',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe('dharam_veer');
      expect(res.documents.length).toBeGreaterThanOrEqual(1);
      expect(res.documents[0].id).toContain('rani-lakshmibai');
    });

    it('grounds Festival inquiries with governed calendar rules', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'Why do we observe fasting on Karva Chauth?',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe('calendar_festival_rules');
      expect(res.documents.some((d) => d.id === 'rule_karva-chauth')).toBe(true);
    });

    it('grounds Upanishadic philosophical inquiries', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'What is the relationship between Atman and Brahman in the Upanishads?',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe('pathshala_upanishads');
      expect(res.documents.length).toBeGreaterThan(0);
    });

    it("grounds Ramayana inquiries with verified canonical passages", async () => {
      const res = await retrieveDharmaChatGrounding({
        message: "What is Rama's pledge of refuge in the Ramayana?",
        tradition: "hindu",
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe("valmiki_ramayana");
      expect(res.documents.length).toBeGreaterThan(0);
      expect(res.groundingPromptText).toContain('Valmiki Ramayana');
    });

    it("grounds Puranic Vrat Katha inquiries", async () => {
      const res = await retrieveDharmaChatGrounding({
        message: "Tell me the Karva Chauth katha of Queen Veervati",
        tradition: "hindu",
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe("bhakti_katha");
      expect(res.documents.length).toBeGreaterThan(0);
      expect(res.documents[0].id).toContain("2.12");
      expect(res.groundingPromptText).toContain('CURATED DEVOTIONAL STUDY MATERIAL');
      expect(res.groundingPromptText).toContain('not a verbatim scripture translation');
    });

    it("grounds Satyanarayan Puranic Katha inquiries", async () => {
      const res = await retrieveDharmaChatGrounding({
        message: "Tell me the Satyanarayan katha for Purnima",
        tradition: "hindu",
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe("bhakti_katha");
      expect(res.documents.length).toBeGreaterThan(0);
      expect(res.documents[0].id).toContain("2.7");
    });

    it("grounds Patanjali Yoga Sutras inquiries with dense embeddings", async () => {
      const res = await retrieveDharmaChatGrounding({
        message: "What do the Yoga Sutras say about chitta vritti nirodha?",
        tradition: "hindu",
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe("yoga_sutras");
      expect(res.documents.length).toBeGreaterThan(0);
      expect(res.documents.some((d) => d.id?.includes("yoga_sutras_1.2"))).toBe(true);
    });

    it("grounds Narada Bhakti Sutras inquiries with dense embeddings", async () => {
      const res = await retrieveDharmaChatGrounding({
        message: "What do the Narada Bhakti Sutras say about divine love?",
        tradition: "hindu",
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe("bhakti_sutras");
      expect(res.documents.length).toBeGreaterThan(0);
    });

    it("grounds Brihat Parashara Hora Shastra inquiries with dense embeddings", async () => {
      const res = await retrieveDharmaChatGrounding({
        message: "What does Brihat Parashara Hora Shastra say about the first house?",
        tradition: "hindu",
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe("jyotish_classics");
      expect(res.documents.length).toBeGreaterThan(0);
    });

    it("grounds Classical Vedic Suktas & Stotras inquiries with dense embeddings", async () => {
      const res = await retrieveDharmaChatGrounding({
        message: "What is the cosmic vision in the Purusha Sukta?",
        tradition: "hindu",
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe("vedic_suktas_stotras");
      expect(res.documents.length).toBeGreaterThan(0);
      expect(res.documents[0].id).toContain("Purusha.1");
    });

    it.each([
      ['What does the Dharmasindhu say about Raksha Bandhan and Bhadra?', '2.raksha_bandhan'],
      ['Dharmasindhu on Pradosh vrat falling on two days', '1.pradosha_vrat'],
      ['Dharmasindhu: how do Smartas choose the Ekadashi day?', '1.ekadashi_smarta_rule'],
      ['Dharmasindhu: when is Holika lit if Bhadra lasts past midnight?', '2.holika_dahan_with_bhadra'],
      ['Dharmasindhu on an eclipse that cannot be seen here', '1.eclipse_only_where_seen'],
      ['Dharmasindhu: when should Navratri begin?', '2.navaratra_first_day'],
      ['Dharmasindhu: shraddha for someone who died on Purnima', '2.pitru_paksha_shraddha_for_death_on_chaturdashi_or_purnima'],
      ['Dharmasindhu: how many days of sutak after a death in the family?', '3.sapinda_sodaka_sagotra'],
      ['Dharmasindhu: when should tulsi leaves not be plucked?', '3.tulsi_when_not_to_pluck'],
      ['Dharmasindhu how to wear janeu', '3.yajnopavita_three_ways_of_wearing'],
      ['Dharmasindhu griha pravesh month', '3.griha_pravesh'],
    ])('reads the named book, not the calendar rule list: %s', async (message, ref) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      expect(res.corpus).toBe('dharmasindhu');
      // The model is shown six passages of this book, so the right one must be among them.
      expect(res.documents.map((doc) => doc.metadata?.chunkId)).toContain(ref);
      expect(res.groundingPromptText).toContain('has not been checked by a pandit');
      expect(res.groundingPromptText).not.toContain('approved corpus');
    });

    it.each([
      'What does the Dharmasindhu say about sati?',
      'Dharmasindhu rules for Shudras',
      'Dharmasindhu can menstruating women enter the temple',
      'Dharmasindhu widow remarriage',
      'Dharmasindhu animal sacrifice on Navami',
    ])('shows no passage on a subject held for review: %s', async (message) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      expect(res).toMatchObject({ isGrounded: false, corpus: 'dharmasindhu', documents: [] });
      expect(res.groundingPromptText).toContain('no reviewed Dharmasindhu passage');
    });

    it('keeps every held passage out of the Dharmasindhu source file', () => {
      const manifest = JSON.parse(readFileSync('python/ai_pipeline/corpus/manifests/dharmasindhu.json', 'utf-8'));
      const text = manifest.content.map((item: { text: string }) => item.text).join('\n');
      expect(manifest.content.length).toBeGreaterThan(1600);
      expect(text).not.toMatch(/\b(?:shudras?|chandalas?|menstru\w*|in her period|untouchab\w*|slaves?)\b/i);
    });

    it('still answers a festival question from the calendar rules when no book is named', async () => {
      const res = await retrieveDharmaChatGrounding({ message: 'Why is Raksha Bandhan on this date?', tradition: 'hindu' });
      expect(res.corpus).toBe('calendar_festival_rules');
    });

    it('shows a Purana verse under its own book, chapter and verse', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'What does the Bhavishya Purana verse say when tying the Raksha thread of King Bali?',
        tradition: 'hindu',
      });
      expect(res.corpus).toBe('vrat_purana_verses');
      expect(res.documents[0].metadata?.chunkId).toBe('raksha_bandhan');
      expect(res.documents[0].metadata?.sourceName).toBe('Bhaviṣya Purāṇa, Uttara Parva 137.20');
      expect(res.groundingPromptText).toContain('Bhaviṣya Purāṇa, Uttara Parva 137.20');
    });

    it.each([
      ['What does the Padma Purana say about Nirjala Ekadashi?', 'Padma Purāṇa'],
      ['Narada Purana on Ganga Dussehra', 'Nārada Purāṇa'],
      ['Skanda Purana on Shivratri', 'Skanda Purāṇa'],
      ['What does the Agni Purana say about gold?', 'Agni Purāṇa'],
    ])('never answers about one Purana with a verse from another: %s', async (message, book) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      if (res.corpus === 'bhakti_katha') return; // no close verse from that book: the stories, as before
      expect(res.corpus).toBe('vrat_purana_verses');
      expect(res.documents.length).toBeGreaterThan(0);
      for (const doc of res.documents) expect(doc.metadata?.sourceName?.startsWith(book), String(doc.metadata?.sourceName)).toBe(true);
    });

    it('finds a verse of the named Purana however many other verses are closer', async () => {
      const res = await retrieveDharmaChatGrounding({ message: 'What does the Padma Purana say about Nirjala Ekadashi?', tradition: 'hindu' });
      expect(res.documents.map((doc) => doc.metadata?.chunkId)).toContain('nirjala_ekadashi');
    });

    it.each([
      'Tell me the Satyanarayan katha from the Skanda Purana',
      'Tell me a story from the Padma Purana',
    ])('keeps a request for a story with the stories: %s', async (message) => {
      expect((await retrieveDharmaChatGrounding({ message, tradition: 'hindu' })).corpus).toBe('bhakti_katha');
    });

    it('fails closed on off-topic and everyday questions without forcing scripture', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'Hello, what should I eat for breakfast?',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(false);
      expect(res.corpus).toBeNull();
      expect(res.documents).toHaveLength(0);
      expect(res.groundingPromptText).toBeNull();
    });

    it.each([
      'How do I use my computer?',
      'What is the company policy?',
      'What changed in app version 2.47?',
    ])('fails closed when a mundane word merely contains a Dharmic term: %s', async (message) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      expect(res.isGrounded).toBe(false);
      expect(res.corpus).toBeNull();
      expect(res.documents).toHaveLength(0);
    });

    it('prioritizes an explicitly named Gita source over the saved Sikh tradition', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'What does Krishna teach in Bhagavad Gita 2.47?',
        tradition: 'sikh',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe('pathshala_gita');
      expect(res.documents[0].id).toContain('2.47');
    });

    it('prioritizes an explicitly named Ramayana source over the saved Jain tradition', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'What does the Ramayana say about refuge?',
        tradition: 'jain',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.corpus).toBe('valmiki_ramayana');
      expect(res.documents.length).toBeGreaterThan(0);
    });

    it('fails closed on empty messages', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: '   ',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(false);
      expect(res.corpus).toBeNull();
      expect(res.documents).toHaveLength(0);
    });
  });

  // A spiritual question need not contain a word from the Dharmic-concepts list. On the
  // Gita gold set that list alone stopped 22 of 44 questions before retrieval. A
  // confident dense match (UNPROMPTED_GROUNDING_MIN_SCORE) now admits them, while the
  // everyday and emotional questions below must keep failing closed.
  describe('unprompted spiritual questions', () => {
    it.each([
      ['God accepts a leaf, a flower or water offered with love', 'gita_chapter_9_9.26'],
      ['the wise do not mourn for the living or for the dead', 'gita_chapter_2_2.11'],
    ])('grounds %s with the right verse first', async (message, expectedId) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      expect(res.corpus).toBe('pathshala_gita');
      expect(res.isGrounded).toBe(true);
      expect(res.documents[0].id).toBe(expectedId);
      expect(res.groundingPromptText).toContain('PRAMANA GROUNDING');
    });

    it('puts the right verse among the three the model reads even when it is not first', async () => {
      const res = await retrieveDharmaChatGrounding({
        message: 'whatever you eat or do or give, dedicate it to God',
        tradition: 'hindu',
      });
      expect(res.isGrounded).toBe(true);
      expect(res.documents).toHaveLength(3);
      expect(res.documents.map((d) => d.id)).toContain('gita_chapter_9_9.27');
    });

    it.each([
      'Recommend a good movie for tonight',
      'What is the weather like in Delhi in July?',
      'Who won the cricket match yesterday?',
      'How do I improve my sleep?',
      'I feel anxious about my exams',
      'My friend betrayed me, what should I do?',
      'How to stay calm during a stressful presentation?',
      'How do I deal with the loss of a pet?',
    ])('still fails closed on an everyday or emotional question: %s', async (message) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      expect(res.isGrounded).toBe(false);
      expect(res.corpus).toBeNull();
      expect(res.documents).toHaveLength(0);
      expect(res.groundingPromptText).toBeNull();
    });

    it.each(['sikh', 'buddhist', 'jain'])('does not probe the Gita for a saved %s tradition', async (tradition) => {
      const res = await retrieveDharmaChatGrounding({
        message: 'God accepts a leaf, a flower or water offered with love',
        tradition,
      });
      expect(res.isGrounded).toBe(false);
      expect(res.corpus).toBeNull();
    });
  });

  // A scripture named in the message must reach its own corpus. These pin the
  // three gaps found by the offline routing baseline, and the class behind them:
  // the intent gate and the router once kept separate term lists that disagreed.
  describe('named scripture routing', () => {
    it.each([
      "Summarize the Sundara Kanda's account of Hanuman meeting Sita.",
      'What does the Ramayana say about Hanuman?',
      'Which events are told in Bala Kanda?',
      'What is Bal Kanda about?',
      'Explain Sunderkand path',
    ])('routes to the Ramayana corpus instead of answering from a biography: %s', async (message) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      expect(res.corpus).toBe('valmiki_ramayana');
      expect(res.isGrounded).toBe(true);
      expect(res.documents.length).toBeGreaterThan(0);
      expect(res.groundingPromptText).toContain('Valmiki Ramayana');
      expect(res.groundingPromptText).not.toContain('verified historical/biographical records for this hero');
    });

    it.each([
      ['Where can I read Rehras Sahib with its meaning?', 'sikh'],
      ['Where can I read Rehras Sahib with its meaning?', 'hindu'],
      ['What is Japji Sahib?', 'sikh'],
    ])('reaches the Gurbani corpus for a Nitnem bani named alone: %s (%s)', async (message, tradition) => {
      const res = await retrieveDharmaChatGrounding({ message, tradition });
      expect(res.corpus).toBe('sikh_gurbani');
      expect(res.isGrounded).toBe(true);
      expect(res.documents.length).toBeGreaterThan(0);
    });

    it('reaches the Upanishads corpus for an Upanishad named alone', async () => {
      const res = await retrieveDharmaChatGrounding({ message: 'Tell me about Taittiriya', tradition: 'hindu' });
      expect(res.corpus).toBe('pathshala_upanishads');
    });

    it('still answers a hero question from the Dharm Veer record when no withheld source is named', async () => {
      const res = await retrieveDharmaChatGrounding({ message: 'Tell me about Hanuman', tradition: 'hindu' });
      expect(res.corpus).toBe('dharam_veer');
      expect(res.isGrounded).toBe(true);
      expect(res.documents.length).toBeGreaterThan(0);
    });

    it.each([
      'Bal Kanda', 'Bala Kanda', 'Sundara-Kanda', 'Sunderkand', 'Kishkindha Kand', 'Aranya Kanda',
      'Uttara Kanda', 'Lanka Kanda', 'Yudh Kand', 'Ayodhya Kanda',
    ])('recognises the kanda spelling "%s"', (kanda) => {
      expect(findNamedScriptureCorpus(`What happens in ${kanda}?`)).toBe('valmiki_ramayana');
    });

    it.each([
      'Tell me about Sri Lanka',
      'What is the weather in Uttar Pradesh?',
      'Sundar Pichai announced a new policy',
      'Give me a kanda poha recipe',
      'Who was Bal Gangadhar Tilak?',
    ])('does not mistake an ordinary message for a scripture: %s', async (message) => {
      expect(findNamedScriptureCorpus(message)).toBeNull();
      const res = await retrieveDharmaChatGrounding({ message, tradition: 'hindu' });
      expect(res.corpus).not.toBe('valmiki_ramayana');
    });

    it('lets a message with no other Dharmic word through the gate when it names a scripture', () => {
      const message = 'Where can I read Rehras Sahib with its meaning?';
      expect(hasDharmicIntent(message, extractMeaningfulTokens(message))).toBe(true);
    });

    // The class sweep: every term the router knows must also pass the gate on its own
    // and route to the family that lists it. A term another family claims first fails
    // here too, which is the signal to move or drop it.
    it.each(SCRIPTURE_ROUTES.map((route) => [route.corpus, route] as const))(
      'every %s term passes the Dharmic-intent gate and routes to its own corpus',
      (_corpus, route) => {
        const failures: string[] = [];
        for (const term of route.terms) {
          const message = `What is ${term}?`;
          if (!hasDharmicIntent(message, extractMeaningfulTokens(message))) failures.push(`${term}: refused by the intent gate`);
          const routed = findNamedScriptureCorpus(message);
          if (routed !== route.corpus) failures.push(`${term}: routed to ${routed}`);
        }
        expect(failures).toEqual([]);
      }
    );

    it('keeps every family non-empty and distinct so the sweep cannot pass vacuously', () => {
      expect(SCRIPTURE_ROUTES.map((route) => route.corpus)).toEqual([
        'pathshala_gita',
        'pathshala_upanishads',
        'valmiki_ramayana',
        'sikh_gurbani',
        'buddhist_dhamma',
        'jain_dharma',
        'bhakti_panchatantra',
        'sant_kabir',
        'tamil_tirukkural',
        'mahabharata_shanti',
        'shaiva_kashmir',
        'tamil_prabandham',
        'tamil_tiruvachakam',
        'sikh_dasam_granth',
        'yoga_sutras',
        'bhakti_sutras',
        'jyotish_classics',
        'vedic_suktas_stotras',
        'dharmasindhu',
        'vrat_purana_verses',
      ]);
      for (const route of SCRIPTURE_ROUTES) expect(route.terms.length).toBeGreaterThan(0);
      expect(SCRIPTURE_ROUTES.find((route) => route.corpus === 'valmiki_ramayana')!.terms.length).toBeGreaterThan(50);
    });
  });
});
