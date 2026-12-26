import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { PramanaRetrieverSelector } from '@sangam/pramana-serve';
import { PramanaDenseEmbeddingRetriever, PramanaManifestRetriever } from './retrieval';
import { retrieveDharmaChatGrounding } from './chat-grounding';

// The embedding model is replaced by a vector the test chooses, so a chosen passage is the closest one.
const queryVector = vi.hoisted(() => ({ current: [] as number[] }));
vi.mock('./embedding-model', () => ({ embedQuery: async () => queryVector.current }));

const CORPUS_DIR = path.join(process.cwd(), 'python/ai_pipeline/corpus');
const PENDING = 'restricted_or_pending';

type IndexDocument = { id: string; vector: number[]; rights_status?: string };
const indexDocuments = (file: string): IndexDocument[] =>
  JSON.parse(fs.readFileSync(path.join(CORPUS_DIR, file), 'utf-8')).documents;

/** What each source file records, read here independently of the code under test. */
function recordedInSourceFiles(): Map<string, string> {
  const recorded = new Map<string, string>();
  const dir = path.join(CORPUS_DIR, 'manifests');
  for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf-8'));
    for (const item of manifest.content ?? []) {
      const status = item.rights_status || manifest.rights_status;
      if (status) recorded.set(`${manifest.doc_id ?? file.replace(/\.json$/, '')}_${item.ref}`, status);
    }
  }
  return recorded;
}

/** Search key -> index file name. */
const CORPORA: Record<string, string> = {
  pathshala_gita: 'gita',
  pathshala_upanishads: 'upanishads',
  bhakti_katha: 'katha',
  bhakti_panchatantra: 'panchatantra',
  sikh_gurbani: 'gurbani',
  buddhist_dhamma: 'buddhist_dhamma',
  jain_dharma: 'jain_dharma',
  valmiki_ramayana: 'valmiki_ramayana',
  tulsidas_ramcharitmanas: 'tulsidas_ramcharitmanas',
  yoga_sutras: 'yoga_sutras',
  jyotish_classics: 'jyotish_classics',
  bhakti_sutras: 'bhakti_sutras',
  vedic_suktas_stotras: 'vedic_suktas_stotras',
  dharmasindhu: 'dharmasindhu',
  vrat_purana_verses: 'vrat_purana_verses',
  sant_kabir: 'sant_kabir',
  tamil_tirukkural: 'tamil_tirukkural',
  mahabharata_shanti: 'mahabharata_shanti',
  shaiva_kashmir: 'shaiva_kashmir',
  tamil_prabandham: 'tamil_prabandham',
  tamil_tiruvachakam: 'tamil_tiruvachakam',
  sikh_dasam_granth: 'sikh_dasam_granth',
};

describe('a source with no recorded rights is never presented as approved', () => {
  const temporary: string[] = [];
  afterAll(() => temporary.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

  it('labels every search source by what its source files record', async () => {
    const recorded = recordedInSourceFiles();
    for (const [corpus, index] of Object.entries(CORPORA)) {
      queryVector.current = indexDocuments(`${index}_index_dense.json`)[0].vector;
      const { documents } = await PramanaRetrieverSelector.select(corpus).retrieve({ text: 'zzqx' });
      expect(documents.length, corpus).toBeGreaterThan(0);
      for (const doc of documents) expect(doc.metadata?.rightsStatus, `${corpus} ${doc.id}`).toBe(recorded.get(doc.id!) ?? PENDING);
    }
  });

  it('has a recorded status for every indexed passage', () => {
    const recorded = recordedInSourceFiles();
    const held = fs.readdirSync(CORPUS_DIR)
      .filter((name) => name.endsWith('_index_dense.json'))
      .flatMap((file) => indexDocuments(file).map((doc) => doc.id))
      .filter((id) => (recorded.get(id) ?? PENDING) === PENDING);
    expect(held).toEqual([]);
  });

  it('serves the public-domain wording in every Dhammapada passage that records it', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(CORPUS_DIR, 'manifests/buddhist_dhamma.json'), 'utf-8'));
    const quoted = (manifest.content as { ref: string; text: string; source_name?: string }[])
      .filter((passage) => passage.source_name?.includes('Muller'));
    // These followed a copyrighted modern translation closely. None may go back to it unnoticed.
    expect(quoted).toHaveLength(35);
    for (const file of ['buddhist_dhamma_index_dense.json', 'buddhist_dhamma_index.json']) {
      const documents = indexDocuments(file) as (IndexDocument & { text: string })[];
      for (const passage of quoted) {
        expect(documents.find((doc) => doc.id === `buddhist_dhamma_${passage.ref}`)?.text, `${file} ${passage.ref}`)
          .toBe(passage.text);
      }
    }
  });

  it('keeps no index that claims rights its source file does not record', () => {
    const recorded = recordedInSourceFiles();
    const invented: string[] = [];
    for (const file of fs.readdirSync(CORPUS_DIR).filter((name) => /_index(_dense)?\.json$/.test(name))) {
      for (const doc of indexDocuments(file)) {
        if (doc.rights_status && doc.rights_status !== PENDING && doc.rights_status !== recorded.get(doc.id)) {
          invented.push(`${file}:${doc.id}`);
        }
      }
    }
    expect(invented).toEqual([]);
  });

  it('does not believe an index, and does believe the source file', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rights-'));
    temporary.push(dir);
    const verse = (ref: string, extra: object = {}) => ({ ref, text: `verse ${ref}`, ...extra });
    const write = (name: string, value: object) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value));
    write('silent.json', { doc_id: 'silent', content: [verse('1.1'), verse('1.9', { rights_status: 'public_domain' })] });
    write('cleared.json', { doc_id: 'cleared', rights_status: 'rights_cleared', content: [verse('2.1')] });
    write('index.json', {
      documents: ['silent_1.1', 'silent_1.9', 'cleared_2.1'].map((id) => ({
        id, ref: id.split('_')[1], text: id, vector: [1], rights_status: 'public_domain',
      })),
    });
    const manifests = new PramanaManifestRetriever({ prefix: 'x', manifestsDir: dir, fileNames: ['silent.json', 'cleared.json'] });
    const dense = new PramanaDenseEmbeddingRetriever(manifests, path.join(dir, 'index.json'), 'Test', 'Test');
    const byId = async (text: string, retriever = dense) =>
      Object.fromEntries((await retriever.retrieve({ text })).documents.map((doc) => [doc.id, doc.metadata?.rightsStatus]));

    queryVector.current = [1];
    expect(await byId('zzqx')).toEqual({ 'silent_1.1': PENDING, 'silent_1.9': 'public_domain', 'cleared_2.1': 'rights_cleared' });
    // A chapter.verse reference reads the source files directly, without the index.
    expect((await byId('1.1', manifests as never))['silent_1.1']).toBe(PENDING);
  });

  it('presents recorded sources to the chat as source-backed', async () => {
    const ask = async (message: string, tradition: string, index: string) => {
      queryVector.current = indexDocuments(`${index}_index_dense.json`)[0].vector;
      const grounding = await retrieveDharmaChatGrounding({ message, tradition });
      return grounding.groundingPromptText?.split('\n')[0];
    };
    expect(await ask('What did the Buddha teach about hatred?', 'buddhist', 'buddhist_dhamma'))
      .toBe('=== SOURCE-BACKED SCRIPTURAL PASSAGES (PRAMANA GROUNDING) ===');
    expect(await ask('What does Jain scripture teach about ahimsa?', 'jain', 'jain_dharma'))
      .toBe('=== SOURCE-BACKED SCRIPTURAL PASSAGES (PRAMANA GROUNDING) ===');
    expect(await ask('What does the Bhagavad Gita teach about duty?', 'hindu', 'gita'))
      .toBe('=== SOURCE-BACKED SCRIPTURAL PASSAGES (PRAMANA GROUNDING) ===');
  });
});
