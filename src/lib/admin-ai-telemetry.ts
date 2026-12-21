export interface ChatMonitoringEvent {
  timestamp: string;
  latency_ms?: number | null;
  provider?: string | null;
  context?: {
    status?: string | null;
    grounded?: boolean | null;
    rag_grounded?: boolean | null;
    rag_corpus?: string | null;
    tradition?: string | null;
    rag_latency_ms?: number | null;
    llm_latency_ms?: number | null;
  } | null;
}

export interface UnmatchedTraditionStat {
  tradition: string;
  total: number;
  unmatched: number;
  unmatchedPct: number;
}

export interface ChatObservabilitySummary {
  totalCalls: number;
  faqHitCount: number;
  faqHitPct: number;
  answerCacheCount: number;
  answerCachePct: number;
  liveSarvamCount: number;
  liveSarvamPct: number;
  otherCount: number;
  p95RagLatencyMs: number;
  p95LlmLatencyMs: number;
  avgRagLatencyMs: number;
  avgLlmLatencyMs: number;
  groundedEvaluatedCount: number;
  unmatchedGroundingCount: number;
  unmatchedGroundingPct: number;
  unmatchedByTradition: UnmatchedTraditionStat[];
}

function percentile95(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return Math.round(sorted[idx]);
}

function avg(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

export function summarizeChatObservability(events: readonly ChatMonitoringEvent[]): ChatObservabilitySummary {
  let faqHitCount = 0;
  let answerCacheCount = 0;
  let liveSarvamCount = 0;
  let otherCount = 0;

  const ragLatencies: number[] = [];
  const llmLatencies: number[] = [];

  let groundedEvaluatedCount = 0;
  let unmatchedGroundingCount = 0;
  const traditionMap = new Map<string, { total: number; unmatched: number }>();

  for (const ev of events) {
    const ctx = ev.context ?? {};
    const status = ctx.status ?? null;
    const provider = ev.provider ?? null;

    if (status === "canonical_faq_hit" || provider === "canonical-faq") {
      faqHitCount += 1;
    } else if (status === "cached" || provider === "answer-cache") {
      answerCacheCount += 1;
    } else if (provider === "sarvam-hosted") {
      liveSarvamCount += 1;
    } else {
      otherCount += 1;
    }

    if (typeof ctx.rag_latency_ms === "number" && Number.isFinite(ctx.rag_latency_ms)) {
      ragLatencies.push(ctx.rag_latency_ms);
    }
    if (typeof ctx.llm_latency_ms === "number" && Number.isFinite(ctx.llm_latency_ms)) {
      llmLatencies.push(ctx.llm_latency_ms);
    }

    const groundedVal =
      typeof ctx.grounded === "boolean"
        ? ctx.grounded
        : typeof ctx.rag_grounded === "boolean"
          ? ctx.rag_grounded
          : null;

    if (groundedVal !== null) {
      groundedEvaluatedCount += 1;
      if (!groundedVal) {
        unmatchedGroundingCount += 1;
      }
      const trad = (ctx.tradition && ctx.tradition.trim()) || (ctx.rag_corpus && ctx.rag_corpus.trim()) || "unspecified";
      const bucket = traditionMap.get(trad) ?? { total: 0, unmatched: 0 };
      bucket.total += 1;
      if (!groundedVal) bucket.unmatched += 1;
      traditionMap.set(trad, bucket);
    }
  }

  const totalCalls = events.length;
  const unmatchedByTradition: UnmatchedTraditionStat[] = Array.from(traditionMap.entries())
    .map(([tradition, stats]) => ({
      tradition,
      total: stats.total,
      unmatched: stats.unmatched,
      unmatchedPct: pct(stats.unmatched, stats.total),
    }))
    .filter((row) => row.unmatched > 0)
    .sort((a, b) => b.unmatched - a.unmatched || b.total - a.total);

  return {
    totalCalls,
    faqHitCount,
    faqHitPct: pct(faqHitCount, totalCalls),
    answerCacheCount,
    answerCachePct: pct(answerCacheCount, totalCalls),
    liveSarvamCount,
    liveSarvamPct: pct(liveSarvamCount, totalCalls),
    otherCount,
    p95RagLatencyMs: percentile95(ragLatencies),
    p95LlmLatencyMs: percentile95(llmLatencies),
    avgRagLatencyMs: avg(ragLatencies),
    avgLlmLatencyMs: avg(llmLatencies),
    groundedEvaluatedCount,
    unmatchedGroundingCount,
    unmatchedGroundingPct: pct(unmatchedGroundingCount, groundedEvaluatedCount),
    unmatchedByTradition,
  };
}
