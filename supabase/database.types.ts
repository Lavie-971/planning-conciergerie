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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agenda_events: {
        Row: {
          all_day: boolean | null
          apartment_id: string | null
          category: string | null
          completed: boolean | null
          created_at: string | null
          description: string | null
          end_at: string | null
          id: string
          location: string | null
          reminder_minutes: number | null
          start_at: string
          title: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean | null
          apartment_id?: string | null
          category?: string | null
          completed?: boolean | null
          created_at?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          location?: string | null
          reminder_minutes?: number | null
          start_at: string
          title: string
          updated_at?: string | null
          user_id?: string
        }
        Update: {
          all_day?: boolean | null
          apartment_id?: string | null
          category?: string | null
          completed?: boolean | null
          created_at?: string | null
          description?: string | null
          end_at?: string | null
          id?: string
          location?: string | null
          reminder_minutes?: number | null
          start_at?: string
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      apartments: {
        Row: {
          data: NonNullable<Json>
          deleted: boolean
          id: string
          public_contract_end_date: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          deleted?: boolean
          id: string
          public_contract_end_date?: never
          updated_at?: string
          user_id?: string
        }
        Update: {
          data?: NonNullable<Json>
          deleted?: boolean
          id?: string
          public_contract_end_date?: never
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          data: NonNullable<Json>
          deleted: boolean
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          deleted?: boolean
          id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          data?: NonNullable<Json>
          deleted?: boolean
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      guest_review_tokens: {
        Row: {
          booking_id: string
          created_at: string
          expires_at: string
          guest_name: string
          id: string
          listing_id: string
          owner_user_id: string
          token_hash: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at?: string
          expires_at: string
          guest_name?: string
          id?: string
          listing_id: string
          owner_user_id: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          booking_id?: string
          created_at?: string
          expires_at?: string
          guest_name?: string
          id?: string
          listing_id?: string
          owner_user_id?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_review_tokens_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_review_tokens_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings_public"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_reviews: {
        Row: {
          booking_id: string | null
          comment: string
          created_at: string
          display_name: string
          id: string
          is_published: boolean
          listing_id: string
          rating: number
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          comment?: string
          created_at?: string
          display_name?: string
          id?: string
          is_published?: boolean
          listing_id: string
          rating: number
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          booking_id?: string | null
          comment?: string
          created_at?: string
          display_name?: string
          id?: string
          is_published?: boolean
          listing_id?: string
          rating?: number
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings_public"
            referencedColumns: ["id"]
          },
        ]
      }
      owner_access_tokens: {
        Row: {
          apartment_id: string
          created_at: string
          expires_at: string
          id: string
          owner_email: string | null
          rate_window_count: number
          rate_window_started_at: string
          revoked_at: string | null
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          apartment_id: string
          created_at?: string
          expires_at?: string
          id?: string
          owner_email?: string | null
          rate_window_count?: number
          rate_window_started_at?: string
          revoked_at?: string | null
          token_hash: string
          user_id: string
        }
        Update: {
          apartment_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          owner_email?: string | null
          rate_window_count?: number
          rate_window_started_at?: string
          revoked_at?: string | null
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      personal_agenda_events: {
        Row: {
          data: NonNullable<Json>
          deleted: boolean
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          deleted?: boolean
          id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          data?: NonNullable<Json>
          deleted?: boolean
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      public_booking_rate_limits: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
          listing_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip_hash: string
          listing_id: string
        }
        Update: {
          created_at?: string
          id?: never
          ip_hash?: string
          listing_id?: string
        }
        Relationships: []
      }
      public_booking_requests: {
        Row: {
          adults: number
          apartment_id: string
          babies: number
          booking_id: string | null
          checkin: string
          checkout: string
          children: number
          created_at: string
          decided_at: string | null
          decision_note: string
          expires_at: string
          guest_email: string
          guest_name: string
          guest_phone: string
          id: string
          listing_id: string
          message: string
          owner_user_id: string
          site_slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adults?: number
          apartment_id: string
          babies?: number
          booking_id?: string | null
          checkin: string
          checkout: string
          children?: number
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          expires_at?: string
          guest_email: string
          guest_name: string
          guest_phone?: string
          id?: string
          listing_id: string
          message?: string
          owner_user_id: string
          site_slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          adults?: number
          apartment_id?: string
          babies?: number
          booking_id?: string | null
          checkin?: string
          checkout?: string
          children?: number
          created_at?: string
          decided_at?: string | null
          decision_note?: string
          expires_at?: string
          guest_email?: string
          guest_name?: string
          guest_phone?: string
          id?: string
          listing_id?: string
          message?: string
          owner_user_id?: string
          site_slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_booking_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "public_booking_requests_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings_public"
            referencedColumns: ["id"]
          },
        ]
      }
      public_listing_availability_rate_limits: {
        Row: {
          created_at: string
          id: number
          ip_hash: string
          listing_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          ip_hash: string
          listing_id: string
        }
        Update: {
          created_at?: string
          id?: never
          ip_hash?: string
          listing_id?: string
        }
        Relationships: []
      }
      public_listings: {
        Row: {
          amenities: string[]
          apartment_id: string
          bathroom_count: number | null
          bedroom_count: number | null
          created_at: string
          currency: string
          description: string
          display_order: number
          id: string
          is_published: boolean
          location: string
          max_guests: number | null
          max_nights: number | null
          min_nights: number
          min_notice_days: number
          photo_crop: NonNullable<Json>
          photo_urls: string[]
          price_from: number | null
          price_to: number | null
          property_type: string
          site_slug: string
          summary: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amenities?: string[]
          apartment_id: string
          bathroom_count?: number | null
          bedroom_count?: number | null
          created_at?: string
          currency?: string
          description?: string
          display_order?: number
          id?: string
          is_published?: boolean
          location?: string
          max_guests?: number | null
          max_nights?: number | null
          min_nights?: number
          min_notice_days?: number
          photo_crop?: NonNullable<Json>
          photo_urls?: string[]
          price_from?: number | null
          price_to?: number | null
          property_type?: string
          site_slug: string
          summary?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amenities?: string[]
          apartment_id?: string
          bathroom_count?: number | null
          bedroom_count?: number | null
          created_at?: string
          currency?: string
          description?: string
          display_order?: number
          id?: string
          is_published?: boolean
          location?: string
          max_guests?: number | null
          max_nights?: number | null
          min_nights?: number
          min_notice_days?: number
          photo_crop?: NonNullable<Json>
          photo_urls?: string[]
          price_from?: number | null
          price_to?: number | null
          property_type?: string
          site_slug?: string
          summary?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "public_listings_apartment_fk"
            columns: ["user_id", "apartment_id"]
            isOneToOne: true
            referencedRelation: "apartments"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "public_listings_owner_site_fkey"
            columns: ["user_id", "site_slug"]
            isOneToOne: false
            referencedRelation: "public_owner_sites"
            referencedColumns: ["user_id", "site_slug"]
          },
        ]
      }
      public_owner_sites: {
        Row: {
          contact_email: string
          contact_phone: string
          created_at: string
          custom_domain: string
          description: string
          domain_note: string
          domain_requested: string
          domain_status: string
          hero_photo_url: string
          id: string
          site_enabled: boolean
          site_name: string
          site_review_note: string
          site_review_status: string
          site_slug: string
          site_texts: NonNullable<Json>
          tagline: string
          updated_at: string
          user_id: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string
          contact_phone?: string
          created_at?: string
          custom_domain?: string
          description?: string
          domain_note?: string
          domain_requested?: string
          domain_status?: string
          hero_photo_url?: string
          id?: string
          site_enabled?: boolean
          site_name?: string
          site_review_note?: string
          site_review_status?: string
          site_slug: string
          site_texts?: NonNullable<Json>
          tagline?: string
          updated_at?: string
          user_id: string
          whatsapp?: string
        }
        Update: {
          contact_email?: string
          contact_phone?: string
          created_at?: string
          custom_domain?: string
          description?: string
          domain_note?: string
          domain_requested?: string
          domain_status?: string
          hero_photo_url?: string
          id?: string
          site_enabled?: boolean
          site_name?: string
          site_review_note?: string
          site_review_status?: string
          site_slug?: string
          site_texts?: NonNullable<Json>
          tagline?: string
          updated_at?: string
          user_id?: string
          whatsapp?: string
        }
        Relationships: []
      }
      saas_alerts: {
        Row: {
          category: string
          created_at: string
          detail: string
          fingerprint: string | null
          first_seen_at: string
          id: string
          last_seen_at: string
          metadata: NonNullable<Json>
          occurrence_count: number
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          detail?: string
          fingerprint?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          metadata?: NonNullable<Json>
          occurrence_count?: number
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          source: string
          status?: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          detail?: string
          fingerprint?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          metadata?: NonNullable<Json>
          occurrence_count?: number
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      saas_health_checks: {
        Row: {
          checked_at: string
          component: string
          details: NonNullable<Json>
          id: number
          latency_ms: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          component: string
          details?: NonNullable<Json>
          id?: never
          latency_ms?: number | null
          status: string
        }
        Update: {
          checked_at?: string
          component?: string
          details?: NonNullable<Json>
          id?: never
          latency_ms?: number | null
          status?: string
        }
        Relationships: []
      }
      saas_plans: {
        Row: {
          annual_price_cents: number
          code: string
          created_at: string
          currency: string
          features: NonNullable<Json>
          id: string
          is_active: boolean
          max_properties: number | null
          max_sites: number | null
          monthly_price_cents: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_price_cents?: number
          code: string
          created_at?: string
          currency?: string
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_properties?: number | null
          max_sites?: number | null
          monthly_price_cents?: number
          name: string
          updated_at?: string
        }
        Update: {
          annual_price_cents?: number
          code?: string
          created_at?: string
          currency?: string
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_properties?: number | null
          max_sites?: number | null
          monthly_price_cents?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      saas_subscriptions: {
        Row: {
          billing_provider: string
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          metadata: NonNullable<Json>
          plan_id: string | null
          provider_customer_id: string | null
          provider_subscription_id: string | null
          status: string
          trial_ends_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_provider?: string
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          metadata?: NonNullable<Json>
          plan_id?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_provider?: string
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          metadata?: NonNullable<Json>
          plan_id?: string | null
          provider_customer_id?: string | null
          provider_subscription_id?: string | null
          status?: string
          trial_ends_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saas_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "saas_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      saas_usage_events: {
        Row: {
          created_at: string
          event_type: string
          id: number
          metadata: NonNullable<Json>
          quantity: number
          resource_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: never
          metadata?: NonNullable<Json>
          quantity?: number
          resource_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: never
          metadata?: NonNullable<Json>
          quantity?: number
          resource_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          role: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          role?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          data: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          data?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_guest_reviews: {
        Row: {
          comment: string | null
          created_at: string | null
          display_name: string | null
          listing_id: string | null
          rating: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "guest_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "public_listings_public"
            referencedColumns: ["id"]
          },
        ]
      }
      public_listings_public: {
        Row: {
          amenities: string[] | null
          bathroom_count: number | null
          bedroom_count: number | null
          contract_end_date: string | null
          currency: string | null
          description: string | null
          display_order: number | null
          id: string | null
          location: string | null
          max_guests: number | null
          max_nights: number | null
          min_nights: number | null
          min_notice_days: number | null
          photo_crop: Json | null
          photo_urls: string[] | null
          price_from: number | null
          price_to: number | null
          property_type: string | null
          site_slug: string | null
          summary: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_owner_sites_public: {
        Row: {
          contact_email: string | null
          contact_phone: string | null
          description: string | null
          hero_photo_url: string | null
          site_name: string | null
          site_slug: string | null
          site_texts: Json | null
          tagline: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_phone?: string | null
          description?: string | null
          hero_photo_url?: string | null
          site_name?: string | null
          site_slug?: string | null
          site_texts?: Json | null
          tagline?: string | null
          whatsapp?: string | null
        }
        Update: {
          contact_email?: string | null
          contact_phone?: string | null
          description?: string | null
          hero_photo_url?: string | null
          site_name?: string | null
          site_slug?: string | null
          site_texts?: Json | null
          tagline?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_set_user_status: {
        Args: { new_status: string; target_user_id: string }
        Returns: undefined
      }
      claim_calendar_sync_batch: {
        Args: { p_limit?: number }
        Returns: {
          user_id: string
        }[]
      }
      claim_manual_calendar_sync: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      consume_guest_review_rate_limit: {
        Args: { p_ip_hash: string }
        Returns: Json
      }
      consume_public_booking_rate_limit: {
        Args: { p_ip_hash: string; p_listing_id: string }
        Returns: Json
      }
      consume_public_listing_availability_rate_limit: {
        Args: { p_ip_hash: string; p_listing_id: string }
        Returns: Json
      }
      consume_voice_assistant_rate_limit_for_user: {
        Args: { p_user_id: string }
        Returns: Json
      }
      create_public_booking_request: {
        Args: {
          p_adults?: number
          p_babies?: number
          p_checkin: string
          p_checkout: string
          p_children?: number
          p_guest_email: string
          p_guest_name: string
          p_guest_phone: string
          p_listing_id: string
          p_message?: string
        }
        Returns: Json
      }
      decide_public_booking_request: {
        Args: {
          p_action: string
          p_actor_user_id: string
          p_decision_note?: string
          p_request_id: string
        }
        Returns: Json
      }
      delete_apartment_bundle: {
        Args: { target_apartment_id: string }
        Returns: Json
      }
      get_public_listing_availability: {
        Args: { p_from: string; p_listing_id: string; p_to: string }
        Returns: Json
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      keep_project_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      list_manager_public_booking_requests: {
        Args: { p_actor_user_id: string }
        Returns: Json
      }
      merge_owner_site_texts: {
        Args: { p_patch: Json; p_remove_keys?: string[]; p_site_slug: string }
        Returns: Json
      }
      owner_portal_create_link: {
        Args: { target_apartment_id: string }
        Returns: string
      }
      owner_portal_get: {
        Args: { target_token: string; target_year?: number }
        Returns: Json
      }
      owner_portal_revoke_link: {
        Args: { target_apartment_id: string }
        Returns: undefined
      }
      submit_guest_review_atomic: {
        Args: { p_comment: string; p_rating: number; p_token_hash: string }
        Returns: string
      }
      submit_public_booking_request: {
        Args: {
          p_adults?: number
          p_babies?: number
          p_checkin: string
          p_checkout: string
          p_children?: number
          p_guest_email: string
          p_guest_name: string
          p_guest_phone: string
          p_ip_hash: string
          p_listing_id: string
          p_message?: string
        }
        Returns: Json
      }
      sync_signature: { Args: Record<PropertyKey, never>; Returns: string }
      try_parse_iso_date: { Args: { p_value: string }; Returns: string }
      verify_calendar_sync_cron_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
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
