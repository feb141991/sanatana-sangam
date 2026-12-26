# Add the Dharmasindhu and the Purana verses to Dharma Mitra's search (RAG)

Written 2026-12-23. **Status: done on 2026-12-24 by Claude Code at the founder's request, not by Antigravity.** The founder approved
the wording first. Do not run the prompt again; it is kept as a record and for the next book.

What was done differently from the prompt below, and why:

- **A named Dharmasindhu now comes before the calendar rule list** (`chat-grounding.ts`). Without this, "What does the Dharmasindhu
  say about Raksha Bandhan?" was answered from the rule list and never reached the book.
- **A named Purana is answered only with verses of that Purana.** If none is close, the stories are searched, as before.
- **Requests for a story** ("katha", "story", "Satyanarayan") still go to the stories even when a Purana is named.
- **The chat is told** that these are selected passages and that no pandit has checked the English.
- **Not added to the site search page** (step 2, item 4). The short verses pushed the Yoga Sutras off the top of a search for
  "chitta vritti nirodha", and that page has no place to say the English is unreviewed.
- **The builder now copies a source file's own `source_class`**, so the Dharmasindhu is not labelled as scripture.

## Update 2026-12-27: the whole Dharmasindhu

The 96 selected passages were replaced by the whole book, read from pictures of an old printed edition (Khemraj Shrikrishnadas,
Bombay; archive.org `ksu.d617.dharmasindhu0000unse`, printed pages 1 to 400). What follows this section describes the first version.

- **1,616 passages** in our own plain English, each linked to its printed page. Many are shortened. No pandit has checked them.
- **121 passages are kept out** of the source file, the index and the chat until a reviewer has seen them (caste, widow-burning,
  restrictions on women, sacrifice, force, unsafe health advice, frightening predictions). They are not in this repository.
- **Nothing is copied from TransLiteral any more**: its terms bar commercial use. The Sanskrit of the first 96 was typed again
  from the page pictures, and 16 of those English passages were corrected or completed from the print.
- **Search**: headings carry everyday names (janeu, sutak, adhik maas), the book's own name is dropped from the question, and
  six passages are shown instead of three. A question on a held subject, or with no close passage, gets a "not available" notice.

## When to run this

Run it only when all three are true:

1. The founder has approved the English translations in the two source files below.
2. Those files are committed in the copy of the repository that Antigravity will open.
3. No other session is editing `src/lib/ai/` or `python/ai_pipeline/`.

The chat uses the new text only after the change is pushed and the website is deployed. Both need the founder's yes.

## What is ready

| Source file, in `python/ai_pipeline/corpus/manifests/` | What it holds | Passages |
|---|---|---|
| `dharmasindhu.json` | Rules for tithis, fasts, eclipses, shraddha days and festival days, from the Dharmasindhu (1790-91) | 96 |
| `vrat_purana_verses.json` | The Purana verses already printed on the festival story pages, each with its book, chapter and verse | 40 |

What they are not:

- They are not whole books. They hold only passages our dates and pages rest on.
- No pandit has checked them. The Dharmasindhu translations are Shoonaya's own, made with AI help.
- The Sanskrit of the Dharmasindhu comes from the TransLiteral website, which does not name its printed edition. It runs words
  together and has some misprints. It was copied by script and not corrected.
- The Nirnayasindhu is not included. The only copy we could open is a rough scan, not good enough to quote.

Left out for now: the Jain and Sikh passages used on the story pages. They wait for a Jain and a Sikh reader.

## Prompt for Antigravity (copy from here to the end of step 5)

You are adding two search sources to Dharma Mitra in the Shoonaya backend repository. Read `AGENTS.md`,
`skills/canonical-data-sourcing/SKILL.md` and
`.claude/knowledge/architecture/dharma-mitra-rag-source-governance.md` first.

**Rules**

- Do not change any `original`, `text`, `ref` or `source_name` in the two source files. If one looks wrong, stop and report it.
- Do not add passages, sources, page numbers or approvals. Do not write that a pandit or council approved anything.
- Do not rebuild any index other than the two named here. Do not touch calendar rules, dates or the database.
- Do not commit, push or deploy. Show the diff and the test results and wait.

**Step 1. Check the source files**

```bash
python3 python/ai_pipeline/src/ai_pipeline/sourcing/verify_sourcing.py python/ai_pipeline/corpus/manifests/dharmasindhu.json python/ai_pipeline/corpus/manifests/vrat_purana_verses.json
```

Both must pass. Warnings about missing transliteration are expected: 96 for the Dharmasindhu and 3 for the Purana verses.

**Step 2. Register both sources.** Use the names `dharmasindhu` and `vrat_purana_verses`. Copy how `jyotish_classics` is done in
each place:

1. `scripts/build-dense-embeddings.mts`, the `regionalCorpora` list.
2. `src/lib/ai/retrieval.ts`: a manifest retriever and a dense retriever for each, registered under the name and `<name>_dense`.
   Source names: `Dharmasindhu of Kashinatha Upadhyaya` and `Puranas`. Source class: `dharmashastra_digest` and `scripture`.
   The answer must show each Purana verse's own `source_name`, not the word "Puranas" alone.
3. `src/lib/ai/chat-grounding.ts`: two entries at the end of `SCRIPTURE_ROUTES`, and both names in the `isDenseRoutedCorpus` list.
   - Dharmasindhu words: `dharmasindhu`, `dharma sindhu`, `dharmsindhu`, `dharmasindhusara`, `kashinatha upadhyaya`.
   - Purana words: `padma purana`, `narada purana`, `bhavishya purana`, `skanda purana`, `agni purana`.
   - Check that questions asking for a story ("vrat katha", "Satyanarayan katha") still go where they go today.
4. `src/lib/ai/semantic-search.ts`, the `additionalCorpora` list.
5. `python/ai_pipeline/src/ai_pipeline/embeddings/validate_indexes.py`, the `corpus_indexes` list.
6. `src/lib/ai/retrieval-rights.test.ts`, the `CORPORA` map.
7. `src/lib/ai/chat-grounding.test.ts`, the list of routed sources.
8. `src/lib/ai/chat-answer-cache.ts`: change `GROUNDING_CORPUS_VERSION` to today's date plus a letter, so old saved answers are
   not repeated.

**Step 3. Build only the two new indexes**

```bash
npx tsx scripts/build-dense-embeddings.mts dharmasindhu
```

```bash
npx tsx scripts/build-dense-embeddings.mts vrat_purana_verses
```

Expect 96 and 40 documents. `git status` must show no other index file changed.

**Step 4. Test**

```bash
python3 python/ai_pipeline/src/ai_pipeline/embeddings/validate_indexes.py
```

```bash
npx vitest run src/lib/ai/
```

```bash
npx tsc --noEmit
```

Add these questions to `src/lib/ai/chat-grounding.test.ts`. The named passage must be in the top five:

| Question | Passage |
|---|---|
| What does the Dharmasindhu say about Raksha Bandhan and Bhadra? | `2.raksha_bandhan` |
| Dharmasindhu on Pradosh vrat falling on two days | `1.pradosha_vrat` |
| Dharmasindhu: how do Smartas choose the Ekadashi day? | `1.ekadashi_smarta_rule` |
| Dharmasindhu: when is Holika lit if Bhadra lasts past midnight? | `2.holika_dahan_with_bhadra` |
| Dharmasindhu on an eclipse that cannot be seen here | `1.eclipse_only_where_seen` |
| Dharmasindhu: when should Navratri begin? | `2.navaratra_first_day` |
| Dharmasindhu: shraddha for someone who died on Purnima | `2.pitru_paksha_shraddha_for_death_on_chaturdashi_or_purnima` |

"What is the capital of France?" must find nothing.

**Step 5. Report**: files changed, both document counts, tests passed, failed and skipped, the top five for each question above, and
anything you could not check. Then stop.

## How it behaves after this

- The chat quotes the Dharmasindhu when a person names the book.
- A question such as "Why is Raksha Bandhan on this date?" is still answered from the calendar's own rule list, as today. Letting such
  questions read the book as well is a separate step. The book gives general rules, and an answer must not appear to contradict the
  date the calendar shows.

## Undo

Revert the commit and change `GROUNDING_CORPUS_VERSION` again. Nothing is stored in the database except saved chat answers, which
expire after 14 days.
