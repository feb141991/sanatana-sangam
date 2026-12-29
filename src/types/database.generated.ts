export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      account_deletion_notices: {
        Row: {
          deletion_requested_at: string
          kind: string
          sent_at: string
          user_id: string
        }
        Insert: {
          deletion_requested_at: string
          kind: string
          sent_at?: string
          user_id: string
        }
        Update: {
          deletion_requested_at?: string
          kind?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_chat_answer_cache: {
        Row: {
          answer: string
          cache_key: string
          corpus_version: string
          created_at: string
          expires_at: string
          model: string | null
          prompt_fingerprint: string
          provider: string | null
          user_id: string
        }
        Insert: {
          answer: string
          cache_key: string
          corpus_version: string
          created_at?: string
          expires_at: string
          model?: string | null
          prompt_fingerprint: string
          provider?: string | null
          user_id: string
        }
        Update: {
          answer?: string
          cache_key?: string
          corpus_version?: string
          created_at?: string
          expires_at?: string
          model?: string | null
          prompt_fingerprint?: string
          provider?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ai_chat_usage: {
        Row: {
          message_count: number
          usage_date: string
          user_id: string
        }
        Insert: {
          message_count?: number
          usage_date: string
          user_id: string
        }
        Update: {
          message_count?: number
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
      api_rate_limits: {
        Row: {
          count: number
          created_at: string | null
          key: string
          reset_at: string
        }
        Insert: {
          count?: number
          created_at?: string | null
          key: string
          reset_at: string
        }
        Update: {
          count?: number
          created_at?: string | null
          key?: string
          reset_at?: string
        }
        Relationships: []
      }
      apple_auth_tokens: {
        Row: {
          apple_sub: string
          created_at: string
          id: string
          refresh_token_enc: string
          revoked_at: string | null
          used_at: string | null
          user_id: string
        }
        Insert: {
          apple_sub: string
          created_at?: string
          id?: string
          refresh_token_enc: string
          revoked_at?: string | null
          used_at?: string | null
          user_id: string
        }
        Update: {
          apple_sub?: string
          created_at?: string
          id?: string
          refresh_token_enc?: string
          revoked_at?: string | null
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      birth_profiles: {
        Row: {
          ayanamsa: number | null
          birth_city: string | null
          birth_country: string | null
          birth_lat: number | null
          birth_lng: number | null
          birth_timezone: string | null
          chart_data: Json | null
          created_at: string | null
          current_dasha_end_date: string | null
          current_dasha_planet: string | null
          date_of_birth: string
          full_name: string | null
          id: string
          idempotency_key: string | null
          is_primary: boolean | null
          is_public: boolean | null
          label: string
          lagna: string | null
          lagna_deg: number | null
          nakshatra: string | null
          nakshatra_lord: string | null
          nakshatra_pada: number | null
          next_dasha_planet: string | null
          owner_id: string | null
          rashi: string | null
          relation: string | null
          session_token: string | null
          sun_rashi: string | null
          time_of_birth: string | null
          updated_at: string | null
        }
        Insert: {
          ayanamsa?: number | null
          birth_city?: string | null
          birth_country?: string | null
          birth_lat?: number | null
          birth_lng?: number | null
          birth_timezone?: string | null
          chart_data?: Json | null
          created_at?: string | null
          current_dasha_end_date?: string | null
          current_dasha_planet?: string | null
          date_of_birth: string
          full_name?: string | null
          id?: string
          idempotency_key?: string | null
          is_primary?: boolean | null
          is_public?: boolean | null
          label?: string
          lagna?: string | null
          lagna_deg?: number | null
          nakshatra?: string | null
          nakshatra_lord?: string | null
          nakshatra_pada?: number | null
          next_dasha_planet?: string | null
          owner_id?: string | null
          rashi?: string | null
          relation?: string | null
          session_token?: string | null
          sun_rashi?: string | null
          time_of_birth?: string | null
          updated_at?: string | null
        }
        Update: {
          ayanamsa?: number | null
          birth_city?: string | null
          birth_country?: string | null
          birth_lat?: number | null
          birth_lng?: number | null
          birth_timezone?: string | null
          chart_data?: Json | null
          created_at?: string | null
          current_dasha_end_date?: string | null
          current_dasha_planet?: string | null
          date_of_birth?: string
          full_name?: string | null
          id?: string
          idempotency_key?: string | null
          is_primary?: boolean | null
          is_public?: boolean | null
          label?: string
          lagna?: string | null
          lagna_deg?: number | null
          nakshatra?: string | null
          nakshatra_lord?: string | null
          nakshatra_pada?: number | null
          next_dasha_planet?: string | null
          owner_id?: string | null
          rashi?: string | null
          relation?: string | null
          session_token?: string | null
          sun_rashi?: string | null
          time_of_birth?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "birth_profiles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "birth_profiles_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      calendar_governance_diagnostics_cache: {
        Row: {
          computed_at: string
          diagnostics: Json
          rules_hash: string
          year: number
        }
        Insert: {
          computed_at?: string
          diagnostics: Json
          rules_hash: string
          year: number
        }
        Update: {
          computed_at?: string
          diagnostics?: Json
          rules_hash?: string
          year?: number
        }
        Relationships: []
      }
      calendar_integrity_findings: {
        Row: {
          candidate_dates: string[] | null
          detected_at: string
          display_name: string
          engine_date: string | null
          engine_version: string
          id: string
          is_open: boolean
          issue_type: string
          last_seen_at: string
          reason: string
          resolved_at: string | null
          slug: string
          stored_date: string | null
          year: number
        }
        Insert: {
          candidate_dates?: string[] | null
          detected_at?: string
          display_name: string
          engine_date?: string | null
          engine_version: string
          id?: string
          is_open?: boolean
          issue_type: string
          last_seen_at?: string
          reason: string
          resolved_at?: string | null
          slug: string
          stored_date?: string | null
          year: number
        }
        Update: {
          candidate_dates?: string[] | null
          detected_at?: string
          display_name?: string
          engine_date?: string | null
          engine_version?: string
          id?: string
          is_open?: boolean
          issue_type?: string
          last_seen_at?: string
          reason?: string
          resolved_at?: string | null
          slug?: string
          stored_date?: string | null
          year?: number
        }
        Relationships: []
      }
      calendar_profiles: {
        Row: {
          ayanamsha: string
          citation: string
          created_at: string
          display_name: string
          effective_from: string | null
          era: string | null
          month_name_locale: string
          month_system: string | null
          region: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scholarly_status: string
          slug: string
          solar_month_rule: string | null
          sunrise_rule: string
          updated_at: string
          version: string
        }
        Insert: {
          ayanamsha?: string
          citation: string
          created_at?: string
          display_name: string
          effective_from?: string | null
          era?: string | null
          month_name_locale: string
          month_system?: string | null
          region: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholarly_status?: string
          slug: string
          solar_month_rule?: string | null
          sunrise_rule?: string
          updated_at?: string
          version?: string
        }
        Update: {
          ayanamsha?: string
          citation?: string
          created_at?: string
          display_name?: string
          effective_from?: string | null
          era?: string | null
          month_name_locale?: string
          month_system?: string | null
          region?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholarly_status?: string
          slug?: string
          solar_month_rule?: string | null
          sunrise_rule?: string
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      calendar_subscriptions: {
        Row: {
          created_at: string
          settings: Json
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          settings: Json
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          settings?: Json
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      challenge_packs: {
        Row: {
          challenge_id: string
          created_at: string
          id: string
          is_free: boolean
          pack_number: number
          title: string
          updated_at: string
        }
        Insert: {
          challenge_id: string
          created_at?: string
          id?: string
          is_free?: boolean
          pack_number: number
          title: string
          updated_at?: string
        }
        Update: {
          challenge_id?: string
          created_at?: string
          id?: string
          is_free?: boolean
          pack_number?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_packs_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "monthly_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_questions: {
        Row: {
          correct_option_idx: number
          created_at: string
          explanation: string
          id: string
          options: string[]
          pack_id: string
          question_number: number
          question_text: string
          updated_at: string
        }
        Insert: {
          correct_option_idx: number
          created_at?: string
          explanation: string
          id?: string
          options: string[]
          pack_id: string
          question_number: number
          question_text: string
          updated_at?: string
        }
        Update: {
          correct_option_idx?: number
          created_at?: string
          explanation?: string
          id?: string
          options?: string[]
          pack_id?: string
          question_number?: number
          question_text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_questions_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "challenge_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      client_error_events: {
        Row: {
          anonymous_session_hash: string | null
          browser_family: string
          client_deployment_url: string | null
          client_release_sha: string
          component_stack: string | null
          created_at: string
          error_message: string
          error_name: string
          fingerprint: string
          id: string
          incident_id: string
          online: boolean | null
          os_family: string
          route: string
          server_deployment_url: string | null
          server_release_sha: string
          service_worker_controller: string | null
          source: string
          stack: string | null
        }
        Insert: {
          anonymous_session_hash?: string | null
          browser_family: string
          client_deployment_url?: string | null
          client_release_sha: string
          component_stack?: string | null
          created_at?: string
          error_message: string
          error_name: string
          fingerprint: string
          id?: string
          incident_id: string
          online?: boolean | null
          os_family: string
          route: string
          server_deployment_url?: string | null
          server_release_sha: string
          service_worker_controller?: string | null
          source: string
          stack?: string | null
        }
        Update: {
          anonymous_session_hash?: string | null
          browser_family?: string
          client_deployment_url?: string | null
          client_release_sha?: string
          component_stack?: string | null
          created_at?: string
          error_message?: string
          error_name?: string
          fingerprint?: string
          id?: string
          incident_id?: string
          online?: boolean | null
          os_family?: string
          route?: string
          server_deployment_url?: string | null
          server_release_sha?: string
          service_worker_controller?: string | null
          source?: string
          stack?: string | null
        }
        Relationships: []
      }
      comment_upvotes: {
        Row: {
          comment_id: string
          created_at: string
          reaction_type: string
          user_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          reaction_type?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_upvotes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      consent_events: {
        Row: {
          app_version: string | null
          consent_key: string
          evidence: string
          granted: boolean
          id: string
          platform: string | null
          prev_hash: string | null
          previous_value: boolean | null
          recorded_at: string
          row_hash: string
          seq: number
          surface: string
          user_id: string
          wording_sha256: string | null
          wording_status: string
          wording_version: string | null
        }
        Insert: {
          app_version?: string | null
          consent_key: string
          evidence: string
          granted: boolean
          id?: string
          platform?: string | null
          prev_hash?: string | null
          previous_value?: boolean | null
          recorded_at?: string
          row_hash: string
          seq?: never
          surface: string
          user_id: string
          wording_sha256?: string | null
          wording_status: string
          wording_version?: string | null
        }
        Update: {
          app_version?: string | null
          consent_key?: string
          evidence?: string
          granted?: boolean
          id?: string
          platform?: string | null
          prev_hash?: string | null
          previous_value?: boolean | null
          recorded_at?: string
          row_hash?: string
          seq?: never
          surface?: string
          user_id?: string
          wording_sha256?: string | null
          wording_status?: string
          wording_version?: string | null
        }
        Relationships: []
      }
      consent_wording: {
        Row: {
          consent_key: string
          language: string
          published_at: string
          surface: string
          version: string
          wording: string
          wording_sha256: string
        }
        Insert: {
          consent_key: string
          language?: string
          published_at?: string
          surface: string
          version: string
          wording: string
          wording_sha256: string
        }
        Update: {
          consent_key?: string
          language?: string
          published_at?: string
          surface?: string
          version?: string
          wording?: string
          wording_sha256?: string
        }
        Relationships: []
      }
      content_meanings: {
        Row: {
          created_at: string
          entry_id: string
          id: string
          language: string
          meaning: string
          source_label: string | null
          source_meaning_hash: string | null
          source_status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          entry_id: string
          id?: string
          language: string
          meaning: string
          source_label?: string | null
          source_meaning_hash?: string | null
          source_status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          entry_id?: string
          id?: string
          language?: string
          meaning?: string
          source_label?: string | null
          source_meaning_hash?: string | null
          source_status?: string
          updated_at?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          admin_note: string | null
          content_author_id: string | null
          content_id: string
          content_type: string
          created_at: string
          id: string
          metadata: Json | null
          reason: string
          reported_by: string
          status: string
        }
        Insert: {
          admin_note?: string | null
          content_author_id?: string | null
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          metadata?: Json | null
          reason: string
          reported_by: string
          status?: string
        }
        Update: {
          admin_note?: string | null
          content_author_id?: string | null
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          reason?: string
          reported_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_reports_content_author_id_fkey"
            columns: ["content_author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reports_content_author_id_fkey"
            columns: ["content_author_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_reports_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_reports_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      daily_digest_variants: {
        Row: {
          attempt_count: number
          available_at: string
          completed_at: string | null
          content: Json | null
          created_at: string
          id: string
          language: string
          last_error: string | null
          lease_until: string | null
          max_attempts: number
          panchang_signature: string
          spiritual_date: string
          spiritual_level: string
          status: string
          tradition: string
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          available_at?: string
          completed_at?: string | null
          content?: Json | null
          created_at?: string
          id?: string
          language?: string
          last_error?: string | null
          lease_until?: string | null
          max_attempts?: number
          panchang_signature: string
          spiritual_date: string
          spiritual_level: string
          status?: string
          tradition: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          available_at?: string
          completed_at?: string | null
          content?: Json | null
          created_at?: string
          id?: string
          language?: string
          last_error?: string | null
          lease_until?: string | null
          max_attempts?: number
          panchang_signature?: string
          spiritual_date?: string
          spiritual_level?: string
          status?: string
          tradition?: string
          updated_at?: string
        }
        Relationships: []
      }
      daily_quiz: {
        Row: {
          answer_index: number
          date: string
          explanation: string
          fact: string
          generated_at: string
          id: string
          language: string
          options: Json
          question: string
          source: string
          tradition: string
        }
        Insert: {
          answer_index: number
          date: string
          explanation: string
          fact: string
          generated_at?: string
          id?: string
          language?: string
          options: Json
          question: string
          source: string
          tradition: string
        }
        Update: {
          answer_index?: number
          date?: string
          explanation?: string
          fact?: string
          generated_at?: string
          id?: string
          language?: string
          options?: Json
          question?: string
          source?: string
          tradition?: string
        }
        Relationships: []
      }
      daily_sadhana: {
        Row: {
          any_practice: boolean | null
          created_at: string | null
          date: string
          dharmveer_done: boolean | null
          id: string
          japa_done: boolean | null
          katha_count: number | null
          katha_done: boolean | null
          nitya_done: boolean | null
          panchang_viewed: boolean | null
          pathshala_done: boolean | null
          perfect_day_bonus_given: boolean | null
          quiz_done: boolean | null
          shloka_done: boolean | null
          stotram_count: number | null
          stotram_done: boolean | null
          streak_count: number | null
          user_id: string
        }
        Insert: {
          any_practice?: boolean | null
          created_at?: string | null
          date: string
          dharmveer_done?: boolean | null
          id?: string
          japa_done?: boolean | null
          katha_count?: number | null
          katha_done?: boolean | null
          nitya_done?: boolean | null
          panchang_viewed?: boolean | null
          pathshala_done?: boolean | null
          perfect_day_bonus_given?: boolean | null
          quiz_done?: boolean | null
          shloka_done?: boolean | null
          stotram_count?: number | null
          stotram_done?: boolean | null
          streak_count?: number | null
          user_id: string
        }
        Update: {
          any_practice?: boolean | null
          created_at?: string | null
          date?: string
          dharmveer_done?: boolean | null
          id?: string
          japa_done?: boolean | null
          katha_count?: number | null
          katha_done?: boolean | null
          nitya_done?: boolean | null
          panchang_viewed?: boolean | null
          pathshala_done?: boolean | null
          perfect_day_bonus_given?: boolean | null
          quiz_done?: boolean | null
          shloka_done?: boolean | null
          stotram_count?: number | null
          stotram_done?: boolean | null
          streak_count?: number | null
          user_id?: string
        }
        Relationships: []
      }
      darshan_preferences: {
        Row: {
          created_at: string
          is_favourite: boolean
          notify_evening: boolean
          notify_morning: boolean
          stream_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          is_favourite?: boolean
          notify_evening?: boolean
          notify_morning?: boolean
          stream_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_favourite?: boolean
          notify_evening?: boolean
          notify_morning?: boolean
          stream_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "darshan_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "darshan_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      devotional_tracks: {
        Row: {
          attribution_text: string | null
          audio_url: string | null
          created_at: string
          creator: string | null
          deity: string | null
          duration_secs: number | null
          id: string
          is_active: boolean
          language: string | null
          license: string
          mood: string[] | null
          sort_order: number | null
          source_url: string | null
          title: string
          title_devanagari: string | null
          tradition: string
          type: string
          verse_count: number | null
        }
        Insert: {
          attribution_text?: string | null
          audio_url?: string | null
          created_at?: string
          creator?: string | null
          deity?: string | null
          duration_secs?: number | null
          id: string
          is_active?: boolean
          language?: string | null
          license: string
          mood?: string[] | null
          sort_order?: number | null
          source_url?: string | null
          title: string
          title_devanagari?: string | null
          tradition?: string
          type: string
          verse_count?: number | null
        }
        Update: {
          attribution_text?: string | null
          audio_url?: string | null
          created_at?: string
          creator?: string | null
          deity?: string | null
          duration_secs?: number | null
          id?: string
          is_active?: boolean
          language?: string | null
          license?: string
          mood?: string[] | null
          sort_order?: number | null
          source_url?: string | null
          title?: string
          title_devanagari?: string | null
          tradition?: string
          type?: string
          verse_count?: number | null
        }
        Relationships: []
      }
      dharm_veer_daily: {
        Row: {
          created_at: string
          date: string
          era: string | null
          generated_by: string | null
          id: string
          journey: string
          journey_local: string | null
          legacy: string | null
          legacy_local: string | null
          moral: string
          moral_local: string | null
          name: string
          name_local: string | null
          quote: string | null
          quote_local: string | null
          quote_source: string | null
          slug: string
          tagline: string
          tags: string[] | null
          teaching: string
          teaching_local: string | null
          tradition: string
          trial: string
          trial_local: string | null
        }
        Insert: {
          created_at?: string
          date: string
          era?: string | null
          generated_by?: string | null
          id?: string
          journey: string
          journey_local?: string | null
          legacy?: string | null
          legacy_local?: string | null
          moral: string
          moral_local?: string | null
          name: string
          name_local?: string | null
          quote?: string | null
          quote_local?: string | null
          quote_source?: string | null
          slug: string
          tagline: string
          tags?: string[] | null
          teaching: string
          teaching_local?: string | null
          tradition: string
          trial: string
          trial_local?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          era?: string | null
          generated_by?: string | null
          id?: string
          journey?: string
          journey_local?: string | null
          legacy?: string | null
          legacy_local?: string | null
          moral?: string
          moral_local?: string | null
          name?: string
          name_local?: string | null
          quote?: string | null
          quote_local?: string | null
          quote_source?: string | null
          slug?: string
          tagline?: string
          tags?: string[] | null
          teaching?: string
          teaching_local?: string | null
          tradition?: string
          trial?: string
          trial_local?: string | null
        }
        Relationships: []
      }
      dharm_veer_generation_jobs: {
        Row: {
          attempt_count: number
          available_at: string
          completed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          lease_until: string | null
          max_attempts: number
          slug: string
          status: string
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          available_at?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          lease_until?: string | null
          max_attempts?: number
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          available_at?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          lease_until?: string | null
          max_attempts?: number
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      dharm_veer_generation_log: {
        Row: {
          attempted_at: string
          notes: string | null
          slug: string
          status: string
        }
        Insert: {
          attempted_at?: string
          notes?: string | null
          slug: string
          status: string
        }
        Update: {
          attempted_at?: string
          notes?: string | null
          slug?: string
          status?: string
        }
        Relationships: []
      }
      dharm_veer_responses: {
        Row: {
          created_at: string
          decision: string
          hero_id: string
          id: string
          intention: string | null
          mood: string | null
          privacy: string
          spiritual_date: string
          tradition: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          decision: string
          hero_id: string
          id?: string
          intention?: string | null
          mood?: string | null
          privacy?: string
          spiritual_date: string
          tradition?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          decision?: string
          hero_id?: string
          id?: string
          intention?: string | null
          mood?: string | null
          privacy?: string
          spiritual_date?: string
          tradition?: string | null
          user_id?: string
        }
        Relationships: []
      }
      dharm_veers: {
        Row: {
          created_at: string | null
          day_index: number | null
          era: string | null
          generated_by: string | null
          id: string
          illustration_prompt: string | null
          journey: string
          journey_local: string | null
          journey_pa: string | null
          legacy: string | null
          legacy_local: string | null
          legacy_pa: string | null
          moral: string
          moral_local: string | null
          moral_pa: string | null
          name: string
          name_local: string | null
          name_pa: string | null
          quote: string | null
          quote_local: string | null
          quote_pa: string | null
          quote_source: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          slug: string
          source_backed: boolean
          source_citations: Json
          tagline: string
          tagline_local: string | null
          tagline_pa: string | null
          tags: string[] | null
          teaching: string
          teaching_local: string | null
          teaching_pa: string | null
          tradition: string
          trial: string
          trial_local: string | null
          trial_pa: string | null
        }
        Insert: {
          created_at?: string | null
          day_index?: number | null
          era?: string | null
          generated_by?: string | null
          id?: string
          illustration_prompt?: string | null
          journey: string
          journey_local?: string | null
          journey_pa?: string | null
          legacy?: string | null
          legacy_local?: string | null
          legacy_pa?: string | null
          moral: string
          moral_local?: string | null
          moral_pa?: string | null
          name: string
          name_local?: string | null
          name_pa?: string | null
          quote?: string | null
          quote_local?: string | null
          quote_pa?: string | null
          quote_source?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          slug: string
          source_backed?: boolean
          source_citations?: Json
          tagline: string
          tagline_local?: string | null
          tagline_pa?: string | null
          tags?: string[] | null
          teaching: string
          teaching_local?: string | null
          teaching_pa?: string | null
          tradition: string
          trial: string
          trial_local?: string | null
          trial_pa?: string | null
        }
        Update: {
          created_at?: string | null
          day_index?: number | null
          era?: string | null
          generated_by?: string | null
          id?: string
          illustration_prompt?: string | null
          journey?: string
          journey_local?: string | null
          journey_pa?: string | null
          legacy?: string | null
          legacy_local?: string | null
          legacy_pa?: string | null
          moral?: string
          moral_local?: string | null
          moral_pa?: string | null
          name?: string
          name_local?: string | null
          name_pa?: string | null
          quote?: string | null
          quote_local?: string | null
          quote_pa?: string | null
          quote_source?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          slug?: string
          source_backed?: boolean
          source_citations?: Json
          tagline?: string
          tagline_local?: string | null
          tagline_pa?: string | null
          tags?: string[] | null
          teaching?: string
          teaching_local?: string | null
          teaching_pa?: string | null
          tradition?: string
          trial?: string
          trial_local?: string | null
          trial_pa?: string | null
        }
        Relationships: []
      }
      discover_content: {
        Row: {
          app_deep_link: string
          body_full: string
          body_short: string
          category: string
          created_at: string
          hook_question: string
          id: string
          og_image_url: string | null
          published: boolean
          scripture_line: string | null
          scripture_source: string | null
          slug: string
          subtitle: string
          title: string
          tradition: string
        }
        Insert: {
          app_deep_link: string
          body_full: string
          body_short: string
          category: string
          created_at?: string
          hook_question: string
          id?: string
          og_image_url?: string | null
          published?: boolean
          scripture_line?: string | null
          scripture_source?: string | null
          slug: string
          subtitle: string
          title: string
          tradition: string
        }
        Update: {
          app_deep_link?: string
          body_full?: string
          body_short?: string
          category?: string
          created_at?: string
          hook_question?: string
          id?: string
          og_image_url?: string | null
          published?: boolean
          scripture_line?: string | null
          scripture_source?: string | null
          slug?: string
          subtitle?: string
          title?: string
          tradition?: string
        }
        Relationships: []
      }
      email_consent_events: {
        Row: {
          action: string
          category: string
          created_at: string
          id: number
          region: string | null
          region_source: string | null
          source: string
          user_id: string
          wording_version: string | null
        }
        Insert: {
          action: string
          category: string
          created_at?: string
          id?: never
          region?: string | null
          region_source?: string | null
          source: string
          user_id: string
          wording_version?: string | null
        }
        Update: {
          action?: string
          category?: string
          created_at?: string
          id?: never
          region?: string | null
          region_source?: string | null
          source?: string
          user_id?: string
          wording_version?: string | null
        }
        Relationships: []
      }
      email_outbox: {
        Row: {
          attempt_count: number
          available_at: string
          created_at: string
          email_class: string
          id: string
          idempotency_key: string
          last_error_code: string | null
          locked_by: string | null
          locked_until: string | null
          marketing_category: string | null
          max_attempts: number
          payload: Json
          priority: number
          provider_message_id: string | null
          recipient_email: string | null
          recipient_user_id: string | null
          sent_at: string | null
          status: string
          template_key: string
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          available_at?: string
          created_at?: string
          email_class: string
          id?: string
          idempotency_key: string
          last_error_code?: string | null
          locked_by?: string | null
          locked_until?: string | null
          marketing_category?: string | null
          max_attempts?: number
          payload?: Json
          priority?: number
          provider_message_id?: string | null
          recipient_email?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          status?: string
          template_key: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          available_at?: string
          created_at?: string
          email_class?: string
          id?: string
          idempotency_key?: string
          last_error_code?: string | null
          locked_by?: string | null
          locked_until?: string | null
          marketing_category?: string | null
          max_attempts?: number
          payload?: Json
          priority?: number
          provider_message_id?: string | null
          recipient_email?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          status?: string
          template_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_provider_events: {
        Row: {
          event_id: string
          event_type: string
          processed_at: string
          received_at: string
        }
        Insert: {
          event_id: string
          event_type: string
          processed_at?: string
          received_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          processed_at?: string
          received_at?: string
        }
        Relationships: []
      }
      email_security_devices: {
        Row: {
          device_hash: string
          first_seen_at: string
          platform: string
          user_id: string
        }
        Insert: {
          device_hash: string
          first_seen_at?: string
          platform: string
          user_id: string
        }
        Update: {
          device_hash?: string
          first_seen_at?: string
          platform?: string
          user_id?: string
        }
        Relationships: []
      }
      email_suppressions: {
        Row: {
          created_at: string
          email_hash: string
          provider_event_id: string | null
          reason: string
        }
        Insert: {
          created_at?: string
          email_hash: string
          provider_event_id?: string | null
          reason: string
        }
        Update: {
          created_at?: string
          email_hash?: string
          provider_event_id?: string | null
          reason?: string
        }
        Relationships: []
      }
      event_rsvps: {
        Row: {
          created_at: string
          id: string
          post_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_rsvps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_rsvps_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      feature_namings: {
        Row: {
          created_at: string
          feature_category: string
          feature_desc: string | null
          feature_name: string
          feature_slug: string
          id: string
          is_public: boolean
          named_by: string
          named_on: string
          sthapaka_number: number
          tradition: string | null
        }
        Insert: {
          created_at?: string
          feature_category?: string
          feature_desc?: string | null
          feature_name: string
          feature_slug: string
          id?: string
          is_public?: boolean
          named_by: string
          named_on?: string
          sthapaka_number: number
          tradition?: string | null
        }
        Update: {
          created_at?: string
          feature_category?: string
          feature_desc?: string | null
          feature_name?: string
          feature_slug?: string
          id?: string
          is_public?: boolean
          named_by?: string
          named_on?: string
          sthapaka_number?: number
          tradition?: string | null
        }
        Relationships: []
      }
      festival_quiz_questions: {
        Row: {
          active: boolean
          correct_option_idx: number
          created_at: string
          day_sequence: number
          definition_key: string
          explanation_en: string | null
          explanation_hi: string | null
          explanation_pa: string | null
          id: string
          options_en: string[]
          options_hi: string[] | null
          options_pa: string[] | null
          question_en: string
          question_hi: string | null
          question_pa: string | null
          source: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          correct_option_idx: number
          created_at?: string
          day_sequence: number
          definition_key: string
          explanation_en?: string | null
          explanation_hi?: string | null
          explanation_pa?: string | null
          id?: string
          options_en: string[]
          options_hi?: string[] | null
          options_pa?: string[] | null
          question_en: string
          question_hi?: string | null
          question_pa?: string | null
          source?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          correct_option_idx?: number
          created_at?: string
          day_sequence?: number
          definition_key?: string
          explanation_en?: string | null
          explanation_hi?: string | null
          explanation_pa?: string | null
          id?: string
          options_en?: string[]
          options_hi?: string[] | null
          options_pa?: string[] | null
          question_en?: string
          question_hi?: string | null
          question_pa?: string | null
          source?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      festival_quiz_seasons: {
        Row: {
          active: boolean
          badge_slug: string
          created_at: string
          definition_key: string
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          badge_slug: string
          created_at?: string
          definition_key: string
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          badge_slug?: string
          created_at?: string
          definition_key?: string
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      festivals: {
        Row: {
          created_at: string
          date: string
          description: string
          emoji: string | null
          id: string
          is_shared: boolean
          name: string
          review_notes: string | null
          review_status: string | null
          reviewed_at: string | null
          source_kind: string | null
          source_name: string | null
          suggested_date: string | null
          tradition: string | null
          type: string | null
          verification_confidence: string | null
          verification_note: string | null
          verification_run_at: string | null
          verification_status: string | null
          verification_type: string | null
          year: number
        }
        Insert: {
          created_at?: string
          date: string
          description: string
          emoji?: string | null
          id?: string
          is_shared?: boolean
          name: string
          review_notes?: string | null
          review_status?: string | null
          reviewed_at?: string | null
          source_kind?: string | null
          source_name?: string | null
          suggested_date?: string | null
          tradition?: string | null
          type?: string | null
          verification_confidence?: string | null
          verification_note?: string | null
          verification_run_at?: string | null
          verification_status?: string | null
          verification_type?: string | null
          year?: number
        }
        Update: {
          created_at?: string
          date?: string
          description?: string
          emoji?: string | null
          id?: string
          is_shared?: boolean
          name?: string
          review_notes?: string | null
          review_status?: string | null
          reviewed_at?: string | null
          source_kind?: string | null
          source_name?: string | null
          suggested_date?: string | null
          tradition?: string | null
          type?: string | null
          verification_confidence?: string | null
          verification_note?: string | null
          verification_run_at?: string | null
          verification_status?: string | null
          verification_type?: string | null
          year?: number
        }
        Relationships: []
      }
      forum_replies: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_accepted: boolean | null
          parent_id: string | null
          thread_id: string
          upvotes: number | null
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          is_accepted?: boolean | null
          parent_id?: string | null
          thread_id: string
          upvotes?: number | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_accepted?: boolean | null
          parent_id?: string | null
          thread_id?: string
          upvotes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_replies_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "forum_replies_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "forum_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "forum_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_threads: {
        Row: {
          author_id: string
          body: string
          category: string
          created_at: string
          id: string
          is_answered: boolean | null
          is_pinned: boolean | null
          reply_count: number | null
          sampradaya_filter: string | null
          tags: string[] | null
          title: string
          updated_at: string
          upvotes: number | null
        }
        Insert: {
          author_id: string
          body: string
          category: string
          created_at?: string
          id?: string
          is_answered?: boolean | null
          is_pinned?: boolean | null
          reply_count?: number | null
          sampradaya_filter?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          upvotes?: number | null
        }
        Update: {
          author_id?: string
          body?: string
          category?: string
          created_at?: string
          id?: string
          is_answered?: boolean | null
          is_pinned?: boolean | null
          reply_count?: number | null
          sampradaya_filter?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          upvotes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_threads_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_threads_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      golden_fixture_audit_logs: {
        Row: {
          action: string
          actor: string
          case_id: string
          created_at: string
          diff: Json
          festival_id: string
          id: string
          new_approved: boolean | null
          previous_approved: boolean | null
          review_notes: string | null
          year: number
        }
        Insert: {
          action: string
          actor: string
          case_id: string
          created_at?: string
          diff?: Json
          festival_id: string
          id?: string
          new_approved?: boolean | null
          previous_approved?: boolean | null
          review_notes?: string | null
          year: number
        }
        Update: {
          action?: string
          actor?: string
          case_id?: string
          created_at?: string
          diff?: Json
          festival_id?: string
          id?: string
          new_approved?: boolean | null
          previous_approved?: boolean | null
          review_notes?: string | null
          year?: number
        }
        Relationships: []
      }
      golden_fixtures: {
        Row: {
          approved: boolean
          case_id: string
          created_at: string
          effective_from: string | null
          expected: Json | null
          festival_id: string
          location: Json
          profile: Json
          reasoning: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source: Json
          tolerance: Json
          updated_at: string
          year: number
        }
        Insert: {
          approved?: boolean
          case_id: string
          created_at?: string
          effective_from?: string | null
          expected?: Json | null
          festival_id: string
          location: Json
          profile: Json
          reasoning: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source: Json
          tolerance: Json
          updated_at?: string
          year: number
        }
        Update: {
          approved?: boolean
          case_id?: string
          created_at?: string
          effective_from?: string | null
          expected?: Json | null
          festival_id?: string
          location?: Json
          profile?: Json
          reasoning?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: Json
          tolerance?: Json
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      guided_path_progress: {
        Row: {
          completed_at: string | null
          completed_lessons: number[]
          created_at: string
          current_lesson: number
          day_reached: number
          id: string
          last_interacted_at: string
          path_id: string
          started_at: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          completed_lessons?: number[]
          created_at?: string
          current_lesson?: number
          day_reached?: number
          id?: string
          last_interacted_at?: string
          path_id: string
          started_at?: string
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completed_lessons?: number[]
          created_at?: string
          current_lesson?: number
          day_reached?: number
          id?: string
          last_interacted_at?: string
          path_id?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guided_path_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guided_path_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      hero_assets: {
        Row: {
          created_at: string
          festival_slugs: string[]
          hero_alt: string
          hero_image: string
          id: string
          is_active: boolean
          ishta_devatas: string[]
          label: string
          object_position: string
          priority: number
          sampradayas: string[]
          tags: string[]
          traditions: string[]
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          festival_slugs?: string[]
          hero_alt: string
          hero_image: string
          id?: string
          is_active?: boolean
          ishta_devatas?: string[]
          label: string
          object_position?: string
          priority?: number
          sampradayas?: string[]
          tags?: string[]
          traditions?: string[]
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          festival_slugs?: string[]
          hero_alt?: string
          hero_image?: string
          id?: string
          is_active?: boolean
          ishta_devatas?: string[]
          label?: string
          object_position?: string
          priority?: number
          sampradayas?: string[]
          tags?: string[]
          traditions?: string[]
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      journal_entries: {
        Row: {
          ai_reflection_generated: boolean
          content: string
          created_at: string
          entry_date: string
          id: string
          is_shared_to_kul: boolean
          mood: string
          tags: string[] | null
          tradition_context: string | null
          user_id: string
        }
        Insert: {
          ai_reflection_generated?: boolean
          content: string
          created_at?: string
          entry_date: string
          id?: string
          is_shared_to_kul?: boolean
          mood: string
          tags?: string[] | null
          tradition_context?: string | null
          user_id: string
        }
        Update: {
          ai_reflection_generated?: boolean
          content?: string
          created_at?: string
          entry_date?: string
          id?: string
          is_shared_to_kul?: boolean
          mood?: string
          tags?: string[] | null
          tradition_context?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      journal_reflections: {
        Row: {
          entry_ids: string[]
          generated_at: string
          id: string
          is_shared_to_kul: boolean
          period: string
          reflection_text: string
          themes: string[] | null
          user_id: string
        }
        Insert: {
          entry_ids: string[]
          generated_at?: string
          id?: string
          is_shared_to_kul?: boolean
          period: string
          reflection_text: string
          themes?: string[] | null
          user_id: string
        }
        Update: {
          entry_ids?: string[]
          generated_at?: string
          id?: string
          is_shared_to_kul?: boolean
          period?: string
          reflection_text?: string
          themes?: string[] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_reflections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_reflections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      karma_award_log: {
        Row: {
          amount: number
          awarded_date: string
          created_at: string
          id: string
          reason: string
          user_id: string
        }
        Insert: {
          amount: number
          awarded_date: string
          created_at?: string
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          amount?: number
          awarded_date?: string
          created_at?: string
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "karma_award_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "karma_award_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      karma_ledger: {
        Row: {
          amount: number
          created_at: string
          earned_date: string | null
          id: string
          metadata: Json | null
          reason: string
          source_route: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          earned_date?: string | null
          id?: string
          metadata?: Json | null
          reason: string
          source_route?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          earned_date?: string | null
          id?: string
          metadata?: Json | null
          reason?: string
          source_route?: string | null
          user_id?: string
        }
        Relationships: []
      }
      kul_events: {
        Row: {
          calculation_provenance: string | null
          created_at: string
          created_by: string | null
          date_system: string
          description: string | null
          event_date: string
          event_type: string
          id: string
          kul_id: string
          masa: number | null
          masa_is_adhika: boolean
          member_id: string | null
          month_system: string | null
          paksha: string | null
          pitru_paksha_day: number | null
          recurring: boolean
          remembrance_generation: number
          tithi: number | null
          tithi_resolution: string
          title: string
        }
        Insert: {
          calculation_provenance?: string | null
          created_at?: string
          created_by?: string | null
          date_system?: string
          description?: string | null
          event_date: string
          event_type?: string
          id?: string
          kul_id: string
          masa?: number | null
          masa_is_adhika?: boolean
          member_id?: string | null
          month_system?: string | null
          paksha?: string | null
          pitru_paksha_day?: number | null
          recurring?: boolean
          remembrance_generation?: number
          tithi?: number | null
          tithi_resolution?: string
          title: string
        }
        Update: {
          calculation_provenance?: string | null
          created_at?: string
          created_by?: string | null
          date_system?: string
          description?: string | null
          event_date?: string
          event_type?: string
          id?: string
          kul_id?: string
          masa?: number | null
          masa_is_adhika?: boolean
          member_id?: string | null
          month_system?: string | null
          paksha?: string | null
          pitru_paksha_day?: number | null
          recurring?: boolean
          remembrance_generation?: number
          tithi?: number | null
          tithi_resolution?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "kul_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_events_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "kul_family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      kul_family_link_invitations: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          family_member_id: string
          id: string
          invited_user_id: string
          kul_id: string
          responded_at: string | null
          status: string
          token: string
        }
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string
          family_member_id: string
          id?: string
          invited_user_id: string
          kul_id: string
          responded_at?: string | null
          status?: string
          token: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          family_member_id?: string
          id?: string
          invited_user_id?: string
          kul_id?: string
          responded_at?: string | null
          status?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "kul_family_link_invitations_family_member_id_fkey"
            columns: ["family_member_id"]
            isOneToOne: false
            referencedRelation: "kul_family_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_family_link_invitations_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
        ]
      }
      kul_family_members: {
        Row: {
          birth_date: string | null
          birth_place: string | null
          birth_year: number | null
          created_at: string
          created_by: string | null
          death_date: string | null
          death_year: number | null
          display_order: number | null
          gender: string | null
          generation: number | null
          id: string
          is_alive: boolean
          kul_id: string
          linked_user_id: string | null
          marriage_date: string | null
          name: string
          notes: string | null
          parent_id: string | null
          photo_url: string | null
          remembrance_generation: number
          role: string | null
          spouse_id: string | null
          updated_at: string
        }
        Insert: {
          birth_date?: string | null
          birth_place?: string | null
          birth_year?: number | null
          created_at?: string
          created_by?: string | null
          death_date?: string | null
          death_year?: number | null
          display_order?: number | null
          gender?: string | null
          generation?: number | null
          id?: string
          is_alive?: boolean
          kul_id: string
          linked_user_id?: string | null
          marriage_date?: string | null
          name: string
          notes?: string | null
          parent_id?: string | null
          photo_url?: string | null
          remembrance_generation?: number
          role?: string | null
          spouse_id?: string | null
          updated_at?: string
        }
        Update: {
          birth_date?: string | null
          birth_place?: string | null
          birth_year?: number | null
          created_at?: string
          created_by?: string | null
          death_date?: string | null
          death_year?: number | null
          display_order?: number | null
          gender?: string | null
          generation?: number | null
          id?: string
          is_alive?: boolean
          kul_id?: string
          linked_user_id?: string | null
          marriage_date?: string | null
          name?: string
          notes?: string | null
          parent_id?: string | null
          photo_url?: string | null
          remembrance_generation?: number
          role?: string | null
          spouse_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kul_family_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_family_members_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_family_members_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_family_members_linked_user_id_fkey"
            columns: ["linked_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_family_members_linked_user_id_fkey"
            columns: ["linked_user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_family_members_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "kul_family_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_family_members_spouse_id_fkey"
            columns: ["spouse_id"]
            isOneToOne: false
            referencedRelation: "kul_family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      kul_invitations: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          kul_id: string
          max_uses: number | null
          revoked_at: string | null
          token: string
          uses_count: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          kul_id: string
          max_uses?: number | null
          revoked_at?: string | null
          token: string
          uses_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          kul_id?: string
          max_uses?: number | null
          revoked_at?: string | null
          token?: string
          uses_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "kul_invitations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_invitations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_invitations_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
        ]
      }
      kul_members: {
        Row: {
          id: string
          joined_at: string
          kul_id: string
          role: string
          user_id: string
        }
        Insert: {
          id?: string
          joined_at?: string
          kul_id: string
          role?: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          kul_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kul_members_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      kul_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          kul_id: string
          reaction: string | null
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          kul_id: string
          reaction?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kul_id?: string
          reaction?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kul_messages_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      kul_tasks: {
        Row: {
          assigned_by: string
          assigned_to: string
          completed: boolean
          completed_at: string | null
          content_ref: string | null
          created_at: string
          description: string | null
          due_date: string | null
          guardian_note: string | null
          id: string
          kul_id: string
          score: number | null
          task_type: string
          title: string
        }
        Insert: {
          assigned_by: string
          assigned_to: string
          completed?: boolean
          completed_at?: string | null
          content_ref?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          guardian_note?: string | null
          id?: string
          kul_id: string
          score?: number | null
          task_type?: string
          title: string
        }
        Update: {
          assigned_by?: string
          assigned_to?: string
          completed?: boolean
          completed_at?: string | null
          content_ref?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          guardian_note?: string | null
          id?: string
          kul_id?: string
          score?: number | null
          task_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "kul_tasks_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_tasks_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_tasks_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
        ]
      }
      kul_tirtha_wishes: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          kul_id: string
          notes: string | null
          place_id: string
          status: string
          updated_at: string
          visited_at: string | null
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          kul_id: string
          notes?: string | null
          place_id: string
          status?: string
          updated_at?: string
          visited_at?: string | null
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          kul_id?: string
          notes?: string | null
          place_id?: string
          status?: string
          updated_at?: string
          visited_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kul_tirtha_wishes_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_tirtha_wishes_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_tirtha_wishes_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_tirtha_wishes_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
        ]
      }
      kuls: {
        Row: {
          ancestral_origin: string | null
          avatar_emoji: string
          calendar_latitude: number
          calendar_longitude: number
          calendar_month_system: string
          calendar_reference_label: string
          calendar_timezone: string
          cover_url: string | null
          created_at: string
          created_by: string | null
          gotra: string | null
          id: string
          invite_code: string
          is_pro: boolean | null
          kulachara_notes: string | null
          kuldevi_name: string | null
          kuldevi_place_id: string | null
          kuldevta_name: string | null
          kuldevta_place_id: string | null
          name: string
          pravara: string | null
          pro_activated_at: string | null
          pro_activated_by: string | null
          pro_admin_id: string | null
          pro_expires_at: string | null
          remembrance_generation: number
          updated_at: string
        }
        Insert: {
          ancestral_origin?: string | null
          avatar_emoji?: string
          calendar_latitude?: number
          calendar_longitude?: number
          calendar_month_system?: string
          calendar_reference_label?: string
          calendar_timezone?: string
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          gotra?: string | null
          id?: string
          invite_code: string
          is_pro?: boolean | null
          kulachara_notes?: string | null
          kuldevi_name?: string | null
          kuldevi_place_id?: string | null
          kuldevta_name?: string | null
          kuldevta_place_id?: string | null
          name: string
          pravara?: string | null
          pro_activated_at?: string | null
          pro_activated_by?: string | null
          pro_admin_id?: string | null
          pro_expires_at?: string | null
          remembrance_generation?: number
          updated_at?: string
        }
        Update: {
          ancestral_origin?: string | null
          avatar_emoji?: string
          calendar_latitude?: number
          calendar_longitude?: number
          calendar_month_system?: string
          calendar_reference_label?: string
          calendar_timezone?: string
          cover_url?: string | null
          created_at?: string
          created_by?: string | null
          gotra?: string | null
          id?: string
          invite_code?: string
          is_pro?: boolean | null
          kulachara_notes?: string | null
          kuldevi_name?: string | null
          kuldevi_place_id?: string | null
          kuldevta_name?: string | null
          kuldevta_place_id?: string | null
          name?: string
          pravara?: string | null
          pro_activated_at?: string | null
          pro_activated_by?: string | null
          pro_admin_id?: string | null
          pro_expires_at?: string | null
          remembrance_generation?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kuls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kuls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kuls_kuldevi_place_id_fkey"
            columns: ["kuldevi_place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kuls_kuldevta_place_id_fkey"
            columns: ["kuldevta_place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kuls_pro_activated_by_fkey"
            columns: ["pro_activated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kuls_pro_activated_by_fkey"
            columns: ["pro_activated_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kuls_pro_admin_id_fkey"
            columns: ["pro_admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kuls_pro_admin_id_fkey"
            columns: ["pro_admin_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          document: string
          id: string
          surface: string
          user_id: string
          version: string
        }
        Insert: {
          accepted_at?: string
          document: string
          id?: string
          surface: string
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          document?: string
          id?: string
          surface?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      live_darshans: {
        Row: {
          category: string
          created_at: string | null
          current_video_id: string | null
          failure_count: number
          health_status: string
          id: string
          is_active: boolean | null
          last_health_checked_at: string | null
          last_health_error: string | null
          last_synced_at: string | null
          last_working_video_id: string | null
          location: string
          schedule: string
          title: string
          tradition: string
          youtube_channel_id: string | null
        }
        Insert: {
          category: string
          created_at?: string | null
          current_video_id?: string | null
          failure_count?: number
          health_status?: string
          id: string
          is_active?: boolean | null
          last_health_checked_at?: string | null
          last_health_error?: string | null
          last_synced_at?: string | null
          last_working_video_id?: string | null
          location: string
          schedule: string
          title: string
          tradition: string
          youtube_channel_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          current_video_id?: string | null
          failure_count?: number
          health_status?: string
          id?: string
          is_active?: boolean | null
          last_health_checked_at?: string | null
          last_health_error?: string | null
          last_synced_at?: string | null
          last_working_video_id?: string | null
          location?: string
          schedule?: string
          title?: string
          tradition?: string
          youtube_channel_id?: string | null
        }
        Relationships: []
      }
      mala_sessions: {
        Row: {
          ambient_id: string | null
          background_scene: string | null
          bead_count: number | null
          chant_source: string | null
          client_completion_id: string | null
          completed_at: string
          completed_beads: number | null
          completed_rounds: number | null
          completion_type: string | null
          count: number
          created_at: string
          date: string | null
          duration_seconds: number | null
          duration_secs: number | null
          haptics_enabled: boolean | null
          id: string
          intention: string | null
          mala_id: string | null
          mantra: string
          mantra_id: string | null
          mood_after: string | null
          mood_before: string | null
          notes: string | null
          panchang_context: Json | null
          practice_type: string | null
          rounds: number | null
          share_scope: string
          source_route: string | null
          spiritual_date: string | null
          spiritual_time_window: string | null
          target_count: number | null
          target_rounds: number | null
          timezone: string | null
          tradition: string | null
          user_id: string
        }
        Insert: {
          ambient_id?: string | null
          background_scene?: string | null
          bead_count?: number | null
          chant_source?: string | null
          client_completion_id?: string | null
          completed_at?: string
          completed_beads?: number | null
          completed_rounds?: number | null
          completion_type?: string | null
          count?: number
          created_at?: string
          date?: string | null
          duration_seconds?: number | null
          duration_secs?: number | null
          haptics_enabled?: boolean | null
          id?: string
          intention?: string | null
          mala_id?: string | null
          mantra: string
          mantra_id?: string | null
          mood_after?: string | null
          mood_before?: string | null
          notes?: string | null
          panchang_context?: Json | null
          practice_type?: string | null
          rounds?: number | null
          share_scope?: string
          source_route?: string | null
          spiritual_date?: string | null
          spiritual_time_window?: string | null
          target_count?: number | null
          target_rounds?: number | null
          timezone?: string | null
          tradition?: string | null
          user_id: string
        }
        Update: {
          ambient_id?: string | null
          background_scene?: string | null
          bead_count?: number | null
          chant_source?: string | null
          client_completion_id?: string | null
          completed_at?: string
          completed_beads?: number | null
          completed_rounds?: number | null
          completion_type?: string | null
          count?: number
          created_at?: string
          date?: string | null
          duration_seconds?: number | null
          duration_secs?: number | null
          haptics_enabled?: boolean | null
          id?: string
          intention?: string | null
          mala_id?: string | null
          mantra?: string
          mantra_id?: string | null
          mood_after?: string | null
          mood_before?: string | null
          notes?: string | null
          panchang_context?: Json | null
          practice_type?: string | null
          rounds?: number | null
          share_scope?: string
          source_route?: string | null
          spiritual_date?: string | null
          spiritual_time_window?: string | null
          target_count?: number | null
          target_rounds?: number | null
          timezone?: string | null
          tradition?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mala_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mala_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mandali_connections: {
        Row: {
          created_at: string
          id: string
          recipient_id: string
          requester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          recipient_id: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          recipient_id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandali_connections_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandali_connections_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "mandali_connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandali_connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      mandali_location_aliases: {
        Row: {
          alias_city: string
          alias_country: string
          canonical_city: string
          canonical_country: string
          created_at: string
          id: string
          note: string | null
        }
        Insert: {
          alias_city: string
          alias_country: string
          canonical_city: string
          canonical_country: string
          created_at?: string
          id?: string
          note?: string | null
        }
        Update: {
          alias_city?: string
          alias_country?: string
          canonical_city?: string
          canonical_country?: string
          created_at?: string
          id?: string
          note?: string | null
        }
        Relationships: []
      }
      mandali_prompts: {
        Row: {
          active: boolean
          created_at: string
          id: string
          observance_tag: string | null
          text_en: string
          text_hi: string | null
          text_pa: string | null
          tradition: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          observance_tag?: string | null
          text_en: string
          text_hi?: string | null
          text_pa?: string | null
          tradition?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          observance_tag?: string | null
          text_en?: string
          text_hi?: string | null
          text_pa?: string | null
          tradition?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mandalis: {
        Row: {
          city: string
          country: string
          created_at: string
          description: string | null
          id: string
          latitude: number
          longitude: number
          member_count: number | null
          name: string
          radius_km: number | null
        }
        Insert: {
          city: string
          country: string
          created_at?: string
          description?: string | null
          id?: string
          latitude: number
          longitude: number
          member_count?: number | null
          name: string
          radius_km?: number | null
        }
        Update: {
          city?: string
          country?: string
          created_at?: string
          description?: string | null
          id?: string
          latitude?: number
          longitude?: number
          member_count?: number | null
          name?: string
          radius_km?: number | null
        }
        Relationships: []
      }
      mantras: {
        Row: {
          audio_url: string | null
          beads_per_round: number
          created_at: string | null
          deity: string
          description: string
          id: string
          japa_instructions: string
          level: string
          meaning: string
          name: string
          recommended_rounds: number
          sanskrit: string
          tags: string[]
          tradition: string
          transliteration: string
        }
        Insert: {
          audio_url?: string | null
          beads_per_round?: number
          created_at?: string | null
          deity: string
          description: string
          id: string
          japa_instructions: string
          level?: string
          meaning: string
          name: string
          recommended_rounds?: number
          sanskrit?: string
          tags?: string[]
          tradition: string
          transliteration: string
        }
        Update: {
          audio_url?: string | null
          beads_per_round?: number
          created_at?: string | null
          deity?: string
          description?: string
          id?: string
          japa_instructions?: string
          level?: string
          meaning?: string
          name?: string
          recommended_rounds?: number
          sanskrit?: string
          tags?: string[]
          tradition?: string
          transliteration?: string
        }
        Relationships: []
      }
      marketing_campaign_variants: {
        Row: {
          approved_content_version: number | null
          approved_manifest_hash: string | null
          body: string
          campaign_id: string
          channel: string
          content_hash: string
          content_version: number
          created_at: string
          cta_text: string | null
          cta_url: string | null
          generation_metadata: Json | null
          generation_provenance: Json | null
          id: string
          locale: string
          source_citations: Json
          source_snapshot: Json
          subject: string | null
        }
        Insert: {
          approved_content_version?: number | null
          approved_manifest_hash?: string | null
          body: string
          campaign_id: string
          channel: string
          content_hash: string
          content_version?: number
          created_at?: string
          cta_text?: string | null
          cta_url?: string | null
          generation_metadata?: Json | null
          generation_provenance?: Json | null
          id?: string
          locale?: string
          source_citations?: Json
          source_snapshot?: Json
          subject?: string | null
        }
        Update: {
          approved_content_version?: number | null
          approved_manifest_hash?: string | null
          body?: string
          campaign_id?: string
          channel?: string
          content_hash?: string
          content_version?: number
          created_at?: string
          cta_text?: string | null
          cta_url?: string | null
          generation_metadata?: Json | null
          generation_provenance?: Json | null
          id?: string
          locale?: string
          source_citations?: Json
          source_snapshot?: Json
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaign_variants_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaigns: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          campaign_key: string
          campaign_type: string
          cancelled_at: string | null
          created_at: string
          created_by: string
          id: string
          source_occurrence_id: string | null
          source_type: string
          source_verified_at: string | null
          status: string
          target_sampradaya: string | null
          target_tradition: string | null
          title: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          campaign_key: string
          campaign_type?: string
          cancelled_at?: string | null
          created_at?: string
          created_by: string
          id?: string
          source_occurrence_id?: string | null
          source_type?: string
          source_verified_at?: string | null
          status?: string
          target_sampradaya?: string | null
          target_tradition?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          campaign_key?: string
          campaign_type?: string
          cancelled_at?: string | null
          created_at?: string
          created_by?: string
          id?: string
          source_occurrence_id?: string | null
          source_type?: string
          source_verified_at?: string | null
          status?: string
          target_sampradaya?: string | null
          target_tradition?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaigns_source_occurrence_id_fkey"
            columns: ["source_occurrence_id"]
            isOneToOne: false
            referencedRelation: "observance_occurrences"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_dispatches: {
        Row: {
          attempt_count: number
          campaign_id: string
          channel: string
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          id: string
          last_error_code: string | null
          provider: string
          provider_idempotency_expires_at: string | null
          provider_message_id: string | null
          recipient_user_id: string
          sent_at: string | null
          status: string
          updated_at: string
          variant_id: string
        }
        Insert: {
          attempt_count?: number
          campaign_id: string
          channel: string
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          id?: string
          last_error_code?: string | null
          provider?: string
          provider_idempotency_expires_at?: string | null
          provider_message_id?: string | null
          recipient_user_id: string
          sent_at?: string | null
          status?: string
          updated_at?: string
          variant_id: string
        }
        Update: {
          attempt_count?: number
          campaign_id?: string
          channel?: string
          claim_token?: string | null
          claimed_at?: string | null
          created_at?: string
          id?: string
          last_error_code?: string | null
          provider?: string
          provider_idempotency_expires_at?: string | null
          provider_message_id?: string | null
          recipient_user_id?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_dispatches_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_dispatches_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_dispatches_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "marketing_dispatches_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaign_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_threads: {
        Row: {
          context_label: string | null
          created_at: string
          id: string
          kind: string
          subtitle: string | null
          title: string
          updated_at: string
        }
        Insert: {
          context_label?: string | null
          created_at?: string
          id?: string
          kind: string
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          context_label?: string | null
          created_at?: string
          id?: string
          kind?: string
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      monitoring_events: {
        Row: {
          context: Json
          created_at: string
          domain: string
          error_code: string | null
          error_message: string | null
          fallback_used: boolean | null
          id: string
          latency_ms: number | null
          model: string | null
          provider: string | null
          request_id: string | null
          route: string | null
          severity: string
          timestamp: string
          trace_id: string | null
        }
        Insert: {
          context?: Json
          created_at?: string
          domain: string
          error_code?: string | null
          error_message?: string | null
          fallback_used?: boolean | null
          id?: string
          latency_ms?: number | null
          model?: string | null
          provider?: string | null
          request_id?: string | null
          route?: string | null
          severity: string
          timestamp?: string
          trace_id?: string | null
        }
        Update: {
          context?: Json
          created_at?: string
          domain?: string
          error_code?: string | null
          error_message?: string | null
          fallback_used?: boolean | null
          id?: string
          latency_ms?: number | null
          model?: string | null
          provider?: string | null
          request_id?: string | null
          route?: string | null
          severity?: string
          timestamp?: string
          trace_id?: string | null
        }
        Relationships: []
      }
      monthly_challenges: {
        Row: {
          created_at: string
          id: string
          month: string
          theme: string
          theme_sub: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          month: string
          theme: string
          theme_sub?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          theme?: string
          theme_sub?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      name_stories: {
        Row: {
          created_at: string | null
          deity_connection: string | null
          display_name: string | null
          etymology_text: string | null
          generated_at: string | null
          historical_bearers: string[] | null
          id: string
          inner_quality: string | null
          is_public: boolean | null
          life_blessing: string | null
          meaning_summary: string | null
          name_input: string
          name_mantra: string | null
          name_mantra_translation: string | null
          name_native_script: string | null
          name_story: string | null
          name_transliteration: string | null
          normalized_first_name: string | null
          origin_tradition: string | null
          practice_suggestion: string | null
          sacred_meaning: string | null
          scripture_line: string | null
          scripture_original: string | null
          scripture_source: string | null
          scripture_translation: string | null
          scripture_translation_language: string | null
          scripture_transliteration: string | null
          share_slug: string | null
          source_confidence: string | null
          source_note: string | null
          tradition: string
          translation_language: string | null
          user_id: string
          user_intent: string[]
        }
        Insert: {
          created_at?: string | null
          deity_connection?: string | null
          display_name?: string | null
          etymology_text?: string | null
          generated_at?: string | null
          historical_bearers?: string[] | null
          id?: string
          inner_quality?: string | null
          is_public?: boolean | null
          life_blessing?: string | null
          meaning_summary?: string | null
          name_input: string
          name_mantra?: string | null
          name_mantra_translation?: string | null
          name_native_script?: string | null
          name_story?: string | null
          name_transliteration?: string | null
          normalized_first_name?: string | null
          origin_tradition?: string | null
          practice_suggestion?: string | null
          sacred_meaning?: string | null
          scripture_line?: string | null
          scripture_original?: string | null
          scripture_source?: string | null
          scripture_translation?: string | null
          scripture_translation_language?: string | null
          scripture_transliteration?: string | null
          share_slug?: string | null
          source_confidence?: string | null
          source_note?: string | null
          tradition?: string
          translation_language?: string | null
          user_id: string
          user_intent?: string[]
        }
        Update: {
          created_at?: string | null
          deity_connection?: string | null
          display_name?: string | null
          etymology_text?: string | null
          generated_at?: string | null
          historical_bearers?: string[] | null
          id?: string
          inner_quality?: string | null
          is_public?: boolean | null
          life_blessing?: string | null
          meaning_summary?: string | null
          name_input?: string
          name_mantra?: string | null
          name_mantra_translation?: string | null
          name_native_script?: string | null
          name_story?: string | null
          name_transliteration?: string | null
          normalized_first_name?: string | null
          origin_tradition?: string | null
          practice_suggestion?: string | null
          sacred_meaning?: string | null
          scripture_line?: string | null
          scripture_original?: string | null
          scripture_source?: string | null
          scripture_translation?: string | null
          scripture_translation_language?: string | null
          scripture_transliteration?: string | null
          share_slug?: string | null
          source_confidence?: string | null
          source_note?: string | null
          tradition?: string
          translation_language?: string | null
          user_id?: string
          user_intent?: string[]
        }
        Relationships: []
      }
      native_api_diagnostic_events: {
        Row: {
          app_version: string | null
          attempt_count: number
          client_event_id: string
          client_occurred_at: string | null
          crossed_background: boolean | null
          duration_ms: number
          endpoint: string
          final_status: number | null
          first_status: number | null
          method: string
          outcome: string
          platform: string | null
          received_at: string
          retry_server_request_id: string | null
          server_request_id: string | null
        }
        Insert: {
          app_version?: string | null
          attempt_count: number
          client_event_id: string
          client_occurred_at?: string | null
          crossed_background?: boolean | null
          duration_ms: number
          endpoint: string
          final_status?: number | null
          first_status?: number | null
          method: string
          outcome: string
          platform?: string | null
          received_at?: string
          retry_server_request_id?: string | null
          server_request_id?: string | null
        }
        Update: {
          app_version?: string | null
          attempt_count?: number
          client_event_id?: string
          client_occurred_at?: string | null
          crossed_background?: boolean | null
          duration_ms?: number
          endpoint?: string
          final_status?: number | null
          first_status?: number | null
          method?: string
          outcome?: string
          platform?: string | null
          received_at?: string
          retry_server_request_id?: string | null
          server_request_id?: string | null
        }
        Relationships: []
      }
      native_auth_diagnostic_events: {
        Row: {
          app_version: string | null
          auth_code: string
          auth_ready_wait_ms: number
          client_occurred_at: string | null
          duration_ms: number
          final_status: number
          had_access_token: boolean
          initial_status: number
          platform: string | null
          received_at: string
          refresh_attempted: boolean
          refresh_succeeded: boolean
          request_id: string
          retry_request_id: string | null
          route: string
        }
        Insert: {
          app_version?: string | null
          auth_code: string
          auth_ready_wait_ms: number
          client_occurred_at?: string | null
          duration_ms: number
          final_status: number
          had_access_token: boolean
          initial_status: number
          platform?: string | null
          received_at?: string
          refresh_attempted: boolean
          refresh_succeeded: boolean
          request_id: string
          retry_request_id?: string | null
          route: string
        }
        Update: {
          app_version?: string | null
          auth_code?: string
          auth_ready_wait_ms?: number
          client_occurred_at?: string | null
          duration_ms?: number
          final_status?: number
          had_access_token?: boolean
          initial_status?: number
          platform?: string | null
          received_at?: string
          refresh_attempted?: boolean
          refresh_succeeded?: boolean
          request_id?: string
          retry_request_id?: string | null
          route?: string
        }
        Relationships: []
      }
      native_product_analytics_daily: {
        Row: {
          app_version: string | null
          event_date: string
          event_name: string
          platform: string | null
          user_id: string
        }
        Insert: {
          app_version?: string | null
          event_date: string
          event_name: string
          platform?: string | null
          user_id: string
        }
        Update: {
          app_version?: string | null
          event_date?: string
          event_name?: string
          platform?: string | null
          user_id?: string
        }
        Relationships: []
      }
      native_startup_telemetry_summaries: {
        Row: {
          app_version: string | null
          guest_install_id: string | null
          id: string
          identity_kind: string
          platform: string | null
          received_at: string
          schema_version: number
          summary: Json
          total_events: number
          user_id: string | null
        }
        Insert: {
          app_version?: string | null
          guest_install_id?: string | null
          id?: string
          identity_kind: string
          platform?: string | null
          received_at?: string
          schema_version: number
          summary: Json
          total_events?: number
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          guest_install_id?: string | null
          id?: string
          identity_kind?: string
          platform?: string | null
          received_at?: string
          schema_version?: number
          summary?: Json
          total_events?: number
          user_id?: string | null
        }
        Relationships: []
      }
      nitya_karma_log: {
        Row: {
          aarti_done: boolean | null
          completed_at: string | null
          created_at: string | null
          date: string
          full_sequence: boolean | null
          id: string
          japa_done: boolean | null
          log_date: string
          sandhya_done: boolean | null
          shloka_done: boolean | null
          snana_done: boolean | null
          step_id: string | null
          steps_completed: number | null
          tilak_done: boolean | null
          updated_at: string | null
          user_id: string
          woke_brahma_muhurta: boolean | null
        }
        Insert: {
          aarti_done?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          date?: string
          full_sequence?: boolean | null
          id?: string
          japa_done?: boolean | null
          log_date?: string
          sandhya_done?: boolean | null
          shloka_done?: boolean | null
          snana_done?: boolean | null
          step_id?: string | null
          steps_completed?: number | null
          tilak_done?: boolean | null
          updated_at?: string | null
          user_id: string
          woke_brahma_muhurta?: boolean | null
        }
        Update: {
          aarti_done?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          date?: string
          full_sequence?: boolean | null
          id?: string
          japa_done?: boolean | null
          log_date?: string
          sandhya_done?: boolean | null
          shloka_done?: boolean | null
          snana_done?: boolean | null
          step_id?: string | null
          steps_completed?: number | null
          tilak_done?: boolean | null
          updated_at?: string | null
          user_id?: string
          woke_brahma_muhurta?: boolean | null
        }
        Relationships: []
      }
      nitya_karma_streaks: {
        Row: {
          current_streak: number | null
          last_full_date: string | null
          longest_streak: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          current_streak?: number | null
          last_full_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          current_streak?: number | null
          last_full_date?: string | null
          longest_streak?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notification_brahma_reset_backup_20261112: {
        Row: {
          post_reset_xmin: string | null
          taken_at: string
          user_id: string
          wants_brahma_muhurta_reminders: boolean | null
        }
        Insert: {
          post_reset_xmin?: string | null
          taken_at?: string
          user_id: string
          wants_brahma_muhurta_reminders?: boolean | null
        }
        Update: {
          post_reset_xmin?: string | null
          taken_at?: string
          user_id?: string
          wants_brahma_muhurta_reminders?: boolean | null
        }
        Relationships: []
      }
      notification_cadence_events: {
        Row: {
          canonical_type: string
          created_at: string
          decision: string
          id: string
          local_date: string
          metadata: Json
          notification_key: string
          notification_type: string
          policy_version: string
          reason: string | null
          requested_at: string
          scheduled_at: string | null
          user_id: string
        }
        Insert: {
          canonical_type: string
          created_at?: string
          decision: string
          id?: string
          local_date: string
          metadata?: Json
          notification_key: string
          notification_type: string
          policy_version?: string
          reason?: string | null
          requested_at: string
          scheduled_at?: string | null
          user_id: string
        }
        Update: {
          canonical_type?: string
          created_at?: string
          decision?: string
          id?: string
          local_date?: string
          metadata?: Json
          notification_key?: string
          notification_type?: string
          policy_version?: string
          reason?: string | null
          requested_at?: string
          scheduled_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notification_candidates: {
        Row: {
          action_url: string
          audience_variant: string
          body: string
          calendar_profile: string | null
          claimed_at: string | null
          created_at: string
          decision_reason: string | null
          event_id: string
          event_instance: string
          event_type: string
          expires_at: string
          id: string
          language: string
          local_date: string
          metadata: Json
          priority: number
          resolved_at: string | null
          scheduled_for: string
          source_refs: Json
          source_status: string
          status: string
          timezone: string
          title: string
          tradition: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          action_url: string
          audience_variant?: string
          body: string
          calendar_profile?: string | null
          claimed_at?: string | null
          created_at?: string
          decision_reason?: string | null
          event_id: string
          event_instance?: string
          event_type: string
          expires_at: string
          id?: string
          language?: string
          local_date: string
          metadata?: Json
          priority?: number
          resolved_at?: string | null
          scheduled_for: string
          source_refs?: Json
          source_status?: string
          status?: string
          timezone?: string
          title: string
          tradition?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          action_url?: string
          audience_variant?: string
          body?: string
          calendar_profile?: string | null
          claimed_at?: string | null
          created_at?: string
          decision_reason?: string | null
          event_id?: string
          event_instance?: string
          event_type?: string
          expires_at?: string
          id?: string
          language?: string
          local_date?: string
          metadata?: Json
          priority?: number
          resolved_at?: string | null
          scheduled_for?: string
          source_refs?: Json
          source_status?: string
          status?: string
          timezone?: string
          title?: string
          tradition?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_deliveries: {
        Row: {
          channel: string
          created_at: string
          disabled: boolean
          dry_run: boolean
          error_code: string | null
          error_message: string | null
          id: string
          metadata: Json
          notification_id: string | null
          notification_key: string | null
          provider: string
          provider_message_id: string | null
          status: string
          type: string
          user_id: string | null
        }
        Insert: {
          channel?: string
          created_at?: string
          disabled?: boolean
          dry_run?: boolean
          error_code?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json
          notification_id?: string | null
          notification_key?: string | null
          provider?: string
          provider_message_id?: string | null
          status: string
          type: string
          user_id?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          disabled?: boolean
          dry_run?: boolean
          error_code?: string | null
          error_message?: string | null
          id?: string
          metadata?: Json
          notification_id?: string | null
          notification_key?: string | null
          provider?: string
          provider_message_id?: string | null
          status?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_dispatch_events: {
        Row: {
          created_at: string
          decision: string
          id: string
          notification_key: string | null
          notification_type: string | null
          provider: string
          reason: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          decision: string
          id?: string
          notification_key?: string | null
          notification_type?: string | null
          provider?: string
          reason?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          notification_key?: string | null
          notification_type?: string | null
          provider?: string
          reason?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      notification_resolver_events: {
        Row: {
          candidate_id: string
          created_at: string
          decision: string
          event_type: string
          id: string
          metadata: Json
          policy_version: string
          reason: string
          resolved_at: string
          user_id: string
          winning_candidate_id: string | null
        }
        Insert: {
          candidate_id: string
          created_at?: string
          decision: string
          event_type: string
          id?: string
          metadata?: Json
          policy_version?: string
          reason: string
          resolved_at?: string
          user_id: string
          winning_candidate_id?: string | null
        }
        Update: {
          candidate_id?: string
          created_at?: string
          decision?: string
          event_type?: string
          id?: string
          metadata?: Json
          policy_version?: string
          reason?: string
          resolved_at?: string
          user_id?: string
          winning_candidate_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_resolver_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "notification_candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_resolver_events_winning_candidate_id_fkey"
            columns: ["winning_candidate_id"]
            isOneToOne: false
            referencedRelation: "notification_candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_resolver_lock: {
        Row: {
          lease_expires_at: string | null
          owner_id: string | null
          singleton_id: number
          updated_at: string
        }
        Insert: {
          lease_expires_at?: string | null
          owner_id?: string | null
          singleton_id?: number
          updated_at?: string
        }
        Update: {
          lease_expires_at?: string | null
          owner_id?: string | null
          singleton_id?: number
          updated_at?: string
        }
        Relationships: []
      }
      notification_schedule: {
        Row: {
          body: string
          claimed_at: string | null
          created_at: string | null
          error: string | null
          id: string
          metadata: Json | null
          notification_key: string | null
          notification_type: string
          retry_count: number
          send_at: string
          sent_at: string | null
          status: string
          title: string
          user_id: string
        }
        Insert: {
          body: string
          claimed_at?: string | null
          created_at?: string | null
          error?: string | null
          id?: string
          metadata?: Json | null
          notification_key?: string | null
          notification_type?: string
          retry_count?: number
          send_at: string
          sent_at?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          body?: string
          claimed_at?: string | null
          created_at?: string | null
          error?: string | null
          id?: string
          metadata?: Json | null
          notification_key?: string | null
          notification_type?: string
          retry_count?: number
          send_at?: string
          sent_at?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_taps: {
        Row: {
          app_version: string | null
          client_event_id: string
          id: string
          launch_state: string
          notification_key: string
          notification_type: string
          platform: string | null
          recorded_at: string
          tapped_at: string
          user_id: string
        }
        Insert: {
          app_version?: string | null
          client_event_id: string
          id?: string
          launch_state: string
          notification_key: string
          notification_type: string
          platform?: string | null
          recorded_at?: string
          tapped_at: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          client_event_id?: string
          id?: string
          launch_state?: string
          notification_key?: string
          notification_type?: string
          platform?: string | null
          recorded_at?: string
          tapped_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notification_templates: {
        Row: {
          available_placeholders: Json
          body_template: string
          category: string
          id: string
          is_active: boolean
          routine: string
          title_template: string
          tradition: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          available_placeholders?: Json
          body_template: string
          category?: string
          id: string
          is_active?: boolean
          routine: string
          title_template: string
          tradition?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          available_placeholders?: Json
          body_template?: string
          category?: string
          id?: string
          is_active?: boolean
          routine?: string
          title_template?: string
          tradition?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_url: string | null
          body: string
          created_at: string
          emoji: string | null
          id: string
          local_date: string | null
          notification_key: string | null
          pushed_at: string | null
          read: boolean | null
          sent_timezone: string | null
          title: string
          type: string | null
          user_id: string
        }
        Insert: {
          action_url?: string | null
          body: string
          created_at?: string
          emoji?: string | null
          id?: string
          local_date?: string | null
          notification_key?: string | null
          pushed_at?: string | null
          read?: boolean | null
          sent_timezone?: string | null
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          action_url?: string | null
          body?: string
          created_at?: string
          emoji?: string | null
          id?: string
          local_date?: string | null
          notification_key?: string | null
          pushed_at?: string | null
          read?: boolean | null
          sent_timezone?: string | null
          title?: string
          type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      observance_artwork: {
        Row: {
          alt_text: Json
          created_at: string
          cultural_review_notes: string | null
          definition_id: string
          focal_x: number
          focal_y: number
          generation_provider: string | null
          height: number
          id: string
          kind: string
          prompt_version: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          story_version_id: string
          updated_at: string
          uri: string
          version: number
          width: number
        }
        Insert: {
          alt_text?: Json
          created_at?: string
          cultural_review_notes?: string | null
          definition_id: string
          focal_x?: number
          focal_y?: number
          generation_provider?: string | null
          height: number
          id?: string
          kind: string
          prompt_version?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          story_version_id: string
          updated_at?: string
          uri: string
          version: number
          width: number
        }
        Update: {
          alt_text?: Json
          created_at?: string
          cultural_review_notes?: string | null
          definition_id?: string
          focal_x?: number
          focal_y?: number
          generation_provider?: string | null
          height?: number
          id?: string
          kind?: string
          prompt_version?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          story_version_id?: string
          updated_at?: string
          uri?: string
          version?: number
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "observance_artwork_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observance_artwork_story_version_id_fkey"
            columns: ["story_version_id"]
            isOneToOne: false
            referencedRelation: "observance_story_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      observance_content_audit_log: {
        Row: {
          action: string
          actor: string
          created_at: string
          detail: Json
          entity_id: string | null
          entity_type: string
          id: number
        }
        Insert: {
          action: string
          actor?: string
          created_at?: string
          detail?: Json
          entity_id?: string | null
          entity_type: string
          id?: never
        }
        Update: {
          action?: string
          actor?: string
          created_at?: string
          detail?: Json
          entity_id?: string | null
          entity_type?: string
          id?: never
        }
        Relationships: []
      }
      observance_content_sources: {
        Row: {
          approved: boolean
          author: string | null
          citation: string
          created_at: string
          definition_id: string
          excerpt: string
          id: string
          language: string
          reviewed_at: string | null
          reviewed_by: string | null
          rights_status: string
          source_tier: number
          source_url: string
          title: string
          updated_at: string
        }
        Insert: {
          approved?: boolean
          author?: string | null
          citation: string
          created_at?: string
          definition_id: string
          excerpt: string
          id?: string
          language?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_status: string
          source_tier: number
          source_url: string
          title: string
          updated_at?: string
        }
        Update: {
          approved?: boolean
          author?: string | null
          citation?: string
          created_at?: string
          definition_id?: string
          excerpt?: string
          id?: string
          language?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rights_status?: string
          source_tier?: number
          source_url?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "observance_content_sources_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      observance_definitions: {
        Row: {
          active: boolean
          calendar_rule_type: string | null
          created_at: string
          description: string | null
          description_local: string | null
          description_pa: string | null
          display_name: string
          display_name_local: string | null
          display_name_pa: string | null
          emoji: string | null
          guarantee_level: string
          id: string
          is_shared: boolean
          kind: string | null
          region: string | null
          route_kind: string | null
          route_slug: string | null
          slug: string
          tradition: string | null
          updated_at: string
          verification_type: string | null
        }
        Insert: {
          active?: boolean
          calendar_rule_type?: string | null
          created_at?: string
          description?: string | null
          description_local?: string | null
          description_pa?: string | null
          display_name: string
          display_name_local?: string | null
          display_name_pa?: string | null
          emoji?: string | null
          guarantee_level?: string
          id?: string
          is_shared?: boolean
          kind?: string | null
          region?: string | null
          route_kind?: string | null
          route_slug?: string | null
          slug: string
          tradition?: string | null
          updated_at?: string
          verification_type?: string | null
        }
        Update: {
          active?: boolean
          calendar_rule_type?: string | null
          created_at?: string
          description?: string | null
          description_local?: string | null
          description_pa?: string | null
          display_name?: string
          display_name_local?: string | null
          display_name_pa?: string | null
          emoji?: string | null
          guarantee_level?: string
          id?: string
          is_shared?: boolean
          kind?: string | null
          region?: string | null
          route_kind?: string | null
          route_slug?: string | null
          slug?: string
          tradition?: string | null
          updated_at?: string
          verification_type?: string | null
        }
        Relationships: []
      }
      observance_materialisation_batches: {
        Row: {
          astronomy_version: string | null
          calendar_profile: string
          completed_at: string | null
          computed_latitude: number
          computed_longitude: number
          computed_timezone: string
          created_at: string
          day_boundary_version: string
          definition_id: string
          engine_version: string
          expected_row_count: number
          failure_reason: string | null
          id: string
          produced_row_count: number
          retired_at: string | null
          retirement_reason: string | null
          rule_version: string
          spiritual_tradition: string | null
          status: string
          updated_at: string
          variant_key: string | null
          year: number
        }
        Insert: {
          astronomy_version?: string | null
          calendar_profile: string
          completed_at?: string | null
          computed_latitude: number
          computed_longitude: number
          computed_timezone: string
          created_at?: string
          day_boundary_version: string
          definition_id: string
          engine_version: string
          expected_row_count: number
          failure_reason?: string | null
          id?: string
          produced_row_count?: number
          retired_at?: string | null
          retirement_reason?: string | null
          rule_version: string
          spiritual_tradition?: string | null
          status?: string
          updated_at?: string
          variant_key?: string | null
          year: number
        }
        Update: {
          astronomy_version?: string | null
          calendar_profile?: string
          completed_at?: string | null
          computed_latitude?: number
          computed_longitude?: number
          computed_timezone?: string
          created_at?: string
          day_boundary_version?: string
          definition_id?: string
          engine_version?: string
          expected_row_count?: number
          failure_reason?: string | null
          id?: string
          produced_row_count?: number
          retired_at?: string | null
          retirement_reason?: string | null
          rule_version?: string
          spiritual_tradition?: string | null
          status?: string
          updated_at?: string
          variant_key?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "observance_materialisation_batches_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      observance_materialisation_manifests: {
        Row: {
          astronomy_version: string
          calendar_profile: string
          computed_latitude: number
          computed_longitude: number
          computed_timezone: string
          created_at: string
          day_boundary_version: string
          engine_version: string
          expected_identity_count: number
          expected_identity_hash: string
          id: string
          rule_version: string
          status: string
          updated_at: string
          year: number
        }
        Insert: {
          astronomy_version: string
          calendar_profile: string
          computed_latitude: number
          computed_longitude: number
          computed_timezone: string
          created_at?: string
          day_boundary_version: string
          engine_version: string
          expected_identity_count: number
          expected_identity_hash: string
          id?: string
          rule_version: string
          status?: string
          updated_at?: string
          year: number
        }
        Update: {
          astronomy_version?: string
          calendar_profile?: string
          computed_latitude?: number
          computed_longitude?: number
          computed_timezone?: string
          created_at?: string
          day_boundary_version?: string
          engine_version?: string
          expected_identity_count?: number
          expected_identity_hash?: string
          id?: string
          rule_version?: string
          status?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      observance_occurrences: {
        Row: {
          astronomy_version: string | null
          audit_failure_reason: string | null
          audit_retry_count: number
          audit_status: string
          batch_id: string | null
          calculated_by: string
          calculation_version: string
          calendar_profile: string | null
          computed_latitude: number | null
          computed_longitude: number | null
          computed_timezone: string | null
          created_at: string
          date: string
          day_boundary_version: string | null
          definition_id: string
          diagnostics: Json | null
          final_date_source: string
          id: string
          is_primary_variant: boolean | null
          last_audited_at: string | null
          locked_for_regeneration: boolean
          manual_date_override: string | null
          manual_override_reason: string | null
          occurrence_date: string
          publication_status: string
          reasons: Json | null
          review_notes: string | null
          review_status: string | null
          reviewed_at: string | null
          rule_version: string | null
          series_instance_key: string | null
          source_provenance: Json
          source_refs: Json | null
          spiritual_tradition: string | null
          suggested_date: string | null
          updated_at: string
          variant_key: string | null
          verification_confidence: string | null
          verification_note: string | null
          verification_run_at: string | null
          verification_status: string | null
          year: number
        }
        Insert: {
          astronomy_version?: string | null
          audit_failure_reason?: string | null
          audit_retry_count?: number
          audit_status?: string
          batch_id?: string | null
          calculated_by?: string
          calculation_version?: string
          calendar_profile?: string | null
          computed_latitude?: number | null
          computed_longitude?: number | null
          computed_timezone?: string | null
          created_at?: string
          date: string
          day_boundary_version?: string | null
          definition_id: string
          diagnostics?: Json | null
          final_date_source?: string
          id?: string
          is_primary_variant?: boolean | null
          last_audited_at?: string | null
          locked_for_regeneration?: boolean
          manual_date_override?: string | null
          manual_override_reason?: string | null
          occurrence_date: string
          publication_status?: string
          reasons?: Json | null
          review_notes?: string | null
          review_status?: string | null
          reviewed_at?: string | null
          rule_version?: string | null
          series_instance_key?: string | null
          source_provenance?: Json
          source_refs?: Json | null
          spiritual_tradition?: string | null
          suggested_date?: string | null
          updated_at?: string
          variant_key?: string | null
          verification_confidence?: string | null
          verification_note?: string | null
          verification_run_at?: string | null
          verification_status?: string | null
          year: number
        }
        Update: {
          astronomy_version?: string | null
          audit_failure_reason?: string | null
          audit_retry_count?: number
          audit_status?: string
          batch_id?: string | null
          calculated_by?: string
          calculation_version?: string
          calendar_profile?: string | null
          computed_latitude?: number | null
          computed_longitude?: number | null
          computed_timezone?: string | null
          created_at?: string
          date?: string
          day_boundary_version?: string | null
          definition_id?: string
          diagnostics?: Json | null
          final_date_source?: string
          id?: string
          is_primary_variant?: boolean | null
          last_audited_at?: string | null
          locked_for_regeneration?: boolean
          manual_date_override?: string | null
          manual_override_reason?: string | null
          occurrence_date?: string
          publication_status?: string
          reasons?: Json | null
          review_notes?: string | null
          review_status?: string | null
          reviewed_at?: string | null
          rule_version?: string | null
          series_instance_key?: string | null
          source_provenance?: Json
          source_refs?: Json | null
          spiritual_tradition?: string | null
          suggested_date?: string | null
          updated_at?: string
          variant_key?: string | null
          verification_confidence?: string | null
          verification_note?: string | null
          verification_run_at?: string | null
          verification_status?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_observance_occurrences_calendar_profile"
            columns: ["calendar_profile"]
            isOneToOne: false
            referencedRelation: "calendar_profiles"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "fk_observance_occurrences_spiritual_tradition"
            columns: ["spiritual_tradition"]
            isOneToOne: false
            referencedRelation: "tradition_profiles"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "observance_occurrences_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "observance_materialisation_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observance_occurrences_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      observance_review_queue: {
        Row: {
          ambiguity_type: string
          calendar_profile: string
          candidate_dates: Json
          computed_latitude: number
          computed_longitude: number
          computed_timezone: string
          created_at: string
          definition_id: string
          evaluator_details: Json
          id: string
          location_label: string
          reasoning: string
          review_notes: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          source_refs: Json
          spiritual_tradition: string | null
          updated_at: string
          variant_key: string
          year: number
        }
        Insert: {
          ambiguity_type: string
          calendar_profile: string
          candidate_dates: Json
          computed_latitude: number
          computed_longitude: number
          computed_timezone: string
          created_at?: string
          definition_id: string
          evaluator_details: Json
          id?: string
          location_label: string
          reasoning: string
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_refs?: Json
          spiritual_tradition?: string | null
          updated_at?: string
          variant_key: string
          year: number
        }
        Update: {
          ambiguity_type?: string
          calendar_profile?: string
          candidate_dates?: Json
          computed_latitude?: number
          computed_longitude?: number
          computed_timezone?: string
          created_at?: string
          definition_id?: string
          evaluator_details?: Json
          id?: string
          location_label?: string
          reasoning?: string
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_refs?: Json
          spiritual_tradition?: string | null
          updated_at?: string
          variant_key?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_observance_review_queue_spiritual_tradition"
            columns: ["spiritual_tradition"]
            isOneToOne: false
            referencedRelation: "tradition_profiles"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "observance_review_queue_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observance_review_queue_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observance_review_queue_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      observance_share_templates: {
        Row: {
          audience: string
          created_at: string
          cta: string
          definition_id: string
          id: string
          language: string
          message: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          story_version_id: string
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          audience: string
          created_at?: string
          cta: string
          definition_id: string
          id?: string
          language: string
          message: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          story_version_id: string
          title: string
          updated_at?: string
          version: number
        }
        Update: {
          audience?: string
          created_at?: string
          cta?: string
          definition_id?: string
          id?: string
          language?: string
          message?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          story_version_id?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "observance_share_templates_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observance_share_templates_story_version_id_fkey"
            columns: ["story_version_id"]
            isOneToOne: false
            referencedRelation: "observance_story_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      observance_story_source_links: {
        Row: {
          created_at: string
          retrieved_chunk_id: string | null
          source_id: string
          story_version_id: string
          supported_sections: string[]
        }
        Insert: {
          created_at?: string
          retrieved_chunk_id?: string | null
          source_id: string
          story_version_id: string
          supported_sections?: string[]
        }
        Update: {
          created_at?: string
          retrieved_chunk_id?: string | null
          source_id?: string
          story_version_id?: string
          supported_sections?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "observance_story_source_links_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "observance_content_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "observance_story_source_links_story_version_id_fkey"
            columns: ["story_version_id"]
            isOneToOne: false
            referencedRelation: "observance_story_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      observance_story_translations: {
        Row: {
          created_at: string
          id: string
          language: string
          origin: string
          personal_practice: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          rituals: Json
          significance: string
          story_version_id: string
          teaser: string
          updated_at: string
          verse: Json | null
        }
        Insert: {
          created_at?: string
          id?: string
          language: string
          origin: string
          personal_practice: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rituals?: Json
          significance: string
          story_version_id: string
          teaser: string
          updated_at?: string
          verse?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          language?: string
          origin?: string
          personal_practice?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rituals?: Json
          significance?: string
          story_version_id?: string
          teaser?: string
          updated_at?: string
          verse?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "observance_story_translations_story_version_id_fkey"
            columns: ["story_version_id"]
            isOneToOne: false
            referencedRelation: "observance_story_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      observance_story_versions: {
        Row: {
          created_at: string
          definition_id: string
          generation_metadata: Json
          generation_model: string | null
          generation_provider: string | null
          id: string
          prompt_version: string | null
          published_at: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          definition_id: string
          generation_metadata?: Json
          generation_model?: string | null
          generation_provider?: string | null
          id?: string
          prompt_version?: string | null
          published_at?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          version: number
        }
        Update: {
          created_at?: string
          definition_id?: string
          generation_metadata?: Json
          generation_model?: string | null
          generation_provider?: string | null
          id?: string
          prompt_version?: string | null
          published_at?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "observance_story_versions_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_badges: {
        Row: {
          category: string
          criteria: Json
          description: string
          emoji: string
          id: string
          is_active: boolean
          slug: string
          title: string
        }
        Insert: {
          category?: string
          criteria?: Json
          description: string
          emoji?: string
          id?: string
          is_active?: boolean
          slug: string
          title: string
        }
        Update: {
          category?: string
          criteria?: Json
          description?: string
          emoji?: string
          id?: string
          is_active?: boolean
          slug?: string
          title?: string
        }
        Relationships: []
      }
      pathshala_circle_members: {
        Row: {
          circle_id: string
          current_position: number
          id: string
          joined_at: string
          last_activity_at: string | null
          user_id: string
        }
        Insert: {
          circle_id: string
          current_position?: number
          id?: string
          joined_at?: string
          last_activity_at?: string | null
          user_id: string
        }
        Update: {
          circle_id?: string
          current_position?: number
          id?: string
          joined_at?: string
          last_activity_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_circle_members_circle_id_fkey"
            columns: ["circle_id"]
            isOneToOne: false
            referencedRelation: "pathshala_study_circles"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_enrollments: {
        Row: {
          completed_at: string | null
          current_position: number
          daily_target_chunks: number
          enrolled_at: string
          id: string
          language_pref: string
          last_activity_at: string | null
          path_id: string
          paused: boolean
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          current_position?: number
          daily_target_chunks?: number
          enrolled_at?: string
          id?: string
          language_pref?: string
          last_activity_at?: string | null
          path_id: string
          paused?: boolean
          user_id: string
        }
        Update: {
          completed_at?: string | null
          current_position?: number
          daily_target_chunks?: number
          enrolled_at?: string
          id?: string
          language_pref?: string
          last_activity_at?: string | null
          path_id?: string
          paused?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_enrollments_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "pathshala_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_path_chunks: {
        Row: {
          chunk_id: string
          day_number: number
          id: string
          is_optional: boolean
          path_id: string
          position: number
          week_number: number
        }
        Insert: {
          chunk_id: string
          day_number?: number
          id?: string
          is_optional?: boolean
          path_id: string
          position: number
          week_number?: number
        }
        Update: {
          chunk_id?: string
          day_number?: number
          id?: string
          is_optional?: boolean
          path_id?: string
          position?: number
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_path_chunks_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: false
            referencedRelation: "scripture_chunks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_path_chunks_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "pathshala_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_paths: {
        Row: {
          cover_color: string | null
          cover_emoji: string | null
          created_at: string
          description: string | null
          difficulty: string
          estimated_weeks: number
          id: string
          is_active: boolean
          language: string
          slug: string
          subtitle: string | null
          text_category: string
          title: string
          total_chunks: number
          tradition: string | null
        }
        Insert: {
          cover_color?: string | null
          cover_emoji?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string
          estimated_weeks?: number
          id?: string
          is_active?: boolean
          language?: string
          slug: string
          subtitle?: string | null
          text_category?: string
          title: string
          total_chunks?: number
          tradition?: string | null
        }
        Update: {
          cover_color?: string | null
          cover_emoji?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string
          estimated_weeks?: number
          id?: string
          is_active?: boolean
          language?: string
          slug?: string
          subtitle?: string | null
          text_category?: string
          title?: string
          total_chunks?: number
          tradition?: string | null
        }
        Relationships: []
      }
      pathshala_progress: {
        Row: {
          chunk_id: string
          comprehension_score: number | null
          enrollment_id: string | null
          id: string
          memorization_level: number
          notes: string | null
          path_id: string | null
          read_at: string
          read_count: number
          recitation_score: number | null
          user_id: string
        }
        Insert: {
          chunk_id: string
          comprehension_score?: number | null
          enrollment_id?: string | null
          id?: string
          memorization_level?: number
          notes?: string | null
          path_id?: string | null
          read_at?: string
          read_count?: number
          recitation_score?: number | null
          user_id: string
        }
        Update: {
          chunk_id?: string
          comprehension_score?: number | null
          enrollment_id?: string | null
          id?: string
          memorization_level?: number
          notes?: string | null
          path_id?: string | null
          read_at?: string
          read_count?: number
          recitation_score?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_progress_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: false
            referencedRelation: "scripture_chunks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "pathshala_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "pathshala_today_lessons"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "pathshala_progress_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "pathshala_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_recitation_reviews: {
        Row: {
          corrections: Json | null
          feedback_text: string | null
          id: string
          is_certified: boolean
          overall_score: number
          recording_id: string
          reviewed_at: string
          reviewer_id: string | null
          reviewer_type: string
          score_fluency: number | null
          score_laya: number | null
          score_sandhi: number | null
          score_svara: number | null
          score_uccharan: number | null
          score_visarga: number | null
        }
        Insert: {
          corrections?: Json | null
          feedback_text?: string | null
          id?: string
          is_certified?: boolean
          overall_score: number
          recording_id: string
          reviewed_at?: string
          reviewer_id?: string | null
          reviewer_type?: string
          score_fluency?: number | null
          score_laya?: number | null
          score_sandhi?: number | null
          score_svara?: number | null
          score_uccharan?: number | null
          score_visarga?: number | null
        }
        Update: {
          corrections?: Json | null
          feedback_text?: string | null
          id?: string
          is_certified?: boolean
          overall_score?: number
          recording_id?: string
          reviewed_at?: string
          reviewer_id?: string | null
          reviewer_type?: string
          score_fluency?: number | null
          score_laya?: number | null
          score_sandhi?: number | null
          score_svara?: number | null
          score_uccharan?: number | null
          score_visarga?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_recitation_reviews_recording_id_fkey"
            columns: ["recording_id"]
            isOneToOne: false
            referencedRelation: "pathshala_recordings"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_recordings: {
        Row: {
          audio_bucket: string
          audio_url: string
          chunk_id: string
          duration_s: number | null
          enrollment_id: string | null
          error_message: string | null
          expected_text: string
          file_size_bytes: number | null
          id: string
          language: string
          reviewed_at: string | null
          scored_at: string | null
          script: string
          status: string
          submitted_at: string
          transcript: string | null
          user_id: string
        }
        Insert: {
          audio_bucket?: string
          audio_url: string
          chunk_id: string
          duration_s?: number | null
          enrollment_id?: string | null
          error_message?: string | null
          expected_text: string
          file_size_bytes?: number | null
          id?: string
          language?: string
          reviewed_at?: string | null
          scored_at?: string | null
          script?: string
          status?: string
          submitted_at?: string
          transcript?: string | null
          user_id: string
        }
        Update: {
          audio_bucket?: string
          audio_url?: string
          chunk_id?: string
          duration_s?: number | null
          enrollment_id?: string | null
          error_message?: string | null
          expected_text?: string
          file_size_bytes?: number | null
          id?: string
          language?: string
          reviewed_at?: string | null
          scored_at?: string | null
          script?: string
          status?: string
          submitted_at?: string
          transcript?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_recordings_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: false
            referencedRelation: "scripture_chunks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_recordings_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "pathshala_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_recordings_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "pathshala_today_lessons"
            referencedColumns: ["enrollment_id"]
          },
        ]
      }
      pathshala_study_circles: {
        Row: {
          chunks_per_week: number
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          kul_id: string
          path_id: string
          started_at: string
          target_completion_date: string | null
          title: string | null
        }
        Insert: {
          chunks_per_week?: number
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          kul_id: string
          path_id: string
          started_at?: string
          target_completion_date?: string | null
          title?: string | null
        }
        Update: {
          chunks_per_week?: number
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          kul_id?: string
          path_id?: string
          started_at?: string
          target_completion_date?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_study_circles_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "pathshala_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_translations: {
        Row: {
          chunk_id: string
          created_at: string
          id: string
          is_ai_generated: boolean
          language: string
          script: string
          translation: string
          translator: string | null
          transliteration: string | null
          verified: boolean
        }
        Insert: {
          chunk_id: string
          created_at?: string
          id?: string
          is_ai_generated?: boolean
          language: string
          script: string
          translation: string
          translator?: string | null
          transliteration?: string | null
          verified?: boolean
        }
        Update: {
          chunk_id?: string
          created_at?: string
          id?: string
          is_ai_generated?: boolean
          language?: string
          script?: string
          translation?: string
          translator?: string | null
          transliteration?: string | null
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_translations_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: false
            referencedRelation: "scripture_chunks"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_user_badges: {
        Row: {
          badge_id: string
          context: Json | null
          earned_at: string
          id: string
          user_id: string
        }
        Insert: {
          badge_id: string
          context?: Json | null
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          context?: Json | null
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "pathshala_badges"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_user_state: {
        Row: {
          bookmarked_at: string | null
          created_at: string
          entry_id: string
          id: string
          last_opened_at: string
          section_id: string
          tradition: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bookmarked_at?: string | null
          created_at?: string
          entry_id: string
          id?: string
          last_opened_at?: string
          section_id: string
          tradition: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bookmarked_at?: string | null
          created_at?: string
          entry_id?: string
          id?: string
          last_opened_at?: string
          section_id?: string
          tradition?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_user_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_user_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      pathshala_verse_mastery: {
        Row: {
          attempt_count: number
          best_ai_score: number | null
          best_guru_score: number | null
          certified: boolean
          certified_at: string | null
          certified_by: string | null
          chunk_id: string
          comprehension: number
          is_fully_mastered: boolean | null
          last_attempt_at: string | null
          memorization_sm2: number
          updated_at: string
          user_id: string
        }
        Insert: {
          attempt_count?: number
          best_ai_score?: number | null
          best_guru_score?: number | null
          certified?: boolean
          certified_at?: string | null
          certified_by?: string | null
          chunk_id: string
          comprehension?: number
          is_fully_mastered?: boolean | null
          last_attempt_at?: string | null
          memorization_sm2?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          attempt_count?: number
          best_ai_score?: number | null
          best_guru_score?: number | null
          certified?: boolean
          certified_at?: string | null
          certified_by?: string | null
          chunk_id?: string
          comprehension?: number
          is_fully_mastered?: boolean | null
          last_attempt_at?: string | null
          memorization_sm2?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_verse_mastery_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: false
            referencedRelation: "scripture_chunks"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_id: string
          body: string
          client_operation_id: string | null
          created_at: string
          deleted_at: string | null
          highlight_label: string | null
          highlighted_at: string | null
          highlighted_by: string | null
          id: string
          is_highlighted: boolean
          parent_id: string | null
          post_id: string
          updated_at: string | null
          upvotes: number
        }
        Insert: {
          author_id: string
          body: string
          client_operation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          highlight_label?: string | null
          highlighted_at?: string | null
          highlighted_by?: string | null
          id?: string
          is_highlighted?: boolean
          parent_id?: string | null
          post_id: string
          updated_at?: string | null
          upvotes?: number
        }
        Update: {
          author_id?: string
          body?: string
          client_operation_id?: string | null
          created_at?: string
          deleted_at?: string | null
          highlight_label?: string | null
          highlighted_at?: string | null
          highlighted_by?: string | null
          id?: string
          is_highlighted?: boolean
          parent_id?: string | null
          post_id?: string
          updated_at?: string | null
          upvotes?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_comments_highlighted_by_fkey"
            columns: ["highlighted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_highlighted_by_fkey"
            columns: ["highlighted_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_poll_options: {
        Row: {
          id: string
          order_index: number
          poll_id: string
          text_en: string
          text_hi: string | null
          text_pa: string | null
          vote_count: number
        }
        Insert: {
          id?: string
          order_index?: number
          poll_id: string
          text_en: string
          text_hi?: string | null
          text_pa?: string | null
          vote_count?: number
        }
        Update: {
          id?: string
          order_index?: number
          poll_id?: string
          text_en?: string
          text_hi?: string | null
          text_pa?: string | null
          vote_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "post_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      post_poll_votes: {
        Row: {
          created_at: string
          id: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          option_id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "post_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "post_polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      post_polls: {
        Row: {
          created_at: string
          id: string
          post_id: string
          question: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          question: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          question?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_polls_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_upvotes: {
        Row: {
          created_at: string
          post_id: string
          reaction_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          reaction_type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_upvotes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          client_operation_id: string | null
          comment_count: number | null
          content: string
          created_at: string
          event_date: string | null
          event_location: string | null
          id: string
          is_pinned: boolean | null
          mandali_id: string | null
          mandali_prompt_date: string | null
          mandali_prompt_id: string | null
          type: string | null
          updated_at: string
          upvotes: number | null
        }
        Insert: {
          author_id: string
          client_operation_id?: string | null
          comment_count?: number | null
          content: string
          created_at?: string
          event_date?: string | null
          event_location?: string | null
          id?: string
          is_pinned?: boolean | null
          mandali_id?: string | null
          mandali_prompt_date?: string | null
          mandali_prompt_id?: string | null
          type?: string | null
          updated_at?: string
          upvotes?: number | null
        }
        Update: {
          author_id?: string
          client_operation_id?: string | null
          comment_count?: number | null
          content?: string
          created_at?: string
          event_date?: string | null
          event_location?: string | null
          id?: string
          is_pinned?: boolean | null
          mandali_id?: string | null
          mandali_prompt_date?: string | null
          mandali_prompt_id?: string | null
          type?: string | null
          updated_at?: string
          upvotes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "posts_mandali_id_fkey"
            columns: ["mandali_id"]
            isOneToOne: false
            referencedRelation: "mandalis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_mandali_prompt_id_fkey"
            columns: ["mandali_prompt_id"]
            isOneToOne: false
            referencedRelation: "mandali_prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active_symbol_id: string | null
          app_language: string
          avatar_url: string | null
          ban_reason: string | null
          bio: string | null
          calendar_language: string | null
          calendar_profile: string | null
          calendar_scope: string | null
          city: string | null
          comm_prefs_set: boolean | null
          consent_activity_personalization: boolean
          consent_context_in: Json | null
          consent_notification_taps: boolean
          consent_product_analytics: boolean
          consent_religious_data: boolean
          consent_updated_at: string | null
          country: string | null
          country_code: string | null
          cover_url: string | null
          created_at: string
          custom_greeting: string | null
          date_of_birth: string | null
          deletion_requested_at: string | null
          dharm_veer_reminder_enabled: boolean | null
          email_festivals: boolean | null
          email_newsletter: boolean | null
          entitlement_source: string | null
          entitlement_updated_at: string | null
          evening_reminder_time: string | null
          family_occasion_opt_in_generation: number
          family_occasion_time: string
          family_remembrance_opt_in_generation: number
          family_remembrance_time: string
          founding_number: number | null
          full_name: string
          gender_context: string | null
          gotra: string | null
          home_city: string | null
          home_country: string | null
          home_latitude: number | null
          home_longitude: number | null
          home_timezone: string | null
          home_town: string | null
          id: string
          is_admin: boolean | null
          is_banned: boolean | null
          is_deleting: boolean
          is_founding_member: boolean
          is_pro: boolean
          ishta_devata: string | null
          japa_reminder_enabled: boolean | null
          japa_reminder_time: string | null
          karma_points: number
          kul_devata: string | null
          kul_id: string | null
          languages: string[] | null
          last_freeze_used: string | null
          last_shloka_date: string | null
          latitude: number | null
          legacy_family_name: string | null
          life_stage: string | null
          life_stage_locked: boolean
          location_visible: boolean
          longitude: number | null
          looking_for_satsang: boolean
          madhyahn_reminder_time: string | null
          mandali_id: string | null
          marketing_consent: boolean | null
          meaning_language: string
          monthly_seva: number | null
          nakshatra: string | null
          neighbourhood: string | null
          newsletter_frequency: string | null
          nitya_reminder_enabled: boolean | null
          nitya_reminder_time: string | null
          nitya_rhythm_mode: string | null
          nitya_sections_enabled: Json | null
          notification_quiet_hours_end: number | null
          notification_quiet_hours_start: number | null
          observance_location_source: string | null
          observance_reminder_lead_days: number[]
          observance_reminder_time: string
          onboarding_completed: boolean | null
          onboarding_goal: string | null
          pro_activated_at: string | null
          pro_note: string | null
          notification_discreet_mode: boolean
          quiz_reminder_enabled: boolean | null
          quiz_reminder_time: string | null
          rashi: string | null
          sampradaya: string | null
          sanskara_opt_in_generation: number
          scripture_script: string
          seeking: string[] | null
          seva_score: number | null
          shloka_streak: number | null
          show_sadhana_highlights: boolean
          show_transliteration: boolean
          spiritual_level: string | null
          streak_freeze_count: number | null
          subscription_expires_at: string | null
          subscription_status: string
          timezone: string | null
          tradition: string | null
          transliteration_language: string
          unsubscribe_token: string | null
          updated_at: string
          username: string
          wants_brahma_muhurta_reminders: boolean
          wants_community_notifications: boolean
          wants_evening_reminder: boolean | null
          wants_family_notifications: boolean
          wants_family_occasion_reminders: boolean
          wants_family_remembrance_reminders: boolean
          wants_festival_reminders: boolean
          wants_madhyahn_reminder: boolean | null
          wants_mood_reminders: boolean
          wants_nitya_reminders: boolean
          wants_sankalpa_midpoint_reminders: boolean
          wants_sanskara_reminders: boolean
          wants_sattvic_reminders: boolean
          wants_shloka_reminders: boolean
          wants_tithi_reminders: boolean
          wants_vrat_reminders: boolean
          weekly_seva: number | null
          whatsapp_number: string | null
          whatsapp_opt_in: boolean | null
          whatsapp_updates: boolean | null
        }
        Insert: {
          active_symbol_id?: string | null
          app_language?: string
          avatar_url?: string | null
          ban_reason?: string | null
          bio?: string | null
          calendar_language?: string | null
          calendar_profile?: string | null
          calendar_scope?: string | null
          city?: string | null
          comm_prefs_set?: boolean | null
          consent_activity_personalization?: boolean
          consent_context_in?: Json | null
          consent_notification_taps?: boolean
          consent_product_analytics?: boolean
          consent_religious_data?: boolean
          consent_updated_at?: string | null
          country?: string | null
          country_code?: string | null
          cover_url?: string | null
          created_at?: string
          custom_greeting?: string | null
          date_of_birth?: string | null
          deletion_requested_at?: string | null
          dharm_veer_reminder_enabled?: boolean | null
          email_festivals?: boolean | null
          email_newsletter?: boolean | null
          entitlement_source?: string | null
          entitlement_updated_at?: string | null
          evening_reminder_time?: string | null
          family_occasion_opt_in_generation?: number
          family_occasion_time?: string
          family_remembrance_opt_in_generation?: number
          family_remembrance_time?: string
          founding_number?: number | null
          full_name: string
          gender_context?: string | null
          gotra?: string | null
          home_city?: string | null
          home_country?: string | null
          home_latitude?: number | null
          home_longitude?: number | null
          home_timezone?: string | null
          home_town?: string | null
          id: string
          is_admin?: boolean | null
          is_banned?: boolean | null
          is_deleting?: boolean
          is_founding_member?: boolean
          is_pro?: boolean
          ishta_devata?: string | null
          japa_reminder_enabled?: boolean | null
          japa_reminder_time?: string | null
          karma_points?: number
          kul_devata?: string | null
          kul_id?: string | null
          languages?: string[] | null
          last_freeze_used?: string | null
          last_shloka_date?: string | null
          latitude?: number | null
          legacy_family_name?: string | null
          life_stage?: string | null
          life_stage_locked?: boolean
          location_visible?: boolean
          longitude?: number | null
          looking_for_satsang?: boolean
          madhyahn_reminder_time?: string | null
          mandali_id?: string | null
          marketing_consent?: boolean | null
          meaning_language?: string
          monthly_seva?: number | null
          nakshatra?: string | null
          neighbourhood?: string | null
          newsletter_frequency?: string | null
          nitya_reminder_enabled?: boolean | null
          nitya_reminder_time?: string | null
          nitya_rhythm_mode?: string | null
          nitya_sections_enabled?: Json | null
          notification_quiet_hours_end?: number | null
          notification_quiet_hours_start?: number | null
          observance_location_source?: string | null
          observance_reminder_lead_days?: number[]
          observance_reminder_time?: string
          onboarding_completed?: boolean | null
          onboarding_goal?: string | null
          pro_activated_at?: string | null
          pro_note?: string | null
          notification_discreet_mode?: boolean
          quiz_reminder_enabled?: boolean | null
          quiz_reminder_time?: string | null
          rashi?: string | null
          sampradaya?: string | null
          sanskara_opt_in_generation?: number
          scripture_script?: string
          seeking?: string[] | null
          seva_score?: number | null
          shloka_streak?: number | null
          show_sadhana_highlights?: boolean
          show_transliteration?: boolean
          spiritual_level?: string | null
          streak_freeze_count?: number | null
          subscription_expires_at?: string | null
          subscription_status?: string
          timezone?: string | null
          tradition?: string | null
          transliteration_language?: string
          unsubscribe_token?: string | null
          updated_at?: string
          username: string
          wants_brahma_muhurta_reminders?: boolean
          wants_community_notifications?: boolean
          wants_evening_reminder?: boolean | null
          wants_family_notifications?: boolean
          wants_family_occasion_reminders?: boolean
          wants_family_remembrance_reminders?: boolean
          wants_festival_reminders?: boolean
          wants_madhyahn_reminder?: boolean | null
          wants_mood_reminders?: boolean
          wants_nitya_reminders?: boolean
          wants_sankalpa_midpoint_reminders?: boolean
          wants_sanskara_reminders?: boolean
          wants_sattvic_reminders?: boolean
          wants_shloka_reminders?: boolean
          wants_tithi_reminders?: boolean
          wants_vrat_reminders?: boolean
          weekly_seva?: number | null
          whatsapp_number?: string | null
          whatsapp_opt_in?: boolean | null
          whatsapp_updates?: boolean | null
        }
        Update: {
          active_symbol_id?: string | null
          app_language?: string
          avatar_url?: string | null
          ban_reason?: string | null
          bio?: string | null
          calendar_language?: string | null
          calendar_profile?: string | null
          calendar_scope?: string | null
          city?: string | null
          comm_prefs_set?: boolean | null
          consent_activity_personalization?: boolean
          consent_context_in?: Json | null
          consent_notification_taps?: boolean
          consent_product_analytics?: boolean
          consent_religious_data?: boolean
          consent_updated_at?: string | null
          country?: string | null
          country_code?: string | null
          cover_url?: string | null
          created_at?: string
          custom_greeting?: string | null
          date_of_birth?: string | null
          deletion_requested_at?: string | null
          dharm_veer_reminder_enabled?: boolean | null
          email_festivals?: boolean | null
          email_newsletter?: boolean | null
          entitlement_source?: string | null
          entitlement_updated_at?: string | null
          evening_reminder_time?: string | null
          family_occasion_opt_in_generation?: number
          family_occasion_time?: string
          family_remembrance_opt_in_generation?: number
          family_remembrance_time?: string
          founding_number?: number | null
          full_name?: string
          gender_context?: string | null
          gotra?: string | null
          home_city?: string | null
          home_country?: string | null
          home_latitude?: number | null
          home_longitude?: number | null
          home_timezone?: string | null
          home_town?: string | null
          id?: string
          is_admin?: boolean | null
          is_banned?: boolean | null
          is_deleting?: boolean
          is_founding_member?: boolean
          is_pro?: boolean
          ishta_devata?: string | null
          japa_reminder_enabled?: boolean | null
          japa_reminder_time?: string | null
          karma_points?: number
          kul_devata?: string | null
          kul_id?: string | null
          languages?: string[] | null
          last_freeze_used?: string | null
          last_shloka_date?: string | null
          latitude?: number | null
          legacy_family_name?: string | null
          life_stage?: string | null
          life_stage_locked?: boolean
          location_visible?: boolean
          longitude?: number | null
          looking_for_satsang?: boolean
          madhyahn_reminder_time?: string | null
          mandali_id?: string | null
          marketing_consent?: boolean | null
          meaning_language?: string
          monthly_seva?: number | null
          nakshatra?: string | null
          neighbourhood?: string | null
          newsletter_frequency?: string | null
          nitya_reminder_enabled?: boolean | null
          nitya_reminder_time?: string | null
          nitya_rhythm_mode?: string | null
          nitya_sections_enabled?: Json | null
          notification_quiet_hours_end?: number | null
          notification_quiet_hours_start?: number | null
          observance_location_source?: string | null
          observance_reminder_lead_days?: number[]
          observance_reminder_time?: string
          onboarding_completed?: boolean | null
          onboarding_goal?: string | null
          pro_activated_at?: string | null
          pro_note?: string | null
          notification_discreet_mode?: boolean
          quiz_reminder_enabled?: boolean | null
          quiz_reminder_time?: string | null
          rashi?: string | null
          sampradaya?: string | null
          sanskara_opt_in_generation?: number
          scripture_script?: string
          seeking?: string[] | null
          seva_score?: number | null
          shloka_streak?: number | null
          show_sadhana_highlights?: boolean
          show_transliteration?: boolean
          spiritual_level?: string | null
          streak_freeze_count?: number | null
          subscription_expires_at?: string | null
          subscription_status?: string
          timezone?: string | null
          tradition?: string | null
          transliteration_language?: string
          unsubscribe_token?: string | null
          updated_at?: string
          username?: string
          wants_brahma_muhurta_reminders?: boolean
          wants_community_notifications?: boolean
          wants_evening_reminder?: boolean | null
          wants_family_notifications?: boolean
          wants_family_occasion_reminders?: boolean
          wants_family_remembrance_reminders?: boolean
          wants_festival_reminders?: boolean
          wants_madhyahn_reminder?: boolean | null
          wants_mood_reminders?: boolean
          wants_nitya_reminders?: boolean
          wants_sankalpa_midpoint_reminders?: boolean
          wants_sanskara_reminders?: boolean
          wants_sattvic_reminders?: boolean
          wants_shloka_reminders?: boolean
          wants_tithi_reminders?: boolean
          wants_vrat_reminders?: boolean
          weekly_seva?: number | null
          whatsapp_number?: string | null
          whatsapp_opt_in?: boolean | null
          whatsapp_updates?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_calendar_profile_fkey"
            columns: ["calendar_profile"]
            isOneToOne: false
            referencedRelation: "calendar_profiles"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "profiles_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_mandali_id_fkey"
            columns: ["mandali_id"]
            isOneToOne: false
            referencedRelation: "mandalis"
            referencedColumns: ["id"]
          },
        ]
      }
      public_profiles: {
        Row: {
          active_symbol_id: string | null
          avatar_url: string | null
          bio: string | null
          id: string
          monthly_seva: number
          seva_score: number
          updated_at: string
          username: string
          weekly_seva: number
        }
        Insert: {
          active_symbol_id?: string | null
          avatar_url?: string | null
          bio?: string | null
          id: string
          monthly_seva?: number
          seva_score?: number
          updated_at?: string
          username: string
          weekly_seva?: number
        }
        Update: {
          active_symbol_id?: string | null
          avatar_url?: string | null
          bio?: string | null
          id?: string
          monthly_seva?: number
          seva_score?: number
          updated_at?: string
          username?: string
          weekly_seva?: number
        }
        Relationships: [
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      push_receipts_pending: {
        Row: {
          binding_version: string | null
          checked_at: string | null
          created_at: string
          notification_id: string | null
          notification_key: string | null
          notification_type: string
          prune_status: string | null
          receipt_error: string | null
          receipt_status: string
          ticket_id: string
          token: string
          token_hash: string | null
          user_id: string | null
        }
        Insert: {
          binding_version?: string | null
          checked_at?: string | null
          created_at?: string
          notification_id?: string | null
          notification_key?: string | null
          notification_type?: string
          prune_status?: string | null
          receipt_error?: string | null
          receipt_status?: string
          ticket_id: string
          token: string
          token_hash?: string | null
          user_id?: string | null
        }
        Update: {
          binding_version?: string | null
          checked_at?: string | null
          created_at?: string
          notification_id?: string | null
          notification_key?: string | null
          notification_type?: string
          prune_status?: string | null
          receipt_error?: string | null
          receipt_status?: string
          ticket_id?: string
          token?: string
          token_hash?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      push_token_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          reason: string | null
          source: string
          token: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          reason?: string | null
          source: string
          token: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          reason?: string | null
          source?: string
          token?: string
          user_id?: string | null
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          binding_version: string
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        Insert: {
          binding_version?: string
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          binding_version?: string
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      quiz_generation_jobs: {
        Row: {
          attempt_count: number
          available_at: string
          completed_at: string | null
          created_at: string
          id: string
          language: string
          last_error: string | null
          lease_until: string | null
          max_attempts: number
          quiz_date: string
          status: string
          tradition: string
          updated_at: string
        }
        Insert: {
          attempt_count?: number
          available_at?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          language: string
          last_error?: string | null
          lease_until?: string | null
          max_attempts?: number
          quiz_date: string
          status?: string
          tradition: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          available_at?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          language?: string
          last_error?: string | null
          lease_until?: string | null
          max_attempts?: number
          quiz_date?: string
          status?: string
          tradition?: string
          updated_at?: string
        }
        Relationships: []
      }
      quiz_responses: {
        Row: {
          chosen_index: number
          correct_index: number
          created_at: string
          daily_quiz_id: string | null
          date: string
          explanation: string | null
          id: string
          is_correct: boolean
          question: string
          streak_at_answer: number | null
          tradition: string
          user_id: string
        }
        Insert: {
          chosen_index: number
          correct_index: number
          created_at?: string
          daily_quiz_id?: string | null
          date?: string
          explanation?: string | null
          id?: string
          is_correct: boolean
          question: string
          streak_at_answer?: number | null
          tradition: string
          user_id: string
        }
        Update: {
          chosen_index?: number
          correct_index?: number
          created_at?: string
          daily_quiz_id?: string | null
          date?: string
          explanation?: string | null
          id?: string
          is_correct?: boolean
          question?: string
          streak_at_answer?: number | null
          tradition?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_responses_daily_quiz_id_fkey"
            columns: ["daily_quiz_id"]
            isOneToOne: false
            referencedRelation: "daily_quiz"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      quiz_sessions: {
        Row: {
          completed_at: string
          difficulty: string
          id: string
          karma_earned: number
          questions_correct: number
          questions_total: number
          topic: string
          tradition: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          difficulty: string
          id?: string
          karma_earned?: number
          questions_correct?: number
          questions_total?: number
          topic: string
          tradition: string
          user_id: string
        }
        Update: {
          completed_at?: string
          difficulty?: string
          id?: string
          karma_earned?: number
          questions_correct?: number
          questions_total?: number
          topic?: string
          tradition?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      reading_progress: {
        Row: {
          bookmarked: boolean | null
          chapter: number
          completed: boolean | null
          id: string
          read_at: string | null
          text_id: string
          time_spent_s: number | null
          user_id: string
          verse: number
        }
        Insert: {
          bookmarked?: boolean | null
          chapter: number
          completed?: boolean | null
          id?: string
          read_at?: string | null
          text_id: string
          time_spent_s?: number | null
          user_id: string
          verse: number
        }
        Update: {
          bookmarked?: boolean | null
          chapter?: number
          completed?: boolean | null
          id?: string
          read_at?: string | null
          text_id?: string
          time_spent_s?: number | null
          user_id?: string
          verse?: number
        }
        Relationships: []
      }
      recommendations: {
        Row: {
          content: Json
          date: string
          generated_at: string | null
          id: string
          type: string
          user_id: string
        }
        Insert: {
          content: Json
          date: string
          generated_at?: string | null
          id?: string
          type: string
          user_id: string
        }
        Update: {
          content?: Json
          date?: string
          generated_at?: string | null
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_attributions: {
        Row: {
          created_at: string
          id: string
          referee_user_id: string
          referrer_sthapaka_number: number
          source: string
        }
        Insert: {
          created_at?: string
          id?: string
          referee_user_id: string
          referrer_sthapaka_number: number
          source: string
        }
        Update: {
          created_at?: string
          id?: string
          referee_user_id?: string
          referrer_sthapaka_number?: number
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_attributions_referee_user_id_fkey"
            columns: ["referee_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_attributions_referee_user_id_fkey"
            columns: ["referee_user_id"]
            isOneToOne: true
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      sadhana_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_type: string
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_type: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      sankalpa: {
        Row: {
          completed_at: string | null
          created_at: string | null
          current_streak: number | null
          description: string
          id: string
          longest_streak: number | null
          mantra_id: string | null
          started_at: string | null
          status: string | null
          target_count: number | null
          target_days: number
          text_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          current_streak?: number | null
          description: string
          id?: string
          longest_streak?: number | null
          mantra_id?: string | null
          started_at?: string | null
          status?: string | null
          target_count?: number | null
          target_days: number
          text_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          current_streak?: number | null
          description?: string
          id?: string
          longest_streak?: number | null
          mantra_id?: string | null
          started_at?: string | null
          status?: string | null
          target_count?: number | null
          target_days?: number
          text_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      sankalpa_checkins: {
        Row: {
          checked_date: string
          created_at: string | null
          id: string
          sankalpa_id: string
          user_id: string
        }
        Insert: {
          checked_date: string
          created_at?: string | null
          id?: string
          sankalpa_id: string
          user_id: string
        }
        Update: {
          checked_date?: string
          created_at?: string | null
          id?: string
          sankalpa_id?: string
          user_id?: string
        }
        Relationships: []
      }
      sankalpa_reflections: {
        Row: {
          created_at: string | null
          id: string
          mood: string
          reflection_type: string
          sankalpa_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          mood: string
          reflection_type?: string
          sankalpa_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          mood?: string
          reflection_type?: string
          sankalpa_id?: string
          user_id?: string
        }
        Relationships: []
      }
      sankalpas: {
        Row: {
          completed_at: string | null
          created_at: string | null
          end_date: string
          id: string
          related_practice: string | null
          start_date: string
          status: string
          target_days: number
          text: string
          tradition: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          end_date: string
          id?: string
          related_practice?: string | null
          start_date: string
          status?: string
          target_days?: number
          text: string
          tradition?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          end_date?: string
          id?: string
          related_practice?: string | null
          start_date?: string
          status?: string
          target_days?: number
          text?: string
          tradition?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sankalpas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sankalpas_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      sanskara_audit: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          detail: Json
          id: number
          subject_id: string | null
          target_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          detail?: Json
          id?: never
          subject_id?: string | null
          target_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          detail?: Json
          id?: never
          subject_id?: string | null
          target_id?: string | null
        }
        Relationships: []
      }
      sanskara_claims: {
        Row: {
          claimed_by: string | null
          created_at: string
          created_by: string
          expires_at: string
          id: string
          responded_at: string | null
          status: string
          subject_id: string
          token_hash: string
        }
        Insert: {
          claimed_by?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          responded_at?: string | null
          status?: string
          subject_id: string
          token_hash: string
        }
        Update: {
          claimed_by?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          responded_at?: string | null
          status?: string
          subject_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_claims_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "sanskara_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_early_approvals: {
        Row: {
          approved_at: string
          handover_id: string
          manager_id: string
        }
        Insert: {
          approved_at?: string
          handover_id: string
          manager_id: string
        }
        Update: {
          approved_at?: string
          handover_id?: string
          manager_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_early_approvals_handover_id_fkey"
            columns: ["handover_id"]
            isOneToOne: false
            referencedRelation: "sanskara_early_handovers"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_early_handovers: {
        Row: {
          claimant_id: string | null
          created_at: string
          expires_at: string
          id: string
          initiated_by: string
          responded_at: string | null
          status: string
          subject_id: string
          token_hash: string
        }
        Insert: {
          claimant_id?: string | null
          created_at?: string
          expires_at: string
          id?: string
          initiated_by: string
          responded_at?: string | null
          status?: string
          subject_id: string
          token_hash: string
        }
        Update: {
          claimant_id?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          initiated_by?: string
          responded_at?: string | null
          status?: string
          subject_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_early_handovers_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "sanskara_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_grants: {
        Row: {
          created_at: string
          granted_by: string
          grantee_id: string
          id: string
          kul_id: string
          level: string
          record_id: string | null
          revoked_at: string | null
          revoked_by: string | null
          scope: string
          subject_id: string
        }
        Insert: {
          created_at?: string
          granted_by: string
          grantee_id: string
          id?: string
          kul_id: string
          level?: string
          record_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scope: string
          subject_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string
          grantee_id?: string
          id?: string
          kul_id?: string
          level?: string
          record_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scope?: string
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_grants_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sanskara_grants_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "sanskara_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sanskara_grants_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "sanskara_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_record_private: {
        Row: {
          expected_due_date: string | null
          location: string | null
          notes: string | null
          performed_by: string | null
          record_id: string
          updated_at: string
          version: number
        }
        Insert: {
          expected_due_date?: string | null
          location?: string | null
          notes?: string | null
          performed_by?: string | null
          record_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          expected_due_date?: string | null
          location?: string | null
          notes?: string | null
          performed_by?: string | null
          record_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_record_private_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: true
            referencedRelation: "sanskara_records"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_records: {
        Row: {
          completed_date: string | null
          created_at: string
          created_by: string | null
          custom_title: string | null
          id: string
          planned_date: string | null
          rite_key: string
          subject_id: string
          updated_at: string
          version: number
        }
        Insert: {
          completed_date?: string | null
          created_at?: string
          created_by?: string | null
          custom_title?: string | null
          id?: string
          planned_date?: string | null
          rite_key: string
          subject_id: string
          updated_at?: string
          version?: number
        }
        Update: {
          completed_date?: string | null
          created_at?: string
          created_by?: string | null
          custom_title?: string | null
          id?: string
          planned_date?: string | null
          rite_key?: string
          subject_id?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_records_rite_key_fkey"
            columns: ["rite_key"]
            isOneToOne: false
            referencedRelation: "sanskara_rites"
            referencedColumns: ["rite_key"]
          },
          {
            foreignKeyName: "sanskara_records_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "sanskara_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_request_log: {
        Row: {
          account_id: string
          created_at: string
          operation: string
          request_id: string
          result: Json | null
        }
        Insert: {
          account_id: string
          created_at?: string
          operation: string
          request_id: string
          result?: Json | null
        }
        Update: {
          account_id?: string
          created_at?: string
          operation?: string
          request_id?: string
          result?: Json | null
        }
        Relationships: []
      }
      sanskara_rites: {
        Row: {
          created_at: string
          prenatal: boolean
          rite_key: string
          sensitivity: string
        }
        Insert: {
          created_at?: string
          prenatal?: boolean
          rite_key: string
          sensitivity: string
        }
        Update: {
          created_at?: string
          prenatal?: boolean
          rite_key?: string
          sensitivity?: string
        }
        Relationships: []
      }
      sanskara_settings: {
        Row: {
          int_value: number
          key: string
          updated_at: string
        }
        Insert: {
          int_value: number
          key: string
          updated_at?: string
        }
        Update: {
          int_value?: number
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      sanskara_subject_managers: {
        Row: {
          account_id: string
          added_at: string
          added_by: string | null
          subject_id: string
        }
        Insert: {
          account_id: string
          added_at?: string
          added_by?: string | null
          subject_id: string
        }
        Update: {
          account_id?: string
          added_at?: string
          added_by?: string | null
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_subject_managers_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "sanskara_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_subjects: {
        Row: {
          account_id: string | null
          birth_date: string | null
          created_at: string
          display_name: string | null
          frozen_at: string | null
          id: string
          kind: string
          kul_family_member_id: string | null
          state: string
          suspended_at: string | null
          updated_at: string
        }
        Insert: {
          account_id?: string | null
          birth_date?: string | null
          created_at?: string
          display_name?: string | null
          frozen_at?: string | null
          id?: string
          kind: string
          kul_family_member_id?: string | null
          state?: string
          suspended_at?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          birth_date?: string | null
          created_at?: string
          display_name?: string | null
          frozen_at?: string | null
          id?: string
          kind?: string
          kul_family_member_id?: string | null
          state?: string
          suspended_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_subjects_kul_family_member_id_fkey"
            columns: ["kul_family_member_id"]
            isOneToOne: false
            referencedRelation: "kul_family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskara_subscriptions: {
        Row: {
          account_id: string
          created_at: string
          enabled: boolean
          generation: number
          id: string
          lead_days: number
          record_id: string
          updated_at: string
        }
        Insert: {
          account_id: string
          created_at?: string
          enabled?: boolean
          generation?: number
          id?: string
          lead_days: number
          record_id: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          enabled?: boolean
          generation?: number
          id?: string
          lead_days?: number
          record_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanskara_subscriptions_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "sanskara_records"
            referencedColumns: ["id"]
          },
        ]
      }
      sanskars_catalogue_archive_20261105: {
        Row: {
          can_self_perform: boolean | null
          duration_hours: number | null
          id: string | null
          key_mantras: string[] | null
          life_stage: string | null
          name: string | null
          name_meaning: string | null
          name_sanskrit: string | null
          notes: string | null
          presiding_deity: string | null
          priest_required: boolean | null
          samagri: string[] | null
          sequence_number: number | null
          significance: string | null
          slug: string | null
          typical_age: string | null
          vidhi_steps: Json | null
        }
        Insert: {
          can_self_perform?: boolean | null
          duration_hours?: number | null
          id?: string | null
          key_mantras?: string[] | null
          life_stage?: string | null
          name?: string | null
          name_meaning?: string | null
          name_sanskrit?: string | null
          notes?: string | null
          presiding_deity?: string | null
          priest_required?: boolean | null
          samagri?: string[] | null
          sequence_number?: number | null
          significance?: string | null
          slug?: string | null
          typical_age?: string | null
          vidhi_steps?: Json | null
        }
        Update: {
          can_self_perform?: boolean | null
          duration_hours?: number | null
          id?: string | null
          key_mantras?: string[] | null
          life_stage?: string | null
          name?: string | null
          name_meaning?: string | null
          name_sanskrit?: string | null
          notes?: string | null
          presiding_deity?: string | null
          priest_required?: boolean | null
          samagri?: string[] | null
          sequence_number?: number | null
          significance?: string | null
          slug?: string | null
          typical_age?: string | null
          vidhi_steps?: Json | null
        }
        Relationships: []
      }
      sattvic_sessions: {
        Row: {
          completed_at: string
          created_at: string
          duration_secs: number
          environment: string
          id: string
          mantra: string | null
          mode: string
          user_id: string
        }
        Insert: {
          completed_at?: string
          created_at?: string
          duration_secs: number
          environment: string
          id?: string
          mantra?: string | null
          mode: string
          user_id: string
        }
        Update: {
          completed_at?: string
          created_at?: string
          duration_secs?: number
          environment?: string
          id?: string
          mantra?: string | null
          mode?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sattvic_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sattvic_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      scripture_chunks: {
        Row: {
          chapter: number
          commentary: string | null
          created_at: string | null
          embedding: string | null
          id: string
          language: string | null
          sanskrit: string
          script: string | null
          search_vector: unknown
          tags: string[] | null
          text_category: string | null
          text_id: string
          tradition_region: string | null
          translation: string
          transliteration: string | null
          verse: number
          word_by_word: Json | null
        }
        Insert: {
          chapter: number
          commentary?: string | null
          created_at?: string | null
          embedding?: string | null
          id?: string
          language?: string | null
          sanskrit: string
          script?: string | null
          search_vector?: unknown
          tags?: string[] | null
          text_category?: string | null
          text_id: string
          tradition_region?: string | null
          translation: string
          transliteration?: string | null
          verse: number
          word_by_word?: Json | null
        }
        Update: {
          chapter?: number
          commentary?: string | null
          created_at?: string | null
          embedding?: string | null
          id?: string
          language?: string | null
          sanskrit?: string
          script?: string | null
          search_vector?: unknown
          tags?: string[] | null
          text_category?: string | null
          text_id?: string
          tradition_region?: string | null
          translation?: string
          transliteration?: string | null
          verse?: number
          word_by_word?: Json | null
        }
        Relationships: []
      }
      scripture_corrections: {
        Row: {
          created_at: string
          id: string
          reason_details: string | null
          scripture_source: string
          status: string
          suggested_correction: string
          user_id: string
          verse_text_original: string
        }
        Insert: {
          created_at?: string
          id?: string
          reason_details?: string | null
          scripture_source: string
          status?: string
          suggested_correction: string
          user_id: string
          verse_text_original: string
        }
        Update: {
          created_at?: string
          id?: string
          reason_details?: string | null
          scripture_source?: string
          status?: string
          suggested_correction?: string
          user_id?: string
          verse_text_original?: string
        }
        Relationships: [
          {
            foreignKeyName: "scripture_corrections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scripture_corrections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      seva_log: {
        Row: {
          created_at: string
          id: string
          logged_at: string
          note: string | null
          seva_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          logged_at?: string
          note?: string | null
          seva_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          logged_at?: string
          note?: string | null
          seva_type?: string
          user_id?: string
        }
        Relationships: []
      }
      seva_task_completions: {
        Row: {
          created_at: string
          id: string
          points: number
          task_key: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          points?: number
          task_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          points?: number
          task_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seva_task_completions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seva_task_completions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      shlokas: {
        Row: {
          created_at: string | null
          devanagari: string
          id: string
          name: string
          sync_metadata: Json | null
          translation: string | null
        }
        Insert: {
          created_at?: string | null
          devanagari: string
          id?: string
          name: string
          sync_metadata?: Json | null
          translation?: string | null
        }
        Update: {
          created_at?: string | null
          devanagari?: string
          id?: string
          name?: string
          sync_metadata?: Json | null
          translation?: string | null
        }
        Relationships: []
      }
      social_general_themes: {
        Row: {
          created_at: string
          display_order: number
          grounding_material: string | null
          id: string
          is_active: boolean
          last_used_at: string | null
          prompt_seed: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          grounding_material?: string | null
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          prompt_seed: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          grounding_material?: string | null
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          prompt_seed?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_morning_cards: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          approved_image_content_hash: string | null
          caption: string
          card_date: string
          citation: string | null
          created_at: string
          generated_by: string
          hashtags: string[]
          id: string
          image_content_hash: string | null
          image_path: string | null
          rejected_at: string | null
          rejected_by: string | null
          source_ref: string | null
          source_snapshot: Json
          status: string
          tradition: string
          updated_at: string
          withheld_detail: string | null
          withheld_reason: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          approved_image_content_hash?: string | null
          caption?: string
          card_date: string
          citation?: string | null
          created_at?: string
          generated_by: string
          hashtags?: string[]
          id?: string
          image_content_hash?: string | null
          image_path?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          source_ref?: string | null
          source_snapshot?: Json
          status?: string
          tradition: string
          updated_at?: string
          withheld_detail?: string | null
          withheld_reason?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          approved_image_content_hash?: string | null
          caption?: string
          card_date?: string
          citation?: string | null
          created_at?: string
          generated_by?: string
          hashtags?: string[]
          id?: string
          image_content_hash?: string | null
          image_path?: string | null
          rejected_at?: string | null
          rejected_by?: string | null
          source_ref?: string | null
          source_snapshot?: Json
          status?: string
          tradition?: string
          updated_at?: string
          withheld_detail?: string | null
          withheld_reason?: string | null
        }
        Relationships: []
      }
      social_platform_accounts: {
        Row: {
          access_token_enc: string | null
          account_type: string
          connected_at: string
          connected_by: string
          created_at: string
          display_name: string | null
          external_account_id: string
          id: string
          key_version: number
          last_error: string | null
          last_refreshed_at: string | null
          last_verified_at: string | null
          provider: string
          refresh_token_enc: string | null
          scopes: string[]
          status: string
          token_expires_at: string | null
          updated_at: string
        }
        Insert: {
          access_token_enc?: string | null
          account_type: string
          connected_at?: string
          connected_by: string
          created_at?: string
          display_name?: string | null
          external_account_id: string
          id?: string
          key_version?: number
          last_error?: string | null
          last_refreshed_at?: string | null
          last_verified_at?: string | null
          provider: string
          refresh_token_enc?: string | null
          scopes?: string[]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          access_token_enc?: string | null
          account_type?: string
          connected_at?: string
          connected_by?: string
          created_at?: string
          display_name?: string | null
          external_account_id?: string
          id?: string
          key_version?: number
          last_error?: string | null
          last_refreshed_at?: string | null
          last_verified_at?: string | null
          provider?: string
          refresh_token_enc?: string | null
          scopes?: string[]
          status?: string
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      social_post_variants: {
        Row: {
          approved_content_version: number | null
          approved_image_content_hash: string | null
          approved_manifest_hash: string | null
          approved_platform_account_id: string | null
          approved_source_content_hash: string | null
          attempt_count: number
          caption: string | null
          content_hash: string | null
          content_version: number
          created_at: string
          cta_url: string | null
          external_post_id: string | null
          generation_attempt_count: number
          generation_metadata: Json | null
          generation_provenance: Json | null
          hashtags: string[]
          id: string
          last_error_code: string | null
          permalink_url: string | null
          platform: string
          platform_intermediate_ref: string | null
          post_id: string
          provider_request_id: string | null
          publish_status: string
          published_at: string | null
          source_citations: Json
          updated_at: string
        }
        Insert: {
          approved_content_version?: number | null
          approved_image_content_hash?: string | null
          approved_manifest_hash?: string | null
          approved_platform_account_id?: string | null
          approved_source_content_hash?: string | null
          attempt_count?: number
          caption?: string | null
          content_hash?: string | null
          content_version?: number
          created_at?: string
          cta_url?: string | null
          external_post_id?: string | null
          generation_attempt_count?: number
          generation_metadata?: Json | null
          generation_provenance?: Json | null
          hashtags?: string[]
          id?: string
          last_error_code?: string | null
          permalink_url?: string | null
          platform: string
          platform_intermediate_ref?: string | null
          post_id: string
          provider_request_id?: string | null
          publish_status?: string
          published_at?: string | null
          source_citations?: Json
          updated_at?: string
        }
        Update: {
          approved_content_version?: number | null
          approved_image_content_hash?: string | null
          approved_manifest_hash?: string | null
          approved_platform_account_id?: string | null
          approved_source_content_hash?: string | null
          attempt_count?: number
          caption?: string | null
          content_hash?: string | null
          content_version?: number
          created_at?: string
          cta_url?: string | null
          external_post_id?: string | null
          generation_attempt_count?: number
          generation_metadata?: Json | null
          generation_provenance?: Json | null
          hashtags?: string[]
          id?: string
          last_error_code?: string | null
          permalink_url?: string | null
          platform?: string
          platform_intermediate_ref?: string | null
          post_id?: string
          provider_request_id?: string | null
          publish_status?: string
          published_at?: string | null
          source_citations?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_variants_approved_platform_account_id_fkey"
            columns: ["approved_platform_account_id"]
            isOneToOne: false
            referencedRelation: "social_platform_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_variants_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          frozen_automation_mode: string
          frozen_destination_account_ids: string[]
          frozen_scheduled_publish_at: string | null
          id: string
          image_asset_url: string | null
          image_generation_provenance: Json | null
          internal_label: string
          lease_expires_at: string | null
          objective: string | null
          pipeline_stage: string
          policy_version: number | null
          post_key: string
          scheduled_generate_at: string | null
          source_general_theme_id: string | null
          source_occurrence_id: string | null
          source_snapshot: Json | null
          source_type: string
          source_verified_at: string | null
          target_region: string | null
          target_timezone: string | null
          target_tradition: string | null
          theme_type: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by: string
          frozen_automation_mode: string
          frozen_destination_account_ids?: string[]
          frozen_scheduled_publish_at?: string | null
          id?: string
          image_asset_url?: string | null
          image_generation_provenance?: Json | null
          internal_label: string
          lease_expires_at?: string | null
          objective?: string | null
          pipeline_stage?: string
          policy_version?: number | null
          post_key: string
          scheduled_generate_at?: string | null
          source_general_theme_id?: string | null
          source_occurrence_id?: string | null
          source_snapshot?: Json | null
          source_type: string
          source_verified_at?: string | null
          target_region?: string | null
          target_timezone?: string | null
          target_tradition?: string | null
          theme_type: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          claimed_by?: string | null
          created_at?: string
          created_by?: string
          frozen_automation_mode?: string
          frozen_destination_account_ids?: string[]
          frozen_scheduled_publish_at?: string | null
          id?: string
          image_asset_url?: string | null
          image_generation_provenance?: Json | null
          internal_label?: string
          lease_expires_at?: string | null
          objective?: string | null
          pipeline_stage?: string
          policy_version?: number | null
          post_key?: string
          scheduled_generate_at?: string | null
          source_general_theme_id?: string | null
          source_occurrence_id?: string | null
          source_snapshot?: Json | null
          source_type?: string
          source_verified_at?: string | null
          target_region?: string | null
          target_timezone?: string | null
          target_tradition?: string | null
          theme_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_source_general_theme_id_fkey"
            columns: ["source_general_theme_id"]
            isOneToOne: false
            referencedRelation: "social_general_themes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_source_occurrence_id_fkey"
            columns: ["source_occurrence_id"]
            isOneToOne: false
            referencedRelation: "observance_occurrences"
            referencedColumns: ["id"]
          },
        ]
      }
      social_publish_attempts: {
        Row: {
          attempt_id: string
          created_at: string
          created_by: string | null
          error_summary: string | null
          event_type: string
          external_post_id: string | null
          id: string
          permalink_url: string | null
          platform_intermediate_ref: string | null
          provider_request_id: string | null
          variant_id: string
        }
        Insert: {
          attempt_id: string
          created_at?: string
          created_by?: string | null
          error_summary?: string | null
          event_type: string
          external_post_id?: string | null
          id?: string
          permalink_url?: string | null
          platform_intermediate_ref?: string | null
          provider_request_id?: string | null
          variant_id: string
        }
        Update: {
          attempt_id?: string
          created_at?: string
          created_by?: string | null
          error_summary?: string | null
          event_type?: string
          external_post_id?: string | null
          id?: string
          permalink_url?: string | null
          platform_intermediate_ref?: string | null
          provider_request_id?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_publish_attempts_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "social_post_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      social_publishing_config: {
        Row: {
          automation_mode: string
          content_type: string
          destination_account_ids: string[]
          id: string
          publish_time_local: string | null
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          automation_mode?: string
          content_type: string
          destination_account_ids?: string[]
          id?: string
          publish_time_local?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          automation_mode?: string
          content_type?: string
          destination_account_ids?: string[]
          id?: string
          publish_time_local?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      social_publishing_global_pause: {
        Row: {
          generation_paused: boolean
          id: boolean
          publishing_paused: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          generation_paused?: boolean
          id?: boolean
          publishing_paused?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          generation_paused?: boolean
          id?: boolean
          publishing_paused?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      source_references: {
        Row: {
          copyright_status: string | null
          created_at: string
          created_by: string | null
          edition: string | null
          id: string
          page_or_section: string | null
          publisher: string | null
          region: string | null
          review_notes: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          scholar_notes: string | null
          source_name: string
          text_name: string | null
          tier: number
          tradition: string | null
          updated_at: string
          url: string | null
          usage_permitted: string | null
        }
        Insert: {
          copyright_status?: string | null
          created_at?: string
          created_by?: string | null
          edition?: string | null
          id?: string
          page_or_section?: string | null
          publisher?: string | null
          region?: string | null
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholar_notes?: string | null
          source_name: string
          text_name?: string | null
          tier: number
          tradition?: string | null
          updated_at?: string
          url?: string | null
          usage_permitted?: string | null
        }
        Update: {
          copyright_status?: string | null
          created_at?: string
          created_by?: string | null
          edition?: string | null
          id?: string
          page_or_section?: string | null
          publisher?: string | null
          region?: string | null
          review_notes?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholar_notes?: string | null
          source_name?: string
          text_name?: string | null
          tier?: number
          tradition?: string | null
          updated_at?: string
          url?: string | null
          usage_permitted?: string | null
        }
        Relationships: []
      }
      spatial_ref_sys: {
        Row: {
          auth_name: string | null
          auth_srid: number | null
          proj4text: string | null
          srid: number
          srtext: string | null
        }
        Insert: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid: number
          srtext?: string | null
        }
        Update: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid?: number
          srtext?: string | null
        }
        Relationships: []
      }
      support_ticket_messages: {
        Row: {
          created_at: string
          id: string
          is_internal_note: boolean
          message: string
          sender_id: string | null
          sender_name: string
          sender_type: string
          ticket_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_internal_note?: boolean
          message: string
          sender_id?: string | null
          sender_name: string
          sender_type: string
          ticket_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_internal_note?: boolean
          message?: string
          sender_id?: string | null
          sender_name?: string
          sender_type?: string
          ticket_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          access_token_hash: string
          assigned_admin: string | null
          category: string
          client_metadata: Json
          created_at: string
          description: string
          id: string
          priority: string
          rag_deflection_attempted: boolean
          rag_deflection_feedback: string | null
          rag_solution_offered: string | null
          resolved_at: string | null
          seeker_email: string
          seeker_name: string
          status: string
          subject: string
          ticket_number: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          access_token_hash: string
          assigned_admin?: string | null
          category: string
          client_metadata?: Json
          created_at?: string
          description: string
          id?: string
          priority?: string
          rag_deflection_attempted?: boolean
          rag_deflection_feedback?: string | null
          rag_solution_offered?: string | null
          resolved_at?: string | null
          seeker_email: string
          seeker_name: string
          status?: string
          subject: string
          ticket_number: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          access_token_hash?: string
          assigned_admin?: string | null
          category?: string
          client_metadata?: Json
          created_at?: string
          description?: string
          id?: string
          priority?: string
          rag_deflection_attempted?: boolean
          rag_deflection_feedback?: string | null
          rag_solution_offered?: string | null
          resolved_at?: string | null
          seeker_email?: string
          seeker_name?: string
          status?: string
          subject?: string
          ticket_number?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      thread_messages: {
        Row: {
          body: string
          created_at: string
          delivery_state: string
          id: string
          sender_id: string | null
          sender_name: string | null
          thread_id: string
        }
        Insert: {
          body: string
          created_at?: string
          delivery_state?: string
          id?: string
          sender_id?: string | null
          sender_name?: string | null
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          delivery_state?: string
          id?: string
          sender_id?: string | null
          sender_name?: string | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thread_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "thread_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      thread_participants: {
        Row: {
          joined_at: string
          thread_id: string
          unread_count: number
          user_id: string
        }
        Insert: {
          joined_at?: string
          thread_id: string
          unread_count?: number
          user_id: string
        }
        Update: {
          joined_at?: string
          thread_id?: string
          unread_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_participants_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "message_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thread_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thread_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      thread_reactions: {
        Row: {
          created_at: string | null
          id: string
          reaction_type: string
          thread_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          reaction_type: string
          thread_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          reaction_type?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: []
      }
      thread_upvotes: {
        Row: {
          created_at: string
          thread_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          thread_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_upvotes_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "forum_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thread_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thread_upvotes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      tirtha_checkins: {
        Row: {
          companions: string | null
          created_at: string
          darshan_mood: string | null
          family_member_ids: string[]
          id: string
          intention: string | null
          photo_url: string | null
          place_id: string
          pradakshina_count: number
          privacy: string
          reflection: string | null
          seva_note: string | null
          user_id: string
          visited_at: string
        }
        Insert: {
          companions?: string | null
          created_at?: string
          darshan_mood?: string | null
          family_member_ids?: string[]
          id?: string
          intention?: string | null
          photo_url?: string | null
          place_id: string
          pradakshina_count?: number
          privacy?: string
          reflection?: string | null
          seva_note?: string | null
          user_id: string
          visited_at?: string
        }
        Update: {
          companions?: string | null
          created_at?: string
          darshan_mood?: string | null
          family_member_ids?: string[]
          id?: string
          intention?: string | null
          photo_url?: string | null
          place_id?: string
          pradakshina_count?: number
          privacy?: string
          reflection?: string | null
          seva_note?: string | null
          user_id?: string
          visited_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tirtha_checkins_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
        ]
      }
      tirtha_collections: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          place_ids: string[]
          season_key: string | null
          slug: string
          title: string
          tradition: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          place_ids?: string[]
          season_key?: string | null
          slug: string
          title: string
          tradition?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          place_ids?: string[]
          season_key?: string | null
          slug?: string
          title?: string
          tradition?: string
        }
        Relationships: []
      }
      tirtha_place_media: {
        Row: {
          created_at: string
          id: string
          license: string | null
          media_type: string
          media_url: string
          place_id: string
          status: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          license?: string | null
          media_type?: string
          media_url: string
          place_id: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          license?: string | null
          media_type?: string
          media_url?: string
          place_id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tirtha_place_media_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
        ]
      }
      tirtha_place_notes: {
        Row: {
          body: string
          created_at: string
          id: string
          note_type: string
          place_id: string
          status: string
          user_id: string | null
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          note_type?: string
          place_id: string
          status?: string
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          note_type?: string
          place_id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tirtha_place_notes_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
        ]
      }
      tirtha_places: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          deity: string | null
          id: string
          lat: number
          lon: number
          name: string
          opening_hours: string | null
          phone: string | null
          sampradaya: string | null
          source: string
          source_confidence: string
          source_id: string | null
          tradition: string
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          deity?: string | null
          id: string
          lat: number
          lon: number
          name: string
          opening_hours?: string | null
          phone?: string | null
          sampradaya?: string | null
          source?: string
          source_confidence?: string
          source_id?: string | null
          tradition?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          deity?: string | null
          id?: string
          lat?: number
          lon?: number
          name?: string
          opening_hours?: string | null
          phone?: string | null
          sampradaya?: string | null
          source?: string
          source_confidence?: string
          source_id?: string | null
          tradition?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      tirtha_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          place_id: string | null
          reason: string
          status: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          place_id?: string | null
          reason: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          place_id?: string | null
          reason?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tirtha_reports_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
        ]
      }
      tirtha_reviews: {
        Row: {
          created_at: string
          id: string
          lat: number | null
          lon: number | null
          note: string | null
          place_id: string
          place_name: string
          rating: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lat?: number | null
          lon?: number | null
          note?: string | null
          place_id: string
          place_name: string
          rating: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lat?: number | null
          lon?: number | null
          note?: string | null
          place_id?: string
          place_name?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tirtha_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tirtha_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      tirtha_saves: {
        Row: {
          created_at: string
          id: string
          note: string | null
          place_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          place_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          place_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tirtha_saves_place_id_fkey"
            columns: ["place_id"]
            isOneToOne: false
            referencedRelation: "tirtha_places"
            referencedColumns: ["id"]
          },
        ]
      }
      tirtha_visits: {
        Row: {
          created_at: string | null
          id: string
          notes: string | null
          tirtha_id: string
          user_id: string
          visited_at: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          notes?: string | null
          tirtha_id: string
          user_id: string
          visited_at: string
        }
        Update: {
          created_at?: string | null
          id?: string
          notes?: string | null
          tirtha_id?: string
          user_id?: string
          visited_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tirtha_visits_tirtha_id_fkey"
            columns: ["tirtha_id"]
            isOneToOne: false
            referencedRelation: "tirthas"
            referencedColumns: ["id"]
          },
        ]
      }
      tirthas: {
        Row: {
          best_months: string[] | null
          country: string | null
          darshan_url: string | null
          deity: string | null
          elevation_m: number | null
          id: string
          lat: number | null
          lng: number | null
          name: string
          name_sanskrit: string | null
          series_name: string | null
          series_number: number | null
          significance: string | null
          slug: string
          state: string | null
          tags: string[] | null
          tirtha_type: string
          tradition: string | null
        }
        Insert: {
          best_months?: string[] | null
          country?: string | null
          darshan_url?: string | null
          deity?: string | null
          elevation_m?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          name: string
          name_sanskrit?: string | null
          series_name?: string | null
          series_number?: number | null
          significance?: string | null
          slug: string
          state?: string | null
          tags?: string[] | null
          tirtha_type: string
          tradition?: string | null
        }
        Update: {
          best_months?: string[] | null
          country?: string | null
          darshan_url?: string | null
          deity?: string | null
          elevation_m?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          name?: string
          name_sanskrit?: string | null
          series_name?: string | null
          series_number?: number | null
          significance?: string | null
          slug?: string
          state?: string | null
          tags?: string[] | null
          tirtha_type?: string
          tradition?: string | null
        }
        Relationships: []
      }
      tradition_profiles: {
        Row: {
          created_at: string
          display_name: string
          effective_from: string | null
          ekadashi_method: string
          janmashtami_method: string
          paran_rule: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scholarly_status: string
          shivaratri_method: string
          slug: string
          updated_at: string
          version: string
        }
        Insert: {
          created_at?: string
          display_name: string
          effective_from?: string | null
          ekadashi_method: string
          janmashtami_method: string
          paran_rule: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholarly_status?: string
          shivaratri_method: string
          slug: string
          updated_at?: string
          version?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          effective_from?: string | null
          ekadashi_method?: string
          janmashtami_method?: string
          paran_rule?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scholarly_status?: string
          shivaratri_method?: string
          slug?: string
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      tradition_subcategories: {
        Row: {
          created_at: string
          description_en: string | null
          description_hi: string | null
          display_order: number
          id: string
          is_active: boolean
          key: string
          label_en: string
          label_hi: string
          tradition_key: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description_en?: string | null
          description_hi?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          key: string
          label_en: string
          label_hi: string
          tradition_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description_en?: string | null
          description_hi?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          key?: string
          label_en?: string
          label_hi?: string
          tradition_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tradition_subcategories_tradition_key_fkey"
            columns: ["tradition_key"]
            isOneToOne: false
            referencedRelation: "traditions_catalog"
            referencedColumns: ["key"]
          },
        ]
      }
      traditions_catalog: {
        Row: {
          accent_color: string
          created_at: string
          display_order: number
          emoji: string
          is_active: boolean
          key: string
          label_en: string
          label_hi: string
          sub_label_en: string
          sub_label_hi: string
          subcategories_label_en: string
          subcategories_label_hi: string
          updated_at: string
        }
        Insert: {
          accent_color: string
          created_at?: string
          display_order?: number
          emoji: string
          is_active?: boolean
          key: string
          label_en: string
          label_hi: string
          sub_label_en: string
          sub_label_hi: string
          subcategories_label_en: string
          subcategories_label_hi: string
          updated_at?: string
        }
        Update: {
          accent_color?: string
          created_at?: string
          display_order?: number
          emoji?: string
          is_active?: boolean
          key?: string
          label_en?: string
          label_hi?: string
          sub_label_en?: string
          sub_label_hi?: string
          subcategories_label_en?: string
          subcategories_label_hi?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          metadata: Json
          target_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json
          target_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          metadata?: Json
          target_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_log_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_activity_log_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_blocked_profiles: {
        Row: {
          blocked_user_id: string
          blocker_id: string
          created_at: string
          id: string
        }
        Insert: {
          blocked_user_id: string
          blocker_id: string
          created_at?: string
          id?: string
        }
        Update: {
          blocked_user_id?: string
          blocker_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocked_profiles_blocked_user_id_fkey"
            columns: ["blocked_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocked_profiles_blocked_user_id_fkey"
            columns: ["blocked_user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_blocked_profiles_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocked_profiles_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_challenge_progress: {
        Row: {
          answers: Json
          completed: boolean
          created_at: string
          id: string
          pack_id: string
          score: number
          unlocked: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          answers?: Json
          completed?: boolean
          created_at?: string
          id?: string
          pack_id: string
          score?: number
          unlocked?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: Json
          completed?: boolean
          created_at?: string
          id?: string
          pack_id?: string
          score?: number
          unlocked?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_challenge_progress_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "challenge_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_challenge_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_challenge_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_festival_quiz_progress: {
        Row: {
          answered_at: string
          chosen_option_idx: number
          day_sequence: number
          definition_key: string
          id: string
          is_correct: boolean
          user_id: string
          year: number
        }
        Insert: {
          answered_at?: string
          chosen_option_idx: number
          day_sequence: number
          definition_key: string
          id?: string
          is_correct: boolean
          user_id: string
          year: number
        }
        Update: {
          answered_at?: string
          chosen_option_idx?: number
          day_sequence?: number
          definition_key?: string
          id?: string
          is_correct?: boolean
          user_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_festival_quiz_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_festival_quiz_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_hidden_content: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_hidden_content_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_hidden_content_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_mood_checkins: {
        Row: {
          after_mood: string | null
          before_mood: string | null
          clicked_action: string | null
          client_operation_id: string | null
          closed_at: string | null
          completed_action: string | null
          completed_at: string | null
          context_need: string | null
          context_time: string | null
          context_type: string | null
          created_at: string
          dismissed: boolean
          id: string
          recommendations_shown: Json | null
          recommended_action_target: string | null
          recommended_action_type: string | null
          reflection_note: string | null
          session_status: string | null
          skipped_actions: Json | null
          source_surface: string | null
          user_id: string
        }
        Insert: {
          after_mood?: string | null
          before_mood?: string | null
          clicked_action?: string | null
          client_operation_id?: string | null
          closed_at?: string | null
          completed_action?: string | null
          completed_at?: string | null
          context_need?: string | null
          context_time?: string | null
          context_type?: string | null
          created_at?: string
          dismissed?: boolean
          id?: string
          recommendations_shown?: Json | null
          recommended_action_target?: string | null
          recommended_action_type?: string | null
          reflection_note?: string | null
          session_status?: string | null
          skipped_actions?: Json | null
          source_surface?: string | null
          user_id: string
        }
        Update: {
          after_mood?: string | null
          before_mood?: string | null
          clicked_action?: string | null
          client_operation_id?: string | null
          closed_at?: string | null
          completed_action?: string | null
          completed_at?: string | null
          context_need?: string | null
          context_time?: string | null
          context_type?: string | null
          created_at?: string
          dismissed?: boolean
          id?: string
          recommendations_shown?: Json | null
          recommended_action_target?: string | null
          recommended_action_type?: string | null
          reflection_note?: string | null
          session_status?: string | null
          skipped_actions?: Json | null
          source_surface?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_mood_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_mood_checkins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_muted_profiles: {
        Row: {
          created_at: string
          id: string
          muted_user_id: string
          muter_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          muted_user_id: string
          muter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          muted_user_id?: string
          muter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_muted_profiles_muted_user_id_fkey"
            columns: ["muted_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_muted_profiles_muted_user_id_fkey"
            columns: ["muted_user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_muted_profiles_muter_id_fkey"
            columns: ["muter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_muted_profiles_muter_id_fkey"
            columns: ["muter_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_practice: {
        Row: {
          avg_session_duration_s: number | null
          consistency_score: number | null
          content_depth: string | null
          current_streak: number | null
          favorite_texts: string[] | null
          language_pref: string[] | null
          longest_streak: number | null
          most_active_day: string | null
          preferred_deity: string | null
          preferred_time: string | null
          primary_path: string | null
          re_engagement_style: string | null
          skip_pattern: Json | null
          tradition: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          avg_session_duration_s?: number | null
          consistency_score?: number | null
          content_depth?: string | null
          current_streak?: number | null
          favorite_texts?: string[] | null
          language_pref?: string[] | null
          longest_streak?: number | null
          most_active_day?: string | null
          preferred_deity?: string | null
          preferred_time?: string | null
          primary_path?: string | null
          re_engagement_style?: string | null
          skip_pattern?: Json | null
          tradition?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          avg_session_duration_s?: number | null
          consistency_score?: number | null
          content_depth?: string | null
          current_streak?: number | null
          favorite_texts?: string[] | null
          language_pref?: string[] | null
          longest_streak?: number | null
          most_active_day?: string | null
          preferred_deity?: string | null
          preferred_time?: string | null
          primary_path?: string | null
          re_engagement_style?: string | null
          skip_pattern?: Json | null
          tradition?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_warnings: {
        Row: {
          admin_name: string | null
          admin_note: string | null
          created_at: string | null
          id: string
          reason: string
          user_id: string | null
        }
        Insert: {
          admin_name?: string | null
          admin_note?: string | null
          created_at?: string | null
          id?: string
          reason: string
          user_id?: string | null
        }
        Update: {
          admin_name?: string | null
          admin_note?: string | null
          created_at?: string | null
          id?: string
          reason?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_warnings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_warnings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      vrat_observations: {
        Row: {
          calendar_profile: string | null
          created_at: string
          definition_id: string
          id: string
          karma_awarded: number
          observed_at: string
          occurrence_date: string
          occurrence_id: string
          sampradaya: string | null
          timezone: string
          tradition: string | null
          user_id: string
          variant_key: string | null
          vrat_id: string
          vrat_name: string | null
        }
        Insert: {
          calendar_profile?: string | null
          created_at?: string
          definition_id: string
          id?: string
          karma_awarded?: number
          observed_at?: string
          occurrence_date: string
          occurrence_id: string
          sampradaya?: string | null
          timezone?: string
          tradition?: string | null
          user_id: string
          variant_key?: string | null
          vrat_id: string
          vrat_name?: string | null
        }
        Update: {
          calendar_profile?: string | null
          created_at?: string
          definition_id?: string
          id?: string
          karma_awarded?: number
          observed_at?: string
          occurrence_date?: string
          occurrence_id?: string
          sampradaya?: string | null
          timezone?: string
          tradition?: string | null
          user_id?: string
          variant_key?: string | null
          vrat_id?: string
          vrat_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vrat_observations_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "observance_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vrat_observations_occurrence_id_fkey"
            columns: ["occurrence_id"]
            isOneToOne: false
            referencedRelation: "observance_occurrences"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist: {
        Row: {
          country_hint: string | null
          created_at: string | null
          email: string
          email_sent: boolean
          founding_number: number | null
          id: string
          name: string | null
          referral_source: string | null
          referred_by_number: number | null
          source: string | null
          timezone: string | null
          tradition: string | null
        }
        Insert: {
          country_hint?: string | null
          created_at?: string | null
          email: string
          email_sent?: boolean
          founding_number?: number | null
          id?: string
          name?: string | null
          referral_source?: string | null
          referred_by_number?: number | null
          source?: string | null
          timezone?: string | null
          tradition?: string | null
        }
        Update: {
          country_hint?: string | null
          created_at?: string | null
          email?: string
          email_sent?: boolean
          founding_number?: number | null
          id?: string
          name?: string | null
          referral_source?: string | null
          referred_by_number?: number | null
          source?: string | null
          timezone?: string | null
          tradition?: string | null
        }
        Relationships: []
      }
      yatra_plans: {
        Row: {
          completed_at: string | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          started_at: string | null
          status: string | null
          target_date: string | null
          tirtha_ids: string[]
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          started_at?: string | null
          status?: string | null
          target_date?: string | null
          tirtha_ids: string[]
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          started_at?: string | null
          status?: string | null
          target_date?: string | null
          tirtha_ids?: string[]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      geography_columns: {
        Row: {
          coord_dimension: number | null
          f_geography_column: unknown
          f_table_catalog: unknown
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Relationships: []
      }
      geometry_columns: {
        Row: {
          coord_dimension: number | null
          f_geometry_column: unknown
          f_table_catalog: string | null
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Insert: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Update: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Relationships: []
      }
      kul_member_profiles: {
        Row: {
          avg_session_duration_s: number | null
          consistency_score: number | null
          content_depth: string | null
          current_streak: number | null
          favorite_texts: string[] | null
          japa_last_7d: number | null
          joined_at: string | null
          kul_id: string | null
          last_mantra: string | null
          preferred_deity: string | null
          preferred_time: string | null
          primary_path: string | null
          re_engagement_style: string | null
          role: string | null
          sessions_last_7d: number | null
          tradition: string | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kul_members_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      kul_pending_tasks: {
        Row: {
          assigned_by: string | null
          assigned_to: string | null
          completed: boolean | null
          content_ref: string | null
          created_at: string | null
          due_date: string | null
          guardian_note: string | null
          id: string | null
          kul_id: string | null
          score: number | null
          task_type: string | null
          title: string | null
          urgency: string | null
        }
        Insert: {
          assigned_by?: string | null
          assigned_to?: string | null
          completed?: boolean | null
          content_ref?: string | null
          created_at?: string | null
          due_date?: string | null
          guardian_note?: string | null
          id?: string | null
          kul_id?: string | null
          score?: number | null
          task_type?: string | null
          title?: string | null
          urgency?: never
        }
        Update: {
          assigned_by?: string | null
          assigned_to?: string | null
          completed?: boolean | null
          content_ref?: string | null
          created_at?: string | null
          due_date?: string | null
          guardian_note?: string | null
          id?: string | null
          kul_id?: string | null
          score?: number | null
          task_type?: string | null
          title?: string | null
          urgency?: never
        }
        Relationships: [
          {
            foreignKeyName: "kul_tasks_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_tasks_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "kul_tasks_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
        ]
      }
      kul_practice_today: {
        Row: {
          japa_count_today: number | null
          kul_id: string | null
          practiced_today: boolean | null
          role: string | null
          sessions_today: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kul_members_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kul_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_tirtha_progress"
            referencedColumns: ["user_id"]
          },
        ]
      }
      kul_weekly_stats: {
        Row: {
          active_members_7d: number | null
          avatar_emoji: string | null
          avg_session_duration_s: number | null
          kul_id: string | null
          kul_name: string | null
          top_consistency: number | null
          top_streak: number | null
          total_japa_7d: number | null
          total_members: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kul_members_kul_id_fkey"
            columns: ["kul_id"]
            isOneToOne: false
            referencedRelation: "kuls"
            referencedColumns: ["id"]
          },
        ]
      }
      nudge_effectiveness: {
        Row: {
          dismissals: number | null
          recoveries: number | null
          recovery_rate_pct: number | null
          style: string | null
          user_id: string | null
        }
        Relationships: []
      }
      pathshala_circle_leaderboard: {
        Row: {
          circle_id: string | null
          current_position: number | null
          kul_id: string | null
          last_activity_at: string | null
          path_id: string | null
          path_title: string | null
          pct_complete: number | null
          rank: number | null
          total_chunks: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_circle_members_circle_id_fkey"
            columns: ["circle_id"]
            isOneToOne: false
            referencedRelation: "pathshala_study_circles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_study_circles_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "pathshala_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      pathshala_recitation_stats: {
        Row: {
          avg_fluency: number | null
          avg_overall_score: number | null
          avg_uccharan: number | null
          certified_count: number | null
          last_reviewed_at: string | null
          scored_count: number | null
          total_recordings: number | null
          unique_verses_attempted: number | null
          user_id: string | null
        }
        Relationships: []
      }
      pathshala_today_lessons: {
        Row: {
          best_recitation: number | null
          certified: boolean | null
          chapter: number | null
          chunk_id: string | null
          cover_emoji: string | null
          current_position: number | null
          day_number: number | null
          default_translation: string | null
          enrollment_id: string | null
          language: string | null
          original_text: string | null
          path_id: string | null
          path_title: string | null
          script: string | null
          text_id: string | null
          times_read: number | null
          transliteration: string | null
          user_id: string | null
          verse: number | null
          week_number: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pathshala_enrollments_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "pathshala_paths"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pathshala_path_chunks_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: false
            referencedRelation: "scripture_chunks"
            referencedColumns: ["id"]
          },
        ]
      }
      pg_all_foreign_keys: {
        Row: {
          fk_columns: unknown[] | null
          fk_constraint_name: unknown
          fk_schema_name: unknown
          fk_table_name: unknown
          fk_table_oid: unknown
          is_deferrable: boolean | null
          is_deferred: boolean | null
          match_type: string | null
          on_delete: string | null
          on_update: string | null
          pk_columns: unknown[] | null
          pk_constraint_name: unknown
          pk_index_name: unknown
          pk_schema_name: unknown
          pk_table_name: unknown
          pk_table_oid: unknown
        }
        Relationships: []
      }
      tap_funky: {
        Row: {
          args: string | null
          is_definer: boolean | null
          is_strict: boolean | null
          is_visible: boolean | null
          kind: unknown
          langoid: unknown
          name: unknown
          oid: unknown
          owner: unknown
          returns: string | null
          returns_set: boolean | null
          schema: unknown
          volatility: string | null
        }
        Relationships: []
      }
      thread_reaction_counts: {
        Row: {
          count: number | null
          reaction_type: string | null
          thread_id: string | null
        }
        Relationships: []
      }
      user_tirtha_progress: {
        Row: {
          pct_complete: number | null
          series_name: string | null
          tirtha_type: string | null
          total_in_series: number | null
          user_id: string | null
          visited: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      _cleanup: { Args: never; Returns: boolean }
      _contract_on: { Args: { "": string }; Returns: unknown }
      _currtest: { Args: never; Returns: number }
      _db_privs: { Args: never; Returns: unknown[] }
      _extensions: { Args: never; Returns: unknown[] }
      _get: { Args: { "": string }; Returns: number }
      _get_latest: { Args: { "": string }; Returns: number[] }
      _get_note: { Args: { "": string }; Returns: string }
      _is_verbose: { Args: never; Returns: boolean }
      _postgis_deprecate: {
        Args: { newname: string; oldname: string; version: string }
        Returns: undefined
      }
      _postgis_index_extent: {
        Args: { col: string; tbl: unknown }
        Returns: unknown
      }
      _postgis_pgsql_version: { Args: never; Returns: string }
      _postgis_scripts_pgsql_version: { Args: never; Returns: string }
      _postgis_selectivity: {
        Args: { att_name: string; geom: unknown; mode?: string; tbl: unknown }
        Returns: number
      }
      _postgis_stats: {
        Args: { ""?: string; att_name: string; tbl: unknown }
        Returns: string
      }
      _prokind: { Args: { p_oid: unknown }; Returns: unknown }
      _query: { Args: { "": string }; Returns: string }
      _refine_vol: { Args: { "": string }; Returns: string }
      _retval: { Args: { "": string }; Returns: string }
      _st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_crosses: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      _st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_intersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      _st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      _st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      _st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_sortablehash: { Args: { geom: unknown }; Returns: number }
      _st_touches: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_voronoi: {
        Args: {
          clip?: unknown
          g1: unknown
          return_polygons?: boolean
          tolerance?: number
        }
        Returns: unknown
      }
      _st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _table_privs: { Args: never; Returns: unknown[] }
      _temptypes: { Args: { "": string }; Returns: string }
      _todo: { Args: never; Returns: string }
      addauth: { Args: { "": string }; Returns: boolean }
      addgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              new_dim: number
              new_srid_in: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
      admin_get_mandali_review_data: {
        Args: never
        Returns: {
          canonical_city: string
          canonical_country: string
          city: string
          country: string
          created_at: string
          id: string
          is_drifted: boolean
          latitude: number
          longitude: number
          member_count: number
          name: string
          true_profile_count: number
        }[]
      }
      advance_enrollment: {
        Args: { p_path_id: string; p_user_id: string }
        Returns: Json
      }
      approve_marketing_campaign: {
        Args: {
          p_approved_by: string
          p_campaign_id: string
          p_source_verified_at: string
          p_variant_approvals: Json
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          campaign_key: string
          campaign_type: string
          cancelled_at: string | null
          created_at: string
          created_by: string
          id: string
          source_occurrence_id: string | null
          source_type: string
          source_verified_at: string | null
          status: string
          target_sampradaya: string | null
          target_tradition: string | null
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_campaigns"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      auth_kul_id: { Args: never; Returns: string }
      auth_kul_role: { Args: never; Returns: string }
      award_badge_if_earned: {
        Args: { p_badge_slug: string; p_context?: Json; p_user_id: string }
        Returns: boolean
      }
      award_karma: {
        Args: {
          p_amount: number
          p_daily_cap: number
          p_date: string
          p_metadata?: Json
          p_reason: string
          p_source_route?: string
          p_user_id: string
        }
        Returns: number
      }
      award_karma_safe: {
        Args: { p_amount: number; p_reason: string; p_user_id: string }
        Returns: undefined
      }
      cancel_family_link_invitation: {
        Args: { p_invitation_id: string }
        Returns: undefined
      }
      cancel_family_occasion: {
        Args: {
          p_event_id: string
          p_kul_id: string
          p_reason: string
          p_user_id: string
        }
        Returns: undefined
      }
      cancel_family_remembrance_for_event: {
        Args: { p_event_id: string }
        Returns: undefined
      }
      cancel_family_remembrance_for_kul: {
        Args: { p_kul_id: string }
        Returns: undefined
      }
      cancel_family_remembrance_for_user: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      canonical_notification_budget_type: {
        Args: { p_event_type: string; p_notification_key?: string }
        Returns: string
      }
      check_and_increment_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: Json
      }
      claim_dharm_veer_generation_jobs: {
        Args: { p_batch_limit?: number; p_lease_minutes?: number }
        Returns: {
          attempt_count: number
          available_at: string
          completed_at: string | null
          created_at: string
          id: string
          last_error: string | null
          lease_until: string | null
          max_attempts: number
          slug: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "dharm_veer_generation_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_due_scheduled_notifications: {
        Args: { p_batch_limit?: number; p_notification_type: string }
        Returns: {
          body: string
          claimed_at: string | null
          created_at: string | null
          error: string | null
          id: string
          metadata: Json | null
          notification_key: string | null
          notification_type: string
          retry_count: number
          send_at: string
          sent_at: string | null
          status: string
          title: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notification_schedule"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_email_outbox: {
        Args: {
          p_lease_seconds?: number
          p_limit?: number
          p_worker_id: string
        }
        Returns: {
          attempt_count: number
          available_at: string
          created_at: string
          email_class: string
          id: string
          idempotency_key: string
          last_error_code: string | null
          locked_by: string | null
          locked_until: string | null
          marketing_category: string | null
          max_attempts: number
          payload: Json
          priority: number
          provider_message_id: string | null
          recipient_email: string | null
          recipient_user_id: string | null
          sent_at: string | null
          status: string
          template_key: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "email_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_marketing_dispatches: {
        Args: {
          p_campaign_id: string
          p_channel: string
          p_lease_minutes?: number
          p_limit?: number
          p_variant_id: string
        }
        Returns: {
          attempt_count: number
          campaign_id: string
          channel: string
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          id: string
          last_error_code: string | null
          provider: string
          provider_idempotency_expires_at: string | null
          provider_message_id: string | null
          recipient_user_id: string
          sent_at: string | null
          status: string
          updated_at: string
          variant_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_dispatches"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_pending_notification_candidates: {
        Args: {
          p_batch_limit?: number
          p_event_type?: string
          p_lease_minutes?: number
        }
        Returns: {
          action_url: string
          audience_variant: string
          body: string
          calendar_profile: string | null
          claimed_at: string | null
          created_at: string
          decision_reason: string | null
          event_id: string
          event_instance: string
          event_type: string
          expires_at: string
          id: string
          language: string
          local_date: string
          metadata: Json
          priority: number
          resolved_at: string | null
          scheduled_for: string
          source_refs: Json
          source_status: string
          status: string
          timezone: string
          title: string
          tradition: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notification_candidates"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_perfect_day_bonus: {
        Args: { p_sadhana_id: string; p_user_id: string }
        Returns: boolean
      }
      claim_quiz_generation_jobs: {
        Args: {
          p_batch_limit?: number
          p_lease_minutes?: number
          p_quiz_date?: string
        }
        Returns: {
          attempt_count: number
          available_at: string
          completed_at: string | null
          created_at: string
          id: string
          language: string
          last_error: string | null
          lease_until: string | null
          max_attempts: number
          quiz_date: string
          status: string
          tradition: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "quiz_generation_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_social_post_stage: {
        Args: {
          p_expected_stage: string
          p_lease_seconds?: number
          p_post_id: string
          p_worker_token: string
        }
        Returns: {
          approved_at: string | null
          approved_by: string | null
          claimed_by: string | null
          created_at: string
          created_by: string
          frozen_automation_mode: string
          frozen_destination_account_ids: string[]
          frozen_scheduled_publish_at: string | null
          id: string
          image_asset_url: string | null
          image_generation_provenance: Json | null
          internal_label: string
          lease_expires_at: string | null
          objective: string | null
          pipeline_stage: string
          policy_version: number | null
          post_key: string
          scheduled_generate_at: string | null
          source_general_theme_id: string | null
          source_occurrence_id: string | null
          source_snapshot: Json | null
          source_type: string
          source_verified_at: string | null
          target_region: string | null
          target_timezone: string | null
          target_tradition: string | null
          theme_type: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "social_posts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cleanup_old_scheduled_notifications: {
        Args: { p_days_old?: number }
        Returns: number
      }
      col_is_null:
        | {
            Args: {
              column_name: unknown
              description?: string
              schema_name: unknown
              table_name: unknown
            }
            Returns: string
          }
        | {
            Args: {
              column_name: unknown
              description?: string
              table_name: unknown
            }
            Returns: string
          }
      col_not_null:
        | {
            Args: {
              column_name: unknown
              description?: string
              schema_name: unknown
              table_name: unknown
            }
            Returns: string
          }
        | {
            Args: {
              column_name: unknown
              description?: string
              table_name: unknown
            }
            Returns: string
          }
      complete_dharmveer: {
        Args: { p_date: string; p_user_id: string }
        Returns: undefined
      }
      complete_japa_session: {
        Args: {
          p_active_symbol_id?: string
          p_client_completion_id: string
          p_count: number
          p_duration_seconds: number
          p_mantra: string
          p_practice_type?: string
          p_rounds: number
          p_tradition?: string
        }
        Returns: Json
      }
      complete_katha: {
        Args: { p_date: string; p_user_id: string }
        Returns: undefined
      }
      complete_native_push_receipts: {
        Args: { p_results: Json }
        Returns: number
      }
      complete_stotram: {
        Args: { p_date: string; p_user_id: string }
        Returns: undefined
      }
      consent_event_hash: {
        Args: { e: Database["public"]["Tables"]["consent_events"]["Row"] }
        Returns: string
      }
      count_distinct_native_telemetry_users: {
        Args: { p_since: string }
        Returns: number
      }
      create_family_link_invitation: {
        Args: { p_family_member_id: string; p_username: string }
        Returns: Json
      }
      create_kul: {
        Args: { p_emoji: string; p_invite_code: string; p_name: string }
        Returns: Json
      }
      deduct_karma: {
        Args: { p_amount: number; p_user_id: string }
        Returns: boolean
      }
      delete_push_token: {
        Args: { p_token: string; p_user_id: string }
        Returns: undefined
      }
      diag:
        | {
            Args: { msg: unknown }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.diag(msg => text), public.diag(msg => anyelement). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { msg: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.diag(msg => text), public.diag(msg => anyelement). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      diag_test_name: { Args: { "": string }; Returns: string }
      disablelongtransactions: { Args: never; Returns: string }
      do_tap:
        | { Args: never; Returns: string[] }
        | { Args: { "": string }; Returns: string[] }
      dropgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { column_name: string; table_name: string }; Returns: string }
      dropgeometrytable:
        | {
            Args: {
              catalog_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { schema_name: string; table_name: string }; Returns: string }
        | { Args: { table_name: string }; Returns: string }
      enablelongtransactions: { Args: never; Returns: string }
      equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      export_user_data: { Args: never; Returns: Json }
      fail:
        | { Args: never; Returns: string }
        | { Args: { "": string }; Returns: string }
      find_nearby_satsang_seekers: {
        Args: { p_km?: number; p_lat: number; p_limit?: number; p_lon: number }
        Returns: {
          avatar_url: string
          city: string
          distance_km: number
          full_name: string
          id: string
          neighbourhood: string
          sampradaya: string
          tradition: string
          username: string
        }[]
      }
      find_or_create_mandali: {
        Args: {
          p_city: string
          p_country: string
          p_lat?: number
          p_lon?: number
        }
        Returns: string
      }
      findfuncs: { Args: { "": string }; Returns: string[] }
      finish: { Args: { exception_on_failure?: boolean }; Returns: string[] }
      format_type_string: { Args: { "": string }; Returns: string }
      geometry: { Args: { "": string }; Returns: unknown }
      geometry_above: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_below: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_cmp: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_contained_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_distance_box: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_distance_centroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_eq: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_ge: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_gt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_le: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_left: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_lt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overabove: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overbelow: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overleft: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overright: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_right: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geomfromewkt: { Args: { "": string }; Returns: unknown }
      get_challenge_leaderboard: {
        Args: { p_challenge_id: string; p_tradition?: string }
        Returns: {
          active_symbol_id: string
          avatar_url: string
          full_name: string
          is_pro: boolean
          total_score: number
          tradition: string
          user_id: string
          username: string
        }[]
      }
      get_challenge_tradition_ranks: {
        Args: { p_challenge_id: string }
        Returns: {
          average_score: number
          participant_count: number
          total_score: number
          tradition: string
        }[]
      }
      get_japa_context: { Args: never; Returns: Json }
      get_native_product_analytics_summary: {
        Args: { p_days?: number }
        Returns: {
          event_date: string
          event_name: string
          opted_in_accounts: number
        }[]
      }
      get_notification_tap_summary: {
        Args: { p_days?: number; p_min_recipients?: number }
        Returns: {
          notification_type: string
          notifications_sent: number
          recipient_accounts: number
          tapping_accounts: number
          taps: number
        }[]
      }
      get_post_comment_previews: {
        Args: { p_post_ids: string[]; p_preview_count?: number }
        Returns: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string
          id: string
          post_id: string
          total_count: number
        }[]
      }
      get_recipient_emails: {
        Args: { p_user_ids: string[] }
        Returns: {
          email: string
          id: string
        }[]
      }
      gettransactionid: { Args: never; Returns: unknown }
      has_unique: { Args: { "": string }; Returns: string }
      haversine_distance_km: {
        Args: { lat1: number; lat2: number; lon1: number; lon2: number }
        Returns: number
      }
      in_todo: { Args: never; Returns: boolean }
      increment_ai_chat_usage: {
        Args: { p_date: string; p_limit: number; p_user_id: string }
        Returns: Json
      }
      increment_karma: {
        Args: { p_amount: number; p_user_id: string }
        Returns: undefined
      }
      increment_period_seva: {
        Args: { p_points: number; p_user_id: string }
        Returns: undefined
      }
      increment_streak_freeze: {
        Args: { p_amount?: number; p_user_id: string }
        Returns: number
      }
      is_empty: { Args: { "": string }; Returns: string }
      is_kul_member_pro: { Args: { p_user_id: string }; Returns: boolean }
      isnt_empty: { Args: { "": string }; Returns: string }
      join_kul: { Args: { p_invite_code: string }; Returns: Json }
      join_kul_invitation: { Args: { p_token: string }; Returns: Json }
      join_mandali: {
        Args: {
          p_city?: string
          p_country?: string
          p_lat?: number
          p_lon?: number
          p_mandali_id?: string
        }
        Returns: Json
      }
      kul_member_limit: { Args: { p_kul_id: string }; Returns: number }
      leave_kul: { Args: never; Returns: undefined }
      list_family_link_invitations_for_guardian: {
        Args: never
        Returns: {
          created_at: string
          family_member_id: string
          invitation_id: string
          status: string
        }[]
      }
      list_my_family_link_invitations: {
        Args: never
        Returns: {
          created_at: string
          expires_at: string
          family_member_id: string
          family_member_name: string
          family_member_role: string
          invitation_id: string
          kul_emoji: string
          kul_id: string
          kul_name: string
          token: string
        }[]
      }
      lives_ok: { Args: { "": string }; Returns: string }
      log_user_activity: {
        Args: {
          p_action: string
          p_actor_id: string
          p_entity_id: string
          p_entity_type: string
          p_metadata?: Json
          p_target_id: string
        }
        Returns: undefined
      }
      longtransactionsenabled: { Args: never; Returns: boolean }
      manage_kul_invitation: {
        Args: {
          p_action: string
          p_expires_at?: string
          p_max_uses?: number
          p_token?: string
        }
        Returns: Json
      }
      mark_nitya_step: {
        Args: {
          p_date: string
          p_done?: boolean
          p_step: string
          p_user_id: string
        }
        Returns: {
          aarti_done: boolean | null
          completed_at: string | null
          created_at: string | null
          date: string
          full_sequence: boolean | null
          id: string
          japa_done: boolean | null
          log_date: string
          sandhya_done: boolean | null
          shloka_done: boolean | null
          snana_done: boolean | null
          step_id: string | null
          steps_completed: number | null
          tilak_done: boolean | null
          updated_at: string | null
          user_id: string
          woke_brahma_muhurta: boolean | null
        }
        SetofOptions: {
          from: "*"
          to: "nitya_karma_log"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      mark_panchang_viewed: {
        Args: { p_date: string; p_user_id: string }
        Returns: undefined
      }
      mark_shloka_read: {
        Args: { p_timezone?: string }
        Returns: {
          already_read: boolean
          milestone: boolean
          read_date: string
          seva_awarded: number
          streak: number
        }[]
      }
      match_scriptures: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          chapter: number
          commentary: string
          id: string
          sanskrit: string
          similarity: number
          tags: string[]
          text_id: string
          translation: string
          verse: number
        }[]
      }
      match_scriptures_text: {
        Args: {
          filter_text_ids?: string[]
          match_count?: number
          match_threshold?: number
          query_text: string
        }
        Returns: {
          chapter: number
          commentary: string
          id: string
          sanskrit: string
          similarity: number
          tags: string[]
          text_id: string
          translation: string
          transliteration: string
          verse: number
        }[]
      }
      native_push_monitoring_counts: {
        Args: { p_since: string; p_until: string }
        Returns: Json
      }
      no_plan: { Args: never; Returns: boolean[] }
      normalize_place_casing: { Args: { p_value: string }; Returns: string }
      notification_cadence_class: {
        Args: { p_event_type: string; p_notification_key?: string }
        Returns: string
      }
      notification_cadence_limit: { Args: { p_scope: string }; Returns: number }
      notification_cadence_policy_version: { Args: never; Returns: string }
      notification_cadence_safe_timezone: {
        Args: { p_timezone: string }
        Returns: string
      }
      notification_is_budget_exempt: {
        Args: { p_event_type: string; p_notification_key?: string }
        Returns: boolean
      }
      notification_tap_recording_allowed: {
        Args: { p_notification_type: string; p_user_id: string }
        Returns: boolean
      }
      num_failed: { Args: never; Returns: number }
      os_name: { Args: never; Returns: string }
      pass:
        | { Args: never; Returns: string }
        | { Args: { "": string }; Returns: string }
      persist_notification_candidate_resolution: {
        Args: {
          p_audit_events?: Json
          p_candidate_updates?: Json
          p_schedule_rows?: Json
        }
        Returns: {
          audit_count: number
          candidate_count: number
          promoted_count: number
        }[]
      }
      persist_notification_candidate_resolution_checked: {
        Args: {
          p_audit_events?: Json
          p_candidate_updates?: Json
          p_schedule_rows?: Json
        }
        Returns: {
          audit_count: number
          candidate_count: number
          promoted_count: number
        }[]
      }
      persist_notification_candidate_resolution_internal: {
        Args: {
          p_audit_events?: Json
          p_candidate_updates?: Json
          p_schedule_rows?: Json
        }
        Returns: {
          audit_count: number
          candidate_count: number
          promoted_count: number
        }[]
      }
      persist_notification_candidate_resolution_with_lock: {
        Args: {
          p_audit_events?: Json
          p_candidate_updates?: Json
          p_owner_id: string
          p_schedule_rows?: Json
        }
        Returns: {
          audit_count: number
          candidate_count: number
          promoted_count: number
        }[]
      }
      pg_version: { Args: never; Returns: string }
      pg_version_num: { Args: never; Returns: number }
      pgtap_version: { Args: never; Returns: number }
      populate_geometry_columns:
        | { Args: { tbl_oid: unknown; use_typmod?: boolean }; Returns: number }
        | { Args: { use_typmod?: boolean }; Returns: string }
      postgis_constraint_dims: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_srid: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_type: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: string
      }
      postgis_extensions_upgrade: { Args: never; Returns: string }
      postgis_full_version: { Args: never; Returns: string }
      postgis_geos_version: { Args: never; Returns: string }
      postgis_lib_build_date: { Args: never; Returns: string }
      postgis_lib_revision: { Args: never; Returns: string }
      postgis_lib_version: { Args: never; Returns: string }
      postgis_libjson_version: { Args: never; Returns: string }
      postgis_liblwgeom_version: { Args: never; Returns: string }
      postgis_libprotobuf_version: { Args: never; Returns: string }
      postgis_libxml_version: { Args: never; Returns: string }
      postgis_proj_version: { Args: never; Returns: string }
      postgis_scripts_build_date: { Args: never; Returns: string }
      postgis_scripts_installed: { Args: never; Returns: string }
      postgis_scripts_released: { Args: never; Returns: string }
      postgis_svn_version: { Args: never; Returns: string }
      postgis_type_name: {
        Args: {
          coord_dimension: number
          geomname: string
          use_new_name?: boolean
        }
        Returns: string
      }
      postgis_version: { Args: never; Returns: string }
      postgis_wagyu_version: { Args: never; Returns: string }
      preview_kul_invitation: { Args: { p_token: string }; Returns: Json }
      process_resend_email_suppression_event: {
        Args: {
          p_email_hashes?: string[]
          p_event_id: string
          p_event_type: string
          p_suppression_reason?: string
        }
        Returns: boolean
      }
      prune_native_push_bindings: { Args: { p_bindings: Json }; Returns: Json }
      prune_old_user_data: { Args: { p_days?: number }; Returns: number }
      reconcile_marketing_dispatch: {
        Args: {
          p_dispatch_id: string
          p_provider_message_id?: string
          p_resolution: string
        }
        Returns: {
          attempt_count: number
          campaign_id: string
          channel: string
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          id: string
          last_error_code: string | null
          provider: string
          provider_idempotency_expires_at: string | null
          provider_message_id: string | null
          recipient_user_id: string
          sent_at: string | null
          status: string
          updated_at: string
          variant_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_dispatches"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      record_native_product_analytics: {
        Args: {
          p_app_version?: string
          p_events: string[]
          p_platform?: string
        }
        Returns: Json
      }
      record_notification_tap: {
        Args: {
          p_app_version?: string
          p_client_event_id: string
          p_launch_state: string
          p_notification_key: string
          p_platform?: string
          p_tapped_at: string
        }
        Returns: Json
      }
      record_social_publish_result: {
        Args: {
          p_attempt_id: string
          p_error_summary?: string
          p_event_type: string
          p_external_post_id?: string
          p_permalink_url?: string
          p_platform_intermediate_ref?: string
          p_provider_request_id?: string
          p_variant_id: string
        }
        Returns: undefined
      }
      record_social_reconciliation_finding: {
        Args: {
          p_admin_identifier: string
          p_attempt_id: string
          p_external_post_id?: string
          p_notes?: string
          p_permalink_url?: string
          p_resolution: string
          p_variant_id: string
        }
        Returns: undefined
      }
      record_vrat_observation: {
        Args: {
          p_calendar_profile: string
          p_occurrence_id: string
          p_sampradaya: string
          p_spiritual_tradition: string
          p_tradition: string
          p_user_id: string
          p_variant_key: string
        }
        Returns: Json
      }
      register_email_security_device: {
        Args: { p_device_hash: string; p_platform: string; p_user_id: string }
        Returns: boolean
      }
      register_native_push_token: {
        Args: { p_platform?: string; p_token: string; p_user_id: string }
        Returns: string
      }
      register_waitlist_with_welcome: {
        Args: {
          p_email: string
          p_email_payload: Json
          p_name: string
          p_referral_source: string
          p_referred_by_number: number
          p_source: string
          p_timezone: string
          p_tradition: string
        }
        Returns: Json
      }
      release_notification_resolver_lock: {
        Args: { p_owner_id: string }
        Returns: boolean
      }
      remove_kul_member: {
        Args: { p_target_user_id: string }
        Returns: undefined
      }
      remove_native_push_token: {
        Args: { p_binding_version?: string; p_token: string; p_user_id: string }
        Returns: boolean
      }
      repair_kul_membership: { Args: never; Returns: undefined }
      resolve_invite_code: { Args: { p_code: string }; Returns: number }
      resolve_mandali_location: {
        Args: { p_city: string; p_country: string }
        Returns: {
          canonical_city: string
          canonical_country: string
        }[]
      }
      resolve_marketing_dispatch: {
        Args: {
          p_claim_token: string
          p_dispatch_id: string
          p_error_code?: string
          p_provider?: string
          p_provider_message_id?: string
          p_status: string
        }
        Returns: {
          attempt_count: number
          campaign_id: string
          channel: string
          claim_token: string | null
          claimed_at: string | null
          created_at: string
          id: string
          last_error_code: string | null
          provider: string
          provider_idempotency_expires_at: string | null
          provider_message_id: string | null
          recipient_user_id: string
          sent_at: string | null
          status: string
          updated_at: string
          variant_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "marketing_dispatches"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      respond_to_family_link_invitation: {
        Args: { p_accept: boolean; p_token: string }
        Returns: Json
      }
      runtests:
        | { Args: never; Returns: string[] }
        | { Args: { "": string }; Returns: string[] }
      safe_timezone: {
        Args: { p_default?: string; p_tz: string }
        Returns: string
      }
      sanskara_accept_claim: {
        Args: { p_request_id: string; p_token: string }
        Returns: Json
      }
      sanskara_accept_early_handover: {
        Args: { p_request_id: string; p_token: string }
        Returns: Json
      }
      sanskara_actor: { Args: { p_need_consent?: boolean }; Returns: string }
      sanskara_add_manager: {
        Args: { p_account: string; p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_approve_early_handover: {
        Args: { p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_can: {
        Args: {
          p_account: string
          p_action: string
          p_record?: string
          p_subject: string
        }
        Returns: boolean
      }
      sanskara_cancel_claim: {
        Args: { p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_cancel_early_approval_notices: {
        Args: { p_account: string; p_handover: string; p_reason: string }
        Returns: number
      }
      sanskara_cancel_early_confirm_notices: {
        Args: { p_account: string; p_handover: string; p_reason: string }
        Returns: number
      }
      sanskara_cancel_early_handover: {
        Args: { p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_cancel_handover: {
        Args: {
          p_account: string
          p_only_open: boolean
          p_reason: string
          p_subject: string
        }
        Returns: number
      }
      sanskara_cancel_reminder_rows: {
        Args: { p_ids: string[]; p_reason: string }
        Returns: number
      }
      sanskara_cancel_reminders: {
        Args: {
          p_account: string
          p_reason: string
          p_record: string
          p_subject: string
        }
        Returns: number
      }
      sanskara_claim_request: {
        Args: { p_account: string; p_operation: string; p_request: string }
        Returns: Json
      }
      sanskara_confirm_early_handover: {
        Args: { p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_create_dependent: {
        Args: {
          p_birth_date: string
          p_kul_family_member?: string
          p_name: string
          p_request_id: string
        }
        Returns: Json
      }
      sanskara_create_record: {
        Args: {
          p_custom_title: string
          p_planned_date: string
          p_request_id: string
          p_rite_key: string
          p_subject: string
        }
        Returns: Json
      }
      sanskara_delete_dependent: {
        Args: { p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_delete_mine: { Args: { p_request_id: string }; Returns: Json }
      sanskara_delete_record: {
        Args: { p_record: string; p_request_id: string }
        Returns: Json
      }
      sanskara_dependents: { Args: never; Returns: Json }
      sanskara_early_approval_due: {
        Args: { p_late?: string; p_now?: string }
        Returns: {
          account_id: string
          handover_id: string
          language: string
          local_date: string
          profile_generation: number
          quiet_hours_end: number
          quiet_hours_start: number
          scheduled_for: string
          timezone: string
        }[]
      }
      sanskara_early_approval_still_valid: {
        Args: {
          p_account: string
          p_handover: string
          p_profile_generation: number
        }
        Returns: boolean
      }
      sanskara_early_confirm_due: {
        Args: { p_now?: string }
        Returns: {
          account_id: string
          handover_id: string
          language: string
          local_date: string
          profile_generation: number
          quiet_hours_end: number
          quiet_hours_start: number
          scheduled_for: string
          timezone: string
        }[]
      }
      sanskara_early_confirm_still_valid: {
        Args: {
          p_account: string
          p_handover: string
          p_profile_generation: number
        }
        Returns: boolean
      }
      sanskara_early_handover_status: {
        Args: { p_subject: string }
        Returns: Json
      }
      sanskara_early_in_window: {
        Args: { p_subject: string }
        Returns: boolean
      }
      sanskara_early_min_age: { Args: never; Returns: number }
      sanskara_export_mine: { Args: never; Returns: Json }
      sanskara_finish_request: {
        Args: { p_account: string; p_request: string; p_result: Json }
        Returns: Json
      }
      sanskara_grant_view: {
        Args: {
          p_grantee: string
          p_record: string
          p_request_id: string
          p_subject: string
        }
        Returns: Json
      }
      sanskara_handover_due: {
        Args: { p_horizon?: string; p_late?: string; p_now?: string }
        Returns: {
          account_id: string
          audience_variant: string
          language: string
          local_date: string
          notice: string
          profile_generation: number
          quiet_hours_end: number
          quiet_hours_start: number
          scheduled_for: string
          subject_id: string
          timezone: string
        }[]
      }
      sanskara_handover_notice_date: {
        Args: { p_birth: string; p_notice: string }
        Returns: string
      }
      sanskara_handover_still_valid: {
        Args: {
          p_account: string
          p_local_date: string
          p_notice: string
          p_profile_generation: number
          p_subject: string
        }
        Returns: boolean
      }
      sanskara_job_consent_purge: {
        Args: { p_batch?: number; p_dry_run?: boolean; p_now?: string }
        Returns: Json
      }
      sanskara_job_majority_sweep: {
        Args: { p_batch?: number; p_dry_run?: boolean; p_now?: string }
        Returns: Json
      }
      sanskara_job_retention: {
        Args: { p_batch?: number; p_dry_run?: boolean; p_now?: string }
        Returns: Json
      }
      sanskara_list_access: { Args: { p_subject: string }; Returns: Json }
      sanskara_manager_picker: { Args: { p_subject: string }; Returns: Json }
      sanskara_move_records_early: {
        Args: { p_account: string; p_subject: string }
        Returns: Json
      }
      sanskara_my_reminders: { Args: never; Returns: Json }
      sanskara_my_timeline: { Args: never; Returns: Json }
      sanskara_on_access_lost: {
        Args: { p_account: string; p_subject: string }
        Returns: undefined
      }
      sanskara_on_record_completed: {
        Args: { p_record: string }
        Returns: undefined
      }
      sanskara_records_json_unchecked: {
        Args: { p_include_private: boolean; p_subject: string }
        Returns: Json
      }
      sanskara_reminder_still_valid: {
        Args: {
          p_generation: number
          p_profile_generation: number
          p_record_version: number
          p_subscription: string
        }
        Returns: boolean
      }
      sanskara_reminders_due: {
        Args: { p_horizon?: string; p_late?: string; p_now?: string }
        Returns: {
          account_id: string
          audience_variant: string
          language: string
          lead_days: number
          local_date: string
          profile_generation: number
          quiet_hours_end: number
          quiet_hours_start: number
          record_version: number
          scheduled_for: string
          subscription_generation: number
          subscription_id: string
          timezone: string
        }[]
      }
      sanskara_remove_manager: {
        Args: { p_account: string; p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_resolve_tree_person: {
        Args: { p_account: string; p_tree: string }
        Returns: string
      }
      sanskara_revoke_grant: {
        Args: { p_grant: string; p_request_id: string }
        Returns: Json
      }
      sanskara_save_private: {
        Args: {
          p_expected_due_date: string
          p_expected_version: number
          p_location: string
          p_notes: string
          p_performed_by: string
          p_record: string
          p_request_id: string
        }
        Returns: Json
      }
      sanskara_set_completion: {
        Args: {
          p_completed_date: string
          p_expected_version: number
          p_record: string
          p_request_id: string
        }
        Returns: Json
      }
      sanskara_set_kul_link: {
        Args: {
          p_kul_family_member: string
          p_request_id: string
          p_subject: string
        }
        Returns: Json
      }
      sanskara_set_reminder: {
        Args: {
          p_enabled: boolean
          p_lead_days: number
          p_record: string
          p_request_id: string
        }
        Returns: Json
      }
      sanskara_shared_with_me: { Args: never; Returns: Json }
      sanskara_sole_manager_dependents: { Args: never; Returns: Json }
      sanskara_start_claim: {
        Args: { p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_start_early_handover: {
        Args: { p_request_id: string; p_subject: string }
        Returns: Json
      }
      sanskara_update_record: {
        Args: {
          p_custom_title: string
          p_expected_version: number
          p_planned_date: string
          p_record: string
          p_request_id: string
        }
        Returns: Json
      }
      sanskara_viewer_kul: { Args: { p_account: string }; Returns: string }
      sanskara_void_kul_grants: {
        Args: { p_kul: string; p_user: string }
        Returns: number
      }
      set_email_consent: {
        Args: {
          p_category: string
          p_granted: boolean
          p_region?: string
          p_region_source?: string
          p_source: string
          p_user_id: string
          p_wording_version?: string
        }
        Returns: Json
      }
      skip:
        | { Args: { "": string }; Returns: string }
        | { Args: { how_many: number; why: string }; Returns: string }
      st_3dclosestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3ddistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_3dlongestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmakebox: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmaxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dshortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_addpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_angle:
        | { Args: { line1: unknown; line2: unknown }; Returns: number }
        | {
            Args: { pt1: unknown; pt2: unknown; pt3: unknown; pt4?: unknown }
            Returns: number
          }
      st_area:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_asencodedpolyline: {
        Args: { geom: unknown; nprecision?: number }
        Returns: string
      }
      st_asewkt: { Args: { "": string }; Returns: string }
      st_asgeojson:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: {
              geom_column?: string
              maxdecimaldigits?: number
              pretty_bool?: boolean
              r: Record<string, unknown>
            }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_asgml:
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
            }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
      st_askml:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_aslatlontext: {
        Args: { geom: unknown; tmpl?: string }
        Returns: string
      }
      st_asmarc21: { Args: { format?: string; geom: unknown }; Returns: string }
      st_asmvtgeom: {
        Args: {
          bounds: unknown
          buffer?: number
          clip_geom?: boolean
          extent?: number
          geom: unknown
        }
        Returns: unknown
      }
      st_assvg:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_astext: { Args: { "": string }; Returns: string }
      st_astwkb:
        | {
            Args: {
              geom: unknown
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown[]
              ids: number[]
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
      st_asx3d: {
        Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
        Returns: string
      }
      st_azimuth:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: number }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_boundingdiagonal: {
        Args: { fits?: boolean; geom: unknown }
        Returns: unknown
      }
      st_buffer:
        | {
            Args: { geom: unknown; options?: string; radius: number }
            Returns: unknown
          }
        | {
            Args: { geom: unknown; quadsegs: number; radius: number }
            Returns: unknown
          }
      st_centroid: { Args: { "": string }; Returns: unknown }
      st_clipbybox2d: {
        Args: { box: unknown; geom: unknown }
        Returns: unknown
      }
      st_closestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_collect: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_concavehull: {
        Args: {
          param_allow_holes?: boolean
          param_geom: unknown
          param_pctconvex: number
        }
        Returns: unknown
      }
      st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_coorddim: { Args: { geometry: unknown }; Returns: number }
      st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_crosses: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_curvetoline: {
        Args: { flags?: number; geom: unknown; tol?: number; toltype?: number }
        Returns: unknown
      }
      st_delaunaytriangles: {
        Args: { flags?: number; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_difference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_disjoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_distance:
        | {
            Args: { geog1: unknown; geog2: unknown; use_spheroid?: boolean }
            Returns: number
          }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_distancesphere:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
        | {
            Args: { geom1: unknown; geom2: unknown; radius: number }
            Returns: number
          }
      st_distancespheroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_expand:
        | { Args: { box: unknown; dx: number; dy: number }; Returns: unknown }
        | {
            Args: { box: unknown; dx: number; dy: number; dz?: number }
            Returns: unknown
          }
        | {
            Args: {
              dm?: number
              dx: number
              dy: number
              dz?: number
              geom: unknown
            }
            Returns: unknown
          }
      st_force3d: { Args: { geom: unknown; zvalue?: number }; Returns: unknown }
      st_force3dm: {
        Args: { geom: unknown; mvalue?: number }
        Returns: unknown
      }
      st_force3dz: {
        Args: { geom: unknown; zvalue?: number }
        Returns: unknown
      }
      st_force4d: {
        Args: { geom: unknown; mvalue?: number; zvalue?: number }
        Returns: unknown
      }
      st_generatepoints:
        | { Args: { area: unknown; npoints: number }; Returns: unknown }
        | {
            Args: { area: unknown; npoints: number; seed: number }
            Returns: unknown
          }
      st_geogfromtext: { Args: { "": string }; Returns: unknown }
      st_geographyfromtext: { Args: { "": string }; Returns: unknown }
      st_geohash:
        | { Args: { geog: unknown; maxchars?: number }; Returns: string }
        | { Args: { geom: unknown; maxchars?: number }; Returns: string }
      st_geomcollfromtext: { Args: { "": string }; Returns: unknown }
      st_geometricmedian: {
        Args: {
          fail_if_not_converged?: boolean
          g: unknown
          max_iter?: number
          tolerance?: number
        }
        Returns: unknown
      }
      st_geometryfromtext: { Args: { "": string }; Returns: unknown }
      st_geomfromewkt: { Args: { "": string }; Returns: unknown }
      st_geomfromgeojson:
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": string }; Returns: unknown }
      st_geomfromgml: { Args: { "": string }; Returns: unknown }
      st_geomfromkml: { Args: { "": string }; Returns: unknown }
      st_geomfrommarc21: { Args: { marc21xml: string }; Returns: unknown }
      st_geomfromtext: { Args: { "": string }; Returns: unknown }
      st_gmltosql: { Args: { "": string }; Returns: unknown }
      st_hasarc: { Args: { geometry: unknown }; Returns: boolean }
      st_hausdorffdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_hexagon: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_hexagongrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_interpolatepoint: {
        Args: { line: unknown; point: unknown }
        Returns: number
      }
      st_intersection: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_intersects:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_isvaliddetail: {
        Args: { flags?: number; geom: unknown }
        Returns: Database["public"]["CompositeTypes"]["valid_detail"]
        SetofOptions: {
          from: "*"
          to: "valid_detail"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      st_length:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_letters: { Args: { font?: Json; letters: string }; Returns: unknown }
      st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      st_linefromencodedpolyline: {
        Args: { nprecision?: number; txtin: string }
        Returns: unknown
      }
      st_linefromtext: { Args: { "": string }; Returns: unknown }
      st_linelocatepoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_linetocurve: { Args: { geometry: unknown }; Returns: unknown }
      st_locatealong: {
        Args: { geometry: unknown; leftrightoffset?: number; measure: number }
        Returns: unknown
      }
      st_locatebetween: {
        Args: {
          frommeasure: number
          geometry: unknown
          leftrightoffset?: number
          tomeasure: number
        }
        Returns: unknown
      }
      st_locatebetweenelevations: {
        Args: { fromelevation: number; geometry: unknown; toelevation: number }
        Returns: unknown
      }
      st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makebox2d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makeline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makevalid: {
        Args: { geom: unknown; params: string }
        Returns: unknown
      }
      st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_minimumboundingcircle: {
        Args: { inputgeom: unknown; segs_per_quarter?: number }
        Returns: unknown
      }
      st_mlinefromtext: { Args: { "": string }; Returns: unknown }
      st_mpointfromtext: { Args: { "": string }; Returns: unknown }
      st_mpolyfromtext: { Args: { "": string }; Returns: unknown }
      st_multilinestringfromtext: { Args: { "": string }; Returns: unknown }
      st_multipointfromtext: { Args: { "": string }; Returns: unknown }
      st_multipolygonfromtext: { Args: { "": string }; Returns: unknown }
      st_node: { Args: { g: unknown }; Returns: unknown }
      st_normalize: { Args: { geom: unknown }; Returns: unknown }
      st_offsetcurve: {
        Args: { distance: number; line: unknown; params?: string }
        Returns: unknown
      }
      st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_perimeter: {
        Args: { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_pointfromtext: { Args: { "": string }; Returns: unknown }
      st_pointm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
        }
        Returns: unknown
      }
      st_pointz: {
        Args: {
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_pointzm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_polyfromtext: { Args: { "": string }; Returns: unknown }
      st_polygonfromtext: { Args: { "": string }; Returns: unknown }
      st_project: {
        Args: { azimuth: number; distance: number; geog: unknown }
        Returns: unknown
      }
      st_quantizecoordinates: {
        Args: {
          g: unknown
          prec_m?: number
          prec_x: number
          prec_y?: number
          prec_z?: number
        }
        Returns: unknown
      }
      st_reduceprecision: {
        Args: { geom: unknown; gridsize: number }
        Returns: unknown
      }
      st_relate: { Args: { geom1: unknown; geom2: unknown }; Returns: string }
      st_removerepeatedpoints: {
        Args: { geom: unknown; tolerance?: number }
        Returns: unknown
      }
      st_segmentize: {
        Args: { geog: unknown; max_segment_length: number }
        Returns: unknown
      }
      st_setsrid:
        | { Args: { geog: unknown; srid: number }; Returns: unknown }
        | { Args: { geom: unknown; srid: number }; Returns: unknown }
      st_sharedpaths: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_shortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_simplifypolygonhull: {
        Args: { geom: unknown; is_outer?: boolean; vertex_fraction: number }
        Returns: unknown
      }
      st_split: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_square: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_squaregrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_srid:
        | { Args: { geog: unknown }; Returns: number }
        | { Args: { geom: unknown }; Returns: number }
      st_subdivide: {
        Args: { geom: unknown; gridsize?: number; maxvertices?: number }
        Returns: unknown[]
      }
      st_swapordinates: {
        Args: { geom: unknown; ords: unknown }
        Returns: unknown
      }
      st_symdifference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_symmetricdifference: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_tileenvelope: {
        Args: {
          bounds?: unknown
          margin?: number
          x: number
          y: number
          zoom: number
        }
        Returns: unknown
      }
      st_touches: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_transform:
        | {
            Args: { from_proj: string; geom: unknown; to_proj: string }
            Returns: unknown
          }
        | {
            Args: { from_proj: string; geom: unknown; to_srid: number }
            Returns: unknown
          }
        | { Args: { geom: unknown; to_proj: string }; Returns: unknown }
      st_triangulatepolygon: { Args: { g1: unknown }; Returns: unknown }
      st_union:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
        | {
            Args: { geom1: unknown; geom2: unknown; gridsize: number }
            Returns: unknown
          }
      st_voronoilines: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_voronoipolygons: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_wkbtosql: { Args: { wkb: string }; Returns: unknown }
      st_wkttosql: { Args: { "": string }; Returns: unknown }
      st_wrapx: {
        Args: { geom: unknown; move: number; wrap: number }
        Returns: unknown
      }
      start_social_publish_attempt: {
        Args: {
          p_attempt_id: string
          p_variant_id: string
          p_worker_token: string
        }
        Returns: undefined
      }
      sync_nitya_completion: {
        Args: { p_date: string; p_user_id: string }
        Returns: boolean
      }
      sync_pathshala_completion: {
        Args: { p_date: string; p_user_id: string }
        Returns: undefined
      }
      sync_quiz_completion: {
        Args: { p_date: string; p_user_id: string }
        Returns: undefined
      }
      throws_ok: { Args: { "": string }; Returns: string }
      todo:
        | { Args: { how_many: number }; Returns: boolean[] }
        | { Args: { how_many: number; why: string }; Returns: boolean[] }
        | { Args: { why: string }; Returns: boolean[] }
        | { Args: { how_many: number; why: string }; Returns: boolean[] }
      todo_end: { Args: never; Returns: boolean[] }
      todo_start:
        | { Args: never; Returns: boolean[] }
        | { Args: { "": string }; Returns: boolean[] }
      transfer_kul_guardian: {
        Args: { p_target_user_id: string }
        Returns: undefined
      }
      try_acquire_notification_resolver_lock: {
        Args: { p_lease_seconds?: number; p_owner_id: string }
        Returns: boolean
      }
      try_parse_notification_date: {
        Args: { p_value: string }
        Returns: string
      }
      unlink_family_member: {
        Args: { p_family_member_id: string }
        Returns: undefined
      }
      unlockrows: { Args: { "": string }; Returns: number }
      update_seva_tier_and_queue_notification: {
        Args: {
          p_body: string
          p_expected_score: number
          p_metadata?: Json
          p_next_tier: string
          p_notification_key: string
          p_previous_tier: string
          p_send_at: string
          p_title: string
          p_user_id: string
        }
        Returns: {
          notification_queued: boolean
          profile_updated: boolean
        }[]
      }
      updategeometrysrid: {
        Args: {
          catalogn_name: string
          column_name: string
          new_srid_in: number
          schema_name: string
          table_name: string
        }
        Returns: string
      }
      upsert_push_token: {
        Args: { p_platform?: string; p_token: string; p_user_id: string }
        Returns: undefined
      }
      verify_consent_chain: { Args: { p_user_id: string }; Returns: boolean }
      withdraw_native_product_analytics: { Args: never; Returns: number }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      _time_trial_type: {
        a_time: number | null
      }
      geometry_dump: {
        path: number[] | null
        geom: unknown
      }
      valid_detail: {
        valid: boolean | null
        reason: string | null
        location: unknown
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
