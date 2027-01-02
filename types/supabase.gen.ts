export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      catalog_review_issues: {
        Row: {
          created_at: string;
          designer_name: string | null;
          details: string | null;
          id: number;
          keyset_id: string | null;
          listing_id: number | null;
          reason: string;
          vendor_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          designer_name?: string | null;
          details?: string | null;
          id?: never;
          keyset_id?: string | null;
          listing_id?: number | null;
          reason: string;
          vendor_name?: string | null;
        };
        Update: {
          created_at?: string;
          designer_name?: string | null;
          details?: string | null;
          id?: never;
          keyset_id?: string | null;
          listing_id?: number | null;
          reason?: string;
          vendor_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "catalog_review_issues_designer_name_fkey";
            columns: ["designer_name"];
            isOneToOne: false;
            referencedRelation: "designers";
            referencedColumns: ["username"];
          },
          {
            foreignKeyName: "catalog_review_issues_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "catalog_review_issues_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "catalog_review_issues_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "catalog_review_issues_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["listing_id"];
          },
          {
            foreignKeyName: "catalog_review_issues_vendor_name_fkey";
            columns: ["vendor_name"];
            isOneToOne: false;
            referencedRelation: "vendors";
            referencedColumns: ["name"];
          },
        ];
      };
      collection_keysets: {
        Row: {
          collection_id: string;
          created_at: string;
          keyset_id: string;
        };
        ComputedFields: never;
        Insert: {
          collection_id: string;
          created_at?: string;
          keyset_id: string;
        };
        Update: {
          collection_id?: string;
          created_at?: string;
          keyset_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "collection_keysets_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collection_keysets_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collection_keysets_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "collection_keysets_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
        ];
      };
      collections: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          icon: Database["public"]["Enums"]["collection_icon"];
          id: string;
          name: string;
          share_token: string | null;
          short_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          icon?: Database["public"]["Enums"]["collection_icon"];
          id?: string;
          name: string;
          share_token?: string | null;
          short_id?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          icon?: Database["public"]["Enums"]["collection_icon"];
          id?: string;
          name?: string;
          share_token?: string | null;
          short_id?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      color_systems: {
        Row: {
          created_at: string;
          is_generic: boolean;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          is_generic?: boolean;
          name: string;
        };
        Update: {
          created_at?: string;
          is_generic?: boolean;
          name?: string;
        };
        Relationships: [];
      };
      colors: {
        Row: {
          allow_copy: boolean;
          code: string;
          created_at: string;
          hex: string | null;
          system_name: string;
        };
        ComputedFields: never;
        Insert: {
          allow_copy?: boolean;
          code: string;
          created_at?: string;
          hex?: string | null;
          system_name: string;
        };
        Update: {
          allow_copy?: boolean;
          code?: string;
          created_at?: string;
          hex?: string | null;
          system_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "colors_system_name_fkey";
            columns: ["system_name"];
            isOneToOne: false;
            referencedRelation: "color_systems";
            referencedColumns: ["name"];
          },
        ];
      };
      designers: {
        Row: {
          created_at: string;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          username: string;
        };
        Update: {
          created_at?: string;
          username?: string;
        };
        Relationships: [];
      };
      designs: {
        Row: {
          created_at: string;
          designer_name: string;
          keyset_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          designer_name: string;
          keyset_id: string;
        };
        Update: {
          created_at?: string;
          designer_name?: string;
          keyset_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "designs_designer_name_fkey";
            columns: ["designer_name"];
            isOneToOne: false;
            referencedRelation: "designers";
            referencedColumns: ["username"];
          },
          {
            foreignKeyName: "designs_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "designs_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "designs_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
        ];
      };
      keyset_colors: {
        Row: {
          color_code: string;
          created_at: string;
          is_accent: boolean;
          is_primary: boolean;
          keyset_id: string;
          system_name: string;
        };
        ComputedFields: never;
        Insert: {
          color_code: string;
          created_at?: string;
          is_accent?: boolean;
          is_primary?: boolean;
          keyset_id: string;
          system_name: string;
        };
        Update: {
          color_code?: string;
          created_at?: string;
          is_accent?: boolean;
          is_primary?: boolean;
          keyset_id?: string;
          system_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "keyset_colors_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "keyset_colors_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "keyset_colors_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "keyset_colors_system_name_color_code_fkey";
            columns: ["system_name", "color_code"];
            isOneToOne: false;
            referencedRelation: "colors";
            referencedColumns: ["system_name", "code"];
          },
        ];
      };
      keysets: {
        Row: {
          colorway: string;
          created_at: string;
          deleted_at: string | null;
          details: string;
          editor_version: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          gb_launch: string | null;
          gb_launch_precision: Database["public"]["Enums"]["date_precision"];
          ic_date: string;
          id: string;
          manufacturer: string | null;
          material: string | null;
          notes: string | null;
          original_eta: string | null;
          original_eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision: string | null;
          sculpt: string | null;
          seed_color: string | null;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          shipped: boolean | null;
          short_id: string;
          square_thumbnail: string;
          status_override: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images: string[];
          thumbnail: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          colorway: string;
          created_at?: string;
          deleted_at?: string | null;
          details: string;
          editor_version?: string;
          eta?: string | null;
          eta_precision?: Database["public"]["Enums"]["date_precision"] | null;
          gb_end?: string | null;
          gb_launch?: string | null;
          gb_launch_precision?: Database["public"]["Enums"]["date_precision"];
          ic_date: string;
          id?: string;
          manufacturer?: string | null;
          material?: string | null;
          notes?: string | null;
          original_eta?: string | null;
          original_eta_precision?: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision?: string | null;
          sculpt?: string | null;
          seed_color?: string | null;
          ship_date?: string | null;
          ship_date_precision?: Database["public"]["Enums"]["date_precision"] | null;
          shipped?: boolean | null;
          short_id?: string;
          square_thumbnail: string;
          status_override?: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images?: string[];
          thumbnail: string;
          updated_at?: string;
        };
        Update: {
          colorway?: string;
          created_at?: string;
          deleted_at?: string | null;
          details?: string;
          editor_version?: string;
          eta?: string | null;
          eta_precision?: Database["public"]["Enums"]["date_precision"] | null;
          gb_end?: string | null;
          gb_launch?: string | null;
          gb_launch_precision?: Database["public"]["Enums"]["date_precision"];
          ic_date?: string;
          id?: string;
          manufacturer?: string | null;
          material?: string | null;
          notes?: string | null;
          original_eta?: string | null;
          original_eta_precision?: Database["public"]["Enums"]["date_precision"] | null;
          profile?: string;
          revision?: string | null;
          sculpt?: string | null;
          seed_color?: string | null;
          ship_date?: string | null;
          ship_date_precision?: Database["public"]["Enums"]["date_precision"] | null;
          shipped?: boolean | null;
          short_id?: string;
          square_thumbnail?: string;
          status_override?: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images?: string[];
          thumbnail?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "keysets_manufacturer_fkey";
            columns: ["manufacturer"];
            isOneToOne: false;
            referencedRelation: "manufacturers";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "keysets_material_fkey";
            columns: ["material"];
            isOneToOne: false;
            referencedRelation: "materials";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "keysets_profile_fkey";
            columns: ["profile"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["name"];
          },
        ];
      };
      kit_prices: {
        Row: {
          amount: number;
          created_at: string;
          currency: string;
          id: number;
          keyset_id: string;
          listing_id: number | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          currency: string;
          id?: never;
          keyset_id: string;
          listing_id?: number | null;
          name: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          currency?: string;
          id?: never;
          keyset_id?: string;
          listing_id?: number | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "kit_prices_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "kit_prices_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "kit_prices_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "kit_prices_listing_keyset_fkey";
            columns: ["listing_id", "keyset_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["listing_id", "keyset_id"];
          },
        ];
      };
      listing_regions: {
        Row: {
          listing_id: number;
          region_name: string;
        };
        ComputedFields: never;
        Insert: {
          listing_id: number;
          region_name: string;
        };
        Update: {
          listing_id?: number;
          region_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_regions_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["listing_id"];
          },
          {
            foreignKeyName: "listing_regions_region_name_fkey";
            columns: ["region_name"];
            isOneToOne: false;
            referencedRelation: "regions";
            referencedColumns: ["name"];
          },
        ];
      };
      listings: {
        Row: {
          created_at: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          keyset_id: string;
          listing_id: number;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          url: string | null;
          vendor_name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          eta?: string | null;
          eta_precision?: Database["public"]["Enums"]["date_precision"] | null;
          gb_end?: string | null;
          keyset_id: string;
          listing_id?: never;
          ship_date?: string | null;
          ship_date_precision?: Database["public"]["Enums"]["date_precision"] | null;
          url?: string | null;
          vendor_name: string;
        };
        Update: {
          created_at?: string;
          eta?: string | null;
          eta_precision?: Database["public"]["Enums"]["date_precision"] | null;
          gb_end?: string | null;
          keyset_id?: string;
          listing_id?: never;
          ship_date?: string | null;
          ship_date_precision?: Database["public"]["Enums"]["date_precision"] | null;
          url?: string | null;
          vendor_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listings_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_vendor_name_fkey";
            columns: ["vendor_name"];
            isOneToOne: false;
            referencedRelation: "vendors";
            referencedColumns: ["name"];
          },
        ];
      };
      manufacturers: {
        Row: {
          country: string | null;
          created_at: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          country?: string | null;
          created_at?: string;
          name: string;
        };
        Update: {
          country?: string | null;
          created_at?: string;
          name?: string;
        };
        Relationships: [];
      };
      materials: {
        Row: {
          created_at: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          name?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          cherry: boolean;
          created_at: string;
          default_manufacturer: string | null;
          default_material: string | null;
          default_sculpt: string | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          cherry?: boolean;
          created_at?: string;
          default_manufacturer?: string | null;
          default_material?: string | null;
          default_sculpt?: string | null;
          name: string;
        };
        Update: {
          cherry?: boolean;
          created_at?: string;
          default_manufacturer?: string | null;
          default_material?: string | null;
          default_sculpt?: string | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_default_manufacturer_fkey";
            columns: ["default_manufacturer"];
            isOneToOne: false;
            referencedRelation: "manufacturers";
            referencedColumns: ["name"];
          },
          {
            foreignKeyName: "profiles_default_material_fkey";
            columns: ["default_material"];
            isOneToOne: false;
            referencedRelation: "materials";
            referencedColumns: ["name"];
          },
        ];
      };
      regions: {
        Row: {
          created_at: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          name?: string;
        };
        Relationships: [];
      };
      sales_images: {
        Row: {
          created_at: string;
          id: number;
          keyset_id: string;
          position: number;
          third_party: boolean;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: never;
          keyset_id: string;
          position: number;
          third_party?: boolean;
          url: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          keyset_id?: string;
          position?: number;
          third_party?: boolean;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sales_images_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_images_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_images_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
        ];
      };
      user_keysets: {
        Row: {
          category: Database["public"]["Enums"]["user_keyset_category"];
          created_at: string;
          keyset_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category: Database["public"]["Enums"]["user_keyset_category"];
          created_at?: string;
          keyset_id: string;
          user_id?: string;
        };
        Update: {
          category?: Database["public"]["Enums"]["user_keyset_category"];
          created_at?: string;
          keyset_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_keysets_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keyset_result_entries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_keysets_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "user_keysets_keyset_id_fkey";
            columns: ["keyset_id"];
            isOneToOne: false;
            referencedRelation: "keysets_with_status";
            referencedColumns: ["id"];
          },
        ];
      };
      user_metadata: {
        Row: {
          avatar_color: Database["public"]["Enums"]["avatar_color"];
          avatar_path: string | null;
          avatar_source: Database["public"]["Enums"]["avatar_source"];
          display_name: string | null;
          profile_reset_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_color: Database["public"]["Enums"]["avatar_color"];
          avatar_path?: string | null;
          avatar_source?: Database["public"]["Enums"]["avatar_source"];
          display_name?: string | null;
          profile_reset_at?: string | null;
          user_id: string;
        };
        Update: {
          avatar_color?: Database["public"]["Enums"]["avatar_color"];
          avatar_path?: string | null;
          avatar_source?: Database["public"]["Enums"]["avatar_source"];
          display_name?: string | null;
          profile_reset_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      user_settings: {
        Row: {
          accent_color: string | null;
          color_style: Database["public"]["Enums"]["color_style_preference"] | null;
          contrast: Database["public"]["Enums"]["contrast_preference"] | null;
          density: Database["public"]["Enums"]["density_preference"] | null;
          haptics: boolean | null;
          preserve_primary_chroma: boolean;
          seed_color: string | null;
          sound: boolean | null;
          theme: Database["public"]["Enums"]["theme_preference"] | null;
          user_id: string;
          view: Database["public"]["Enums"]["view_preference"] | null;
        };
        ComputedFields: never;
        Insert: {
          accent_color?: string | null;
          color_style?: Database["public"]["Enums"]["color_style_preference"] | null;
          contrast?: Database["public"]["Enums"]["contrast_preference"] | null;
          density?: Database["public"]["Enums"]["density_preference"] | null;
          haptics?: boolean | null;
          preserve_primary_chroma?: boolean;
          seed_color?: string | null;
          sound?: boolean | null;
          theme?: Database["public"]["Enums"]["theme_preference"] | null;
          user_id?: string;
          view?: Database["public"]["Enums"]["view_preference"] | null;
        };
        Update: {
          accent_color?: string | null;
          color_style?: Database["public"]["Enums"]["color_style_preference"] | null;
          contrast?: Database["public"]["Enums"]["contrast_preference"] | null;
          density?: Database["public"]["Enums"]["density_preference"] | null;
          haptics?: boolean | null;
          preserve_primary_chroma?: boolean;
          seed_color?: string | null;
          sound?: boolean | null;
          theme?: Database["public"]["Enums"]["theme_preference"] | null;
          user_id?: string;
          view?: Database["public"]["Enums"]["view_preference"] | null;
        };
        Relationships: [];
      };
      vendors: {
        Row: {
          country: string | null;
          created_at: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          country?: string | null;
          created_at?: string;
          name: string;
        };
        Update: {
          country?: string | null;
          created_at?: string;
          name?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      keyset_result_entries: {
        Row: {
          colorway: string;
          created_at: string;
          details: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          gb_launch: string | null;
          gb_launch_precision: Database["public"]["Enums"]["date_precision"];
          group_by: string | null;
          group_count: number | null;
          group_sort: string | null;
          group_value: string | null;
          ic_date: string;
          id: string;
          manufacturer: string | null;
          material: string | null;
          non_default_material: string | null;
          notes: string | null;
          original_eta: string | null;
          original_eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision: string | null;
          sculpt: string | null;
          seed_color: string | null;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          shipped: boolean | null;
          short_id: string;
          sort_designer: string | null;
          sort_vendor: string | null;
          square_thumbnail: string;
          status: Database["public"]["Enums"]["keyset_status"] | null;
          status_override: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images: string[];
          thumbnail: string;
          updated_at: string;
          vendors: string[];
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "keysets_profile_fkey";
            columns: ["profile"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["name"];
          },
        ];
      };
      keysets_with_status: {
        Row: {
          colorway: string;
          created_at: string;
          details: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          gb_launch: string | null;
          gb_launch_precision: Database["public"]["Enums"]["date_precision"];
          ic_date: string;
          id: string;
          manufacturer: string | null;
          material: string | null;
          non_default_material: string | null;
          notes: string | null;
          original_eta: string | null;
          original_eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision: string | null;
          sculpt: string | null;
          seed_color: string | null;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          shipped: boolean | null;
          short_id: string;
          square_thumbnail: string;
          status: Database["public"]["Enums"]["keyset_status"] | null;
          status_override: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images: string[];
          thumbnail: string;
          updated_at: string;
          sort_designer: string | null;
        };
        ComputedFields: "sort_designer";
        Relationships: [
          {
            foreignKeyName: "keysets_profile_fkey";
            columns: ["profile"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["name"];
          },
        ];
      };
    };
    Functions: {
      admin_designer_options: {
        Args: Record<PropertyKey, never>;
        Returns: {
          auth_user_id: string;
          username: string;
        }[];
      };
      admin_reset_user_profile: { Args: { p_user_id: string }; Returns: undefined };
      admin_set_user_admin: {
        Args: { p_is_admin: boolean; p_user_id: string };
        Returns: undefined;
      };
      admin_set_user_designer: {
        Args: { p_designer_username?: string; p_user_id: string };
        Returns: undefined;
      };
      admin_users: {
        Args: {
          p_after_id?: string;
          p_after_null?: boolean;
          p_after_value?: string;
          p_query?: string;
          p_roles?: string[];
          p_sort_by?: string;
          p_sort_dir?: string;
        };
        Returns: {
          avatar_color: Database["public"]["Enums"]["avatar_color"];
          avatar_path: string;
          avatar_url: string;
          created_at: string;
          designer_username: string;
          email: string;
          has_custom_profile: boolean;
          id: string;
          is_admin: boolean;
          is_editor: boolean;
          last_sign_in_at: string;
          name: string;
          sort_value: string;
        }[];
      };
      catalogue_designers: { Args: Record<PropertyKey, never>; Returns: string[] };
      create_collection: {
        Args: {
          p_icon: Database["public"]["Enums"]["collection_icon"];
          p_keyset_id?: string;
          p_name: string;
          p_share_token?: string;
        };
        Returns: string;
      };
      create_keyset: {
        Args: {
          p_colorway: string;
          p_details: string;
          p_eta?: string;
          p_eta_precision?: Database["public"]["Enums"]["date_precision"];
          p_gb_end?: string;
          p_gb_launch?: string;
          p_gb_launch_precision?: Database["public"]["Enums"]["date_precision"];
          p_ic_date: string;
          p_id?: string;
          p_manufacturer?: string;
          p_notes?: string;
          p_original_eta?: string;
          p_original_eta_precision?: Database["public"]["Enums"]["date_precision"];
          p_profile: string;
          p_revision?: string;
          p_sculpt?: string;
          p_seed_color?: string;
          p_ship_date?: string;
          p_ship_date_precision?: Database["public"]["Enums"]["date_precision"];
          p_shipped?: boolean;
          p_square_thumbnail: string;
          p_status_override?: Database["public"]["Enums"]["keyset_status"];
          p_thumbnail: string;
        };
        Returns: {
          colorway: string;
          created_at: string;
          details: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          gb_launch: string | null;
          gb_launch_precision: Database["public"]["Enums"]["date_precision"];
          ic_date: string;
          id: string;
          manufacturer: string | null;
          material: string | null;
          non_default_material: string | null;
          notes: string | null;
          original_eta: string | null;
          original_eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision: string | null;
          sculpt: string | null;
          seed_color: string | null;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          shipped: boolean | null;
          short_id: string;
          square_thumbnail: string;
          status: Database["public"]["Enums"]["keyset_status"] | null;
          status_override: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images: string[];
          thumbnail: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "keysets_with_status";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      create_keyset_form_idempotent: {
        Args: { p_fingerprint: string; p_form: Json; p_request_id: string };
        Returns: {
          created: boolean;
          keyset_id: string;
        }[];
      };
      current_designer_username: {
        Args: Record<PropertyKey, never>;
        Returns: {
          designer_username: string;
        }[];
      };
      current_roles: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["account_role"][];
      };
      delete_collection: { Args: { p_id: string }; Returns: undefined };
      delete_keyset: { Args: { p_id: string }; Returns: undefined };
      designer_management_list: {
        Args: Record<PropertyKey, never>;
        Returns: {
          can_delete: boolean;
          created_at: string;
          keyset_count: number;
          username: string;
        }[];
      };
      grant_editor: { Args: { target_user_id: string }; Returns: undefined };
      is_last_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      keyset_create_result: {
        Args: { p_fingerprint: string; p_request_id: string };
        Returns: {
          keyset_id: string;
        }[];
      };
      keyset_results: {
        Args: {
          p_category?: Database["public"]["Enums"]["user_keyset_category"];
          p_cherry?: boolean;
          p_collection?: string;
          p_colour_match?: string;
          p_colours?: Json;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_group_by?: string;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_profiles?: string[];
          p_query?: string;
          p_regions?: string[];
          p_share_token?: string;
          p_shipped?: boolean;
          p_sort_by?: string;
          p_sort_dir?: string;
          p_tab?: string;
          p_vendors?: string[];
        };
        Returns: {
          colorway: string;
          created_at: string;
          details: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          gb_launch: string | null;
          gb_launch_precision: Database["public"]["Enums"]["date_precision"];
          group_by: string | null;
          group_count: number | null;
          group_sort: string | null;
          group_value: string | null;
          ic_date: string;
          id: string;
          manufacturer: string | null;
          material: string | null;
          non_default_material: string | null;
          notes: string | null;
          original_eta: string | null;
          original_eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision: string | null;
          sculpt: string | null;
          seed_color: string | null;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          shipped: boolean | null;
          short_id: string;
          sort_designer: string | null;
          sort_vendor: string | null;
          square_thumbnail: string;
          status: Database["public"]["Enums"]["keyset_status"] | null;
          status_override: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images: string[];
          thumbnail: string;
          updated_at: string;
          vendors: string[];
        }[];
        SetofOptions: {
          from: "*";
          to: "keyset_result_entries";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      link_designer_user: {
        Args: { p_auth_user_id: string; p_designer_username: string };
        Returns: undefined;
      };
      listing_vendors: { Args: Record<PropertyKey, never>; Returns: string[] };
      restore_collection: { Args: { p_id: string }; Returns: undefined };
      restore_keyset: { Args: { p_id: string }; Returns: undefined };
      revoke_editor: { Args: { target_user_id: string }; Returns: undefined };
      save_keyset_form_checked: {
        Args: { p_expected_version?: string; p_form: Json; p_id?: string };
        Returns: string;
      };
      search_keysets: {
        Args: { p_query: string };
        Returns: {
          colorway: string;
          created_at: string;
          details: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          gb_launch: string | null;
          gb_launch_precision: Database["public"]["Enums"]["date_precision"];
          ic_date: string;
          id: string;
          manufacturer: string | null;
          material: string | null;
          non_default_material: string | null;
          notes: string | null;
          original_eta: string | null;
          original_eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision: string | null;
          sculpt: string | null;
          seed_color: string | null;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          shipped: boolean | null;
          short_id: string;
          square_thumbnail: string;
          status: Database["public"]["Enums"]["keyset_status"] | null;
          status_override: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images: string[];
          thumbnail: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "keysets_with_status";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      set_keyset_palette: {
        Args: {
          p_accent_code?: string;
          p_accent_system?: string;
          p_keyset_id: string;
          p_primary_code?: string;
          p_primary_system?: string;
        };
        Returns: undefined;
      };
      shared_collection: {
        Args: { p_token: string };
        Returns: {
          creator_avatar_color: Database["public"]["Enums"]["avatar_color"];
          creator_avatar_path: string;
          creator_avatar_url: string;
          creator_name: string;
          icon: Database["public"]["Enums"]["collection_icon"];
          keyset_ids: string[];
          name: string;
        }[];
      };
      sort_designer: {
        Args: { "": Database["public"]["Views"]["keysets_with_status"]["Row"] };
        Returns: {
          error: true;
        } & "the function public.sort_designer with parameter or with a single unnamed json/jsonb parameter, but no matches were found in the schema cache";
      };
      statistics_durations: {
        Args: {
          p_cherry?: boolean;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_from?: string;
          p_group_by?: string;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_measure: string;
          p_profiles?: string[];
          p_regions?: string[];
          p_shipped?: boolean;
          p_to?: string;
          p_vendors?: string[];
        };
        Returns: {
          durations: number[];
          group_value: string;
          unmeasured: number;
        }[];
      };
      statistics_group_values: {
        Args: {
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_group_by: string;
          p_keyset: Omit<
            Database["public"]["Views"]["keysets_with_status"]["Row"],
            Database["public"]["Views"]["keysets_with_status"]["ComputedFields"]
          >;
          p_regions?: string[];
          p_vendors?: string[];
        };
        Returns: string[];
      };
      statistics_keysets: {
        Args: {
          p_anchor?: string;
          p_cherry?: boolean;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_from?: string;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_profiles?: string[];
          p_regions?: string[];
          p_shipped?: boolean;
          p_to?: string;
          p_vendors?: string[];
        };
        Returns: {
          colorway: string;
          created_at: string;
          details: string;
          eta: string | null;
          eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          gb_end: string | null;
          gb_launch: string | null;
          gb_launch_precision: Database["public"]["Enums"]["date_precision"];
          ic_date: string;
          id: string;
          manufacturer: string | null;
          material: string | null;
          non_default_material: string | null;
          notes: string | null;
          original_eta: string | null;
          original_eta_precision: Database["public"]["Enums"]["date_precision"] | null;
          profile: string;
          revision: string | null;
          sculpt: string | null;
          seed_color: string | null;
          ship_date: string | null;
          ship_date_precision: Database["public"]["Enums"]["date_precision"] | null;
          shipped: boolean | null;
          short_id: string;
          square_thumbnail: string;
          status: Database["public"]["Enums"]["keyset_status"] | null;
          status_override: Database["public"]["Enums"]["keyset_status"] | null;
          supplemental_images: string[];
          thumbnail: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "keysets_with_status";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      statistics_regions: {
        Args: {
          p_cherry?: boolean;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_from?: string;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_profiles?: string[];
          p_regions?: string[];
          p_shipped?: boolean;
          p_to?: string;
          p_vendors?: string[];
        };
        Returns: {
          keysets: number;
          region: string;
          vendors: number;
        }[];
      };
      statistics_shipped: {
        Args: {
          p_cherry?: boolean;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_from?: string;
          p_group_by?: string;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_profiles?: string[];
          p_regions?: string[];
          p_shipped?: boolean;
          p_to?: string;
          p_vendors?: string[];
        };
        Returns: {
          group_value: string;
          keysets: number;
          month: string;
          shipped: boolean;
        }[];
      };
      statistics_status: {
        Args: {
          p_cherry?: boolean;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_from?: string;
          p_group_by?: string;
          p_limit?: number;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_profiles?: string[];
          p_regions?: string[];
          p_shipped?: boolean;
          p_to?: string;
          p_vendors?: string[];
        };
        Returns: {
          group_keysets: number;
          group_value: string;
          keysets: number;
          status: Database["public"]["Enums"]["keyset_status"];
        }[];
      };
      statistics_timeline: {
        Args: {
          p_category: string;
          p_cherry?: boolean;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_from?: string;
          p_group_by?: string;
          p_limit?: number;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_profiles?: string[];
          p_regions?: string[];
          p_shipped?: boolean;
          p_to?: string;
          p_vendors?: string[];
        };
        Returns: {
          group_value: string;
          keysets: number;
          month: string;
        }[];
      };
      statistics_vendors: {
        Args: {
          p_cherry?: boolean;
          p_designers?: string[];
          p_exclude_designers?: boolean;
          p_exclude_manufacturers?: boolean;
          p_exclude_materials?: boolean;
          p_exclude_profiles?: boolean;
          p_exclude_regions?: boolean;
          p_exclude_vendors?: boolean;
          p_from?: string;
          p_manufacturers?: string[];
          p_materials?: string[];
          p_profiles?: string[];
          p_regions?: string[];
          p_shipped?: boolean;
          p_to?: string;
          p_vendors?: string[];
        };
        Returns: {
          keysets: number;
          regions: number;
          vendor: string;
        }[];
      };
      statistics_year_bounds: {
        Args: Record<PropertyKey, never>;
        Returns: {
          first_year: number;
          last_year: number;
        }[];
      };
      unlink_designer_user: { Args: { p_designer_username: string }; Returns: undefined };
    };
    Enums: {
      account_role: "admin" | "designer" | "editor";
      avatar_color:
        | "red"
        | "pink"
        | "purple"
        | "deep-purple"
        | "indigo"
        | "blue"
        | "light-blue"
        | "cyan"
        | "teal"
        | "green"
        | "light-green"
        | "lime"
        | "yellow"
        | "amber"
        | "orange"
        | "deep-orange"
        | "brown"
        | "grey"
        | "blue-grey"
        | "beige";
      avatar_source: "provider" | "custom" | "none";
      collection_icon:
        | "collections_bookmark"
        | "shopping_cart"
        | "redeem"
        | "local_shipping"
        | "inventory_2"
        | "keyboard"
        | "savings"
        | "palette";
      color_style_preference: "tonal" | "neutral" | "vibrant" | "expressive";
      contrast_preference: "system" | "standard" | "medium" | "high";
      date_precision: "day" | "month" | "quarter" | "year";
      density_preference: "small" | "medium" | "large";
      keyset_status: "ic" | "future" | "ongoing" | "closed" | "canceled";
      theme_preference: "system" | "light" | "dark";
      user_keyset_category: "favorites" | "hidden";
      view_preference: "card" | "list";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_role: ["admin", "designer", "editor"],
      avatar_color: [
        "red",
        "pink",
        "purple",
        "deep-purple",
        "indigo",
        "blue",
        "light-blue",
        "cyan",
        "teal",
        "green",
        "light-green",
        "lime",
        "yellow",
        "amber",
        "orange",
        "deep-orange",
        "brown",
        "grey",
        "blue-grey",
        "beige",
      ],
      avatar_source: ["provider", "custom", "none"],
      collection_icon: [
        "collections_bookmark",
        "shopping_cart",
        "redeem",
        "local_shipping",
        "inventory_2",
        "keyboard",
        "savings",
        "palette",
      ],
      color_style_preference: ["tonal", "neutral", "vibrant", "expressive"],
      contrast_preference: ["system", "standard", "medium", "high"],
      date_precision: ["day", "month", "quarter", "year"],
      density_preference: ["small", "medium", "large"],
      keyset_status: ["ic", "future", "ongoing", "closed", "canceled"],
      theme_preference: ["system", "light", "dark"],
      user_keyset_category: ["favorites", "hidden"],
      view_preference: ["card", "list"],
    },
  },
} as const;
