/**
 * Supabase Database types for autopilot-mode schema.
 * Matches migrations in packages/database/migrations/.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type SessionStatus = "active" | "paused" | "ended";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type ApprovalDecision = "approved" | "rejected";

export interface Database {
  public: {
    Tables: {
      autopilot_sessions: {
        Row: {
          id: string;
          user_id: string;
          name: string | null;
          status: SessionStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name?: string | null;
          status?: SessionStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string | null;
          status?: SessionStatus;
          created_at?: string;
          updated_at?: string;
        };
      };
      corporate_activities: {
        Row: {
          id: string;
          session_id: string;
          activity_type: string;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          activity_type: string;
          payload?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          activity_type?: string;
          payload?: Json;
          created_at?: string;
        };
      };
      launched_projects: {
        Row: {
          id: string;
          session_id: string;
          name: string;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          name: string;
          payload?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          name?: string;
          payload?: Json;
          created_at?: string;
        };
      };
      events_stream: {
        Row: {
          id: string;
          session_id: string | null;
          event_type: string;
          payload: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id?: string | null;
          event_type: string;
          payload?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string | null;
          event_type?: string;
          payload?: Json;
          created_at?: string;
        };
      };
      approvals_queue: {
        Row: {
          id: string;
          session_id: string;
          action_type: string;
          action_payload: Json;
          status: ApprovalStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          action_type: string;
          action_payload?: Json;
          status?: ApprovalStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          action_type?: string;
          action_payload?: Json;
          status?: ApprovalStatus;
          created_at?: string;
        };
      };
      approvals_decisions: {
        Row: {
          id: string;
          approval_id: string;
          decision: ApprovalDecision;
          decided_by: string | null;
          decided_at: string;
          reason: string | null;
        };
        Insert: {
          id?: string;
          approval_id: string;
          decision: ApprovalDecision;
          decided_by?: string | null;
          decided_at?: string;
          reason?: string | null;
        };
        Update: {
          id?: string;
          approval_id?: string;
          decision?: ApprovalDecision;
          decided_by?: string | null;
          decided_at?: string;
          reason?: string | null;
        };
      };
      message_templates: {
        Row: {
          id: string;
          category: string;
          name: string | null;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          category: string;
          name?: string | null;
          content: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          category?: string;
          name?: string | null;
          content?: string;
          created_at?: string;
        };
      };
      slack_workspace_tokens: {
        Row: {
          id: string;
          user_id: string;
          workspace_id: string;
          encrypted_bot_token: string;
          display_name: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          workspace_id?: string;
          encrypted_bot_token: string;
          display_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          workspace_id?: string;
          encrypted_bot_token?: string;
          display_name?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      usage_metrics: {
        Row: {
          id: string;
          user_id: string;
          month_key: string;
          approvals_count: number;
          founder_generates_count: number;
          sessions_created_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          month_key: string;
          approvals_count?: number;
          founder_generates_count?: number;
          sessions_created_count?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          month_key?: string;
          approvals_count?: number;
          founder_generates_count?: number;
          sessions_created_count?: number;
          created_at?: string;
          updated_at?: string;
        };
      };
      session_members: {
        Row: {
          id: string;
          session_id: string;
          user_id: string;
          role: string;
          invited_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          user_id: string;
          role?: string;
          invited_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          user_id?: string;
          role?: string;
          invited_by?: string | null;
          created_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
