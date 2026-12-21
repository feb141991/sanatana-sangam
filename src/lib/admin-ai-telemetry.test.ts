import { describe, expect, it } from "vitest";
import { summarizeChatObservability } from "./admin-ai-telemetry";

describe("summarizeChatObservability", () => {
  it("computes hit-rate shares, p95 rag vs llm latencies, and unmatched grounding by tradition", () => {
    const summary = summarizeChatObservability([
      {
        timestamp: "2026-12-18T00:00:00Z",
        provider: "canonical-faq",
        context: { status: "canonical_faq_hit" },
      },
      {
        timestamp: "2026-12-18T00:01:00Z",
        provider: "answer-cache",
        context: { status: "cached" },
      },
      {
        timestamp: "2026-12-18T00:02:00Z",
        provider: "sarvam-hosted",
        context: {
          status: "generated",
          grounded: true,
          tradition: "hindu",
          rag_latency_ms: 40,
          llm_latency_ms: 900,
        },
      },
      {
        timestamp: "2026-12-18T00:03:00Z",
        provider: "sarvam-hosted",
        context: {
          status: "generated",
          grounded: false,
          tradition: "sikh",
          rag_latency_ms: 120,
          llm_latency_ms: 1800,
        },
      },
    ]);

    expect(summary.totalCalls).toBe(4);
    expect(summary.faqHitPct).toBe(25);
    expect(summary.answerCachePct).toBe(25);
    expect(summary.liveSarvamPct).toBe(50);
    expect(summary.p95RagLatencyMs).toBe(120);
    expect(summary.p95LlmLatencyMs).toBe(1800);
    expect(summary.unmatchedGroundingCount).toBe(1);
    expect(summary.unmatchedGroundingPct).toBe(50);
    expect(summary.unmatchedByTradition).toEqual([
      { tradition: "sikh", total: 1, unmatched: 1, unmatchedPct: 100 },
    ]);
  });

  it("handles empty events safely", () => {
    const summary = summarizeChatObservability([]);
    expect(summary.totalCalls).toBe(0);
    expect(summary.p95RagLatencyMs).toBe(0);
    expect(summary.p95LlmLatencyMs).toBe(0);
    expect(summary.unmatchedByTradition).toEqual([]);
  });
});
