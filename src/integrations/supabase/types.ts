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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          condition_type: string
          condition_value: number
          created_at: string
          description: string
          icon: string
          id: string
          name: string
          xp_reward: number
        }
        Insert: {
          condition_type: string
          condition_value?: number
          created_at?: string
          description: string
          icon: string
          id?: string
          name: string
          xp_reward?: number
        }
        Update: {
          condition_type?: string
          condition_value?: number
          created_at?: string
          description?: string
          icon?: string
          id?: string
          name?: string
          xp_reward?: number
        }
        Relationships: []
      }
      auth_debug_logs: {
        Row: {
          app_profile_exists: boolean | null
          app_role_count: number | null
          attempt_id: string | null
          auth_banned: boolean | null
          auth_email_confirmed: boolean | null
          auth_error_code: string | null
          auth_error_message: string | null
          auth_error_name: string | null
          auth_error_status: string | null
          auth_has_password: boolean | null
          auth_identity_count: number | null
          auth_last_sign_in_at: string | null
          auth_providers: string[] | null
          auth_response: Json | null
          auth_user_exists: boolean | null
          created_at: string
          domain: string | null
          duplicate_auth_requests: boolean | null
          duplicate_blocked: boolean | null
          email_hash: string | null
          email_masked: string | null
          existing_session_present: boolean | null
          existing_session_user_matches: boolean | null
          id: string
          invite_mode: string | null
          login_request_count: number | null
          navigation_type: string | null
          normalized_email: string | null
          page_url: string | null
          path: string | null
          phase: string
          query_keys: string[] | null
          redirect_count: number | null
          redirect_present: boolean | null
          referrer_domain: string | null
          refresh_token_present: boolean | null
          user_agent: string | null
        }
        Insert: {
          app_profile_exists?: boolean | null
          app_role_count?: number | null
          attempt_id?: string | null
          auth_banned?: boolean | null
          auth_email_confirmed?: boolean | null
          auth_error_code?: string | null
          auth_error_message?: string | null
          auth_error_name?: string | null
          auth_error_status?: string | null
          auth_has_password?: boolean | null
          auth_identity_count?: number | null
          auth_last_sign_in_at?: string | null
          auth_providers?: string[] | null
          auth_response?: Json | null
          auth_user_exists?: boolean | null
          created_at?: string
          domain?: string | null
          duplicate_auth_requests?: boolean | null
          duplicate_blocked?: boolean | null
          email_hash?: string | null
          email_masked?: string | null
          existing_session_present?: boolean | null
          existing_session_user_matches?: boolean | null
          id?: string
          invite_mode?: string | null
          login_request_count?: number | null
          navigation_type?: string | null
          normalized_email?: string | null
          page_url?: string | null
          path?: string | null
          phase: string
          query_keys?: string[] | null
          redirect_count?: number | null
          redirect_present?: boolean | null
          referrer_domain?: string | null
          refresh_token_present?: boolean | null
          user_agent?: string | null
        }
        Update: {
          app_profile_exists?: boolean | null
          app_role_count?: number | null
          attempt_id?: string | null
          auth_banned?: boolean | null
          auth_email_confirmed?: boolean | null
          auth_error_code?: string | null
          auth_error_message?: string | null
          auth_error_name?: string | null
          auth_error_status?: string | null
          auth_has_password?: boolean | null
          auth_identity_count?: number | null
          auth_last_sign_in_at?: string | null
          auth_providers?: string[] | null
          auth_response?: Json | null
          auth_user_exists?: boolean | null
          created_at?: string
          domain?: string | null
          duplicate_auth_requests?: boolean | null
          duplicate_blocked?: boolean | null
          email_hash?: string | null
          email_masked?: string | null
          existing_session_present?: boolean | null
          existing_session_user_matches?: boolean | null
          id?: string
          invite_mode?: string | null
          login_request_count?: number | null
          navigation_type?: string | null
          normalized_email?: string | null
          page_url?: string | null
          path?: string | null
          phase?: string
          query_keys?: string[] | null
          redirect_count?: number | null
          redirect_present?: boolean | null
          referrer_domain?: string | null
          refresh_token_present?: boolean | null
          user_agent?: string | null
        }
        Relationships: []
      }
      auth_login_diagnostics: {
        Row: {
          active_session_before: boolean | null
          active_session_user_matches: boolean | null
          attempt_id: string | null
          auth_error_code: string | null
          auth_error_message: string | null
          auth_error_name: string | null
          auth_error_status: string | null
          banned: boolean | null
          created_at: string
          domain: string | null
          duplicate_blocked: boolean | null
          email_confirmed: boolean | null
          email_hash: string | null
          email_masked: string | null
          has_password: boolean | null
          id: string
          identity_count: number | null
          invite_mode: string | null
          login_request_count: number | null
          navigation_type: string | null
          normalized_email: string | null
          path: string | null
          phase: string
          providers: string[] | null
          query_keys: string[] | null
          redirect_count: number | null
          referrer_domain: string | null
          user_agent: string | null
          user_exists: boolean | null
        }
        Insert: {
          active_session_before?: boolean | null
          active_session_user_matches?: boolean | null
          attempt_id?: string | null
          auth_error_code?: string | null
          auth_error_message?: string | null
          auth_error_name?: string | null
          auth_error_status?: string | null
          banned?: boolean | null
          created_at?: string
          domain?: string | null
          duplicate_blocked?: boolean | null
          email_confirmed?: boolean | null
          email_hash?: string | null
          email_masked?: string | null
          has_password?: boolean | null
          id?: string
          identity_count?: number | null
          invite_mode?: string | null
          login_request_count?: number | null
          navigation_type?: string | null
          normalized_email?: string | null
          path?: string | null
          phase: string
          providers?: string[] | null
          query_keys?: string[] | null
          redirect_count?: number | null
          referrer_domain?: string | null
          user_agent?: string | null
          user_exists?: boolean | null
        }
        Update: {
          active_session_before?: boolean | null
          active_session_user_matches?: boolean | null
          attempt_id?: string | null
          auth_error_code?: string | null
          auth_error_message?: string | null
          auth_error_name?: string | null
          auth_error_status?: string | null
          banned?: boolean | null
          created_at?: string
          domain?: string | null
          duplicate_blocked?: boolean | null
          email_confirmed?: boolean | null
          email_hash?: string | null
          email_masked?: string | null
          has_password?: boolean | null
          id?: string
          identity_count?: number | null
          invite_mode?: string | null
          login_request_count?: number | null
          navigation_type?: string | null
          normalized_email?: string | null
          path?: string | null
          phase?: string
          providers?: string[] | null
          query_keys?: string[] | null
          redirect_count?: number | null
          referrer_domain?: string | null
          user_agent?: string | null
          user_exists?: boolean | null
        }
        Relationships: []
      }
      banned_words: {
        Row: {
          created_at: string
          id: string
          language: string | null
          severity: string
          word: string
        }
        Insert: {
          created_at?: string
          id?: string
          language?: string | null
          severity?: string
          word: string
        }
        Update: {
          created_at?: string
          id?: string
          language?: string | null
          severity?: string
          word?: string
        }
        Relationships: []
      }
      corpus_insights: {
        Row: {
          created_at: string
          created_by: string | null
          dialect_markers: Json
          frequent_patterns: Json
          id: string
          language_profile_id: string
          module_id: string | null
          module_material_id: string | null
          summary: string | null
          updated_at: string
          vocabulary_frequency: Json
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          dialect_markers?: Json
          frequent_patterns?: Json
          id?: string
          language_profile_id: string
          module_id?: string | null
          module_material_id?: string | null
          summary?: string | null
          updated_at?: string
          vocabulary_frequency?: Json
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dialect_markers?: Json
          frequent_patterns?: Json
          id?: string
          language_profile_id?: string
          module_id?: string | null
          module_material_id?: string | null
          summary?: string | null
          updated_at?: string
          vocabulary_frequency?: Json
        }
        Relationships: [
          {
            foreignKeyName: "corpus_insights_language_profile_id_fkey"
            columns: ["language_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corpus_insights_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corpus_insights_module_material_id_fkey"
            columns: ["module_material_id"]
            isOneToOne: false
            referencedRelation: "module_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          assigned_by_teacher_id: string | null
          cover_color: string | null
          created_at: string
          description: string | null
          id: string
          language_profile_id: string | null
          name: string
          order_index: number
          owner_id: string
          source_course_id: string | null
          updated_at: string
        }
        Insert: {
          assigned_by_teacher_id?: string | null
          cover_color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          language_profile_id?: string | null
          name: string
          order_index?: number
          owner_id: string
          source_course_id?: string | null
          updated_at?: string
        }
        Update: {
          assigned_by_teacher_id?: string | null
          cover_color?: string | null
          created_at?: string
          description?: string | null
          id?: string
          language_profile_id?: string | null
          name?: string
          order_index?: number
          owner_id?: string
          source_course_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_new_language_profile_id_fkey"
            columns: ["language_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_source_course_id_fkey"
            columns: ["source_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_goals: {
        Row: {
          created_at: string
          date: string
          earned_xp: number
          exercises_completed: number
          id: string
          target_xp: number
          user_id: string
          words_learned: number
        }
        Insert: {
          created_at?: string
          date?: string
          earned_xp?: number
          exercises_completed?: number
          id?: string
          target_xp?: number
          user_id: string
          words_learned?: number
        }
        Update: {
          created_at?: string
          date?: string
          earned_xp?: number
          exercises_completed?: number
          id?: string
          target_xp?: number
          user_id?: string
          words_learned?: number
        }
        Relationships: []
      }
      dish_image_cache: {
        Row: {
          created_at: string
          dish_name: string | null
          hits: number
          id: string
          image_url: string | null
          language_code: string
          last_used_at: string
          source: string
          updated_at: string
          wikipedia_title: string
        }
        Insert: {
          created_at?: string
          dish_name?: string | null
          hits?: number
          id?: string
          image_url?: string | null
          language_code: string
          last_used_at?: string
          source?: string
          updated_at?: string
          wikipedia_title: string
        }
        Update: {
          created_at?: string
          dish_name?: string | null
          hits?: number
          id?: string
          image_url?: string | null
          language_code?: string
          last_used_at?: string
          source?: string
          updated_at?: string
          wikipedia_title?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      exercise_content_cache: {
        Row: {
          cache_key: string
          corrections_applied: number
          created_at: string
          exercise_type: string
          hits: number
          id: string
          language_profile_id: string | null
          last_used_at: string
          learner_level: string | null
          settings: Json
          target_language: string | null
          topic: string | null
          updated_at: string
          word_signature: string
        }
        Insert: {
          cache_key: string
          corrections_applied?: number
          created_at?: string
          exercise_type: string
          hits?: number
          id?: string
          language_profile_id?: string | null
          last_used_at?: string
          learner_level?: string | null
          settings: Json
          target_language?: string | null
          topic?: string | null
          updated_at?: string
          word_signature: string
        }
        Update: {
          cache_key?: string
          corrections_applied?: number
          created_at?: string
          exercise_type?: string
          hits?: number
          id?: string
          language_profile_id?: string | null
          last_used_at?: string
          learner_level?: string | null
          settings?: Json
          target_language?: string | null
          topic?: string | null
          updated_at?: string
          word_signature?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_content_cache_language_profile_id_fkey"
            columns: ["language_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_facts: {
        Row: {
          fact_content: string
          fact_type: string
          id: string
          language_code: string
          language_name: string
          saved_at: string
          user_id: string
        }
        Insert: {
          fact_content: string
          fact_type: string
          id?: string
          language_code: string
          language_name: string
          saved_at?: string
          user_id: string
        }
        Update: {
          fact_content?: string
          fact_type?: string
          id?: string
          language_code?: string
          language_name?: string
          saved_at?: string
          user_id?: string
        }
        Relationships: []
      }
      feed_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_post_modules: {
        Row: {
          created_at: string
          id: string
          module_id: string
          order_index: number
          post_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          module_id: string
          order_index?: number
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          module_id?: string
          order_index?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_post_modules_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_post_modules_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_posts: {
        Row: {
          author_id: string
          content_id: string
          content_type: string
          copies_count: number
          cover_image_url: string | null
          created_at: string
          description: string | null
          id: string
          likes_count: number
          status: string
          target_language: string | null
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          content_id: string
          content_type: string
          copies_count?: number
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          likes_count?: number
          status?: string
          target_language?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content_id?: string
          content_type?: string
          copies_count?: number
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          likes_count?: number
          status?: string
          target_language?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      feed_reports: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reason: string
          reporter_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reason: string
          reporter_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reason?: string
          reporter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      froggy_game_sessions: {
        Row: {
          accuracy: number
          completed_at: string
          correct_answers: number
          created_at: string
          duration_seconds: number
          game_id: string | null
          id: string
          incorrect_answers: number
          lesson_id: string | null
          module_id: string | null
          questions: Json
          score: number
          started_at: string | null
          total_questions: number
          user_id: string | null
        }
        Insert: {
          accuracy?: number
          completed_at?: string
          correct_answers?: number
          created_at?: string
          duration_seconds?: number
          game_id?: string | null
          id?: string
          incorrect_answers?: number
          lesson_id?: string | null
          module_id?: string | null
          questions?: Json
          score?: number
          started_at?: string | null
          total_questions?: number
          user_id?: string | null
        }
        Update: {
          accuracy?: number
          completed_at?: string
          correct_answers?: number
          created_at?: string
          duration_seconds?: number
          game_id?: string | null
          id?: string
          incorrect_answers?: number
          lesson_id?: string | null
          module_id?: string | null
          questions?: Json
          score?: number
          started_at?: string | null
          total_questions?: number
          user_id?: string | null
        }
        Relationships: []
      }
      invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          inviter_id: string
          relationship_type: string
          status: string
          token: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          inviter_id: string
          relationship_type?: string
          status?: string
          token: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          inviter_id?: string
          relationship_type?: string
          status?: string
          token?: string
        }
        Relationships: []
      }
      language_learned_rules: {
        Row: {
          confidence: number
          created_at: string
          created_by: string | null
          embedding: string | null
          evidence_count: number
          id: string
          language_profile_id: string
          rule_category: string
          rule_detail: Json
          rule_summary: string
          source: string
          status: string
          updated_at: string
          validated_at: string | null
          validated_by: string | null
          validation_notes: string | null
        }
        Insert: {
          confidence?: number
          created_at?: string
          created_by?: string | null
          embedding?: string | null
          evidence_count?: number
          id?: string
          language_profile_id: string
          rule_category: string
          rule_detail?: Json
          rule_summary: string
          source: string
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          validation_notes?: string | null
        }
        Update: {
          confidence?: number
          created_at?: string
          created_by?: string | null
          embedding?: string | null
          evidence_count?: number
          id?: string
          language_profile_id?: string
          rule_category?: string
          rule_detail?: Json
          rule_summary?: string
          source?: string
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          validation_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "language_learned_rules_language_profile_id_fkey"
            columns: ["language_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      language_profiles: {
        Row: {
          analysis_version: string
          common_difficulties: Json | null
          confidence_score: number | null
          confirmation_test_data: Json | null
          core_vocabulary: Json | null
          created_at: string
          created_by: string | null
          cultural_context: Json | null
          cultural_notes: string | null
          dialect_label: string | null
          documentation_level: string | null
          functional_words: Json | null
          generation_mode: string | null
          generation_risks: Json | null
          grammatical_categories: Json | null
          id: string
          is_confirmed: boolean
          is_dialect: boolean
          language_code: string
          language_family: string | null
          language_name: string
          language_subfamily: string | null
          language_variant: string | null
          learning_sequence: Json | null
          morphological_profile: Json | null
          morphological_type: string | null
          parent_profile_id: string | null
          phonetic_system: Json | null
          phonological_processes: Json | null
          syntactic_features: Json | null
          syntactic_profile: Json | null
          teacher_examples: Json
          typical_mistakes: Json | null
          uncertain_areas: Json | null
          updated_at: string
          word_formation_patterns: Json | null
          word_order: string | null
          writing_system: string | null
        }
        Insert: {
          analysis_version?: string
          common_difficulties?: Json | null
          confidence_score?: number | null
          confirmation_test_data?: Json | null
          core_vocabulary?: Json | null
          created_at?: string
          created_by?: string | null
          cultural_context?: Json | null
          cultural_notes?: string | null
          dialect_label?: string | null
          documentation_level?: string | null
          functional_words?: Json | null
          generation_mode?: string | null
          generation_risks?: Json | null
          grammatical_categories?: Json | null
          id?: string
          is_confirmed?: boolean
          is_dialect?: boolean
          language_code: string
          language_family?: string | null
          language_name: string
          language_subfamily?: string | null
          language_variant?: string | null
          learning_sequence?: Json | null
          morphological_profile?: Json | null
          morphological_type?: string | null
          parent_profile_id?: string | null
          phonetic_system?: Json | null
          phonological_processes?: Json | null
          syntactic_features?: Json | null
          syntactic_profile?: Json | null
          teacher_examples?: Json
          typical_mistakes?: Json | null
          uncertain_areas?: Json | null
          updated_at?: string
          word_formation_patterns?: Json | null
          word_order?: string | null
          writing_system?: string | null
        }
        Update: {
          analysis_version?: string
          common_difficulties?: Json | null
          confidence_score?: number | null
          confirmation_test_data?: Json | null
          core_vocabulary?: Json | null
          created_at?: string
          created_by?: string | null
          cultural_context?: Json | null
          cultural_notes?: string | null
          dialect_label?: string | null
          documentation_level?: string | null
          functional_words?: Json | null
          generation_mode?: string | null
          generation_risks?: Json | null
          grammatical_categories?: Json | null
          id?: string
          is_confirmed?: boolean
          is_dialect?: boolean
          language_code?: string
          language_family?: string | null
          language_name?: string
          language_subfamily?: string | null
          language_variant?: string | null
          learning_sequence?: Json | null
          morphological_profile?: Json | null
          morphological_type?: string | null
          parent_profile_id?: string | null
          phonetic_system?: Json | null
          phonological_processes?: Json | null
          syntactic_features?: Json | null
          syntactic_profile?: Json | null
          teacher_examples?: Json
          typical_mistakes?: Json | null
          uncertain_areas?: Json | null
          updated_at?: string
          word_formation_patterns?: Json | null
          word_order?: string | null
          writing_system?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "language_profiles_parent_profile_id_fkey"
            columns: ["parent_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_activities: {
        Row: {
          activity_type: string
          created_at: string
          id: string
          lesson_id: string
          order_index: number
          settings: Json | null
          title: string | null
        }
        Insert: {
          activity_type: string
          created_at?: string
          id?: string
          lesson_id: string
          order_index?: number
          settings?: Json | null
          title?: string | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          id?: string
          lesson_id?: string
          order_index?: number
          settings?: Json | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_activities_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_blocks: {
        Row: {
          block_type: string
          content: string | null
          created_at: string
          file_name: string | null
          file_url: string | null
          game_type: string | null
          id: string
          lesson_id: string
          order_index: number
          settings: Json | null
          title: string | null
          updated_at: string
        }
        Insert: {
          block_type: string
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_url?: string | null
          game_type?: string | null
          id?: string
          lesson_id: string
          order_index?: number
          settings?: Json | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          block_type?: string
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_url?: string | null
          game_type?: string | null
          id?: string
          lesson_id?: string
          order_index?: number
          settings?: Json | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_blocks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          lesson_id: string
          score: number | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          lesson_id: string
          score?: number | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          lesson_id?: string
          score?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_words: {
        Row: {
          added_at: string
          lesson_id: string
          word_id: string
        }
        Insert: {
          added_at?: string
          lesson_id: string
          word_id: string
        }
        Update: {
          added_at?: string
          lesson_id?: string
          word_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_words_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_words_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "words"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          module_id: string
          order_index: number
          public_token: string | null
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          module_id: string
          order_index?: number
          public_token?: string | null
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          module_id?: string
          order_index?: number
          public_token?: string | null
          title?: string
        }
        Relationships: []
      }
      module_game_configs: {
        Row: {
          created_at: string
          created_by: string
          game_type: string
          id: string
          module_id: string
          settings: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          game_type: string
          id?: string
          module_id: string
          settings?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          game_type?: string
          id?: string
          module_id?: string
          settings?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_game_configs_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      module_materials: {
        Row: {
          content: string | null
          created_at: string
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          material_type: string
          mime_type: string | null
          module_id: string
          order_index: number
          owner_id: string
          title: string | null
          updated_at: string
        }
        Insert: {
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          material_type: string
          mime_type?: string | null
          module_id: string
          order_index?: number
          owner_id: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          content?: string | null
          created_at?: string
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          material_type?: string
          mime_type?: string | null
          module_id?: string
          order_index?: number
          owner_id?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      modules: {
        Row: {
          age_group: string | null
          content_type: string | null
          course_id: string | null
          cover_image_url: string | null
          created_at: string
          description: string | null
          difficulty: Database["public"]["Enums"]["difficulty_level"] | null
          id: string
          is_public: boolean
          language_profile_id: string | null
          native_language: string
          owner_id: string
          recommended_from_post_id: string | null
          target_language: string
          title: string
          topics: string[]
          updated_at: string
          work_format: string[]
        }
        Insert: {
          age_group?: string | null
          content_type?: string | null
          course_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["difficulty_level"] | null
          id?: string
          is_public?: boolean
          language_profile_id?: string | null
          native_language?: string
          owner_id: string
          recommended_from_post_id?: string | null
          target_language?: string
          title: string
          topics?: string[]
          updated_at?: string
          work_format?: string[]
        }
        Update: {
          age_group?: string | null
          content_type?: string | null
          course_id?: string | null
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["difficulty_level"] | null
          id?: string
          is_public?: boolean
          language_profile_id?: string | null
          native_language?: string
          owner_id?: string
          recommended_from_post_id?: string | null
          target_language?: string
          title?: string
          topics?: string[]
          updated_at?: string
          work_format?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modules_language_profile_id_fkey"
            columns: ["language_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pedagogical_engine_logs: {
        Row: {
          ai_model: string | null
          created_at: string
          duration_ms: number | null
          function_name: string
          id: string
          pedagogical_spec: Json | null
          quality_passed: boolean | null
          quality_report: Json | null
          request_context: Json
          user_id: string
        }
        Insert: {
          ai_model?: string | null
          created_at?: string
          duration_ms?: number | null
          function_name?: string
          id?: string
          pedagogical_spec?: Json | null
          quality_passed?: boolean | null
          quality_report?: Json | null
          request_context?: Json
          user_id: string
        }
        Update: {
          ai_model?: string | null
          created_at?: string
          duration_ms?: number | null
          function_name?: string
          id?: string
          pedagogical_spec?: Json | null
          quality_passed?: boolean | null
          quality_report?: Json | null
          request_context?: Json
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          daily_xp_goal: number
          display_name: string
          id: string
          last_activity_at: string | null
          learning_goals: string[]
          learning_language: string | null
          learning_material_mode: string | null
          level: number
          onboarding_completed: boolean
          proficiency_level: string | null
          streak_days: number
          teaching_audience: string[]
          teaching_format: string[]
          updated_at: string
          xp: number
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          daily_xp_goal?: number
          display_name: string
          id: string
          last_activity_at?: string | null
          learning_goals?: string[]
          learning_language?: string | null
          learning_material_mode?: string | null
          level?: number
          onboarding_completed?: boolean
          proficiency_level?: string | null
          streak_days?: number
          teaching_audience?: string[]
          teaching_format?: string[]
          updated_at?: string
          xp?: number
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          daily_xp_goal?: number
          display_name?: string
          id?: string
          last_activity_at?: string | null
          learning_goals?: string[]
          learning_language?: string | null
          learning_material_mode?: string | null
          level?: number
          onboarding_completed?: boolean
          proficiency_level?: string | null
          streak_days?: number
          teaching_audience?: string[]
          teaching_format?: string[]
          updated_at?: string
          xp?: number
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          function_name: string
          id: string
          request_count: number
          user_id: string
          window_start: string
        }
        Insert: {
          function_name: string
          id?: string
          request_count?: number
          user_id: string
          window_start?: string
        }
        Update: {
          function_name?: string
          id?: string
          request_count?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      shared_games: {
        Row: {
          created_at: string
          created_by: string
          game_type: string
          id: string
          is_active: boolean
          lesson_id: string
          public_token: string
        }
        Insert: {
          created_at?: string
          created_by: string
          game_type: string
          id?: string
          is_active?: boolean
          lesson_id: string
          public_token: string
        }
        Update: {
          created_at?: string
          created_by?: string
          game_type?: string
          id?: string
          is_active?: boolean
          lesson_id?: string
          public_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_games_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      student_assignments: {
        Row: {
          assignment_type: string
          completed_at: string | null
          created_at: string
          description: string | null
          due_date: string | null
          game_type: string | null
          id: string
          is_completed: boolean
          lesson_id: string | null
          module_id: string | null
          student_id: string
          teacher_id: string
          title: string
          updated_at: string
          word_ids: string[] | null
        }
        Insert: {
          assignment_type?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          game_type?: string | null
          id?: string
          is_completed?: boolean
          lesson_id?: string | null
          module_id?: string | null
          student_id: string
          teacher_id: string
          title: string
          updated_at?: string
          word_ids?: string[] | null
        }
        Update: {
          assignment_type?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          game_type?: string | null
          id?: string
          is_completed?: boolean
          lesson_id?: string | null
          module_id?: string | null
          student_id?: string
          teacher_id?: string
          title?: string
          updated_at?: string
          word_ids?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "student_assignments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      teacher_games: {
        Row: {
          content: Json
          course_id: string | null
          created_at: string
          description: string | null
          game_type: string
          grammar_topic: string | null
          id: string
          is_active: boolean
          is_public: boolean
          language_profile_id: string | null
          module_id: string | null
          owner_id: string
          public_token: string | null
          title: string
          updated_at: string
        }
        Insert: {
          content?: Json
          course_id?: string | null
          created_at?: string
          description?: string | null
          game_type: string
          grammar_topic?: string | null
          id?: string
          is_active?: boolean
          is_public?: boolean
          language_profile_id?: string | null
          module_id?: string | null
          owner_id: string
          public_token?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          content?: Json
          course_id?: string | null
          created_at?: string
          description?: string | null
          game_type?: string
          grammar_topic?: string | null
          id?: string
          is_active?: boolean
          is_public?: boolean
          language_profile_id?: string | null
          module_id?: string | null
          owner_id?: string
          public_token?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_games_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_games_language_profile_id_fkey"
            columns: ["language_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_games_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_id: string
          earned_at: string
          id: string
          user_id: string
        }
        Insert: {
          achievement_id: string
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          achievement_id?: string
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
        ]
      }
      user_answers: {
        Row: {
          created_at: string
          exercise_type: string
          id: string
          is_correct: boolean
          response_time_ms: number | null
          user_answer: string | null
          user_id: string
          word_id: string
        }
        Insert: {
          created_at?: string
          exercise_type: string
          id?: string
          is_correct: boolean
          response_time_ms?: number | null
          user_answer?: string | null
          user_id: string
          word_id: string
        }
        Update: {
          created_at?: string
          exercise_type?: string
          id?: string
          is_correct?: boolean
          response_time_ms?: number | null
          user_answer?: string | null
          user_id?: string
          word_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_answers_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "words"
            referencedColumns: ["id"]
          },
        ]
      }
      user_consents: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          privacy_accepted_at: string
          privacy_version: string
          terms_accepted_at: string
          terms_version: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          privacy_accepted_at?: string
          privacy_version?: string
          terms_accepted_at?: string
          terms_version?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          privacy_accepted_at?: string
          privacy_version?: string
          terms_accepted_at?: string
          terms_version?: string
          user_id?: string
        }
        Relationships: []
      }
      user_corrections: {
        Row: {
          corrected_text: string
          course_id: string | null
          created_at: string
          diff_analysis: Json | null
          exercise_type: string | null
          extracted_rule_id: string | null
          id: string
          language_profile_id: string | null
          lesson_id: string | null
          module_id: string | null
          original_text: string
          processed: boolean
          updated_at: string
          user_comment: string | null
          user_id: string
        }
        Insert: {
          corrected_text: string
          course_id?: string | null
          created_at?: string
          diff_analysis?: Json | null
          exercise_type?: string | null
          extracted_rule_id?: string | null
          id?: string
          language_profile_id?: string | null
          lesson_id?: string | null
          module_id?: string | null
          original_text: string
          processed?: boolean
          updated_at?: string
          user_comment?: string | null
          user_id: string
        }
        Update: {
          corrected_text?: string
          course_id?: string | null
          created_at?: string
          diff_analysis?: Json | null
          exercise_type?: string | null
          extracted_rule_id?: string | null
          id?: string
          language_profile_id?: string | null
          lesson_id?: string | null
          module_id?: string | null
          original_text?: string
          processed?: boolean
          updated_at?: string
          user_comment?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_corrections_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_corrections_extracted_rule_id_fkey"
            columns: ["extracted_rule_id"]
            isOneToOne: false
            referencedRelation: "language_learned_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_corrections_language_profile_id_fkey"
            columns: ["language_profile_id"]
            isOneToOne: false
            referencedRelation: "language_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_corrections_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_corrections_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      user_dictionary: {
        Row: {
          added_at: string
          id: string
          user_id: string
          word_id: string
        }
        Insert: {
          added_at?: string
          id?: string
          user_id: string
          word_id: string
        }
        Update: {
          added_at?: string
          id?: string
          user_id?: string
          word_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_dictionary_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "words"
            referencedColumns: ["id"]
          },
        ]
      }
      user_relationships: {
        Row: {
          assigned_language: string | null
          child_user_id: string
          created_at: string
          id: string
          parent_user_id: string
          relationship_type: string
        }
        Insert: {
          assigned_language?: string | null
          child_user_id: string
          created_at?: string
          id?: string
          parent_user_id: string
          relationship_type: string
        }
        Update: {
          assigned_language?: string | null
          child_user_id?: string
          created_at?: string
          id?: string
          parent_user_id?: string
          relationship_type?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      word_mastery: {
        Row: {
          correct_count: number
          created_at: string
          id: string
          incorrect_count: number
          last_reviewed_at: string | null
          mastery_level: number
          next_review_at: string | null
          streak: number
          updated_at: string
          user_id: string
          word_id: string
        }
        Insert: {
          correct_count?: number
          created_at?: string
          id?: string
          incorrect_count?: number
          last_reviewed_at?: string | null
          mastery_level?: number
          next_review_at?: string | null
          streak?: number
          updated_at?: string
          user_id: string
          word_id: string
        }
        Update: {
          correct_count?: number
          created_at?: string
          id?: string
          incorrect_count?: number
          last_reviewed_at?: string | null
          mastery_level?: number
          next_review_at?: string | null
          streak?: number
          updated_at?: string
          user_id?: string
          word_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "word_mastery_word_id_fkey"
            columns: ["word_id"]
            isOneToOne: false
            referencedRelation: "words"
            referencedColumns: ["id"]
          },
        ]
      }
      words: {
        Row: {
          audio_url: string | null
          created_at: string
          difficulty: Database["public"]["Enums"]["difficulty_level"] | null
          example_sentence: string | null
          example_translation: string | null
          id: string
          image_url: string | null
          lesson_id: string | null
          module_id: string | null
          transcription: string | null
          translation: string
          word: string
        }
        Insert: {
          audio_url?: string | null
          created_at?: string
          difficulty?: Database["public"]["Enums"]["difficulty_level"] | null
          example_sentence?: string | null
          example_translation?: string | null
          id?: string
          image_url?: string | null
          lesson_id?: string | null
          module_id?: string | null
          transcription?: string | null
          translation: string
          word: string
        }
        Update: {
          audio_url?: string | null
          created_at?: string
          difficulty?: Database["public"]["Enums"]["difficulty_level"] | null
          example_sentence?: string | null
          example_translation?: string | null
          id?: string
          image_url?: string | null
          lesson_id?: string | null
          module_id?: string | null
          transcription?: string | null
          translation?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "words_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_direct_invite: {
        Args: { _inviter_id: string; _user_id: string }
        Returns: boolean
      }
      accept_invitation: {
        Args: { _token: string; _user_id: string }
        Returns: boolean
      }
      auth_login_state_lookup: {
        Args: { _email: string }
        Returns: {
          banned: boolean
          email_confirmed: boolean
          has_password: boolean
          identity_count: number
          last_sign_in_at: string
          profile_exists: boolean
          providers: string[]
          role_count: number
          user_exists: boolean
        }[]
      }
      check_banned_words: { Args: { _text: string }; Returns: string[] }
      check_rate_limit: {
        Args: {
          _function_name: string
          _max_requests: number
          _user_id: string
          _window_seconds: number
        }
        Returns: boolean
      }
      cleanup_email_unsubscribe_tokens: { Args: never; Returns: number }
      copy_feed_module_to_course: {
        Args: {
          _module_id?: string
          _post_id: string
          _target_course_id?: string
        }
        Returns: string
      }
      copy_feed_teacher_game: {
        Args: { _post_id: string; _target_module_id?: string }
        Returns: string
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: { Args: never; Returns: undefined }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      feed_post_module_ids: { Args: { _post_id: string }; Returns: string[] }
      get_courses_with_stats: {
        Args: { _user_id: string }
        Returns: {
          cover_color: string
          created_at: string
          description: string
          id: string
          language_profile_id: string
          module_count: number
          name: string
          order_index: number
          owner_id: string
          total_words: number
          updated_at: string
        }[]
      }
      get_feed_lesson_preview: {
        Args: { _lesson_id: string; _post_id: string }
        Returns: {
          blocks: Json
          lesson_description: string
          lesson_id: string
          lesson_title: string
          module_cover_image_url: string
          module_id: string
          words: Json
        }[]
      }
      get_feed_module_preview: {
        Args: { _module_id?: string; _post_id: string }
        Returns: {
          lessons: Json
          module_age_group: string
          module_cover_image_url: string
          module_description: string
          module_difficulty: string
          module_id: string
          module_lesson_count: number
          module_target_language: string
          module_title: string
          module_topics: string[]
          module_word_count: number
        }[]
      }
      get_feed_posts: {
        Args: { _languages?: string[]; _limit?: number; _offset?: number }
        Returns: {
          author_avatar_url: string
          author_id: string
          author_name: string
          author_role: string
          content_id: string
          content_type: string
          copies_count: number
          cover_image_url: string
          created_at: string
          description: string
          id: string
          liked_by_me: boolean
          likes_count: number
          module_age_group: string
          module_difficulty: string
          module_lesson_count: number
          module_topics: string[]
          module_word_count: number
          post_modules: Json
          target_language: string
          title: string
        }[]
      }
      get_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          expires_at: string
          id: string
          inviter_id: string
          relationship_type: string
          status: string
        }[]
      }
      get_inviter_info: {
        Args: { _inviter_id: string }
        Returns: {
          display_name: string
          relationship_type: string
        }[]
      }
      get_modules_with_stats: {
        Args: { _user_id: string }
        Returns: {
          course_id: string
          cover_image_url: string
          created_at: string
          description: string
          difficulty: string
          id: string
          is_public: boolean
          lesson_count: number
          native_language: string
          owner_id: string
          target_language: string
          title: string
          updated_at: string
          word_count: number
        }[]
      }
      get_public_game: {
        Args: { _token: string }
        Returns: {
          game_type: string
          id: string
          lesson_id: string
          lesson_title: string
          module_id: string
          module_title: string
        }[]
      }
      get_public_lesson: {
        Args: { _token: string }
        Returns: {
          description: string
          id: string
          module_cover: string
          module_id: string
          module_title: string
          title: string
        }[]
      }
      get_public_teacher_game: {
        Args: { _token: string }
        Returns: {
          content: Json
          description: string
          game_type: string
          grammar_topic: string
          id: string
          language_profile_id: string
          module_id: string
          module_title: string
          title: string
        }[]
      }
      get_top_learned_rules: {
        Args: { max_rules?: number; profile_id: string }
        Returns: {
          confidence: number
          evidence_count: number
          id: string
          rule_category: string
          rule_detail: Json
          rule_summary: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_supervisor_of: {
        Args: { _child_id: string; _supervisor_id: string }
        Returns: boolean
      }
      match_learned_rules: {
        Args: {
          match_count?: number
          min_similarity?: number
          profile_id: string
          query_embedding: string
        }
        Returns: {
          confidence: number
          evidence_count: number
          id: string
          rule_category: string
          rule_detail: Json
          rule_summary: string
          similarity: number
          status: string
        }[]
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      recommend_feed_modules: {
        Args: {
          _age_group?: string
          _language: string
          _level?: string
          _limit?: number
          _min_score?: number
          _topics?: string[]
          _work_formats?: string[]
        }
        Returns: {
          age_group: string
          content_type: string
          copies_count: number
          cover_image_url: string
          description: string
          difficulty: string
          lesson_count: number
          likes_count: number
          module_id: string
          post_id: string
          score: number
          target_language: string
          title: string
          topics: string[]
          word_count: number
          work_format: string[]
        }[]
      }
      set_initial_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      toggle_feed_like: { Args: { _post_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "student" | "teacher" | "parent" | "moderator"
      difficulty_level: "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "teacher", "parent", "moderator"],
      difficulty_level: ["A0", "A1", "A2", "B1", "B2", "C1", "C2"],
    },
  },
} as const
