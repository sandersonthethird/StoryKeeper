export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          first_name: string
          last_name: string
          date_of_birth: string | null
          created_at: string
        }
        Insert: {
          id?: string
          email: string
          first_name: string
          last_name: string
          date_of_birth?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          email?: string
          first_name?: string
          last_name?: string
          date_of_birth?: string | null
          created_at?: string
        }
        Relationships: []
      }
      prompts: {
        Row: {
          id: string
          user_id: string
          topic_category: string
          prompt_text: string
          prompt_order: number
          status: 'pending' | 'answered'
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          topic_category: string
          prompt_text: string
          prompt_order: number
          status?: 'pending' | 'answered'
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          topic_category?: string
          prompt_text?: string
          prompt_order?: number
          status?: 'pending' | 'answered'
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prompts_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      responses: {
        Row: {
          id: string
          prompt_id: string
          user_id: string
          audio_url: string | null
          transcription: string | null
          created_at: string
        }
        Insert: {
          id?: string
          prompt_id: string
          user_id: string
          audio_url?: string | null
          transcription?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          prompt_id?: string
          user_id?: string
          audio_url?: string | null
          transcription?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "responses_prompt_id_fkey"
            columns: ["prompt_id"]
            referencedRelation: "prompts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responses_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      chapters: {
        Row: {
          id: string
          user_id: string
          title: string
          content: string
          topic_category: string
          status: 'draft' | 'published'
          reading_time_minutes: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          content: string
          topic_category: string
          status?: 'draft' | 'published'
          reading_time_minutes: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          content?: string
          topic_category?: string
          status?: 'draft' | 'published'
          reading_time_minutes?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chapters_user_id_fkey"
            columns: ["user_id"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      shared_content: {
        Row: {
          id: string
          chapter_id: string
          shared_by: string
          shared_with_email: string
          share_type: 'chapter' | 'full_biography'
          created_at: string
        }
        Insert: {
          id?: string
          chapter_id: string
          shared_by: string
          shared_with_email: string
          share_type: 'chapter' | 'full_biography'
          created_at?: string
        }
        Update: {
          id?: string
          chapter_id?: string
          shared_by?: string
          shared_with_email?: string
          share_type?: 'chapter' | 'full_biography'
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_content_chapter_id_fkey"
            columns: ["chapter_id"]
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_content_shared_by_fkey"
            columns: ["shared_by"]
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}