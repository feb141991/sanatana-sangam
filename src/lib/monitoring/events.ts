import { postSlackOperationalAlert, scheduleSlack } from '@/lib/slack-alerts';
import { createAdminClient } from '@/lib/supabase-admin';
import { SUPABASE_CRON_TIMEOUT_MS } from '@/lib/supabase-timeouts';

export type SeverityLevel = 'P0' | 'P1' | 'P2' | 'P3';
export type DomainCategory = 'app' | 'ai' | 'tts' | 'translation' | 'auth' | 'notifications' | 'cron' | 'storage';

export interface MonitoringEvent {
  timestamp: string;
  severity: SeverityLevel;
  domain: DomainCategory;
  route?: string;
  provider?: string;
  model?: string;
  fallback_used?: boolean;
  latency_ms?: number;
  error_code?: string;
  error_message?: string;
  request_id?: string;
  trace_id?: string;
  /** Safe context fields. Do not log PII here. */
  context?: Record<string, string | number | boolean | null>;
}

// Fast in-process buffer for diagnostics. Durable telemetry is flushed to the
// Supabase monitoring_events table and surfaced by the admin monitoring UI.
export const _eventSink: MonitoringEvent[] = [];
let _flushBuffer: MonitoringEvent[] = [];
let _flushTimeout: NodeJS.Timeout | null = null;

async function flushToSupabase() {
  const batch = [..._flushBuffer];
  _flushBuffer = [];
  
  if (batch.length === 0) return;

  try {
    const supabase = createAdminClient({ timeoutMs: SUPABASE_CRON_TIMEOUT_MS });
    const monitoringTable = supabase.from('monitoring_events' as never) as unknown as {
      insert: (values: MonitoringEvent[]) => PromiseLike<{ error: { code?: string; message: string } | null }>;
    };
    // Ensure context is never null — DB column is NOT NULL, default to empty object
    const batchWithContext = batch.map(e => ({ ...e, context: e.context ?? {} }));
    const { error } = await monitoringTable.insert(batchWithContext);
    if (error && error.code !== '42P01') { // Ignore table not found error for now
      console.warn('[Monitoring] Failed to flush to durable backend:', error.message);
    }
  } catch (err) {
    // Fire and forget
  }
}

/**
 * Emit a structured monitoring event.
 */
export function emitEvent(event: Omit<MonitoringEvent, 'timestamp'>): void {
  const fullEvent: MonitoringEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  
  // Keep a rolling in-process buffer of 1000 events for immediate diagnostics.
  _eventSink.unshift(fullEvent);
  if (_eventSink.length > 1000) {
    _eventSink.pop();
  }

  // Add to durable flush buffer
  _flushBuffer.push(fullEvent);
  if (!_flushTimeout) {
    _flushTimeout = setTimeout(() => {
      _flushTimeout = null;
      flushToSupabase().catch(() => {});
    }, 5000); // Flush every 5 seconds
  }

  // Print P0/P1 to console immediately
  if (event.severity === 'P0' || event.severity === 'P1') {
    console.error(`[${event.severity}] [${event.domain}] ${event.error_message || 'Critical Event'}`, event);
    // Dispatch instant P0/P1 operational incident card to Slack
    const severity = event.severity;
    scheduleSlack(() => postSlackOperationalAlert({
      severity,
      domain: event.domain,
      title: `[${event.severity}] ${event.domain.toUpperCase()}: ${event.error_code || 'Operational Incident'}`,
      desc: event.error_message || 'Critical operational event triggered in production telemetry.',
      route: event.route,
      timestamp: fullEvent.timestamp,
      metadata: {
        provider: event.provider,
        model: event.model,
        fallback_used: event.fallback_used,
        latency_ms: event.latency_ms,
        trace_id: event.trace_id,
        ...event.context,
      },
    }));
  } else if (event.severity === 'P2') {
    console.warn(`[${event.severity}] [${event.domain}] ${event.error_message || 'Warning Event'}`);
  }
}

/**
 * Helper to emit a standard error event.
 */
export function emitError(
  domain: DomainCategory,
  error: any,
  severity: SeverityLevel = 'P2',
  context?: Partial<MonitoringEvent>
): void {
  const message = error instanceof Error ? error.message : String(error);
  const code = error?.code || error?.status || 'UNKNOWN_ERROR';
  
  emitEvent({
    severity,
    domain,
    error_message: message,
    error_code: String(code),
    ...context,
  });
}
