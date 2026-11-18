export const dynamic = "force-dynamic";

import fs from "fs";
import path from "path";
import { createAdminClient } from "@/lib/supabase-admin";
import { summarizeChatObservability, type ChatMonitoringEvent } from "@/lib/admin-ai-telemetry";
import RagRetrievalClient, { type RetrievalEvent } from "./RagRetrievalClient";
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

function readReportIfPresent(fileName: string): string | null {
  try {
    const filePath = path.join(process.cwd(), fileName);
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath, "utf-8");
  } catch {
    return null;
  }
}

export default async function RagRetrievalPage() {
  const adminSupabase = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });

  let events: RetrievalEvent[] = [];
  let chatEvents: ChatMonitoringEvent[] = [];
  try {
    const [{ data: retrievalData }, { data: chatData }] = await Promise.all([
      adminSupabase
        .from("monitoring_events")
        .select("timestamp, latency_ms, provider, context")
        .eq("route", "ai/retrieval/pathshala_context")
        .order("timestamp", { ascending: false })
        .limit(500),
      adminSupabase
        .from("monitoring_events")
        .select("timestamp, latency_ms, provider, context")
        .eq("route", "/api/ai/chat")
        .order("timestamp", { ascending: false })
        .limit(500),
    ]);
    events = (retrievalData ?? []) as RetrievalEvent[];
    chatEvents = (chatData ?? []) as ChatMonitoringEvent[];
  } catch {
    events = [];
    chatEvents = [];
  }

  const chatObservability = summarizeChatObservability(chatEvents);
  const gitaReport = readReportIfPresent("gita_retrieval_comparison.md");
  const upanishadsReport = readReportIfPresent("upanishads_retrieval_comparison.md");

  return (
    <RagRetrievalClient
      events={events}
      chatObservability={chatObservability}
      gitaReport={gitaReport}
      upanishadsReport={upanishadsReport}
    />
  );
}
