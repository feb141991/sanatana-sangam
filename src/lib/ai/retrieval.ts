import fs from 'fs';
import path from 'path';
import {
  PramanaRetrieverSelector,
  SimpleCorpusSelector,
  hasPendingSourceContent,
  type PramanaRetrievalDocument,
  type PramanaRetriever,
  type PramanaRetrievalQuery,
  type PramanaRetrievalResult,
} from '@sangam/pramana-serve';
import { emitEvent } from '@/lib/monitoring/events';
import { adjacentVerseRefs } from './verse-refs';

export type RetrievalChunkMetadata = {
  chunkId: string;
  docId: string;
  tradition?: string | null;
  sourceName?: string | null;
  sourceClass?: string | null;
  rightsStatus?: string | null;
};

export type RetrievalChunk = PramanaRetrievalDocument<RetrievalChunkMetadata>;

type SparseVector = Record<string, number>;

type DharamVeerIndexDocument = {
  id: string;
  doc_id: string;
  ref: string;
  text: string;
  vector: SparseVector;
  tradition?: string;
  source_name?: string;
  source_class?: string;
  rights_status?: string;
};

type DharamVeerIndexData = {
  idf: Record<string, number>;
  documents: DharamVeerIndexDocument[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isSparseVector(value: unknown): value is SparseVector {
  return isRecord(value) && Object.values(value).every((entry) => typeof entry === 'number');
}

function isDharamVeerIndexDocument(value: unknown): value is DharamVeerIndexDocument {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.doc_id === 'string' &&
    typeof value.ref === 'string' &&
    typeof value.text === 'string' &&
    isSparseVector(value.vector)
  );
}

function isDharamVeerIndexData(value: unknown): value is DharamVeerIndexData {
  if (!isRecord(value)) return false;
  return (
    isRecord(value.idf) &&
    Object.values(value.idf).every((entry) => typeof entry === 'number') &&
    Array.isArray(value.documents) &&
    value.documents.every(isDharamVeerIndexDocument)
  );
}

const MANIFESTS_DIR = path.join(process.cwd(), 'python/ai_pipeline/corpus/manifests');

/** The label of a passage whose source file records nothing about rights. It is never assumed to be public domain. */
const UNRECORDED_RIGHTS_STATUS = 'restricted_or_pending';

const recordedRightsByDir = new Map<string, Map<string, string>>();

/** Passage id -> the rights status its source file records, for the passage or for the whole file. */
function readRecordedRights(manifestsDir: string): Map<string, string> {
  const recorded = new Map<string, string>();
  if (!fs.existsSync(manifestsDir)) return recorded;
  for (const file of fs.readdirSync(manifestsDir).filter((name) => name.endsWith('.json'))) {
    let manifest: any;
    try {
      manifest = JSON.parse(fs.readFileSync(path.join(manifestsDir, file), 'utf-8'));
    } catch {
      continue; // an unreadable source leaves its passages unverified
    }
    if (!Array.isArray(manifest?.content)) continue;
    const docId = manifest.doc_id ?? file.replace(/\.json$/, '');
    for (const item of manifest.content) {
      const status = item.rights_status || manifest.rights_status;
      if (status) recorded.set(`${docId}_${item.ref}`, status);
    }
  }
  return recorded;
}

/**
 * The rights status of an indexed passage, taken from the source file it came from. The copy a search
 * index carries is not read: the index builder used to write 'public_domain' for sources that recorded nothing.
 */
function recordedRightsStatus(passageId: string, manifestsDir: string = MANIFESTS_DIR): string {
  let recorded = recordedRightsByDir.get(manifestsDir);
  if (!recorded) {
    recorded = readRecordedRights(manifestsDir);
    recordedRightsByDir.set(manifestsDir, recorded);
  }
  return recorded.get(passageId) ?? UNRECORDED_RIGHTS_STATUS;
}

export interface PramanaManifestRetrieverOptions {
  prefix: string;
  manifestsDir?: string;
  sourceName?: string;
  sourceClass?: string;
  tradition?: string;
  maxChapters?: number;
  fileNames?: string[];
}

export class PramanaManifestRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private manifestsDir: string;
  private prefix: string;
  private sourceName: string;
  private sourceClass: string;
  private tradition: string;
  private maxChapters: number;
  private fileNames?: string[];
  private manifestCache: Map<string, any> = new Map();

  constructor(options: PramanaManifestRetrieverOptions) {
    this.manifestsDir = options.manifestsDir || MANIFESTS_DIR;
    this.prefix = options.prefix;
    this.sourceName = options.sourceName || 'Scripture';
    this.sourceClass = options.sourceClass || 'scripture';
    this.tradition = options.tradition || 'Sanatana Dharma';
    this.maxChapters = options.maxChapters || 18;
    this.fileNames = options.fileNames;
  }

  private loadManifest(chapterNumOrName: number | string): any | null {
    let filePath: string;
    if (typeof chapterNumOrName === 'string') {
      filePath = path.join(this.manifestsDir, chapterNumOrName);
    } else {
      filePath = path.join(this.manifestsDir, `${this.prefix}_${chapterNumOrName}.json`);
      if (!fs.existsSync(filePath)) {
        filePath = path.join(this.manifestsDir, `${this.prefix}.json`);
      }
    }
    if (this.manifestCache.has(filePath)) {
      return this.manifestCache.get(filePath);
    }
    if (!fs.existsSync(filePath)) return null;
    try {
      const data = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(data);
      this.manifestCache.set(filePath, parsed);
      return parsed;
    } catch {
      return null;
    }
  }

  /** The recorded rights status of a passage that a search index returned for this source. */
  rightsStatusOf(passageId: string): string {
    return recordedRightsStatus(passageId, this.manifestsDir);
  }

  private parseReferenceSegments(queryText: string): string[] | null {
    const match = queryText.match(/(?:chapter\s+|verse\s+|v)?(\d+(?:[.:]\d+)+)/i);
    if (match) {
      return match[1].replace(/:/g, '.').split('.');
    }
    return null;
  }

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    const queryText = query.text.trim();
    if (!queryText) {
      return { documents: [] };
    }

    const filters = query.filters || {};
    const reqSource = (filters.source as string || '').trim();
    const reqTitle = (filters.title as string || '').trim();
    const reqTradition = (filters.tradition as string || '').trim();

    const refSegments = this.parseReferenceSegments(queryText) || this.parseReferenceSegments(reqSource) || this.parseReferenceSegments(reqTitle);

    // Fail closed if required corpus manifests are absent; never fabricate retrieval content.
    let filesExist = false;
    if (this.fileNames && this.fileNames.length > 0) {
      for (const fn of this.fileNames) {
        if (fs.existsSync(path.join(this.manifestsDir, fn))) {
          filesExist = true;
          break;
        }
      }
    } else {
      for (let ch = 1; ch <= this.maxChapters; ch++) {
        if (fs.existsSync(path.join(this.manifestsDir, `${this.prefix}_${ch}.json`)) || fs.existsSync(path.join(this.manifestsDir, `${this.prefix}.json`))) {
          filesExist = true;
          break;
        }
      }
    }

    if (!filesExist) {
      throw new Error(`Corpus files for ${this.sourceName} (prefix: ${this.prefix}) are missing from deployment.`);
    }

    const candidates: Array<{ chunk: RetrievalChunk; baseScore: number }> = [];

    const itemsToLoad = this.fileNames ? this.fileNames : Array.from({ length: this.maxChapters }, (_, i) => i + 1);

    for (const item of itemsToLoad) {
      const manifest = this.loadManifest(item);
      if (!manifest || !manifest.content) continue;

      for (let idx = 0; idx < manifest.content.length; idx++) {
        const v = manifest.content[idx];

        let exactVerseScore = 0.0;
        if (refSegments) {
          const targetRef = refSegments.join('.');
          if (v.ref === targetRef) {
            exactVerseScore = 1.0;
          } else {
            const vSegments = v.ref.split('.');
            if (vSegments.length === refSegments.length) {
              let matchExceptLast = true;
              for (let i = 0; i < vSegments.length - 1; i++) {
                if (vSegments[i] !== refSegments[i]) {
                  matchExceptLast = false;
                  break;
                }
              }
              if (matchExceptLast) {
                const vNum = parseInt(vSegments[vSegments.length - 1], 10);
                const reqNum = parseInt(refSegments[refSegments.length - 1], 10);
                if (Math.abs(vNum - reqNum) === 1) {
                  exactVerseScore = 0.6;
                }
              }
            }
          }
        }

        let titleSourceScore = 0.0;
        const lowercaseSource = (manifest.source_name || this.sourceName).toLowerCase();
        const lowercaseDocId = (manifest.doc_id || '').toLowerCase();
        // Defensive normalization mirroring PramanaDharamVeerEmbeddingRetriever.retrieve():
        // manifest doc_id should be hyphenated to match figure_id exactly, but accept an
        // underscored doc_id too in case a manifest author deviates from that convention.
        const reqTitleLower = reqTitle.toLowerCase();
        const reqTitleLowerNormalized = reqTitleLower.replace(/-/g, '_');

        if (reqTitle && (reqTitleLower === lowercaseDocId || reqTitleLowerNormalized === lowercaseDocId)) {
          titleSourceScore += 1.0;
        } else if (reqTitle && (lowercaseDocId.includes(reqTitleLower) || reqTitleLower.includes(lowercaseDocId) || lowercaseDocId.includes(reqTitleLowerNormalized) || reqTitleLowerNormalized.includes(lowercaseDocId))) {
          titleSourceScore += 0.3;
        }

        const lowerQuery = queryText.toLowerCase();
        if (lowercaseDocId.replace('pathshala_upanishads_', '').length > 3) {
          const specName = lowercaseDocId.replace('pathshala_upanishads_', '');
          if (lowerQuery.includes(specName)) {
            titleSourceScore += 0.8;
          }
        }

        if (reqSource && (lowercaseSource.includes(reqSource.toLowerCase()) || reqSource.toLowerCase().includes(lowercaseSource))) {
          titleSourceScore += 0.15;
        }

        let keywordOverlapScore = 0.0;
        const textHaystack = [
          v.text || '',
          v.sanskrit || '',
          v.original || '',
          v.transliteration || '',
          v.curated_lesson || ''
        ].join(' ').toLowerCase();

        const terms = queryText.toLowerCase().split(/\s+/).filter(t => t.length > 2);
        if (terms.length > 0) {
          let matches = 0;
          for (const term of terms) {
            if (textHaystack.includes(term)) {
              matches++;
            }
          }
          keywordOverlapScore = (matches / terms.length) * 0.5;
        }

        let traditionScore = 0.0;
        const manifestTradition = manifest.tradition || this.tradition;
        if (reqTradition && manifestTradition && manifestTradition.toLowerCase() === reqTradition.toLowerCase()) {
          traditionScore += 0.2;
        }
        const manifestSourceClass = manifest.source_class || this.sourceClass;
        if (manifestSourceClass === 'scripture') {
          traditionScore += 0.1;
        }

        const totalScore = exactVerseScore + titleSourceScore + keywordOverlapScore + traditionScore;

        if (totalScore > 0) {
          const manifestTradition = manifest.tradition || this.tradition;
          const origLabel = manifest.source_class === 'scripture' && manifestTradition !== 'Sikhi' ? 'Sanskrit' : 'Original';
          // Per-item source metadata overrides the manifest-level default. This lets a single
          // manifest mix a verified translation excerpt (source_class: 'translation',
          // rights_status: 'public_domain') with a separately-labeled Shoonaya retelling
          // (source_class: 'curated_lesson', rights_status: 'rights_cleared') without either
          // one inheriting the other's rights claim. See PATHSHALA_SOURCE_POLICY.md.
          const itemSourceClass = v.source_class || manifestSourceClass;
          const itemRightsStatus = v.rights_status || manifest.rights_status || UNRECORDED_RIGHTS_STATUS;
          const itemSourceName = v.source_name || manifest.source_name || this.sourceName;
          const textContent = [
            v.sanskrit ? `Sanskrit: ${v.sanskrit}` : v.original ? `${origLabel}: ${v.original}` : '',
            v.transliteration ? `Transliteration: ${v.transliteration}` : '',
            v.text ? `Translation (${itemSourceName}): ${v.text}` : '',
            v.curated_lesson ? `Shoonaya retelling (curated, not a translation): ${v.curated_lesson}` : ''
          ].filter(Boolean).join('\n');

          candidates.push({
            chunk: {
              id: `${manifest.doc_id}_${v.ref}`,
              content: textContent,
              score: totalScore,
              metadata: {
                chunkId: v.ref,
                docId: manifest.doc_id,
                tradition: manifestTradition,
                sourceName: itemSourceName,
                sourceClass: itemSourceClass,
                rightsStatus: itemRightsStatus,
              }
            },
            baseScore: totalScore
          });
        }
      }
    }

    candidates.sort((a, b) => {
      if (Math.abs(b.baseScore - a.baseScore) > 1e-9) {
        return b.baseScore - a.baseScore;
      }
      const refA = a.chunk.metadata!.chunkId.split('.').map(Number);
      const refB = b.chunk.metadata!.chunkId.split('.').map(Number);
      const len = Math.min(refA.length, refB.length);
      for (let i = 0; i < len; i++) {
        if (refA[i] !== refB[i]) return refA[i] - refB[i];
      }
      return refA.length - refB.length;
    });

    const exactMatchIdx = candidates.findIndex(c => c.chunk.score! >= 1.0);
    const documents: RetrievalChunk[] = [];

    if (exactMatchIdx !== -1) {
      const targetChunk = candidates[exactMatchIdx].chunk;
      const targetRef = targetChunk.metadata!.chunkId;
      const targetDocId = targetChunk.metadata!.docId;
      const tSegments = targetRef.split('.');

      const neighbors = candidates.filter(c => {
        if (c.chunk.metadata!.docId !== targetDocId) return false;
        const cSegments = c.chunk.metadata!.chunkId.split('.');
        if (cSegments.length !== tSegments.length) return false;
        for (let i = 0; i < cSegments.length - 1; i++) {
          if (cSegments[i] !== tSegments[i]) return false;
        }
        const cV = parseInt(cSegments[cSegments.length - 1], 10);
        const tV = parseInt(tSegments[tSegments.length - 1], 10);
        return Math.abs(cV - tV) <= 1;
      });

      neighbors.sort((a, b) => {
        const aV = parseInt(a.chunk.metadata!.chunkId.split('.').pop() || '0', 10);
        const bV = parseInt(b.chunk.metadata!.chunkId.split('.').pop() || '0', 10);
        return aV - bV;
      });
      // Exact-reference callers expect the verse they named first; include
      // adjacent context after it in canonical order.
      documents.push(
        targetChunk,
        ...neighbors.filter((neighbor) => neighbor.chunk.id !== targetChunk.id).map((neighbor) => neighbor.chunk),
      );
    } else {
      documents.push(...candidates.slice(0, 5).map(c => c.chunk));
    }

    return { documents };
  }
}

export class PathshalaManifestRetriever extends PramanaManifestRetriever {
  constructor() {
    super({
      prefix: 'gita_chapter',
      sourceName: 'Bhagavad Gita',
      sourceClass: 'scripture',
      tradition: 'Sanatana Dharma',
      maxChapters: 18
    });
  }
}

const gitaManifestRetriever = new PramanaManifestRetriever({
  prefix: 'gita_chapter',
  sourceName: 'Bhagavad Gita',
  sourceClass: 'scripture',
  tradition: 'Sanatana Dharma',
  maxChapters: 18
});

export class PramanaGitaEmbeddingRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private fallbackRetriever: PramanaManifestRetriever;
  private indexPath: string;
  private indexData: any = null;

  constructor(fallbackRetriever: PramanaManifestRetriever) {
    this.fallbackRetriever = fallbackRetriever;
    this.indexPath = path.join(process.cwd(), 'python/ai_pipeline/corpus/gita_index.json');
  }

  private loadIndex() {
    if (this.indexData) return this.indexData;
    if (!fs.existsSync(this.indexPath)) return null;
    try {
      const data = fs.readFileSync(this.indexPath, 'utf-8');
      this.indexData = JSON.parse(data);
      return this.indexData;
    } catch {
      return null;
    }
  }

  private tokenize(text: string): string[] {
    return (text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+(?:\.[a-z0-9\u0900-\u097f]+)*/g) || []);
  }

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    const index = this.loadIndex();
    if (!index) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryText = query.text.trim();
    if (!queryText) {
      return { documents: [] };
    }

    const tokens = this.tokenize(queryText);
    if (tokens.length === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    const tf: Record<string, number> = {};
    for (const t of tokens) {
      tf[t] = (tf[t] || 0) + 1;
    }

    const queryVector: Record<string, number> = {};
    let sumSq = 0;
    for (const t in tf) {
      const idf = index.idf[t] || 0;
      if (idf > 0) {
        const tfidf = tf[t] * idf;
        queryVector[t] = tfidf;
        sumSq += tfidf * tfidf;
      }
    }

    const queryNorm = Math.sqrt(sumSq);
    if (queryNorm === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryUnitVector: Record<string, number> = {};
    for (const t in queryVector) {
      queryUnitVector[t] = queryVector[t] / queryNorm;
    }

    const docsWithScores: Array<{ doc: any; score: number }> = [];
    for (const doc of index.documents) {
      let score = 0;
      for (const t in queryUnitVector) {
        if (doc.vector[t]) {
          score += queryUnitVector[t] * doc.vector[t];
        }
      }

      if (score > 0) {
        docsWithScores.push({ doc, score });
      }
    }

    if (docsWithScores.length === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    docsWithScores.sort((a, b) => b.score - a.score);

    const limit = query.topK || 5;
    const augmentedDocs: Array<{ doc: any; score: number }> = [];

    if (docsWithScores.length > 0) {
      const topDocItem = docsWithScores[0];
      augmentedDocs.push(topDocItem);

      if (topDocItem.score >= 0.4) {
        const topDoc = topDocItem.doc;
        const refParts = topDoc.ref.split('.');
        if (refParts.length === 2) {
          const ch = parseInt(refParts[0], 10);
          const v = parseInt(refParts[1], 10);

          const prevRef = `${ch}.${v - 1}`;
          const nextRef = `${ch}.${v + 1}`;

          const prevDoc = index.documents.find((d: any) => d.ref === prevRef);
          const nextDoc = index.documents.find((d: any) => d.ref === nextRef);

          if (prevDoc) {
            augmentedDocs.push({ doc: prevDoc, score: topDocItem.score - 0.1 });
          }
          if (nextDoc) {
            augmentedDocs.push({ doc: nextDoc, score: topDocItem.score - 0.12 });
          }
        }
      }

      for (const item of docsWithScores.slice(1)) {
        if (!augmentedDocs.some(x => x.doc.id === item.doc.id)) {
          if (item.score >= 0.1) {
            augmentedDocs.push(item);
          }
        }
      }
    }

    const topDocs = augmentedDocs.slice(0, limit);

    const documents: RetrievalChunk[] = topDocs.map((item) => {
      const doc = item.doc;
      const textContent = [
        doc.sanskrit ? `Sanskrit: ${doc.sanskrit}` : doc.original ? `Original: ${doc.original}` : '',
        doc.transliteration ? `Transliteration: ${doc.transliteration}` : '',
        doc.text ? `Translation: ${doc.text}` : ''
      ].filter(Boolean).join('\n');

      return {
        id: doc.id,
        content: textContent,
        score: item.score,
        metadata: {
          chunkId: doc.ref,
          docId: doc.id.split('_').slice(0, -1).join('_'),
          tradition: 'Sanatana Dharma',
          sourceName: 'Bhagavad Gita',
          sourceClass: 'scripture',
          rightsStatus: recordedRightsStatus(doc.id)
        }
      };
    });

    return {
      documents,
      provider: 'embedding-index'
    };
  }
}

const upanishadsManifestRetriever = new PramanaManifestRetriever({
  prefix: 'upanishad',
  sourceName: 'Upanishads',
  sourceClass: 'scripture',
  tradition: 'Sanatana Dharma',
  fileNames: [
    'upanishad_isha.json',
    'upanishad_kena.json',
    'upanishad_katha.json',
    'upanishad_mundaka.json',
    'upanishad_mandukya.json',
    'upanishad_prashna.json',
    'upanishad_taittiriya.json',
    'upanishad_aitareya.json',
    'upanishad_chandogya.json',
    'upanishad_brihadaranyaka.json',
    'upanishad_shvetashvatara.json'
  ]
});

export class PramanaUpanishadsEmbeddingRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private fallbackRetriever: PramanaManifestRetriever;
  private indexPath: string;
  private indexData: any = null;

  constructor(fallbackRetriever: PramanaManifestRetriever) {
    this.fallbackRetriever = fallbackRetriever;
    this.indexPath = path.join(process.cwd(), 'python/ai_pipeline/corpus/upanishads_index.json');
  }

  private loadIndex() {
    if (this.indexData) return this.indexData;
    if (!fs.existsSync(this.indexPath)) return null;
    try {
      const data = fs.readFileSync(this.indexPath, 'utf-8');
      this.indexData = JSON.parse(data);
      return this.indexData;
    } catch {
      return null;
    }
  }

  private tokenize(text: string): string[] {
    return (text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+(?:\.[a-z0-9\u0900-\u097f]+)*/g) || []);
  }

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    const index = this.loadIndex();
    if (!index) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryText = query.text.trim();
    if (!queryText) {
      return { documents: [] };
    }

    const tokens = this.tokenize(queryText);
    if (tokens.length === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    const tf: Record<string, number> = {};
    for (const t of tokens) {
      tf[t] = (tf[t] || 0) + 1;
    }

    const queryVector: Record<string, number> = {};
    let sumSq = 0;
    for (const t in tf) {
      const idf = index.idf[t] || 0;
      if (idf > 0) {
        const tfidf = tf[t] * idf;
        queryVector[t] = tfidf;
        sumSq += tfidf * tfidf;
      }
    }

    const queryNorm = Math.sqrt(sumSq);
    if (queryNorm === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryUnitVector: Record<string, number> = {};
    for (const t in queryVector) {
      queryUnitVector[t] = queryVector[t] / queryNorm;
    }

    const reqTitle = (query.filters?.title as string || '').toLowerCase();
    const lowerQuery = queryText.toLowerCase();
    const queryTokenSet = new Set(this.tokenize(lowerQuery));

    const docsWithScores: Array<{ doc: any; score: number }> = [];
    for (const doc of index.documents) {
      let score = 0;
      for (const t in queryUnitVector) {
        if (doc.vector[t]) {
          score += queryUnitVector[t] * doc.vector[t];
        }
      }

      // Explicit title / doc boosting
      const docId = (doc.id.split('_').slice(0, -1).join('_') || '').toLowerCase();
      if (reqTitle && reqTitle === docId) {
        score += 1.0;
      } else if (reqTitle && docId.includes(reqTitle)) {
        score += 0.3;
      }

      const specName = docId.replace('pathshala_upanishads_', '');
      if (specName.length > 3) {
        if (queryTokenSet.has(specName)) {
          score += 0.8;
        }
      }

      if (score > 0) {
        docsWithScores.push({ doc, score });
      }
    }

    if (docsWithScores.length === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    docsWithScores.sort((a, b) => b.score - a.score);

    const limit = query.topK || 5;
    const augmentedDocs: Array<{ doc: any; score: number }> = [];

    if (docsWithScores.length > 0) {
      const topDocItem = docsWithScores[0];
      augmentedDocs.push(topDocItem);

      if (topDocItem.score >= 0.4) {
        const topDoc = topDocItem.doc;
        const refParts = topDoc.ref.split('.');
        if (refParts.length === 2) {
          const ch = parseInt(refParts[0], 10);
          const v = parseInt(refParts[1], 10);

          const prevRef = `${ch}.${v - 1}`;
          const nextRef = `${ch}.${v + 1}`;

          const topDocId = topDoc.doc_id || topDoc.id.split('_').slice(0, -1).join('_');
          const prevDoc = index.documents.find((d: any) => d.ref === prevRef && (d.doc_id || d.id.split('_').slice(0, -1).join('_')) === topDocId);
          const nextDoc = index.documents.find((d: any) => d.ref === nextRef && (d.doc_id || d.id.split('_').slice(0, -1).join('_')) === topDocId);

          if (prevDoc) {
            augmentedDocs.push({ doc: prevDoc, score: topDocItem.score - 0.1 });
          }
          if (nextDoc) {
            augmentedDocs.push({ doc: nextDoc, score: topDocItem.score - 0.12 });
          }
        }
      }

      for (const item of docsWithScores.slice(1)) {
        if (!augmentedDocs.some(x => x.doc.id === item.doc.id)) {
          if (item.score >= 0.1) {
            augmentedDocs.push(item);
          }
        }
      }
    }

    const topDocs = augmentedDocs.slice(0, limit);

    const documents: RetrievalChunk[] = topDocs.map((item) => {
      const doc = item.doc;
      const textContent = [
        doc.sanskrit ? `Sanskrit: ${doc.sanskrit}` : doc.original ? `Original: ${doc.original}` : '',
        doc.transliteration ? `Transliteration: ${doc.transliteration}` : '',
        doc.text ? `Translation: ${doc.text}` : ''
      ].filter(Boolean).join('\n');

      return {
        id: doc.id,
        content: textContent,
        score: item.score,
        metadata: {
          chunkId: doc.ref,
          docId: doc.id.split('_').slice(0, -1).join('_'),
          tradition: 'Sanatana Dharma',
          sourceName: 'Upanishads',
          sourceClass: 'scripture',
          rightsStatus: recordedRightsStatus(doc.id)
        }
      };
    });

    return {
      documents,
      provider: 'embedding-index'
    };
  }
}

// pathshala_gita / pathshala_upanishads are registered further down (after
// PramanaDenseEmbeddingRetriever is defined) with the dense retrievers -- see
// the cutover note there. PramanaGitaEmbeddingRetriever and
// PramanaUpanishadsEmbeddingRetriever (the sparse TF-IDF retrievers, defined
// above) are deliberately left unregistered but present: an instant one-line
// rollback (swap the two `new PramanaDenseEmbeddingRetriever(...)` calls below
// back to `new PramanaGitaEmbeddingRetriever(gitaManifestRetriever)` /
// `new PramanaUpanishadsEmbeddingRetriever(upanishadsManifestRetriever)`) if
// the dense path misbehaves in production.

/**
 * Real dense-embedding retriever (query-time embedQuery(), not TF-IDF),
 * built alongside -- not replacing -- the sparse retrievers above. Not yet
 * used by any live corpus key: registered under 'pathshala_gita_dense' /
 * 'pathshala_upanishads_dense' so scripts/compare_retrieval.ts and
 * scripts/compare_upanishads_retrieval.ts can prove quality improvement
 * before any cutover (plan step 3), and the score thresholds below are
 * placeholders pending step 4's empirical re-tuning against real dense-score
 * distributions, not the TF-IDF-tuned 0.4/0.1 values the sparse retrievers
 * above use -- dense cosine scores have a different distribution shape.
 */
/**
 * Forms of address and speaker labels that recur through the verses ("O Arjuna", "O Krishna",
 * "The Blessed Lord said"). They say nothing about a verse's topic, so they must not earn the
 * lexical lift: with them, a question mentioning Krishna lifted 6.34 ("... O Krishna") above 6.26.
 */
const ADDRESS_TERMS: ReadonlySet<string> = new Set([
  'krishna', 'arjuna', 'partha', 'bharata', 'kaunteya', 'dhananjaya', 'keshava', 'madhava',
  'govinda', 'kunti', 'pritha', 'pandava', 'lord', 'blessed', 'said',
]);

/** Dense results scoring below this cosine never enter the result list (noise ceiling was ~0.21). */
const TAIL_MIN_SCORE = 0.35;
/** How many results are ranked purely by relevance before any neighbouring verse is added. */
const RANKED_RESULTS_BEFORE_NEIGHBOURS = 3;

export class PramanaDenseEmbeddingRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private fallbackRetriever: PramanaManifestRetriever;
  private indexPath: string;
  private sourceName: string;
  private tradition: string;
  private sourceClass: string;
  private indexData: any = null;
  private documentFrequency: Map<string, number> | null = null;

  constructor(
    fallbackRetriever: PramanaManifestRetriever,
    indexPath: string,
    sourceName: string,
    tradition: string,
    sourceClass: string = 'scripture',
    /** How much a matching word may lift a passage in the ranking. Never changes the reported score. */
    private lexical: { weight: number; cap: number } = { weight: 0.01, cap: 0.08 }
  ) {
    this.fallbackRetriever = fallbackRetriever;
    this.indexPath = indexPath;
    this.sourceName = sourceName;
    this.tradition = tradition;
    this.sourceClass = sourceClass;
  }

  private loadIndex() {
    if (this.indexData) return this.indexData;
    if (!fs.existsSync(this.indexPath)) return null;
    try {
      const data = fs.readFileSync(this.indexPath, 'utf-8');
      this.indexData = JSON.parse(data);
      // Cache document frequencies once per process. A small lexical lift lets
      // exact topical words win near-tied dense matches (for example, "wavering
      // mind" should rank Gita 6.26 above the semantically adjacent 8.8).
      const frequencies = new Map<string, number>();
      for (const doc of this.indexData.documents ?? []) {
        const terms = new Set(`${doc.heading ?? ''} ${doc.text ?? ''}`.toLowerCase().match(/[a-z]{3,}/g) ?? []);
        for (const term of terms) frequencies.set(term, (frequencies.get(term) ?? 0) + 1);
      }
      this.documentFrequency = frequencies;
      return this.indexData;
    } catch {
      return null;
    }
  }

  private static cosine(a: number[], b: number[]): number {
    let dot = 0;
    for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
    return dot; // both vectors are already L2-normalized at embed time
  }

  // Matches chat-grounding.ts's own hasVersePattern check. An explicit chapter.verse
  // reference ("Gita 2.47", "what does verse 18.66 mean") is not a task dense
  // embeddings can do: a chapter/verse number carries almost no semantic content, so
  // the model can't distinguish "2.47" from "2.20" and returns generically-similar
  // unrelated verses instead -- confirmed by direct testing at cutover time (plan
  // step 5): even richly-worded citation queries like "Can you explain what Bhagavad
  // Gita 2.47 teaches about detachment from results?" missed the cited verse
  // entirely. The manifest/heuristic retriever already solves exact-citation lookup
  // precisely via direct reference-segment matching (see parseReferenceSegments),
  // robust to whatever prose surrounds the reference -- route there instead of
  // running a dense query that's guaranteed to be wrong.
  private static readonly VERSE_REFERENCE_PATTERN = /\b\d+(?:[.:]\d+)+\b/;

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    const queryText = query.text.trim();
    if (!queryText) {
      return { documents: [] };
    }

    if (PramanaDenseEmbeddingRetriever.VERSE_REFERENCE_PATTERN.test(queryText)) {
      return this.fallbackRetriever.retrieve(query);
    }

    const index = this.loadIndex();
    if (!index) {
      return this.fallbackRetriever.retrieve(query);
    }

    const { embedQuery } = await import('./embedding-model');
    const queryVector = await embedQuery(queryText);

    const docsWithScores: Array<{ doc: any; score: number; rankingScore: number }> = [];
    const queryTerms = new Set((queryText.toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((term) => !ADDRESS_TERMS.has(term)));
    for (const doc of index.documents) {
      const score = PramanaDenseEmbeddingRetriever.cosine(queryVector, doc.vector);
      if (score > 0) {
        const documentText = `${doc.heading ?? ''} ${doc.text ?? ''} ${doc.transliteration ?? ''} ${doc.sanskrit ?? ''} ${doc.original ?? ''}`.toLowerCase();
        let lexicalLift = 0;
        for (const term of queryTerms) {
          if (!new RegExp(`\\b${term}\\b`).test(documentText)) continue;
          const frequency = this.documentFrequency?.get(term) ?? 0;
          const inverseDocumentFrequency = Math.log((index.documents.length + 1) / (frequency + 1));
          lexicalLift += inverseDocumentFrequency * this.lexical.weight;
        }
        // Keep dense cosine as the relevance gate and public score; lexical
        // evidence only breaks close ranking ties and cannot make an off-topic
        // result pass the grounding threshold by itself.
        docsWithScores.push({ doc, score, rankingScore: score + Math.min(this.lexical.cap, lexicalLift) });
      }
    }

    if (docsWithScores.length === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    docsWithScores.sort((a, b) => b.rankingScore - a.rankingScore);

    const limit = query.topK || 5;
    const augmentedDocs: Array<{ doc: any; score: number }> = [];

    const topDocItem = docsWithScores[0];
    augmentedDocs.push(topDocItem);

    // The best-ranked verses come first. Chat reads only the first three results, and
    // the neighbour splice used to take slots 2 and 3 whenever the top verse scored
    // >= 0.5, so a confident but wrong top verse pushed the right one (often rank 2 or
    // 3) out of what the model saw. Measured on the first 44 Gita gold cases that cost
    // 6 hits in the top 3 (26 vs 32) and 5 in the top 5; ranking first and appending
    // neighbours after the third result recovers them and still returns the surrounding verses.
    // Same relevance floor as the tail below, so noise cannot enter early.
    for (const item of docsWithScores.slice(1, RANKED_RESULTS_BEFORE_NEIGHBOURS)) {
      if (item.score >= TAIL_MIN_SCORE) augmentedDocs.push(item);
    }

    // Neighbor splice, guarded by doc id so a multi-book corpus (Upanishads)
    // never pulls in a different book's adjacent verse. Threshold re-tuned
    // (plan step 4) against real dense-score data: off-topic negative
    // controls ("capital of France", "chocolate cake recipe") topped out
    // at ~0.21 across both corpora, while confidently-correct top-1 hits on
    // real natural-language/paraphrase queries (e.g. "give up everything
    // and surrender to God" -> Gita 18.66) consistently scored >=0.54. 0.5
    // sits just below that cluster with a wide margin above the noise
    // floor, so splicing only fires when the top result is a genuine,
    // confident match worth pulling surrounding verses for -- not a
    // TF-IDF-derived guess ported over unchanged.
    if (topDocItem.score >= 0.5 && this.sourceClass === 'scripture') {
      const topDoc = topDocItem.doc;
      // Two-part (Gita 2.47) and three-part (Katha 1.3.3) refs both splice
      // the adjacent verses of the same section.
      const adjacent = adjacentVerseRefs(String(topDoc.ref));
      if (adjacent) {
        const prevRef = adjacent.prev;
        const nextRef = adjacent.next;
        const sameDoc = (d: any) => (d.upanishad ?? d.chapter) === (topDoc.upanishad ?? topDoc.chapter);

        const prevDoc = index.documents.find((d: any) => d.ref === prevRef && sameDoc(d));
        const nextDoc = index.documents.find((d: any) => d.ref === nextRef && sameDoc(d));

        if (prevDoc && !augmentedDocs.some((x) => x.doc.id === prevDoc.id)) {
          augmentedDocs.push({ doc: prevDoc, score: topDocItem.score - 0.1 });
        }
        if (nextDoc && !augmentedDocs.some((x) => x.doc.id === nextDoc.id)) {
          augmentedDocs.push({ doc: nextDoc, score: topDocItem.score - 0.12 });
        }
      }
    }

    // Tail inclusion. Re-tuned (plan step 4) from a 0.3 placeholder to 0.35:
    // same real-data analysis showed the negative-control noise ceiling at
    // ~0.21, so 0.3 left only ~0.09 of margin. 0.35 keeps a full topically-
    // related cluster (e.g. multiple duty/action verses for a karma-yoga
    // paraphrase query, several scoring 0.4-0.55) while adding real headroom
    // above pure noise.
    for (const item of docsWithScores.slice(1)) {
      if (!augmentedDocs.some((x) => x.doc.id === item.doc.id) && item.score >= TAIL_MIN_SCORE) {
        augmentedDocs.push(item);
      }
    }

    const topDocs = augmentedDocs.slice(0, limit);

    const documents: RetrievalChunk[] = topDocs.map((item) => {
      const doc = item.doc;
      const textContent = [
        doc.sanskrit ? `Sanskrit: ${doc.sanskrit}` : doc.original ? `Original: ${doc.original}` : '',
        doc.transliteration ? `Transliteration: ${doc.transliteration}` : '',
        doc.story_title ? `Story: ${doc.story_title}` : '',
        doc.text ? `Translation: ${doc.text}` : '',
        doc.curated_lesson ? `Shoonaya retelling (curated, not a translation): ${doc.curated_lesson}` : ''
      ].filter(Boolean).join('\n');

      return {
        id: doc.id,
        content: textContent,
        score: item.score,
        metadata: {
          chunkId: doc.ref,
          docId: doc.id.split('_').slice(0, -1).join('_'),
          tradition: doc.tradition || this.tradition,
          sourceName: doc.source_name || this.sourceName,
          sourceClass: doc.source_class || this.sourceClass,
          rightsStatus: this.fallbackRetriever.rightsStatusOf(doc.id)
        }
      };
    });

    return {
      documents,
      provider: 'dense-embedding-index'
    };
  }
}

const gitaDenseRetriever = new PramanaDenseEmbeddingRetriever(
  gitaManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/gita_index_dense.json'),
  'Bhagavad Gita',
  'Sanatana Dharma'
);
const upanishadsDenseRetriever = new PramanaDenseEmbeddingRetriever(
  upanishadsManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/upanishads_index_dense.json'),
  'Upanishads',
  'Sanatana Dharma'
);

// Cutover (plan step 5): pathshala_gita/pathshala_upanishads, the corpus keys every
// live caller (chat grounding, Pathshala explain) actually resolves through
// SimpleCorpusSelector/explicit corpus filters, now serve dense retrieval. Verified
// first via scripts/compare_retrieval.ts and scripts/compare_upanishads_retrieval.ts
// (step 3) and re-tuned thresholds against real score data (step 4). The
// `_dense`-suffixed keys stay registered too, so both comparison scripts keep working
// unchanged for future regression checks.
PramanaRetrieverSelector.register('pathshala_gita', gitaDenseRetriever);
PramanaRetrieverSelector.register('pathshala_upanishads', upanishadsDenseRetriever);
PramanaRetrieverSelector.register('pathshala_gita_dense', gitaDenseRetriever);
PramanaRetrieverSelector.register('pathshala_upanishads_dense', upanishadsDenseRetriever);

const kathaManifestRetriever = new PramanaManifestRetriever({
  prefix: 'katha_chapter',
  sourceName: 'Puranic Katha',
  sourceClass: 'narrative',
  tradition: 'Bhakti',
  maxChapters: 5
});
const kathaDenseRetriever = new PramanaDenseEmbeddingRetriever(
  kathaManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/katha_index_dense.json'),
  'Puranic Katha',
  'Bhakti',
  'narrative'
);

const panchatantraManifestRetriever = new PramanaManifestRetriever({
  prefix: 'panchatantra_chapter',
  sourceName: 'Panchatantra',
  sourceClass: 'narrative',
  tradition: 'Moral',
  maxChapters: 10
});
const panchatantraDenseRetriever = new PramanaDenseEmbeddingRetriever(
  panchatantraManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/panchatantra_index_dense.json'),
  'Panchatantra',
  'Moral',
  'narrative'
);

PramanaRetrieverSelector.register('bhakti_katha', kathaDenseRetriever);
PramanaRetrieverSelector.register('bhakti_katha_dense', kathaDenseRetriever);
PramanaRetrieverSelector.register('bhakti_panchatantra', panchatantraDenseRetriever);
PramanaRetrieverSelector.register('bhakti_panchatantra_dense', panchatantraDenseRetriever);

export class PramanaGurbaniEmbeddingRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private fallbackRetriever: PramanaManifestRetriever;
  private indexPath: string;
  private indexData: any = null;

  constructor(fallbackRetriever: PramanaManifestRetriever) {
    this.fallbackRetriever = fallbackRetriever;
    this.indexPath = path.join(process.cwd(), 'python/ai_pipeline/corpus/gurbani_index.json');
  }

  private loadIndex() {
    if (this.indexData) return this.indexData;
    if (!fs.existsSync(this.indexPath)) return null;
    try {
      const data = fs.readFileSync(this.indexPath, 'utf-8');
      this.indexData = JSON.parse(data);
      return this.indexData;
    } catch {
      return null;
    }
  }

  private tokenize(text: string): string[] {
    return (text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+(?:\.[a-z0-9\u0900-\u097f]+)*/g) || []);
  }

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    const index = this.loadIndex();
    if (!index) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryText = query.text.trim();
    if (!queryText) {
      return { documents: [] };
    }

    const tokens = this.tokenize(queryText);
    if (tokens.length === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    const tf: Record<string, number> = {};
    for (const t of tokens) {
      tf[t] = (tf[t] || 0) + 1;
    }

    const queryVector: Record<string, number> = {};
    let sumSq = 0;
    for (const t in tf) {
      const idf = index.idf[t] || 0;
      if (idf > 0) {
        const tfidf = tf[t] * idf;
        queryVector[t] = tfidf;
        sumSq += tfidf * tfidf;
      }
    }

    const queryNorm = Math.sqrt(sumSq);
    if (queryNorm === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryUnitVector: Record<string, number> = {};
    for (const t in queryVector) {
      queryUnitVector[t] = queryVector[t] / queryNorm;
    }

    const docsWithScores: Array<{ doc: any; score: number }> = [];
    for (const doc of index.documents) {
      let score = 0;
      for (const t in queryUnitVector) {
        if (doc.vector[t]) {
          score += queryUnitVector[t] * doc.vector[t];
        }
      }

      if (score > 0) {
        docsWithScores.push({ doc, score });
      }
    }

    if (docsWithScores.length === 0) {
      return this.fallbackRetriever.retrieve(query);
    }

    docsWithScores.sort((a, b) => b.score - a.score);

    const limit = query.topK || 5;
    const augmentedDocs: Array<{ doc: any; score: number }> = [];

    if (docsWithScores.length > 0) {
      const topDocItem = docsWithScores[0];
      augmentedDocs.push(topDocItem);

      if (topDocItem.score >= 0.3) {
        const topDoc = topDocItem.doc;
        const refParts = topDoc.ref.split('.');
        if (refParts.length === 2) {
          const ch = parseInt(refParts[0], 10);
          const v = parseInt(refParts[1], 10);

          const prevRef = `${ch}.${v - 1}`;
          const nextRef = `${ch}.${v + 1}`;

          const prevDoc = index.documents.find((d: any) => d.ref === prevRef);
          const nextDoc = index.documents.find((d: any) => d.ref === nextRef);

          if (prevDoc) {
            augmentedDocs.push({ doc: prevDoc, score: topDocItem.score - 0.1 });
          }
          if (nextDoc) {
            augmentedDocs.push({ doc: nextDoc, score: topDocItem.score - 0.12 });
          }
        }
      }

      for (const item of docsWithScores.slice(1)) {
        if (!augmentedDocs.some(x => x.doc.id === item.doc.id)) {
          if (item.score >= 0.1) {
            augmentedDocs.push(item);
          }
        }
      }
    }

    const topDocs = augmentedDocs.slice(0, limit);

    const documents: RetrievalChunk[] = topDocs.map((item) => {
      const doc = item.doc;
      const textContent = [
        doc.original ? `Original: ${doc.original}` : '',
        doc.transliteration ? `Transliteration: ${doc.transliteration}` : '',
        doc.text ? `Translation: ${doc.text}` : ''
      ].filter(Boolean).join('\n');

      return {
        id: doc.id,
        content: textContent,
        score: item.score,
        metadata: {
          chunkId: doc.ref,
          docId: doc.id.split('_').slice(0, -1).join('_'),
          tradition: 'Sikhi',
          sourceName: 'Sri Guru Granth Sahib Ji',
          sourceClass: 'scripture',
          rightsStatus: recordedRightsStatus(doc.id)
        }
      };
    });

    return {
      documents,
      provider: 'embedding-index'
    };
  }
}

const gurbaniManifestRetriever = new PramanaManifestRetriever({
  prefix: 'sikh_gurbani',
  sourceName: 'Sri Guru Granth Sahib Ji',
  sourceClass: 'scripture',
  tradition: 'Sikhi',
  maxChapters: 0,
  fileNames: [
    'sikh_gurbani_japji.json',
    'sikh_gurbani_anand_sahib.json',
    'sikh_gurbani_rehras_sahib.json'
  ]
});

const gurbaniDenseRetriever = new PramanaDenseEmbeddingRetriever(
  gurbaniManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/gurbani_index_dense.json'),
  'Sri Guru Granth Sahib Ji',
  'Sikhi'
);
PramanaRetrieverSelector.register('sikh_gurbani', gurbaniDenseRetriever);
PramanaRetrieverSelector.register('sikh_gurbani_dense', gurbaniDenseRetriever);
PramanaRetrieverSelector.register('sikh_gurbani_sparse', new PramanaGurbaniEmbeddingRetriever(gurbaniManifestRetriever));

export class PramanaGenericEmbeddingRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private fallbackRetriever: PramanaRetriever<RetrievalChunkMetadata>;
  private indexPath: string;
  private tradition: string;
  private sourceName: string;
  private indexData: any = null;

  constructor(fallbackRetriever: PramanaRetriever<RetrievalChunkMetadata>, indexPath: string, tradition: string, sourceName: string) {
    this.fallbackRetriever = fallbackRetriever;
    this.indexPath = indexPath;
    this.tradition = tradition;
    this.sourceName = sourceName;
  }

  private loadIndex() {
    if (this.indexData) return this.indexData;
    if (!fs.existsSync(this.indexPath)) return null;
    try {
      const data = fs.readFileSync(this.indexPath, 'utf-8');
      this.indexData = JSON.parse(data);
      return this.indexData;
    } catch {
      return null;
    }
  }

  private tokenize(text: string): string[] {
    return (text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+(?:\.[a-z0-9\u0900-\u097f]+)*/g) || []);
  }

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    const index = this.loadIndex();
    if (!index) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryText = query.text.trim();
    if (!queryText) return { documents: [] };

    const tokens = this.tokenize(queryText);
    if (tokens.length === 0) return this.fallbackRetriever.retrieve(query);

    const tf: Record<string, number> = {};
    for (const t of tokens) {
      tf[t] = (tf[t] || 0) + 1;
    }

    const queryVector: Record<string, number> = {};
    let sumSq = 0;
    for (const t in tf) {
      const idf = index.idf[t] || 0;
      if (idf > 0) {
        const tfidf = tf[t] * idf;
        queryVector[t] = tfidf;
        sumSq += tfidf * tfidf;
      }
    }

    const queryNorm = Math.sqrt(sumSq);
    if (queryNorm === 0) return this.fallbackRetriever.retrieve(query);

    const queryUnitVector: Record<string, number> = {};
    for (const t in queryVector) {
      queryUnitVector[t] = queryVector[t] / queryNorm;
    }

    const docsWithScores: Array<{ doc: any; score: number }> = [];
    for (const doc of index.documents) {
      let score = 0;
      for (const t in queryUnitVector) {
        if (doc.vector[t]) score += queryUnitVector[t] * doc.vector[t];
      }
      if (score > 0) docsWithScores.push({ doc, score });
    }

    if (docsWithScores.length === 0) return this.fallbackRetriever.retrieve(query);

    docsWithScores.sort((a, b) => b.score - a.score);

    const limit = query.topK || 5;
    const augmentedDocs: Array<{ doc: any; score: number }> = [];

    if (docsWithScores.length > 0) {
      const topDocItem = docsWithScores[0];
      augmentedDocs.push(topDocItem);

      if (topDocItem.score >= 0.3) {
        const topDoc = topDocItem.doc;
        const refParts = topDoc.ref.split('.');
        if (refParts.length >= 2) {
          const ch = parseInt(refParts[0], 10);
          const v = parseInt(refParts[1], 10);

          const prevRef = `${ch}.${v - 1}`;
          const nextRef = `${ch}.${v + 1}`;

          const prevDoc = index.documents.find((d: any) => d.ref === prevRef);
          const nextDoc = index.documents.find((d: any) => d.ref === nextRef);

          if (prevDoc) augmentedDocs.push({ doc: prevDoc, score: topDocItem.score - 0.1 });
          if (nextDoc) augmentedDocs.push({ doc: nextDoc, score: topDocItem.score - 0.12 });
        }
      }

      for (const item of docsWithScores.slice(1)) {
        if (!augmentedDocs.some(x => x.doc.id === item.doc.id)) {
          if (item.score >= 0.1) augmentedDocs.push(item);
        }
      }
    }

    const topDocs = augmentedDocs.slice(0, limit);

    const documents: RetrievalChunk[] = topDocs.map((item) => {
      const doc = item.doc;
      const textContent = [
        doc.sanskrit ? `Sanskrit: ${doc.sanskrit}` : doc.original ? `Original: ${doc.original}` : '',
        doc.transliteration ? `Transliteration: ${doc.transliteration}` : '',
        doc.text ? `Translation: ${doc.text}` : ''
      ].filter(Boolean).join('\n');

      return {
        id: doc.id,
        content: textContent,
        score: item.score,
        metadata: {
          chunkId: doc.ref,
          docId: doc.id.split('_').slice(0, -1).join('_'),
          tradition: this.tradition,
          sourceName: doc.source_name || index.metadata?.source_name || this.sourceName,
          sourceClass: doc.source_class || index.metadata?.source_class || 'scripture',
          rightsStatus: recordedRightsStatus(doc.id)
        }
      };
    });

    return { documents, provider: 'embedding-index' };
  }
}

const buddhistManifestRetriever = new PramanaManifestRetriever({
  prefix: 'buddhist_dhamma',
  sourceName: 'Buddhist Dhamma Texts',
  sourceClass: 'scripture',
  tradition: 'Buddhism',
  maxChapters: 1
});
const buddhistDenseRetriever = new PramanaDenseEmbeddingRetriever(
  buddhistManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/buddhist_dhamma_index_dense.json'),
  'Buddhist Dhamma Texts',
  'Buddhism'
);
PramanaRetrieverSelector.register('buddhist_dhamma', buddhistDenseRetriever);
PramanaRetrieverSelector.register('buddhist_dhamma_dense', buddhistDenseRetriever);
PramanaRetrieverSelector.register('buddhist_dhamma_sparse', new PramanaGenericEmbeddingRetriever(
  buddhistManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/buddhist_dhamma_index.json'),
  'Buddhism',
  'Buddhist Dhamma Texts'
));

const jainManifestRetriever = new PramanaManifestRetriever({
  prefix: 'jain_dharma',
  sourceName: 'Jain Dharma Agamas',
  sourceClass: 'scripture',
  tradition: 'Jainism',
  maxChapters: 0,
  fileNames: [
    'jain_dharma.json',
    'jain_kalpa_sutra.json',
    'jain_tattvartha_sutra.json'
  ]
});
const jainDenseRetriever = new PramanaDenseEmbeddingRetriever(
  jainManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/jain_dharma_index_dense.json'),
  'Jain Dharma Agamas',
  'Jainism'
);
PramanaRetrieverSelector.register('jain_dharma', jainDenseRetriever);
PramanaRetrieverSelector.register('jain_dharma_dense', jainDenseRetriever);
PramanaRetrieverSelector.register('jain_dharma_sparse', new PramanaGenericEmbeddingRetriever(
  jainManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/jain_dharma_index.json'),
  'Jainism',
  'Jain Dharma Agamas'
));

const ramayanaManifestRetriever = new PramanaManifestRetriever({
  prefix: 'valmiki_ramayana',
  sourceName: 'Valmiki Ramayana',
  sourceClass: 'translation',
  tradition: 'Sanatana Dharma',
  maxChapters: 6,
  fileNames: [
    'valmiki_ramayana_bala.json',
    'valmiki_ramayana_ayodhya.json',
    'valmiki_ramayana_aranya.json',
    'valmiki_ramayana_kishkindha.json',
    'valmiki_ramayana_sundara.json',
    'valmiki_ramayana_yuddha.json'
  ]
});
const ramayanaDenseRetriever = new PramanaDenseEmbeddingRetriever(
  ramayanaManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/valmiki_ramayana_index_dense.json'),
  'Valmiki Ramayana',
  'Sanatana Dharma',
  'translation'
);
PramanaRetrieverSelector.register('valmiki_ramayana', ramayanaDenseRetriever);
PramanaRetrieverSelector.register('valmiki_ramayana_dense', ramayanaDenseRetriever);
PramanaRetrieverSelector.register('valmiki_ramayana_sparse', new PramanaGenericEmbeddingRetriever(
  ramayanaManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/valmiki_ramayana_index.json'),
  'Sanatana Dharma',
  'Valmiki Ramayana'
));

const ramcharitmanasManifestRetriever = new PramanaManifestRetriever({
  prefix: 'tulsidas_ramcharitmanas',
  sourceName: 'Goswami Tulsidas Ramcharitmanas',
  sourceClass: 'translation',
  tradition: 'Sanatana Dharma',
  maxChapters: 7,
  fileNames: [
    'tulsidas_ramcharitmanas_sundara.json',
  ],
});
const ramcharitmanasDenseRetriever = new PramanaDenseEmbeddingRetriever(
  ramcharitmanasManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/tulsidas_ramcharitmanas_index_dense.json'),
  'Goswami Tulsidas Ramcharitmanas',
  'Sanatana Dharma',
  'translation'
);
PramanaRetrieverSelector.register('tulsidas_ramcharitmanas', ramcharitmanasDenseRetriever);
PramanaRetrieverSelector.register('tulsidas_ramcharitmanas_dense', ramcharitmanasDenseRetriever);
PramanaRetrieverSelector.register('tulsidas_ramcharitmanas_sparse', new PramanaGenericEmbeddingRetriever(
  ramcharitmanasManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/tulsidas_ramcharitmanas_index.json'),
  'Sanatana Dharma',
  'Goswami Tulsidas Ramcharitmanas'
));

const yogaManifestRetriever = new PramanaManifestRetriever({
  prefix: 'yoga_sutras',
  sourceName: 'Patanjali Yoga Sutras',
  sourceClass: 'scripture',
  tradition: 'Yoga / Sanatana Dharma',
  maxChapters: 4,
  fileNames: ['yoga_sutras.json'],
});
const yogaDenseRetriever = new PramanaDenseEmbeddingRetriever(
  yogaManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/yoga_sutras_index_dense.json'),
  'Patanjali Yoga Sutras',
  'Yoga / Sanatana Dharma',
  'scripture'
);
PramanaRetrieverSelector.register('yoga_sutras', yogaDenseRetriever);
PramanaRetrieverSelector.register('yoga_sutras_dense', yogaDenseRetriever);

const jyotishManifestRetriever = new PramanaManifestRetriever({
  prefix: 'jyotish_classics',
  sourceName: 'Brihat Parashara Hora Shastra & Phaladeepika',
  sourceClass: 'scripture',
  tradition: 'Vedic Jyotish Shastra',
  maxChapters: 1,
  fileNames: ['jyotish_classics.json'],
});
const jyotishDenseRetriever = new PramanaDenseEmbeddingRetriever(
  jyotishManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/jyotish_classics_index_dense.json'),
  'Brihat Parashara Hora Shastra & Phaladeepika',
  'Vedic Jyotish Shastra',
  'scripture'
);
PramanaRetrieverSelector.register('jyotish_classics', jyotishDenseRetriever);
PramanaRetrieverSelector.register('jyotish_classics_dense', jyotishDenseRetriever);

const dharmasindhuManifestRetriever = new PramanaManifestRetriever({
  prefix: 'dharmasindhu',
  sourceName: 'Dharmasindhu of Kashinatha Upadhyaya',
  sourceClass: 'dharmashastra_digest',
  tradition: 'Sanatana Dharma',
  maxChapters: 3,
  fileNames: ['dharmasindhu.json'],
});
const dharmasindhuDenseRetriever = new PramanaDenseEmbeddingRetriever(
  dharmasindhuManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/dharmasindhu_index_dense.json'),
  'Dharmasindhu of Kashinatha Upadhyaya',
  'Sanatana Dharma',
  'dharmashastra_digest',
  // Rules on neighbouring rites read alike, so the name of the rite or tithi counts for more here.
  { weight: 0.02, cap: 0.2 }
);
PramanaRetrieverSelector.register('dharmasindhu', dharmasindhuDenseRetriever);
PramanaRetrieverSelector.register('dharmasindhu_dense', dharmasindhuDenseRetriever);

const vratPuranaManifestRetriever = new PramanaManifestRetriever({
  prefix: 'vrat_purana_verses',
  sourceName: 'Puranas',
  sourceClass: 'scripture',
  tradition: 'Sanatana Dharma',
  maxChapters: 1,
  fileNames: ['vrat_purana_verses.json'],
});
const vratPuranaDenseRetriever = new PramanaDenseEmbeddingRetriever(
  vratPuranaManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/vrat_purana_verses_index_dense.json'),
  'Puranas',
  'Sanatana Dharma',
  'scripture'
);
PramanaRetrieverSelector.register('vrat_purana_verses', vratPuranaDenseRetriever);
PramanaRetrieverSelector.register('vrat_purana_verses_dense', vratPuranaDenseRetriever);

const bhaktiManifestRetriever = new PramanaManifestRetriever({
  prefix: 'bhakti_sutras',
  sourceName: 'Narada Bhakti Sutras',
  sourceClass: 'scripture',
  tradition: 'Bhakti / Sanatana Dharma',
  maxChapters: 1,
  fileNames: ['bhakti_sutras.json'],
});
const bhaktiDenseRetriever = new PramanaDenseEmbeddingRetriever(
  bhaktiManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/bhakti_sutras_index_dense.json'),
  'Narada Bhakti Sutras',
  'Bhakti / Sanatana Dharma',
  'scripture'
);
PramanaRetrieverSelector.register('bhakti_sutras', bhaktiDenseRetriever);
PramanaRetrieverSelector.register('bhakti_sutras_dense', bhaktiDenseRetriever);

const vedicStotrasManifestRetriever = new PramanaManifestRetriever({
  prefix: 'vedic_suktas_stotras',
  sourceName: 'Classical Vedic Suktas & Stotras',
  sourceClass: 'scripture',
  tradition: 'Vedic / Sanatana Dharma',
  maxChapters: 1,
  fileNames: ['vedic_suktas_stotras.json'],
});
const vedicStotrasDenseRetriever = new PramanaDenseEmbeddingRetriever(
  vedicStotrasManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/vedic_suktas_stotras_index_dense.json'),
  'Classical Vedic Suktas & Stotras',
  'Vedic / Sanatana Dharma',
  'scripture'
);
PramanaRetrieverSelector.register('vedic_suktas_stotras', vedicStotrasDenseRetriever);
PramanaRetrieverSelector.register('vedic_suktas_stotras_dense', vedicStotrasDenseRetriever);

const kabirManifestRetriever = new PramanaManifestRetriever({
  prefix: 'sant_kabir',
  sourceName: 'Sant Kabir',
  sourceClass: 'scripture',
  tradition: 'Sant Mat / Bhakti',
  maxChapters: 1,
});
const kabirDenseRetriever = new PramanaDenseEmbeddingRetriever(
  kabirManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/sant_kabir_index_dense.json'),
  'Sant Kabir',
  'Sant Mat / Bhakti'
);

const tirukkuralManifestRetriever = new PramanaManifestRetriever({
  prefix: 'tamil_tirukkural',
  sourceName: 'Tirukkural',
  sourceClass: 'scripture',
  tradition: 'Tamil Sangam',
  maxChapters: 1,
});
const tirukkuralDenseRetriever = new PramanaDenseEmbeddingRetriever(
  tirukkuralManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/tamil_tirukkural_index_dense.json'),
  'Tirukkural',
  'Tamil Sangam'
);

const shantiManifestRetriever = new PramanaManifestRetriever({
  prefix: 'mahabharata_shanti',
  sourceName: 'Mahabharata - Shanti Parva',
  sourceClass: 'scripture',
  tradition: 'Itihasa',
  maxChapters: 1,
});
const shantiDenseRetriever = new PramanaDenseEmbeddingRetriever(
  shantiManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/mahabharata_shanti_index_dense.json'),
  'Mahabharata - Shanti Parva',
  'Itihasa'
);

const shaivaKashmirManifestRetriever = new PramanaManifestRetriever({
  prefix: 'shaiva_kashmir',
  sourceName: 'Shiva Sutras',
  sourceClass: 'scripture',
  tradition: 'Kashmir Shaivism',
  maxChapters: 1,
});
const shaivaKashmirDenseRetriever = new PramanaDenseEmbeddingRetriever(
  shaivaKashmirManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/shaiva_kashmir_index_dense.json'),
  'Shiva Sutras',
  'Kashmir Shaivism'
);

const tamilPrabandhamManifestRetriever = new PramanaManifestRetriever({
  prefix: 'tamil_prabandham',
  sourceName: 'Naalayira Divya Prabandham',
  sourceClass: 'scripture',
  tradition: 'Sri Vaishnavism',
  maxChapters: 1,
});
const tamilPrabandhamDenseRetriever = new PramanaDenseEmbeddingRetriever(
  tamilPrabandhamManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/tamil_prabandham_index_dense.json'),
  'Naalayira Divya Prabandham',
  'Sri Vaishnavism'
);

const tamilTiruvachakamManifestRetriever = new PramanaManifestRetriever({
  prefix: 'tamil_tiruvachakam',
  sourceName: 'Tiruvachakam',
  sourceClass: 'scripture',
  tradition: 'Shaiva Siddhanta',
  maxChapters: 1,
});
const tamilTiruvachakamDenseRetriever = new PramanaDenseEmbeddingRetriever(
  tamilTiruvachakamManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/tamil_tiruvachakam_index_dense.json'),
  'Tiruvachakam',
  'Shaiva Siddhanta'
);

const dasamGranthManifestRetriever = new PramanaManifestRetriever({
  prefix: 'sikh_dasam_granth',
  sourceName: 'Dasam Granth',
  sourceClass: 'scripture',
  tradition: 'Sikhism',
  maxChapters: 1,
});
const dasamGranthDenseRetriever = new PramanaDenseEmbeddingRetriever(
  dasamGranthManifestRetriever,
  path.join(process.cwd(), 'python/ai_pipeline/corpus/sikh_dasam_granth_index_dense.json'),
  'Dasam Granth',
  'Sikhism'
);

PramanaRetrieverSelector.register('sant_kabir', kabirDenseRetriever);
PramanaRetrieverSelector.register('sant_kabir_dense', kabirDenseRetriever);
PramanaRetrieverSelector.register('tamil_tirukkural', tirukkuralDenseRetriever);
PramanaRetrieverSelector.register('tamil_tirukkural_dense', tirukkuralDenseRetriever);
PramanaRetrieverSelector.register('mahabharata_shanti', shantiDenseRetriever);
PramanaRetrieverSelector.register('mahabharata_shanti_dense', shantiDenseRetriever);
PramanaRetrieverSelector.register('shaiva_kashmir', shaivaKashmirDenseRetriever);
PramanaRetrieverSelector.register('shaiva_kashmir_dense', shaivaKashmirDenseRetriever);
PramanaRetrieverSelector.register('tamil_prabandham', tamilPrabandhamDenseRetriever);
PramanaRetrieverSelector.register('tamil_prabandham_dense', tamilPrabandhamDenseRetriever);
PramanaRetrieverSelector.register('tamil_tiruvachakam', tamilTiruvachakamDenseRetriever);
PramanaRetrieverSelector.register('tamil_tiruvachakam_dense', tamilTiruvachakamDenseRetriever);
PramanaRetrieverSelector.register('sikh_dasam_granth', dasamGranthDenseRetriever);
PramanaRetrieverSelector.register('sikh_dasam_granth_dense', dasamGranthDenseRetriever);

export async function retrievePathshalaContext(input: {
  source?: string;
  title?: string;
  tradition?: string | null;
  corpus?: string | null;
  topK?: number;
}): Promise<RetrievalChunk[]> {
  const selector = new SimpleCorpusSelector();
  const corpusId = input.corpus || selector.selectCorpus(
    `${input.title ?? ''} ${input.source ?? ''}`.trim(),
    {
      source: input.source || null,
      title: input.title || null,
      tradition: input.tradition || null,
    }
  );


  const start = Date.now();
  const retriever = PramanaRetrieverSelector.select(corpusId);
  const res = await retriever.retrieve({
    text: `${input.title ?? ''} ${input.source ?? ''}`.trim(),
    ...(input.topK ? { topK: input.topK } : {}),
    filters: {
      source: input.source || null,
      title: input.title || null,
      tradition: input.tradition || null,
      corpus: corpusId || null,
    }
  });
  const documents = res.documents as RetrievalChunk[];

  // The one shared instrumentation point for both the chat and Pathshala-
  // explain paths (both call this function). Neither the Ramayana ranking
  // bug (near-tied top scores from a tokenizer mismatch) nor the Buddhist/
  // Jain mislabeling (missing rightsStatus) left any trace here before this
  // -- there was no way to notice either in production short of manually
  // re-deriving them, which is how both were actually found. top_score and
  // pending_source are exactly the two signals that would have surfaced them.
  emitEvent({
    severity: 'P3',
    domain: 'ai',
    route: 'ai/retrieval/pathshala_context',
    provider: res.provider,
    latency_ms: Date.now() - start,
    context: {
      corpus: corpusId,
      explicit_corpus: input.corpus != null,
      chunks_count: documents.length,
      top_score: documents[0]?.score ?? null,
      pending_source: hasPendingSourceContent(documents),
    },
  });

  return documents;
}


const dharamVeerManifestRetriever = new PramanaManifestRetriever({
  prefix: 'dharam_veer',
  manifestsDir: path.join(process.cwd(), 'python/ai_pipeline/corpus/manifests/dharam_veer'),
  sourceName: 'Dharam Veer',
  sourceClass: 'narrative',
  tradition: 'Dharmic',
  maxChapters: 0,
  fileNames: [
    'dharam_veer_guru_gobind_singh.json',
    'dharam_veer_shivaji.json',
    'dharam_veer_bhishma.json',
    'dharam_veer_arjuna.json',
    'dharam_veer_lord_mahavira.json',
    'dharam_veer_guru_nanak_dev.json',
    'dharam_veer_guru_tegh_bahadur.json',
    'dharam_veer_siddhartha_gautama.json',
    'dharam_veer_ananda.json',
    'dharam_veer_emperor_ashoka.json',
    'dharam_veer_parshvanatha.json',
    'dharam_veer_harishchandra.json',
    'dharam_veer_chanakya.json',
    // Batch (2026-07-23): verified public-domain sources added, see
    // docs/DHARAM_VEER_COVERAGE_AUDIT.md for source/rights table.
    'dharam_veer_guru_arjan_dev.json',
    'dharam_veer_maharana_pratap.json',
    'dharam_veer_rani_lakshmibai.json',
    'dharam_veer_milinda.json',
    'dharam_veer_prahlad.json',
    'dharam_veer_dhruv.json',
    'dharam_veer_xuanzang.json',
    'dharam_veer_swami_vivekananda.json',
    'dharam_veer_sri_rama.json',
    'dharam_veer_hanuman.json',
    'dharam_veer_shabari.json',
    'dharam_veer_valmiki.json',
    'dharam_veer_sri_krishna.json',
    'dharam_veer_tulsidas.json',
    'dharam_veer_tukaram.json',
    'dharam_veer_ramakrishna.json',
    'dharam_veer_kabir.json',
    'dharam_veer_rishabhanatha.json',
    'dharam_veer_gautama_swami.json',
    'dharam_veer_mahapajapati_gotami.json',
    'dharam_veer_sariputta.json',
    'dharam_veer_moggallana.json',
    'dharam_veer_savitri.json',
    'dharam_veer_sanghamitra.json',
    'dharam_veer_bodhidharma.json',
    'dharam_veer_ramanujacharya.json'
  ]
});

export class PramanaDharamVeerEmbeddingRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private fallbackRetriever: PramanaManifestRetriever;
  private indexPath: string;
  private indexData: DharamVeerIndexData | null = null;

  constructor(fallbackRetriever: PramanaManifestRetriever) {
    this.fallbackRetriever = fallbackRetriever;
    this.indexPath = path.join(process.cwd(), 'python/ai_pipeline/corpus/dharam_veer_index.json');
  }

  private loadIndex(): DharamVeerIndexData | null {
    if (this.indexData) return this.indexData;
    if (!fs.existsSync(this.indexPath)) return null;
    try {
      const data = fs.readFileSync(this.indexPath, 'utf-8');
      const parsed = JSON.parse(data) as unknown;
      if (!isDharamVeerIndexData(parsed)) return null;
      this.indexData = parsed;
      return parsed;
    } catch {
      return null;
    }
  }

  private tokenize(text: string): string[] {
    return (text.toLowerCase().match(/[a-z0-9\u0900-\u097f]+(?:\.[a-z0-9\u0900-\u097f]+)*/g) || []);
  }

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    const index = this.loadIndex();
    if (!index) {
      return this.fallbackRetriever.retrieve(query);
    }

    const queryText = query.text.trim();
    const reqTitle = (query.filters?.title as string || '').toLowerCase(); // expected figure_id
    // Production figure_id values (src/lib/data/dharm-veers/*.ts) are hyphenated
    // (e.g. "guru-arjan-dev"), and the established convention in this corpus's
    // manifest `doc_id` field is to mirror that exactly with hyphens (see e.g.
    // dharam_veer_guru_gobind_singh.json, whose doc_id is "dharam_veer_guru-gobind-singh"
    // despite its underscored *filename*). Manifest filenames are always
    // underscored for filesystem-friendliness and are unrelated to this match.
    // This normalization is defensive: it also accepts an underscored doc_id
    // (dharam_veer_${reqTitle_with_underscores}) so a manifest author who
    // mistakenly uses underscores in doc_id (as an earlier draft of the
    // 2026-07-23 batch's guru-arjan-dev/maharana-pratap/rani-lakshmibai
    // manifests briefly did, before being corrected to match convention) still
    // resolves correctly rather than silently falling through to the
    // "unsupported hero" fallback.
    const reqTitleNormalized = reqTitle.replace(/-/g, '_');

    const docsWithScores: Array<{ doc: DharamVeerIndexDocument; score: number }> = [];

    // For Dharam Veer, we just want to retrieve the passages specific to the requested figure (if specified)
    // or fallback to similarity search. Since it's an "ask more" feature, reqTitle is highly specific.
    for (const doc of index.documents) {
      let score = 0;

      const docId = (doc.doc_id || '').toLowerCase();
      if (reqTitle) {
          if (
            docId === reqTitle ||
            docId === `dharam_veer_${reqTitle}` ||
            docId === reqTitleNormalized ||
            docId === `dharam_veer_${reqTitleNormalized}`
          ) {
              score += 2.0; // high boost for exact figure match
          }
      }

      if (score > 0) {
        docsWithScores.push({ doc, score });
      }
    }

    // fallback to normal keyword-similarity query ONLY when no specific figure was requested.
    // If a figure_id (reqTitle) WAS requested but matched no document, we must return empty here
    // rather than silently searching across every other hero's content by keyword overlap - that
    // would leak an unrelated hero's material under a different figure's name and defeat the
    // "not enough approved source material" safe-fallback contract in src/app/api/ai/chat/route.ts.
    if (docsWithScores.length === 0 && queryText && !reqTitle) {
        const tokens = this.tokenize(queryText);
        if (tokens.length > 0) {
            const tf: Record<string, number> = {};
            for (const t of tokens) {
              tf[t] = (tf[t] || 0) + 1;
            }

            const queryVector: Record<string, number> = {};
            let sumSq = 0;
            for (const t in tf) {
              const idf = index.idf[t] || 0;
              if (idf > 0) {
                const tfidf = tf[t] * idf;
                queryVector[t] = tfidf;
                sumSq += tfidf * tfidf;
              }
            }

            const queryNorm = Math.sqrt(sumSq);
            if (queryNorm > 0) {
                const queryUnitVector: Record<string, number> = {};
                for (const t in queryVector) {
                  queryUnitVector[t] = queryVector[t] / queryNorm;
                }

                for (const doc of index.documents) {
                  let score = 0;
                  for (const t in queryUnitVector) {
                    if (doc.vector[t]) {
                      score += queryUnitVector[t] * doc.vector[t];
                    }
                  }
                  if (score > 0) {
                    docsWithScores.push({ doc, score });
                  }
                }
            }
        }
    }

    if (docsWithScores.length === 0) {
      return { documents: [] };
    }

    docsWithScores.sort((a, b) => b.score - a.score);

    const limit = query.topK || 5;
    const topDocs = docsWithScores.slice(0, limit);

    const documents: RetrievalChunk[] = topDocs.map((item) => {
      const doc = item.doc;
      return {
        id: doc.id,
        content: doc.text,
        score: item.score,
        metadata: {
          chunkId: doc.ref,
          docId: doc.doc_id,
          tradition: doc.tradition || 'Dharmic',
          sourceName: doc.source_name || 'Dharam Veer',
          sourceClass: doc.source_class || 'narrative',
          rightsStatus: doc.rights_status || 'restricted_or_pending' // do not assume public_domain unverified
        }
      };
    });

    return {
      documents,
      provider: 'embedding-index'
    };
  }
}

PramanaRetrieverSelector.register('dharam_veer_reflection', new PramanaDharamVeerEmbeddingRetriever(dharamVeerManifestRetriever));
export const dharamVeerRetriever = new PramanaDharamVeerEmbeddingRetriever(dharamVeerManifestRetriever);

// ─── Festival Rules Retriever (calendar-grounded RAG) ──────────────────────
//
// Unlike the scripture retrievers above, this indexes structured, small
// (under 100 rows) JSON directly -- packages/dharma-rules/src/festivals/
// rules.json -- plus the source manifests under docs/sources/. No offline
// embedding pipeline: the corpus is small enough to tokenize and TF-IDF
// vectorize in-memory on first use, cached for the process lifetime. This
// grounds calendar/festival "why is X on this date" questions in the same
// citations the engine itself is governed by (source-governance.md tiers),
// instead of the model guessing from training data.

interface FestivalRuleChunk {
  id: string;
  content: string;
  /** Festival name only (e.g. "Karva Chauth"), used to boost title-term
   *  weight at index time -- see TITLE_BOOST_REPEATS below. Undefined for
   *  non-rule chunks (source manifests), which have no equivalent title. */
  title?: string;
  tradition?: string;
  sourceName: string;
  sourceClass: string;
}

// A rule's `ratification_note` can run over a thousand characters of shared
// governance/methodology prose (citation tiers, profile-validation status,
// etc.) that recurs across many rules. Plain TF-IDF L2-normalizes the whole
// chunk, so a long note dilutes an otherwise exact display_name match --
// verified directly: "karva chauth" scored below two unrelated rules whose
// shorter chunks happened to share other query tokens. Standard IR fix:
// weight the title field higher than body text (how real search engines
// treat a document title vs. its body) by repeating title tokens at index
// time only -- the returned `content` stays the original, undupli­cated text.
const TITLE_BOOST_REPEATS = 4;

// Common English function words. Without filtering these, a nonsense query
// sharing only stopwords with the corpus (e.g. "what is the best X in Y")
// still produces a nonzero cosine score against nearly every chunk, since
// stopwords appear in almost all English prose -- IDF smoothing alone
// isn't enough to zero them out. Verified directly: without this filter,
// an out-of-corpus query returned 3 spurious matches instead of 0.
const RETRIEVAL_STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'this', 'that', 'these', 'those', 'it', 'its', 'of', 'in', 'on', 'at',
  'to', 'for', 'and', 'or', 'but', 'not', 'no', 'do', 'does', 'did',
  'what', 'why', 'how', 'when', 'where', 'who', 'which', 'with', 'by',
  'from', 'as', 'if', 'so', 'than', 'then', 'there', 'here', 'i', 'you',
  'he', 'she', 'we', 'they', 'my', 'your', 'his', 'her', 'our', 'their',
  'about', 'into', 'over', 'under', 'again', 'further', 'can', 'will',
  'just', 'should', 'now', 'have', 'has', 'had', 'me', 'us', 'them',
]);

export class PramanaFestivalRulesRetriever implements PramanaRetriever<RetrievalChunkMetadata> {
  private chunks: FestivalRuleChunk[] | null = null;
  private idf: Record<string, number> | null = null;
  private docVectors: Map<string, SparseVector> | null = null;

  private tokenize(text: string): string[] {
    const raw = text.toLowerCase().match(/[a-z0-9]+/g) || [];
    return raw.filter((t) => !RETRIEVAL_STOPWORDS.has(t) && t.length > 1);
  }

  private loadChunks(): FestivalRuleChunk[] {
    if (this.chunks) return this.chunks;
    const chunks: FestivalRuleChunk[] = [];

    const rulesPath = path.join(process.cwd(), 'packages/dharma-rules/src/festivals/rules.json');
    try {
      const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf-8'));
      if (Array.isArray(rules)) {
        for (const rule of rules) {
          if (!isRecord(rule) || typeof rule.slug !== 'string') continue;
          const variantSuffix = typeof rule.variant_key === 'string' ? `_${rule.variant_key}`
            : typeof rule.sampradaya === 'string' ? `_${rule.sampradaya}` : '';
          const parts = [
            typeof rule.display_name === 'string' ? rule.display_name : '',
            typeof rule.description === 'string' ? rule.description : '',
            typeof rule.tradition === 'string' ? `Tradition: ${rule.tradition}` : '',
            typeof rule.citation === 'string' ? `Citation: ${rule.citation}` : '',
            typeof rule.ratification_note === 'string' ? `Ratification note: ${rule.ratification_note}` : '',
          ].filter(Boolean);
          if (parts.length === 0) continue;
          chunks.push({
            id: `rule_${rule.slug}${variantSuffix}`,
            content: parts.join('. '),
            title: typeof rule.display_name === 'string' ? rule.display_name : undefined,
            tradition: typeof rule.tradition === 'string' ? rule.tradition : undefined,
            sourceName: 'rules.json',
            sourceClass: 'calendar_rule',
          });
        }
      }
    } catch {
      // Fail closed -- no fabricated content if rules.json is unreadable.
    }

    const manifestsDir = path.join(process.cwd(), 'docs/sources');
    try {
      if (fs.existsSync(manifestsDir)) {
        for (const fn of fs.readdirSync(manifestsDir)) {
          if (!fn.endsWith('.md')) continue;
          try {
            chunks.push({
              id: `manifest_${fn}`,
              content: fs.readFileSync(path.join(manifestsDir, fn), 'utf-8'),
              sourceName: fn,
              sourceClass: 'source_manifest',
            });
          } catch {
            // skip unreadable manifest, do not fabricate
          }
        }
      }
    } catch {
      // manifests directory missing -- rules.json chunks alone still work
    }

    this.chunks = chunks;
    return chunks;
  }

  /** Tokens used for indexing/scoring -- content tokens plus title tokens
   *  repeated TITLE_BOOST_REPEATS times, so an exact festival-name match
   *  isn't drowned out by a long shared-boilerplate ratification_note. */
  private indexTokensFor(chunk: FestivalRuleChunk): string[] {
    const tokens = this.tokenize(chunk.content);
    if (chunk.title) {
      const titleTokens = this.tokenize(chunk.title);
      for (let i = 0; i < TITLE_BOOST_REPEATS; i++) tokens.push(...titleTokens);
    }
    return tokens;
  }

  private buildIndex() {
    if (this.idf && this.docVectors) return;
    const chunks = this.loadChunks();
    const df: Record<string, number> = {};
    const chunkTokens = new Map<string, string[]>();

    for (const chunk of chunks) {
      const tokens = this.indexTokensFor(chunk);
      chunkTokens.set(chunk.id, tokens);
      for (const t of new Set(tokens)) df[t] = (df[t] || 0) + 1;
    }

    const N = chunks.length || 1;
    const idf: Record<string, number> = {};
    for (const t in df) idf[t] = Math.log((N + 1) / (df[t] + 1)) + 1;

    const docVectors = new Map<string, SparseVector>();
    for (const chunk of chunks) {
      const tokens = chunkTokens.get(chunk.id) || [];
      const tf: Record<string, number> = {};
      for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
      const vec: SparseVector = {};
      let sumSq = 0;
      for (const t in tf) {
        const w = tf[t] * (idf[t] || 0);
        vec[t] = w;
        sumSq += w * w;
      }
      const norm = Math.sqrt(sumSq) || 1;
      for (const t in vec) vec[t] = vec[t] / norm;
      docVectors.set(chunk.id, vec);
    }

    this.idf = idf;
    this.docVectors = docVectors;
  }

  async retrieve(query: PramanaRetrievalQuery): Promise<PramanaRetrievalResult<RetrievalChunkMetadata>> {
    this.buildIndex();
    const chunks = this.chunks || [];
    const idf = this.idf || {};
    const docVectors = this.docVectors || new Map<string, SparseVector>();

    const queryText = query.text.trim();
    if (!queryText || chunks.length === 0) return { documents: [] };

    const tokens = this.tokenize(queryText);
    if (tokens.length === 0) return { documents: [] };

    const tf: Record<string, number> = {};
    for (const t of tokens) tf[t] = (tf[t] || 0) + 1;

    const queryVec: SparseVector = {};
    let sumSq = 0;
    for (const t in tf) {
      const w = tf[t] * (idf[t] || 0);
      if (w > 0) { queryVec[t] = w; sumSq += w * w; }
    }
    const qNorm = Math.sqrt(sumSq);
    if (qNorm === 0) return { documents: [] };
    for (const t in queryVec) queryVec[t] = queryVec[t] / qNorm;

    const scored: Array<{ chunk: FestivalRuleChunk; score: number }> = [];
    for (const chunk of chunks) {
      const vec = docVectors.get(chunk.id);
      if (!vec) continue;
      let score = 0;
      for (const t in queryVec) {
        if (vec[t]) score += queryVec[t] * vec[t];
      }
      if (score > 0) scored.push({ chunk, score });
    }

    // Fail closed: a nonzero-but-weak overlap is not real grounding -- see
    // route.ts's "not enough approved source material" fallback, same
    // policy already used for dharam_veer_reflection above.
    const RELEVANCE_THRESHOLD = 0.12;
    const relevant = scored.filter((s) => s.score >= RELEVANCE_THRESHOLD);
    if (relevant.length === 0) return { documents: [] };

    relevant.sort((a, b) => b.score - a.score);
    const top = relevant.slice(0, query.topK || 5);

    const documents: RetrievalChunk[] = top.map(({ chunk, score }) => ({
      id: chunk.id,
      content: chunk.content,
      score,
      metadata: {
        chunkId: chunk.id,
        docId: chunk.id,
        tradition: chunk.tradition ?? null,
        sourceName: chunk.sourceName,
        sourceClass: chunk.sourceClass,
        rightsStatus: 'internal_governed',
      },
    }));

    return { documents, provider: 'festival-rules-tfidf' };
  }
}

export const festivalRulesRetriever = new PramanaFestivalRulesRetriever();
PramanaRetrieverSelector.register('calendar_festival_rules', festivalRulesRetriever);
