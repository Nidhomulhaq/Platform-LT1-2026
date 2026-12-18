export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      attendance: Table<{
        id: string;
        competition_id: string;
        team_id: string;
        present: boolean;
        recorded_by: string | null;
        updated_at: string;
      }>;
      attendance_qr_codes: Table<{
        id: string;
        action: string;
        token: string;
        created_by: string | null;
        created_at: string;
      }>;
      account_device_bindings: Table<{
        user_id: string;
        device_token_hash: string;
        created_at: string;
      }>;
      competitions: Table<{
        id: string;
        title: string;
        description: string;
        task_type: Database["public"]["Enums"]["task_type"];
        max_score: number;
        criteria: Json;
        participants_per_team: number;
        pinru_only: boolean;
        is_active: boolean;
        cbt_duration_minutes: number | null;
        leaderboard_published: boolean;
        current_question_set_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      competition_score_tie_breaks: Table<{
        competition_id: string;
        category: Database["public"]["Enums"]["team_category"];
        score_value: number;
        team_id: string;
        order_position: number;
        created_at: string;
      }>;
      competition_checkins: Table<{
        competition_id: string;
        team_id: string;
        session_id: string;
        scanned_by: string;
        scanned_at: string;
      }>;
      competition_participants: Table<{
        competition_id: string;
        team_id: string;
        user_id: string;
        assigned_by: string | null;
        assigned_at: string;
      }>;
      competition_sessions: Table<{
        id: string;
        competition_id: string;
        session_token: string;
        session_code: string;
        started_by: string;
        started_at: string;
        ended_by: string | null;
        ended_at: string | null;
      }>;
      cbt_answer_keys: Table<{
        question_id: string;
        correct_option: number;
        created_at: string;
      }>;
      cbt_attempts: Table<{
        id: string;
        competition_id: string;
        team_id: string;
        question_set_id: string;
        started_by: string | null;
        started_at: string;
        answers: Json;
        answer_revision: number;
        violation_count: number;
        locked_at: string | null;
        deadline_at: string | null;
      }>;
      cbt_question_sets: Table<{
        id: string;
        competition_id: string;
        version: number;
        created_by: string | null;
        created_at: string;
      }>;
      cbt_questions: Table<{
        id: string;
        question_set_id: string;
        position: number;
        prompt: string;
        options: string[];
        created_at: string;
      }>;
      event_settings: Table<{
        id: boolean;
        leaderboard_published: boolean;
        certificates_published: boolean;
        certificates_published_at: string | null;
        certificate_next_serial: number | null;
        updated_at: string;
      }>;
      certificate_issues: Table<{
        id: string;
        serial_number: number;
        recipient_user_id: string | null;
        recipient_role: string;
        recipient_name: string;
        team_id: string | null;
        team_name: string;
        team_category: Database["public"]["Enums"]["team_category"];
        score_snapshot: Json;
        template_version: string;
        status: string;
        issued_by: string | null;
        issued_at: string;
        replaced_by: string | null;
      }>;
      event_schedules: Table<{
        id: string;
        title: string;
        responsible_person: string;
        event_date: string;
        start_time: string;
        end_time: string;
        created_at: string;
        updated_at: string;
      }>;
      judge_assignments: Table<{
        id: string;
        juri_id: string;
        competition_id: string;
        created_at: string;
      }>;
      panitia_assignments: Table<{
        id: string;
        panitia_id: string;
        competition_id: string;
        created_at: string;
      }>;
      participant_attendance_events: Table<{
        id: string;
        participant_id: string;
        sequence_number: number;
        action: string;
        recorded_by: string | null;
        created_at: string;
        voided_at: string | null;
        voided_by: string | null;
      }>;
      participant_attendance_state: Table<{
        participant_id: string;
        status: string;
        next_sequence_number: number;
        updated_at: string;
      }>;
      profiles: Table<{
        id: string;
        full_name: string;
        login_id: string | null;
        role: Database["public"]["Enums"]["user_role"];
        is_active: boolean;
        school_id: string | null;
        phone_number: string | null;
        place_of_birth: string;
        date_of_birth: string | null;
        motto: string;
        avatar_url: string | null;
        created_at: string;
        updated_at: string;
      }>;
      schools: Table<{
        id: string;
        name: string;
        school_type: "MI" | "MTs";
        headmaster_name: string;
        headmaster_title: string;
        pembina_name: string;
        pembina_title: string;
        created_at: string;
        updated_at: string;
      }>;
      scores: Table<{
        id: string;
        competition_id: string;
        team_id: string;
        juri_id: string | null;
        score_value: number;
        criterion_scores: Json;
        status: Database["public"]["Enums"]["score_status"];
        feedback_notes: string;
        created_at: string;
        updated_at: string;
      }>;
      submissions: Table<{
        id: string;
        competition_id: string;
        team_id: string;
        cbt_attempt_id: string | null;
        submission_url: string;
        answers: Json;
        submitted_at: string;
        updated_at: string;
      }>;
      training_logs: Table<{
        id: string;
        team_id: string;
        created_by: string | null;
        training_date: string;
        evidence_url: string | null;
        evidence_path: string | null;
        evidence_deleted_at: string | null;
        created_at: string;
        confirmed_at: string | null;
        confirmed_by: string | null;
      }>;
      team_members: Table<{
        id: string;
        team_id: string;
        user_id: string;
        is_pinru: boolean;
        created_at: string;
      }>;
      teams: Table<{
        id: string;
        name: string;
        category: Database["public"]["Enums"]["team_category"];
        pendamping_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      claim_account_device: {
        Args: { target_device_hash: string };
        Returns: boolean;
      };
      finalize_cbt_attempt_at_deadline: {
        Args: { target_attempt_id: string };
        Returns: number;
      };
      finalize_expired_cbt_attempts: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      get_cbt_attempt_state: {
        Args: { target_competition_id: string };
        Returns: Array<{
          attempt_id: string;
          answers: Json;
          answer_revision: number;
          deadline_at: string | null;
          violation_count: number;
          locked_at: string | null;
        }>;
      };
      get_cbt_attempt_questions: {
        Args: { target_competition_id: string };
        Returns: Array<{
          attempt_id: string;
          question_id: string;
          position: number;
          prompt: string;
          options: string[];
        }>;
      };
      get_cbt_proctor_attempts: {
        Args: { target_competition_id: string };
        Returns: Array<{
          attempt_id: string;
          team_id: string;
          team_name: string;
          started_at: string;
          deadline_at: string;
          violation_count: number;
          locked_at: string | null;
          question_count: number;
          answered_count: number;
        }>;
      };
      record_cbt_tab_violation: {
        Args: { target_attempt_id: string };
        Returns: Array<{
          violation_count: number;
          locked_at: string | null;
        }>;
      };
      release_cbt_attempt_lock: {
        Args: { target_attempt_id: string };
        Returns: boolean;
      };
      save_cbt_answers: {
        Args: {
          target_attempt_id: string;
          selected_answers: Json;
          client_revision: number;
        };
        Returns: number;
      };
      is_current_account_device: {
        Args: { target_device_hash: string };
        Returns: boolean;
      };
      get_leaderboard_competitions: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{
          id: string;
          title: string;
          leaderboard_published: boolean;
        }>;
      };
      get_workspace_scores: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{
          id: string;
          competitionId: string;
          teamId: string;
          judgeId: string | null;
          judgeName: string;
          criterionScores: Json;
          score: number | null;
          status: Database["public"]["Enums"]["score_status"];
          feedback: string;
        }>;
      };
      get_competition_reset_summary: {
        Args: { target_competition_id: string };
        Returns: Json;
      };
      reset_competition_test_data: {
        Args: { target_competition_id: string };
        Returns: Json;
      };
      get_public_certificate: {
        Args: { target_user_id: string };
        Returns: Json;
      };
      issue_certificates: {
        Args: { starting_serial?: number | null };
        Returns: number;
      };
      reissue_certificate: {
        Args: { target_user_id: string };
        Returns: number;
      };
      can_access_companion_team: {
        Args: { target_team_id: string };
        Returns: boolean;
      };
      set_certificates_published: {
        Args: { should_publish: boolean };
        Returns: string | null;
      };
      set_leaderboard_published: {
        Args: { should_publish: boolean };
        Returns: string;
      };
      set_competition_score_tie_break: {
        Args: {
          target_competition_id: string;
          target_category: Database["public"]["Enums"]["team_category"];
          target_score: number;
          ordered_team_ids: string[];
        };
        Returns: boolean;
      };
      publish_competition_leaderboard: {
        Args: { target_competition_id: string; should_publish: boolean };
        Returns: boolean;
      };
      set_competition_active: {
        Args: { target_competition_id: string; should_be_active: boolean };
        Returns: undefined;
      };
      set_competition_roster: {
        Args: {
          target_competition_id: string;
          target_team_id: string;
          target_participant_ids: string[];
        };
        Returns: undefined;
      };
      set_competition_team_checkin: {
        Args: {
          target_competition_id: string;
          target_team_id: string;
          should_be_present: boolean;
        };
        Returns: string | null;
      };
      start_competition_session: {
        Args: { target_competition_id: string };
        Returns: Json;
      };
      end_competition_session: {
        Args: { target_competition_id: string };
        Returns: undefined;
      };
      check_in_competition: {
        Args: { target_session_token: string };
        Returns: Json;
      };
      check_in_competition_code: {
        Args: { target_session_code: string };
        Returns: Json;
      };
      save_competition_questions: {
        Args: { target_competition_id: string; question_set: Json };
        Returns: string;
      };
      start_cbt_attempt: {
        Args: { target_competition_id: string };
        Returns: Array<{
          attempt_id: string;
          question_id: string;
          position: number;
          prompt: string;
          options: string[];
        }>;
      };
      submit_cbt_answers: {
        Args: { target_attempt_id: string; selected_answers: Json };
        Returns: number;
      };
      set_team_pinru: {
        Args: { target_user_id: string; target_team_id: string };
        Returns: undefined;
      };
      set_team_pendamping: {
        Args: { target_user_id: string; target_team_id: string | null };
        Returns: undefined;
      };
      confirm_training_log: {
        Args: { target_log_id: string };
        Returns: string;
      };
      ensure_attendance_qr_codes: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{ action: string; token: string }>;
      };
      get_attendance_qr_details: {
        Args: { target_token: string };
        Returns: Array<{ action: string }>;
      };
      record_attendance_scan: {
        Args: { target_token: string };
        Returns: Array<{
          recorded_event_id: string;
          action: string;
          status: string;
          recorded_at: string;
        }>;
      };
      cancel_attendance_event: {
        Args: { target_event_id: string };
        Returns: Array<{
          participant_id: string;
          status: string;
        }>;
      };
    };
    Enums: {
      score_status: "draft" | "pending_review" | "approved" | "revision_needed";
      task_type: "cbt" | "upload" | "live";
      team_category: "putra" | "putri";
      user_role:
        | "operator"
        | "panitia"
        | "juri"
        | "peserta"
        | "pendamping_regu";
    };
    CompositeTypes: Record<string, never>;
  };
};
