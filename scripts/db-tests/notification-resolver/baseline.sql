-- The parts of production the notification resolver touches, as read on 2026-12-04 (PostgreSQL 17.6):
-- columns, constraints and indexes of the notification tables. profiles and auth.users are reduced to the
-- columns these functions read.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY, timezone text,
  notification_quiet_hours_start smallint, notification_quiet_hours_end smallint
);
CREATE TABLE public.notification_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL, body text NOT NULL, send_at timestamptz NOT NULL,
  notification_type text NOT NULL DEFAULT 'generic',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed','cancelled','skipped')),
  metadata jsonb DEFAULT '{}'::jsonb, sent_at timestamptz, error text, created_at timestamptz DEFAULT now(),
  claimed_at timestamptz, retry_count integer NOT NULL DEFAULT 0, notification_key text
);
CREATE UNIQUE INDEX idx_notification_schedule_user_notification_key ON public.notification_schedule (user_id, notification_key);
CREATE INDEX idx_notification_schedule_user ON public.notification_schedule (user_id);
CREATE INDEX idx_notification_schedule_pending ON public.notification_schedule (send_at, status) WHERE status = 'pending';
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL, body text NOT NULL, emoji text DEFAULT '', type text DEFAULT 'general',
  read boolean DEFAULT false, action_url text, notification_key text, local_date date, sent_timezone text,
  pushed_at timestamptz
);
CREATE INDEX notifications_local_date_idx ON public.notifications (local_date DESC);
CREATE UNIQUE INDEX notifications_user_notification_key_idx ON public.notifications (user_id, notification_key);
CREATE INDEX idx_notifications_user_id_created ON public.notifications (user_id, created_at DESC);
CREATE TABLE public.notification_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL, event_id text NOT NULL, event_instance text NOT NULL DEFAULT '',
  local_date date NOT NULL, audience_variant text NOT NULL DEFAULT 'general',
  scheduled_for timestamptz NOT NULL, expires_at timestamptz NOT NULL, priority integer NOT NULL DEFAULT 50,
  title text NOT NULL, body text NOT NULL, action_url text NOT NULL, language text NOT NULL DEFAULT 'en',
  timezone text NOT NULL DEFAULT 'UTC', tradition text, calendar_profile text,
  source_status text NOT NULL DEFAULT 'verified', source_refs jsonb NOT NULL DEFAULT '{}',
  metadata jsonb NOT NULL DEFAULT '{}', status text NOT NULL DEFAULT 'pending',
  decision_reason text, resolved_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(), claimed_at timestamptz,
  CONSTRAINT notification_candidates_status_check CHECK (status IN ('pending','resolving','accepted','suppressed','expired','cancelled','deferred')),
  CHECK (expires_at >= scheduled_for)
);
CREATE UNIQUE INDEX idx_notification_candidates_semantic_unique ON public.notification_candidates (user_id, event_type, event_id, event_instance, local_date, audience_variant);
CREATE INDEX idx_notification_candidates_pending ON public.notification_candidates (scheduled_for, status) WHERE status = 'pending';
CREATE INDEX idx_notification_candidates_user ON public.notification_candidates (user_id);
CREATE INDEX idx_notification_candidates_resolving_lease ON public.notification_candidates (status, claimed_at) WHERE status = 'resolving';
CREATE INDEX idx_notification_candidates_status_created ON public.notification_candidates (status, created_at);
CREATE TABLE public.notification_resolver_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES public.notification_candidates(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL, decision text NOT NULL, reason text NOT NULL,
  winning_candidate_id uuid REFERENCES public.notification_candidates(id) ON DELETE SET NULL,
  policy_version text NOT NULL DEFAULT 'v1', metadata jsonb NOT NULL DEFAULT '{}',
  resolved_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.notification_cadence_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notification_type text NOT NULL, canonical_type text NOT NULL, notification_key text NOT NULL,
  local_date date NOT NULL, decision text NOT NULL, reason text, requested_at timestamptz NOT NULL,
  scheduled_at timestamptz, policy_version text NOT NULL DEFAULT 'engagement-cadence-v2',
  metadata jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, notification_key, decision, policy_version)
);
CREATE TABLE public.notification_resolver_lock (
  singleton_id smallint PRIMARY KEY DEFAULT 1 CHECK (singleton_id = 1),
  owner_id uuid, lease_expires_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.notification_resolver_lock (singleton_id) VALUES (1);
