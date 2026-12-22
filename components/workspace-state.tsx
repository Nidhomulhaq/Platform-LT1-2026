"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { loginIdToAuthEmail } from "@/lib/auth/login-id";
import type { Database, Json } from "@/lib/supabase/database.types";

export type Role =
  | "operator"
  | "panitia"
  | "juri"
  | "peserta"
  | "pendamping_regu";
export type ScoreStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "revision_needed";
export type TaskType = "cbt" | "upload" | "live";

export interface ScoringCriterion {
  id: string;
  name: string;
  weight: number;
}

export interface Competition {
  id: string;
  title: string;
  description: string;
  taskType: TaskType;
  criteria: ScoringCriterion[];
  participantsPerTeam: number;
  pinruOnly: boolean;
  isActive: boolean;
  cbtDurationMinutes: number | null;
  leaderboardPublished?: boolean;
  currentQuestionSetId: string | null;
}

export interface CbtQuestion {
  id: string;
  competitionId: string;
  questionSetId: string;
  position: number;
  prompt: string;
  options: [string, string, string, string];
  correctOption: number;
}

export interface CbtQuestionDraft {
  prompt: string;
  options: [string, string, string, string];
  correctOption: number;
}

export interface CbtAttemptQuestion {
  attemptId: string;
  questionId: string;
  position: number;
  prompt: string;
  options: [string, string, string, string];
}

export interface CbtAttemptState {
  attemptId: string;
  answers: Record<string, number>;
  answerRevision: number;
  deadlineAt: string;
  violationCount: number;
  lockedAt: string | null;
}

export interface CbtProctorAttempt {
  attemptId: string;
  teamId: string;
  teamName: string;
  startedAt: string;
  deadlineAt: string;
  violationCount: number;
  lockedAt: string | null;
  questionCount: number;
  answeredCount: number;
}

export interface School {
  id: string;
  name: string;
  schoolType: "MI" | "MTs";
  headmasterName: string;
  headmasterTitle: string;
  pembinaName: string;
  pembinaTitle: string;
}

export interface Team {
  id: string;
  name: string;
  category: "Putra" | "Putri";
  pendampingId?: string | null;
}

export interface Participant {
  id: string;
  name: string;
  teamId: string;
  schoolId: string | null;
  isPinru: boolean;
}

export interface Judge {
  id: string;
  name: string;
}

export interface EventStaff {
  id: string;
  name: string;
}

export interface Companion {
  id: string;
  name: string;
}

export interface EventScheduleItem {
  id: string;
  title: string;
  responsiblePerson: string;
  eventDate: string;
  startTime: string;
  endTime: string;
}

export interface TrainingLog {
  id: string;
  teamId: string;
  createdBy: string | null;
  trainingDate: string;
  evidenceUrl: string | null;
  evidenceUrlError: string | null;
  evidencePath: string | null;
  evidenceDeletedAt: string | null;
  createdAt: string;
  confirmedAt: string | null;
  confirmedBy: string | null;
}

export const TRAINING_EVIDENCE_BUCKET = "training-evidence";
export const TRAINING_EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const TRAINING_EVIDENCE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export interface JudgeAssignment {
  id: string;
  juriId: string;
  competitionId: string;
}

export interface PanitiaAssignment {
  id: string;
  panitiaId: string;
  competitionId: string;
}

export interface CompetitionParticipant {
  competitionId: string;
  teamId: string;
  userId: string;
}

export interface CompetitionSession {
  id: string;
  competitionId: string;
  sessionCode: string;
  startedAt: string;
  endedAt: string | null;
}

export interface CompetitionCheckin {
  competitionId: string;
  teamId: string;
  sessionId: string;
  scannedBy: string;
  scannedAt: string;
}

export interface ScoreRecord {
  id: string;
  competitionId: string;
  teamId: string;
  judgeId?: string | null;
  judgeName?: string;
  criterionScores?: Record<string, number>;
  score: number | null;
  status: ScoreStatus;
  feedback: string;
}

export interface CompetitionScoreTieBreak {
  competitionId: string;
  category: "Putra" | "Putri";
  score: number;
  teamId: string;
  orderPosition: number;
}

export interface LeaderboardCompetition {
  id: string;
  title: string;
  leaderboardPublished: boolean;
}

export interface CompetitionResetSummary {
  scores: number;
  cbtAttempts: number;
  submissions: number;
  attendance: number;
  qrCheckins: number;
  qrSessions: number;
}

export interface SubmissionRecord {
  submitted: boolean;
  url: string;
  submittedAt?: string;
}

export interface WorkspaceData {
  schools: School[];
  teams: Team[];
  participants: Participant[];
  judges: Judge[];
  eventStaff: EventStaff[];
  companions: Companion[];
  judgeAssignments: JudgeAssignment[];
  panitiaAssignments: PanitiaAssignment[];
  competitionParticipants: CompetitionParticipant[];
  competitionSessions: CompetitionSession[];
  competitionCheckins: CompetitionCheckin[];
  eventSchedules: EventScheduleItem[];
  trainingLogs: TrainingLog[];
  competitions: Competition[];
  leaderboardCompetitions: LeaderboardCompetition[];
  competitionScoreTieBreaks: CompetitionScoreTieBreak[];
  cbtQuestions: CbtQuestion[];
  scores: ScoreRecord[];
  submissions: Record<string, SubmissionRecord>;
  attendance: Record<string, boolean>;
  leaderboardPublished: boolean;
  certificatesPublished: boolean;
  certificatesPublishedAt: string | null;
}

const schoolRecords: School[] = [
  {
    id: "school-mi",
    name: "MI Ma’arif NU Islamiyah",
    schoolType: "MI",
    headmasterName: "H. Ahmad Fauzi, S.Pd.I.",
    headmasterTitle: "Kepala Madrasah / Ka Mabigus",
    pembinaName: "Siti Nur Aini, S.Pd.",
    pembinaTitle: "Pembina Pramuka",
  },
  {
    id: "school-mts",
    name: "MTs Ma’arif 28 Islamiyah",
    schoolType: "MTs",
    headmasterName: "Drs. Abdul Karim",
    headmasterTitle: "Kepala Madrasah / Ka Mabigus",
    pembinaName: "Rina Kurniasih, S.Pd.",
    pembinaTitle: "Pembina Pramuka",
  },
];

const teamRecords: Team[] = [
  { id: "team-elang", name: "Elang", category: "Putra" },
  { id: "team-rajawali", name: "Rajawali", category: "Putra" },
  { id: "team-garuda", name: "Garuda", category: "Putra" },
  { id: "team-melati", name: "Melati", category: "Putri" },
  { id: "team-kenari", name: "Kenari", category: "Putri" },
];

const participantSchoolsByTeam: Record<string, string> = {
  "team-elang": "school-mts",
  "team-rajawali": "school-mi",
  "team-garuda": "school-mi",
  "team-melati": "school-mi",
  "team-kenari": "school-mts",
};

const memberNames = [
  "Ahmad Fauzan",
  "Rizky Hidayat",
  "Fajar Ramadhan",
  "Dimas Saputra",
  "Ilham Maulana",
  "Rafi Firmansyah",
  "Arif Setiawan",
  "Naufal Akbar",
  "Daffa Pratama",
  "Raihan Kurnia",
  "Fikri Ramadhan",
  "Iqbal Nugraha",
  "Aditya Permana",
  "Rizal Maulana",
  "Farhan Hakim",
  "Bagas Santoso",
  "Reza Alfarizi",
  "Fauzan Akmal",
  "Hafiz Maulana",
  "Rendi Kurniawan",
  "Nabila Putri",
  "Aisyah Rahma",
  "Nadia Safitri",
  "Salsabila Zahra",
  "Putri Aulia",
  "Dinda Maharani",
  "Syifa Nurfadila",
  "Intan Permata",
  "Laila Khairunnisa",
  "Alya Ramadhani",
  "Nisa Amalia",
  "Zahra Fathia",
  "Annisa Rahmawati",
];

const teamSizes = [7, 7, 6, 6, 7];
const participantRecords: Participant[] = [];
let memberIndex = 0;

teamRecords.forEach((team, teamIndex) => {
  for (let index = 0; index < teamSizes[teamIndex]; index += 1) {
    participantRecords.push({
      id: `participant-${memberIndex + 1}`,
      name: memberNames[memberIndex],
      teamId: team.id,
      schoolId: participantSchoolsByTeam[team.id],
      isPinru: index === 0,
    });
    memberIndex += 1;
  }
});

export const COMPETITIONS: Competition[] = [
  {
    id: "pionering",
    title: "Pionering",
    description: "Bangun tandu dan menara dari tongkat serta tali.",
    taskType: "live",
    criteria: [],
    participantsPerTeam: 1,
    pinruOnly: false,
    isActive: true,
    currentQuestionSetId: null,
    cbtDurationMinutes: null,
  },
  {
    id: "sandi-morse",
    title: "Sandi dan Morse",
    description: "Pecahkan pesan sandi dan kirim jawaban lewat Morse.",
    taskType: "cbt",
    criteria: [],
    participantsPerTeam: 1,
    pinruOnly: false,
    isActive: true,
    currentQuestionSetId: null,
    cbtDurationMinutes: null,
  },
  {
    id: "p3k",
    title: "Pertolongan Pertama",
    description: "Tunjukkan langkah pertolongan pertama pada korban.",
    taskType: "upload",
    criteria: [],
    participantsPerTeam: 1,
    pinruOnly: false,
    isActive: true,
    currentQuestionSetId: null,
    cbtDurationMinutes: null,
  },
  {
    id: "sandi-pramuka",
    title: "Sandi Pramuka",
    description: "Unggah lembar jawaban sandi yang sudah dikerjakan.",
    taskType: "upload",
    criteria: [],
    participantsPerTeam: 1,
    pinruOnly: false,
    isActive: true,
    currentQuestionSetId: null,
    cbtDurationMinutes: null,
  },
  {
    id: "islamiyah",
    title: "Pengetahuan Islamiyah",
    description: "Jawab 20 pertanyaan pengetahuan umum dan keislaman.",
    taskType: "cbt",
    criteria: [],
    participantsPerTeam: 1,
    pinruOnly: false,
    isActive: true,
    currentQuestionSetId: null,
    cbtDurationMinutes: null,
  },
  {
    id: "yel-yel",
    title: "Yel-yel Regu",
    description: "Tampilkan yel-yel regu di depan dewan juri.",
    taskType: "live",
    criteria: [],
    participantsPerTeam: 1,
    pinruOnly: false,
    isActive: true,
    currentQuestionSetId: null,
    cbtDurationMinutes: null,
  },
];

export const CURRENT_PARTICIPANT_ID = "participant-1";
export const CURRENT_TEAM_ID = "team-elang";
export const CURRENT_USER_ID = "lt1-2026-001";

const scoreRecords: ScoreRecord[] = [
  {
    id: "score-elang-pionering",
    competitionId: "pionering",
    teamId: "team-elang",
    score: 88,
    status: "approved",
    feedback: "Simpul kuat dan konstruksi berdiri stabil.",
  },
  {
    id: "score-elang-morse",
    competitionId: "sandi-morse",
    teamId: "team-elang",
    score: 92,
    status: "pending_review",
    feedback: "Jawaban tepat. Waktu pengerjaan sangat baik.",
  },
  {
    id: "score-elang-p3k",
    competitionId: "p3k",
    teamId: "team-elang",
    score: 76,
    status: "approved",
    feedback: "Perhatikan urutan pemeriksaan kondisi korban.",
  },
  {
    id: "score-elang-sandi",
    competitionId: "sandi-pramuka",
    teamId: "team-elang",
    score: 84,
    status: "pending_review",
    feedback: "Beberapa jawaban masih perlu dicocokkan.",
  },
  {
    id: "score-elang-yelyel",
    competitionId: "yel-yel",
    teamId: "team-elang",
    score: 90,
    status: "approved",
    feedback: "Kompak dan kreatif.",
  },
  {
    id: "score-rajawali-pionering",
    competitionId: "pionering",
    teamId: "team-rajawali",
    score: 81,
    status: "pending_review",
    feedback: "Simpul pangkal perlu ditinjau kembali.",
  },
  {
    id: "score-rajawali-morse",
    competitionId: "sandi-morse",
    teamId: "team-rajawali",
    score: 89,
    status: "approved",
    feedback: "Tepat dan selesai sesuai waktu.",
  },
  {
    id: "score-rajawali-p3k",
    competitionId: "p3k",
    teamId: "team-rajawali",
    score: 82,
    status: "approved",
    feedback: "Penanganan luka dilakukan dengan benar.",
  },
  {
    id: "score-rajawali-sandi",
    competitionId: "sandi-pramuka",
    teamId: "team-rajawali",
    score: 85,
    status: "approved",
    feedback: "Sebagian besar jawaban sudah tepat.",
  },
  {
    id: "score-rajawali-yelyel",
    competitionId: "yel-yel",
    teamId: "team-rajawali",
    score: 87,
    status: "approved",
    feedback: "Penampilan percaya diri.",
  },
  {
    id: "score-garuda-pionering",
    competitionId: "pionering",
    teamId: "team-garuda",
    score: 87,
    status: "approved",
    feedback: "Konstruksi kokoh dan rapi.",
  },
  {
    id: "score-garuda-morse",
    competitionId: "sandi-morse",
    teamId: "team-garuda",
    score: 88,
    status: "approved",
    feedback: "Pesan terbaca dengan benar.",
  },
  {
    id: "score-garuda-p3k",
    competitionId: "p3k",
    teamId: "team-garuda",
    score: 83,
    status: "approved",
    feedback: "Kerja sama regu berjalan baik.",
  },
  {
    id: "score-garuda-sandi",
    competitionId: "sandi-pramuka",
    teamId: "team-garuda",
    score: 78,
    status: "pending_review",
    feedback: "Mohon cek satu lembar jawaban yang belum terbaca.",
  },
  {
    id: "score-garuda-yelyel",
    competitionId: "yel-yel",
    teamId: "team-garuda",
    score: 86,
    status: "approved",
    feedback: "Koreografi kompak.",
  },
  {
    id: "score-melati-pionering",
    competitionId: "pionering",
    teamId: "team-melati",
    score: 91,
    status: "approved",
    feedback: "Simpul dan struktur sangat rapi.",
  },
  {
    id: "score-melati-morse",
    competitionId: "sandi-morse",
    teamId: "team-melati",
    score: 95,
    status: "approved",
    feedback: "Akurasi dan waktu sangat baik.",
  },
  {
    id: "score-melati-p3k",
    competitionId: "p3k",
    teamId: "team-melati",
    score: 92,
    status: "approved",
    feedback: "Langkah pertolongan dilakukan berurutan.",
  },
  {
    id: "score-melati-sandi",
    competitionId: "sandi-pramuka",
    teamId: "team-melati",
    score: 84,
    status: "approved",
    feedback: "Jawaban sandi tepat.",
  },
  {
    id: "score-melati-yelyel",
    competitionId: "yel-yel",
    teamId: "team-melati",
    score: 88,
    status: "approved",
    feedback: "Ekspresi dan kekompakan baik.",
  },
  {
    id: "score-kenari-pionering",
    competitionId: "pionering",
    teamId: "team-kenari",
    score: 83,
    status: "approved",
    feedback: "Konstruksi berdiri dengan baik.",
  },
  {
    id: "score-kenari-morse",
    competitionId: "sandi-morse",
    teamId: "team-kenari",
    score: 86,
    status: "approved",
    feedback: "Mayoritas jawaban benar.",
  },
  {
    id: "score-kenari-p3k",
    competitionId: "p3k",
    teamId: "team-kenari",
    score: 68,
    status: "revision_needed",
    feedback: "Lengkapi penjelasan tentang pembidaian.",
  },
  {
    id: "score-kenari-sandi",
    competitionId: "sandi-pramuka",
    teamId: "team-kenari",
    score: 84,
    status: "approved",
    feedback: "Jawaban sesuai kunci.",
  },
  {
    id: "score-kenari-islamiyah",
    competitionId: "islamiyah",
    teamId: "team-kenari",
    score: 90,
    status: "approved",
    feedback: "Pengetahuan umum dikuasai dengan baik.",
  },
  {
    id: "score-kenari-yelyel",
    competitionId: "yel-yel",
    teamId: "team-kenari",
    score: 91,
    status: "approved",
    feedback: "Penampilan kreatif dan teratur.",
  },
];

export const INITIAL_WORKSPACE_DATA: WorkspaceData = {
  schools: schoolRecords,
  teams: teamRecords,
  participants: participantRecords,
  judges: [],
  eventStaff: [],
  companions: [],
  judgeAssignments: [],
  panitiaAssignments: [],
  competitionParticipants: [],
  competitionSessions: [],
  competitionCheckins: [],
  eventSchedules: [],
  trainingLogs: [],
  competitions: COMPETITIONS,
  leaderboardCompetitions: COMPETITIONS.map((competition) => ({
    id: competition.id,
    title: competition.title,
    leaderboardPublished: true,
  })),
  competitionScoreTieBreaks: [],
  cbtQuestions: [],
  scores: scoreRecords,
  submissions: {
    "pionering": { submitted: true, url: "" },
    "sandi-morse": { submitted: true, url: "" },
    "p3k": { submitted: true, url: "" },
    "sandi-pramuka": {
      submitted: true,
      url: "https://drive.google.com/",
    },
    "islamiyah": { submitted: false, url: "" },
    "yel-yel": { submitted: true, url: "" },
  },
  attendance: {},
  leaderboardPublished: true,
  certificatesPublished: false,
  certificatesPublishedAt: null,
};

type ProfileRow = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "id" | "full_name" | "role" | "school_id" | "is_active" | "avatar_url"
>;

const EMPTY_WORKSPACE_DATA: WorkspaceData = {
  schools: [],
  teams: [],
  participants: [],
  judges: [],
  eventStaff: [],
  companions: [],
  judgeAssignments: [],
  panitiaAssignments: [],
  competitionParticipants: [],
  competitionSessions: [],
  competitionCheckins: [],
  eventSchedules: [],
  trainingLogs: [],
  competitions: [],
  leaderboardCompetitions: [],
  competitionScoreTieBreaks: [],
  cbtQuestions: [],
  scores: [],
  submissions: {},
  attendance: {},
  leaderboardPublished: false,
  certificatesPublished: false,
  certificatesPublishedAt: null,
};

async function loadSupabaseWorkspace(
  userId: string | null,
): Promise<{ data: WorkspaceData; profile: ProfileRow | null }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return { data: EMPTY_WORKSPACE_DATA, profile: null };

  const [
    profileResult,
    schoolsResult,
    teamsResult,
    membershipsResult,
    profilesResult,
    judgeAssignmentsResult,
    panitiaAssignmentsResult,
    competitionParticipantsResult,
    competitionSessionsResult,
    competitionCheckinsResult,
    competitionsResult,
    leaderboardCompetitionsResult,
    scoresResult,
    tieBreaksResult,
    submissionsResult,
    settingsResult,
    trainingLogsResult,
  ] = await Promise.all([
    userId
    ? supabase
        .from("profiles")
        .select("id, full_name, role, school_id, is_active, avatar_url")
        .eq("id", userId)
        .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("schools").select("*").order("name"),
    supabase.from("teams").select("*").order("name"),
    userId
      ? supabase.from("team_members").select("*")
      : Promise.resolve({ data: [], error: null }),
    userId
      ? supabase.from("profiles").select("id, full_name, role, school_id")
      : Promise.resolve({ data: [], error: null }),
    userId
      ? supabase.from("judge_assignments").select("*")
      : Promise.resolve({ data: [], error: null }),
    userId
      ? supabase.from("panitia_assignments").select("*")
      : Promise.resolve({ data: [], error: null }),
    userId
      ? supabase.from("competition_participants").select("*")
      : Promise.resolve({ data: [], error: null }),
    userId
      ? supabase.from("competition_sessions").select("*")
      : Promise.resolve({ data: [], error: null }),
    userId
      ? supabase.from("competition_checkins").select("*")
      : Promise.resolve({ data: [], error: null }),
    supabase.from("competitions").select("*").order("created_at"),
    userId
      ? supabase.rpc("get_leaderboard_competitions")
      : Promise.resolve({ data: [], error: null }),
    supabase.rpc("get_workspace_scores"),
    supabase.from("competition_score_tie_breaks").select("*"),
    userId
      ? supabase.from("submissions").select("*")
      : Promise.resolve({ data: [], error: null }),
    supabase.from("event_settings").select("*").eq("id", true).maybeSingle(),
    userId
      ? supabase
          .from("training_logs")
          .select("*")
          .order("training_date", { ascending: false })
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);
  const results = [
    profileResult,
    schoolsResult,
    teamsResult,
    membershipsResult,
    profilesResult,
    judgeAssignmentsResult,
    panitiaAssignmentsResult,
    competitionParticipantsResult,
    competitionSessionsResult,
    competitionCheckinsResult,
    competitionsResult,
    leaderboardCompetitionsResult,
    scoresResult,
    tieBreaksResult,
    submissionsResult,
    settingsResult,
    trainingLogsResult,
  ];
  for (const result of results) {
    if (result.error) throw result.error;
  }

  const competitionRows = competitionsResult.data ?? [];
  const currentQuestionSetIds = competitionRows
    .map((competition) => competition.current_question_set_id)
    .filter((id): id is string => Boolean(id));
  const cbtQuestionRows =
    profileResult.data?.role === "operator" && currentQuestionSetIds.length
      ? await supabase
          .from("cbt_questions")
          .select("*")
          .in("question_set_id", currentQuestionSetIds)
          .order("position")
      : { data: [], error: null };
  if (cbtQuestionRows.error) throw cbtQuestionRows.error;

  const questionRows = cbtQuestionRows.data ?? [];
  const cbtAnswerKeyRows =
    profileResult.data?.role === "operator" && questionRows.length
      ? await supabase
          .from("cbt_answer_keys")
          .select("question_id, correct_option")
          .in(
            "question_id",
            questionRows.map((question) => question.id),
          )
      : { data: [], error: null };
  if (cbtAnswerKeyRows.error) throw cbtAnswerKeyRows.error;

  const competitionByQuestionSet = new Map(
    competitionRows
      .filter(
        (competition) => competition.current_question_set_id !== null,
      )
      .map((competition) => [
        competition.current_question_set_id,
        competition.id,
      ]),
  );
  const answerKeyByQuestion = new Map(
    (cbtAnswerKeyRows.data ?? []).map((answerKey) => [
      answerKey.question_id,
      answerKey.correct_option,
    ]),
  );
  const cbtQuestions: CbtQuestion[] = questionRows.map((question) => {
    const competitionId = competitionByQuestionSet.get(
      question.question_set_id,
    );
    const correctOption = answerKeyByQuestion.get(question.id);
    if (
      !competitionId ||
      question.options.length !== 4 ||
      question.options.some((option) => typeof option !== "string") ||
      correctOption === undefined ||
      correctOption < 1 ||
      correctOption > 4
    ) {
      throw new Error("Bank soal CBT dari Supabase tidak valid.");
    }

    return {
      id: question.id,
      competitionId,
      questionSetId: question.question_set_id,
      position: question.position,
      prompt: question.prompt,
      options: [
        question.options[0],
        question.options[1],
        question.options[2],
        question.options[3],
      ],
      correctOption: correctOption - 1,
    };
  });

  const canViewEventSchedule =
    profileResult.data !== null &&
    ["operator", "panitia", "peserta", "pendamping_regu"].includes(
      profileResult.data.role,
    );
  const eventSchedulesResult = canViewEventSchedule
    ? await supabase
        .from("event_schedules")
        .select("*")
        .order("event_date")
        .order("start_time")
    : { data: [], error: null };
  if (eventSchedulesResult.error) throw eventSchedulesResult.error;

  const schoolRows = schoolsResult.data ?? [];
  const teamRows = teamsResult.data ?? [];
  const membershipRows = membershipsResult.data ?? [];
  const profileRows = profilesResult.data ?? [];
  const latestSessionIds = new Map<string, string>();
  const orderedSessionRows = [...(competitionSessionsResult.data ?? [])].sort(
    (left, right) =>
      right.started_at.localeCompare(left.started_at) ||
      right.id.localeCompare(left.id),
  );
  for (const competitionSession of orderedSessionRows) {
    if (!latestSessionIds.has(competitionSession.competition_id)) {
      latestSessionIds.set(
        competitionSession.competition_id,
        competitionSession.id,
      );
    }
  }
  const settings = settingsResult.data;
  const submissionRecords: WorkspaceData["submissions"] = {};
  for (const submission of submissionsResult.data ?? []) {
    submissionRecords[`${submission.team_id}:${submission.competition_id}`] = {
      submitted: true,
      url: submission.submission_url,
      submittedAt: submission.submitted_at,
    };
  }
  const trainingLogs = await Promise.all(
    (trainingLogsResult.data ?? []).map(async (log) => {
      let evidenceUrl = log.evidence_url;
      let evidenceUrlError: string | null = null;
      if (log.evidence_path && !log.evidence_deleted_at) {
        const { data: signedUrl, error } = await supabase.storage
          .from(TRAINING_EVIDENCE_BUCKET)
          .createSignedUrl(log.evidence_path, 60 * 60);
        if (error) {
          console.error("Gagal membuat tautan sementara foto latihan.", error);
          evidenceUrlError = "Foto belum dapat ditampilkan.";
        } else {
          evidenceUrl = signedUrl.signedUrl;
        }
      }
      return {
        id: log.id,
        teamId: log.team_id,
        createdBy: log.created_by,
        trainingDate: log.training_date,
        evidenceUrl,
        evidenceUrlError,
        evidencePath: log.evidence_path,
        evidenceDeletedAt: log.evidence_deleted_at,
        createdAt: log.created_at,
        confirmedAt: log.confirmed_at,
        confirmedBy: log.confirmed_by,
      };
    }),
  );

  return {
    profile: profileResult.data,
    data: {
      schools: schoolRows.map((school) => ({
        id: school.id,
        name: school.name,
        schoolType: school.school_type,
        headmasterName: school.headmaster_name,
        headmasterTitle: school.headmaster_title,
        pembinaName: school.pembina_name,
        pembinaTitle: school.pembina_title,
      })),
      teams: teamRows.map((team) => ({
        id: team.id,
        name: team.name,
        category: team.category === "putra" ? "Putra" : "Putri",
        pendampingId: team.pendamping_id,
      })),
      participants: profileRows
        .filter((person) => person.role === "peserta")
        .map((person) => {
          const membership = membershipRows.find(
            (row) => row.user_id === person.id,
          );
          return {
            id: person.id,
            name: person.full_name,
            teamId: membership?.team_id ?? "",
            schoolId: person.school_id,
            isPinru: membership?.is_pinru ?? false,
          };
        }),
      judges: profileRows
        .filter((person) => person.role === "juri")
        .map((person) => ({ id: person.id, name: person.full_name })),
      eventStaff: profileRows
        .filter((person) => person.role === "panitia")
        .map((person) => ({ id: person.id, name: person.full_name })),
      companions: profileRows
        .filter((person) => person.role === "pendamping_regu")
        .map((person) => ({ id: person.id, name: person.full_name })),
      judgeAssignments: (judgeAssignmentsResult.data ?? []).map((assignment) => ({
        id: assignment.id,
        juriId: assignment.juri_id,
        competitionId: assignment.competition_id,
      })),
      panitiaAssignments: (panitiaAssignmentsResult.data ?? []).map(
        (assignment) => ({
          id: assignment.id,
          panitiaId: assignment.panitia_id,
          competitionId: assignment.competition_id,
        }),
      ),
      competitionParticipants: (
        competitionParticipantsResult.data ?? []
      ).map((participant) => ({
        competitionId: participant.competition_id,
        teamId: participant.team_id,
        userId: participant.user_id,
      })),
      competitionSessions: (competitionSessionsResult.data ?? []).map(
        (competitionSession) => ({
          id: competitionSession.id,
          competitionId: competitionSession.competition_id,
          sessionCode: competitionSession.session_code,
          startedAt: competitionSession.started_at,
          endedAt: competitionSession.ended_at,
        }),
      ),
      competitionCheckins: (competitionCheckinsResult.data ?? []).map(
        (checkin) => ({
          competitionId: checkin.competition_id,
          teamId: checkin.team_id,
          sessionId: checkin.session_id,
          scannedBy: checkin.scanned_by,
          scannedAt: checkin.scanned_at,
        }),
      ),
      eventSchedules: (eventSchedulesResult.data ?? []).map((schedule) => ({
        id: schedule.id,
        title: schedule.title,
        responsiblePerson: schedule.responsible_person,
        eventDate: schedule.event_date,
        startTime: schedule.start_time.slice(0, 5),
        endTime: schedule.end_time.slice(0, 5),
      })),
      trainingLogs,
      competitions: competitionRows.map((competition) => ({
        id: competition.id,
        title: competition.title,
        description: competition.description,
        taskType: competition.task_type,
        criteria: parseScoringCriteria(competition.criteria),
        participantsPerTeam: competition.participants_per_team,
        pinruOnly: competition.pinru_only,
        isActive: competition.is_active,
        cbtDurationMinutes: competition.cbt_duration_minutes,
        leaderboardPublished: competition.leaderboard_published,
        currentQuestionSetId: competition.current_question_set_id,
      })),
      leaderboardCompetitions: (leaderboardCompetitionsResult.data ?? []).map(
        (competition) => ({
          id: competition.id,
          title: competition.title,
          leaderboardPublished: competition.leaderboard_published,
        }),
      ),
      competitionScoreTieBreaks: (tieBreaksResult.data ?? []).map((tieBreak) => ({
        competitionId: tieBreak.competition_id,
        category: tieBreak.category === "putra" ? "Putra" : "Putri",
        score: Number(tieBreak.score_value),
        teamId: tieBreak.team_id,
        orderPosition: tieBreak.order_position,
      })),
      cbtQuestions,
      scores: (scoresResult.data ?? []).map((score) => ({
        id: score.id,
        competitionId: score.competitionId,
        teamId: score.teamId,
        judgeId: score.judgeId,
        judgeName: score.judgeName,
        criterionScores: parseCriterionScores(score.criterionScores),
        score: typeof score.score === "number" ? score.score : null,
        status: score.status,
        feedback: score.feedback,
      })),
      submissions: submissionRecords,
      attendance: Object.fromEntries(
        (competitionCheckinsResult.data ?? [])
          .filter(
            (checkin) =>
              latestSessionIds.get(checkin.competition_id) ===
              checkin.session_id,
          )
          .map((checkin) => [
            `${checkin.team_id}:${checkin.competition_id}`,
            true,
          ]),
      ),
      leaderboardPublished: settings?.leaderboard_published ?? false,
      certificatesPublished: settings?.certificates_published ?? false,
      certificatesPublishedAt: settings?.certificates_published_at ?? null,
    },
  };
}

interface WorkspaceContextValue {
  data: WorkspaceData;
  isConnected: boolean;
  authReady: boolean;
  dataLoading: boolean;
  dataError: string | null;
  dataRefreshError: string | null;
  session: Session | null;
  profile: ProfileRow | null;
  currentUserId: string;
  refreshWorkspace: () => Promise<void>;
  signIn: (loginId: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createSchool: (
    school: Omit<School, "id">,
  ) => Promise<void>;
  createTeam: (team: Omit<Team, "id">) => Promise<void>;
  updateTeam: (teamId: string, name: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  createCompetition: (
    competition: Omit<Competition, "currentQuestionSetId">,
  ) => Promise<void>;
  updateCompetition: (
    competitionId: string,
    changes: Pick<
      Competition,
      | "title"
      | "description"
      | "taskType"
      | "criteria"
      | "participantsPerTeam"
      | "pinruOnly"
      | "cbtDurationMinutes"
    >,
  ) => Promise<void>;
  deleteCompetition: (competitionId: string) => Promise<void>;
  assignJudge: (juriId: string, competitionId: string) => Promise<void>;
  removeJudgeAssignment: (assignmentId: string) => Promise<void>;
  assignPanitia: (panitiaId: string, competitionId: string) => Promise<void>;
  removePanitiaAssignment: (assignmentId: string) => Promise<void>;
  createEventSchedule: (
    schedule: Omit<EventScheduleItem, "id">,
  ) => Promise<void>;
  createTrainingLog: (teamId: string, evidenceFile: File) => Promise<void>;
  deleteTrainingLogEvidence: (trainingLogId: string) => Promise<void>;
  confirmTrainingLog: (trainingLogId: string) => Promise<unknown | null>;
  updateEventSchedule: (
    scheduleId: string,
    schedule: Omit<EventScheduleItem, "id">,
  ) => Promise<void>;
  deleteEventSchedule: (scheduleId: string) => Promise<void>;
  updateScore: (
    teamId: string,
    competitionId: string,
    score: number,
    criterionScores: Record<string, number>,
    feedback: string,
    status: ScoreStatus,
  ) => Promise<void>;
  setScoreStatus: (
    scoreId: string,
    status: ScoreStatus,
    feedback?: string,
  ) => Promise<void>;
  getCompetitionResetSummary: (
    competitionId: string,
  ) => Promise<CompetitionResetSummary>;
  resetCompetitionTestData: (
    competitionId: string,
  ) => Promise<CompetitionResetSummary>;
  updateSchool: (schoolId: string, changes: Partial<School>) => Promise<void>;
  assignParticipants: (participantIds: string[], teamId: string) => Promise<void>;
  setCompetitionRoster: (
    competitionId: string,
    teamId: string,
    participantIds: string[],
  ) => Promise<void>;
  setTeamPinru: (userId: string, teamId: string) => Promise<void>;
  setCompetitionActive: (competitionId: string, active: boolean) => Promise<void>;
  startCompetitionSession: (competitionId: string) => Promise<string>;
  endCompetitionSession: (competitionId: string) => Promise<void>;
  setCompetitionTeamCheckin: (
    competitionId: string,
    teamId: string,
    shouldBePresent: boolean,
  ) => Promise<void>;
  checkInCompetitionByCode: (
    sessionCode: string,
  ) => Promise<{ competitionId: string; teamId: string; sessionId: string }>;
  saveCompetitionQuestions: (
    competitionId: string,
    questions: CbtQuestionDraft[],
  ) => Promise<void>;
  getCbtAttemptQuestions: (
    competitionId: string,
  ) => Promise<CbtAttemptQuestion[]>;
  getCbtAttemptState: (
    competitionId: string,
  ) => Promise<CbtAttemptState | null>;
  saveCbtAnswers: (
    attemptId: string,
    answers: Record<string, number>,
    revision: number,
  ) => Promise<number>;
  recordCbtTabViolation: (
    attemptId: string,
  ) => Promise<{ violationCount: number; lockedAt: string | null }>;
  getCbtProctorAttempts: (
    competitionId: string,
  ) => Promise<CbtProctorAttempt[]>;
  releaseCbtAttemptLock: (attemptId: string) => Promise<void>;
  finalizeCbtAttemptAtDeadline: (attemptId: string) => Promise<number>;
  submitCbtAnswers: (
    attemptId: string,
    answers: Record<string, number>,
  ) => Promise<number>;
  submitWork: (competitionId: string, url: string) => Promise<void>;
  setLeaderboardPublished: (published: boolean) => Promise<void>;
  setCompetitionLeaderboardPublished: (
    competitionId: string,
    published: boolean,
  ) => Promise<void>;
  saveCompetitionScoreTieBreak: (
    competitionId: string,
    category: "Putra" | "Putri",
    score: number,
    orderedTeamIds: string[],
  ) => Promise<void>;
  setCertificatesPublished: (published: boolean) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan yang tidak diketahui.";
}

function parseScoringCriteria(value: Json): ScoringCriterion[] {
  if (!Array.isArray(value)) {
    throw new Error("Kriteria penilaian mata lomba tidak valid.");
  }
  return value.map((criterion) => {
    if (
      typeof criterion !== "object" ||
      criterion === null ||
      Array.isArray(criterion) ||
      typeof criterion.id !== "string" ||
      typeof criterion.name !== "string" ||
      typeof criterion.weight !== "number" ||
      criterion.weight < 0 ||
      criterion.weight > 100
    ) {
      throw new Error("Format kriteria penilaian mata lomba tidak valid.");
    }
    return {
      id: criterion.id,
      name: criterion.name,
      weight: criterion.weight,
    };
  });
}

function parseCriterionScores(value: Json): Record<string, number> {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value)
  ) {
    throw new Error("Nilai kriteria dari Supabase tidak valid.");
  }

  const scores: Record<string, number> = {};
  for (const [criterionId, score] of Object.entries(value)) {
    if (typeof score !== "number" || score < 0 || score > 100) {
      throw new Error("Nilai kriteria dari Supabase tidak valid.");
    }
    scores[criterionId] = score;
  }
  return scores;
}

function parseCompetitionResetSummary(value: Json): CompetitionResetSummary {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Ringkasan reset mata lomba tidak valid.");
  }
  const count = (key: keyof CompetitionResetSummary) => {
    const result = value[key];
    if (
      typeof result !== "number" ||
      !Number.isSafeInteger(result) ||
      result < 0
    ) {
      throw new Error("Jumlah data pada ringkasan reset tidak valid.");
    }
    return result;
  };
  return {
    scores: count("scores"),
    cbtAttempts: count("cbtAttempts"),
    submissions: count("submissions"),
    attendance: count("attendance"),
    qrCheckins: count("qrCheckins"),
    qrSessions: count("qrSessions"),
  };
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const isConnected = isSupabaseConfigured();
  const supabase = getSupabaseBrowserClient();
  const [data, setData] = useState<WorkspaceData>(EMPTY_WORKSPACE_DATA);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [authReady, setAuthReady] = useState(!isConnected);
  const [dataLoading, setDataLoading] = useState(isConnected);
  const [dataError, setDataError] = useState<string | null>(null);
  const [dataRefreshError, setDataRefreshError] = useState<string | null>(null);
  const refreshRequestId = useRef(0);
  const lastForegroundRefreshAt = useRef(0);
  const hasLoadedWorkspace = useRef(false);
  const lastLoadedUserId = useRef<string | null>(null);

  const refreshRemoteData = useCallback(async (userId: string | null) => {
    const requestId = ++refreshRequestId.current;
    const isBlockingLoad =
      !hasLoadedWorkspace.current || lastLoadedUserId.current !== userId;
    if (isBlockingLoad) {
      setDataLoading(true);
      setDataError(null);
    }
    setDataRefreshError(null);
    try {
      const loaded = await loadSupabaseWorkspace(userId);
      if (requestId !== refreshRequestId.current) return;
      setData(loaded.data);
      setProfile(loaded.profile);
      hasLoadedWorkspace.current = true;
      lastLoadedUserId.current = userId;
    } catch (error) {
      if (requestId !== refreshRequestId.current) return;
      console.error("Gagal memuat data LT-1 dari Supabase.", error);
      if (isBlockingLoad) {
        setDataError(getErrorMessage(error));
        setData(EMPTY_WORKSPACE_DATA);
        setProfile(null);
      } else {
        setDataRefreshError(
          "Data belum dapat diperbarui. Periksa koneksi, lalu coba lagi.",
        );
      }
    } finally {
      if (requestId === refreshRequestId.current) {
        if (isBlockingLoad) setDataLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      setDataLoading(false);
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
      void refreshRemoteData(nextSession?.user.id ?? null);
    });

    return () => subscription.unsubscribe();
  }, [refreshRemoteData, supabase]);

  useEffect(() => {
    if (!supabase || !authReady || !session) return;

    const refreshOnForeground = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastForegroundRefreshAt.current < 1500) return;
      lastForegroundRefreshAt.current = now;
      void refreshRemoteData(session.user.id);
    };

    document.addEventListener("visibilitychange", refreshOnForeground);
    window.addEventListener("focus", refreshOnForeground);
    window.addEventListener("pageshow", refreshOnForeground);

    return () => {
      document.removeEventListener("visibilitychange", refreshOnForeground);
      window.removeEventListener("focus", refreshOnForeground);
      window.removeEventListener("pageshow", refreshOnForeground);
    };
  }, [authReady, refreshRemoteData, session, supabase]);

  useEffect(() => {
    if (!supabase || !session || profile?.role !== "operator") return;

    const channel = supabase
      .channel("operator-training-logs")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "training_logs" },
        () => void refreshRemoteData(session.user.id),
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(
            "Langganan Realtime laporan latihan gagal.",
            status,
          );
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile?.role, refreshRemoteData, session, supabase]);

  useEffect(() => {
    if (
      !supabase ||
      !session ||
      !profile ||
      !["juri", "panitia"].includes(profile.role)
    ) {
      return;
    }

    const channel = supabase
      .channel("judge-competition-checkins")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "competition_checkins" },
        () => void refreshRemoteData(session.user.id),
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(
            "Langganan Realtime check-in lomba gagal.",
            status,
          );
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile, refreshRemoteData, session, supabase]);

  useEffect(() => {
    if (
      !supabase ||
      !session ||
      !profile ||
      !["juri", "panitia"].includes(profile.role)
    ) {
      return;
    }

    const channel = supabase
      .channel("judge-competition-sessions")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "competition_sessions" },
        () => void refreshRemoteData(session.user.id),
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error(
            "Langganan Realtime sesi lomba gagal.",
            status,
          );
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile, refreshRemoteData, session, supabase]);

  const requireClient = () => {
    if (!supabase) throw new Error("Konfigurasi Supabase belum tersedia.");
    return supabase;
  };

  const deleteTrainingLogEvidence = async (trainingLogId: string) => {
    const client = requireClient();
    const { data: log, error: loadError } = await client
      .from("training_logs")
      .select("evidence_path, evidence_deleted_at, confirmed_at")
      .eq("id", trainingLogId)
      .single();
    if (loadError) throw loadError;
    if (!log.evidence_path || log.evidence_deleted_at) return;
    if (!log.confirmed_at) {
      throw new Error("Bukti latihan hanya dapat dihapus setelah dikonfirmasi.");
    }

    const { error: removeError } = await client.storage
      .from(TRAINING_EVIDENCE_BUCKET)
      .remove([log.evidence_path]);
    if (removeError) throw removeError;

    const deletedAt = new Date().toISOString();
    const { error: updateError } = await client
      .from("training_logs")
      .update({ evidence_deleted_at: deletedAt })
      .eq("id", trainingLogId)
      .is("evidence_deleted_at", null)
      .select("id")
      .single();
    if (updateError) throw updateError;

    setData((current) => ({
      ...current,
      trainingLogs: current.trainingLogs.map((item) =>
        item.id === trainingLogId
          ? {
              ...item,
              evidenceUrl: null,
              evidenceUrlError: null,
              evidenceDeletedAt: deletedAt,
            }
          : item,
      ),
    }));
  };

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      data,
      isConnected,
      authReady,
      dataLoading,
      dataError,
      dataRefreshError,
      session,
      profile,
      currentUserId: session?.user.id ?? CURRENT_USER_ID,
      refreshWorkspace: async () => {
        await refreshRemoteData(session?.user.id ?? null);
      },
      signIn: async (loginId, password) => {
        const devicePreparation = await fetch("/api/auth/device", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "prepare" }),
        });
        if (!devicePreparation.ok) {
          throw new Error("Perangkat gagal disiapkan untuk proses login.");
        }

        const { error } = await requireClient().auth.signInWithPassword({
          email: loginIdToAuthEmail(loginId),
          password,
        });
        if (error) throw error;

        try {
          const response = await fetch("/api/auth/device", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "bind" }),
          });
          const payload: unknown = await response.json();
          if (!response.ok) {
            const message =
              typeof payload === "object" &&
              payload !== null &&
              "error" in payload &&
              typeof payload.error === "string"
                ? payload.error
                : "Pendaftaran perangkat gagal.";
            throw new Error(message);
          }
        } catch (bindingError) {
          const { error: signOutError } = await requireClient().auth.signOut({
            scope: "local",
          });
          if (signOutError) {
            console.error(
              "Sesi login lokal gagal diakhiri setelah pendaftaran perangkat ditolak.",
              signOutError,
            );
            throw new Error(
              "Pendaftaran perangkat gagal dan sesi lokal tidak dapat diakhiri. Muat ulang halaman sebelum mencoba lagi.",
            );
          }
          throw bindingError;
        }
      },
      signOut: async () => {
        const { error } = await requireClient().auth.signOut();
        if (error) throw error;
      },
      createSchool: async (school) => {
        let nextSchool: School = { id: crypto.randomUUID(), ...school };
        if (supabase) {
          const { data: saved, error } = await supabase
            .from("schools")
            .insert({
              name: school.name,
              school_type: school.schoolType,
              headmaster_name: school.headmasterName,
              headmaster_title: school.headmasterTitle,
              pembina_name: school.pembinaName,
              pembina_title: school.pembinaTitle,
            })
            .select("*")
            .single();
          if (error) throw error;
          nextSchool = {
            id: saved.id,
            name: saved.name,
            schoolType: saved.school_type,
            headmasterName: saved.headmaster_name,
            headmasterTitle: saved.headmaster_title,
            pembinaName: saved.pembina_name,
            pembinaTitle: saved.pembina_title,
          };
        }
        setData((current) => ({
          ...current,
          schools: [...current.schools, nextSchool],
        }));
      },
      createTeam: async (team) => {
        let nextTeam: Team = { id: crypto.randomUUID(), ...team };
        if (supabase) {
          const { data: saved, error } = await supabase
            .from("teams")
            .insert({
              name: team.name,
              category: team.category === "Putra" ? "putra" : "putri",
            })
            .select("*")
            .single();
          if (error) throw error;
          nextTeam = {
            id: saved.id,
            name: saved.name,
            category: saved.category === "putra" ? "Putra" : "Putri",
          };
        }
        setData((current) => ({
          ...current,
          teams: [...current.teams, nextTeam],
        }));
      },
      updateTeam: async (teamId, name) => {
        if (supabase) {
          const { error } = await supabase
            .from("teams")
            .update({ name })
            .eq("id", teamId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          teams: current.teams.map((team) =>
            team.id === teamId ? { ...team, name } : team,
          ),
        }));
      },
      deleteTeam: async (teamId) => {
        if (supabase) {
          const { error } = await supabase
            .from("teams")
            .delete()
            .eq("id", teamId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          teams: current.teams.filter((team) => team.id !== teamId),
          participants: current.participants.map((participant) =>
            participant.teamId === teamId
              ? { ...participant, teamId: "", isPinru: false }
              : participant,
          ),
          scores: current.scores.filter((score) => score.teamId !== teamId),
          submissions: Object.fromEntries(
            Object.entries(current.submissions).filter(
              ([key]) => !key.startsWith(`${teamId}:`),
            ),
          ),
          attendance: Object.fromEntries(
            Object.entries(current.attendance).filter(
              ([key]) => !key.startsWith(`${teamId}:`),
            ),
          ),
        }));
      },
      createCompetition: async (competition) => {
        if (supabase) {
          const { error } = await supabase.from("competitions").insert({
            id: competition.id,
            title: competition.title,
            description: competition.description,
            task_type: competition.taskType,
            criteria: competition.criteria.map((criterion) => ({
              id: criterion.id,
              name: criterion.name,
              weight: criterion.weight,
            })),
            participants_per_team: competition.participantsPerTeam,
            pinru_only: competition.pinruOnly,
            is_active: competition.isActive,
            cbt_duration_minutes: competition.cbtDurationMinutes,
          });
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          competitions: [
            ...current.competitions,
            { ...competition, currentQuestionSetId: null },
          ],
        }));
      },
      updateCompetition: async (competitionId, changes) => {
        if (supabase) {
          const { error } = await supabase
            .from("competitions")
            .update({
              title: changes.title,
              description: changes.description,
              task_type: changes.taskType,
              participants_per_team: changes.participantsPerTeam,
              pinru_only: changes.pinruOnly,
              cbt_duration_minutes: changes.cbtDurationMinutes,
              criteria:
                changes.taskType === "cbt"
                  ? []
                  : changes.criteria.map((criterion) => ({
                      id: criterion.id,
                      name: criterion.name,
                      weight: criterion.weight,
                    })),
            })
            .eq("id", competitionId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          competitions: current.competitions.map((competition) =>
            competition.id === competitionId
              ? { ...competition, ...changes }
              : competition,
          ),
        }));
      },
      deleteCompetition: async (competitionId) => {
        if (supabase) {
          const { error } = await supabase
            .from("competitions")
            .delete()
            .eq("id", competitionId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          competitions: current.competitions.filter(
            (competition) => competition.id !== competitionId,
          ),
          judgeAssignments: current.judgeAssignments.filter(
            (assignment) => assignment.competitionId !== competitionId,
          ),
          panitiaAssignments: current.panitiaAssignments.filter(
            (assignment) => assignment.competitionId !== competitionId,
          ),
          competitionParticipants: current.competitionParticipants.filter(
            (participant) => participant.competitionId !== competitionId,
          ),
          competitionSessions: current.competitionSessions.filter(
            (competitionSession) =>
              competitionSession.competitionId !== competitionId,
          ),
          competitionCheckins: current.competitionCheckins.filter(
            (checkin) => checkin.competitionId !== competitionId,
          ),
          scores: current.scores.filter(
            (score) => score.competitionId !== competitionId,
          ),
          submissions: Object.fromEntries(
            Object.entries(current.submissions).filter(
              ([key]) => key !== competitionId,
            ),
          ),
          attendance: Object.fromEntries(
            Object.entries(current.attendance).filter(
              ([key]) => !key.endsWith(`:${competitionId}`),
            ),
          ),
        }));
      },
      assignJudge: async (juriId, competitionId) => {
        let assignment: JudgeAssignment = {
          id: crypto.randomUUID(),
          juriId,
          competitionId,
        };
        if (supabase) {
          const { data: saved, error } = await supabase
            .from("judge_assignments")
            .upsert(
              { juri_id: juriId, competition_id: competitionId },
              { onConflict: "juri_id,competition_id" },
            )
            .select("*")
            .single();
          if (error) throw error;
          assignment = {
            id: saved.id,
            juriId: saved.juri_id,
            competitionId: saved.competition_id,
          };
        }
        setData((current) => ({
          ...current,
          judgeAssignments: current.judgeAssignments.some(
            (item) =>
              item.juriId === juriId && item.competitionId === competitionId,
          )
            ? current.judgeAssignments
            : [...current.judgeAssignments, assignment],
        }));
      },
      removeJudgeAssignment: async (assignmentId) => {
        if (supabase) {
          const { error } = await supabase
            .from("judge_assignments")
            .delete()
            .eq("id", assignmentId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          judgeAssignments: current.judgeAssignments.filter(
            (assignment) => assignment.id !== assignmentId,
          ),
        }));
      },
      assignPanitia: async (panitiaId, competitionId) => {
        let assignment: PanitiaAssignment = {
          id: crypto.randomUUID(),
          panitiaId,
          competitionId,
        };
        if (supabase) {
          const { data: saved, error } = await supabase
            .from("panitia_assignments")
            .upsert(
              { panitia_id: panitiaId, competition_id: competitionId },
              { onConflict: "panitia_id,competition_id" },
            )
            .select("*")
            .single();
          if (error) throw error;
          assignment = {
            id: saved.id,
            panitiaId: saved.panitia_id,
            competitionId: saved.competition_id,
          };
        }
        setData((current) => ({
          ...current,
          panitiaAssignments: current.panitiaAssignments.some(
            (item) =>
              item.panitiaId === panitiaId &&
              item.competitionId === competitionId,
          )
            ? current.panitiaAssignments
            : [...current.panitiaAssignments, assignment],
        }));
      },
      removePanitiaAssignment: async (assignmentId) => {
        if (supabase) {
          const { error } = await supabase
            .from("panitia_assignments")
            .delete()
            .eq("id", assignmentId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          panitiaAssignments: current.panitiaAssignments.filter(
            (assignment) => assignment.id !== assignmentId,
          ),
        }));
      },
      createEventSchedule: async (schedule) => {
        let nextSchedule: EventScheduleItem = {
          id: crypto.randomUUID(),
          ...schedule,
        };
        if (supabase) {
          const { data: saved, error } = await supabase
            .from("event_schedules")
            .insert({
              title: schedule.title,
              responsible_person: schedule.responsiblePerson,
              event_date: schedule.eventDate,
              start_time: schedule.startTime,
              end_time: schedule.endTime,
            })
            .select("*")
            .single();
          if (error) throw error;
          nextSchedule = {
            id: saved.id,
            title: saved.title,
            responsiblePerson: saved.responsible_person,
            eventDate: saved.event_date,
            startTime: saved.start_time.slice(0, 5),
            endTime: saved.end_time.slice(0, 5),
          };
        }
        setData((current) => ({
          ...current,
          eventSchedules: [...current.eventSchedules, nextSchedule],
        }));
      },
      createTrainingLog: async (teamId, evidenceFile) => {
        if (!session) {
          throw new Error("Masuk dengan akun pendamping untuk mencatat latihan.");
        }
        const client = requireClient();
        const extensionByMimeType: Record<
          (typeof TRAINING_EVIDENCE_MIME_TYPES)[number],
          string
        > = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
        };
        const extension =
          extensionByMimeType[
            evidenceFile.type as (typeof TRAINING_EVIDENCE_MIME_TYPES)[number]
          ];
        if (!extension) {
          throw new Error("Pilih foto berformat JPG, PNG, atau WebP.");
        }
        if (evidenceFile.size > TRAINING_EVIDENCE_MAX_BYTES) {
          throw new Error("Ukuran foto maksimal 10 MB.");
        }

        const evidencePath = `${teamId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await client.storage
          .from(TRAINING_EVIDENCE_BUCKET)
          .upload(evidencePath, evidenceFile, {
            contentType: evidenceFile.type,
            upsert: false,
          });
        if (uploadError) throw uploadError;

        let evidenceUrl: string;
        try {
          const { data: signedUrl, error: signedUrlError } = await client.storage
            .from(TRAINING_EVIDENCE_BUCKET)
            .createSignedUrl(evidencePath, 60 * 60);
          if (signedUrlError) throw signedUrlError;
          evidenceUrl = signedUrl.signedUrl;

          const { data: saved, error } = await client
            .from("training_logs")
            .insert({
              team_id: teamId,
              created_by: session.user.id,
              evidence_url: null,
              evidence_path: evidencePath,
            })
            .select("*")
            .single();
          if (error?.code === "23505") throw new Error(error.message);
          if (error) throw error;

          const nextLog: TrainingLog = {
            id: saved.id,
            teamId: saved.team_id,
            createdBy: saved.created_by,
            trainingDate: saved.training_date,
            evidenceUrl,
            evidenceUrlError: null,
            evidencePath: saved.evidence_path,
            evidenceDeletedAt: saved.evidence_deleted_at,
            createdAt: saved.created_at,
            confirmedAt: saved.confirmed_at,
            confirmedBy: saved.confirmed_by,
          };
          setData((current) => ({
            ...current,
            trainingLogs: [nextLog, ...current.trainingLogs],
          }));
        } catch (error) {
          const { error: cleanupError } = await client.storage
            .from(TRAINING_EVIDENCE_BUCKET)
            .remove([evidencePath]);
          if (cleanupError) {
            console.error(
              "Gagal membersihkan foto setelah penyimpanan catatan latihan gagal.",
              cleanupError,
            );
            throw new Error(
              "Catatan gagal disimpan dan foto sementara belum dapat dibersihkan.",
              { cause: error },
            );
          }
          throw error;
        }
      },
      deleteTrainingLogEvidence,
      confirmTrainingLog: async (trainingLogId) => {
        const { data: confirmedAt, error } = await requireClient().rpc(
          "confirm_training_log",
          { target_log_id: trainingLogId },
        );
        if (error) throw error;
        if (!confirmedAt) {
          throw new Error("Konfirmasi latihan tidak berhasil dicatat.");
        }
        setData((current) => ({
          ...current,
          trainingLogs: current.trainingLogs.map((log) =>
            log.id === trainingLogId
              ? {
                  ...log,
                  confirmedAt,
                  confirmedBy: session?.user.id ?? null,
                }
              : log,
          ),
        }));
        try {
          await deleteTrainingLogEvidence(trainingLogId);
          return null;
        } catch (cleanupError) {
          return cleanupError;
        }
      },
      updateEventSchedule: async (scheduleId, schedule) => {
        if (supabase) {
          const { error } = await supabase
            .from("event_schedules")
            .update({
              title: schedule.title,
              responsible_person: schedule.responsiblePerson,
              event_date: schedule.eventDate,
              start_time: schedule.startTime,
              end_time: schedule.endTime,
            })
            .eq("id", scheduleId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          eventSchedules: current.eventSchedules.map((item) =>
            item.id === scheduleId ? { id: scheduleId, ...schedule } : item,
          ),
        }));
      },
      deleteEventSchedule: async (scheduleId) => {
        if (supabase) {
          const { error } = await supabase
            .from("event_schedules")
            .delete()
            .eq("id", scheduleId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          eventSchedules: current.eventSchedules.filter(
            (item) => item.id !== scheduleId,
          ),
        }));
      },
      updateScore: async (
        teamId,
        competitionId,
        score,
        criterionScores,
        feedback,
        status,
      ) => {
        const judgeId = session?.user.id ?? CURRENT_USER_ID;
        let scoreId = `score-${teamId}-${competitionId}-${judgeId}`;
        if (supabase && session) {
          const existing = data.scores.find(
            (record) =>
              record.teamId === teamId &&
              record.competitionId === competitionId &&
              record.judgeId === session.user.id,
          );
          const values = {
            score_value: score,
            criterion_scores: criterionScores,
            feedback_notes: feedback,
            status,
          };
          const query = existing
            ? supabase
                .from("scores")
                .update(values)
                .eq("id", existing.id)
            : supabase.from("scores").insert({
                team_id: teamId,
                competition_id: competitionId,
                ...values,
                juri_id: session.user.id,
              });
          const { data: saved, error } = await query.select("id").single();
          if (error) throw error;
          scoreId = saved.id;
        }
        setData((current) => {
          const existing = current.scores.find(
            (record) =>
              record.teamId === teamId &&
              record.competitionId === competitionId &&
              (record.judgeId === judgeId ||
                (!isConnected && !record.judgeId)),
          );
          const nextRecord = {
            id: existing?.id ?? scoreId,
            teamId,
            competitionId,
            judgeId: judgeId || null,
            judgeName:
              current.judges.find((judge) => judge.id === judgeId)?.name ??
              "",
            criterionScores,
            score,
            feedback,
            status,
          };
          return {
            ...current,
            scores: existing
              ? current.scores.map((record) =>
                  record.id === existing.id ? nextRecord : record,
                )
              : [...current.scores, nextRecord],
          };
        });
      },
      setScoreStatus: async (scoreId, status, feedback) => {
        if (supabase) {
          const { error } = await supabase
            .from("scores")
            .update({
              status,
              ...(feedback === undefined ? {} : { feedback_notes: feedback }),
            })
            .eq("id", scoreId)
            .select("id")
            .single();
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          scores: current.scores.map((record) =>
            record.id === scoreId
              ? { ...record, status, ...(feedback === undefined ? {} : { feedback }) }
              : record,
          ),
        }));
      },
      getCompetitionResetSummary: async (competitionId) => {
        const { data: result, error } = await requireClient().rpc(
          "get_competition_reset_summary",
          { target_competition_id: competitionId },
        );
        if (error) throw error;
        return parseCompetitionResetSummary(result);
      },
      resetCompetitionTestData: async (competitionId) => {
        const { data: result, error } = await requireClient().rpc(
          "reset_competition_test_data",
          { target_competition_id: competitionId },
        );
        if (error) throw error;
        return parseCompetitionResetSummary(result);
      },
      updateSchool: async (schoolId, changes) => {
        if (supabase) {
          const { error } = await supabase
            .from("schools")
            .update({
              ...(changes.headmasterName === undefined
                ? {}
                : { headmaster_name: changes.headmasterName }),
              ...(changes.headmasterTitle === undefined
                ? {}
                : { headmaster_title: changes.headmasterTitle }),
              ...(changes.pembinaName === undefined
                ? {}
                : { pembina_name: changes.pembinaName }),
              ...(changes.pembinaTitle === undefined
                ? {}
                : { pembina_title: changes.pembinaTitle }),
            })
            .eq("id", schoolId);
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          schools: current.schools.map((school) =>
            school.id === schoolId ? { ...school, ...changes } : school,
          ),
        }));
      },
      assignParticipants: async (participantIds, teamId) => {
        if (supabase) {
          const memberships = participantIds.map((userId) => ({
            user_id: userId,
            team_id: teamId,
            is_pinru: data.participants.some(
              (person) =>
                person.id === userId &&
                person.teamId === teamId &&
                person.isPinru,
            ),
          }));
          const { error } = await supabase
            .from("team_members")
            .upsert(memberships, { onConflict: "user_id" });
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          participants: current.participants.map((participant) =>
            participantIds.includes(participant.id)
              ? {
                  ...participant,
                  teamId,
                  isPinru:
                    participant.teamId === teamId && participant.isPinru,
                }
              : participant,
          ),
        }));
      },
      setCompetitionRoster: async (competitionId, teamId, participantIds) => {
        if (supabase) {
          const { error } = await supabase.rpc("set_competition_roster", {
            target_competition_id: competitionId,
            target_team_id: teamId,
            target_participant_ids: participantIds,
          });
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          competitionParticipants: [
            ...current.competitionParticipants.filter(
              (participant) =>
                participant.competitionId !== competitionId ||
                participant.teamId !== teamId,
            ),
            ...participantIds.map((userId) => ({
              competitionId,
              teamId,
              userId,
            })),
          ],
        }));
      },
      setTeamPinru: async (userId, teamId) => {
        if (supabase) {
          const { error } = await supabase.rpc("set_team_pinru", {
            target_user_id: userId,
            target_team_id: teamId,
          });
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          participants: current.participants.map((participant) =>
            participant.teamId === teamId
              ? { ...participant, isPinru: participant.id === userId }
              : participant,
          ),
        }));
      },
      setCompetitionActive: async (competitionId, active) => {
        if (supabase) {
          const { error } = await supabase.rpc("set_competition_active", {
            target_competition_id: competitionId,
            should_be_active: active,
          });
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          competitions: current.competitions.map((competition) =>
            competition.id === competitionId
              ? { ...competition, isActive: active }
              : competition,
          ),
        }));
      },
      startCompetitionSession: async (competitionId) => {
        const client = requireClient();
        const { data: result, error } = await client.rpc(
          "start_competition_session",
          { target_competition_id: competitionId },
        );
        if (error) throw error;
        const sessionId =
          typeof result === "object" && result !== null && !Array.isArray(result)
            ? result.id
            : undefined;
        const sessionCode =
          typeof result === "object" && result !== null && !Array.isArray(result)
            ? result.session_code
            : undefined;
        const startedAt =
          typeof result === "object" && result !== null && !Array.isArray(result)
            ? result.started_at
            : undefined;
        if (
          typeof sessionId !== "string" ||
          typeof sessionCode !== "string" ||
          typeof startedAt !== "string"
        ) {
          throw new Error("Respons mulai sesi lomba tidak valid.");
        }
        setData((current) => ({
          ...current,
          competitionSessions: [
            ...current.competitionSessions.filter(
              (competitionSession) =>
                competitionSession.competitionId !== competitionId ||
                competitionSession.endedAt !== null,
            ),
            {
              id: sessionId,
              competitionId,
              sessionCode,
              startedAt,
              endedAt: null,
            },
          ],
        }));
        return sessionCode;
      },
      endCompetitionSession: async (competitionId) => {
        const client = requireClient();
        const { error } = await client.rpc("end_competition_session", {
          target_competition_id: competitionId,
        });
        if (error) throw error;
        const endedAt = new Date().toISOString();
        setData((current) => ({
          ...current,
          competitionSessions: current.competitionSessions.map(
            (competitionSession) =>
              competitionSession.competitionId === competitionId &&
              competitionSession.endedAt === null
                ? { ...competitionSession, endedAt }
                : competitionSession,
          ),
        }));
      },
      setCompetitionTeamCheckin: async (
        competitionId,
        teamId,
        shouldBePresent,
      ) => {
        const client = requireClient();
        const { data: sessionId, error } = await client.rpc(
          "set_competition_team_checkin",
          {
            target_competition_id: competitionId,
            target_team_id: teamId,
            should_be_present: shouldBePresent,
          },
        );
        if (error) throw error;
        const checkedSessionId =
          typeof sessionId === "string" ? sessionId : null;
        if (shouldBePresent && checkedSessionId === null) {
          throw new Error("Respons kehadiran regu dari Supabase tidak valid.");
        }

        const checkedAt = new Date().toISOString();
        const checkedBy = session?.user.id ?? CURRENT_USER_ID;
        setData((current) => ({
          ...current,
          competitionCheckins: [
            ...current.competitionCheckins.filter(
              (checkin) =>
                checkin.competitionId !== competitionId ||
                checkin.teamId !== teamId,
            ),
            ...(shouldBePresent && checkedSessionId !== null
              ? [
                  {
                    competitionId,
                    teamId,
                    sessionId: checkedSessionId,
                    scannedBy: checkedBy,
                    scannedAt: checkedAt,
                  },
                ]
              : []),
          ],
          attendance: {
            ...current.attendance,
            [`${teamId}:${competitionId}`]: shouldBePresent,
          },
        }));
      },
      checkInCompetitionByCode: async (sessionCode) => {
        const client = requireClient();
        const { data: result, error } = await client.rpc(
          "check_in_competition_code",
          { target_session_code: sessionCode },
        );
        if (error) throw error;
        const checkedInCompetitionId =
          typeof result === "object" && result !== null && !Array.isArray(result)
            ? result.competition_id
            : undefined;
        const checkedInTeamId =
          typeof result === "object" && result !== null && !Array.isArray(result)
            ? result.team_id
            : undefined;
        const checkedInSessionId =
          typeof result === "object" && result !== null && !Array.isArray(result)
            ? result.session_id
            : undefined;
        if (
          typeof checkedInCompetitionId !== "string" ||
          typeof checkedInTeamId !== "string" ||
          typeof checkedInSessionId !== "string"
        ) {
          throw new Error("Respons pemindaian mata lomba tidak valid.");
        }
        const scannedAt = new Date().toISOString();
        const scannedBy = session?.user.id ?? CURRENT_USER_ID;
        setData((current) => ({
          ...current,
          competitionCheckins: [
            ...current.competitionCheckins.filter(
              (checkin) =>
                checkin.competitionId !== checkedInCompetitionId ||
                checkin.teamId !== checkedInTeamId,
            ),
            {
              competitionId: checkedInCompetitionId,
              teamId: checkedInTeamId,
              sessionId: checkedInSessionId,
              scannedBy,
              scannedAt,
            },
          ],
          attendance: {
            ...current.attendance,
            [`${checkedInTeamId}:${checkedInCompetitionId}`]: true,
          },
        }));
        return {
          competitionId: checkedInCompetitionId,
          teamId: checkedInTeamId,
          sessionId: checkedInSessionId,
        };
      },
      saveCompetitionQuestions: async (competitionId, questions) => {
        const { data: questionSetId, error } = await requireClient().rpc(
          "save_competition_questions",
          {
            target_competition_id: competitionId,
            question_set: questions.map((question) => ({
              prompt: question.prompt.trim(),
              options: question.options.map((option) => option.trim()),
              correct_option: question.correctOption + 1,
            })),
          },
        );
        if (error) throw error;
        if (!questionSetId) {
          throw new Error("Versi soal CBT tidak berhasil disimpan.");
        }
        await refreshRemoteData(session?.user.id ?? null);
      },
      getCbtAttemptQuestions: async (competitionId) => {
        const { data: attemptQuestions, error } = await requireClient().rpc(
          "get_cbt_attempt_questions",
          { target_competition_id: competitionId },
        );
        if (error) throw error;
        if (!attemptQuestions?.length) return [];
        const attemptId = attemptQuestions[0].attempt_id;
        return attemptQuestions.map((question) => {
          if (
            question.attempt_id !== attemptId ||
            question.options.length !== 4 ||
            question.options.some((option) => typeof option !== "string")
          ) {
            throw new Error("Data soal CBT dari Supabase tidak valid.");
          }
          return {
            attemptId,
            questionId: question.question_id,
            position: question.position,
            prompt: question.prompt,
            options: [
              question.options[0],
              question.options[1],
              question.options[2],
              question.options[3],
            ],
          };
        });
      },
      getCbtAttemptState: async (competitionId) => {
        const { data: attemptState, error } = await requireClient().rpc(
          "get_cbt_attempt_state",
          { target_competition_id: competitionId },
        );
        if (error) throw error;
        const state = attemptState?.[0];
        if (!state) return null;
        if (!state.attempt_id || !state.deadline_at) {
          throw new Error("Status percobaan CBT dari Supabase tidak valid.");
        }
        const answers: Record<string, number> = {};
        if (
          typeof state.answers !== "object" ||
          state.answers === null ||
          Array.isArray(state.answers)
        ) {
          throw new Error("Jawaban tersimpan CBT dari Supabase tidak valid.");
        }
        for (const [questionId, answer] of Object.entries(state.answers)) {
          if (
            typeof answer !== "number" ||
            !Number.isInteger(answer) ||
            answer < 1 ||
            answer > 4
          ) {
            throw new Error("Pilihan jawaban CBT tersimpan tidak valid.");
          }
          answers[questionId] = answer - 1;
        }
        return {
          attemptId: state.attempt_id,
          answers,
          answerRevision: state.answer_revision,
          deadlineAt: state.deadline_at,
          violationCount: state.violation_count,
          lockedAt: state.locked_at,
        };
      },
      saveCbtAnswers: async (attemptId, answers, revision) => {
        const selectedAnswers: Record<string, number> = {};
        for (const [questionId, answer] of Object.entries(answers)) {
          if (!Number.isInteger(answer) || answer < 0 || answer > 3) {
            throw new Error("Pilihan jawaban CBT tidak valid.");
          }
          selectedAnswers[questionId] = answer + 1;
        }
        const { data: savedRevision, error } = await requireClient().rpc(
          "save_cbt_answers",
          {
            target_attempt_id: attemptId,
            selected_answers: selectedAnswers,
            client_revision: revision,
          },
        );
        if (error) throw error;
        if (!Number.isInteger(savedRevision) || savedRevision < revision) {
          throw new Error("Revisi autosimpan CBT dari Supabase tidak valid.");
        }
        return savedRevision;
      },
      recordCbtTabViolation: async (attemptId) => {
        const { data: result, error } = await requireClient().rpc(
          "record_cbt_tab_violation",
          { target_attempt_id: attemptId },
        );
        if (error) throw error;
        const violation = result?.[0];
        if (!violation || !Number.isInteger(violation.violation_count)) {
          throw new Error("Status pelanggaran CBT dari Supabase tidak valid.");
        }
        return {
          violationCount: violation.violation_count,
          lockedAt: violation.locked_at,
        };
      },
      getCbtProctorAttempts: async (competitionId) => {
        const { data: attempts, error } = await requireClient().rpc(
          "get_cbt_proctor_attempts",
          { target_competition_id: competitionId },
        );
        if (error) throw error;
        return (attempts ?? []).map((attempt) => ({
          attemptId: attempt.attempt_id,
          teamId: attempt.team_id,
          teamName: attempt.team_name,
          startedAt: attempt.started_at,
          deadlineAt: attempt.deadline_at,
          violationCount: attempt.violation_count,
          lockedAt: attempt.locked_at,
          questionCount: attempt.question_count,
          answeredCount: attempt.answered_count,
        }));
      },
      releaseCbtAttemptLock: async (attemptId) => {
        const { data: released, error } = await requireClient().rpc(
          "release_cbt_attempt_lock",
          { target_attempt_id: attemptId },
        );
        if (error) throw error;
        if (released !== true) {
          throw new Error("Percobaan CBT tidak sedang terkunci.");
        }
      },
      finalizeCbtAttemptAtDeadline: async (attemptId) => {
        const { data: score, error } = await requireClient().rpc(
          "finalize_cbt_attempt_at_deadline",
          { target_attempt_id: attemptId },
        );
        if (error) throw error;
        if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 100) {
          throw new Error("Nilai finalisasi CBT dari Supabase tidak valid.");
        }
        await refreshRemoteData(session?.user.id ?? null);
        return score;
      },
      submitCbtAnswers: async (attemptId, answers) => {
        const selectedAnswers = Object.fromEntries(
          Object.entries(answers).map(([questionId, answer]) => [
            questionId,
            answer + 1,
          ]),
        );
        const { data: score, error } = await requireClient().rpc(
          "submit_cbt_answers",
          {
            target_attempt_id: attemptId,
            selected_answers: selectedAnswers,
          },
        );
        if (error) throw error;
        if (typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 100) {
          throw new Error("Nilai CBT dari Supabase tidak valid.");
        }
        await refreshRemoteData(session?.user.id ?? null);
        return score;
      },
      submitWork: async (competitionId, url) => {
        let submissionKey = competitionId;
        if (supabase) {
          const participant = data.participants.find(
            (person) => person.id === session?.user.id,
          );
          if (!participant) {
            throw new Error("Akun ini belum dipetakan ke regu oleh operator.");
          }
          if (!participant.isPinru) {
            throw new Error("Hanya Pinru yang dapat mengirim tugas atas nama regu.");
          }
          submissionKey = `${participant.teamId}:${competitionId}`;
          const { error } = await supabase.from("submissions").upsert(
            {
              competition_id: competitionId,
              team_id: participant.teamId,
              submission_url: url,
              answers: { submission: url },
            },
            { onConflict: "competition_id,team_id" },
          );
          if (error) throw error;
        }
        setData((current) => ({
          ...current,
          submissions: {
            ...current.submissions,
              [submissionKey]: { submitted: true, url },
          },
        }));
      },
      setLeaderboardPublished: async (published) => {
        if (supabase) {
          const { data: savedAt, error } = await supabase.rpc(
            "set_leaderboard_published",
            { should_publish: published },
          );
          if (error) throw error;
          if (!savedAt) {
            throw new Error("Pengaturan papan skor tidak berhasil dikonfirmasi.");
          }
        }
        setData((current) => ({ ...current, leaderboardPublished: published }));
      },
      setCompetitionLeaderboardPublished: async (competitionId, published) => {
        if (supabase) {
          const { data: saved, error } = await supabase.rpc(
            "publish_competition_leaderboard",
            {
              target_competition_id: competitionId,
              should_publish: published,
            },
          );
          if (error) throw error;
          if (saved !== true) {
            throw new Error("Status publikasi hasil mata lomba tidak terkonfirmasi.");
          }
        }
        setData((current) => ({
          ...current,
          competitions: current.competitions.map((competition) =>
            competition.id === competitionId
              ? { ...competition, leaderboardPublished: published }
              : competition,
          ),
          leaderboardCompetitions: current.leaderboardCompetitions.map(
            (competition) =>
              competition.id === competitionId
                ? { ...competition, leaderboardPublished: published }
                : competition,
          ),
        }));
      },
      saveCompetitionScoreTieBreak: async (
        competitionId,
        category,
        score,
        orderedTeamIds,
      ) => {
        if (
          !Number.isFinite(score) ||
          orderedTeamIds.length < 2 ||
          new Set(orderedTeamIds).size !== orderedTeamIds.length
        ) {
          throw new Error("Urutan regu seri tidak valid.");
        }
        if (supabase) {
          const { data: saved, error } = await supabase.rpc(
            "set_competition_score_tie_break",
            {
              target_competition_id: competitionId,
              target_category: category === "Putra" ? "putra" : "putri",
              target_score: score,
              ordered_team_ids: orderedTeamIds,
            },
          );
          if (error) throw error;
          if (saved !== true) {
            throw new Error("Urutan regu seri tidak berhasil disimpan.");
          }
        }
        setData((current) => ({
          ...current,
          competitions: current.competitions.map((competition) =>
            competition.id === competitionId
              ? { ...competition, leaderboardPublished: false }
              : competition,
          ),
          leaderboardCompetitions: current.leaderboardCompetitions.map(
            (competition) =>
              competition.id === competitionId
                ? { ...competition, leaderboardPublished: false }
                : competition,
          ),
          competitionScoreTieBreaks: [
            ...current.competitionScoreTieBreaks.filter(
              (tieBreak) =>
                tieBreak.competitionId !== competitionId ||
                tieBreak.category !== category ||
                tieBreak.score !== score,
            ),
            ...orderedTeamIds.map((teamId, index) => ({
              competitionId,
              category,
              score,
              teamId,
              orderPosition: index + 1,
            })),
          ],
        }));
      },
      setCertificatesPublished: async (published) => {
        let publishedAt = published ? new Date().toISOString() : null;
        if (supabase) {
          const { data: savedAt, error } = await supabase.rpc(
            "set_certificates_published",
            { should_publish: published },
          );
          if (error) throw error;
          publishedAt = savedAt;
        }
        setData((current) => ({
          ...current,
          certificatesPublished: published,
          certificatesPublishedAt: publishedAt,
        }));
      },
    }),
    [
      authReady,
      data,
      dataError,
      dataLoading,
      deleteTrainingLogEvidence,
      isConnected,
      profile,
      refreshRemoteData,
      session,
      supabase,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace harus digunakan di dalam WorkspaceProvider.");
  }
  return context;
}
