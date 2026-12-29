import { NextRequest, NextResponse } from "next/server";
import { verifyAdminCookieAuth } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase-admin";
import { fetchClientErrorMonitoringMetrics } from "@/lib/monitoring/client-error-aggregator";
import { isAppleEnvConfigured } from "@/lib/apple-auth-service";
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export const dynamic = "force-dynamic";

export interface UrgentAlertItem {
  id: string;
  title: string;
  desc: string;
  type: "integrity" | "client_error" | "report" | "dharm_veer" | "system" | "monitoring";
  severity: "critical" | "high" | "medium" | "low" | "P0" | "P1" | "P2";
  href: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export async function GET(request: NextRequest) {
  const authError = await verifyAdminCookieAuth(request);
  if (authError) return authError;

  const supabase = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });

  try {
    const alerts: UrgentAlertItem[] = [];
    let hasDegradedSource = false;

    // 0. Apple Sign-In token custody configuration -- boolean-only check,
    // never reads or exposes the actual env var values. Surfaces the exact
    // 503 condition src/app/api/auth/apple/store-token/route.ts hits
    // (isAppleEnvConfigured() false) here, in the admin-only diagnostics
    // surface, instead of only as a runtime failure a real sign-in attempt
    // would hit.
    if (!isAppleEnvConfigured()) {
      alerts.push({
        id: "apple-token-custody-not-configured",
        title: "Apple Sign-In token custody is not configured",
        desc: "APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, and/or APPLE_TOKEN_ENC_KEY are missing from this environment. Apple sign-in itself still works, but refresh-token storage (needed for account deletion/revocation) is disabled -- /api/auth/apple/store-token returns 503.",
        type: "system",
        severity: "high",
        href: "/admin/monitoring",
        timestamp: new Date().toISOString(),
        metadata: {},
      });
    }

    // 1. Client Error Spikes & New Fingerprints
    try {
      const clientMetrics = await fetchClientErrorMonitoringMetrics();
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

      for (const fp of clientMetrics.fingerprints) {
        const isAdminRoute = fp.route?.startsWith("/admin");
        const isCriticalType =
          fp.error_name === "TypeError" ||
          fp.error_name === "UnhandledRejection" ||
          fp.error_message?.includes("null is not an object") ||
          fp.error_message?.includes("undefined is not an object");
        const isBrandNew = fp.first_seen >= oneHourAgo;
        const isSpike = fp.count_1h >= 10;
        const isHomeSpike = fp.route === "/home" && fp.count_1h >= 3;
        const isStaleSpike = fp.stale_client_count >= 5;

        // Any client crash on admin surfaces or unhandled TypeErrors/crashes in last 24h are Critical
        if (isAdminRoute || isCriticalType) {
          alerts.push({
            id: `client-err-crit-${fp.fingerprint.slice(0, 10)}`,
            title: `Critical Client Crash: ${fp.error_name} on ${fp.route}`,
            desc: `Active crash (${fp.count_24h} in 24h, ${fp.count_1h} in last hour). Message: ${fp.error_message.slice(0, 100)}`,
            type: "client_error",
            severity: "critical",
            href: `/admin/monitoring?section=errors&fingerprint=${encodeURIComponent(fp.fingerprint)}`,
            timestamp: fp.last_seen,
            metadata: {
              fingerprint: fp.fingerprint,
              errorName: fp.error_name,
              errorMessage: fp.error_message,
              route: fp.route,
              source: fp.source,
              firstSeen: fp.first_seen,
              lastSeen: fp.last_seen,
              count1h: fp.count_1h,
              count24h: fp.count_24h,
              distinctSessionsCount: fp.distinct_sessions_count,
              sampleStack: fp.sample_stack,
              sampleComponentStack: fp.sample_component_stack,
            },
          });
        } else if (isBrandNew) {
          alerts.push({
            id: `client-err-new-${fp.fingerprint.slice(0, 10)}`,
            title: `New Client Crash: ${fp.error_name} on ${fp.route}`,
            desc: `Brand new fingerprint first seen at ${new Date(fp.first_seen).toLocaleTimeString()}. Message: ${fp.error_message.slice(0, 80)}`,
            type: "client_error",
            severity: fp.route === "/home" ? "critical" : "high",
            href: `/admin/monitoring?section=errors&fingerprint=${encodeURIComponent(fp.fingerprint)}`,
            timestamp: fp.last_seen,
            metadata: {
              fingerprint: fp.fingerprint,
              errorName: fp.error_name,
              errorMessage: fp.error_message,
              route: fp.route,
              source: fp.source,
              firstSeen: fp.first_seen,
              lastSeen: fp.last_seen,
              count1h: fp.count_1h,
              count24h: fp.count_24h,
              distinctSessionsCount: fp.distinct_sessions_count,
              sampleStack: fp.sample_stack,
              sampleComponentStack: fp.sample_component_stack,
            },
          });
        } else if (isHomeSpike || isSpike) {
          alerts.push({
            id: `client-err-spike-${fp.fingerprint.slice(0, 10)}`,
            title: `Crash Spike (${fp.count_1h}/hr): ${fp.error_name} on ${fp.route}`,
            desc: `Error frequency crossed threshold. ${fp.distinct_sessions_count} unique sessions affected in the last hour.`,
            type: "client_error",
            severity: "critical",
            href: `/admin/monitoring?section=errors&fingerprint=${encodeURIComponent(fp.fingerprint)}`,
            timestamp: fp.last_seen,
            metadata: {
              fingerprint: fp.fingerprint,
              errorName: fp.error_name,
              errorMessage: fp.error_message,
              route: fp.route,
              source: fp.source,
              firstSeen: fp.first_seen,
              lastSeen: fp.last_seen,
              count1h: fp.count_1h,
              count24h: fp.count_24h,
              distinctSessionsCount: fp.distinct_sessions_count,
              sampleStack: fp.sample_stack,
              sampleComponentStack: fp.sample_component_stack,
            },
          });
        } else if (isStaleSpike) {
          alerts.push({
            id: `client-err-stale-${fp.fingerprint.slice(0, 10)}`,
            title: `Stale Client Deployment Spike on ${fp.route}`,
            desc: `${fp.stale_client_count} requests with stale bundle SHA detected (client !== server).`,
            type: "client_error",
            severity: "medium",
            href: `/admin/monitoring?section=errors&fingerprint=${encodeURIComponent(fp.fingerprint)}`,
            timestamp: fp.last_seen,
            metadata: {
              fingerprint: fp.fingerprint,
              errorName: fp.error_name,
              errorMessage: fp.error_message,
              route: fp.route,
              firstSeen: fp.first_seen,
              lastSeen: fp.last_seen,
              staleClientCount: fp.stale_client_count,
              latestClientSha: fp.latest_client_sha,
              latestServerSha: fp.latest_server_sha,
            },
          });
        }
      }
    } catch (clientErr: any) {
      console.error("[admin/alerts] Failed to evaluate client error alerts:", clientErr);
      hasDegradedSource = true;
      alerts.push({
        id: "system-client-metrics-error",
        title: "Diagnostic: Client Error Metrics Degraded",
        desc: `Failed to query client error monitoring metrics: ${clientErr?.message || "Unknown error"}.`,
        type: "client_error",
        severity: "medium",
        href: "/admin/monitoring?section=errors",
        timestamp: new Date().toISOString(),
        metadata: { error: clientErr?.message },
      });
    }

    // 1.5 Critical Telemetry & Autonomous Monitoring Events (P0 / P1)
    try {
      const monTable = (supabase.from("monitoring_events") as any);
      if (monTable && typeof monTable.select === "function") {
        const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        let query = monTable.select("id, route, severity, error_message, domain, provider, created_at, context");
        if (typeof query?.in === "function") query = query.in("severity", ["P0", "P1"]);
        if (typeof query?.gte === "function") query = query.gte("created_at", twentyFourHoursAgo);
        if (typeof query?.order === "function") query = query.order("created_at", { ascending: false });
        if (typeof query?.limit === "function") {
          const { data: monEvents, error: monError } = await query.limit(10);
          if (monError) {
            console.error("[admin/alerts] Failed to query monitoring_events P0/P1:", monError);
          } else if (monEvents && monEvents.length > 0) {
            for (const ev of monEvents as any[]) {
              alerts.push({
                id: `mon-${ev.id}`,
                title: `Critical Operational Event [${ev.severity}]: ${ev.domain || "Service"} on ${ev.route || "System"}`,
                desc: ev.error_message || `Autonomous P0/P1 incident recorded on route ${ev.route || "unknown"}`,
                type: "monitoring",
                severity: "critical",
                href: "/admin/monitoring?tab=telemetry",
                timestamp: ev.created_at || new Date().toISOString(),
                metadata: {
                  eventId: ev.id,
                  severity: ev.severity,
                  domain: ev.domain,
                  route: ev.route,
                  provider: ev.provider,
                  errorMessage: ev.error_message,
                  context: ev.context,
                },
              });
            }
          }
        }
      }
    } catch (monErr) {
      console.error("[admin/alerts] Monitoring events query error:", monErr);
    }

    // 2. Calendar integrity findings
    const { data: findings, error: findingsError } = await (supabase
      .from("calendar_integrity_findings") as any)
      .select("*")
      .eq("is_open", true)
      .in("issue_type", ["engine_curated_mismatch", "calculation_failed", "disputed_unratified", "missing_external_source", "multiple_candidates_needs_review", "unreviewed_or_not_verified"])
      .order("last_seen_at", { ascending: false })
      .limit(10);

    if (findingsError) {
      console.error("[admin/alerts] Calendar integrity query error:", findingsError);
      hasDegradedSource = true;
      alerts.push({
        id: "system-integrity-query-error",
        title: "Diagnostic: Calendar Integrity Query Degraded",
        desc: `Database query to calendar_integrity_findings failed: ${findingsError.message}`,
        type: "integrity",
        severity: "high",
        href: "/admin/calendar-governance?tab=integrity",
        timestamp: new Date().toISOString(),
        metadata: { error: findingsError.message },
      });
    } else if (findings && findings.length > 0) {
      for (const f of findings as any[]) {
        alerts.push({
          id: `integrity-${f.id}`,
          title: `Calendar Integrity: ${f.display_name || f.slug} (${f.year})`,
          desc: f.reason || `Issue type: ${f.issue_type}`,
          type: "integrity",
          severity: f.issue_type === "engine_curated_mismatch" ? "high" : "medium",
          href: `/admin/calendar-governance?tab=integrity&findingId=${f.id}&slug=${encodeURIComponent(f.slug)}&year=${f.year}`,
          timestamp: f.last_seen_at || new Date().toISOString(),
          metadata: {
            findingId: f.id,
            slug: f.slug,
            displayName: f.display_name,
            year: f.year,
            storedDate: f.stored_date,
            engineDate: f.engine_date,
            candidateDates: f.candidate_dates,
            issueType: f.issue_type,
            reason: f.reason,
            engineVersion: f.engine_version,
            detectedAt: f.detected_at,
            lastSeenAt: f.last_seen_at,
            isOpen: f.is_open,
          },
        });
      }
    }

    // 3. Pending Content Reports
    const { data: reports, error: reportsError } = await (supabase
      .from("content_reports") as any)
      .select("id, reason, created_at, reported_by, content_type, metadata")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(5);

    if (reportsError) {
      console.error("[admin/alerts] Content reports query error:", reportsError);
      hasDegradedSource = true;
      alerts.push({
        id: "system-reports-query-error",
        title: "Diagnostic: Content Reports Query Degraded",
        desc: `Database query to content_reports failed: ${reportsError.message}`,
        type: "report",
        severity: "high",
        href: "/admin/moderation",
        timestamp: new Date().toISOString(),
        metadata: { error: reportsError.message },
      });
    } else if (reports && reports.length > 0) {
      for (const r of reports as any[]) {
        alerts.push({
          id: `report-${r.id}`,
          title: `Pending Moderation Report: ${r.content_type || "User Content"}`,
          desc: `Reason: ${r.reason || "Flagged by user for moderation review"}. Requires action.`,
          type: "report",
          severity: "critical",
          href: `/admin/moderation?reportId=${r.id}`,
          timestamp: r.created_at || new Date().toISOString(),
          metadata: {
            reportId: r.id,
            reason: r.reason,
            reporterId: r.reported_by,
            contentType: r.content_type,
            details: r.metadata,
            createdAt: r.created_at,
          },
        });
      }
    }

    // 4. Pending Dharm Veer Reviews
    const { data: dharmVeers, error: dvError } = await (supabase
      .from("dharm_veers") as any)
      .select("slug, name, created_at, reviewed_at, tradition, era")
      .eq("review_status", "pending_review")
      .limit(5);

    if (dvError) {
      console.error("[admin/alerts] Dharm Veer query error:", dvError);
      hasDegradedSource = true;
      alerts.push({
        id: "system-dharmveer-query-error",
        title: "Diagnostic: Dharm Veer Query Degraded",
        desc: `Database query to dharm_veers failed: ${dvError.message}`,
        type: "dharm_veer",
        severity: "medium",
        href: "/admin/dharm-veer-review",
        timestamp: new Date().toISOString(),
        metadata: { error: dvError.message },
      });
    } else if (dharmVeers && dharmVeers.length > 0) {
      for (const dv of dharmVeers as any[]) {
        alerts.push({
          id: `dv-${dv.slug}`,
          title: `Dharm Veer Review: ${dv.name || dv.slug}`,
          desc: "Auto-sourced biography awaiting admin verification before live release.",
          type: "dharm_veer",
          severity: "medium",
          href: `/admin/dharm-veer-review?slug=${encodeURIComponent(dv.slug)}`,
          timestamp: dv.reviewed_at || dv.created_at || new Date().toISOString(),
          metadata: {
            slug: dv.slug,
            name: dv.name,
            tradition: dv.tradition,
            era: dv.era,
            updatedAt: dv.reviewed_at || dv.created_at,
          },
        });
      }
    }

    // Fallback ONLY if no active issues and NO degraded sources
    if (alerts.length === 0 && !hasDegradedSource) {
      alerts.push({
        id: "system-ok",
        title: "All Systems Operational",
        desc: "No open calendar integrity issues, client crash spikes, pending reports, or unreviewed biographies.",
        type: "system",
        severity: "low",
        href: "/admin/monitoring",
        timestamp: new Date().toISOString(),
        metadata: {},
      });
    }

    return NextResponse.json({ alerts, count: alerts.length, degraded: hasDegradedSource });
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch alerts" }, { status: 500 });
  }
}
