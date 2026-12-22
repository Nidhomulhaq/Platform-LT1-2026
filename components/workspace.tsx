"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Activity,
  Award,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Compass,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Flag,
  Home,
  ImagePlus,
  Landmark,
  LockKeyhole,
  LogIn,
  LogOut,
  Menu,
  Medal,
  MessageSquareText,
  Pencil,
  Plus,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Signpost,
  Star,
  Trash2,
  Trophy,
  Users,
  UserRound,
  X,
} from "lucide-react";
import { SupportChat } from "@/components/support-chat";
import {
  CampAttendanceDashboardSummary,
  PanitiaAttendanceWorkspace,
  ParticipantAttendanceScanner,
} from "@/components/attendance-workspaces";
import {
  CertificateArchive,
  CertificateRoom,
} from "@/components/certificate-workspaces";
import {
  CURRENT_PARTICIPANT_ID,
  CURRENT_TEAM_ID,
  CURRENT_USER_ID,
  type Competition,
  type CbtAttemptState,
  type CbtAttemptQuestion,
  type CbtProctorAttempt,
  type CbtQuestionDraft,
  type Participant,
  type Role,
  type ScoreRecord,
  type ScoreStatus,
  type School,
  type Team,
  type EventScheduleItem,
  type TrainingLog,
  TRAINING_EVIDENCE_MAX_BYTES,
  TRAINING_EVIDENCE_MIME_TYPES,
  useWorkspace,
} from "@/components/workspace-state";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";

type View =
  | "participant"
  | "leaderboard"
  | "scan"
  | "teamScores"
  | "profile"
  | "submit"
  | "operator"
  | "accounts"
  | "scores"
  | "schools"
  | "teams"
  | "competitions"
  | "cbtQuestions"
  | "judgeAssignments"
  | "panitiaAssignments"
  | "publication"
  | "certificateArchive"
  | "certificates"
  | "schedule"
  | "operatorSchedule"
  | "panitiaSchedule"
  | "panitiaAttendance"
  | "attendanceScan"
  | "juriDashboard"
  | "panitiaDashboard"
  | "pendampingDashboard"
  | "pendampingPlotting"
  | "training"
  | "trainingReports"
  | "juri"
  | "panitia"
  | "pendamping"
  | "verify"
  | "login";

type Notify = (message: string, isError?: boolean) => void;

const PROFILE_AVATARS_BUCKET = "profile-avatars";
const PROFILE_AVATAR_MAX_BYTES = 200 * 1024;

function getProfileAvatarExtension(contentType: string) {
  switch (contentType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return null;
  }
}

function ProfileAvatar({
  avatarUrl,
  initials,
  className,
}: {
  avatarUrl: string | null;
  initials: string;
  className: string;
}) {
  const [failedAvatarUrl, setFailedAvatarUrl] = React.useState<string | null>(
    null,
  );
  const canShowPhoto = avatarUrl && failedAvatarUrl !== avatarUrl;

  return (
    <span className={className} aria-hidden="true">
      {canShowPhoto ? (
        <Image
          className="avatar-photo"
          src={avatarUrl}
          alt=""
          width={64}
          height={64}
          unoptimized
          onError={() => setFailedAvatarUrl(avatarUrl)}
        />
      ) : (
        initials || <UserRound aria-hidden="true" />
      )}
    </span>
  );
}

const viewTitles: Record<View, string> = {
  participant: "Dashboard peserta",
  leaderboard: "Leaderboard",
  scan: "Scan tugas",
  teamScores: "Rekap nilai regu",
  profile: "Profil akun",
  submit: "Pengumpulan tugas",
  operator: "Ringkasan operator",
  accounts: "Manajemen akun",
  scores: "Peninjauan nilai",
  schools: "Data pangkalan",
  teams: "Manajemen regu",
  competitions: "Mata lomba",
  cbtQuestions: "Bank soal CBT",
  judgeAssignments: "Penugasan juri",
  panitiaAssignments: "Penugasan panitia",
  publication: "Papan skor & sertifikat",
  certificateArchive: "Arsip Sertifikat",
  certificates: "Ruang Kerja Sertifikat",
  schedule: "Jadwal kegiatan",
  operatorSchedule: "Jadwal kegiatan",
  panitiaSchedule: "Jadwal kegiatan",
  panitiaAttendance: "Kehadiran",
  attendanceScan: "Scan kehadiran",
  juriDashboard: "Dasbor juri",
  panitiaDashboard: "Dasbor panitia",
  pendampingDashboard: "Dasbor pendamping",
  pendampingPlotting: "Plotting lomba",
  training: "Latihan regu",
  trainingReports: "Pengawasan latihan",
  juri: "Input nilai juri",
  panitia: "Kegiatan & kehadiran",
  pendamping: "Pendaftaran peserta",
  verify: "Verifikasi sertifikat",
  login: "Masuk",
};

function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className={`brand${light ? " brand-light" : ""}`}>
      <Image
        className="brand-logo"
        src="/logo-lt1.png"
        alt="Logo Lomba Tingkat 1 Pramuka Islamiyah 2026"
        width={2000}
        height={569}
        priority
      />
    </div>
  );
}

function IconForView({ view }: { view: View }) {
  const props = { "aria-hidden": true as const };
  switch (view) {
    case "participant":
    case "juriDashboard":
    case "panitiaDashboard":
    case "pendampingDashboard":
      return <Home {...props} />;
    case "leaderboard":
      return <Trophy {...props} />;
    case "scan":
    case "attendanceScan":
      return <QrCode {...props} />;
    case "teamScores":
      return <ClipboardCheck {...props} />;
    case "profile":
      return <UserRound {...props} />;
    case "submit":
    case "cbtQuestions":
      return <BookOpen {...props} />;
    case "operator":
      return <ClipboardList {...props} />;
    case "accounts":
      return <Users {...props} />;
    case "scores":
    case "pendampingPlotting":
      return <ClipboardCheck {...props} />;
    case "schools":
      return <Landmark {...props} />;
    case "teams":
      return <Users {...props} />;
    case "competitions":
      return <Flag {...props} />;
    case "judgeAssignments":
      return <ClipboardCheck {...props} />;
    case "panitiaAssignments":
      return <CalendarCheck {...props} />;
    case "panitiaAttendance":
      return <CalendarCheck {...props} />;
    case "schedule":
    case "operatorSchedule":
    case "panitiaSchedule":
      return <CalendarDays {...props} />;
    case "publication":
      return <Flag {...props} />;
    case "certificateArchive":
    case "certificates":
      return <Award {...props} />;
    case "juri":
      return <FileCheck2 {...props} />;
    case "panitia":
      return <CalendarCheck {...props} />;
    case "pendamping":
      return <UserRound {...props} />;
    case "training":
    case "trainingReports":
      return <Activity {...props} />;
    case "verify":
      return <ShieldCheck {...props} />;
    case "login":
      return <LogIn {...props} />;
  }
}

function StatusPill({ status }: { status: ScoreStatus | "not_started" }) {
  const statusLabels: Record<ScoreStatus | "not_started", string> = {
    draft: "Draf juri",
    pending_review: "Menunggu penilaian",
    approved: "Selesai",
    revision_needed: "Perlu revisi",
    not_started: "Belum dikerjakan",
  };
  const statusClass =
    status === "approved"
      ? "is-approved"
      : status === "pending_review"
        ? "is-pending"
        : status === "revision_needed"
          ? "is-revision"
          : "";
  const Icon =
    status === "approved"
      ? CheckCircle2
      : status === "pending_review"
        ? Clock3
        : status === "revision_needed"
          ? MessageSquareText
          : status === "draft"
            ? FileText
            : null;
  return (
    <span className={`status-pill ${statusClass}`}>
      {Icon ? <Icon aria-hidden="true" /> : null}
      {statusLabels[status]}
    </span>
  );
}

function greetingForHour(hour: number): string {
  if (hour >= 5 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function DashboardGreeting({
  description,
  fallbackName = "Pengguna",
  actions,
}: {
  description: string;
  fallbackName?: string;
  actions?: React.ReactNode;
}) {
  const { profile } = useWorkspace();
  const [greeting, setGreeting] = React.useState("");
  const accountName = profile?.full_name?.trim() || fallbackName;
  const firstName = accountName.split(/\s+/)[0] || fallbackName;

  React.useEffect(() => {
    setGreeting(greetingForHour(new Date().getHours()));
  }, []);

  return (
    <PageHeading
      title={`${greeting ? `${greeting}, ` : ""}${firstName}`}
      description={description}
      actions={actions}
    />
  );
}

function StateToast({
  message,
  isError,
}: {
  message: string;
  isError: boolean;
}) {
  return (
    <div className={`toast${isError ? " is-error" : ""}`} role="status">
      {isError ? <CircleHelp aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
      <span>{message}</span>
    </div>
  );
}

function PageHeading({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  const { profile } = useWorkspace();
  const profileName = profile?.full_name?.trim() ?? "";
  const profileInitials = profileName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions ? <div className="heading-actions">{actions}</div> : null}
      <ProfileAvatar
        className="page-heading-avatar"
        avatarUrl={profile?.avatar_url ?? null}
        initials={profileInitials}
      />
    </header>
  );
}

function SectionHeading({
  title,
  detail,
  action,
}: {
  title: string;
  detail?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {detail ? <p>{detail}</p> : null}
      </div>
      {action}
    </div>
  );
}

const participantNavigation: {
  view: View;
  label: string;
  href: string;
}[] = [
  { view: "participant", label: "Beranda", href: "/dashboard" },
  { view: "leaderboard", label: "Leaderboard", href: "/leaderboard" },
  { view: "scan", label: "Scan tugas", href: "/scan-task" },
  {
    view: "attendanceScan",
    label: "Scan kehadiran",
    href: "/attendance/scan",
  },
  { view: "teamScores", label: "Rekap nilai", href: "/score-recap" },
  { view: "certificates", label: "Sertifikat", href: "/certificates" },
  { view: "schedule", label: "Jadwal kegiatan", href: "/schedule" },
  { view: "training", label: "Latihan regu", href: "/training" },
  { view: "profile", label: "Profil", href: "/profile" },
];

type WorkspaceNavigationItem = {
  view: View;
  label: string;
  href: string;
  count?: number;
};

function dashboardViewForRole(role: Role): View {
  switch (role) {
    case "operator":
      return "operator";
    case "juri":
      return "juriDashboard";
    case "panitia":
      return "panitiaDashboard";
    case "pendamping_regu":
      return "pendampingDashboard";
    case "peserta":
      return "participant";
  }
}

function dashboardPathForRole(role: Role): string {
  switch (role) {
    case "operator":
      return "/operator";
    case "juri":
      return "/juri/dashboard";
    case "panitia":
      return "/panitia/dashboard";
    case "pendamping_regu":
      return "/pendamping/dashboard";
    case "peserta":
      return "/dashboard";
  }
}

function bottomNavigation(role: Role) {
  const dashboardItem = {
    view: "participant" as const,
    label: "Dasbor",
    href: dashboardPathForRole(role),
  };
  const publicItems = participantNavigation.filter(
    (item) =>
      item.view === "leaderboard" ||
      item.view === "teamScores" ||
      item.view === "profile",
  );
  const scanItem = participantNavigation.find((item) => item.view === "scan");
  return [
    dashboardItem,
    ...publicItems.slice(0, 1),
    ...(role === "peserta" || role === "pendamping_regu"
      ? scanItem
        ? [scanItem]
        : []
      : []),
    ...publicItems.slice(1),
  ];
}

function workspaceNavigation(
  role: Role,
  data: ReturnType<typeof useWorkspace>["data"],
): WorkspaceNavigationItem[] {
  if (role === "peserta") {
    return participantNavigation.map((item) => ({
      ...item,
      label: item.view === "participant" ? "Dasbor" : item.label,
    }));
  }

  if (role === "operator") {
    return [
      { view: "operator", label: "Dasbor", href: "/operator" },
      {
        view: "operatorSchedule",
        label: "Jadwal kegiatan",
        href: "/operator/schedule",
      },
      { view: "accounts", label: "Manajemen akun", href: "/operator/accounts" },
      {
        view: "scores",
        label: "Peninjauan nilai",
        href: "/operator/scores",
        count: data.scores.filter((score) => score.status === "pending_review")
          .length,
      },
      { view: "teams", label: "Regu & peserta", href: "/operator/teams" },
      { view: "schools", label: "Pangkalan", href: "/operator/schools" },
      { view: "competitions", label: "Mata lomba", href: "/operator/competitions" },
      {
        view: "cbtQuestions",
        label: "Soal CBT",
        href: "/operator/cbt-questions",
      },
      {
        view: "judgeAssignments",
        label: "Penugasan juri",
        href: "/operator/judge-assignments",
      },
      {
        view: "panitiaAssignments",
        label: "Penugasan panitia",
        href: "/operator/panitia-assignments",
      },
      { view: "publication", label: "Publikasi", href: "/operator/publication" },
      {
        view: "certificateArchive",
        label: "Arsip sertifikat",
        href: "/operator/certificates",
      },
      {
        view: "trainingReports",
        label: "Pengawasan latihan",
        href: "/operator/training",
      },
    ];
  }

  const dashboardItem: WorkspaceNavigationItem = {
    view: dashboardViewForRole(role),
    label: "Dasbor",
    href: dashboardPathForRole(role),
  };

  if (role === "juri") {
    return [
      dashboardItem,
      { view: "juri", label: "Input nilai", href: "/juri" },
    ];
  }
  if (role === "panitia") {
    return [
      dashboardItem,
      {
        view: "panitiaAttendance",
        label: "Kehadiran",
        href: "/panitia/attendance",
      },
      {
        view: "panitiaSchedule",
        label: "Jadwal kegiatan",
        href: "/panitia/schedule",
      },
      { view: "panitia", label: "Pos kegiatan", href: "/panitia" },
    ];
  }
  return [
    dashboardItem,
    { view: "schedule", label: "Jadwal kegiatan", href: "/schedule" },
    { view: "scan", label: "Scan tugas", href: "/scan-task" },
    {
      view: "pendamping",
      label: "Pendaftaran peserta",
      href: "/pendamping",
    },
    {
      view: "pendampingPlotting",
      label: "Plotting lomba",
      href: "/pendamping/plotting",
    },
    {
      view: "certificates",
      label: "Ruang kerja sertifikat",
      href: "/pendamping/certificates",
    },
    { view: "training", label: "Latihan regu", href: "/pendamping/training" },
  ];
}

function WorkspaceFrame({
  view,
  children,
  notify,
}: {
  view: View;
  children: React.ReactNode;
  notify: Notify;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data, isConnected, profile, session, signOut } = useWorkspace();
  const supportAvailable = isConnected && Boolean(session);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = React.useState(false);
  const [supportChatOpen, setSupportChatOpen] = React.useState(false);
  const [bottomNavigationFromDashboard, setBottomNavigationFromDashboard] =
    React.useState(false);
  React.useEffect(() => {
    if (!menuOpen && !accountMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [accountMenuOpen, menuOpen]);
  const routeRole: Role =
    view === "operator" ||
    view === "accounts" ||
    view === "scores" ||
    view === "schools" ||
    view === "teams" ||
    view === "competitions" ||
    view === "cbtQuestions" ||
    view === "judgeAssignments" ||
    view === "panitiaAssignments" ||
    view === "publication" ||
    view === "certificateArchive" ||
    view === "operatorSchedule" ||
    view === "trainingReports"
      ? "operator"
      : view === "juri" || view === "juriDashboard"
        ? "juri"
        : view === "panitia" ||
            view === "panitiaDashboard" ||
            view === "panitiaSchedule" ||
            view === "panitiaAttendance"
          ? "panitia"
          : view === "pendamping" ||
              view === "pendampingDashboard" ||
              view === "pendampingPlotting"
            ? "pendamping_regu"
            : view === "certificates" && pathname.startsWith("/pendamping/")
              ? "pendamping_regu"
              : "peserta";
  const role: Role = isConnected ? profile?.role ?? "peserta" : routeRole;
  const isDashboardPage = pathname === dashboardPathForRole(role);
  const isBottomNavigationDestination = bottomNavigation(role).some(
    (item) => item.href === pathname && item.href !== dashboardPathForRole(role),
  );
  const showBottomNavigation =
    isDashboardPage ||
    (isBottomNavigationDestination && bottomNavigationFromDashboard);

  React.useEffect(() => {
    if (isDashboardPage) {
      window.sessionStorage.removeItem("workspace-bottom-navigation");
      setBottomNavigationFromDashboard(false);
      return;
    }

    const enteredFromDashboard =
      isBottomNavigationDestination &&
      window.sessionStorage.getItem("workspace-bottom-navigation") === "visible";
    setBottomNavigationFromDashboard(enteredFromDashboard);
    if (!enteredFromDashboard) {
      window.sessionStorage.removeItem("workspace-bottom-navigation");
    }
  }, [isBottomNavigationDestination, isDashboardPage]);

  const roleOptions: { value: Role; label: string; path: string }[] = [
    { value: "peserta", label: "Peserta", path: "/dashboard" },
    { value: "juri", label: "Juri", path: "/juri/dashboard" },
    { value: "panitia", label: "Panitia", path: "/panitia/dashboard" },
    {
      value: "pendamping_regu",
      label: "Pendamping regu",
      path: "/pendamping/dashboard",
    },
    { value: "operator", label: "Operator pusat", path: "/operator" },
  ];

  const nav = workspaceNavigation(role, data);
  const isParticipant = role === "peserta";
  const accountName =
    profile?.full_name ||
    session?.user.email?.split("@")[0] ||
    "Akun pratinjau";
  const accountInitials = accountName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
  const roleLabel = roleOptions.find((option) => option.value === role)?.label;
  const handleSignOut = async () => {
    if (!isConnected) {
      router.replace("/login");
      return;
    }
    try {
      await signOut();
      router.replace("/login");
    } catch (error) {
      console.error("Gagal keluar dari sesi Supabase.", error);
      notify("Tidak dapat mengakhiri sesi. Coba lagi.", true);
    }
  };

  return (
    <div
      className={`workspace${isParticipant ? " participant-workspace" : ""}${showBottomNavigation ? " has-bottom-navigation" : ""}${menuOpen ? " has-open-sidebar" : ""}`}
    >
      {menuOpen ? (
        <button
          className="mobile-overlay"
          aria-label="Tutup menu"
          onClick={() => {
            setMenuOpen(false);
            setAccountMenuOpen(false);
          }}
        />
      ) : null}
      <aside
        className={`sidebar${menuOpen ? " is-open" : ""}`}
        id="workspace-sidebar"
        aria-label="Ruang kerja"
      >
          <div className="mobile-sidebar-head">
            <Logo />
            <button
              className="icon-button mobile-close"
              aria-label="Tutup menu"
              onClick={() => setMenuOpen(false)}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <div className="desktop-sidebar-logo">
            <Logo />
          </div>
          <p className="sidebar-label">Ruang kerja</p>
          <nav className="sidebar-nav" aria-label="Navigasi utama">
            {nav.map((item) => {
              const active =
                item.view === "verify"
                  ? pathname.startsWith("/verify/")
                  : pathname === item.href;
              return (
                <Link
                  key={item.href}
                  className="nav-link"
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <IconForView view={item.view} />
                  <span>{item.label}</span>
                  {item.count ? (
                    <span className="nav-count">{item.count}</span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <div className="sidebar-bottom">
            {supportAvailable ? (
              <button
                aria-controls="support-chat-dialog"
                aria-expanded={supportChatOpen}
                aria-haspopup="dialog"
                className="sidebar-help"
                onClick={() => {
                  setSupportChatOpen(true);
                  setMenuOpen(false);
                }}
                type="button"
              >
                <CircleHelp aria-hidden="true" />
                <p>
                  <strong>Perlu bantuan?</strong>
                  Tanya elte.ai tentang aplikasi dan mekanisme lomba.
                </p>
              </button>
            ) : (
              <div className="sidebar-help">
                <CircleHelp aria-hidden="true" />
                <p>
                  <strong>Perlu bantuan?</strong>
                  Hubungi operator kegiatan untuk kendala akun atau penugasan.
                </p>
              </div>
            )}
            <div className="account-row">
              <button
                className="account-trigger"
                aria-expanded={accountMenuOpen}
                aria-controls="account-menu"
                onClick={() => setAccountMenuOpen((isOpen) => !isOpen)}
              >
                <ProfileAvatar
                  className="avatar"
                  avatarUrl={profile?.avatar_url ?? null}
                  initials={accountInitials}
                />
                <span className="account-copy">
                  <strong>{accountName}</strong>
                  <span>{roleLabel}</span>
                </span>
                <ChevronDown aria-hidden="true" />
              </button>
              {accountMenuOpen ? (
                <div className="account-menu" id="account-menu">
                  <Link
                    href="/profile"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setMenuOpen(false);
                    }}
                  >
                    <UserRound aria-hidden="true" />
                    Profil akun
                  </Link>
                  <button onClick={() => void handleSignOut()}>
                    <LogOut aria-hidden="true" />
                    Keluar
                  </button>
                </div>
              ) : null}
            </div>
          </div>
      </aside>

      <main className="main-shell workspace-main-shell">
        <div className="topbar">
          <div className="topbar-leading">
            <button
              className="icon-button sidebar-toggle"
              aria-label="Buka menu navigasi"
              aria-expanded={menuOpen}
              aria-controls="workspace-sidebar"
              onClick={() => setMenuOpen(true)}
            >
              <Menu aria-hidden="true" />
            </button>
            <div className="breadcrumbs">
              <Image
                className="topbar-logo"
                src="/logo-lt1.png"
                alt="Logo Lomba Tingkat 1 Pramuka Islamiyah 2026"
                width={2000}
                height={569}
                priority
              />
            </div>
          </div>
          {!isConnected ? (
            <div className="topbar-actions">
              <label className="sr-only" htmlFor="role-switcher">
                Tampilan peran
              </label>
              <select
                id="role-switcher"
                className="filter-select role-select"
                aria-label="Pilih tampilan peran"
                value={role}
                onChange={(event) => {
                  const next = roleOptions.find(
                    (option) => option.value === event.target.value,
                  );
                  if (next) router.push(next.path);
                }}
              >
                {roleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
        <div className="content">{children}</div>
      </main>
      {showBottomNavigation ? (
        <nav className="workspace-tab-bar" aria-label="Navigasi pintasan">
          {bottomNavigation(role).map((item) => {
            const active =
              item.view === "participant"
                ? pathname === item.href
                : item.view === "scan"
                  ? pathname === item.href ||
                    pathname.startsWith("/dashboard/submit/")
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                className="workspace-tab"
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                onClick={() =>
                  window.sessionStorage.setItem(
                    "workspace-bottom-navigation",
                    "visible",
                  )
                }
              >
                <IconForView view={item.view} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}
      {isDashboardPage && supportAvailable ? (
        <button
          aria-controls="support-chat-dialog"
          aria-expanded={supportChatOpen}
          aria-haspopup="dialog"
          className="support-chat-dashboard-trigger"
          onClick={() => setSupportChatOpen(true)}
          type="button"
        >
          <MessageSquareText aria-hidden="true" />
          <span>Butuh bantuan?</span>
        </button>
      ) : null}
      {isConnected && session ? (
        <SupportChat
          isOpen={supportChatOpen}
          onClose={() => setSupportChatOpen(false)}
        />
      ) : null}
    </div>
  );
}

function getTeam(data: ReturnType<typeof useWorkspace>["data"], teamId: string) {
  return data.teams.find((team) => team.id === teamId);
}

interface PublicCertificate {
  userId: string;
  participant: Pick<Participant, "id" | "name">;
  team: Team;
  school: School;
  scores: Array<{
    id: string;
    competitionId: string;
    title: string;
    score: number;
  }>;
  issuedAt: string;
}

function isJsonRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePublicCertificate(value: Json): PublicCertificate | null {
  if (!isJsonRecord(value)) return null;
  const participant = value.participant;
  const team = value.team;
  const school = value.school;
  const scoreValues = value.scores;
  if (
    typeof value.userId !== "string" ||
    !isJsonRecord(participant) ||
    typeof participant.id !== "string" ||
    typeof participant.name !== "string" ||
    !isJsonRecord(team) ||
    typeof team.id !== "string" ||
    typeof team.name !== "string" ||
    (team.category !== "putra" && team.category !== "putri") ||
    !isJsonRecord(school) ||
    typeof school.id !== "string" ||
    typeof school.name !== "string" ||
    (school.schoolType !== "MI" && school.schoolType !== "MTs") ||
    typeof school.headmasterName !== "string" ||
    typeof school.headmasterTitle !== "string" ||
    typeof school.pembinaName !== "string" ||
    typeof school.pembinaTitle !== "string" ||
    typeof value.issuedAt !== "string" ||
    !Array.isArray(scoreValues)
  ) {
    return null;
  }

  const scores: PublicCertificate["scores"] = [];
  for (const score of scoreValues) {
    if (
      !isJsonRecord(score) ||
      typeof score.id !== "string" ||
      typeof score.competitionId !== "string" ||
      typeof score.title !== "string" ||
      typeof score.score !== "number" ||
      score.status !== "approved"
    ) {
      return null;
    }
    scores.push({
      id: score.id,
      competitionId: score.competitionId,
      title: score.title,
      score: score.score,
    });
  }

  return {
    userId: value.userId,
    participant: { id: participant.id, name: participant.name },
    team: {
      id: team.id,
      name: team.name,
      category: team.category === "putra" ? "Putra" : "Putri",
    },
    school: {
      id: school.id,
      name: school.name,
      schoolType: school.schoolType,
      headmasterName: school.headmasterName,
      headmasterTitle: school.headmasterTitle,
      pembinaName: school.pembinaName,
      pembinaTitle: school.pembinaTitle,
    },
    scores,
    issuedAt: value.issuedAt,
  };
}

function getCompetition(data: ReturnType<typeof useWorkspace>["data"], id: string) {
  return data.competitions.find((competition) => competition.id === id);
}

function latestCompetitionSessionId(
  data: ReturnType<typeof useWorkspace>["data"],
  competitionId: string,
) {
  return data.competitionSessions
    .filter((session) => session.competitionId === competitionId)
    .sort(
      (left, right) =>
        right.startedAt.localeCompare(left.startedAt) ||
        right.id.localeCompare(left.id),
    )[0]?.id;
}

function formatCompetitionSessionCode(code: string) {
  return code.match(/.{1,4}/g)?.join("-") ?? code;
}

function formatCbtCompletionTime(submittedAt?: string) {
  if (!submittedAt) return "Waktu selesai belum tercatat";
  const completedAt = new Date(submittedAt);
  if (Number.isNaN(completedAt.getTime())) return "Waktu selesai tidak valid";
  const formatted = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(completedAt);
  return `Selesai ${formatted} WIB`;
}

function getScore(
  records: ScoreRecord[],
  teamId: string,
  competitionId: string,
) {
  const matching = records.filter(
    (record) =>
      record.teamId === teamId && record.competitionId === competitionId,
  );
  if (matching.length < 2) return matching[0];

  const approved = matching.filter((record) => record.status === "approved");
  const status: ScoreStatus = matching.some(
    (record) => record.status === "revision_needed",
  )
    ? "revision_needed"
    : matching.some((record) => record.status === "pending_review")
      ? "pending_review"
      : matching.every((record) => record.status === "approved")
        ? "approved"
        : "draft";
  return {
    ...matching[0],
    score: approved.length
      ? approved.reduce((total, record) => total + (record.score ?? 0), 0)
      : null,
    status,
    feedback: matching
      .map((record) => record.feedback)
      .filter(Boolean)
      .join(" · "),
  };
}

function getJudgeScore(
  records: ScoreRecord[],
  teamId: string,
  competitionId: string,
  judgeId: string,
  isConnected: boolean,
) {
  return records.find(
    (record) =>
      record.teamId === teamId &&
      record.competitionId === competitionId &&
      (record.judgeId === judgeId || (!isConnected && !record.judgeId)),
  );
}

function getSubmission(
  data: ReturnType<typeof useWorkspace>["data"],
  teamId: string,
  competitionId: string,
) {
  return (
    data.submissions[`${teamId}:${competitionId}`] ??
    data.submissions[competitionId]
  );
}

function approvedScoresForTeam(
  records: ScoreRecord[],
  teamId: string,
  competitionIds?: string[],
) {
  const relevantCompetitionIds = [
    ...new Set(
      records
        .filter(
          (record) =>
            record.teamId === teamId &&
            (!competitionIds || competitionIds.includes(record.competitionId)),
        )
        .map((record) => record.competitionId),
    ),
  ];
  return relevantCompetitionIds
    .map((competitionId) => getScore(records, teamId, competitionId))
    .filter(
      (score): score is ScoreRecord =>
        score?.status === "approved" && score.score !== null,
    );
}

type CompetitionTieGroup = {
  category: Team["category"];
  score: number;
  teams: Team[];
  orderedTeamIds: string[];
  resolved: boolean;
};

type RankedCompetitionTeam = Team & {
  score: number;
  rank: number | null;
  tied: boolean;
};

type CompetitionCategoryStandings = {
  category: Team["category"];
  teams: RankedCompetitionTeam[];
  ties: CompetitionTieGroup[];
  unscoredCount: number;
};

function getCompetitionStandings(
  data: ReturnType<typeof useWorkspace>["data"],
  competitionId: string,
  isConnected: boolean,
): CompetitionCategoryStandings[] {
  const rosterTeamIds = new Set(
    data.competitionParticipants
      .filter((participant) => participant.competitionId === competitionId)
      .map((participant) => participant.teamId),
  );
  const competitionTeams = data.teams.filter(
    (team) =>
      rosterTeamIds.has(team.id) ||
      data.scores.some(
        (score) =>
          score.competitionId === competitionId &&
          score.teamId === team.id &&
          score.status === "approved",
      ) ||
      !isConnected,
  );
  const scoredTeams = competitionTeams.flatMap((team) => {
    const score = getScore(data.scores, team.id, competitionId);
    return score?.status === "approved" && score.score !== null
      ? [{ team, score: score.score }]
      : [];
  });

  return (["Putra", "Putri"] as const).map((category) => {
    const categoryTeams = competitionTeams.filter(
      (team) => team.category === category,
    );
    const categoryScores = scoredTeams
      .filter((entry) => entry.team.category === category)
      .sort((a, b) => b.score - a.score || a.team.name.localeCompare(b.team.name));
    const scoreGroups = new Map<number, Team[]>();
    for (const entry of categoryScores) {
      const group = scoreGroups.get(entry.score) ?? [];
      group.push(entry.team);
      scoreGroups.set(entry.score, group);
    }

    let position = 1;
    const teams: RankedCompetitionTeam[] = [];
    const ties: CompetitionTieGroup[] = [];
    for (const [score, tiedTeams] of [...scoreGroups.entries()].sort(
      ([scoreA], [scoreB]) => scoreB - scoreA,
    )) {
      const isTied = tiedTeams.length > 1;
      const savedOrder = data.competitionScoreTieBreaks
        .filter(
          (tieBreak) =>
            tieBreak.competitionId === competitionId &&
            tieBreak.category === category &&
            tieBreak.score === score,
        )
        .sort((a, b) => a.orderPosition - b.orderPosition);
      const savedTeamIds = savedOrder.map((tieBreak) => tieBreak.teamId);
      const resolved =
        isTied &&
        savedTeamIds.length === tiedTeams.length &&
        new Set(savedTeamIds).size === tiedTeams.length &&
        savedOrder.every((tieBreak, index) => tieBreak.orderPosition === index + 1) &&
        tiedTeams.every((team) => savedTeamIds.includes(team.id));
      const currentSavedTeamIds = savedTeamIds.filter((teamId) =>
        tiedTeams.some((team) => team.id === teamId),
      );
      const orderedTeamIds = resolved
        ? savedTeamIds
        : [
            ...currentSavedTeamIds,
            ...tiedTeams
              .filter((team) => !currentSavedTeamIds.includes(team.id))
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((team) => team.id),
          ];
      const orderedTeams = orderedTeamIds
        .map((teamId) => tiedTeams.find((team) => team.id === teamId))
        .filter((team): team is Team => Boolean(team));

      if (isTied) {
        ties.push({
          category,
          score,
          teams: tiedTeams,
          orderedTeamIds,
          resolved,
        });
      }

      for (const [index, team] of orderedTeams.entries()) {
        teams.push({
          ...team,
          score,
          rank: isTied && !resolved ? null : position + index,
          tied: isTied,
        });
      }
      position += tiedTeams.length;
    }

    return {
      category,
      teams,
      ties,
      unscoredCount: categoryTeams.length - categoryScores.length,
    };
  });
}

type MedalStandingsTeam = Team & {
  gold: number;
  silver: number;
  bronze: number;
  points: number;
  totalScore: number;
  rank: number;
};

function getMedalStandings(
  data: ReturnType<typeof useWorkspace>["data"],
  isConnected: boolean,
): MedalStandingsTeam[] {
  const standingsByTeam = new Map<string, MedalStandingsTeam>(
    data.teams.map((team) => [
      team.id,
      {
        ...team,
        gold: 0,
        silver: 0,
        bronze: 0,
        points: 0,
        totalScore: approvedScoresForTeam(data.scores, team.id).reduce(
          (sum, score) => sum + (score.score ?? 0),
          0,
        ),
        rank: 0,
      },
    ]),
  );

  for (const competition of data.leaderboardCompetitions) {
    if (!(competition.leaderboardPublished ?? !isConnected)) continue;
    const categories = getCompetitionStandings(data, competition.id, isConnected);
    for (const category of categories) {
      for (const team of category.teams) {
        const medalStanding = standingsByTeam.get(team.id);
        if (!medalStanding || team.rank === null) continue;
        if (team.rank === 1) medalStanding.gold += 1;
        else if (team.rank === 2) medalStanding.silver += 1;
        else if (team.rank === 3) medalStanding.bronze += 1;
      }
    }
  }

  const rankedTeams = [...standingsByTeam.values()].map((team) => ({
    ...team,
    points: team.gold * 5 + team.silver * 2 + team.bronze,
  }));

  return (["Putra", "Putri"] as const).flatMap((category) =>
    rankedTeams
      .filter((team) => team.category === category)
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.gold - a.gold ||
          b.silver - a.silver ||
          b.bronze - a.bronze ||
          b.totalScore - a.totalScore ||
          a.name.localeCompare(b.name),
      )
      .map((team, index, categoryTeams) => {
        const previous = categoryTeams[index - 1];
        const isTied =
          Boolean(previous) &&
          team.points === previous.points &&
          team.gold === previous.gold &&
          team.silver === previous.silver &&
          team.bronze === previous.bronze &&
          team.totalScore === previous.totalScore;

        team.rank = isTied ? categoryTeams[index - 1].rank : index + 1;
        return team;
      }),
  );
}

function taskStatus(
  score: ScoreRecord | undefined,
  submitted: boolean,
): ScoreStatus | "not_started" {
  if (score) return score.status;
  return submitted ? "pending_review" : "not_started";
}

const badgeIcons = [Compass, Signpost, ShieldCheck, Star, BookOpen, Flag];
const competitionIcons = [Signpost, BookOpen, ShieldCheck, FileText, Star, Flag];

function ParticipantDashboard({ notify }: { notify: Notify }) {
  const { data, currentUserId, isConnected } = useWorkspace();
  const participant = data.participants.find(
    (person) => person.id === currentUserId,
  );
  const currentTeamId = participant?.teamId ?? (isConnected ? "" : CURRENT_TEAM_ID);
  const team = getTeam(data, currentTeamId);
  const school = data.schools.find((item) => item.id === participant?.schoolId);
  const teamScores = approvedScoresForTeam(data.scores, currentTeamId);
  const badgeCount = teamScores.filter(
    (score) => score.score !== null && score.score >= 80,
  ).length;
  const approvedCount = data.competitions.filter(
    (competition) =>
      getScore(data.scores, currentTeamId, competition.id)?.status === "approved",
  ).length;
  const teamTotal = teamScores.reduce(
    (total, score) => total + (score.score ?? 0),
    0,
  );
  const submittedCount = data.competitions.filter(
    (competition) => getSubmission(data, currentTeamId, competition.id)?.submitted,
  ).length;
  const progress = Math.round((approvedCount / data.competitions.length) * 100);
  return (
    <>
      <DashboardGreeting
        fallbackName={participant?.name?.split(/\s+/)[0] ?? "Peserta"}
        description={`Ringkasan tugas, nilai, dan pencapaian Regu ${team?.name ?? "Anda"}.`}
      />
      <section className="scout-banner" aria-labelledby="team-greeting">
        <div className="banner-copy">
          <p className="banner-kicker">LOMBA TINGKAT 1 · 2026</p>
          <h2 id="team-greeting">Regu Elang, terus jaga kekompakan.</h2>
          <p>
            {school?.name} · {team?.category}
          </p>
          <Link className="banner-action" href="/dashboard/submit/islamiyah">
            Lanjutkan tugas <ArrowRight aria-hidden="true" />
          </Link>
        </div>
        <div className="banner-progress" aria-label={`${progress}% nilai disahkan`}>
          <div
            className="progress-ring"
            style={{
              background: `conic-gradient(#dcebd6 0 ${progress}%, rgb(255 255 255 / 18%) ${progress}% 100%)`,
            }}
          >
            <div className="progress-ring-inner">
              <strong>{approvedCount}/{data.competitions.length}</strong>
              <span>nilai disahkan</span>
            </div>
          </div>
          <div className="banner-progress-copy">
            <strong>{submittedCount} tugas terkirim</strong>
            <span>{data.participants.filter((person) => person.teamId === currentTeamId).length} anggota regu</span>
            <span>{teamTotal} poin disahkan</span>
          </div>
        </div>
      </section>

      <div className="dashboard-grid participant-dashboard-grid">
        <div className="dashboard-column">
          <section className="panel panel-pad">
            <SectionHeading
              title="Lencana regu"
              detail="Nilai minimal 80, termasuk 80% untuk CBT."
              action={
                <span className="role-chip">
                  {badgeCount} dari {data.competitions.length} diraih
                </span>
              }
            />
            <div className="badge-grid">
              {data.competitions.map((competition, index) => {
                const Icon = badgeIcons[index % badgeIcons.length];
                const score = getScore(data.scores, currentTeamId, competition.id);
                const scoreUnit = competition.taskType === "cbt" ? "%" : "poin";
                const earned =
                  score?.status === "approved" &&
                  score.score !== null &&
                  score.score >= 80;
                return (
                  <div
                    className={`badge-item${earned ? "" : " is-locked"}`}
                    key={competition.id}
                    title={
                      earned
                        ? `${competition.title}: ${score.score ?? 0} ${scoreUnit}`
                        : `${competition.title}: belum diraih`
                    }
                  >
                    <span className="badge-seal">
                      <Icon aria-hidden="true" />
                    </span>
                    <strong>{competition.title}</strong>
                    <span>
                      {earned
                        ? `${score.score ?? 0} ${scoreUnit}`
                        : "Belum diraih"}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel panel-pad">
            <SectionHeading
              title="Mata lomba"
              detail="Status tugas dan hasil penilaian regumu."
              action={<span className="role-chip">{data.competitions.length} lomba</span>}
            />
            <div className="competition-list">
              {data.competitions.map((competition, index) => {
                const Icon = competitionIcons[index % competitionIcons.length];
                const score = getScore(data.scores, currentTeamId, competition.id);
                const submitted =
                  getSubmission(data, currentTeamId, competition.id)?.submitted ??
                  false;
                const status = taskStatus(score, submitted);
                const href = `/dashboard/submit/${competition.id}`;
                return (
                  <div className="competition-row" key={competition.id}>
                    <div className="competition-main">
                      <span className="competition-symbol">
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="competition-copy">
                        <strong>{competition.title}</strong>
                        <span>
                          {score?.status === "approved"
                            ? "Nilai disahkan operator"
                            : submitted
                              ? "Tugas sudah dikirim"
                              : "Jadwal tersedia di informasi panitia"}
                        </span>
                      </span>
                    </div>
                    <StatusPill status={status} />
                    <span className="score-value">
                      {score && score.status === "approved" ? score.score : "—"}
                      {score && score.status === "approved" ? (
                        <span>
                          {competition.taskType === "cbt" ? "%" : " poin"}
                        </span>
                      ) : null}
                    </span>
                    <Link
                      className="row-action-link"
                      href={href}
                      aria-label={`${submitted ? "Lihat" : "Kerjakan"} tugas ${competition.title}`}
                    >
                      {submitted ? "Lihat" : "Kerjakan"}
                      <ChevronRight aria-hidden="true" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>

          <button
            className="button button-secondary wide-primary"
            onClick={() => notify("Kontak operator kegiatan: operator@lt1-islamiyah.id")}
          >
            <CircleHelp aria-hidden="true" />
            Hubungi operator
          </button>
        </div>
      </div>
    </>
  );
}

type PodiumTeam = {
  id: string;
  name: string;
  total: number;
  scoreLabel: string;
  detail: string;
};

function LeaderboardPodium({
  teams,
  currentTeamId,
}: {
  teams: PodiumTeam[];
  currentTeamId: string;
}) {
  const podiumTeams = teams.slice(0, 3);
  const [first, second, third] = podiumTeams;

  if (!first) return null;

  return (
    <div className="podium-container">
      <div className="podium-stages">
        {second ? (
          <div className="podium-stage podium-second">
            <div className="podium-trophy">
              <Medal aria-hidden="true" />
            </div>
            <div className="podium-team">
              <div className="podium-rank">2</div>
              <div className="podium-name">
                {second.name}
                {second.id === currentTeamId ? (
                  <span className="podium-badge">Regumu</span>
                ) : null}
              </div>
              <div className="podium-score">
                {second.total.toLocaleString("id-ID")} {second.scoreLabel}
              </div>
              <div className="podium-approved">
                {second.detail}
              </div>
            </div>
            <div className="podium-platform podium-platform-2">
              <span>2</span>
            </div>
          </div>
        ) : null}

        <div className="podium-stage podium-first">
          <div className="podium-trophy">
            <Trophy aria-hidden="true" />
          </div>
          <div className="podium-team">
            <div className="podium-rank">1</div>
            <div className="podium-name">
              {first.name}
              {first.id === currentTeamId ? (
                <span className="podium-badge">Regumu</span>
              ) : null}
            </div>
            <div className="podium-score">
              {first.total.toLocaleString("id-ID")} {first.scoreLabel}
            </div>
            <div className="podium-approved">
              {first.detail}
            </div>
          </div>
          <div className="podium-platform podium-platform-1">
            <span>1</span>
          </div>
        </div>

        {third ? (
          <div className="podium-stage podium-third">
            <div className="podium-trophy">
              <Medal aria-hidden="true" />
            </div>
            <div className="podium-team">
              <div className="podium-rank">3</div>
              <div className="podium-name">
                {third.name}
                {third.id === currentTeamId ? (
                  <span className="podium-badge">Regumu</span>
                ) : null}
              </div>
              <div className="podium-score">
                {third.total.toLocaleString("id-ID")} {third.scoreLabel}
              </div>
              <div className="podium-approved">
                {third.detail}
              </div>
            </div>
            <div className="podium-platform podium-platform-3">
              <span>3</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ParticipantLeaderboard() {
  const { data, currentUserId, isConnected } = useWorkspace();
  const participant = data.participants.find(
    (person) => person.id === currentUserId,
  );
  const currentTeamId = participant?.teamId ?? (isConnected ? "" : CURRENT_TEAM_ID);
  const [activeBoard, setActiveBoard] = React.useState<"overall" | "competition">(
    "overall",
  );
  const [selectedCompetitionId, setSelectedCompetitionId] = React.useState("");
  const selectedCompetition =
    data.leaderboardCompetitions.find(
      (competition) => competition.id === selectedCompetitionId,
    ) ?? data.leaderboardCompetitions[0];
  const medalStandings = getMedalStandings(data, isConnected);
  const medalTeamsByCategory = (["Putra", "Putri"] as const).map((category) => ({
    category,
    teams: medalStandings.filter((team) => team.category === category),
  }));
  const competitionStandings = selectedCompetition
    ? getCompetitionStandings(data, selectedCompetition.id, isConnected)
    : [];

  return (
    <>
      <PageHeading
        title="Leaderboard"
        description="Lihat perolehan juara umum atau peringkat di setiap mata lomba."
      />
      <div
        className="leaderboard-switcher"
        role="group"
        aria-label="Pilih tampilan leaderboard"
      >
        <button
          className="leaderboard-switcher-tab"
          type="button"
          aria-pressed={activeBoard === "overall"}
          onClick={() => setActiveBoard("overall")}
        >
          Juara umum
        </button>
        <button
          className="leaderboard-switcher-tab"
          type="button"
          aria-pressed={activeBoard === "competition"}
          onClick={() => setActiveBoard("competition")}
        >
          Per mata lomba
        </button>
      </div>

      {activeBoard === "overall" ? (
        <section
          className="leaderboard-tab-panel overall-leaderboard-panel"
        >
          {isConnected && !data.leaderboardPublished ? (
            <section className="panel panel-pad">
              <div className="empty-state">
                <Trophy aria-hidden="true" />
                <strong>Leaderboard juara umum belum diterbitkan</strong>
                <p>Operator akan merilis akumulasi poin medali setelah peninjauan.</p>
              </div>
            </section>
          ) : (
            <div className="championship-standings">
              {medalTeamsByCategory.map(({ category, teams }) => {
                const hasTopThree = teams.length >= 3;
                return (
                  <section
                    className="panel panel-pad participant-ranking championship-category"
                    key={category}
                  >
                    <SectionHeading
                      title={`Kategori ${category}`}
                      detail={`${teams.length} regu · peringkat berdasarkan poin medali`}
                    />
                    {teams.length ? (
                      <>
                        {hasTopThree ? (
                          <LeaderboardPodium
                            teams={teams.slice(0, 3).map((team) => ({
                              id: team.id,
                              name: team.name,
                              total: team.points,
                              scoreLabel: "poin medali",
                              detail: `Emas ${team.gold} · Perak ${team.silver} · Perunggu ${team.bronze}`,
                            }))}
                            currentTeamId={currentTeamId}
                          />
                        ) : null}
                        <div className="table-scroll">
                          <table className="championship-table">
                            <thead>
                              <tr>
                                <th scope="col">Peringkat</th>
                                <th scope="col">Regu</th>
                                <th className="numeric" scope="col">Emas</th>
                                <th className="numeric" scope="col">Perak</th>
                                <th className="numeric" scope="col">Perunggu</th>
                                <th className="numeric" scope="col">Poin medali</th>
                                <th className="numeric" scope="col">Total nilai juri</th>
                              </tr>
                            </thead>
                            <tbody>
                              {teams.map((team, index) => (
                                <tr
                                  className={team.id === currentTeamId ? "is-current" : undefined}
                                  key={team.id}
                                  style={{
                                    animationDelay: `${Math.min(index, 14) * 55}ms`,
                                  }}
                                >
                                  <td className="championship-place">
                                    {team.rank <= 3 ? <Medal aria-hidden="true" /> : null}
                                    <span>{team.rank}</span>
                                  </td>
                                  <td>
                                    <span className="table-primary">
                                      {team.name}
                                      {team.id === currentTeamId ? " · Regumu" : ""}
                                    </span>
                                  </td>
                                  <td className="numeric">{team.gold}</td>
                                  <td className="numeric">{team.silver}</td>
                                  <td className="numeric">{team.bronze}</td>
                                  <td className="numeric championship-points">
                                    {team.points}
                                  </td>
                                  <td className="numeric">
                                    {team.totalScore.toLocaleString("id-ID")}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : (
                      <div className="empty-state championship-empty">
                        <Trophy aria-hidden="true" />
                        <strong>Belum ada regu kategori {category.toLowerCase()}</strong>
                        <p>Peringkat akan muncul setelah regu ditambahkan.</p>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <section
          className="leaderboard-tab-panel"
        >
          {data.leaderboardCompetitions.length ? (
            <>
              <div className="leaderboard-competition-picker">
                <label htmlFor="leaderboard-competition">Pilih mata lomba</label>
                <select
                  id="leaderboard-competition"
                  value={selectedCompetition?.id ?? ""}
                  onChange={(event) => setSelectedCompetitionId(event.target.value)}
                >
                  {data.leaderboardCompetitions.map((competition) => (
                    <option key={competition.id} value={competition.id}>
                      {competition.title}
                    </option>
                  ))}
                </select>
              </div>
              {selectedCompetition &&
              isConnected &&
              !selectedCompetition.leaderboardPublished ? (
                <section className="panel panel-pad">
                  <div className="empty-state">
                    <Trophy aria-hidden="true" />
                    <strong>Hasil belum diterbitkan</strong>
                    <p>
                      Peringkat {selectedCompetition.title} akan tersedia setelah
                      operator menerbitkan hasil mata lomba ini.
                    </p>
                  </div>
                </section>
              ) : (
                <div className="championship-standings">
                  {competitionStandings.map(({ category, teams, ties, unscoredCount }) => {
                    const podium = teams.length >= 3;
                    return (
                      <section
                        className="panel panel-pad participant-ranking championship-category"
                        key={category}
                      >
                        <SectionHeading
                          title={`Kategori ${category}`}
                          detail={`${teams.length} regu memiliki nilai disahkan`}
                          action={
                            selectedCompetition?.leaderboardPublished ?? !isConnected ? (
                              <span className="status-pill is-approved">Terbit</span>
                            ) : undefined
                          }
                        />
                        {teams.length ? (
                          <>
                            {podium ? (
                              <LeaderboardPodium
                                teams={teams.slice(0, 3).map((team) => ({
                                  id: team.id,
                                  name: team.name,
                                  total: team.score,
                                  scoreLabel: "nilai",
                                  detail:
                                    team.rank === 1
                                      ? "Juara 1 · Emas"
                                      : team.rank === 2
                                        ? "Juara 2 · Perak"
                                        : "Juara 3 · Perunggu",
                                }))}
                                currentTeamId={currentTeamId}
                              />
                            ) : null}
                            <div className="table-scroll">
                              <table className="championship-table">
                                <thead>
                                  <tr>
                                    <th scope="col">Peringkat</th>
                                    <th scope="col">Regu</th>
                                    <th className="numeric" scope="col">Nilai</th>
                                    <th scope="col">Penghargaan</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {teams.map((team, index) => (
                                    <tr
                                      className={
                                        team.id === currentTeamId ? "is-current" : undefined
                                      }
                                      key={team.id}
                                      style={{
                                        animationDelay: `${Math.min(index, 14) * 55}ms`,
                                      }}
                                    >
                                      <td className="championship-place">
                                        {team.rank !== null && team.rank <= 3 ? (
                                          <Medal aria-hidden="true" />
                                        ) : null}
                                        <span>
                                          {team.rank ?? "Menunggu keputusan"}
                                        </span>
                                      </td>
                                      <td>
                                        <span className="table-primary">
                                          {team.name}
                                          {team.id === currentTeamId ? " · Regumu" : ""}
                                        </span>
                                      </td>
                                      <td className="numeric">
                                        {team.score.toLocaleString("id-ID")}
                                      </td>
                                      <td>
                                        {team.rank === 1
                                          ? "Emas · 5 poin umum"
                                          : team.rank === 2
                                            ? "Perak · 2 poin umum"
                                            : team.rank === 3
                                              ? "Perunggu · 1 poin umum"
                                              : team.rank === null
                                                ? "Seri · menunggu keputusan Operator"
                                                : "—"}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            {unscoredCount ? (
                              <p className="field-hint" role="status">
                                {unscoredCount} regu tanpa nilai disahkan belum masuk
                                peringkat.
                              </p>
                            ) : null}
                            {ties.some((tie) => !tie.resolved) ? (
                              <p className="field-hint" role="status">
                                Nilai seri sedang menunggu keputusan Operator.
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <div className="empty-state championship-empty">
                            <Trophy aria-hidden="true" />
                            <strong>Belum ada nilai disahkan untuk kategori {category.toLowerCase()}</strong>
                            <p>Regu akan masuk peringkat setelah nilainya disahkan.</p>
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <section className="panel panel-pad">
              <div className="empty-state">
                <Trophy aria-hidden="true" />
                <strong>Belum ada mata lomba</strong>
                <p>Peringkat per mata lomba akan tersedia setelah mata lomba dirilis.</p>
              </div>
            </section>
          )}
        </section>
      )}
    </>
  );
}

function ParticipantScoreRecap() {
  const { data, currentUserId, isConnected, profile } = useWorkspace();
  const isPublicViewer = profile
    ? profile.role !== "peserta"
    : isConnected;
  const participant = data.participants.find(
    (person) => person.id === currentUserId,
  );
  const ownTeamId = participant?.teamId ?? (isConnected ? "" : CURRENT_TEAM_ID);
  const [recapMode, setRecapMode] = React.useState<"team" | "competition">(
    "team",
  );
  const [selectedTeamId, setSelectedTeamId] = React.useState(ownTeamId);
  const [selectedCompetitionId, setSelectedCompetitionId] = React.useState(
    data.competitions[0]?.id ?? "",
  );
  const canViewAllTeams = data.leaderboardPublished;
  const visibleScores = isPublicViewer
    ? data.scores.filter((score) => score.status === "approved")
    : data.scores;
  const effectiveTeamId = canViewAllTeams
    ? selectedTeamId || ownTeamId || data.teams[0]?.id || ""
    : ownTeamId;
  const team = data.teams.find((item) => item.id === effectiveTeamId);
  const selectedCompetition =
    data.competitions.find((item) => item.id === selectedCompetitionId) ??
    data.competitions[0];
  const scores = data.competitions.map((competition) => ({
    competition,
    score: team ? getScore(visibleScores, team.id, competition.id) : undefined,
  }));
  const approvedScores = scores.filter(
    (item) => item.score?.status === "approved",
  );
  const total = approvedScores.reduce(
    (sum, item) => sum + (item.score?.score ?? 0),
    0,
  );
  const pendingCount = scores.filter(
    (item) =>
      item.score?.status === "pending_review" ||
      item.score?.status === "draft",
  ).length;
  const revisionCount = scores.filter(
    (item) => item.score?.status === "revision_needed",
  ).length;
  const competitionRosterTeamIds = new Set(
    data.competitionParticipants
      .filter(
        (participant) =>
          participant.competitionId === selectedCompetition?.id,
      )
      .map((participant) => participant.teamId),
  );
  const competitionTeams = data.teams
    .filter((item) => {
      if (!canViewAllTeams) return item.id === ownTeamId;
      if (!isConnected) return true;
      return (
        competitionRosterTeamIds.has(item.id) ||
        visibleScores.some(
          (score) =>
            score.teamId === item.id &&
            score.competitionId === selectedCompetition?.id,
        )
      );
    })
    .sort(
      (left, right) =>
        left.category.localeCompare(right.category) ||
        left.name.localeCompare(right.name),
    );

  if (isPublicViewer && !canViewAllTeams) {
    return (
      <>
        <PageHeading
          title="Rekap nilai regu"
          description="Periksa nilai yang sudah dipublikasikan untuk seluruh regu."
        />
        <section className="panel panel-pad">
          <div className="empty-state">
            <ClipboardCheck aria-hidden="true" />
            <strong>Rekap nilai belum dipublikasikan</strong>
            <p>Operator akan membuka rekap nilai setelah leaderboard dirilis.</p>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title={
          recapMode === "team"
            ? "Rekap nilai regu"
            : "Rekap nilai mata lomba"
        }
        description={
          recapMode === "team"
            ? "Periksa nilai yang disahkan, menunggu tinjauan, atau perlu revisi."
            : "Bandingkan nilai setiap regu berdasarkan kriteria dan catatan juri."
        }
      />
      {recapMode === "team" ? (
        <section className="participant-score-summary">
          <div>
            <span>Total disahkan</span>
            <strong>{total.toLocaleString("id-ID")}</strong>
            <small>poin</small>
          </div>
          <div>
            <span>Nilai disahkan</span>
            <strong>
              {approvedScores.length}/{data.competitions.length}
            </strong>
          </div>
          {!isPublicViewer ? (
            <>
              <div>
                <span>Menunggu</span>
                <strong>{pendingCount}</strong>
              </div>
              <div>
                <span>Perlu revisi</span>
                <strong>{revisionCount}</strong>
              </div>
            </>
          ) : null}
        </section>
      ) : null}
      <section className="panel panel-pad participant-score-panel">
        <div className="participant-team-picker">
          <div>
            <h2>
              {recapMode === "team"
                ? team?.name ?? "Regu belum dipetakan"
                : selectedCompetition?.title ?? "Mata lomba belum tersedia"}
            </h2>
            <p>
              {recapMode === "team"
                ? team?.category ?? "Belum dipetakan"
                : selectedCompetition?.description ?? "Belum ada mata lomba."}
            </p>
          </div>
          <div className="participant-score-filter-group">
            <label>
              <span className="field-label">Rekap berdasarkan</span>
              <select
                className="filter-select"
                value={recapMode}
                onChange={(event) =>
                  setRecapMode(
                    event.target.value === "competition"
                      ? "competition"
                      : "team",
                  )
                }
                aria-label="Pilih jenis rekap nilai"
              >
                <option value="team">Regu</option>
                <option value="competition">Mata lomba</option>
              </select>
            </label>
            {recapMode === "team" ? (
              <label>
                <span className="field-label">Pilih regu</span>
                <select
                  className="filter-select"
                  value={effectiveTeamId}
                  onChange={(event) => setSelectedTeamId(event.target.value)}
                  disabled={!canViewAllTeams}
                  aria-label="Pilih regu untuk melihat rekap nilai"
                >
                  {(canViewAllTeams
                    ? data.teams
                    : data.teams.filter((item) => item.id === ownTeamId)
                  ).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {item.category}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                <span className="field-label">Pilih mata lomba</span>
                <select
                  className="filter-select"
                  value={selectedCompetition?.id ?? ""}
                  onChange={(event) =>
                    setSelectedCompetitionId(event.target.value)
                  }
                  aria-label="Pilih mata lomba untuk melihat rekap nilai"
                >
                  {data.competitions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
        {recapMode === "team" && !canViewAllTeams ? (
          <p className="inline-note">
            Rekap regu lain akan tersedia setelah operator merilis leaderboard.
          </p>
        ) : null}
        {recapMode === "team" ? (
          <div className="participant-score-list">
            {scores.map(({ competition, score }) => (
              <div className="participant-score-row" key={competition.id}>
                <div>
                  <strong>{competition.title}</strong>
                  <span>
                    {isPublicViewer
                      ? score
                        ? "Nilai disahkan."
                        : "Nilai belum disahkan."
                      : score?.feedback || "Belum ada catatan penilaian."}
                  </span>
                </div>
                {isPublicViewer ? (
                  <span className="status-pill">
                    {score ? "Disahkan" : "Belum disahkan"}
                  </span>
                ) : (
                  <StatusPill
                    status={
                      score?.status ??
                      (getSubmission(data, ownTeamId, competition.id)?.submitted
                        ? "pending_review"
                        : "not_started")
                    }
                  />
                )}
                <strong className="participant-score-value">
                  {score?.status === "approved" ? score.score ?? "—" : "—"}
                  <span>
                    {score?.status === "approved"
                      ? competition.taskType === "cbt"
                        ? "%"
                        : " poin"
                      : ""}
                  </span>
                </strong>
              </div>
            ))}
          </div>
        ) : selectedCompetition ? (
          <>
            {!canViewAllTeams ? (
              <p className="inline-note">
                Rekap mata lomba untuk seluruh regu akan tersedia setelah
                operator merilis leaderboard. Saat ini hanya nilai regu Anda
                yang ditampilkan.
              </p>
            ) : null}
            {competitionTeams.length ? (
              <div className="participant-competition-team-list">
                {competitionTeams.map((item) => {
                  const scoreRecords = visibleScores
                    .filter(
                      (record) =>
                        record.teamId === item.id &&
                        record.competitionId === selectedCompetition.id,
                    )
                    .sort(
                      (left, right) =>
                        (left.judgeName ?? "").localeCompare(
                          right.judgeName ?? "",
                        ) ||
                        (left.judgeId ?? left.id).localeCompare(
                          right.judgeId ?? right.id,
                        ),
                    );
                  const judgeRows = scoreRecords.map((record, index) => ({
                    record,
                    label: record.judgeName?.trim() || `Juri ${index + 1}`,
                  }));
                  const score = getScore(
                    visibleScores,
                    item.id,
                    selectedCompetition.id,
                  );
                  const isApproved =
                    score?.status === "approved" && score.score !== null;

                  return (
                    <article
                      className="participant-competition-team-card"
                      key={item.id}
                    >
                      <div className="participant-competition-team-heading">
                        <div>
                          <h3>{item.name}</h3>
                          <span>{item.category}</span>
                        </div>
                        {isPublicViewer ? (
                          <span className="status-pill">
                            {isApproved ? "Disahkan" : "Belum disahkan"}
                          </span>
                        ) : (
                          <StatusPill
                            status={
                              score?.status ??
                              (getSubmission(
                                data,
                                item.id,
                                selectedCompetition.id,
                              )?.submitted
                                ? "pending_review"
                                : "not_started")
                            }
                          />
                        )}
                      </div>
                      {selectedCompetition.criteria.length ? (
                        <div className="participant-competition-criteria">
                          {selectedCompetition.criteria.map((criterion) => (
                            <section
                              className="participant-competition-criterion"
                              key={criterion.id}
                            >
                              <div className="participant-competition-criterion-heading">
                                <strong>{criterion.name}</strong>
                                <span>Maks. {criterion.weight}</span>
                              </div>
                              <div className="participant-competition-criterion-values">
                                {judgeRows.length ? (
                                  judgeRows.map(({ record, label }) => {
                                    const value =
                                      record.criterionScores?.[criterion.id];
                                    return (
                                      <div key={record.id}>
                                        <span>{label}</span>
                                        <strong>
                                          {record.status === "approved" &&
                                          typeof value === "number"
                                            ? `${value.toLocaleString("id-ID")} / ${criterion.weight}`
                                            : "—"}
                                        </strong>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <span className="participant-competition-empty-score">
                                    Belum ada nilai juri.
                                  </span>
                                )}
                              </div>
                            </section>
                          ))}
                        </div>
                      ) : null}
                      <div className="participant-competition-total">
                        <strong>Jumlah nilai keseluruhan</strong>
                        <div className="participant-competition-total-values">
                          {judgeRows.map(({ record, label }) => (
                            <div key={record.id}>
                              <span>{label}</span>
                              <strong>
                                {record.status === "approved" &&
                                record.score !== null
                                  ? record.score.toLocaleString("id-ID")
                                  : "—"}
                              </strong>
                            </div>
                          ))}
                          <div className="participant-competition-grand-total">
                            <span>Total mata lomba</span>
                            <strong>
                              {isApproved
                                ? score.score?.toLocaleString("id-ID")
                                : "—"}
                            </strong>
                          </div>
                        </div>
                      </div>
                      <div className="participant-competition-notes">
                        <strong>Catatan juri</strong>
                        {judgeRows.some(({ record }) => record.feedback) ? (
                          judgeRows.map(({ record, label }) =>
                            record.feedback ? (
                              <p key={record.id}>
                                <span>{label}:</span> {record.feedback}
                              </p>
                            ) : null,
                          )
                        ) : (
                          <p>Belum ada catatan penilaian.</p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <ClipboardCheck aria-hidden="true" />
                <strong>Belum ada regu untuk mata lomba ini</strong>
                <p>Daftar regu dan nilai akan muncul setelah tersedia.</p>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">
            <ClipboardCheck aria-hidden="true" />
            <strong>Mata lomba belum tersedia</strong>
            <p>Belum ada mata lomba yang dapat ditampilkan.</p>
          </div>
        )}
      </section>
    </>
  );
}

function AccountProfile({ notify }: { notify: Notify }) {
  const {
    data,
    currentUserId,
    isConnected,
    profile,
    refreshWorkspace,
  } = useWorkspace();
  const participant = data.participants.find(
    (person) => person.id === currentUserId,
  );
  const team = participant
    ? getTeam(data, participant.teamId)
    : isConnected
      ? undefined
      : getTeam(data, CURRENT_TEAM_ID);
  const school = data.schools.find((item) => item.id === participant?.schoolId);
  const name = profile?.full_name ?? participant?.name ?? "";
  const [fullName, setFullName] = React.useState(name);
  const [loginId, setLoginId] = React.useState("");
  const [schoolId, setSchoolId] = React.useState(
    profile?.school_id ?? participant?.schoolId ?? "",
  );
  const [placeOfBirth, setPlaceOfBirth] = React.useState("");
  const [dateOfBirth, setDateOfBirth] = React.useState("");
  const [phoneNumber, setPhoneNumber] = React.useState("");
  const [motto, setMotto] = React.useState("");
  const [isLoadingProfile, setIsLoadingProfile] = React.useState(isConnected);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);
  const [isSavingPassword, setIsSavingPassword] = React.useState(false);
  const [profileError, setProfileError] = React.useState("");
  const [profileLoadError, setProfileLoadError] = React.useState("");
  const [passwordError, setPasswordError] = React.useState("");
  const [passwordSuccess, setPasswordSuccess] = React.useState("");
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = React.useState<string | null>(
    null,
  );
  const [savedAvatarUrl, setSavedAvatarUrl] = React.useState<string | null>(
    profile?.avatar_url ?? null,
  );
  const [avatarError, setAvatarError] = React.useState("");
  const [isUploadingAvatar, setIsUploadingAvatar] = React.useState(false);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
  const accountRoleNames: Record<Role, string> = {
    operator: "Operator pusat",
    panitia: "Panitia",
    juri: "Juri",
    peserta: "Peserta",
    pendamping_regu: "Pendamping regu",
  };

  React.useEffect(() => {
    setSavedAvatarUrl(profile?.avatar_url ?? null);
  }, [profile?.avatar_url]);

  React.useEffect(() => {
    if (!avatarFile) {
      setAvatarPreviewUrl(null);
      return;
    }

    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile]);

  React.useEffect(() => {
    if (!isConnected) return;
    const controller = new AbortController();
    const loadProfile = async () => {
      try {
        const response = await fetch("/api/profile", {
          signal: controller.signal,
        });
        const result: unknown = await response.json();
        if (!response.ok || !isJsonRecord(result) || !isJsonRecord(result.profile)) {
          const message =
            isJsonRecord(result) && typeof result.error === "string"
              ? result.error
              : "Profil akun gagal dimuat.";
          throw new Error(message);
        }
        const account = result.profile;
        if (
          typeof account.full_name !== "string" ||
          (typeof account.login_id !== "string" && account.login_id !== null) ||
          (typeof account.phone_number !== "string" &&
            account.phone_number !== null) ||
          typeof account.place_of_birth !== "string" ||
          (typeof account.date_of_birth !== "string" &&
            account.date_of_birth !== null) ||
          typeof account.motto !== "string" ||
          (typeof account.school_id !== "string" &&
            account.school_id !== null)
        ) {
          throw new Error("Data profil akun tidak valid.");
        }
        setFullName(account.full_name);
        setLoginId(account.login_id ?? "");
        setSchoolId(account.school_id ?? "");
        setPlaceOfBirth(account.place_of_birth);
        setDateOfBirth(account.date_of_birth ?? "");
        setPhoneNumber(account.phone_number ?? "");
        setMotto(account.motto);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Gagal memuat profil akun.", error);
        setProfileLoadError(
          error instanceof Error ? error.message : "Profil akun gagal dimuat.",
        );
      } finally {
        if (!controller.signal.aborted) setIsLoadingProfile(false);
      }
    };
    void loadProfile();
    return () => controller.abort();
  }, [isConnected]);

  const selectAvatar = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0] ?? null;
    setAvatarError("");
    if (!file) return;

    if (file.size > PROFILE_AVATAR_MAX_BYTES) {
      setAvatarFile(null);
      event.currentTarget.value = "";
      setAvatarError("Ukuran foto maksimal 200 KB.");
      return;
    }
    if (!getProfileAvatarExtension(file.type)) {
      setAvatarFile(null);
      event.currentTarget.value = "";
      setAvatarError("Gunakan foto berformat JPG, PNG, atau WebP.");
      return;
    }

    setAvatarFile(file);
  };

  const uploadAvatar = async () => {
    if (!avatarFile || !profile || !currentUserId) return;

    setAvatarError("");
    setIsUploadingAvatar(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Konfigurasi Supabase belum tersedia.");
      const extension = getProfileAvatarExtension(avatarFile.type);
      if (!extension) {
        throw new Error("Gunakan foto berformat JPG, PNG, atau WebP.");
      }

      const storage = supabase.storage.from(PROFILE_AVATARS_BUCKET);
      const objectPath = `${currentUserId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await storage.upload(
        objectPath,
        avatarFile,
        {
          cacheControl: "31536000",
          contentType: avatarFile.type,
          upsert: false,
        },
      );
      if (uploadError) throw uploadError;

      const publicUrl = storage.getPublicUrl(objectPath).data.publicUrl;
      const { error: profileUpdateError } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl })
        .eq("id", currentUserId)
        .select("id")
        .single();
      if (profileUpdateError) {
        try {
          const { error: cleanupError } = await storage.remove([objectPath]);
          if (cleanupError) {
            console.error(
              "Gagal membersihkan foto profil yang tidak terpakai.",
              cleanupError,
            );
          }
        } catch (cleanupError) {
          console.error(
            "Gagal membersihkan foto profil yang tidak terpakai.",
            cleanupError,
          );
        }
        throw profileUpdateError;
      }

      setSavedAvatarUrl(publicUrl);
      setAvatarFile(null);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
      await refreshWorkspace();

      const publicPrefix = `${storage
        .getPublicUrl("")
        .data.publicUrl.replace(/\/+$/, "")}/`;
      const previousAvatarPath = profile?.avatar_url?.startsWith(publicPrefix)
        ? profile.avatar_url.slice(publicPrefix.length)
        : null;
      let cleanupFailed = false;
      if (
        previousAvatarPath &&
        previousAvatarPath.startsWith(`${currentUserId}/`)
      ) {
        try {
          const { error: cleanupError } = await storage.remove([
            previousAvatarPath,
          ]);
          if (cleanupError) {
            console.error("Gagal menghapus foto profil lama.", cleanupError);
            cleanupFailed = true;
          }
        } catch (cleanupError) {
          console.error("Gagal menghapus foto profil lama.", cleanupError);
          cleanupFailed = true;
        }
      }
      notify(
        cleanupFailed
          ? "Foto profil diperbarui, tetapi foto lama belum dapat dihapus."
          : "Foto profil berhasil diperbarui.",
        cleanupFailed,
      );
    } catch (error) {
      console.error("Gagal mengunggah foto profil.", error);
      setAvatarError(
        error instanceof Error
          ? error.message
          : "Foto profil gagal diunggah. Coba lagi.",
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError("");
    setIsSavingProfile(true);
    try {
      const response = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          loginId,
          placeOfBirth,
          dateOfBirth,
          phoneNumber,
          motto,
          ...(profile?.role === "peserta" ? { schoolId } : {}),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Profil gagal disimpan. Coba lagi.";
        throw new Error(message);
      }
      await refreshWorkspace();
      notify("Profil akun berhasil diperbarui.");
    } catch (error) {
      console.error("Gagal menyimpan perubahan profil.", error);
      setProfileError(
        error instanceof Error ? error.message : "Profil gagal disimpan.",
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const savePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");
    if (newPassword.length < 8) {
      setPasswordError("Kata sandi harus memiliki minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi belum sama.");
      return;
    }

    setIsSavingPassword(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) throw new Error("Konfigurasi Supabase belum tersedia.");
      const { error } = await supabase.auth.updateUser({
        current_password: currentPassword,
        password: newPassword,
      });
      if (error) throw error;
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Kata sandi berhasil diperbarui.");
      notify("Kata sandi berhasil diperbarui.");
    } catch (error) {
      console.error("Gagal memperbarui kata sandi.", error);
      setPasswordError(
        error instanceof Error
          ? error.message
          : "Kata sandi gagal diperbarui. Coba lagi.",
      );
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Profil akun"
        description="Perbarui informasi diri dan akses masuk akun Anda."
      />
      <div className="account-profile-layout">
        <section className="panel panel-pad account-profile-card">
          <div className="participant-profile-heading">
            <ProfileAvatar
              className="participant-avatar"
              avatarUrl={avatarPreviewUrl ?? savedAvatarUrl}
              initials={initials}
            />
            <div>
              <h2>{name || "Akun LT-1"}</h2>
              <p>
                {profile?.role
                  ? accountRoleNames[profile.role]
                  : "Akun pratinjau"}
              </p>
            </div>
          </div>
          <div className="profile-avatar-settings">
            <div className="profile-avatar-copy">
              <strong>Foto profil</strong>
              <span className="field-hint">
                JPG, PNG, atau WebP · Maksimal 200 KB.
              </span>
              {avatarFile ? (
                <span className="field-hint">{avatarFile.name}</span>
              ) : null}
            </div>
            <div className="profile-avatar-actions">
              <label className="button button-secondary button-small">
                <ImagePlus aria-hidden="true" />
                Pilih foto
                <input
                  ref={avatarInputRef}
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isUploadingAvatar}
                  onChange={selectAvatar}
                />
              </label>
              <button
                className="button button-small"
                type="button"
                disabled={
                  !isConnected ||
                  !profile ||
                  !avatarFile ||
                  isUploadingAvatar
                }
                onClick={() => void uploadAvatar()}
              >
                {isUploadingAvatar ? "Mengunggah…" : "Unggah foto"}
              </button>
            </div>
          </div>
          {avatarError ? (
            <p className="form-error" role="alert">
              {avatarError}
            </p>
          ) : null}
          {participant ? (
            <dl className="participant-profile-details">
              <div>
                <dt>Regu</dt>
                <dd>{team?.name ?? "Belum ditentukan"}</dd>
              </div>
              <div>
                <dt>Kategori</dt>
                <dd>{team?.category ?? "Belum ditentukan"}</dd>
              </div>
              <div>
                <dt>Pangkalan</dt>
                <dd>{school?.name ?? "Belum ditentukan"}</dd>
              </div>
              <div>
                <dt>Periode</dt>
                <dd>LT-1 · 2026</dd>
              </div>
            </dl>
          ) : null}
          {profileLoadError ? (
            <p className="form-error" role="alert">
              {profileLoadError}
            </p>
          ) : null}
          <form className="form-stack account-profile-form" onSubmit={saveProfile}>
            {profile?.role === "peserta" ? (
              <label>
                <span className="field-label">Pangkalan</span>
                <select
                  className="field"
                  disabled={data.schools.length === 0}
                  required
                  value={schoolId}
                  onChange={(event) => setSchoolId(event.target.value)}
                >
                  <option value="">Pilih pangkalan</option>
                  {data.schools.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                {data.schools.length === 0 ? (
                  <span className="field-hint">
                    Belum ada pangkalan yang tersedia. Hubungi Operator.
                  </span>
                ) : null}
              </label>
            ) : null}
            <div className="form-row">
              <label>
                <span className="field-label">Nama lengkap</span>
                <input
                  className="field"
                  autoComplete="name"
                  maxLength={150}
                  required
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </label>
              <label>
                <span className="field-label">ID pengguna</span>
                <input
                  className="field"
                  autoComplete="username"
                  maxLength={64}
                  pattern="[a-zA-Z0-9]+([.-][a-zA-Z0-9]+)*"
                  required
                  value={loginId}
                  onChange={(event) => setLoginId(event.target.value)}
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                <span className="field-label">Tempat lahir</span>
                <input
                  className="field"
                  autoComplete="address-level2"
                  maxLength={120}
                  value={placeOfBirth}
                  onChange={(event) => setPlaceOfBirth(event.target.value)}
                />
              </label>
              <label>
                <span className="field-label">Tanggal lahir</span>
                <input
                  className="field"
                  type="date"
                  autoComplete="bday"
                  value={dateOfBirth}
                  onChange={(event) => setDateOfBirth(event.target.value)}
                />
              </label>
            </div>
            <label>
              <span className="field-label">No. WhatsApp</span>
              <input
                className="field"
                type="tel"
                autoComplete="tel"
                maxLength={20}
                placeholder="+62 812-3456-7890"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
              />
            </label>
            <label>
              <span className="field-label">Motto</span>
              <textarea
                className="text-area"
                maxLength={240}
                value={motto}
                onChange={(event) => setMotto(event.target.value)}
              />
            </label>
            {profileError ? (
              <p className="form-error" role="alert">
                {profileError}
              </p>
            ) : null}
            <div className="form-footer">
              <span className="field-hint">
                T/TL berarti tempat dan tanggal lahir.
              </span>
              <button
                className="button"
                type="submit"
                disabled={
                  !isConnected ||
                  isSavingProfile ||
                  isLoadingProfile ||
                  Boolean(profileLoadError)
                }
              >
                {isLoadingProfile
                  ? "Memuat profil…"
                  : isSavingProfile
                    ? "Menyimpan…"
                    : "Simpan profil"}
              </button>
            </div>
          </form>
        </section>
        <section className="panel panel-pad account-password-card">
          <SectionHeading
            title="Kata sandi"
            detail="Gunakan minimal 8 karakter dan jangan gunakan kata sandi dari akun lain."
          />
          <form className="form-stack" onSubmit={savePassword}>
            <label>
              <span className="field-label">Kata sandi saat ini</span>
              <input
                className="field"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </label>
            <label>
              <span className="field-label">Kata sandi baru</span>
              <input
                className="field"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </label>
            <label>
              <span className="field-label">Ulangi kata sandi baru</span>
              <input
                className="field"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
            {passwordError ? (
              <p className="form-error" role="alert">
                {passwordError}
              </p>
            ) : null}
            {passwordSuccess ? (
              <p className="form-success" role="status">
                {passwordSuccess}
              </p>
            ) : null}
            <button
              className="button button-secondary"
              type="submit"
              disabled={!isConnected || isSavingPassword}
            >
              {isSavingPassword ? "Memperbarui…" : "Ubah kata sandi"}
            </button>
          </form>
          {!isConnected ? (
            <p className="inline-note">
              Masuk ke akun LT-1 untuk mengedit profil dan kata sandi.
            </p>
          ) : null}
        </section>
      </div>
    </>
  );
}

type QRDetector = {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
};

type QRDetectorConstructor = new (options: {
  formats: string[];
}) => QRDetector;

function competitionIdFromQr(
  value: string,
  competitions: Competition[],
): string | null {
  const trimmed = value.trim();
  const directMatch = competitions.find((competition) => competition.id === trimmed);
  if (directMatch) return directMatch.id;
  try {
    const url = new URL(trimmed, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    const pathId = url.pathname.match(/^\/dashboard\/submit\/([^/]+)\/?$/)?.[1];
    const candidateId = pathId
      ? decodeURIComponent(pathId)
      : url.searchParams.get("competitionId");
    return competitions.find((competition) => competition.id === candidateId)?.id ?? null;
  } catch {
    return null;
  }
}

function ScanTaskPage() {
  const {
    checkInCompetitionByCode,
    data,
    isConnected,
    profile,
  } = useWorkspace();
  const router = useRouter();
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const detectorRef = React.useRef<QRDetector | null>(null);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraStarting, setCameraStarting] = React.useState(false);
  const [scanValue, setScanValue] = React.useState("");
  const [scanError, setScanError] = React.useState("");
  const [checkingSessionCode, setCheckingSessionCode] = React.useState(false);
  const isCompanion = profile?.role === "pendamping_regu";

  const stopCamera = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    detectorRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  React.useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const openTask = React.useCallback(
    (value: string) => {
      if (isCompanion) {
        setScanError("Pendamping Regu harus masuk menggunakan kode sesi CBT.");
        return;
      }

      const competitionId = competitionIdFromQr(value, data.competitions);
      if (!competitionId) {
        setScanError(
          "QR tidak dikenali. Gunakan QR tugas LT-1 atau masukkan ID mata lomba.",
        );
        return;
      }
      stopCamera();
      router.push(`/dashboard/submit/${competitionId}`);
    },
    [
      data.competitions,
      isCompanion,
      router,
      stopCamera,
    ],
  );

  const submitSessionCode = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!isConnected || checkingSessionCode) return;
    setCheckingSessionCode(true);
    setScanError("");
    try {
      const result = await checkInCompetitionByCode(scanValue);
      const competition = data.competitions.find(
        (item) => item.id === result.competitionId,
      );
      if (!competition || competition.taskType !== "cbt") {
        throw new Error("Kode ini tidak mengarah ke mata lomba CBT.");
      }
      setScanValue("");
      router.push(`/dashboard/submit/${result.competitionId}`);
    } catch (error) {
      console.error("Gagal memverifikasi kode sesi CBT.", error);
      setScanError(
        error instanceof Error
          ? error.message
          : "Kode sesi tidak dapat diverifikasi.",
      );
    } finally {
      setCheckingSessionCode(false);
    }
  };

  React.useEffect(() => {
    if (!cameraActive || !detectorRef.current) return;
    let active = true;
    let frameId = 0;
    const scanFrame = async () => {
      if (!active) return;
      const video = videoRef.current;
      const detector = detectorRef.current;
      if (video && detector && video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) {
        try {
          const codes = await detector.detect(video);
          if (codes[0]?.rawValue) {
            active = false;
            const scannedValue = codes[0].rawValue;
            if (competitionIdFromQr(scannedValue, data.competitions)) {
              void openTask(scannedValue);
            } else {
              setScanError(
                "QR tidak dikenali. Gunakan QR tugas LT-1 atau masukkan ID mata lomba.",
              );
              stopCamera();
            }
            return;
          }
        } catch (error) {
          active = false;
          console.error("Pemindaian QR tugas gagal.", error);
          setScanError("Kamera tidak dapat membaca QR. Coba masukkan kode tugas.");
          stopCamera();
          return;
        }
      }
      frameId = window.requestAnimationFrame(() => void scanFrame());
    };
    frameId = window.requestAnimationFrame(() => void scanFrame());
    return () => {
      active = false;
      window.cancelAnimationFrame(frameId);
    };
  }, [cameraActive, data.competitions, openTask, stopCamera]);

  const startCamera = async () => {
    setScanError("");
    const Detector = (
      window as Window & { BarcodeDetector?: QRDetectorConstructor }
    ).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setScanError(
        "Pemindaian kamera belum didukung di browser ini. Masukkan kode atau tautan QR di bawah.",
      );
      return;
    }
    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      streamRef.current = stream;
      detectorRef.current = new Detector({ formats: ["qr_code"] });
      if (!videoRef.current) {
        throw new Error("Pratinjau kamera tidak tersedia.");
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraActive(true);
    } catch (error) {
      console.error("Tidak dapat memulai kamera pemindai tugas.", error);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      detectorRef.current = null;
      setScanError(
        error instanceof Error && error.name === "NotAllowedError"
          ? "Izin kamera ditolak. Aktifkan izin kamera atau masukkan kode tugas."
          : "Kamera tidak dapat dibuka. Masukkan kode atau tautan QR tugas.",
      );
    } finally {
      setCameraStarting(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Scan tugas"
        description={
          isCompanion
            ? "Masukkan kode sesi dari Panitia untuk mencatat kehadiran regu dan masuk ke ruang CBT."
            : "Pindai QR tugas atau masukkan ID mata lomba untuk membuka ruang tugas regu."
        }
      />
      {isCompanion ? (
        <section className="scan-task-code-entry panel panel-pad">
          <div className="scan-task-code-heading">
            <span>
              <ClipboardCheck aria-hidden="true" />
            </span>
            <div>
              <h2>Masuk ke ruang CBT</h2>
              <p>
                Minta kode sesi kepada Panitia yang memulai mata lomba, lalu
                masukkan kode tersebut di sini.
              </p>
            </div>
          </div>
          <form onSubmit={(event) => void submitSessionCode(event)}>
            <label className="field-label" htmlFor="cbt-session-code">
              Kode sesi
            </label>
            <input
              id="cbt-session-code"
              className="field scan-session-code-input"
              value={scanValue}
              onChange={(event) => {
                setScanValue(event.target.value.toUpperCase());
                setScanError("");
              }}
              placeholder="Contoh: 4A8F-2C9D-61B7"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={14}
              required
            />
            <p className="field-hint">
              Kode hanya berlaku selama sesi CBT masih berlangsung.
            </p>
            <button
              className="button"
              type="submit"
              disabled={
                !isConnected || checkingSessionCode || !scanValue.trim()
              }
            >
              {checkingSessionCode ? "Memeriksa kode…" : "Masuk ke CBT"}
              <ArrowRight aria-hidden="true" />
            </button>
          </form>
          {scanError ? (
            <p className="scan-task-error" role="alert">
              {scanError}
            </p>
          ) : null}
        </section>
      ) : (
        <section className="scan-task-layout">
          <div className="panel panel-pad scan-task-panel">
            <div className="scan-camera-frame">
              <video
                ref={videoRef}
                className={cameraActive ? "is-active" : ""}
                aria-label="Pratinjau kamera pemindai QR"
                muted
                playsInline
              />
              {!cameraActive ? (
                <div className="scan-camera-placeholder">
                  <span>
                    <QrCode aria-hidden="true" />
                  </span>
                  <strong>Arahkan kamera ke QR tugas</strong>
                  <p>Pastikan kode QR terlihat jelas di dalam bingkai.</p>
                </div>
              ) : null}
            </div>
            <div className="scan-camera-actions">
              {cameraActive ? (
                <button
                  className="button button-secondary"
                  onClick={stopCamera}
                  type="button"
                >
                  Hentikan kamera
                </button>
              ) : (
                <button
                  className="button"
                  onClick={() => void startCamera()}
                  disabled={cameraStarting}
                  type="button"
                >
                  <QrCode aria-hidden="true" />
                  {cameraStarting ? "Membuka kamera…" : "Buka pemindai"}
                </button>
              )}
            </div>
          </div>
          <aside className="scan-task-help">
            <h2>Atau masukkan kode</h2>
            <p>Masukkan ID mata lomba untuk membuka ruang tugas.</p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                openTask(scanValue);
              }}
            >
              <label className="field-label" htmlFor="task-competition-id">
                ID mata lomba
              </label>
              <input
                id="task-competition-id"
                className="field"
                value={scanValue}
                onChange={(event) => {
                  setScanValue(event.target.value);
                  setScanError("");
                }}
                placeholder="ID mata lomba"
              />
              <button className="button button-secondary" type="submit">
                Pindai / buka
                <ArrowRight aria-hidden="true" />
              </button>
            </form>
            {scanError ? (
              <p className="scan-task-error" role="alert">
                {scanError}
              </p>
            ) : null}
            <div className="scan-task-codes">
              <span>Contoh ID tugas</span>
              <div>
                {data.competitions.map((competition) => (
                  <button
                    key={competition.id}
                    type="button"
                    onClick={() => {
                      setScanValue(competition.id);
                      setScanError("");
                    }}
                  >
                    {competition.id}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </section>
      )}
    </>
  );
}

type TrainingReportPeriod = "daily" | "weekly" | "monthly";

function jakartaDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDateDays(date: string, days: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function mondayOfWeek(date: string): string {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return addDateDays(date, -((day + 6) % 7));
}

function formatTrainingDate(date: string, dateStyle: "long" | "full" = "long") {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle,
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${date}T12:00:00+07:00`));
}

function formatTrainingTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function reportDateRange(period: TrainingReportPeriod, today: string) {
  if (period === "daily") {
    return {
      start: today,
      end: today,
      label: `Harian · ${formatTrainingDate(today)}`,
    };
  }
  if (period === "weekly") {
    const start = mondayOfWeek(today);
    const end = addDateDays(start, 6);
    return {
      start,
      end,
      label: `Mingguan · ${formatTrainingDate(start)} – ${formatTrainingDate(end)}`,
    };
  }
  const start = `${today.slice(0, 7)}-01`;
  const nextMonth = new Date(`${today.slice(0, 7)}-01T00:00:00.000Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const end = addDateDays(nextMonth.toISOString().slice(0, 10), -1);
  return {
    start,
    end,
    label: `Bulanan · ${new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date(`${start}T12:00:00+07:00`))}`,
  };
}

function createTrainingReportWorkbook(
  logs: TrainingLog[],
  teams: Team[],
  periodLabel: string,
) {
  const rows = [
    ["Regu", "Tanggal", "Pukul", "Link bukti latihan", "Dikonfirmasi pada"],
    ...logs.map((log) => [
      `Regu ${teams.find((team) => team.id === log.teamId)?.name ?? "Tidak diketahui"}`,
      formatTrainingDate(log.trainingDate),
      formatTrainingTime(log.createdAt),
      log.evidencePath
        ? log.evidenceDeletedAt
          ? "Foto dihapus setelah konfirmasi"
          : "Foto menunggu penghapusan"
        : log.evidenceUrl ?? "",
      log.confirmedAt ? formatTrainingTime(log.confirmedAt) : "",
    ]),
  ];
  const tableRows = rows
    .map(
      (row) =>
        `<Row>${row
          .map(
            (cell) =>
              `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`,
          )
          .join("")}</Row>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="${escapeXml(periodLabel.slice(0, 31))}"><Table>${tableRows}</Table></Worksheet></Workbook>`;
}

function TrainingWorkspace({ notify }: { notify: Notify }) {
  const {
    data,
    profile,
    currentUserId,
    createTrainingLog,
    isConnected,
  } = useWorkspace();
  const companionTeam = data.teams.find(
    (team) => team.pendampingId === currentUserId,
  );
  const participantTeamId = data.participants.find(
    (participant) => participant.id === currentUserId,
  )?.teamId;
  const team =
    profile?.role === "pendamping_regu"
      ? companionTeam
      : data.teams.find((item) => item.id === participantTeamId);
  const teamLogs = React.useMemo(
    () =>
      data.trainingLogs
        .filter((log) => log.teamId === team?.id)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    [data.trainingLogs, team?.id],
  );
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);
  const today = jakartaDate(now);
  const hasLogToday = teamLogs.some((log) => log.trainingDate === today);
  const weekStart = mondayOfWeek(today);
  const weekDates = React.useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDateDays(weekStart, index)),
    [weekStart],
  );
  const weekLogs = React.useMemo(
    () => teamLogs.filter((log) => weekDates.includes(log.trainingDate)),
    [teamLogs, weekDates],
  );
  const datesWithLogs = React.useMemo(
    () => new Set(weekLogs.map((log) => log.trainingDate)),
    [weekLogs],
  );
  const dateLabels = React.useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        weekday: "short",
        timeZone: "Asia/Jakarta",
      }),
    [],
  );
  const calendarMonthLabel = React.useMemo(
    () =>
      new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date(`${today}T12:00:00+07:00`)),
    [today],
  );
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthStartOffset =
    (new Date(`${monthStart}T00:00:00.000Z`).getUTCDay() + 6) % 7;
  const monthDayCount = new Date(
    Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0),
  ).getUTCDate();
  const monthDates = React.useMemo(
    () =>
      Array.from(
        {
          length: Math.ceil((monthStartOffset + monthDayCount) / 7) * 7,
        },
        (_, index) => addDateDays(monthStart, index - monthStartOffset),
      ),
    [monthDayCount, monthStart, monthStartOffset],
  );
  const monthLogs = React.useMemo(
    () => teamLogs.filter((log) => log.trainingDate.startsWith(today.slice(0, 7))),
    [teamLogs, today],
  );
  const monthDatesWithLogs = React.useMemo(
    () => new Set(monthLogs.map((log) => log.trainingDate)),
    [monthLogs],
  );
  const [evidenceFile, setEvidenceFile] = React.useState<File | null>(null);
  const [evidencePreviewUrl, setEvidencePreviewUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const evidenceInputRef = React.useRef<HTMLInputElement>(null);
  const [selectedDate, setSelectedDate] = React.useState(today);
  const [showCalendarImage, setShowCalendarImage] = React.useState(false);
  const [calendarImage, setCalendarImage] = React.useState("");
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const closeCalendarButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!evidenceFile) {
      setEvidencePreviewUrl("");
      return;
    }
    const previewUrl = URL.createObjectURL(evidenceFile);
    setEvidencePreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [evidenceFile]);

  React.useEffect(() => {
    if (!showCalendarImage) return;
    closeCalendarButtonRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowCalendarImage(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showCalendarImage]);

  React.useEffect(() => {
    if (!showCalendarImage || !team || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    if (!context) {
      notify("Kalender PNG tidak dapat dibuat di peramban ini.", true);
      setShowCalendarImage(false);
      return;
    }

    const styles = getComputedStyle(document.documentElement);
    const color = (name: string, fallback: string) =>
      styles.getPropertyValue(name).trim() || fallback;
    const text = color("--text", "#0d1b13");
    const muted = color("--muted", "#4b5563");
    const border = color("--border", "#e2e9e5");
    const accent = "#f05a24";
    const card = color("--surface", "#ffffff");
    const canvasBackground = "#101311";
    const faded = "#a8ada9";
    const cardX = 48;
    const cardY = 72;
    const cardWidth = 824;
    const cardHeight = 930;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = canvasBackground;
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.fillStyle = card;
    context.beginPath();
    context.roundRect(cardX, cardY, cardWidth, cardHeight, 42);
    context.fill();

    context.fillStyle = text;
    context.font = "700 38px Segoe UI, Arial, sans-serif";
    context.textAlign = "left";
    context.fillText(calendarMonthLabel, 98, 150);

    context.fillStyle = accent;
    context.beginPath();
    context.arc(798, 136, 21, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#ffffff";
    context.lineWidth = 4;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(788, 136);
    context.lineTo(795, 143);
    context.lineTo(808, 128);
    context.stroke();

    context.fillStyle = muted;
    context.font = "18px Segoe UI, Arial, sans-serif";
    context.fillText("Hari latihan bulan ini", 100, 208);
    context.fillText("Aktivitas tercatat", 348, 208);
    context.fillStyle = text;
    context.font = "700 30px Segoe UI, Arial, sans-serif";
    context.fillText(String(monthDatesWithLogs.size), 100, 244);
    context.fillText(String(monthLogs.length), 348, 244);

    const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    const gridLeft = 128;
    const columnWidth = 108;
    const weekdayY = 324;
    const gridTop = 390;
    const rowHeight = 94;
    const radius = 23;
    context.textAlign = "center";
    context.font = "18px Segoe UI, Arial, sans-serif";
    context.fillStyle = muted;
    weekdays.forEach((weekday, index) => {
      context.fillText(weekday, gridLeft + index * columnWidth, weekdayY);
    });

    monthDates.forEach((date, index) => {
      const column = index % 7;
      const row = Math.floor(index / 7);
      const centerX = gridLeft + column * columnWidth;
      const centerY = gridTop + row * rowHeight;
      const inCurrentMonth = date.startsWith(today.slice(0, 7));
      const hasLog = monthDatesWithLogs.has(date);
      const isToday = date === today;

      context.beginPath();
      context.arc(centerX, centerY, radius, 0, Math.PI * 2);
      if (hasLog) {
        context.fillStyle = accent;
        context.fill();
        context.strokeStyle = "#ffffff";
        context.lineWidth = 3;
        context.lineCap = "round";
        context.lineJoin = "round";
        context.beginPath();
        context.moveTo(centerX - 8, centerY);
        context.lineTo(centerX - 2, centerY + 6);
        context.lineTo(centerX + 9, centerY - 7);
        context.stroke();
        context.fillStyle = accent;
        context.font = "600 15px Segoe UI, Arial, sans-serif";
        context.fillText(String(Number(date.slice(8))), centerX, centerY + 44);
      } else {
        context.fillStyle = isToday ? "#fff3ed" : card;
        context.fill();
        context.strokeStyle = isToday ? accent : border;
        context.lineWidth = isToday ? 2 : 1.5;
        context.stroke();
        context.fillStyle = inCurrentMonth ? text : faded;
        context.font = "500 20px Segoe UI, Arial, sans-serif";
        context.fillText(String(Number(date.slice(8))), centerX, centerY + 7);
      }
    });

    const drawFooter = (
      label: string,
      y: number,
      fontWeight: number,
      fontSize: number,
    ) => {
      context.fillStyle = "#ffffff";
      context.textAlign = "center";
      let fittedSize = fontSize;
      context.font = `${fontWeight} ${fittedSize}px Segoe UI, Arial, sans-serif`;
      while (
        context.measureText(label).width > canvas.width - 96 &&
        fittedSize > 16
      ) {
        fittedSize -= 1;
        context.font = `${fontWeight} ${fittedSize}px Segoe UI, Arial, sans-serif`;
      }
      context.fillText(label, canvas.width / 2, y);
    };
    drawFooter("LT1 Islamiyah", 1082, 700, 34);
    drawFooter(`Regu ${team.name}`, 1124, 500, 24);
    setCalendarImage(canvas.toDataURL("image/png"));
  }, [
    calendarMonthLabel,
    monthDates,
    monthDatesWithLogs,
    monthLogs.length,
    notify,
    showCalendarImage,
    team,
    today,
  ]);

  const submitTrainingLog = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!team) return;
    if (!evidenceFile) {
      notify("Pilih foto bukti latihan terlebih dahulu.", true);
      return;
    }
    if (
      !TRAINING_EVIDENCE_MIME_TYPES.some((type) => type === evidenceFile.type)
    ) {
      notify("Pilih foto berformat JPG, PNG, atau WebP.", true);
      return;
    }
    if (evidenceFile.size > TRAINING_EVIDENCE_MAX_BYTES) {
      notify("Ukuran foto maksimal 10 MB.", true);
      return;
    }
    setSaving(true);
    try {
      await createTrainingLog(team.id, evidenceFile);
      setEvidenceFile(null);
      if (evidenceInputRef.current) evidenceInputRef.current.value = "";
      notify("Catatan latihan berhasil disimpan.");
    } catch (error) {
      console.error("Gagal menyimpan catatan latihan.", error);
      notify(
        error instanceof Error ? error.message : "Catatan latihan gagal disimpan.",
        true,
      );
    } finally {
      setSaving(false);
    }
  };

  const downloadCalendar = () => {
    if (!calendarImage || !team) return;
    const anchor = document.createElement("a");
    anchor.href = calendarImage;
    anchor.download = `kalender-latihan-${team.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-${weekStart}.png`;
    anchor.click();
  };

  return (
    <>
      <PageHeading
        title={team ? `Latihan Regu ${team.name}` : "Latihan regu"}
        description="Kalender latihan pekan ini dan catatan bukti kegiatan regu."
      />
      {!team ? (
        <div className="empty-state panel">
          <CalendarDays aria-hidden="true" />
          <strong>Regu belum ditetapkan</strong>
          <p>
            {profile?.role === "pendamping_regu"
              ? "Minta operator menugaskan akun pendamping ke regu."
              : "Akun peserta belum dipetakan ke regu oleh operator."}
          </p>
        </div>
      ) : (
        <>
          <section className="panel panel-pad training-calendar-section">
            <div className="training-calendar-heading">
              <div>
                <h2>{calendarMonthLabel}</h2>
                <p>
                  Regu {team.name} · {formatTrainingDate(weekDates[0])} –{" "}
                  {formatTrainingDate(weekDates[6])}
                </p>
              </div>
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={() => {
                  setCalendarImage("");
                  setShowCalendarImage(true);
                }}
              >
                <Download aria-hidden="true" />
                Unduh
              </button>
            </div>
            <div className="training-calendar-summary">
              <div>
                <span>Hari latihan</span>
                <strong>{datesWithLogs.size}</strong>
              </div>
              <div>
                <span>Catatan pekan ini</span>
                <strong>{weekLogs.length}</strong>
              </div>
            </div>
            <div
              className="training-calendar"
              role="group"
              aria-label="Kalender latihan pekan ini"
            >
              {weekDates.map((date) => {
                const hasLog = datesWithLogs.has(date);
                const isToday = date === today;
                return (
                  <button
                    className={`training-day${isToday ? " is-today" : ""}${hasLog ? " has-log" : ""}${selectedDate === date ? " is-selected" : ""}`}
                    key={date}
                    type="button"
                    aria-label={`${dateLabels.format(new Date(`${date}T12:00:00+07:00`))}, ${formatTrainingDate(date)}${hasLog ? ", ada catatan latihan" : ", belum ada catatan latihan"}. Buka kalender PNG.`}
                    onClick={() => {
                      setSelectedDate(date);
                      setCalendarImage("");
                      setShowCalendarImage(true);
                    }}
                  >
                    <span className="training-day-weekday">
                      {dateLabels.format(new Date(`${date}T12:00:00+07:00`))}
                    </span>
                    <strong className="training-day-date">
                      {Number(date.slice(8))}
                    </strong>
                    <span
                      className={`training-day-status${hasLog ? " has-log" : ""}`}
                      aria-hidden="true"
                    >
                      {hasLog ? <Check /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="training-calendar-hint">
              Pilih tanggal untuk membuka rekap bulanan dan mengunduhnya sebagai PNG.
            </p>
          </section>

          {profile?.role === "pendamping_regu" ? (
            <section className="panel panel-pad training-entry">
              <SectionHeading
                title="Catat latihan"
                detail={
                  hasLogToday
                    ? "Aktivitas hari ini sudah tercatat. Pencatatan dibuka kembali pukul 00.00 WIB."
                    : "Tanggal mengikuti hari pengisian. Satu aktivitas dapat dicatat per hari."
                }
              />
              <form className="form-row training-entry-form" onSubmit={(event) => void submitTrainingLog(event)}>
                <label>
                  <span className="field-label">Tanggal pengisian</span>
                  <input
                    className="field"
                    readOnly
                    value={formatTrainingDate(today, "full")}
                    aria-label="Tanggal pengisian latihan"
                  />
                </label>
                <label>
                  <span className="field-label">Foto bukti latihan</span>
                  <input
                    className="field"
                    ref={evidenceInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={hasLogToday}
                    onChange={(event) =>
                      setEvidenceFile(event.target.files?.[0] ?? null)
                    }
                    required
                  />
                </label>
                <button
                  className="button"
                  type="submit"
                  disabled={saving || !isConnected || hasLogToday}
                >
                  {saving ? "Menyimpan…" : "Simpan catatan"}
                </button>
              </form>
              <p className="field-hint">
                JPG, PNG, atau WebP · maksimal 10 MB. Foto hanya dapat dibuka oleh regu terkait dan operator.
              </p>
              {evidencePreviewUrl ? (
                <div className="training-evidence-preview">
                  <Image
                    src={evidencePreviewUrl}
                    alt="Pratinjau foto bukti latihan"
                    width={640}
                    height={480}
                    unoptimized
                  />
                </div>
              ) : null}
            </section>
          ) : (
            <div className="notice training-read-only" role="note">
              <LockKeyhole aria-hidden="true" />
              <p>Anda dapat melihat catatan latihan regu ini. Pengisian hanya tersedia bagi pendamping regu.</p>
            </div>
          )}

          <section className="panel panel-pad training-log-list">
            <SectionHeading
              title="Catatan latihan"
              detail={`${teamLogs.length} catatan · tanda centang pada kalender menunjukkan hari latihan tercatat.`}
            />
            {teamLogs.length ? (
              <div className="activity-list">
                {teamLogs.map((log) => (
                  <div className="activity-row training-log-row" key={log.id}>
                    <span className="activity-copy">
                      <strong>{formatTrainingDate(log.trainingDate, "full")}</strong>
                      <span>Diisi pukul {formatTrainingTime(log.createdAt)} WIB</span>
                    </span>
                    <div className="training-log-actions">
                      {log.evidencePath && log.evidenceUrl ? (
                        <a
                          className="training-evidence-link"
                          href={log.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Image
                            src={log.evidenceUrl}
                            alt={`Foto bukti latihan ${formatTrainingDate(log.trainingDate)}`}
                            width={640}
                            height={480}
                            unoptimized
                          />
                        </a>
                      ) : log.evidenceUrl ? (
                        <a
                          className="button button-secondary button-small"
                          href={log.evidenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink aria-hidden="true" />
                          Buka tautan bukti
                        </a>
                      ) : log.evidenceDeletedAt ? (
                        <span className="field-hint">Foto dihapus setelah konfirmasi.</span>
                      ) : log.evidencePath ? (
                        <span className="field-hint">{log.evidenceUrlError ?? "Foto belum dapat ditampilkan."}</span>
                      ) : null}
                      {log.confirmedAt ? (
                        <span className="status-pill is-approved">
                          <CheckCircle2 aria-hidden="true" />
                          Terkonfirmasi
                        </span>
                      ) : (
                        <span className="status-pill is-pending">Menunggu konfirmasi</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Activity aria-hidden="true" />
                <strong>Belum ada catatan latihan</strong>
                <p>Catatan yang dikirim pendamping akan tampil di sini.</p>
              </div>
            )}
          </section>
        </>
      )}

      <canvas
        className="training-calendar-canvas"
        ref={canvasRef}
        width={920}
        height={1180}
        aria-hidden="true"
      />
      {showCalendarImage ? (
        <div
          className="training-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowCalendarImage(false);
          }}
        >
          <section
            className="training-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="training-calendar-dialog-title"
          >
            <div className="training-dialog-grip" aria-hidden="true" />
            <div className="training-dialog-heading">
              <div>
                <h2 id="training-calendar-dialog-title">{calendarMonthLabel}</h2>
                <p>Rekap latihan Regu {team?.name}</p>
              </div>
              <button
                className="button button-secondary button-small training-calendar-download"
                type="button"
                disabled={!calendarImage}
                onClick={downloadCalendar}
              >
                <Download aria-hidden="true" />
                Unduh PNG
              </button>
            </div>
            <div className="training-calendar-summary training-dialog-summary">
              <div>
                <span>Hari latihan bulan ini</span>
                <strong>{monthDatesWithLogs.size}</strong>
              </div>
              <div>
                <span>Aktivitas tercatat</span>
                <strong>{monthLogs.length}</strong>
              </div>
            </div>
            {calendarImage ? (
              <Image
                className="training-calendar-preview"
                src={calendarImage}
                alt={`Rekap latihan bulan ${calendarMonthLabel} untuk Regu ${team?.name}`}
                width={920}
                height={1180}
                unoptimized
              />
            ) : (
              <p className="inline-note" role="status">
                Menyiapkan rekap PNG…
              </p>
            )}
            <div className="training-dialog-actions">
              <button
                className="button button-secondary"
                type="button"
                ref={closeCalendarButtonRef}
                onClick={() => setShowCalendarImage(false)}
              >
                Tutup
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

function TrainingTeamChart({
  teams,
  logs,
  title = "Progres latihan antar regu",
  detail = "Perbandingan jumlah laporan dan porsinya dari total latihan seluruh regu, termasuk yang menunggu konfirmasi.",
}: {
  teams: Team[];
  logs: TrainingLog[];
  title?: string;
  detail?: string;
}) {
  const teamTrainingCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of logs) {
      counts.set(log.teamId, (counts.get(log.teamId) ?? 0) + 1);
    }
    return teams
      .map((team) => ({ team, count: counts.get(team.id) ?? 0 }))
      .sort((left, right) => right.count - left.count);
  }, [logs, teams]);
  const totalTeamTrainingCount = teamTrainingCounts.reduce(
    (total, { count }) => total + count,
    0,
  );
  const chartColors = ["#f05a24", "#167d5a", "#3778c2", "#b04e91", "#d1a326"];
  const [hoveredTeamId, setHoveredTeamId] = React.useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = React.useState<string | null>(null);
  let nextAngle = -90;
  const pieSlices = teamTrainingCounts.flatMap(({ team, count }, index) => {
    if (!totalTeamTrainingCount || !count) return [];

    const startAngle = nextAngle;
    const sliceAngle = (count / totalTeamTrainingCount) * 360;
    nextAngle += sliceAngle;
    const startX = 100 + 90 * Math.cos((startAngle * Math.PI) / 180);
    const startY = 100 + 90 * Math.sin((startAngle * Math.PI) / 180);
    const endX = 100 + 90 * Math.cos((nextAngle * Math.PI) / 180);
    const endY = 100 + 90 * Math.sin((nextAngle * Math.PI) / 180);
    const path =
      sliceAngle >= 360
        ? "M 100 10 A 90 90 0 1 1 100 190 A 90 90 0 1 1 100 10 Z"
        : `M 100 100 L ${startX} ${startY} A 90 90 0 ${
            sliceAngle > 180 ? 1 : 0
          } 1 ${endX} ${endY} Z`;

    return [
      {
        team,
        count,
        color: chartColors[index % chartColors.length],
        path,
        index,
      },
    ];
  });
  const activeTeamId = hoveredTeamId ?? selectedTeamId;
  const activeTeam = teamTrainingCounts.find(
    ({ team }) => team.id === activeTeamId,
  );
  const percentage = (count: number) =>
    totalTeamTrainingCount
      ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(
          (count / totalTeamTrainingCount) * 100,
        )
      : "0";

  return (
    <section className="panel panel-pad training-team-summary">
      <SectionHeading
        title={title}
        detail={detail}
        action={<span className="role-chip">{totalTeamTrainingCount} latihan tercatat</span>}
      />
      {teamTrainingCounts.length ? (
        <div className="training-pie-layout">
          <div className="training-pie-chart-wrap">
            <svg
              className="training-pie-chart"
              viewBox="0 0 200 200"
              role="group"
              aria-label={`Diagram pie progres latihan ${teamTrainingCounts
                .map(({ team, count }) => `Regu ${team.name} ${count} laporan`)
                .join(", ")}`}
            >
              {pieSlices.length ? (
                pieSlices.map(({ team, count, color, path, index }) => (
                  <path
                    className={`training-pie-slice${
                      activeTeamId === team.id ? " is-active" : ""
                    }`}
                    key={team.id}
                    d={path}
                    fill={color}
                    role="button"
                    tabIndex={0}
                    aria-label={`Regu ${team.name}, ${count} latihan, ${percentage(
                      count,
                    )}%`}
                    aria-pressed={selectedTeamId === team.id}
                    style={{ animationDelay: `${index * 45}ms` }}
                    onPointerEnter={() => setHoveredTeamId(team.id)}
                    onPointerLeave={() => setHoveredTeamId(null)}
                    onFocus={() => setHoveredTeamId(team.id)}
                    onBlur={() => setHoveredTeamId(null)}
                    onClick={() => setSelectedTeamId(team.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedTeamId(team.id);
                      }
                    }}
                  />
                ))
              ) : (
                <circle cx="100" cy="100" r="90" fill="var(--surface-active)" />
              )}
            </svg>
            <div className="training-pie-tooltip" aria-live="polite">
              {activeTeam ? (
                <>
                  <strong>Regu {activeTeam.team.name}</strong>
                  <span>{activeTeam.count} latihan</span>
                </>
              ) : (
                <span>Arahkan atau pilih irisan</span>
              )}
            </div>
          </div>
          <ul className="training-pie-legend" aria-label="Progres latihan tiap regu">
            {teamTrainingCounts.map(({ team, count }, index) => (
              <li className="training-pie-legend-row" key={team.id}>
                <span
                  className="training-pie-swatch"
                  style={{ backgroundColor: chartColors[index % chartColors.length] }}
                  aria-hidden="true"
                />
                <span className="training-pie-team">Regu {team.name}</span>
                <strong>{count} latihan</strong>
                <span className="training-pie-percentage">{percentage(count)}%</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="empty-state">
          <strong>Data regu belum tersedia</strong>
          <p>Jumlah latihan akan muncul setelah data regu dimuat.</p>
        </div>
      )}
    </section>
  );
}

function TrainingReports({ notify }: { notify: Notify }) {
  const {
    data,
    confirmTrainingLog,
    deleteTrainingLogEvidence,
    dataRefreshError,
  } = useWorkspace();
  const [today, setToday] = React.useState(() => jakartaDate());
  const [period, setPeriod] = React.useState<TrainingReportPeriod>("daily");
  const [historyDate, setHistoryDate] = React.useState(() => jakartaDate());
  const [confirmingId, setConfirmingId] = React.useState<string | null>(null);
  const previousToday = React.useRef(today);
  React.useEffect(() => {
    const intervalId = window.setInterval(() => setToday(jakartaDate()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);
  React.useEffect(() => {
    if (historyDate === previousToday.current) setHistoryDate(today);
    previousToday.current = today;
  }, [historyDate, today]);
  const historyDates = Array.from({ length: 7 }, (_, index) =>
    addDateDays(today, -index),
  );

  const historyLogs = historyDate
    ? data.trainingLogs
        .filter((log) => log.trainingDate === historyDate)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    : [];
  const range = reportDateRange(period, today);
  const exportLogs = data.trainingLogs
    .filter(
      (log) =>
        log.confirmedAt !== null &&
        log.trainingDate >= range.start &&
        log.trainingDate <= range.end,
    )
    .sort((left, right) => {
      const dateOrder = left.trainingDate.localeCompare(right.trainingDate);
      return dateOrder || left.createdAt.localeCompare(right.createdAt);
    });
  const downloadReport = () => {
    const workbook = createTrainingReportWorkbook(exportLogs, data.teams, range.label);
    const file = new Blob([`\uFEFF${workbook}`], {
      type: "application/vnd.ms-excel;charset=utf-8",
    });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `laporan-latihan-${period}-${range.start}.xls`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`Laporan ${period} berisi ${exportLogs.length} catatan terkonfirmasi.`);
  };

  const confirmLog = async (log: TrainingLog) => {
    setConfirmingId(log.id);
    try {
      const cleanupError = await confirmTrainingLog(log.id);
      if (cleanupError) {
        console.error("Foto latihan belum berhasil dihapus setelah konfirmasi.", cleanupError);
        notify("Latihan terkonfirmasi, tetapi fotonya belum terhapus. Coba hapus ulang.", true);
        return;
      }
      notify(`Latihan Regu ${data.teams.find((team) => team.id === log.teamId)?.name ?? ""} terkonfirmasi.`);
    } catch (error) {
      console.error("Gagal mengonfirmasi laporan latihan.", error);
      notify("Konfirmasi gagal disimpan. Muat ulang data dan coba lagi.", true);
    } finally {
      setConfirmingId(null);
    }
  };

  const retryEvidenceDeletion = async (log: TrainingLog) => {
    setConfirmingId(log.id);
    try {
      await deleteTrainingLogEvidence(log.id);
      notify("Foto bukti latihan berhasil dihapus.");
    } catch (error) {
      console.error("Gagal menghapus ulang foto latihan.", error);
      notify("Foto belum dapat dihapus. Periksa koneksi lalu coba lagi.", true);
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <>
      <PageHeading
        title="Pengawasan latihan"
        description="Tinjau riwayat latihan, konfirmasi laporan, dan unduh rekap yang telah dikonfirmasi."
      />
      {dataRefreshError ? (
        <div className="notice" role="alert">
          <CircleHelp aria-hidden="true" />
          <p>{dataRefreshError}</p>
        </div>
      ) : null}
      <TrainingTeamChart teams={data.teams} logs={data.trainingLogs} />
      <section className="panel panel-pad training-history">
        <SectionHeading
          title="Riwayat latihan"
          detail={`Catatan latihan ${formatTrainingDate(historyDate, "full")}.`}
          action={<span className="role-chip">{historyLogs.length} laporan</span>}
        />
        <div className="training-history-controls">
          <div
            className="training-history-date-options"
            role="group"
            aria-label="Pilih tanggal riwayat latihan"
          >
            {historyDates.map((date, index) => {
              const label =
                index === 0
                  ? "Hari ini"
                  : index === 1
                    ? "Kemarin"
                    : formatTrainingDate(date, "long");
              const logCount = data.trainingLogs.filter(
                (log) => log.trainingDate === date,
              ).length;
              return (
                <button
                  className={`button button-secondary button-small training-history-date${historyDate === date ? " is-selected" : ""}`}
                  key={date}
                  type="button"
                  aria-label={`${label}, ${logCount} laporan`}
                  aria-pressed={historyDate === date}
                  onClick={() => setHistoryDate(date)}
                >
                  <span>{label}</span>
                  <strong>{logCount}</strong>
                </button>
              );
            })}
          </div>
          <label className="training-history-custom-date">
            <span className="field-label">Tanggal lainnya</span>
            <input
              className="field"
              type="date"
              value={historyDate}
              max={today}
              onChange={(event) => setHistoryDate(event.target.value)}
            />
          </label>
          <p className="training-history-summary">
            {historyLogs.length
              ? `${historyLogs.length} laporan dari seluruh regu`
              : "Belum ada laporan pada tanggal ini"}
          </p>
        </div>
        {historyLogs.length ? (
          <div className="table-scroll">
            <table
              className="data-table training-report-table training-history-table"
              role="table"
              aria-label="Riwayat latihan pada tanggal yang dipilih"
            >
              <thead className="sr-only" role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">
                    Regu
                  </th>
                  <th scope="col" role="columnheader">
                    Pendamping
                  </th>
                  <th scope="col" role="columnheader">
                    Pukul
                  </th>
                  <th scope="col" role="columnheader">
                    Bukti latihan
                  </th>
                  <th scope="col" role="columnheader">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {historyLogs.map((log) => {
                  const logTeam = data.teams.find((team) => team.id === log.teamId);
                  const companion = data.companions.find(
                    (person) => person.id === log.createdBy,
                  );
                  return (
                    <tr key={log.id} role="row">
                      <td data-label="Regu" role="cell">
                        <span className="table-primary">
                          Regu {logTeam?.name ?? "Tidak diketahui"}
                        </span>
                      </td>
                      <td data-label="Pendamping" role="cell">
                        {companion?.name ?? "Tidak diketahui"}
                      </td>
                      <td data-label="Pukul" role="cell">
                        {formatTrainingTime(log.createdAt)} WIB
                      </td>
                      <td data-label="Bukti latihan" role="cell">
                        {log.evidencePath && log.evidenceUrl ? (
                          <a
                            className="training-evidence-link"
                            href={log.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Image
                              src={log.evidenceUrl}
                              alt={`Foto bukti latihan Regu ${logTeam?.name ?? ""}`}
                              width={640}
                              height={480}
                              unoptimized
                            />
                          </a>
                        ) : log.evidenceUrl ? (
                          <a
                            className="text-link"
                            href={log.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Buka tautan <ExternalLink aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="field-hint">
                            {log.evidenceDeletedAt
                              ? "Foto sudah dihapus"
                              : log.evidenceUrlError ?? "Tidak ada bukti"}
                          </span>
                        )}
                      </td>
                      <td data-label="Status" role="cell">
                        {log.confirmedAt ? (
                          <div className="training-confirmation-status">
                            <span className="status-pill is-approved">
                              <CheckCircle2 aria-hidden="true" />
                              Terkonfirmasi
                            </span>
                            {log.evidencePath && !log.evidenceDeletedAt ? (
                              <button
                                className="button button-secondary button-small"
                                type="button"
                                disabled={confirmingId !== null}
                                onClick={() => void retryEvidenceDeletion(log)}
                              >
                                {confirmingId === log.id
                                  ? "Menghapus…"
                                  : "Coba hapus foto"}
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <div className="training-confirmation-status">
                            <span className="status-pill is-pending">
                              <Clock3 aria-hidden="true" />
                              Menunggu konfirmasi
                            </span>
                            <button
                              className="button button-small"
                              type="button"
                              disabled={confirmingId !== null}
                              onClick={() => void confirmLog(log)}
                            >
                              {confirmingId === log.id
                                ? "Menyimpan…"
                                : "Konfirmasi"}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Activity aria-hidden="true" />
            <strong>Belum ada laporan pada tanggal ini</strong>
            <p>Tidak ada catatan latihan pendamping untuk tanggal yang dipilih.</p>
          </div>
        )}
      </section>

      <section className="panel panel-pad training-report-download">
        <SectionHeading
          title="Unduh laporan terkonfirmasi"
          detail="Berkas XLS hanya berisi latihan yang sudah dikonfirmasi operator."
        />
        <div className="training-export-controls">
          <label>
            <span className="field-label">Periode laporan</span>
            <select
              className="field"
              value={period}
              onChange={(event) => setPeriod(event.target.value as TrainingReportPeriod)}
            >
              <option value="daily">Harian · hari ini</option>
              <option value="weekly">Mingguan · Senin–Minggu</option>
              <option value="monthly">Bulanan · bulan ini</option>
            </select>
          </label>
          <p className="training-export-summary">
            {range.label} · {exportLogs.length} catatan terkonfirmasi
          </p>
          <button className="button" type="button" onClick={downloadReport}>
            <Download aria-hidden="true" />
            Unduh XLS
          </button>
        </div>
        {!exportLogs.length ? (
          <p className="field-hint">Belum ada catatan terkonfirmasi pada periode ini. Berkas hanya akan memuat judul kolom.</p>
        ) : null}
      </section>
    </>
  );
}

function OperatorDashboard() {
  const { data } = useWorkspace();
  const pending = data.scores.filter((score) => score.status === "pending_review");
  const needsRevision = data.scores.filter(
    (score) => score.status === "revision_needed",
  ).length;
  const reviewQueue = pending.slice(0, 4);
  const stats = [
    {
      label: "Peserta terdaftar",
      value: data.participants.length,
      detail: `di ${data.teams.length} regu`,
    },
    { label: "Regu terdaftar", value: data.teams.length, detail: "putra dan putri" },
    { label: "Mata lomba", value: data.competitions.length, detail: "semua pos aktif" },
    {
      label: "Menunggu tinjauan",
      value: pending.length,
      detail: needsRevision ? `${needsRevision} perlu revisi` : "butuh keputusan operator",
    },
  ];

  return (
    <>
      <DashboardGreeting
        fallbackName="Operator"
        description="Pantau kehadiran peserta, kesiapan lomba, dan nilai yang masuk."
        actions={
          <Link className="button" href="/operator/scores">
            <ClipboardCheck aria-hidden="true" />
            Tinjau nilai
          </Link>
        }
      />
      <div className="stats-grid" aria-label="Statistik kegiatan">
        {stats.map((stat) => (
          <div className="stat-cell" key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <small>{stat.detail}</small>
          </div>
        ))}
      </div>
      <CampAttendanceDashboardSummary />
      <div className="content-grid">
        <section className="panel panel-pad">
          <SectionHeading
            title="Nilai menunggu tinjauan"
            detail={`${pending.length} nilai menunggu keputusan operator.`}
            action={
              <Link className="text-link" href="/operator/scores">
                Buka antrean <ChevronRight aria-hidden="true" />
              </Link>
            }
          />
          {reviewQueue.length > 0 ? (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Regu & pangkalan</th>
                    <th>Mata lomba</th>
                    <th>Juri</th>
                    <th className="numeric">Akumulasi juri</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reviewQueue.map((score) => {
                    const team = getTeam(data, score.teamId);
                    const competition = getCompetition(data, score.competitionId);
                    return (
                      <tr key={score.id}>
                        <td>
                          <span className="table-primary">{team?.name ?? "Regu"}</span>
                          <span className="table-secondary">{team?.category}</span>
                        </td>
                        <td>{competition?.title ?? "Mata lomba"}</td>
                        <td>{score.judgeName || "Juri"}</td>
                        <td className="numeric">{score.score ?? "—"}</td>
                        <td>
                          <StatusPill status={score.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <CheckCircle2 aria-hidden="true" />
              <strong>Antrean tinjauan kosong</strong>
              <p>Nilai baru dari juri akan muncul di sini.</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function RoleWorkspaceDashboard({
  role,
}: {
  role: "juri" | "panitia" | "pendamping_regu";
}) {
  const dashboardCopy = {
    juri: {
      description: "Buka penugasan dan lanjutkan penilaian mata lomba.",
      fallbackName: "Juri",
    },
    panitia: {
      description: "Tandai kehadiran regu dan kelola sesi pos kegiatan.",
      fallbackName: "Panitia",
    },
    pendamping_regu: {
      description: "Kelola peserta regu dan masukkan kode sesi untuk memulai CBT.",
      fallbackName: "Pendamping",
    },
  }[role];

  return (
    <>
      <DashboardGreeting
        fallbackName={dashboardCopy.fallbackName}
        description={dashboardCopy.description}
      />
      {role === "panitia" ? <CampAttendanceDashboardSummary /> : null}
    </>
  );
}

function CompanionRegistration({ notify }: { notify: Notify }) {
  const {
    data,
    isConnected,
    profile,
    refreshWorkspace,
  } = useWorkspace();
  const [fullName, setFullName] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [credentials, setCredentials] = React.useState<
    Array<{ fullName: string; loginId: string; password: string }>
  >([]);
  const team = data.teams.find(
    (item) => item.pendampingId === profile?.id,
  );
  const participants = data.participants.filter(
    (participant) => participant.teamId === team?.id,
  );
  const school = data.schools.find((item) => item.id === profile?.school_id);

  const registerParticipant = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setCreating(true);
    try {
      const response = await fetch("/api/pendamping/participants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName }),
      });
      const payload: unknown = await response.json();
      if (!isJsonRecord(payload)) {
        throw new Error("Respons pendaftaran peserta tidak valid.");
      }
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string"
            ? payload.error
            : "Akun peserta gagal dibuat.",
        );
      }
      if (
        typeof payload.fullName !== "string" ||
        typeof payload.loginId !== "string" ||
        typeof payload.temporaryPassword !== "string"
      ) {
        throw new Error("Server tidak mengembalikan kredensial akun yang valid.");
      }
      const { fullName: registeredName, loginId, temporaryPassword } = payload;
      setCredentials((current) => [
        {
          fullName: registeredName,
          loginId,
          password: temporaryPassword,
        },
        ...current,
      ]);
      setFullName("");
      try {
        await refreshWorkspace();
      } catch (error) {
        console.error("Akun dibuat, tetapi data regu gagal disegarkan.", error);
        notify("Akun dibuat, tetapi daftar peserta gagal disegarkan.", true);
        return;
      }
      notify("Akun peserta dibuat. Bagikan kredensial secara privat.");
    } catch (error) {
      console.error("Gagal mendaftarkan peserta pendamping.", error);
      notify(
        error instanceof Error ? error.message : "Akun peserta gagal dibuat.",
        true,
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Pendaftaran peserta"
        description="Daftarkan peserta ke regu yang ditugaskan kepada Anda. Akun dibuat khusus untuk regu tersebut."
      />
      {!isConnected ? (
        <div className="notice" role="note">
          <CircleHelp aria-hidden="true" />
          <p>Pendaftaran tersedia setelah aplikasi terhubung ke Supabase.</p>
        </div>
      ) : !team ? (
        <div className="notice" role="status">
          <CircleHelp aria-hidden="true" />
          <p>
            Belum ada regu yang ditugaskan. Hubungi Operator untuk menetapkan
            satu regu dan pangkalan pada akun Anda.
          </p>
        </div>
      ) : (
        <>
          <section className="panel panel-pad">
            <SectionHeading
              title={`${team.name} · ${team.category}`}
              detail={`Pangkalan: ${school?.name ?? "Belum ditetapkan"}. ${participants.length} peserta terdaftar.`}
            />
            <form className="school-fields" onSubmit={registerParticipant}>
              <label>
                <span className="field-label">Nama lengkap peserta</span>
                <input
                  className="field"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  minLength={1}
                  maxLength={150}
                  required
                />
              </label>
              <button
                className="button button-small"
                type="submit"
                disabled={
                  creating ||
                  !fullName.trim() ||
                  !profile?.school_id
                }
              >
                {creating ? "Membuat akun…" : "Daftarkan peserta"}
              </button>
            </form>
            {!profile?.school_id ? (
              <p className="field-hint" role="alert">
                Akun pendamping belum memiliki pangkalan. Minta Operator
                memperbarui data akun sebelum mendaftarkan peserta.
              </p>
            ) : null}
          </section>

          {credentials.length ? (
            <section className="panel panel-pad" style={{ marginTop: 18 }}>
              <SectionHeading
                title="Kredensial peserta baru"
                detail="Simpan dan bagikan secara privat. Kata sandi sementara tidak dapat dilihat kembali setelah meninggalkan halaman."
              />
              <div className="activity-list companion-credentials">
                {credentials.map((credential) => (
                  <div className="activity-row" key={credential.loginId}>
                    <span className="activity-copy">
                      <strong>{credential.fullName}</strong>
                      <span>
                        ID pengguna: <code>{credential.loginId}</code>
                      </span>
                      <span>
                        Kata sandi sementara: <code>{credential.password}</code>
                      </span>
                    </span>
                    </div>
                  ))}
              </div>
            </section>
          ) : null}

          <section className="panel panel-pad" style={{ marginTop: 18 }}>
            <SectionHeading title="Peserta regu" />
            {participants.length ? (
              <div className="activity-list">
                {participants.map((participant) => (
                  <div className="activity-row" key={participant.id}>
                    <span className="activity-copy">
                      <strong>{participant.name}</strong>
                      <span>{participant.isPinru ? "Pinru" : "Peserta"}</span>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Users aria-hidden="true" />
                <strong>Belum ada peserta</strong>
              </div>
            )}
          </section>

        </>
      )}
    </>
  );
}

function CompanionCompetitionRoster({ notify }: { notify: Notify }) {
  const { data, isConnected, profile, setCompetitionRoster } = useWorkspace();
  const [rosterDrafts, setRosterDrafts] = React.useState<
    Record<string, string[]>
  >({});
  const [savingRosterId, setSavingRosterId] = React.useState("");
  const team = data.teams.find((item) => item.pendampingId === profile?.id);
  const participants = data.participants.filter(
    (participant) => participant.teamId === team?.id,
  );

  const saveRoster = async (
    competitionId: string,
    participantIds: string[],
  ) => {
    if (!team) return;
    setSavingRosterId(competitionId);
    try {
      await setCompetitionRoster(competitionId, team.id, participantIds);
      setRosterDrafts((drafts) => ({
        ...drafts,
        [competitionId]: participantIds,
      }));
      notify("Plotting peserta lomba berhasil disimpan.");
    } catch (error) {
      console.error("Gagal menyimpan plotting peserta lomba.", error);
      notify(
        error instanceof Error
          ? error.message
          : "Plotting peserta lomba gagal disimpan.",
        true,
      );
    } finally {
      setSavingRosterId("");
    }
  };

  return (
    <>
      <PageHeading
        title="Plotting lomba"
        description="Tentukan peserta regu yang akan mengikuti setiap mata lomba. Plotting dikunci setelah Panitia memulai sesi."
      />
      {!isConnected ? (
        <div className="notice" role="note">
          <CircleHelp aria-hidden="true" />
          <p>Plotting peserta tersedia setelah aplikasi terhubung ke Supabase.</p>
        </div>
      ) : !team ? (
        <div className="notice" role="status">
          <CircleHelp aria-hidden="true" />
          <p>
            Belum ada regu yang ditugaskan. Hubungi Operator untuk menetapkan
            satu regu pada akun Anda.
          </p>
        </div>
      ) : (
        <section className="panel panel-pad">
          <SectionHeading
            title={`${team.name} · ${team.category}`}
            detail={`${participants.length} peserta tersedia untuk diplot`}
          />
          <div className="competition-list">
            {data.competitions.map((competition) => {
              const eligibleParticipants = participants.filter(
                (participant) =>
                  !competition.pinruOnly || participant.isPinru,
              );
              const assignedIds =
                rosterDrafts[competition.id] ??
                data.competitionParticipants
                  .filter(
                    (entry) =>
                      entry.competitionId === competition.id &&
                      entry.teamId === team.id,
                  )
                  .map((entry) => entry.userId);
              const sessionExists = data.competitionSessions.some(
                (competitionSession) =>
                  competitionSession.competitionId === competition.id,
              );
              const complete =
                assignedIds.length === competition.participantsPerTeam;

              return (
                <article className="competition-item" key={competition.id}>
                  <div className="competition-item-summary">
                    <div className="activity-copy">
                      <strong>{competition.title}</strong>
                      <span>
                        {assignedIds.length}/{competition.participantsPerTeam}{" "}
                        peserta
                        {competition.pinruOnly ? " · Pinru wajib" : ""}
                      </span>
                    </div>
                    <span
                      className={`status-pill${sessionExists ? " is-approved" : ""}`}
                    >
                      {sessionExists ? "Plotting dikunci" : "Belum dimulai"}
                    </span>
                  </div>
                  <fieldset
                    className="form-stack"
                    disabled={sessionExists || !isConnected}
                  >
                    <legend className="field-label">
                      Peserta yang ditugaskan
                    </legend>
                    {eligibleParticipants.length ? (
                      eligibleParticipants.map((participant) => (
                        <label className="activity-row" key={participant.id}>
                          <span className="activity-copy">
                            <strong>{participant.name}</strong>
                            <span>
                              {participant.isPinru ? "Pinru" : "Anggota regu"}
                            </span>
                          </span>
                          <input
                            type="checkbox"
                            checked={assignedIds.includes(participant.id)}
                            onChange={(event) =>
                              setRosterDrafts((drafts) => ({
                                ...drafts,
                                [competition.id]: event.target.checked
                                  ? [...assignedIds, participant.id]
                                  : assignedIds.filter(
                                      (id) => id !== participant.id,
                                    ),
                              }))
                            }
                          />
                        </label>
                      ))
                    ) : (
                      <p className="field-hint">
                        {competition.pinruOnly
                          ? "Regu ini belum memiliki Pinru. Minta Operator menetapkan Pinru terlebih dahulu."
                          : "Belum ada peserta pada regu ini."}
                      </p>
                    )}
                  </fieldset>
                  <div className="competition-item-actions">
                    <span
                      className={
                        complete ? "status-pill is-approved" : "field-hint"
                      }
                    >
                      {complete
                        ? "Kuota terpenuhi"
                        : `Pilih tepat ${competition.participantsPerTeam} peserta`}
                    </span>
                    <button
                      className="button button-small"
                      type="button"
                      disabled={
                        !isConnected ||
                        sessionExists ||
                        !complete ||
                        savingRosterId === competition.id
                      }
                      onClick={() =>
                        void saveRoster(competition.id, assignedIds)
                      }
                    >
                      {savingRosterId === competition.id
                        ? "Menyimpan…"
                        : "Simpan plotting"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

type ManagedAccount = {
  id: string;
  loginId: string;
  fullName: string;
  role: Role;
  schoolId: string | null;
  teamId: string | null;
  isPinru: boolean;
  isActive: boolean;
  deviceRegistered: boolean;
};

const accountRoleLabels: Record<Role, string> = {
  operator: "Operator",
  panitia: "Panitia",
  juri: "Juri",
  peserta: "Peserta",
  pendamping_regu: "Pendamping regu",
};

function escapeXml(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[<>&'"]/g, (character) => {
      const entities: Record<string, string> = {
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        "'": "&apos;",
        '"': "&quot;",
      };
      return entities[character] ?? character;
    });
}

function createAccountsWorkbook(
  accounts: Array<ManagedAccount & { password: string }>,
  teams: Team[],
) {
  const roles: Role[] = [
    "peserta",
    "pendamping_regu",
    "panitia",
    "juri",
    "operator",
  ];
  const worksheets = roles
    .map((role) => {
      const rows = accounts
        .filter((account) => account.role === role)
        .sort((left, right) => left.fullName.localeCompare(right.fullName))
        .map((account) => {
          const team = teams.find((item) => item.id === account.teamId);
          return [
            account.fullName,
            account.loginId,
            account.password,
            team?.name ?? "",
            account.role === "peserta" ? (account.isPinru ? "Ya" : "Tidak") : "",
          ];
        });
      const tableRows = [
        ["Nama lengkap", "ID pengguna", "Password", "Regu", "Pinru"],
        ...rows,
      ]
        .map(
          (row) =>
            `<Row>${row
              .map(
                (cell) =>
                  `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`,
              )
              .join("")}</Row>`,
        )
        .join("");
      return `<Worksheet ss:Name="${accountRoleLabels[role]}"><Table>${tableRows}</Table></Worksheet>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${worksheets}</Workbook>`;
}

function isManagedAccount(value: unknown): value is ManagedAccount {
  if (!isJsonRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.loginId === "string" &&
    typeof value.fullName === "string" &&
    (value.role === "operator" ||
      value.role === "panitia" ||
      value.role === "juri" ||
      value.role === "peserta" ||
      value.role === "pendamping_regu") &&
    (typeof value.schoolId === "string" || value.schoolId === null) &&
    (typeof value.teamId === "string" || value.teamId === null) &&
    typeof value.isPinru === "boolean" &&
    typeof value.isActive === "boolean" &&
    typeof value.deviceRegistered === "boolean"
  );
}

function isExportedAccount(
  value: unknown,
): value is ManagedAccount & { password: string } {
  return (
    isJsonRecord(value) &&
    typeof value.password === "string" &&
    isManagedAccount(value)
  );
}

function isAccountRole(value: unknown): value is Role {
  return (
    value === "operator" ||
    value === "panitia" ||
    value === "juri" ||
    value === "peserta" ||
    value === "pendamping_regu"
  );
}

function AccountManagement({ notify }: { notify: Notify }) {
  const {
    data,
    isConnected,
    currentUserId,
    refreshWorkspace,
    setTeamPinru,
  } = useWorkspace();
  const [accounts, setAccounts] = React.useState<ManagedAccount[]>([]);
  const [selectedRoles, setSelectedRoles] = React.useState<Record<string, Role>>(
    {},
  );
  const [selectedTeams, setSelectedTeams] = React.useState<
    Record<string, string>
  >({});
  const [loginId, setLoginId] = React.useState("");
  const [fullName, setFullName] = React.useState("");
  const [role, setRole] = React.useState<Role>("peserta");
  const [teamId, setTeamId] = React.useState("");
  const [schoolId, setSchoolId] = React.useState(data.schools[0]?.id ?? "");
  const [isPinru, setIsPinru] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [busyAccountId, setBusyAccountId] = React.useState("");
  const [apiError, setApiError] = React.useState("");
  const [temporaryPassword, setTemporaryPassword] = React.useState("");
  const [exportingAccounts, setExportingAccounts] = React.useState(false);
  const [accountRoleFilter, setAccountRoleFilter] = React.useState<Role | "all">(
    "all",
  );
  const [draftRestored, setDraftRestored] = React.useState(false);
  const accountDraftKey = `lt1:account-create-draft:${currentUserId}`;
  const visibleAccounts =
    accountRoleFilter === "all"
      ? accounts
      : accounts.filter((account) => account.role === accountRoleFilter);

  React.useEffect(() => {
    try {
      const savedDraft = window.sessionStorage.getItem(accountDraftKey);
      if (savedDraft) {
        const draft: unknown = JSON.parse(savedDraft);
        if (isJsonRecord(draft)) {
          if (typeof draft.loginId === "string") setLoginId(draft.loginId);
          if (typeof draft.fullName === "string") setFullName(draft.fullName);
          if (isAccountRole(draft.role)) setRole(draft.role);
          if (typeof draft.teamId === "string") setTeamId(draft.teamId);
          if (typeof draft.schoolId === "string") setSchoolId(draft.schoolId);
          if (typeof draft.isPinru === "boolean") setIsPinru(draft.isPinru);
        }
      }
    } catch (error) {
      console.error("Draf pembuatan akun gagal dipulihkan.", error);
    } finally {
      setDraftRestored(true);
    }
  }, [accountDraftKey]);

  React.useEffect(() => {
    if (!draftRestored) return;
    try {
      if (
        !loginId &&
        !fullName &&
        role === "peserta" &&
        !teamId &&
        !schoolId &&
        !isPinru
      ) {
        window.sessionStorage.removeItem(accountDraftKey);
        return;
      }
      window.sessionStorage.setItem(
        accountDraftKey,
        JSON.stringify({ loginId, fullName, role, teamId, schoolId, isPinru }),
      );
    } catch (error) {
      console.error("Draf pembuatan akun gagal disimpan.", error);
    }
  }, [
    accountDraftKey,
    draftRestored,
    fullName,
    isPinru,
    loginId,
    role,
    schoolId,
    teamId,
  ]);

  const request = async (method: string, body?: Record<string, unknown>) => {
    const response = await fetch("/api/operator/accounts", {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const payload: unknown = await response.json();
    if (!isJsonRecord(payload)) {
      throw new Error("Respons pengelolaan akun tidak valid.");
    }
    if (!response.ok) {
      throw new Error(
        typeof payload.error === "string"
          ? payload.error
          : "Permintaan pengelolaan akun gagal.",
      );
    }
    return payload;
  };

  const refreshAccounts = React.useCallback(async () => {
    setLoading(true);
    setApiError("");
    try {
      const payload = await request("GET");
      if (!Array.isArray(payload.accounts) || !payload.accounts.every(isManagedAccount)) {
        throw new Error("Data akun dari server tidak sesuai format.");
      }
      setAccounts(payload.accounts);
      setSelectedRoles(
        Object.fromEntries(
          payload.accounts.map((account) => [account.id, account.role]),
        ),
      );
      setSelectedTeams(
        Object.fromEntries(
          payload.accounts.map((account) => [account.id, account.teamId ?? ""]),
        ),
      );
    } catch (error) {
      console.error("Gagal memuat daftar akun.", error);
      setApiError(
        error instanceof Error ? error.message : "Daftar akun gagal dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (isConnected) void refreshAccounts();
  }, [isConnected, refreshAccounts]);

  React.useEffect(() => {
    if (!schoolId && data.schools.length) setSchoolId(data.schools[0].id);
  }, [data.schools, schoolId]);

  const downloadAccounts = async () => {
    if (
      !window.confirm(
        "Untuk mengunduh XLS, password semua akun terdaftar akan direset dan diganti. Password lama tidak dapat dipulihkan. Pastikan file dapat disimpan dengan aman setelah diunduh. Lanjutkan?",
      )
    ) {
      return;
    }

    setExportingAccounts(true);
    try {
      const payload = await request("POST", {
        action: "export-passwords",
        confirmation: "reset-all-passwords",
      });
      if (
        !Array.isArray(payload.accounts) ||
        !payload.accounts.every(isExportedAccount) ||
        !Array.isArray(payload.failedUserIds) ||
        !payload.failedUserIds.every(
          (userId): userId is string => typeof userId === "string",
        )
      ) {
        throw new Error("Respons ekspor akun tidak valid.");
      }

      const exportedAccounts = payload.accounts;
      if (!exportedAccounts.length) {
        throw new Error(
          "Tidak ada password akun yang berhasil direset. File XLS tidak dibuat.",
        );
      }

      const workbook = createAccountsWorkbook(exportedAccounts, data.teams);
      const file = new Blob([workbook], {
        type: "application/vnd.ms-excel;charset=utf-8",
      });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `akun-terdaftar-${new Date().toISOString().slice(0, 10)}.xls`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      const failedCount = payload.failedUserIds.length;
      if (failedCount) {
        notify(
          `XLS berisi ${exportedAccounts.length} akun. ${failedCount} akun gagal direset dan tidak disertakan.`,
          true,
        );
      } else {
        notify(
          `XLS ${exportedAccounts.length} akun berhasil diunduh. Simpan file dengan aman dan bagikan password secara privat.`,
        );
      }
    } catch (error) {
      console.error("Gagal mengekspor akun dan mereset password.", error);
      notify(
        error instanceof Error ? error.message : "XLS akun gagal dibuat.",
        true,
      );
    } finally {
      setExportingAccounts(false);
    }
  };

  const deleteAccount = async (account: ManagedAccount) => {
    if (account.id === currentUserId) {
      notify("Operator tidak dapat menghapus akunnya sendiri.", true);
      return;
    }
    if (
      !window.confirm(
        `Hapus akun ${account.fullName} (@${account.loginId}) secara permanen? Tindakan ini tidak dapat dibatalkan.`,
      )
    ) {
      return;
    }

    setBusyAccountId(account.id);
    setTemporaryPassword("");
    try {
      await request("DELETE", { userId: account.id });
      setAccounts((current) =>
        current.filter((item) => item.id !== account.id),
      );
      setSelectedRoles((current) => {
        const next = { ...current };
        delete next[account.id];
        return next;
      });
      setSelectedTeams((current) => {
        const next = { ...current };
        delete next[account.id];
        return next;
      });
      try {
        await refreshWorkspace();
      } catch (error) {
        console.error("Akun dihapus, tetapi workspace gagal disegarkan.", error);
        notify("Akun dihapus, tetapi data workspace gagal disegarkan.", true);
        return;
      }
      notify(`Akun ${account.fullName} berhasil dihapus.`);
    } catch (error) {
      console.error("Gagal menghapus akun.", error);
      notify(error instanceof Error ? error.message : "Akun gagal dihapus.", true);
    } finally {
      setBusyAccountId("");
    }
  };

  const createAccount = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTemporaryPassword("");
    const shouldBePinru = role === "peserta" && isPinru && Boolean(teamId);
    try {
      const payload = await request("POST", {
        action: "create",
        loginId,
        fullName,
        role,
        teamId: role === "peserta" ? teamId || null : null,
        schoolId:
          role === "peserta" || role === "pendamping_regu"
            ? schoolId || null
            : null,
        isPinru: false,
      });
      const createdAccount = payload.account;
      if (!isManagedAccount(createdAccount) || typeof payload.temporaryPassword !== "string") {
        throw new Error("Server tidak mengembalikan informasi akun yang valid.");
      }
      setTemporaryPassword(payload.temporaryPassword);
      setLoginId("");
      setFullName("");
      setRole("peserta");
      setTeamId("");
      setSchoolId(data.schools[0]?.id ?? "");
      setIsPinru(false);

      let account = createdAccount;
      if (shouldBePinru && createdAccount.teamId) {
        try {
          await setTeamPinru(createdAccount.id, createdAccount.teamId);
          account = { ...createdAccount, isPinru: true };
        } catch (error) {
          console.error("Akun dibuat, tetapi penetapan Pinru gagal.", error);
          setAccounts((current) => [...current, createdAccount]);
          setSelectedRoles((current) => ({
            ...current,
            [createdAccount.id]: createdAccount.role,
          }));
          setSelectedTeams((current) => ({
            ...current,
            [createdAccount.id]: createdAccount.teamId ?? "",
          }));
          await refreshAccounts();
          notify(
            `Akun berhasil dibuat, tetapi penetapan Pinru gagal: ${
              error instanceof Error ? error.message : "kesalahan tidak diketahui"
            }`,
            true,
          );
          return;
        }
      }

      setAccounts((current) => [...current, account]);
      setSelectedRoles((current) => ({
        ...current,
        [account.id]: account.role,
      }));
      setSelectedTeams((current) => ({
        ...current,
        [account.id]: account.teamId ?? "",
      }));
      try {
        await refreshWorkspace();
      } catch (error) {
        console.error("Akun dibuat, tetapi data workspace gagal disegarkan.", error);
        notify("Akun dibuat, tetapi data workspace gagal disegarkan.", true);
        return;
      }
      notify("Akun dibuat. Simpan kata sandi sementara dan bagikan secara privat.");
    } catch (error) {
      console.error("Gagal membuat akun.", error);
      notify(error instanceof Error ? error.message : "Akun gagal dibuat.", true);
    }
  };

  const updateAccount = async (
    account: ManagedAccount,
    action:
      | "toggle-active"
      | "reset-password"
      | "reset-device"
      | "update-role"
      | "map-team",
  ) => {
    if (
      action === "reset-device" &&
      !window.confirm(
        `Hapus perangkat terdaftar untuk ${account.fullName}? Jawaban dan progres CBT tidak akan diubah.`,
      )
    ) {
      return;
    }

    setBusyAccountId(account.id);
    setTemporaryPassword("");
    try {
      const payload = await request("PATCH", {
        action,
        userId: account.id,
        ...(action === "toggle-active"
          ? { isActive: !account.isActive }
          : action === "update-role"
            ? { role: selectedRoles[account.id] }
            : action === "map-team"
              ? { teamId: selectedTeams[account.id] || null }
              : {}),
      });
      if (action === "toggle-active") {
        if (typeof payload.isActive !== "boolean") {
          throw new Error("Server tidak mengembalikan status akun yang valid.");
        }
        setAccounts((current) =>
          current.map((item) =>
            item.id === account.id
              ? { ...item, isActive: payload.isActive as boolean }
              : item,
          ),
        );
        await refreshWorkspace();
        notify(
          payload.isActive ? "Akun berhasil diaktifkan." : "Akun dinonaktifkan.",
        );
      } else {
        if (action === "reset-device") {
          if (payload.deviceRegistered !== false) {
            throw new Error("Server tidak mengonfirmasi reset perangkat.");
          }
          setAccounts((current) =>
            current.map((item) =>
              item.id === account.id
                ? { ...item, deviceRegistered: false }
                : item,
            ),
          );
          notify(
            "Perangkat terdaftar berhasil direset. Akun dapat masuk dari perangkat baru.",
          );
        } else if (action === "reset-password") {
          if (typeof payload.temporaryPassword !== "string") {
            throw new Error("Server tidak mengembalikan kata sandi sementara.");
          }
          setTemporaryPassword(payload.temporaryPassword);
          notify("Kata sandi sementara berhasil dibuat. Bagikan secara privat.");
        } else if (action === "update-role") {
          const updatedRole = payload.role;
          if (
            updatedRole !== "operator" &&
            updatedRole !== "panitia" &&
            updatedRole !== "juri" &&
            updatedRole !== "peserta" &&
            updatedRole !== "pendamping_regu"
          ) {
            throw new Error("Server tidak mengembalikan peran yang valid.");
          }
          setAccounts((current) =>
            current.map((item) =>
              item.id === account.id
                ? {
                    ...item,
                    role: updatedRole,
                    deviceRegistered:
                      updatedRole === "peserta" ||
                      updatedRole === "pendamping_regu"
                        ? item.deviceRegistered
                        : false,
                    ...(updatedRole === "peserta"
                      ? {}
                      : { teamId: null, isPinru: false }),
                  }
                : item,
            ),
          );
          await refreshWorkspace();
          notify("Peran akun berhasil diperbarui.");
        } else {
          if (
            (typeof payload.teamId !== "string" && payload.teamId !== null) ||
            typeof payload.isPinru !== "boolean"
          ) {
            throw new Error("Server tidak mengembalikan pemetaan regu yang valid.");
          }
          setAccounts((current) =>
            current.map((item) =>
              item.id === account.id
                ? {
                    ...item,
                    teamId: payload.teamId as string | null,
                    isPinru: payload.isPinru as boolean,
                  }
                : item,
            ),
          );
          await refreshWorkspace();
          notify("Pemetaan regu berhasil diperbarui.");
        }
      }
    } catch (error) {
      console.error("Gagal memperbarui akun.", error);
      notify(error instanceof Error ? error.message : "Akun gagal diperbarui.", true);
    } finally {
      setBusyAccountId("");
    }
  };

  return (
    <>
      <PageHeading
        title="Manajemen akun"
        description="Buat akun, tetapkan peran dan regu, kelola akses perangkat, atau mulai reset kata sandi."
      />
      {!isConnected ? (
        <div className="notice" role="note">
          <CircleHelp aria-hidden="true" />
          <p>Pengelolaan akun tersedia setelah aplikasi terhubung ke Supabase.</p>
        </div>
      ) : (
        <>
          <section className="panel panel-pad">
            <SectionHeading
              title="Buat akun"
              detail="Draf otomatis tersimpan di tab ini tanpa kata sandi sampai tab ditutup. Kata sandi sementara hanya ditampilkan setelah akun berhasil dibuat."
            />
            <form className="school-fields" onSubmit={createAccount}>
              <label>
                <span className="field-label">Nama lengkap</span>
                <input
                  className="field"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  minLength={1}
                  maxLength={150}
                  required
                />
              </label>
              <label>
                <span className="field-label">ID pengguna</span>
                <input
                  className="field"
                  value={loginId}
                  onChange={(event) => setLoginId(event.target.value)}
                  pattern="[a-z0-9]+([.-][a-z0-9]+)*"
                  title="Gunakan huruf kecil, angka, titik, atau tanda hubung."
                  required
                />
              </label>
              <label>
                <span className="field-label">Peran</span>
                <select
                  className="field"
                  value={role}
                  onChange={(event) => {
                    setRole(event.target.value as Role);
                    setIsPinru(false);
                  }}
                >
                  <option value="peserta">Peserta</option>
                  <option value="panitia">Panitia</option>
                  <option value="juri">Juri</option>
                  <option value="pendamping_regu">Pendamping regu</option>
                  <option value="operator">Operator pusat</option>
                </select>
              </label>
              {role === "peserta" || role === "pendamping_regu" ? (
                <>
                  {role === "peserta" ? (
                    <label>
                      <span className="field-label">Regu</span>
                      <select
                        className="field"
                        value={teamId}
                        onChange={(event) => setTeamId(event.target.value)}
                      >
                        <option value="">Belum dipetakan</option>
                        {data.teams.map((team) => (
                          <option value={team.id} key={team.id}>
                            {team.name} · {team.category}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <label>
                    <span className="field-label">Pangkalan</span>
                    <select
                      className="field"
                      value={schoolId}
                      onChange={(event) => setSchoolId(event.target.value)}
                      required
                    >
                      <option value="">Pilih pangkalan</option>
                      {data.schools.map((school) => (
                        <option value={school.id} key={school.id}>
                          {school.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {role === "peserta" ? (
                    <label className="check-label">
                      <input
                        type="checkbox"
                        checked={isPinru}
                        disabled={!teamId}
                        onChange={(event) => setIsPinru(event.target.checked)}
                      />
                      Tetapkan sebagai Pinru
                    </label>
                  ) : (
                    <p className="field-hint">
                      Operator dapat menetapkan satu regu untuk pendamping setelah akun dibuat.
                    </p>
                  )}
                </>
              ) : null}
              <button
                className="button button-small"
                type="submit"
                disabled={
                  loading ||
                  !fullName.trim() ||
                  !loginId.trim() ||
                  ((role === "peserta" || role === "pendamping_regu") &&
                    !schoolId)
                }
              >
                Buat akun
              </button>
            </form>
          </section>

          {temporaryPassword ? (
            <div className="notice" role="status" style={{ marginTop: 16 }}>
              <LockKeyhole aria-hidden="true" />
              <p>
                Kata sandi sementara (tampilkan sekali dan bagikan secara privat):
                <code>{temporaryPassword}</code>
              </p>
            </div>
          ) : null}

          <section className="panel panel-pad" style={{ marginTop: 18 }}>
            <SectionHeading
              title="Akun terdaftar"
              detail={
                loading
                  ? "Memuat akun…"
                  : accountRoleFilter === "all"
                    ? `${accounts.length} akun`
                    : `${visibleAccounts.length} dari ${accounts.length} akun`
              }
              action={
                <div className="account-list-actions">
                  <label className="sr-only" htmlFor="account-role-filter">
                    Tampilkan akun berdasarkan peran
                  </label>
                  <select
                    id="account-role-filter"
                    className="filter-select"
                    value={accountRoleFilter}
                    onChange={(event) =>
                      setAccountRoleFilter(event.target.value as Role | "all")
                    }
                  >
                    <option value="all">Semua peran</option>
                    <option value="peserta">Peserta</option>
                    <option value="panitia">Panitia</option>
                    <option value="juri">Juri</option>
                    <option value="pendamping_regu">Pendamping regu</option>
                    <option value="operator">Operator</option>
                  </select>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={loading || exportingAccounts || !accounts.length}
                    onClick={() => void downloadAccounts()}
                  >
                    <Download aria-hidden="true" />
                    {exportingAccounts ? "Menyiapkan XLS…" : "Unduh XLS"}
                  </button>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={loading}
                    onClick={() => void refreshAccounts()}
                  >
                    Muat ulang
                  </button>
                </div>
              }
            />
            {apiError ? (
              <p className="field-hint" role="alert">
                {apiError}. Pastikan migration Supabase terbaru sudah
                diterapkan dan secret Supabase tersedia di server.
              </p>
            ) : loading ? (
              <p className="inline-note">Memuat daftar akun…</p>
            ) : visibleAccounts.length ? (
              <div className="activity-list">
                {visibleAccounts.map((account) => {
                  const team = data.teams.find((item) => item.id === account.teamId);
                  const school = data.schools.find(
                    (item) => item.id === account.schoolId,
                  );
                  return (
                    <div
                      className="activity-row account-list-item"
                      key={account.id}
                    >
                      <span className="activity-copy">
                        <strong>{account.fullName}</strong>
                        <span>
                          @{account.loginId} · {accountRoleLabels[account.role]}
                          {team ? ` · Regu ${team.name}` : ""}
                          {school ? ` · ${school.name}` : ""}
                          {account.isPinru ? " · Pinru" : ""}
                        </span>
                      </span>
                      <div className="account-row-actions">
                        <label className="sr-only" htmlFor={`account-role-${account.id}`}>
                          Peran untuk {account.fullName}
                        </label>
                        <select
                          id={`account-role-${account.id}`}
                          className="filter-select"
                          value={selectedRoles[account.id] ?? account.role}
                          disabled={busyAccountId === account.id}
                          onChange={(event) =>
                            setSelectedRoles((current) => ({
                              ...current,
                              [account.id]: event.target.value as Role,
                            }))
                          }
                        >
                          <option value="peserta">Peserta</option>
                          <option value="pendamping_regu">Pendamping regu</option>
                          <option value="panitia">Panitia</option>
                          <option value="juri">Juri</option>
                          <option value="operator">Operator</option>
                        </select>
                        <button
                          className="button button-secondary button-small"
                          type="button"
                          disabled={
                            busyAccountId === account.id ||
                            account.id === currentUserId ||
                            (selectedRoles[account.id] ?? account.role) === account.role
                          }
                          onClick={() =>
                            void updateAccount(account, "update-role")
                          }
                        >
                          Simpan peran
                        </button>
                        {account.role === "peserta" ||
                        account.role === "pendamping_regu" ? (
                          <>
                            <label
                              className="sr-only"
                              htmlFor={`account-team-${account.id}`}
                            >
                              Regu untuk {account.fullName}
                            </label>
                            <select
                              id={`account-team-${account.id}`}
                              className="filter-select"
                              value={selectedTeams[account.id] ?? ""}
                              disabled={busyAccountId === account.id}
                              onChange={(event) =>
                                setSelectedTeams((current) => ({
                                  ...current,
                                  [account.id]: event.target.value,
                                }))
                              }
                            >
                              <option value="">
                                {account.role === "peserta"
                                  ? "Belum dipetakan"
                                  : "Belum ditugaskan"}
                              </option>
                              {data.teams.map((team) => (
                                <option
                                  key={team.id}
                                  value={team.id}
                                  disabled={
                                    account.role === "pendamping_regu" &&
                                    Boolean(
                                      team.pendampingId &&
                                        team.pendampingId !== account.id,
                                    )
                                  }
                                >
                                  {team.name}
                                </option>
                              ))}
                            </select>
                            <button
                              className="button button-secondary button-small"
                              type="button"
                              disabled={
                                busyAccountId === account.id ||
                                (selectedTeams[account.id] ?? "") ===
                                  (account.teamId ?? "")
                              }
                              onClick={() => void updateAccount(account, "map-team")}
                            >
                              {account.role === "peserta"
                                ? "Simpan regu"
                                : "Tugaskan regu"}
                            </button>
                          </>
                        ) : null}
                        <span
                          className={`status-pill${account.isActive ? " is-approved" : ""}`}
                        >
                          {account.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                        {account.role === "peserta" ||
                        account.role === "pendamping_regu" ? (
                          <span className="status-pill">
                            {account.deviceRegistered
                              ? "Perangkat terdaftar"
                              : "Belum ada perangkat"}
                          </span>
                        ) : null}
                        {account.deviceRegistered ? (
                          <button
                            className="button button-secondary button-small"
                            type="button"
                            disabled={busyAccountId === account.id}
                            onClick={() =>
                              void updateAccount(account, "reset-device")
                            }
                          >
                            Reset perangkat
                          </button>
                        ) : null}
                        <button
                          className="button button-secondary button-small"
                          type="button"
                          disabled={busyAccountId === account.id}
                          onClick={() =>
                            void updateAccount(account, "reset-password")
                          }
                        >
                          Reset kata sandi
                        </button>
                        <button
                          className="button button-small"
                          type="button"
                          disabled={busyAccountId === account.id}
                          onClick={() =>
                            void updateAccount(account, "toggle-active")
                          }
                        >
                          {account.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          className="button button-danger button-small"
                          type="button"
                          disabled={
                            busyAccountId === account.id ||
                            account.id === currentUserId
                          }
                          onClick={() => void deleteAccount(account)}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">
                <Users aria-hidden="true" />
                <strong>
                  {accounts.length
                    ? "Tidak ada akun dengan peran ini"
                    : "Belum ada akun yang dapat ditampilkan"}
                </strong>
              </div>
            )}
          </section>
        </>
      )}
    </>
  );
}

function OperatorScores({ notify }: { notify: Notify }) {
  const {
    data,
    getCompetitionResetSummary,
    isConnected,
    refreshWorkspace,
    resetCompetitionTestData,
    setScoreStatus,
  } = useWorkspace();
  const [filter, setFilter] = React.useState<ScoreStatus | "all">(
    "all",
  );
  const [resetCompetitionId, setResetCompetitionId] = React.useState("");
  const [resetBusy, setResetBusy] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [revisionTarget, setRevisionTarget] = React.useState<ScoreRecord | null>(
    null,
  );
  const [revisionNote, setRevisionNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const visibleScores = data.scores.filter((score) => {
    const team = getTeam(data, score.teamId);
    const competition = getCompetition(data, score.competitionId);
    const matchesFilter = filter === "all" || score.status === filter;
    const matchesSearch = `${team?.name ?? ""} ${competition?.title ?? ""} ${score.judgeName ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const approve = async (score: ScoreRecord) => {
    const team = getTeam(data, score.teamId);
    const competition = getCompetition(data, score.competitionId);
    try {
      await setScoreStatus(score.id, "approved");
      notify(`Nilai ${team?.name ?? ""} untuk ${competition?.title ?? ""} disahkan.`);
    } catch (error) {
      console.error("Gagal mengesahkan nilai.", error);
      notify("Nilai gagal disahkan. Periksa akses dan koneksi Supabase.", true);
    }
  };

  const requestRevision = async () => {
    if (!revisionTarget || !revisionNote.trim()) return;
    setBusy(true);
    try {
      await setScoreStatus(
        revisionTarget.id,
        "revision_needed",
        revisionNote.trim(),
      );
      const team = getTeam(data, revisionTarget.teamId);
      setRevisionTarget(null);
      setRevisionNote("");
      notify(`Revisi dikirim ke ${team?.name ?? "regu"} beserta catatan juri.`);
    } catch (error) {
      console.error("Gagal mengirim permintaan revisi nilai.", error);
      notify("Permintaan revisi gagal disimpan.", true);
    } finally {
      setBusy(false);
    }
  };

  const resetCompetitionData = async () => {
    const competition = data.competitions.find(
      (item) => item.id === resetCompetitionId,
    );
    if (!competition || !isConnected || resetBusy) return;

    setResetBusy(true);
    let resetCompleted = false;
    try {
      const summary =
        await getCompetitionResetSummary(resetCompetitionId);
      const dataCount = Object.values(summary).reduce(
        (total, count) => total + count,
        0,
      );
      if (dataCount === 0) {
        notify(`Tidak ada data uji coba untuk ${competition.title}.`);
        return;
      }

      const formatCount = (count: number) =>
        new Intl.NumberFormat("id-ID").format(count);
      const confirmed = window.confirm(
        `Reset data uji coba untuk “${competition.title}”?\n\n` +
          `Nilai Juri: ${formatCount(summary.scores)}\n` +
          `Percobaan CBT: ${formatCount(summary.cbtAttempts)}\n` +
          `Kiriman tugas: ${formatCount(summary.submissions)}\n` +
          `Catatan kehadiran: ${formatCount(summary.attendance)}\n` +
          `Check-in QR: ${formatCount(summary.qrCheckins)}\n` +
          `Sesi/QR: ${formatCount(summary.qrSessions)}\n\n` +
          "Roster peserta, pengaturan mata lomba, akun/regu, dan penugasan akan dipertahankan. " +
          "Data yang dihapus tidak dapat dipulihkan.",
      );
      if (!confirmed) return;

      const deleted = await resetCompetitionTestData(resetCompetitionId);
      resetCompleted = true;
      await refreshWorkspace();
      notify(
        `Reset ${competition.title} selesai. ${formatCount(
          Object.values(deleted).reduce((total, count) => total + count, 0),
        )} data uji coba dihapus.`,
      );
    } catch (error) {
      console.error("Gagal mereset data uji coba mata lomba.", error);
      notify(
        resetCompleted
          ? "Data berhasil direset, tetapi tampilan gagal diperbarui. Muat ulang halaman untuk memuat data terbaru."
          : error instanceof Error
            ? error.message
            : "Reset data uji coba gagal.",
        true,
      );
    } finally {
      setResetBusy(false);
    }
  };

  const filterOptions: { value: ScoreStatus | "all"; label: string }[] = [
    { value: "pending_review", label: "Menunggu tinjauan" },
    { value: "approved", label: "Disetujui" },
    { value: "revision_needed", label: "Perlu revisi" },
    { value: "draft", label: "Draf juri" },
    { value: "all", label: "Semua status" },
  ];

  return (
    <>
      <PageHeading
        title="Peninjauan nilai"
        description="Tinjau nilai juri dan hasil CBT otomatis sebelum hasil diterbitkan."
      />
      <section className="panel panel-pad" style={{ marginBottom: 18 }}>
        <SectionHeading
          title="Reset data uji coba"
          detail="Reset satu mata lomba sebelum pelaksanaan resmi. Roster dan pengaturan lomba tetap dipertahankan."
        />
        <div className="filter-row">
          <label className="field-label" htmlFor="reset-score-competition">
            Mata lomba
          </label>
          <select
            id="reset-score-competition"
            className="filter-select"
            value={resetCompetitionId}
            onChange={(event) => setResetCompetitionId(event.target.value)}
            disabled={!data.competitions.length || resetBusy}
          >
            <option value="">Pilih mata lomba</option>
            {data.competitions.map((competition) => (
              <option key={competition.id} value={competition.id}>
                {competition.title}
              </option>
            ))}
          </select>
          <button
            className="button button-secondary"
            type="button"
            disabled={!isConnected || !resetCompetitionId || resetBusy}
            onClick={() => void resetCompetitionData()}
          >
            <Trash2 aria-hidden="true" />
            {resetBusy ? "Memeriksa atau mereset…" : "Reset data uji coba"}
          </button>
        </div>
        {!isConnected ? (
          <p className="field-hint">
            Reset tersedia setelah aplikasi terhubung ke Supabase.
          </p>
        ) : null}
      </section>
      <section className="panel panel-pad">
        <SectionHeading
          title="Antrean penilaian"
          detail={`${visibleScores.length} hasil ditampilkan. Nilai CBT dihitung otomatis, sedangkan nilai lomba lain mengikuti penilaian juri.`}
        />
        <div className="filter-row">
          <div className="search-control">
            <Search aria-hidden="true" />
            <label className="sr-only" htmlFor="score-search">
              Cari regu atau mata lomba
            </label>
            <input
              id="score-search"
              className="field"
              placeholder="Cari regu atau mata lomba"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <label className="sr-only" htmlFor="score-filter">
            Filter status nilai
          </label>
          <select
            id="score-filter"
            className="filter-select"
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value as ScoreStatus | "all")
            }
          >
            {filterOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        {visibleScores.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Regu</th>
                  <th>Mata lomba</th>
                  <th>Penilai</th>
                  <th className="numeric">Nilai</th>
                  <th className="numeric">Akumulasi lomba</th>
                  <th>Catatan juri</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visibleScores.map((score) => {
                  const team = getTeam(data, score.teamId);
                  const competition = getCompetition(data, score.competitionId);
                  const approvedScores = data.scores.filter(
                    (record) =>
                      record.teamId === score.teamId &&
                      record.competitionId === score.competitionId &&
                      record.status === "approved",
                  );
                  const approvedScoreTotal = approvedScores.reduce(
                    (total, record) => total + (record.score ?? 0),
                    0,
                  );
                  return (
                    <tr key={score.id}>
                      <td>
                        <span className="table-primary">{team?.name}</span>
                        <span className="table-secondary">
                          {team?.category}
                        </span>
                      </td>
                      <td>{competition?.title}</td>
                      <td>
                        {competition?.taskType === "cbt"
                          ? "CBT otomatis"
                          : score.judgeName || "Juri"}
                      </td>
                      <td className="numeric">
                        <strong>
                          {score.score ?? "—"}
                          {competition?.taskType === "cbt" ? "%" : ""}
                        </strong>
                        {competition?.criteria.length ? (
                          <span className="table-secondary score-breakdown">
                            {competition.criteria
                              .map((criterion) => {
                                const value =
                                  score.criterionScores?.[criterion.id];
                                return value === undefined
                                  ? null
                                  : `${criterion.name}: ${value}/${criterion.weight}`;
                              })
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : null}
                      </td>
                      <td className="numeric">
                        {approvedScores.length ? (
                          <>
                            <strong>
                              {approvedScoreTotal}
                              {competition?.taskType === "cbt" ? "%" : ""}
                            </strong>
                            <span className="table-secondary">
                              {competition?.taskType === "cbt"
                                ? "dihitung otomatis"
                                : `${approvedScores.length} juri disetujui`}
                            </span>
                          </>
                        ) : (
                          "Menunggu"
                        )}
                      </td>
                      <td>{score.feedback || "Belum ada catatan"}</td>
                      <td>
                        <StatusPill status={score.status} />
                      </td>
                      <td>
                        <div className="table-actions">
                          {score.status === "pending_review" ? (
                            <>
                              <button
                                className="button button-small"
                                onClick={() => approve(score)}
                              >
                                <Check aria-hidden="true" />
                                Setujui
                              </button>
                              <button
                                className="button button-secondary button-small"
                                onClick={() => {
                                  setRevisionTarget(score);
                                  setRevisionNote("");
                                }}
                              >
                                Revisi
                              </button>
                            </>
                          ) : (
                            <span className="table-secondary">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <Search aria-hidden="true" />
            <strong>Tidak ada nilai yang cocok</strong>
            <p>Ubah pencarian atau pilih status lain.</p>
          </div>
        )}
      </section>
      {revisionTarget ? (
        <div
          className="revision-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRevisionTarget(null);
          }}
        >
          <section
            aria-labelledby="revision-title"
            aria-modal="true"
            className="revision-dialog"
            role="dialog"
          >
            <h2 id="revision-title">Minta perbaikan nilai</h2>
            <p>
              Catatan ini akan dikirim kepada juri untuk{" "}
              <strong>
                {getTeam(data, revisionTarget.teamId)?.name} ·{" "}
                {getCompetition(data, revisionTarget.competitionId)?.title}
              </strong>
              .
            </p>
            <label className="field-label" htmlFor="revision-note">
              Catatan revisi
            </label>
            <textarea
              id="revision-note"
              className="text-area"
              autoFocus
              placeholder="Jelaskan bagian nilai yang perlu diperiksa kembali."
              value={revisionNote}
              onChange={(event) => setRevisionNote(event.target.value)}
            />
            <div className="revision-dialog-actions">
              <button
                className="button button-secondary"
                onClick={() => setRevisionTarget(null)}
              >
                Batal
              </button>
              <button
                className="button"
                disabled={!revisionNote.trim() || busy}
                onClick={requestRevision}
              >
                <Send aria-hidden="true" />
                Kirim revisi
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

function SchoolManagement({ notify }: { notify: Notify }) {
  const { data, updateSchool, createSchool, isConnected } = useWorkspace();
  const [schoolDrafts, setSchoolDrafts] = React.useState<
    Record<string, Partial<School>>
  >({});
  const [newSchoolName, setNewSchoolName] = React.useState("");
  const [newSchoolType, setNewSchoolType] = React.useState<School["schoolType"]>("MI");
  const [newHeadmaster, setNewHeadmaster] = React.useState("");
  const [newPembina, setNewPembina] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const fieldConfig: {
    field: keyof School;
    label: string;
  }[] = [
    { field: "headmasterName", label: "Nama kepala madrasah" },
    { field: "headmasterTitle", label: "Jabatan kepala madrasah" },
    { field: "pembinaName", label: "Nama pembina pramuka" },
    { field: "pembinaTitle", label: "Jabatan pembina" },
  ];

  return (
    <>
      <PageHeading
        title="Data pangkalan"
        description="Nama sekolah dan penandatangan yang tercantum pada sertifikat."
      />
      <div className="notice" role="note">
        <CircleHelp aria-hidden="true" />
        <p>
          {isConnected
            ? "Perubahan penandatangan disimpan ke basis data kegiatan."
            : "Perubahan tersimpan di peramban ini sebagai data demo."}
        </p>
      </div>
      <section className="panel panel-pad" style={{ marginTop: 16 }}>
        <SectionHeading
          title="Tambah pangkalan"
          detail="Daftarkan sekolah sebelum membuat regu."
        />
        <form
          className="form-stack"
          onSubmit={(event) => {
            event.preventDefault();
            setCreating(true);
            void createSchool({
              name: newSchoolName.trim(),
              schoolType: newSchoolType,
              headmasterName: newHeadmaster.trim(),
              headmasterTitle: "Kepala Madrasah / Ka Mabigus",
              pembinaName: newPembina.trim(),
              pembinaTitle: "Pembina Pramuka",
            })
              .then(() => {
                setNewSchoolName("");
                setNewHeadmaster("");
                setNewPembina("");
                notify("Pangkalan berhasil ditambahkan.");
              })
              .catch((error: unknown) => {
                console.error("Gagal menambahkan pangkalan.", error);
                notify("Pangkalan gagal ditambahkan.", true);
              })
              .finally(() => setCreating(false));
          }}
        >
          <div className="school-fields">
            <label>
              <span className="field-label">Nama pangkalan</span>
              <input
                className="field"
                value={newSchoolName}
                onChange={(event) => setNewSchoolName(event.target.value)}
                required
              />
            </label>
            <label>
              <span className="field-label">Jenjang</span>
              <select
                className="field"
                value={newSchoolType}
                onChange={(event) =>
                  setNewSchoolType(event.target.value as School["schoolType"])
                }
              >
                <option value="MI">MI</option>
                <option value="MTs">MTs</option>
              </select>
            </label>
            <label>
              <span className="field-label">Kepala madrasah / Ka Mabigus</span>
              <input
                className="field"
                value={newHeadmaster}
                onChange={(event) => setNewHeadmaster(event.target.value)}
              />
            </label>
            <label>
              <span className="field-label">Pembina pramuka</span>
              <input
                className="field"
                value={newPembina}
                onChange={(event) => setNewPembina(event.target.value)}
              />
            </label>
          </div>
          <button className="button button-small" type="submit" disabled={creating}>
            {creating ? "Menyimpan…" : "Tambah pangkalan"}
          </button>
        </form>
      </section>
      {data.schools.length ? (
      <div className="school-stack" style={{ marginTop: 16 }}>
        {data.schools.map((school) => {
          const participantCount = data.participants.filter(
            (person) => person.schoolId === school.id,
          ).length;
          return (
            <section className="school-card" key={school.id}>
              <div className="school-card-head">
                <div className="school-card-title">
                  <Landmark aria-hidden="true" />
                  <div>
                    <h2>{school.name}</h2>
                    <p>
                      {school.schoolType} · {participantCount} peserta terdaftar
                    </p>
                  </div>
                </div>
                <span className="status-pill is-approved">
                  <CheckCircle2 aria-hidden="true" />
                  Data tersedia
                </span>
              </div>
              <div className="school-fields">
                {fieldConfig.map(({ field, label }) => (
                  <label key={field}>
                    <span className="field-label">{label}</span>
                    <input
                      className="field"
                      value={schoolDrafts[school.id]?.[field] ?? school[field]}
                      onChange={(event) =>
                        setSchoolDrafts((drafts) => ({
                          ...drafts,
                          [school.id]: {
                            ...drafts[school.id],
                            [field]: event.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <p className="field-hint">
                Perubahan data penandatangan akan digunakan pada sertifikat baru.
              </p>
              <button
                className="button button-secondary button-small"
                onClick={() => {
                  void updateSchool(school.id, schoolDrafts[school.id] ?? {})
                    .then(() => {
                      setSchoolDrafts((drafts) => {
                        const next = { ...drafts };
                        delete next[school.id];
                        return next;
                      });
                      notify(`Data ${school.name} berhasil disimpan.`);
                    })
                    .catch((error: unknown) => {
                      console.error("Gagal menyimpan data pangkalan.", error);
                      notify("Data pangkalan gagal disimpan.", true);
                    });
                }}
                disabled={!schoolDrafts[school.id]}
              >
                <Check aria-hidden="true" />
                Simpan pangkalan
              </button>
            </section>
          );
        })}
      </div>
      ) : (
        <div className="empty-state">
          <Landmark aria-hidden="true" />
          <strong>Belum ada pangkalan</strong>
          <p>Tambahkan pangkalan agar dapat dipilih saat membuat akun peserta.</p>
        </div>
      )}
      <div className="form-footer">
        <p className="inline-note">
          {isConnected ? "Data disimpan di Supabase." : "Data tersimpan di peramban."}
        </p>
        <button
          className="button button-secondary"
          onClick={() =>
            notify(
              isConnected
                ? "Periksa status simpan pada setiap pangkalan."
                : "Perubahan data pangkalan tersimpan di peramban ini.",
            )
          }
        >
          <Check aria-hidden="true" />
          Selesai
        </button>
      </div>
    </>
  );
}

function JuryScoring({ notify }: { notify: Notify }) {
  const { data, currentUserId, isConnected, updateScore } = useWorkspace();
  const assignedCompetitions = isConnected
    ? data.competitions.filter((competition) =>
        data.judgeAssignments.some(
          (assignment) =>
            assignment.juriId === currentUserId &&
            assignment.competitionId === competition.id,
        ),
      )
    : data.competitions;
  const judgeCompetitions = assignedCompetitions.filter(
    (competition) => competition.taskType !== "cbt",
  );
  const hasOnlyCbtAssignments =
    judgeCompetitions.length === 0 &&
    assignedCompetitions.some((competition) => competition.taskType === "cbt");
  const [competitionId, setCompetitionId] = React.useState(
    "",
  );
  const [selectedTeamId, setSelectedTeamId] = React.useState("");
  const [scoreDrafts, setScoreDrafts] = React.useState<
    Record<
      string,
      {
        criterionScores: Record<string, string>;
        score: string;
        feedback: string;
      }
    >
  >({});
  React.useEffect(() => {
    if (
      competitionId &&
      !judgeCompetitions.some((item) => item.id === competitionId)
    ) {
      setCompetitionId("");
      setSelectedTeamId("");
      setScoreDrafts({});
    }
  }, [competitionId, judgeCompetitions]);
  const competition = judgeCompetitions.find((item) => item.id === competitionId);
  const sessionId = competition
    ? latestCompetitionSessionId(data, competition.id)
    : undefined;
  const availableTeams = competition
    ? data.teams.filter(
        (team) =>
          !isConnected ||
          data.competitionCheckins.some(
            (checkin) =>
              checkin.competitionId === competition.id &&
              checkin.teamId === team.id &&
              checkin.sessionId === sessionId,
          ),
      )
    : [];
  React.useEffect(() => {
    if (!availableTeams.some((team) => team.id === selectedTeamId)) {
      setSelectedTeamId(availableTeams[0]?.id ?? "");
    }
  }, [availableTeams, selectedTeamId]);

  const draftFor = (teamId: string) => {
    const saved = getJudgeScore(
      data.scores,
      teamId,
      competitionId,
      currentUserId,
      isConnected,
    );
    return (
      scoreDrafts[teamId] ?? {
        criterionScores: Object.fromEntries(
          (competition?.criteria ?? []).map((criterion) => [
            criterion.id,
            saved?.criterionScores?.[criterion.id] === undefined
              ? ""
              : String(saved.criterionScores[criterion.id]),
          ]),
        ),
        score:
          saved?.score === null || !saved || competition?.criteria.length
            ? ""
            : String(saved.score),
        feedback: saved?.feedback ?? "",
      }
    );
  };

  const updateDraft = (
    teamId: string,
    property: "score" | "feedback" | "criterionScore",
    value: string,
    criterionId?: string,
  ) => {
    setScoreDrafts((drafts) => ({
      ...drafts,
      [teamId]: {
        ...draftFor(teamId),
        ...(property === "criterionScore" && criterionId
          ? {
              criterionScores: {
                ...draftFor(teamId).criterionScores,
                [criterionId]: value,
              },
            }
          : property === "feedback"
            ? { feedback: value }
            : { score: value }),
      },
    }));
  };

  const save = async (teamId: string, status: ScoreStatus) => {
    const draft = draftFor(teamId);
    const criterionScores: Record<string, number> = {};
    let value = 0;
    if (competition?.criteria.length) {
      for (const criterion of competition.criteria) {
        const score = Number(draft.criterionScores[criterion.id]);
        if (
          draft.criterionScores[criterion.id] === "" ||
          !Number.isFinite(score) ||
          score < 0 ||
          score > criterion.weight
        ) {
          notify(
            `Nilai “${criterion.name}” harus antara 0–${criterion.weight}.`,
            true,
          );
          return;
        }
        criterionScores[criterion.id] = score;
        value += score;
      }
      value = Math.round(value * 100) / 100;
    } else {
      value = Number(draft.score);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        notify("Masukkan nilai antara 0 sampai 100.", true);
        return;
      }
    }
    const saved = getJudgeScore(
      data.scores,
      teamId,
      competitionId,
      currentUserId,
      isConnected,
    );
    const nextStatus =
      saved?.status === "pending_review" && status === "draft"
        ? "pending_review"
        : status;
    try {
      await updateScore(
        teamId,
        competitionId,
        value,
        criterionScores,
        draft.feedback.trim(),
        nextStatus,
      );
      notify(
        nextStatus === "pending_review"
          ? saved?.status === "pending_review"
            ? "Perubahan nilai tersimpan dan tetap menunggu tinjauan operator."
            : "Nilai dikirim ke operator untuk ditinjau."
          : "Draf nilai berhasil disimpan.",
      );
    } catch (error) {
      console.error("Gagal menyimpan nilai juri.", error);
      notify(
        "Nilai gagal disimpan. Periksa koneksi dan coba lagi. Jika tetap gagal, hubungi operator.",
        true,
      );
    }
  };

  const selectedScores = data.scores.filter(
    (score) =>
      score.competitionId === competitionId &&
      (!isConnected || score.judgeId === currentUserId),
  );
  const pendingCount = selectedScores.filter(
    (score) => score.status === "pending_review",
  ).length;

  if (!judgeCompetitions.length) {
    return (
      <>
        <PageHeading
          title="Input nilai"
          description="Simpan draf atau kirim hasil penilaian regu ke operator."
        />
        <div className="empty-state">
          <ClipboardCheck aria-hidden="true" />
          <strong>
            {hasOnlyCbtAssignments
              ? "Penilaian CBT dihitung otomatis"
              : "Belum ada mata lomba yang ditugaskan"}
          </strong>
          <p>
            {hasOnlyCbtAssignments
              ? "Mata lomba CBT tidak memerlukan input nilai dari juri."
              : "Minta operator menetapkan mata lomba untuk akun juri ini."}
          </p>
        </div>
      </>
    );
  }

  if (!competitionId) {
    return (
      <>
        <PageHeading
          title="Input nilai"
          description="Pilih mata lomba yang menjadi penugasan Anda."
        />
        <section className="panel panel-pad">
          <SectionHeading
            title="Mata lomba yang ditugaskan"
            detail={`${judgeCompetitions.length} penugasan`}
          />
          <div className="competition-list">
            {judgeCompetitions.map((item) => {
              const latestSessionId = latestCompetitionSessionId(data, item.id);
              const openTeamCount = isConnected
                ? data.competitionCheckins.filter(
                      (checkin) =>
                        checkin.competitionId === item.id &&
                        checkin.sessionId === latestSessionId,
                  ).length
                : data.teams.length;
              return (
                <button
                  className="competition-item"
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCompetitionId(item.id);
                    setSelectedTeamId("");
                    setScoreDrafts({});
                  }}
                >
                  <span className="competition-item-summary">
                    <span className="activity-copy">
                      <strong>{item.title}</strong>
                      <span>{item.description}</span>
                    </span>
                    <span className="role-chip">
                      {openTeamCount} regu siap dinilai
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeading
        title="Input nilai"
        description="Pilih regu yang sudah membuka akses melalui scan QR, lalu isi nilai sesuai bobot kriteria."
      />
      <section className="panel panel-pad">
        <div className="jury-scoring-filters">
          <div className="filter-row jury-filter-row">
            <button
              className="button button-secondary button-small"
              type="button"
              onClick={() => {
                setCompetitionId("");
                setSelectedTeamId("");
                setScoreDrafts({});
              }}
            >
              <ArrowLeft aria-hidden="true" />
              Daftar mata lomba
            </button>
            <span className="role-chip">{competition?.title}</span>
            <span className="role-chip">{pendingCount} nilai menunggu</span>
          </div>
          <div className="jury-team-picker">
            <label className="field-label" htmlFor="jury-team">
              Regu yang ditandai hadir
            </label>
            <select
              id="jury-team"
              className="filter-select jury-team-select"
              value={selectedTeamId}
              onChange={(event) => setSelectedTeamId(event.target.value)}
              disabled={!availableTeams.length}
            >
              {!availableTeams.length ? (
                <option value="">Menunggu kehadiran regu</option>
              ) : null}
              {availableTeams.map((team) => (
                <option key={team.id} value={team.id}>
                  Regu {team.name} · {team.category}
                </option>
              ))}
            </select>
          </div>
        </div>
        <SectionHeading
          title={competition?.title ?? "Pilih mata lomba"}
          detail={competition?.description}
        />
        <div className="notice" role="note">
          <CircleHelp aria-hidden="true" />
          <p>
            Batas nilai setiap kriteria mengikuti bobot yang ditentukan Operator.
            Total penilaian tiap Juri maksimal 100. Setelah disetujui Operator,
            nilai terkunci dan dijumlahkan untuk hasil akhir regu.
          </p>
        </div>
        {availableTeams.length ? (
          <div className="score-entry-list">
            {availableTeams
              .filter((team) => team.id === selectedTeamId)
              .map((team) => {
                const saved = getJudgeScore(
                  data.scores,
                  team.id,
                  competitionId,
                  currentUserId,
                  isConnected,
                );
                const draft = draftFor(team.id);
                const disabled = saved?.status === "approved";
                const enteredScores = competition?.criteria.map(
                  (criterion) => draft.criterionScores[criterion.id],
                );
                const total = enteredScores?.every((score) => score !== "")
                  ? Math.round(
                      enteredScores.reduce(
                        (sum, score) => sum + Number(score),
                        0,
                      ) * 100,
                    ) / 100
                  : null;

                return (
                  <section className="score-entry-card" key={team.id}>
                    <div className="score-entry-head">
                      <div>
                        <strong className="score-entry-team">{team.name}</strong>
                        <span className="score-entry-category">
                          Regu {team.category}
                        </span>
                      </div>
                      <StatusPill status={saved?.status ?? "not_started"} />
                    </div>
                    {competition?.criteria.length ? (
                      <div className="score-criteria-list">
                        {competition.criteria.map((criterion) => (
                          <label
                            className="score-criterion-row"
                            htmlFor={`score-${team.id}-${criterion.id}`}
                            key={criterion.id}
                          >
                            <span className="score-criterion-copy">
                              <strong>{criterion.name}</strong>
                              <span>Maksimal {criterion.weight} poin</span>
                            </span>
                            <input
                              id={`score-${team.id}-${criterion.id}`}
                              className="score-input score-criterion-input"
                              type="number"
                              min="0"
                              max={criterion.weight}
                              step="0.1"
                              inputMode="decimal"
                              value={draft.criterionScores[criterion.id] ?? ""}
                              disabled={disabled}
                              onChange={(event) =>
                                updateDraft(
                                  team.id,
                                  "criterionScore",
                                  event.target.value,
                                  criterion.id,
                                )
                              }
                            />
                          </label>
                        ))}
                      </div>
                    ) : (
                      <label className="score-single-field">
                        <span>Nilai (0–100)</span>
                        <input
                          className="score-input score-criterion-input"
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          inputMode="decimal"
                          value={draft.score}
                          disabled={disabled}
                          onChange={(event) =>
                            updateDraft(team.id, "score", event.target.value)
                          }
                        />
                      </label>
                    )}
                    <div className="score-entry-footer">
                      <div className="score-entry-total">
                        <span>Akumulasi nilai</span>
                        <strong>
                          {competition?.criteria.length
                            ? (total ?? "—")
                            : draft.score || "—"}
                          {competition?.criteria.length ? " poin" : ""}
                        </strong>
                      </div>
                      <label
                        className="score-feedback-field"
                        htmlFor={`feedback-${team.id}`}
                      >
                        <span>Catatan evaluasi</span>
                        <input
                          id={`feedback-${team.id}`}
                          className="field"
                          value={draft.feedback}
                          placeholder="Catatan untuk regu"
                          disabled={disabled}
                          onChange={(event) =>
                            updateDraft(
                              team.id,
                              "feedback",
                              event.target.value,
                            )
                          }
                        />
                      </label>
                    </div>
                    <div className="score-entry-actions">
                      <button
                        className="button button-secondary button-small"
                        type="button"
                        disabled={disabled}
                        onClick={() => void save(team.id, "draft")}
                      >
                        Simpan
                      </button>
                      <button
                        className="button button-small"
                        type="button"
                        disabled={disabled}
                        onClick={() => void save(team.id, "pending_review")}
                      >
                        <Send aria-hidden="true" />
                        Kirim
                      </button>
                    </div>
                  </section>
                );
              })}
          </div>
        ) : (
          <div className="empty-state" style={{ marginTop: 14 }}>
            <ClipboardCheck aria-hidden="true" />
            <strong>Belum ada regu yang ditandai hadir</strong>
            <p>
              Regu akan muncul setelah Panitia mencentang kehadirannya pada
              ruang kerja pos kegiatan.
            </p>
          </div>
        )}
      </section>
    </>
  );
}

function SwitchControl({
  checked,
  label,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="toggle"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
    />
  );
}

type CompetitionWorkspaceMode = "competitions" | "judges" | "panitia";

function CompetitionWorkspace({
  notify,
  mode,
}: {
  notify: Notify;
  mode: CompetitionWorkspaceMode;
}) {
  const {
    data,
    createCompetition,
    updateCompetition,
    deleteCompetition,
    setCompetitionActive,
    assignJudge,
    removeJudgeAssignment,
    assignPanitia,
    removePanitiaAssignment,
  } = useWorkspace();
  const [competitionId, setCompetitionId] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [participantsPerTeam, setParticipantsPerTeam] =
    React.useState("1");
  const [cbtDurationMinutes, setCbtDurationMinutes] = React.useState("");
  const [pinruOnly, setPinruOnly] = React.useState(false);
  const [criteria, setCriteria] = React.useState([
    { id: "", name: "", weight: "" },
  ]);
  const [selectedPanitia, setSelectedPanitia] = React.useState<
    Record<string, string>
  >({});
  const [editingCompetition, setEditingCompetition] = React.useState<{
    id: string;
    title: string;
    description: string;
    taskType: Competition["taskType"];
    participantsPerTeam: string;
    cbtDurationMinutes: string;
    pinruOnly: boolean;
    criteria: Array<{ id: string; name: string; weight: string }>;
  } | null>(null);
  const [taskType, setTaskType] =
    React.useState<Competition["taskType"]>("live");
  const [creating, setCreating] = React.useState(false);
  const [assignmentBusy, setAssignmentBusy] = React.useState(false);
  const [savingCompetition, setSavingCompetition] = React.useState(false);
  const [deletingCompetition, setDeletingCompetition] = React.useState("");
  const [updatingAvailability, setUpdatingAvailability] = React.useState("");
  const judgeableCompetitions = data.competitions.filter(
    (competition) => competition.taskType !== "cbt",
  );

  const toggleJudgeAssignment = async (
    competitionId: string,
    juriId: string,
    assignmentId: string | undefined,
    shouldAssign: boolean,
  ) => {
    setAssignmentBusy(true);
    try {
      if (shouldAssign) {
        await assignJudge(juriId, competitionId);
        notify("Juri berhasil ditugaskan.");
      } else if (assignmentId) {
        await removeJudgeAssignment(assignmentId);
        notify("Penugasan juri berhasil dihapus.");
      }
    } catch (error) {
      console.error("Gagal memperbarui penugasan juri.", error);
      notify(
        shouldAssign
          ? "Juri gagal ditugaskan."
          : "Penugasan juri gagal dihapus.",
        true,
      );
    } finally {
      setAssignmentBusy(false);
    }
  };

  const updateTitle = (value: string) => {
    setTitle(value);
    setCompetitionId(
      value
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    );
  };

  return (
    <>
      {mode === "competitions" ? (
        <>
          <PageHeading
            title="Mata lomba"
            description="Siapkan pos dan tugas sebelum peserta mulai mengerjakan."
          />
      <section className="panel panel-pad">
        <SectionHeading
          title="Tambah mata lomba"
            detail={
              taskType === "cbt"
                ? "Nilai CBT dihitung otomatis dari jawaban peserta."
                : "Tentukan kriteria yang akan dinilai juri untuk mata lomba ini."
            }
          />
        <form
          className="form-stack"
          onSubmit={(event) => {
            event.preventDefault();
            const names =
              taskType === "cbt"
                ? []
                : criteria.map((criterion) => criterion.name.trim());
            const weights =
              taskType === "cbt"
                ? []
                : criteria.map((criterion) => Number(criterion.weight));
            const quota = Number(participantsPerTeam);
            const duration =
              cbtDurationMinutes.trim() === ""
                ? null
                : Number(cbtDurationMinutes);
            if (!Number.isInteger(quota) || quota < 1) {
              notify("Jumlah peserta per regu harus berupa bilangan bulat positif.", true);
              return;
            }
            if (
              duration !== null &&
              (!Number.isInteger(duration) || duration < 1)
            ) {
              notify("Durasi CBT harus berupa bilangan bulat positif.", true);
              return;
            }
            if (taskType !== "cbt" && names.some((name) => !name)) {
              notify("Lengkapi semua kriteria penilaian.", true);
              return;
            }
            if (taskType !== "cbt" && names.some((name) => name.length > 120)) {
              notify("Nama kriteria maksimal 120 karakter.", true);
              return;
            }
            if (
              taskType !== "cbt" &&
              new Set(names.map((name) => name.toLowerCase())).size !== names.length
            ) {
              notify("Nama kriteria penilaian tidak boleh duplikat.", true);
              return;
            }
            if (
              taskType !== "cbt" &&
              (weights.some(
                (weight, index) =>
                  criteria[index].weight.trim() === "" ||
                  !Number.isFinite(weight) ||
                  weight < 0 ||
                  weight > 100,
              ) ||
                Math.round(weights.reduce((sum, weight) => sum + weight, 0) * 100) /
                  100 !==
                  100)
            ) {
              notify("Bobot semua kriteria harus berjumlah tepat 100.", true);
              return;
            }
            setCreating(true);
            void createCompetition({
              id: competitionId,
              title: title.trim(),
              description: description.trim(),
              taskType,
              criteria: names.map((name, index) => ({
                id: crypto.randomUUID(),
                name,
                weight: weights[index],
              })),
              participantsPerTeam: quota,
              pinruOnly,
              isActive: false,
              cbtDurationMinutes: taskType === "cbt" ? duration : null,
            })
              .then(() => {
                setCompetitionId("");
                setTitle("");
                setDescription("");
                setParticipantsPerTeam("1");
                setCbtDurationMinutes("");
                setPinruOnly(false);
                setCriteria([{ id: "", name: "", weight: "" }]);
                notify("Mata lomba berhasil ditambahkan dalam status belum dirilis.");
              })
              .catch((error: unknown) => {
                console.error("Gagal menambahkan mata lomba.", error);
                notify("Mata lomba gagal ditambahkan. Periksa ID yang digunakan.", true);
              })
              .finally(() => setCreating(false));
          }}
        >
          <div className="school-fields">
            <label>
              <span className="field-label">Nama mata lomba</span>
              <input
                className="field"
                value={title}
                onChange={(event) => updateTitle(event.target.value)}
                required
              />
            </label>
            <label>
              <span className="field-label">ID tautan / QR</span>
              <input
                className="field"
                value={competitionId}
                onChange={(event) => setCompetitionId(event.target.value)}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Gunakan huruf kecil, angka, dan tanda hubung."
                required
              />
            </label>
            <label>
              <span className="field-label">Jenis tugas</span>
              <select
                className="field"
                value={taskType}
                onChange={(event) =>
                  setTaskType(event.target.value as Competition["taskType"])
                }
              >
                <option value="live">Penilaian langsung</option>
                <option value="cbt">Tes berbasis komputer</option>
                <option value="upload">Unggah berkas / tautan</option>
              </select>
            </label>
            <label>
              <span className="field-label">Petunjuk singkat</span>
              <input
                className="field"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>
            {taskType === "cbt" ? (
              <label>
                <span className="field-label">Durasi CBT (menit)</span>
                <input
                  className="field"
                  type="number"
                  min="1"
                  step="1"
                  value={cbtDurationMinutes}
                  onChange={(event) =>
                    setCbtDurationMinutes(event.target.value)
                  }
                />
                <span className="field-hint">
                  Wajib diatur sebelum mata lomba CBT dirilis.
                </span>
              </label>
            ) : null}
            <label>
              <span className="field-label">Peserta per regu</span>
              <input
                className="field"
                type="number"
                min="1"
                step="1"
                value={participantsPerTeam}
                onChange={(event) =>
                  setParticipantsPerTeam(event.target.value)
                }
                required
              />
            </label>
            <label className="form-check">
              <input
                type="checkbox"
                checked={pinruOnly}
                onChange={(event) => setPinruOnly(event.target.checked)}
              />
              <span>Hanya Pinru yang boleh diplot</span>
            </label>
          </div>
          {taskType === "cbt" ? (
            <p className="notice" role="note">
              Nilai CBT dihitung otomatis dari jawaban peserta. Buat bank soal
              setelah mata lomba ditambahkan.
            </p>
          ) : (
            <fieldset className="form-stack criteria-editor">
              <legend className="field-label">Kriteria penilaian</legend>
              <p className="field-hint">
                Atur batas poin tiap kriteria. Jumlah bobot harus 100; nilai
                Juri per kriteria tidak boleh melebihi bobotnya.
              </p>
              {criteria.map((criterion, index) => (
              <div className="criteria-editor-row" key={index}>
                <label>
                  <span className="field-label">Kriteria {index + 1}</span>
                  <input
                    className="field"
                    value={criterion.name}
                    maxLength={120}
                    onChange={(event) =>
                      setCriteria((current) =>
                        current.map((item, currentIndex) =>
                          currentIndex === index
                            ? { ...item, name: event.target.value }
                            : item,
                        ),
                      )
                    }
                    placeholder="Contoh: Kerapian"
                    required
                  />
                </label>
                <label>
                  <span className="field-label">Bobot maksimum</span>
                  <input
                    className="field"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    inputMode="decimal"
                    value={criterion.weight}
                    onChange={(event) =>
                      setCriteria((current) =>
                        current.map((item, currentIndex) =>
                          currentIndex === index
                            ? { ...item, weight: event.target.value }
                            : item,
                        ),
                      )
                    }
                    required
                  />
                </label>
                <button
                  className="button button-secondary button-small"
                  type="button"
                  aria-label={`Hapus kriteria ${index + 1}`}
                  disabled={criteria.length === 1}
                  onClick={() =>
                    setCriteria((current) =>
                      current.filter((_, currentIndex) => currentIndex !== index),
                    )
                  }
                >
                  <Trash2 aria-hidden="true" />
                  Hapus
                </button>
              </div>
            ))}
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={() =>
                  setCriteria((current) => [
                    ...current,
                    { id: "", name: "", weight: "" },
                  ])
                }
              >
                <Plus aria-hidden="true" />
                Tambah kriteria
              </button>
            </fieldset>
          )}
          <button className="button button-small" type="submit" disabled={creating}>
            {creating ? "Menyimpan…" : "Tambah mata lomba"}
          </button>
        </form>
      </section>
          <section className="panel panel-pad" style={{ marginTop: 18 }}>
        <SectionHeading
          title="Daftar mata lomba"
          detail={`${data.competitions.length} mata lomba`}
        />
        {data.competitions.length ? (
          <div className="competition-list">
            {data.competitions.map((competition) => {
              const criteriaLocked = data.scores.some(
                (score) => score.competitionId === competition.id,
              );
              const isEditing = editingCompetition?.id === competition.id;
              return (
                <article className="competition-item" key={competition.id}>
                  <div className="competition-item-summary">
                    <div className="activity-copy">
                      <strong>{competition.title}</strong>
                      <span>
                        {competition.id} ·{" "}
                        {competition.taskType === "live"
                          ? "Langsung"
                          : competition.taskType === "cbt"
                            ? "CBT"
                            : "Unggah"}
                      </span>
                      <span>
                        {competition.participantsPerTeam} peserta per regu ·{" "}
                        {competition.pinruOnly ? "Pinru saja · " : ""}
                        {competition.taskType === "cbt"
                          ? `${data.cbtQuestions.filter((question) => question.competitionId === competition.id).length} soal tersimpan · ${
                              competition.cbtDurationMinutes
                                ? `${competition.cbtDurationMinutes} menit`
                                : "Durasi belum diatur"
                            }`
                          : `Kriteria: ${
                              competition.criteria.length
                                ? competition.criteria
                                    .map(
                                      (criterion) =>
                                        `${criterion.name} (${criterion.weight} poin)`,
                                    )
                                    .join(", ")
                                : "Belum diatur"
                            }`}
                      </span>
                      {competition.description ? (
                        <span>{competition.description}</span>
                      ) : null}
                    </div>
                    <span
                      className={`status-pill${competition.isActive ? " is-approved" : ""}`}
                    >
                      {competition.isActive ? "Dirilis" : "Belum dirilis"}
                    </span>
                  </div>
                  <div className="competition-item-actions">
                    {competition.taskType === "cbt" ? (
                      <Link
                        className="button button-secondary button-small"
                        href="/operator/cbt-questions"
                      >
                        <BookOpen aria-hidden="true" />
                        Kelola soal
                      </Link>
                    ) : null}
                    <button
                      className={`button button-small${competition.isActive ? " button-secondary" : ""}`}
                      type="button"
                      aria-label={`${competition.isActive ? "Hentikan" : "Rilis"} mata lomba ${competition.title}`}
                      disabled={
                        Boolean(updatingAvailability) ||
                        (competition.taskType === "cbt" &&
                          !competition.isActive &&
                          (!competition.currentQuestionSetId ||
                            !competition.cbtDurationMinutes))
                      }
                      title={
                        competition.taskType === "cbt" &&
                        !competition.isActive &&
                        (!competition.currentQuestionSetId ||
                          !competition.cbtDurationMinutes)
                          ? !competition.cbtDurationMinutes
                            ? "Atur durasi CBT sebelum merilis mata lomba."
                            : "Tambahkan minimal satu soal sebelum merilis CBT."
                          : undefined
                      }
                      onClick={() => {
                        setUpdatingAvailability(competition.id);
                        void setCompetitionActive(
                          competition.id,
                          !competition.isActive,
                        )
                          .then(() =>
                            notify(
                              competition.isActive
                                ? `${competition.title} dihentikan.`
                                : `${competition.title} dirilis untuk peserta.`,
                            ),
                          )
                          .catch((error: unknown) => {
                            console.error(
                              "Gagal mengubah status mata lomba.",
                              error,
                            );
                            notify(
                              error instanceof Error
                                ? error.message
                                : "Status mata lomba gagal disimpan.",
                              true,
                            );
                          })
                          .finally(() => setUpdatingAvailability(""));
                      }}
                    >
                      {updatingAvailability === competition.id
                        ? "Menyimpan…"
                        : competition.isActive
                          ? "Hentikan"
                          : "Rilis"}
                    </button>
                    <button
                      className="button button-secondary button-small"
                      type="button"
                      aria-label={`Edit mata lomba ${competition.title}`}
                      aria-expanded={isEditing}
                      aria-controls={`competition-editor-${competition.id}`}
                      disabled={Boolean(deletingCompetition) || savingCompetition}
                      onClick={() =>
                        setEditingCompetition(
                          isEditing
                            ? null
                            : {
                                id: competition.id,
                                title: competition.title,
                                description: competition.description,
                                taskType: competition.taskType,
                                participantsPerTeam: String(
                                  competition.participantsPerTeam,
                                ),
                                cbtDurationMinutes: String(
                                  competition.cbtDurationMinutes ?? "",
                                ),
                                pinruOnly: competition.pinruOnly,
                                criteria: competition.criteria.map(
                                  (criterion) => ({
                                    ...criterion,
                                    weight: String(criterion.weight),
                                  }),
                                ),
                              },
                        )
                      }
                    >
                      <Pencil aria-hidden="true" />
                      {isEditing ? "Tutup edit" : "Edit"}
                    </button>
                    <button
                      className="button button-danger button-small"
                      type="button"
                      aria-label={`Hapus mata lomba ${competition.title}`}
                      disabled={Boolean(deletingCompetition) || savingCompetition}
                      onClick={() => {
                        const related = [
                          `${data.judgeAssignments.filter((item) => item.competitionId === competition.id).length} penugasan juri`,
                          `${data.panitiaAssignments.filter((item) => item.competitionId === competition.id).length} penugasan panitia`,
                          `${data.scores.filter((item) => item.competitionId === competition.id).length} nilai`,
                          `${data.submissions[competition.id] ? 1 : 0} kiriman tugas`,
                          `${Object.keys(data.attendance).filter((key) => key.endsWith(`:${competition.id}`)).length} catatan kehadiran`,
                        ];
                        if (
                          !window.confirm(
                            `Hapus mata lomba "${competition.title}" secara permanen?\n\nData terkait yang ikut terhapus: ${related.join(", ")}.\nTindakan ini tidak dapat dibatalkan.`,
                          )
                        ) {
                          return;
                        }
                        setDeletingCompetition(competition.id);
                        void deleteCompetition(competition.id)
                          .then(() => {
                            if (isEditing) setEditingCompetition(null);
                            notify("Mata lomba dan data terkait berhasil dihapus.");
                          })
                          .catch((error: unknown) => {
                            console.error("Gagal menghapus mata lomba.", error);
                            notify("Mata lomba gagal dihapus.", true);
                          })
                          .finally(() => setDeletingCompetition(""));
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                      {deletingCompetition === competition.id
                        ? "Menghapus…"
                        : "Hapus"}
                    </button>
                  </div>
                  {isEditing && editingCompetition ? (
                    <form
                      id={`competition-editor-${competition.id}`}
                      className="competition-editor"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const names = editingCompetition.criteria.map(
                          (criterion) => criterion.name.trim(),
                        );
                        const weights = editingCompetition.criteria.map(
                          (criterion) => Number(criterion.weight),
                        );
                        const quota = Number(
                          editingCompetition.participantsPerTeam,
                        );
                        const duration =
                          editingCompetition.cbtDurationMinutes.trim() === ""
                            ? null
                            : Number(editingCompetition.cbtDurationMinutes);
                        if (
                          !editingCompetition.title.trim() ||
                          editingCompetition.title.trim().length > 150
                        ) {
                          notify("Nama mata lomba harus berisi 1–150 karakter.", true);
                          return;
                        }
                        if (!Number.isInteger(quota) || quota < 1) {
                          notify(
                            "Jumlah peserta per regu harus berupa bilangan bulat positif.",
                            true,
                          );
                          return;
                        }
                        if (
                          editingCompetition.taskType === "cbt" &&
                          (duration === null ||
                            !Number.isInteger(duration) ||
                            duration < 1)
                        ) {
                          notify(
                            "Atur durasi CBT dalam bilangan bulat positif.",
                            true,
                          );
                          return;
                        }
                        if (
                          !criteriaLocked &&
                          names.some((name) => !name)
                        ) {
                          notify("Lengkapi semua kriteria penilaian.", true);
                          return;
                        }
                        if (
                          !criteriaLocked &&
                          names.some((name) => name.length > 120)
                        ) {
                          notify("Nama kriteria maksimal 120 karakter.", true);
                          return;
                        }
                        if (
                          !criteriaLocked &&
                          new Set(names.map((name) => name.toLowerCase())).size !==
                            names.length
                        ) {
                          notify(
                            "Nama kriteria penilaian tidak boleh duplikat.",
                            true,
                          );
                          return;
                        }
                        if (
                          !criteriaLocked &&
                          (weights.some(
                            (weight, index) =>
                              editingCompetition.criteria[index].weight.trim() ===
                                "" ||
                              !Number.isFinite(weight) ||
                              weight < 0 ||
                              weight > 100,
                          ) ||
                            Math.round(
                              weights.reduce((sum, weight) => sum + weight, 0) *
                                100,
                            ) /
                              100 !==
                              100)
                        ) {
                          notify(
                            "Bobot semua kriteria harus berjumlah tepat 100.",
                            true,
                          );
                          return;
                        }

                        setSavingCompetition(true);
                        void updateCompetition(competition.id, {
                          title: editingCompetition.title.trim(),
                          description: editingCompetition.description.trim(),
                          taskType: editingCompetition.taskType,
                          participantsPerTeam: quota,
                          cbtDurationMinutes:
                            editingCompetition.taskType === "cbt"
                              ? duration
                              : null,
                          pinruOnly: editingCompetition.pinruOnly,
                          criteria:
                            editingCompetition.taskType === "cbt"
                              ? []
                              : criteriaLocked
                                ? competition.criteria
                                : editingCompetition.criteria.map(
                                    (criterion, index) => ({
                                    id: criterion.id || crypto.randomUUID(),
                                    name: names[index],
                                    weight: weights[index],
                                  })),
                        })
                          .then(() => {
                            setEditingCompetition(null);
                            notify("Mata lomba berhasil diperbarui.");
                          })
                          .catch((error: unknown) => {
                            console.error("Gagal memperbarui mata lomba.", error);
                            notify(
                              error instanceof Error
                                ? error.message
                                : "Mata lomba gagal diperbarui.",
                              true,
                            );
                          })
                          .finally(() => setSavingCompetition(false));
                      }}
                    >
                      <div className="school-fields">
                        <label>
                          <span className="field-label">Nama mata lomba</span>
                          <input
                            className="field"
                            maxLength={150}
                            required
                            value={editingCompetition.title}
                            onChange={(event) =>
                              setEditingCompetition((current) =>
                                current
                                  ? { ...current, title: event.target.value }
                                  : current,
                              )
                            }
                          />
                        </label>
                        <label>
                          <span className="field-label">Jenis tugas</span>
                          <select
                            className="field"
                            value={editingCompetition.taskType}
                            onChange={(event) =>
                              setEditingCompetition((current) =>
                                current
                                  ? {
                                      ...current,
                                      taskType: event.target
                                        .value as Competition["taskType"],
                                    }
                                  : current,
                              )
                            }
                          >
                            <option value="live">Penilaian langsung</option>
                            <option value="cbt">Tes berbasis komputer</option>
                            <option value="upload">Unggah berkas / tautan</option>
                          </select>
                        </label>
                        <label>
                          <span className="field-label">Petunjuk singkat</span>
                          <textarea
                            className="field text-area"
                            value={editingCompetition.description}
                            onChange={(event) =>
                              setEditingCompetition((current) =>
                                current
                                  ? {
                                      ...current,
                                      description: event.target.value,
                                    }
                                  : current,
                              )
                            }
                          />
                        </label>
                        <label>
                          <span className="field-label">Peserta per regu</span>
                          <input
                            className="field"
                            type="number"
                            min="1"
                            step="1"
                            value={editingCompetition.participantsPerTeam}
                            required
                            onChange={(event) =>
                              setEditingCompetition((current) =>
                                current
                                  ? {
                                      ...current,
                                      participantsPerTeam: event.target.value,
                                    }
                                  : current,
                              )
                            }
                          />
                        </label>
                        <label className="field-label">
                          <input
                            type="checkbox"
                            checked={editingCompetition.pinruOnly}
                            onChange={(event) =>
                              setEditingCompetition((current) =>
                                current
                                  ? {
                                      ...current,
                                      pinruOnly: event.target.checked,
                                    }
                                  : current,
                              )
                            }
                          />{" "}
                          Hanya Pinru yang boleh diplot
                        </label>
                      </div>
                      {editingCompetition.taskType === "cbt" ? (
                        <>
                          <label>
                            <span className="field-label">Durasi CBT (menit)</span>
                            <input
                              className="field"
                              type="number"
                              min="1"
                              step="1"
                              value={editingCompetition.cbtDurationMinutes}
                              onChange={(event) =>
                                setEditingCompetition((current) =>
                                  current
                                    ? {
                                        ...current,
                                        cbtDurationMinutes: event.target.value,
                                      }
                                    : current,
                                )
                              }
                              required
                            />
                          </label>
                          <p className="field-hint">
                            Nilai CBT dihitung otomatis dari jawaban peserta.
                            Timer dimulai saat peserta menekan tombol Mulai.
                            Atur pertanyaan pada menu Soal CBT.
                          </p>
                        </>
                      ) : (
                        <fieldset
                          className="form-stack criteria-editor"
                          disabled={criteriaLocked}
                        >
                          <legend className="field-label">
                            Kriteria penilaian
                          </legend>
                          {criteriaLocked ? (
                            <p className="field-hint">
                              Kriteria dikunci karena lomba ini sudah memiliki
                              nilai. Nama, petunjuk, dan jenis tugas tetap dapat
                              diedit.
                            </p>
                          ) : (
                            <p className="field-hint">
                              Bobot maksimum semua kriteria harus berjumlah
                              tepat 100 poin.
                            </p>
                          )}
                          {editingCompetition.criteria.map((criterion, index) => (
                          <div className="criteria-editor-row" key={index}>
                            <label>
                              <span className="field-label">
                                Kriteria {index + 1}
                              </span>
                              <input
                                className="field"
                                maxLength={120}
                                required={!criteriaLocked}
                                value={criterion.name}
                                onChange={(event) =>
                                  setEditingCompetition((current) =>
                                    current
                                      ? {
                                          ...current,
                                          criteria: current.criteria.map(
                                            (item, currentIndex) =>
                                              currentIndex === index
                                                ? {
                                                    ...item,
                                                    name: event.target.value,
                                                  }
                                                : item,
                                          ),
                                        }
                                      : current,
                                  )
                                }
                              />
                            </label>
                            <label>
                              <span className="field-label">
                                Bobot maksimum
                              </span>
                              <input
                                className="field"
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                inputMode="decimal"
                                required={!criteriaLocked}
                                value={criterion.weight}
                                onChange={(event) =>
                                  setEditingCompetition((current) =>
                                    current
                                      ? {
                                          ...current,
                                          criteria: current.criteria.map(
                                            (item, currentIndex) =>
                                              currentIndex === index
                                                ? {
                                                    ...item,
                                                    weight: event.target.value,
                                                  }
                                                : item,
                                          ),
                                        }
                                      : current,
                                  )
                                }
                              />
                            </label>
                            <button
                              className="button button-secondary button-small"
                              type="button"
                              aria-label={`Hapus kriteria ${index + 1}`}
                              onClick={() =>
                                setEditingCompetition((current) =>
                                  current
                                    ? {
                                        ...current,
                                        criteria: current.criteria.filter(
                                          (_, currentIndex) =>
                                            currentIndex !== index,
                                        ),
                                      }
                                    : current,
                                )
                              }
                            >
                              <Trash2 aria-hidden="true" />
                              Hapus
                            </button>
                          </div>
                        ))}
                          <button
                            className="button button-secondary button-small"
                            type="button"
                            onClick={() =>
                              setEditingCompetition((current) =>
                                current
                                  ? {
                                      ...current,
                                      criteria: [
                                        ...current.criteria,
                                        { id: "", name: "", weight: "" },
                                      ],
                                    }
                                  : current,
                              )
                            }
                          >
                            <Plus aria-hidden="true" />
                            Tambah kriteria
                          </button>
                        </fieldset>
                      )}
                      <div className="competition-editor-actions">
                        <button
                          className="button button-small"
                          type="submit"
                          disabled={savingCompetition}
                        >
                          {savingCompetition ? "Menyimpan…" : "Simpan perubahan"}
                        </button>
                        <button
                          className="button button-secondary button-small"
                          type="button"
                          disabled={savingCompetition}
                          onClick={() => setEditingCompetition(null)}
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <Flag aria-hidden="true" />
            <strong>Belum ada mata lomba</strong>
            <p>Tambahkan mata lomba untuk mulai menyiapkan kegiatan.</p>
          </div>
        )}
          </section>
        </>
      ) : null}
      {mode === "judges" ? (
        <>
          <PageHeading
            title="Penugasan juri"
            description="Tentukan mata lomba yang dapat dinilai setiap juri."
          />
          <section className="panel panel-pad">
        <SectionHeading
          title="Penugasan per mata lomba"
          detail="Tetapkan juri yang bertanggung jawab menilai setiap pos."
        />
        {!data.judges.length ? (
          <div className="empty-state">
            <Users aria-hidden="true" />
            <strong>Belum ada akun juri</strong>
            <p>
              Buat akun dengan peran Juri pada menu Manajemen akun.
            </p>
          </div>
        ) : !data.competitions.length ? (
          <p className="inline-note">
            Tambahkan mata lomba sebelum menetapkan juri.
          </p>
        ) : !judgeableCompetitions.length ? (
          <p className="inline-note">
            Mata lomba CBT dinilai otomatis dan tidak memerlukan penugasan juri.
          </p>
        ) : (
          <div className="activity-list">
            {judgeableCompetitions.map((competition) => {
              const assigned = data.judgeAssignments.filter(
                (assignment) => assignment.competitionId === competition.id,
              );
              const assignedNames = assigned
                .map(
                  (assignment) =>
                    data.judges.find((judge) => judge.id === assignment.juriId)
                      ?.name,
                )
                .filter((name): name is string => Boolean(name));
              return (
                <div
                  className="activity-row judge-assignment-row"
                  key={competition.id}
                >
                  <span className="activity-copy">
                    <strong>{competition.title}</strong>
                    <span>
                      {assigned.length
                        ? `${assigned.length} juri ditugaskan`
                        : "Belum ada juri yang ditugaskan"}
                    </span>
                  </span>
                  <details className="judge-assignment-picker">
                    <summary
                      className="judge-assignment-trigger"
                      aria-label={
                        assignedNames.length
                          ? `Juri yang ditugaskan: ${assignedNames.join(", ")}. Klik untuk mengubah penugasan ${competition.title}.`
                          : `Pilih juri untuk ${competition.title}`
                      }
                    >
                      <span>
                        {assignedNames.length
                          ? assignedNames.join(", ")
                          : "Pilih satu atau beberapa juri"}
                      </span>
                      <ChevronDown aria-hidden="true" />
                    </summary>
                    <div
                      className="judge-assignment-options"
                      role="group"
                      aria-label={`Daftar juri untuk ${competition.title}`}
                    >
                      <p>Pilih satu atau beberapa juri.</p>
                      {data.judges.map((judge) => {
                        const assignment = assigned.find(
                          (item) => item.juriId === judge.id,
                        );
                        return (
                          <label
                            className="judge-assignment-option"
                            key={judge.id}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(assignment)}
                              disabled={assignmentBusy}
                              onChange={(event) =>
                                void toggleJudgeAssignment(
                                  competition.id,
                                  judge.id,
                                  assignment?.id,
                                  event.target.checked,
                                )
                              }
                            />
                            <span>{judge.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </details>
                </div>
              );
            })}
          </div>
        )}
          </section>
        </>
      ) : null}
      {mode === "panitia" ? (
        <>
          <PageHeading
            title="Penugasan panitia"
            description="Tentukan pos yang dapat dikelola setiap panitia."
          />
          <section className="panel panel-pad">
        <SectionHeading
          title="Penugasan per mata lomba"
          detail="Panitia hanya dapat merilis instruksi dan mencatat kehadiran pada pos yang ditugaskan."
        />
        {!data.eventStaff.length ? (
          <div className="empty-state">
            <Users aria-hidden="true" />
            <strong>Belum ada akun Panitia</strong>
            <p>Buat akun dengan role Panitia pada menu Manajemen akun.</p>
          </div>
        ) : !data.competitions.length ? (
          <p className="inline-note">
            Tambahkan mata lomba sebelum menetapkan Panitia.
          </p>
        ) : (
          <div className="activity-list">
            {data.competitions.map((competition) => {
              const assigned = data.panitiaAssignments.filter(
                (assignment) => assignment.competitionId === competition.id,
              );
              const assignedIds = new Set(
                assigned.map((assignment) => assignment.panitiaId),
              );
              const availableStaff = data.eventStaff.filter(
                (member) => !assignedIds.has(member.id),
              );
              const selectedStaff = availableStaff.some(
                (member) => member.id === selectedPanitia[competition.id],
              )
                ? selectedPanitia[competition.id]
                : (availableStaff[0]?.id ?? "");
              return (
                <div className="activity-row" key={competition.id}>
                  <span className="activity-copy">
                    <strong>{competition.title}</strong>
                    <span>
                      {assigned.length
                        ? assigned
                            .map(
                              (assignment) =>
                                data.eventStaff.find(
                                  (member) =>
                                    member.id === assignment.panitiaId,
                                )?.name,
                            )
                            .filter(Boolean)
                            .join(", ")
                        : "Belum ada Panitia yang ditugaskan"}
                    </span>
                    {assigned.map((assignment) => {
                      const member = data.eventStaff.find(
                        (item) => item.id === assignment.panitiaId,
                      );
                      return (
                        <button
                          className="text-link"
                          disabled={assignmentBusy}
                          key={assignment.id}
                          onClick={() => {
                            setAssignmentBusy(true);
                            void removePanitiaAssignment(assignment.id)
                              .then(() =>
                                notify(
                                  `Penugasan ${member?.name ?? "Panitia"} dihapus.`,
                                ),
                              )
                              .catch((error: unknown) => {
                                console.error(
                                  "Gagal menghapus penugasan Panitia.",
                                  error,
                                );
                                notify("Penugasan Panitia gagal dihapus.", true);
                              })
                              .finally(() => setAssignmentBusy(false));
                          }}
                        >
                          Hapus {member?.name ?? "Panitia"}
                        </button>
                      );
                    })}
                  </span>
                  <div className="form-row">
                    <select
                      aria-label={`Pilih Panitia untuk ${competition.title}`}
                      className="field"
                      disabled={!availableStaff.length || assignmentBusy}
                      value={selectedStaff}
                      onChange={(event) =>
                        setSelectedPanitia((current) => ({
                          ...current,
                          [competition.id]: event.target.value,
                        }))
                      }
                    >
                      {availableStaff.length ? (
                        availableStaff.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.name}
                          </option>
                        ))
                      ) : (
                        <option value="">Semua Panitia sudah ditugaskan</option>
                      )}
                    </select>
                    <button
                      className="button button-small"
                      disabled={!selectedStaff || assignmentBusy}
                      onClick={() => {
                        setAssignmentBusy(true);
                        void assignPanitia(selectedStaff, competition.id)
                          .then(() => notify("Panitia berhasil ditugaskan."))
                          .catch((error: unknown) => {
                            console.error("Gagal menetapkan Panitia.", error);
                            notify("Panitia gagal ditugaskan.", true);
                          })
                          .finally(() => setAssignmentBusy(false));
                      }}
                    >
                      Tugaskan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
          </section>
        </>
      ) : null}
    </>
  );
}

function CompetitionManagement({ notify }: { notify: Notify }) {
  return <CompetitionWorkspace notify={notify} mode="competitions" />;
}

function JudgeAssignmentManagement({ notify }: { notify: Notify }) {
  return <CompetitionWorkspace notify={notify} mode="judges" />;
}

function PanitiaAssignmentManagement({ notify }: { notify: Notify }) {
  return <CompetitionWorkspace notify={notify} mode="panitia" />;
}

function CbtQuestionManagement({ notify }: { notify: Notify }) {
  const { data, saveCompetitionQuestions } = useWorkspace();
  const competitions = data.competitions.filter(
    (competition) => competition.taskType === "cbt",
  );
  const [competitionId, setCompetitionId] = React.useState(
    competitions[0]?.id ?? "",
  );
  const [questions, setQuestions] = React.useState<CbtQuestionDraft[]>([]);
  const [saving, setSaving] = React.useState(false);
  const competition = competitions.find((item) => item.id === competitionId);
  const savedQuestions = data.cbtQuestions.filter(
    (question) => question.competitionId === competitionId,
  );

  React.useEffect(() => {
    if (!competitions.some((item) => item.id === competitionId)) {
      setCompetitionId(competitions[0]?.id ?? "");
    }
  }, [competitionId, competitions]);

  React.useEffect(() => {
    setQuestions(
      savedQuestions.map((question) => ({
        prompt: question.prompt,
        options: [
          question.options[0],
          question.options[1],
          question.options[2],
          question.options[3],
        ],
        correctOption: question.correctOption,
      })),
    );
  }, [competitionId, competition?.currentQuestionSetId]);

  const updateQuestion = (
    questionIndex: number,
    update: (question: CbtQuestionDraft) => CbtQuestionDraft,
  ) => {
    setQuestions((current) =>
      current.map((question, index) =>
        index === questionIndex ? update(question) : question,
      ),
    );
  };

  const addQuestion = () => {
    setQuestions((current) => [
      ...current,
      {
        prompt: "",
        options: ["", "", "", ""],
        correctOption: 0,
      },
    ]);
  };

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!competition) return;

    const normalizedQuestions: CbtQuestionDraft[] = questions.map((question) => {
      const options: CbtQuestionDraft["options"] = [
        question.options[0].trim(),
        question.options[1].trim(),
        question.options[2].trim(),
        question.options[3].trim(),
      ];
      return {
        prompt: question.prompt.trim(),
        options,
        correctOption: question.correctOption,
      };
    });
    if (
      !normalizedQuestions.length ||
      normalizedQuestions.some(
        (question) =>
          !question.prompt ||
          question.prompt.length > 1000 ||
          question.options.some((option) => !option || option.length > 500) ||
          question.correctOption < 0 ||
          question.correctOption > 3,
      )
    ) {
      notify(
        "Lengkapi setiap soal, empat opsi, dan satu jawaban benar.",
        true,
      );
      return;
    }

    setSaving(true);
    try {
      await saveCompetitionQuestions(competition.id, normalizedQuestions);
      notify(
        `Bank soal ${competition.title} berhasil disimpan sebagai versi baru.`,
      );
    } catch (error) {
      console.error("Gagal menyimpan bank soal CBT.", error);
      notify(
        error instanceof Error ? error.message : "Bank soal gagal disimpan.",
        true,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Bank soal CBT"
        description="Buat soal pilihan ganda empat opsi untuk mata lomba berbasis komputer."
        actions={
          <Link className="button button-secondary" href="/operator/competitions">
            Mata lomba
          </Link>
        }
      />
      {competitions.length ? (
        <>
          <section className="panel panel-pad">
            <label>
              <span className="field-label">Mata lomba CBT</span>
              <select
                className="field"
                value={competitionId}
                onChange={(event) => setCompetitionId(event.target.value)}
              >
                {competitions.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <p className="field-hint">
              Nilai dihitung otomatis sebagai persentase jawaban benar dari
              seluruh soal.
            </p>
            <div className="notice" role="note">
              <CircleHelp aria-hidden="true" />
              <p>
                Soal dapat diedit kapan saja. Setiap penyimpanan membuat versi
                baru, peserta yang sudah mulai tetap mengerjakan versi saat
                mereka membuka soal, dan nilai yang sudah masuk tidak berubah.
              </p>
            </div>
          </section>
          <section className="panel panel-pad cbt-editor-panel">
            <SectionHeading
              title={competition?.title ?? "Soal CBT"}
              detail={
                savedQuestions.length
                  ? `${savedQuestions.length} soal pada versi aktif`
                  : "Belum ada bank soal untuk mata lomba ini."
              }
              action={
                <button
                  className="button button-secondary button-small"
                  type="button"
                  onClick={addQuestion}
                >
                  <Plus aria-hidden="true" />
                  Tambah soal
                </button>
              }
            />
            {questions.length ? (
              <form className="cbt-editor-form" onSubmit={save}>
                {questions.map((question, questionIndex) => (
                  <fieldset className="cbt-editor-question" key={questionIndex}>
                    <legend>Soal {questionIndex + 1}</legend>
                    <label>
                      <span className="field-label">Pertanyaan</span>
                      <textarea
                        className="field text-area"
                        maxLength={1000}
                        required
                        value={question.prompt}
                        onChange={(event) =>
                          updateQuestion(questionIndex, (current) => ({
                            ...current,
                            prompt: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <fieldset className="cbt-option-editor">
                      <legend className="field-label">
                        Empat opsi, pilih satu jawaban benar
                      </legend>
                      <div className="cbt-option-grid">
                        {question.options.map((option, optionIndex) => (
                          <div className="cbt-option-row" key={optionIndex}>
                            <input
                              type="radio"
                              name={`cbt-answer-${competitionId}-${questionIndex}`}
                              aria-label={`Tandai opsi ${String.fromCharCode(65 + optionIndex)} sebagai jawaban benar untuk soal ${questionIndex + 1}`}
                              checked={question.correctOption === optionIndex}
                              onChange={() =>
                                updateQuestion(questionIndex, (current) => ({
                                  ...current,
                                  correctOption: optionIndex,
                                }))
                              }
                            />
                            <label className="cbt-option-field">
                              <span>
                                Opsi {String.fromCharCode(65 + optionIndex)}
                              </span>
                              <input
                                className="field"
                                maxLength={500}
                                required
                                value={option}
                                onChange={(event) =>
                                  updateQuestion(questionIndex, (current) => {
                                    const options: CbtQuestionDraft["options"] =
                                      [
                                        current.options[0],
                                        current.options[1],
                                        current.options[2],
                                        current.options[3],
                                      ];
                                    options[optionIndex] = event.target.value;
                                    return { ...current, options };
                                  })
                                }
                              />
                            </label>
                          </div>
                        ))}
                      </div>
                    </fieldset>
                    <button
                      className="button button-danger button-small"
                      type="button"
                      disabled={questions.length === 1}
                      onClick={() =>
                        setQuestions((current) =>
                          current.filter((_, index) => index !== questionIndex),
                        )
                      }
                    >
                      <Trash2 aria-hidden="true" />
                      Hapus soal
                    </button>
                  </fieldset>
                ))}
                <button className="button" type="submit" disabled={saving}>
                  {saving ? "Menyimpan…" : "Simpan bank soal"}
                </button>
              </form>
            ) : (
              <div className="empty-state cbt-empty-state">
                <BookOpen aria-hidden="true" />
                <strong>Bank soal masih kosong</strong>
                <p>Tambahkan soal pertama untuk mulai menyusun CBT.</p>
                <button className="button" type="button" onClick={addQuestion}>
                  Tambah soal pertama
                </button>
              </div>
            )}
          </section>
        </>
      ) : (
        <section className="panel panel-pad empty-state cbt-empty-state">
          <BookOpen aria-hidden="true" />
          <strong>Belum ada mata lomba CBT</strong>
          <p>Buat mata lomba CBT sebelum menambahkan bank soal.</p>
          <Link className="button" href="/operator/competitions">
            Buat mata lomba
          </Link>
        </section>
      )}
    </>
  );
}

function PublicationSettings({ notify }: { notify: Notify }) {
  const {
    data,
    isConnected,
    setLeaderboardPublished,
    setCompetitionLeaderboardPublished,
    saveCompetitionScoreTieBreak,
  } = useWorkspace();
  const [savingPublication, setSavingPublication] = React.useState<string | null>(
    null,
  );
  const [tieOrderDrafts, setTieOrderDrafts] = React.useState<
    Record<string, string[]>
  >({});

  const competitionResults = data.competitions.map((competition) => {
    const standings = getCompetitionStandings(data, competition.id, isConnected);
    const ties = standings.flatMap((category) => category.ties);
    const rosterCount = new Set(
      data.competitionParticipants
        .filter((participant) => participant.competitionId === competition.id)
        .map((participant) => participant.teamId),
    ).size;
    const teamCount = isConnected ? rosterCount : data.teams.length;
    const scoredCount = standings.reduce(
      (total, category) => total + category.teams.length,
      0,
    );
    return {
      competition,
      ties,
      teamCount,
      scoredCount,
      canPublish: ties.every((tie) => tie.resolved),
    };
  });

  const saveLeaderboard = async () => {
    setSavingPublication("leaderboard");
    try {
      await setLeaderboardPublished(!data.leaderboardPublished);
      notify("Pengaturan leaderboard berhasil disimpan.");
    } catch (error) {
      console.error("Gagal mengubah publikasi leaderboard.", error);
      notify("Pengaturan leaderboard gagal disimpan. Coba lagi.", true);
    } finally {
      setSavingPublication(null);
    }
  };

  const saveCompetitionLeaderboard = async (
    competitionId: string,
    published: boolean,
  ) => {
    setSavingPublication(`competition:${competitionId}`);
    try {
      await setCompetitionLeaderboardPublished(competitionId, published);
      notify(
        published
          ? "Hasil mata lomba berhasil diterbitkan."
          : "Publikasi hasil mata lomba dibatalkan.",
      );
    } catch (error) {
      console.error("Gagal mengubah publikasi hasil mata lomba.", error);
      notify(
        error instanceof Error &&
          error.message.includes("Resolve all tied scores")
          ? "Selesaikan urutan regu dengan nilai seri sebelum menerbitkan hasil."
          : "Publikasi hasil mata lomba gagal disimpan. Coba lagi.",
        true,
      );
    } finally {
      setSavingPublication(null);
    }
  };

  const saveTieBreak = async (
    competitionId: string,
    category: "Putra" | "Putri",
    score: number,
    tieKey: string,
    orderedTeamIds: string[],
  ) => {
    setSavingPublication(`tie:${tieKey}`);
    try {
      await saveCompetitionScoreTieBreak(
        competitionId,
        category,
        score,
        orderedTeamIds,
      );
      setTieOrderDrafts((current) => {
        const next = { ...current };
        delete next[tieKey];
        return next;
      });
      notify("Urutan regu dengan nilai seri berhasil disimpan.");
    } catch (error) {
      console.error("Gagal menyimpan urutan regu dengan nilai seri.", error);
      notify("Urutan regu seri gagal disimpan. Muat ulang data dan coba lagi.", true);
    } finally {
      setSavingPublication(null);
    }
  };

  return (
    <>
      <PageHeading
        title="Papan skor & hasil"
        description="Atur kapan leaderboard dan hasil setiap mata lomba dapat diakses peserta."
      />
      <div className="content-grid">
        <section className="panel panel-pad">
          <SectionHeading
            title="Akses publik"
            detail="Perubahan berlaku untuk seluruh peserta dalam kegiatan."
          />
          <div className="toggle-row">
            <span className="toggle-copy">
              <strong>Leaderboard juara umum</strong>
              <span>
                {data.leaderboardPublished
                  ? "Peserta dapat melihat akumulasi poin medali setiap regu."
                  : "Peringkat juara umum hanya terlihat oleh operator."}
              </span>
            </span>
            <SwitchControl
              checked={data.leaderboardPublished}
              label="Rilis leaderboard juara umum"
              disabled={savingPublication !== null}
              onChange={() => void saveLeaderboard()}
            />
          </div>
        </section>
        <section
          className="panel panel-pad competition-publication-panel"
          style={{ gridColumn: "1 / -1" }}
        >
          <SectionHeading
            title="Leaderboard tiap mata lomba"
            detail="Hasil dapat diterbitkan terpisah. Regu tanpa nilai disahkan belum masuk peringkat."
          />
          {competitionResults.length ? (
            <div className="competition-publication-list">
              {competitionResults.map(
                ({ competition, ties, teamCount, scoredCount, canPublish }) => (
                  <article
                    className="competition-publication-item"
                    key={competition.id}
                  >
                    <div className="competition-publication-heading">
                      <div>
                        <h3>{competition.title}</h3>
                        <p>
                          Nilai disahkan untuk {scoredCount} dari {teamCount} regu
                          peserta.
                        </p>
                      </div>
                      <SwitchControl
                        checked={
                          competition.leaderboardPublished ??
                          !isConnected
                        }
                        label={`Terbitkan hasil ${competition.title}`}
                        disabled={
                          savingPublication !== null ||
                          (!canPublish &&
                            !(competition.leaderboardPublished ?? !isConnected))
                        }
                        onChange={() =>
                          void saveCompetitionLeaderboard(
                            competition.id,
                            !(competition.leaderboardPublished ?? !isConnected),
                          )
                        }
                      />
                    </div>
                    {!canPublish ? (
                      <p className="field-hint" role="status">
                        Selesaikan urutan semua regu yang memiliki nilai seri sebelum
                        menerbitkan hasil.
                      </p>
                    ) : null}
                    {ties.length ? (
                      <div className="competition-tie-breaks">
                        {ties.map((tie) => {
                          const tieKey = `${competition.id}:${tie.category}:${tie.score}`;
                          const order =
                            tieOrderDrafts[tieKey] ?? tie.orderedTeamIds;
                          const draftChanged =
                            !tie.resolved ||
                            order.some(
                              (teamId, index) =>
                                teamId !== tie.orderedTeamIds[index],
                            );
                          return (
                            <fieldset className="competition-tie-break" key={tieKey}>
                              <legend>
                                Nilai seri {tie.score.toLocaleString("id-ID")} ·
                                kategori {tie.category}
                              </legend>
                              <p>
                                Atur urutan regu untuk menentukan peringkat dan medali.
                              </p>
                              <div className="competition-tie-break-rows">
                                {order.map((teamId, index) => {
                                  const team = data.teams.find(
                                    (item) => item.id === teamId,
                                  );
                                  if (!team) return null;
                                  return (
                                    <label
                                      className="competition-tie-break-row"
                                      key={teamId}
                                    >
                                      <span>{team.name}</span>
                                      <select
                                        className="filter-select tie-break-select"
                                        aria-label={`Urutan seri ${team.name} kategori ${tie.category}`}
                                        value={index + 1}
                                        onChange={(event) => {
                                          const nextOrder = [...order];
                                          const targetIndex =
                                            Number(event.target.value) - 1;
                                          const displacedTeamId =
                                            nextOrder[targetIndex];
                                          nextOrder[targetIndex] = teamId;
                                          nextOrder[index] = displacedTeamId;
                                          setTieOrderDrafts((current) => ({
                                            ...current,
                                            [tieKey]: nextOrder,
                                          }));
                                        }}
                                      >
                                        {order.map((_, optionIndex) => (
                                          <option
                                            key={optionIndex}
                                            value={optionIndex + 1}
                                          >
                                            Peringkat {optionIndex + 1}
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                  );
                                })}
                              </div>
                              <button
                                className="button"
                                type="button"
                                disabled={
                                  !draftChanged ||
                                  savingPublication !== null
                                }
                                onClick={() =>
                                  void saveTieBreak(
                                    competition.id,
                                    tie.category,
                                    tie.score,
                                    tieKey,
                                    order,
                                  )
                                }
                              >
                                {savingPublication === `tie:${tieKey}`
                                  ? "Menyimpan urutan…"
                                  : "Simpan urutan seri"}
                              </button>
                            </fieldset>
                          );
                        })}
                      </div>
                    ) : null}
                  </article>
                ),
              )}
            </div>
          ) : (
            <div className="empty-state championship-empty">
              <Trophy aria-hidden="true" />
              <strong>Belum ada mata lomba</strong>
              <p>Buat mata lomba sebelum menerbitkan hasilnya.</p>
            </div>
          )}
        </section>
        <section className="panel panel-pad">
          <SectionHeading title="Status verifikasi" />
          <div className="activity-list">
            <div className="activity-row">
              <span className="activity-copy">
                <strong>Nilai disahkan</strong>
                <span>
                  {data.scores.filter((score) => score.status === "approved").length}{" "}
                  dari {data.scores.length} catatan nilai
                </span>
              </span>
              <CheckCircle2 size={18} aria-hidden="true" />
            </div>
            <div className="activity-row">
              <span className="activity-copy">
                <strong>Menunggu tinjauan</strong>
                <span>
                  {data.scores.filter((score) => score.status === "pending_review").length}{" "}
                  catatan dari juri
                </span>
              </span>
              <Clock3 size={18} aria-hidden="true" />
            </div>
            <div className="activity-row">
              <span className="activity-copy">
                <strong>Perlu revisi</strong>
                <span>
                  {data.scores.filter((score) => score.status === "revision_needed").length}{" "}
                  catatan dikembalikan
                </span>
              </span>
              <MessageSquareText size={18} aria-hidden="true" />
            </div>
          </div>
          <div style={{ marginTop: 17 }}>
            <Link className="text-link" href="/operator/scores">
              Buka antrean nilai <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
      <div className="notice" style={{ marginTop: 18 }} role="note">
        <CircleHelp aria-hidden="true" />
        <p>
          {isConnected
            ? "Perubahan tersimpan di Supabase. Tanda tangan digital dan verifikasi kriptografis belum diaktifkan."
            : "Mode data contoh: perubahan hanya berlaku di peramban ini dan tidak dipublikasikan ke peserta."}
        </p>
      </div>
    </>
  );
}

function TeamManagement({ notify }: { notify: Notify }) {
  const {
    data,
    assignParticipants,
    createTeam,
    deleteTeam,
    isConnected,
    refreshWorkspace,
    setTeamPinru,
    updateTeam,
  } = useWorkspace();
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [targetTeam, setTargetTeam] = React.useState(data.teams[0]?.id ?? "");
  const [addMode, setAddMode] = React.useState<"team" | "participant">("team");
  const [newTeamName, setNewTeamName] = React.useState("");
  const [newTeamCategory, setNewTeamCategory] =
    React.useState<Team["category"]>("Putra");
  const [creating, setCreating] = React.useState(false);
  const [newParticipantName, setNewParticipantName] = React.useState("");
  const [newParticipantLoginId, setNewParticipantLoginId] = React.useState("");
  const [newParticipantSchool, setNewParticipantSchool] = React.useState(
    data.schools[0]?.id ?? "",
  );
  const [creatingParticipant, setCreatingParticipant] = React.useState(false);
  const [temporaryPassword, setTemporaryPassword] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [listView, setListView] = React.useState<"teams" | "participants">(
    "teams",
  );
  const [participantTeamFilter, setParticipantTeamFilter] =
    React.useState("all");
  const [editingTeamId, setEditingTeamId] = React.useState<string | null>(null);
  const [editingTeamName, setEditingTeamName] = React.useState("");
  const [teamActionId, setTeamActionId] = React.useState<string | null>(null);
  const [participantTeamSelections, setParticipantTeamSelections] =
    React.useState<Record<string, string>>({});
  const [movingParticipantId, setMovingParticipantId] = React.useState<
    string | null
  >(null);
  React.useEffect(() => {
    if (!data.teams.some((team) => team.id === targetTeam)) {
      setTargetTeam(data.teams[0]?.id ?? "");
    }
  }, [data.teams, targetTeam]);
  React.useEffect(() => {
    if (
      participantTeamFilter !== "all" &&
      participantTeamFilter !== "unassigned" &&
      !data.teams.some((team) => team.id === participantTeamFilter)
    ) {
      setParticipantTeamFilter("all");
    }
  }, [data.teams, participantTeamFilter]);
  React.useEffect(() => {
    if (
      !data.schools.some((school) => school.id === newParticipantSchool) &&
      data.schools.length
    ) {
      setNewParticipantSchool(data.schools[0].id);
    }
  }, [data.schools, newParticipantSchool]);
  const visibleParticipants = data.participants.filter((participant) => {
    const team = getTeam(data, participant.teamId);
    const school = data.schools.find((item) => item.id === participant.schoolId);
    const matchesTeam =
      participantTeamFilter === "all" ||
      (participantTeamFilter === "unassigned" && !participant.teamId) ||
      participant.teamId === participantTeamFilter;
    return `${participant.name} ${team?.name ?? ""} ${school?.name ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase()) && matchesTeam;
  });
  const allVisibleSelected =
    visibleParticipants.length > 0 &&
    visibleParticipants.every((person) => selectedIds.includes(person.id));

  const saveTeamName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTeamId || !editingTeamName.trim()) return;
    setTeamActionId(editingTeamId);
    try {
      await updateTeam(editingTeamId, editingTeamName.trim());
      notify("Nama regu berhasil diperbarui.");
      setEditingTeamId(null);
      setEditingTeamName("");
    } catch (error) {
      console.error("Gagal memperbarui nama regu.", error);
      notify("Nama regu gagal diperbarui. Periksa apakah nama sudah digunakan.", true);
    } finally {
      setTeamActionId(null);
    }
  };

  const removeTeam = async (team: Team) => {
    if (data.certificatesPublished) {
      notify(
        "Tutup akses sertifikat terlebih dahulu sebelum menghapus regu yang sudah masuk rekap.",
        true,
      );
      return;
    }
    const memberIds = data.participants
      .filter((person) => person.teamId === team.id)
      .map((person) => person.id);
    const scoreCount = data.scores.filter((score) => score.teamId === team.id).length;
    const submissionCount = Object.keys(data.submissions).filter((key) =>
      key.startsWith(`${team.id}:`),
    ).length;
    const attendanceCount = Object.keys(data.attendance).filter((key) =>
      key.startsWith(`${team.id}:`),
    ).length;
    const hasRelatedData =
      memberIds.length + scoreCount + submissionCount + attendanceCount > 0;
    const confirmation = hasRelatedData
      ? `Hapus Regu ${team.name}? ${memberIds.length} peserta akan menjadi belum dipetakan. ${scoreCount} nilai, ${submissionCount} kiriman tugas, dan ${attendanceCount} catatan kehadiran terkait juga akan dihapus permanen.`
      : `Hapus Regu ${team.name}? Tindakan ini tidak dapat dibatalkan.`;
    if (!window.confirm(confirmation)) return;

    setTeamActionId(team.id);
    try {
      await deleteTeam(team.id);
      setSelectedIds((ids) => ids.filter((id) => !memberIds.includes(id)));
      setParticipantTeamSelections((selections) => {
        const next = { ...selections };
        memberIds.forEach((id) => delete next[id]);
        return next;
      });
      if (editingTeamId === team.id) {
        setEditingTeamId(null);
        setEditingTeamName("");
      }
      notify(`Regu ${team.name} berhasil dihapus.`);
    } catch (error) {
      console.error("Gagal menghapus regu.", error);
      notify("Regu gagal dihapus. Muat ulang data dan coba lagi.", true);
    } finally {
      setTeamActionId(null);
    }
  };

  const moveParticipant = async (participant: Participant) => {
    const teamId = participantTeamSelections[participant.id] ?? "";
    if (!teamId || teamId === participant.teamId) return;
    setMovingParticipantId(participant.id);
    try {
      await assignParticipants([participant.id], teamId);
      const team = getTeam(data, teamId);
      notify(`${participant.name} dipindahkan ke Regu ${team?.name ?? ""}.`);
      setParticipantTeamSelections((selections) => {
        const next = { ...selections };
        delete next[participant.id];
        return next;
      });
    } catch (error) {
      console.error("Gagal memindahkan peserta ke regu.", error);
      notify("Pemindahan peserta gagal disimpan.", true);
    } finally {
      setMovingParticipantId(null);
    }
  };

  const togglePerson = (id: string) => {
    setSelectedIds((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  };

  const toggleVisible = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(visibleParticipants.map((person) => person.id));
      setSelectedIds((ids) => ids.filter((id) => !visibleIds.has(id)));
    } else {
      setSelectedIds((ids) =>
        Array.from(
          new Set([...ids, ...visibleParticipants.map((person) => person.id)]),
        ),
      );
    }
  };

  const assign = async () => {
    if (!selectedIds.length) {
      notify("Pilih minimal satu peserta untuk dipetakan.", true);
      return;
    }
    if (!targetTeam) {
      notify("Tambahkan regu terlebih dahulu sebelum memetakan peserta.", true);
      return;
    }
    try {
      await assignParticipants(selectedIds, targetTeam);
      notify(`${selectedIds.length} peserta dipetakan ke Regu ${getTeam(data, targetTeam)?.name}.`);
      setParticipantTeamSelections((selections) => {
        const next = { ...selections };
        selectedIds.forEach((id) => delete next[id]);
        return next;
      });
      setSelectedIds([]);
    } catch (error) {
      console.error("Gagal memetakan peserta ke regu.", error);
      notify("Pemetaan peserta gagal disimpan.", true);
    }
  };

  const createParticipant = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    setTemporaryPassword("");
    setCreatingParticipant(true);
    try {
      const response = await fetch("/api/operator/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          loginId: newParticipantLoginId,
          fullName: newParticipantName,
          role: "peserta",
          teamId: null,
          schoolId: newParticipantSchool,
          isPinru: false,
        }),
      });
      const payload: unknown = await response.json();
      if (!isJsonRecord(payload)) {
        throw new Error("Respons pembuatan akun peserta tidak valid.");
      }
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string"
            ? payload.error
            : "Akun peserta gagal dibuat.",
        );
      }
      if (
        !isManagedAccount(payload.account) ||
        typeof payload.temporaryPassword !== "string"
      ) {
        throw new Error("Server tidak mengembalikan informasi akun yang valid.");
      }
      setTemporaryPassword(payload.temporaryPassword);
      setNewParticipantName("");
      setNewParticipantLoginId("");
      await refreshWorkspace();
      notify("Peserta berhasil ditambahkan. Bagikan kata sandi secara privat.");
    } catch (error) {
      console.error("Gagal menambahkan peserta.", error);
      notify(
        error instanceof Error ? error.message : "Peserta gagal ditambahkan.",
        true,
      );
    } finally {
      setCreatingParticipant(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Regu & peserta"
        description="Kelola regu dan peserta. Pangkalan dicatat pada profil peserta."
      />
      <section className="panel panel-pad" style={{ marginBottom: 18 }}>
        <SectionHeading
          title={addMode === "team" ? "Tambah regu" : "Tambah peserta"}
          detail={
            addMode === "team"
              ? "Buat regu berdasarkan nama dan kategori."
              : "Buat akun peserta dan pilih pangkalannya."
          }
          action={
            <div role="group" aria-label="Pilih jenis data">
              <button
                className={`button button-small${addMode === "team" ? "" : " button-secondary"}`}
                type="button"
                aria-pressed={addMode === "team"}
                onClick={() => setAddMode("team")}
              >
                Tambah regu
              </button>{" "}
              <button
                className={`button button-small${addMode === "participant" ? "" : " button-secondary"}`}
                type="button"
                aria-pressed={addMode === "participant"}
                onClick={() => setAddMode("participant")}
              >
                Tambah peserta
              </button>
            </div>
          }
        />
        {addMode === "team" ? (
          <form
            className="form-row"
            onSubmit={(event) => {
              event.preventDefault();
              setCreating(true);
              void createTeam({
                name: newTeamName.trim(),
                category: newTeamCategory,
              })
                .then(() => {
                  setNewTeamName("");
                  notify("Regu berhasil ditambahkan.");
                })
                .catch((error: unknown) => {
                  console.error("Gagal menambahkan regu.", error);
                  notify("Regu gagal ditambahkan.", true);
                })
                .finally(() => setCreating(false));
            }}
          >
            <label>
              <span className="field-label">Nama regu</span>
              <input
                className="field"
                value={newTeamName}
                onChange={(event) => setNewTeamName(event.target.value)}
                maxLength={100}
                required
              />
            </label>
            <label>
              <span className="field-label">Kategori</span>
              <select
                className="field"
                value={newTeamCategory}
                onChange={(event) =>
                  setNewTeamCategory(event.target.value as Team["category"])
                }
              >
                <option value="Putra">Putra</option>
                <option value="Putri">Putri</option>
              </select>
            </label>
            <button className="button button-small" type="submit" disabled={creating}>
              {creating ? "Menyimpan…" : "Tambah regu"}
            </button>
          </form>
        ) : data.schools.length ? (
          <>
            <form className="form-row" onSubmit={createParticipant}>
              <label>
                <span className="field-label">Nama lengkap</span>
                <input
                  className="field"
                  value={newParticipantName}
                  onChange={(event) => setNewParticipantName(event.target.value)}
                  minLength={1}
                  maxLength={150}
                  required
                />
              </label>
              <label>
                <span className="field-label">ID pengguna</span>
                <input
                  className="field"
                  value={newParticipantLoginId}
                  onChange={(event) =>
                    setNewParticipantLoginId(event.target.value)
                  }
                  pattern="[a-z0-9]+([.-][a-z0-9]+)*"
                  title="Gunakan huruf kecil, angka, titik, atau tanda hubung."
                  required
                />
              </label>
              <label>
                <span className="field-label">Pangkalan peserta</span>
                <select
                  className="field"
                  value={newParticipantSchool}
                  onChange={(event) =>
                    setNewParticipantSchool(event.target.value)
                  }
                  required
                >
                  {data.schools.map((school) => (
                    <option value={school.id} key={school.id}>
                      {school.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="button button-small"
                type="submit"
                disabled={
                  !isConnected ||
                  creatingParticipant ||
                  !newParticipantSchool ||
                  !newParticipantName.trim() ||
                  !newParticipantLoginId.trim()
                }
              >
                {creatingParticipant ? "Menyimpan…" : "Tambah peserta"}
              </button>
            </form>
            {!isConnected ? (
              <p className="inline-note" role="note" style={{ marginTop: 12 }}>
                Hubungkan Supabase untuk membuat akun peserta.
              </p>
            ) : null}
            {temporaryPassword ? (
              <div className="notice" role="status" style={{ marginTop: 14 }}>
                <LockKeyhole aria-hidden="true" />
                <p>
                  Kata sandi sementara (bagikan secara privat):{" "}
                  <code>{temporaryPassword}</code>
                </p>
              </div>
            ) : null}
          </>
        ) : (
          <p className="inline-note">
            Tambahkan pangkalan terlebih dahulu pada menu Pangkalan.
          </p>
        )}
      </section>
      <section className="panel panel-pad" style={{ marginBottom: 18 }}>
        <div className="filter-row">
          <label className="field-label" htmlFor="team-management-view">
            Tampilkan daftar
          </label>
          <select
            id="team-management-view"
            className="filter-select"
            value={listView}
            onChange={(event) =>
              setListView(event.target.value as "teams" | "participants")
            }
          >
            <option value="teams">Daftar regu</option>
            <option value="participants">Daftar peserta</option>
          </select>
        </div>
        {listView === "teams" ? (
          <>
            <SectionHeading
              title="Daftar regu"
              detail={`${data.teams.length} regu terdaftar`}
            />
            {!data.teams.length ? (
              <div className="empty-state">
                <Users aria-hidden="true" />
                <strong>Belum ada regu</strong>
                <p>Tambahkan regu terlebih dahulu untuk memetakan peserta.</p>
              </div>
            ) : (
              <div className="activity-list">
                {data.teams.map((team) => {
                  const memberCount = data.participants.filter(
                    (person) => person.teamId === team.id,
                  ).length;
                  const isEditing = editingTeamId === team.id;
                  const isBusy = teamActionId === team.id;
                  return (
                    <div className="activity-row" key={team.id}>
                      <span className="activity-copy">
                        <strong>Regu {team.name}</strong>
                        <span>
                          {team.category} · {memberCount} peserta
                        </span>
                      </span>
                      {isEditing ? (
                        <form
                          className="team-members-inline"
                          onSubmit={(event) => void saveTeamName(event)}
                        >
                          <label
                            className="sr-only"
                            htmlFor={`team-name-${team.id}`}
                          >
                            Nama regu {team.name}
                          </label>
                          <input
                            id={`team-name-${team.id}`}
                            className="field"
                            value={editingTeamName}
                            onChange={(event) =>
                              setEditingTeamName(event.target.value)
                            }
                            maxLength={100}
                            required
                          />
                          <button
                            className="button button-small"
                            type="submit"
                            disabled={isBusy || !editingTeamName.trim()}
                          >
                            {isBusy ? "Menyimpan…" : "Simpan"}
                          </button>
                          <button
                            className="button button-secondary button-small"
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setEditingTeamId(null);
                              setEditingTeamName("");
                            }}
                          >
                            Batal
                          </button>
                        </form>
                      ) : (
                        <div className="team-members-inline">
                          <button
                            className="button button-secondary button-small"
                            type="button"
                            disabled={teamActionId !== null}
                            onClick={() => {
                              setEditingTeamId(team.id);
                              setEditingTeamName(team.name);
                            }}
                          >
                            Edit nama
                          </button>
                          <button
                            className="button button-secondary button-small"
                            type="button"
                            disabled={teamActionId !== null}
                            onClick={() => void removeTeam(team)}
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="filter-row">
              <label className="field-label" htmlFor="participant-team-filter">
                Peserta dari regu
              </label>
              <select
                id="participant-team-filter"
                className="filter-select"
                value={participantTeamFilter}
                onChange={(event) => setParticipantTeamFilter(event.target.value)}
              >
                <option value="all">Semua regu</option>
                <option value="unassigned">Belum dipetakan</option>
                {data.teams.map((team) => (
                  <option value={team.id} key={team.id}>
                    Regu {team.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-row">
              <div className="search-control">
                <Search aria-hidden="true" />
                <label className="sr-only" htmlFor="participant-search">
                  Cari peserta atau pangkalan
                </label>
                <input
                  id="participant-search"
                  className="field"
                  value={search}
                  placeholder="Cari nama peserta atau pangkalan"
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <span className="role-chip">
                {visibleParticipants.length} peserta
              </span>
            </div>
            <div className="filter-row">
              <label className="sr-only" htmlFor="target-team">
                Regu tujuan pemetaan
              </label>
              <select
                id="target-team"
                className="filter-select"
                value={targetTeam}
                disabled={!data.teams.length}
                onChange={(event) => setTargetTeam(event.target.value)}
              >
                {data.teams.map((team) => (
                  <option value={team.id} key={team.id}>
                    Regu {team.name}
                  </option>
                ))}
              </select>
              <button
                className="button button-small"
                disabled={!selectedIds.length || !data.teams.length}
                onClick={() => void assign()}
              >
                Petakan {selectedIds.length || ""}
              </button>
            </div>
            {!visibleParticipants.length ? (
              <div className="empty-state">
                <Search aria-hidden="true" />
                <strong>Tidak ada peserta pada pilihan ini</strong>
                <p>Ubah filter regu atau kata kunci pencarian.</p>
              </div>
            ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="check-cell">
                      <input
                        className="member-select"
                        type="checkbox"
                        aria-label="Pilih semua peserta yang terlihat"
                        checked={allVisibleSelected}
                        onChange={toggleVisible}
                      />
                    </th>
                    <th>Peserta</th>
                    <th>Regu saat ini</th>
                    <th>Pangkalan</th>
                    <th>Peran</th>
                    <th>Pinru</th>
                    <th>Pindahkan regu</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleParticipants.map((person) => {
                    const team = getTeam(data, person.teamId);
                    const school = data.schools.find(
                      (item) => item.id === person.schoolId,
                    );
                    return (
                      <tr key={person.id}>
                        <td>
                          <input
                            className="member-select"
                            type="checkbox"
                            aria-label={`Pilih ${person.name}`}
                            checked={selectedIds.includes(person.id)}
                            onChange={() => togglePerson(person.id)}
                          />
                        </td>
                        <td>
                          <span className="table-primary">{person.name}</span>
                          <span className="table-secondary">{person.id}</span>
                        </td>
                        <td>{team?.name ?? "Belum dipetakan"}</td>
                        <td>{school?.name ?? "Belum dipetakan"}</td>
                        <td>
                          <span className="role-chip">
                            {person.isPinru ? "Pinru" : team ? "Anggota" : "—"}
                          </span>
                        </td>
                        <td>
                          <button
                            className="button button-secondary button-small"
                            type="button"
                            disabled={!team || person.isPinru}
                            onClick={() => {
                              if (!team) return;
                              void setTeamPinru(person.id, team.id)
                                .then(() =>
                                  notify(`${person.name} ditetapkan sebagai Pinru.`),
                                )
                                .catch((error: unknown) => {
                                  console.error("Gagal menetapkan Pinru.", error);
                                  notify(
                                    "Pinru gagal diperbarui. Pastikan peserta anggota regu yang dipilih.",
                                    true,
                                  );
                                });
                            }}
                          >
                            {person.isPinru ? "Pinru saat ini" : "Jadikan Pinru"}
                          </button>
                        </td>
                        <td>
                          <div className="team-members-inline">
                            <label
                              className="sr-only"
                              htmlFor={`participant-team-${person.id}`}
                            >
                              Regu tujuan untuk {person.name}
                            </label>
                            <select
                              id={`participant-team-${person.id}`}
                              className="filter-select"
                              value={
                                participantTeamSelections[person.id] ??
                                person.teamId
                              }
                              disabled={
                                !data.teams.length ||
                                movingParticipantId === person.id
                              }
                              onChange={(event) =>
                                setParticipantTeamSelections((selections) => ({
                                  ...selections,
                                  [person.id]: event.target.value,
                                }))
                              }
                            >
                              {!person.teamId ? (
                                <option value="">Pilih regu</option>
                              ) : null}
                              {data.teams.map((option) => (
                                <option value={option.id} key={option.id}>
                                  {option.name}
                                </option>
                              ))}
                            </select>
                            <button
                              className="button button-secondary button-small"
                              type="button"
                              disabled={
                                movingParticipantId !== null ||
                                !participantTeamSelections[person.id] ||
                                (participantTeamSelections[person.id] ??
                                  person.teamId) === person.teamId
                              }
                              onClick={() => void moveParticipant(person)}
                            >
                              {movingParticipantId === person.id
                                ? "Memindahkan…"
                                : "Pindahkan"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}
          </>
        )}
      </section>
    </>
  );
}

function CbtSupervision({
  competition,
  notify,
}: {
  competition: Competition;
  notify: Notify;
}) {
  const { getCbtProctorAttempts, releaseCbtAttemptLock } = useWorkspace();
  const [attempts, setAttempts] = React.useState<CbtProctorAttempt[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [releasingAttemptId, setReleasingAttemptId] = React.useState("");

  const refresh = React.useCallback(async () => {
    try {
      const currentAttempts = await getCbtProctorAttempts(competition.id);
      setAttempts(currentAttempts);
      setError(null);
    } catch (refreshError) {
      console.error("Gagal memuat daftar pengawasan CBT.", refreshError);
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "Daftar peserta CBT gagal dimuat.",
      );
    } finally {
      setLoading(false);
    }
  }, [competition.id, getCbtProctorAttempts]);

  React.useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 5000);
    return () => window.clearInterval(interval);
  }, [refresh]);

  const authorizeContinuation = async (attemptId: string) => {
    setReleasingAttemptId(attemptId);
    try {
      await releaseCbtAttemptLock(attemptId);
      await refresh();
      notify("Izin melanjutkan CBT berhasil diberikan.");
    } catch (releaseError) {
      console.error("Gagal membuka kunci percobaan CBT.", releaseError);
      notify(
        releaseError instanceof Error
          ? releaseError.message
          : "Izin melanjutkan CBT gagal diberikan.",
        true,
      );
    } finally {
      setReleasingAttemptId("");
    }
  };

  return (
    <section className="panel panel-pad" style={{ marginTop: 18 }}>
      <SectionHeading
        title={`Pengawasan CBT · ${competition.title}`}
        detail="Hanya percobaan pada mata lomba yang ditugaskan kepada Anda yang ditampilkan."
      />
      {error ? (
        <div className="notice auth-error" role="alert">
          <CircleHelp aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : loading ? (
        <p role="status">Memuat peserta CBT…</p>
      ) : attempts.length ? (
        <div className="activity-list">
          {attempts.map((attempt) => (
            <div className="activity-row" key={attempt.attemptId}>
              <span className="activity-copy">
                <strong>Regu {attempt.teamName}</strong>
                <span>
                  {attempt.answeredCount}/{attempt.questionCount} soal terjawab ·{" "}
                  {attempt.violationCount}/3 pelanggaran
                  {attempt.lockedAt ? " · CBT terkunci" : ""}
                </span>
              </span>
              {attempt.lockedAt ? (
                <button
                  className="button button-small"
                  type="button"
                  disabled={Boolean(releasingAttemptId)}
                  onClick={() =>
                    void authorizeContinuation(attempt.attemptId)
                  }
                >
                  <CheckCircle2 aria-hidden="true" />
                  {releasingAttemptId === attempt.attemptId
                    ? "Membuka…"
                    : "Izinkan lanjut"}
                </button>
              ) : (
                <span className="status-pill">Sedang mengerjakan</span>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="field-hint">Tidak ada percobaan CBT aktif saat ini.</p>
      )}
    </section>
  );
}

function EventCoordination({ notify }: { notify: Notify }) {
  const {
    data,
    isConnected,
    currentUserId,
    startCompetitionSession,
    endCompetitionSession,
    setCompetitionTeamCheckin,
  } = useWorkspace();
  const assignedCompetitions = isConnected
    ? data.competitions.filter((item) =>
        data.panitiaAssignments.some(
          (assignment) =>
            assignment.panitiaId === currentUserId &&
            assignment.competitionId === item.id,
        ),
      )
    : data.competitions;
  const [competitionId, setCompetitionId] = React.useState(
    assignedCompetitions[0]?.id ?? "",
  );
  const [startTarget, setStartTarget] = React.useState<Competition | null>(
    null,
  );
  const [startingCompetitionId, setStartingCompetitionId] =
    React.useState("");
  const [endingCompetitionId, setEndingCompetitionId] = React.useState("");
  const [savingCheckinTeamId, setSavingCheckinTeamId] = React.useState("");
  const [sessionCodeDialog, setSessionCodeDialog] = React.useState<{
    competitionId: string;
    code: string;
  } | null>(null);

  React.useEffect(() => {
    if (!assignedCompetitions.some((item) => item.id === competitionId)) {
      setCompetitionId(assignedCompetitions[0]?.id ?? "");
    }
  }, [assignedCompetitions, competitionId]);

  const competition = assignedCompetitions.find(
    (item) => item.id === competitionId,
  );
  const currentSessionId = competition
    ? latestCompetitionSessionId(data, competition.id)
    : undefined;
  const currentSession = data.competitionSessions.find(
    (entry) => entry.id === currentSessionId,
  );
  const activeSession = currentSession?.endedAt === null;
  const attendedCount = data.teams.filter(
    (team) =>
      data.competitionCheckins.some(
        (checkin) =>
          checkin.competitionId === competitionId &&
          checkin.teamId === team.id &&
          checkin.sessionId === currentSessionId,
      ),
  ).length;

  const showSessionCode = (item: Competition, code: string) => {
    if (item.taskType !== "cbt") return;
    setSessionCodeDialog({ competitionId: item.id, code });
  };

  const startSession = async () => {
    if (!startTarget) return;
    const target = startTarget;
    setStartingCompetitionId(target.id);
    try {
      const sessionCode = await startCompetitionSession(target.id);
      setStartTarget(null);
      if (target.taskType === "cbt") {
        showSessionCode(target, sessionCode);
      }
      notify(`Sesi ${target.title} dimulai.`);
    } catch (error) {
      console.error("Gagal memulai sesi mata lomba.", error);
      notify(
        error instanceof Error
          ? error.message
          : "Sesi mata lomba gagal dimulai.",
        true,
      );
    } finally {
      setStartingCompetitionId("");
    }
  };

  const updateTeamCheckin = async (
    teamId: string,
    shouldBePresent: boolean,
  ) => {
    if (!competition || competition.taskType === "cbt") return;
    setSavingCheckinTeamId(teamId);
    try {
      await setCompetitionTeamCheckin(
        competition.id,
        teamId,
        shouldBePresent,
      );
    } catch (error) {
      console.error("Gagal memperbarui kehadiran regu.", error);
      notify(
        error instanceof Error
          ? error.message
          : "Kehadiran regu gagal diperbarui.",
        true,
      );
    } finally {
      setSavingCheckinTeamId("");
    }
  };

  const closeSession = async (item: Competition) => {
    if (
      !window.confirm(
        `Akhiri sesi ${item.title}? Kode tidak dapat digunakan lagi setelah sesi ditutup.`,
      )
    ) {
      return;
    }
    setEndingCompetitionId(item.id);
    try {
      await endCompetitionSession(item.id);
      setSessionCodeDialog((current) =>
        current?.competitionId === item.id ? null : current,
      );
      notify(`Sesi ${item.title} ditutup.`);
    } catch (error) {
      console.error("Gagal menutup sesi mata lomba.", error);
      notify(
        error instanceof Error
          ? error.message
          : "Sesi mata lomba gagal ditutup.",
        true,
      );
    } finally {
      setEndingCompetitionId("");
    }
  };

  return (
    <>
      <PageHeading
        title="Ruang kerja pos kegiatan"
        description="Mulai sesi tanpa menunggu plotting lengkap, lalu pantau kehadiran regu sesuai jenis lombanya."
      />
      {!assignedCompetitions.length ? (
        <div className="empty-state">
          <CalendarCheck aria-hidden="true" />
          <strong>Belum ada mata lomba yang ditugaskan</strong>
          <p>Minta Operator menetapkan mata lomba untuk akun Panitia ini.</p>
        </div>
      ) : (
        <>
          <section className="panel panel-pad">
            <SectionHeading
              title="Penugasan mata lomba"
              detail="Lomba berjuri memakai ceklis kehadiran panitia. Pada CBT, kode sesi dari panitia mencatat kehadiran dan langsung memulai timer."
            />
            {!isConnected ? (
              <div className="notice" role="note">
                <CircleHelp aria-hidden="true" />
                <p>
                  Mulai sesi dan validasi kode memerlukan koneksi Supabase.
                </p>
              </div>
            ) : null}
            <div className="competition-list">
              {assignedCompetitions.map((item) => {
                const latestSessionId = latestCompetitionSessionId(data, item.id);
                const latestSession = data.competitionSessions.find(
                  (entry) => entry.id === latestSessionId,
                );
                const hasPreviousSession = Boolean(latestSession);
                const itemHasActiveSession = latestSession?.endedAt === null;
                return (
                  <article className="competition-item" key={item.id}>
                    <div className="competition-item-summary">
                      <div className="activity-copy">
                        <strong>{item.title}</strong>
                        <span>{item.description || item.id}</span>
                        <span>
                          {item.participantsPerTeam} peserta per regu
                          {item.pinruOnly ? " · Pinru wajib" : ""}
                        </span>
                      </div>
                      <span
                        className={`status-pill${itemHasActiveSession ? " is-approved" : ""}`}
                      >
                        {itemHasActiveSession
                          ? "Sesi berlangsung"
                          : item.isActive
                            ? hasPreviousSession
                              ? "Sesi ditutup"
                              : "Siap dimulai"
                            : "Menunggu Operator merilis"}
                      </span>
                    </div>
                    <p className="field-hint">
                      Sesi dapat dimulai tanpa menunggu plotting peserta selesai.
                    </p>
                    <div className="competition-item-actions">
                      {itemHasActiveSession ? (
                        <>
                          {item.taskType === "cbt" ? (
                            <button
                              className="button button-secondary button-small"
                              type="button"
                              onClick={() => {
                                if (latestSession) {
                                  showSessionCode(item, latestSession.sessionCode);
                                }
                              }}
                            >
                              <ClipboardCheck aria-hidden="true" />
                              Lihat kode
                            </button>
                          ) : null}
                          <button
                            className="button button-danger button-small"
                            type="button"
                            disabled={endingCompetitionId === item.id}
                            onClick={() => void closeSession(item)}
                          >
                            {endingCompetitionId === item.id
                              ? "Menutup…"
                              : "Tutup sesi"}
                          </button>
                        </>
                      ) : (
                        <button
                          className="button button-small"
                          type="button"
                          disabled={
                            !isConnected ||
                            !item.isActive ||
                            startingCompetitionId === item.id
                          }
                          onClick={() => setStartTarget(item)}
                        >
                          <Flag aria-hidden="true" />
                          {startingCompetitionId === item.id
                            ? "Memulai…"
                            : hasPreviousSession
                              ? "Mulai ulang"
                              : "Mulai"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="panel panel-pad" style={{ marginTop: 18 }}>
            <div className="filter-row">
              <label className="field-label" htmlFor="event-competition">
                Mata lomba untuk kehadiran
              </label>
              <select
                id="event-competition"
                className="filter-select"
                value={competitionId}
                onChange={(event) => setCompetitionId(event.target.value)}
              >
                {assignedCompetitions.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
              <span className="role-chip">
                {attendedCount} dari {data.teams.length} regu hadir
              </span>
            </div>
            <SectionHeading
              title={competition?.title ?? "Pilih mata lomba"}
              detail={
                competition?.taskType === "cbt"
                  ? "Kehadiran CBT dicatat otomatis saat Pendamping Regu memasukkan kode sesi; timer langsung dimulai."
                  : "Setelah sesi dimulai, centang regu yang hadir. Regu yang sudah dinilai tidak dapat dihapus dari daftar."
              }
            />
            {!isConnected ? (
              <div className="notice" role="note">
                <CircleHelp aria-hidden="true" />
                <p>
                  Validasi kode dan pencatatan kehadiran memerlukan koneksi
                  Supabase.
                </p>
              </div>
            ) : null}
            <div className="activity-list" style={{ marginTop: 10 }}>
              {data.teams.map((team) => {
                const present = data.competitionCheckins.some(
                  (checkin) =>
                    checkin.teamId === team.id &&
                    checkin.competitionId === competitionId &&
                    checkin.sessionId === currentSessionId,
                );
                const score = getScore(data.scores, team.id, competitionId);
                return (
                  <div className="activity-row" key={team.id}>
                    <span className="activity-copy">
                      <strong>Regu {team.name}</strong>
                      <span>
                        {team.category} ·{" "}
                        {getSubmission(data, team.id, competitionId)?.submitted
                          ? score
                            ? "Tugas sudah dinilai"
                            : "Tugas sudah dikirim"
                          : "Menunggu tugas"}
                      </span>
                    </span>
                    <div className="team-members-inline">
                      {competition?.taskType === "cbt" ? present ? (
                        <span className="status-pill is-approved">
                          <CheckCircle2 aria-hidden="true" />
                          Hadir · Kode sesi
                        </span>
                      ) : (
                        <span className="attendance-count">
                          {activeSession
                            ? "Menunggu kode Pendamping"
                            : "Belum hadir"}
                        </span>
                      ) : activeSession ? (
                        <label
                          className={`competition-attendance-toggle${present ? " is-checked" : ""}${present && score ? " is-locked" : ""}`}
                          title={
                            present && score
                              ? "Kehadiran tidak dapat dihapus setelah penilaian dimulai."
                              : undefined
                          }
                        >
                          <input
                            type="checkbox"
                            checked={present}
                            disabled={
                              !isConnected ||
                              Boolean(savingCheckinTeamId) ||
                              (present && Boolean(score))
                            }
                            aria-label={`Tandai kehadiran regu ${team.name}`}
                            onChange={(event) =>
                              void updateTeamCheckin(
                                team.id,
                                event.target.checked,
                              )
                            }
                          />
                          <span>{present ? "Hadir" : "Tandai hadir"}</span>
                        </label>
                      ) : present ? (
                        <span className="status-pill is-approved">
                          <CheckCircle2 aria-hidden="true" />
                          Hadir
                        </span>
                      ) : (
                        <span className="attendance-count">
                          {currentSession ? "Belum hadir" : "Sesi belum dimulai"}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          {competition?.taskType === "cbt" ? (
            <CbtSupervision competition={competition} notify={notify} />
          ) : null}
        </>
      )}
      {startTarget ? (
        <div
          className="revision-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setStartTarget(null);
          }}
        >
          <section
            aria-labelledby="start-session-title"
            aria-modal="true"
            className="revision-dialog"
            role="dialog"
          >
            <h2 id="start-session-title">Mulai sesi lomba?</h2>
            <p>
              Mulai sesi <strong>{startTarget.title}</strong>
              {startTarget.taskType === "cbt"
                ? " dan tampilkan kode sesi untuk akun Pendamping Regu. Saat kode dimasukkan, kehadiran tercatat dan timer CBT langsung dimulai."
                : ". Setelah sesi dimulai, tandai regu yang hadir pada daftar kehadiran. Plotting peserta tidak perlu menunggu lengkap."}
            </p>
            <div className="revision-dialog-actions">
              <button
                className="button button-secondary"
                type="button"
                disabled={Boolean(startingCompetitionId)}
                onClick={() => setStartTarget(null)}
              >
                Batal
              </button>
              <button
                className="button"
                type="button"
                disabled={Boolean(startingCompetitionId)}
                onClick={() => void startSession()}
              >
                <Flag aria-hidden="true" />
                {startingCompetitionId ? "Memulai…" : "Mulai"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {sessionCodeDialog ? (
        <div
          className="revision-dialog-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSessionCodeDialog(null);
          }}
        >
          <section
            aria-labelledby="session-code-title"
            aria-modal="true"
            className="revision-dialog"
            role="dialog"
          >
            <button
              className="button button-secondary button-small"
              type="button"
              aria-label="Tutup pop-up kode sesi"
              onClick={() => setSessionCodeDialog(null)}
            >
              <X aria-hidden="true" />
            </button>
            <h2 id="session-code-title">
              Kode sesi {getCompetition(data, sessionCodeDialog.competitionId)?.title}
            </h2>
            <p>
              Berikan kode ini kepada Pendamping Regu. Setelah dimasukkan,
              kehadiran otomatis tercatat dan timer CBT dimulai.
            </p>
            <p className="competition-session-code" aria-label="Kode sesi CBT">
              {formatCompetitionSessionCode(sessionCodeDialog.code)}
            </p>
          </section>
        </div>
      ) : null}
    </>
  );
}

    function SubmissionPage({
      competitionId,
      notify,
    }: {
      competitionId: string;
      notify: Notify;
    }) {
      const {
        data,
        submitWork,
        getCbtAttemptQuestions,
        getCbtAttemptState,
        saveCbtAnswers,
        recordCbtTabViolation,
        finalizeCbtAttemptAtDeadline,
        submitCbtAnswers,
        currentUserId,
        isConnected,
      } = useWorkspace();
      const router = useRouter();
      const currentParticipant = data.participants.find(
        (person) => person.id === currentUserId,
      );
      const competition = getCompetition(data, competitionId);
      const companionTeam = data.teams.find(
        (team) => team.pendampingId === currentUserId,
      );
      const currentTeamId =
        currentParticipant?.teamId ??
        companionTeam?.id ??
        (isConnected ? "" : CURRENT_TEAM_ID);
      const canSubmit = isConnected
        ? competition?.taskType === "cbt"
          ? Boolean(companionTeam || currentParticipant?.isPinru)
          : Boolean(currentParticipant?.isPinru)
        : true;
      const [url, setUrl] = React.useState(
        getSubmission(data, currentTeamId, competitionId)?.url ?? "",
      );
      const [answers, setAnswers] = React.useState<Record<string, number>>({});
      const [attemptState, setAttemptState] =
        React.useState<CbtAttemptState | null>(null);
      const [fileName, setFileName] = React.useState("");
      const [quizQuestions, setQuizQuestions] = React.useState<
        CbtAttemptQuestion[]
      >([]);
      const [attemptId, setAttemptId] = React.useState("");
      const [answersDirty, setAnswersDirty] = React.useState(false);
      const [autosaveRetryToken, setAutosaveRetryToken] = React.useState(0);
      const [saveError, setSaveError] = React.useState<string | null>(null);
      const [currentTime, setCurrentTime] = React.useState(Date.now());
      const [finalizing, setFinalizing] = React.useState(false);
      const [finalizationError, setFinalizationError] = React.useState<
        string | null
      >(null);
      const [supervisionError, setSupervisionError] = React.useState<
        string | null
      >(null);
      const answersRef = React.useRef<Record<string, number>>({});
      const answersDirtyRef = React.useRef(false);
      const answerRevisionRef = React.useRef(0);
      const saveQueueRef = React.useRef<Promise<void>>(Promise.resolve());
      const finalizingRef = React.useRef(false);
      const pendingViolationNoticeRef = React.useRef("");
      const [quizLoading, setQuizLoading] = React.useState(false);
      const [quizError, setQuizError] = React.useState<string | null>(null);
      const [submitting, setSubmitting] = React.useState(false);
      const submission = getSubmission(data, currentTeamId, competitionId);
      const existingScore = getScore(data.scores, currentTeamId, competitionId);

      React.useEffect(() => {
        if (
          !competition ||
          competition.taskType !== "cbt" ||
          !canSubmit ||
          !currentTeamId ||
          !isConnected ||
          submission?.submitted
        ) {
          setQuizQuestions([]);
          setAttemptId("");
          setAttemptState(null);
          setAnswers({});
          answersRef.current = {};
          answersDirtyRef.current = false;
          setAnswersDirty(false);
          setQuizLoading(false);
          setQuizError(null);
          return;
        }

        let isCurrent = true;
        setQuizQuestions([]);
        setAttemptId("");
        setAttemptState(null);
        setAnswers({});
        answersRef.current = {};
        answersDirtyRef.current = false;
        setAnswersDirty(false);
        setQuizLoading(true);
        setQuizError(null);
        Promise.all([
          getCbtAttemptState(competition.id),
          getCbtAttemptQuestions(competition.id),
        ])
          .then(([state, questions]) => {
            if (!isCurrent) return;
            if (state && !questions.length) {
              throw new Error("Percobaan CBT tidak memiliki soal yang tersedia.");
            }
            setAttemptState(state);
            setQuizQuestions(questions);
            setAttemptId(state?.attemptId ?? "");
            setAnswers(state?.answers ?? {});
            answersRef.current = state?.answers ?? {};
            answersDirtyRef.current = false;
            setAnswersDirty(false);
            answerRevisionRef.current = state?.answerRevision ?? 0;
          })
          .catch((error: unknown) => {
            if (!isCurrent) return;
            console.error("Gagal memuat soal CBT.", error);
            setQuizError(
              error instanceof Error
                ? error.message
                : "Soal CBT gagal dimuat.",
            );
          })
          .finally(() => {
            if (isCurrent) setQuizLoading(false);
          });

        return () => {
          isCurrent = false;
        };
      }, [
        canSubmit,
        competition?.id,
        competition?.taskType,
        currentTeamId,
        getCbtAttemptQuestions,
        getCbtAttemptState,
        isConnected,
        submission?.submitted,
      ]);

      const saveAnswerSnapshot = React.useCallback(
        (snapshot: Record<string, number>, revision: number) => {
          const saving = saveQueueRef.current.then(async () => {
            const savedRevision = await saveCbtAnswers(
              attemptId,
              snapshot,
              revision,
            );
            answerRevisionRef.current = Math.max(
              answerRevisionRef.current,
              savedRevision,
            );
            setAttemptState((current) =>
              current
                ? { ...current, answerRevision: savedRevision }
                : current,
            );
            if (revision === answerRevisionRef.current) {
              answersDirtyRef.current = false;
              setAnswersDirty(false);
            }
            setSaveError(null);
          });
          saveQueueRef.current = saving.then(
            () => undefined,
            () => undefined,
          );
          return saving;
        },
        [attemptId, saveCbtAnswers],
      );

      React.useEffect(() => {
        if (
          !attemptId ||
          !answersDirty ||
          !answersDirtyRef.current ||
          attemptState?.lockedAt
        ) {
          return;
        }
        const revision = answerRevisionRef.current;
        const snapshot = { ...answers };
        let retryTimeout = 0;
        const timeout = window.setTimeout(() => {
          void saveAnswerSnapshot(snapshot, revision).catch((error: unknown) => {
            console.error("Gagal menyimpan jawaban CBT secara otomatis.", error);
            setSaveError(
              error instanceof Error
                ? error.message
                : "Autosimpan jawaban CBT gagal.",
            );
            retryTimeout = window.setTimeout(() => {
              if (answersDirtyRef.current) {
                setAutosaveRetryToken((current) => current + 1);
              }
            }, 3000);
          });
        }, 400);
        return () => {
          window.clearTimeout(timeout);
          window.clearTimeout(retryTimeout);
        };
      }, [
        answers,
        answersDirty,
        attemptId,
        attemptState?.lockedAt,
        autosaveRetryToken,
        saveAnswerSnapshot,
      ]);

      React.useEffect(() => {
        if (!attemptId || !attemptState || submission?.submitted) return;
        let reportingViolation = false;
        const handleVisibilityChange = () => {
          if (document.visibilityState === "visible") {
            if (pendingViolationNoticeRef.current) {
              notify(pendingViolationNoticeRef.current);
              pendingViolationNoticeRef.current = "";
            }
            return;
          }
          if (reportingViolation) return;
          reportingViolation = true;
          void (async () => {
            try {
              if (answersDirtyRef.current) {
                try {
                  await saveAnswerSnapshot(
                    { ...answersRef.current },
                    answerRevisionRef.current,
                  );
                } catch (error) {
                  console.error(
                    "Autosimpan sebelum pencatatan pelanggaran CBT gagal.",
                    error,
                  );
                  setSaveError(
                    error instanceof Error
                      ? error.message
                      : "Autosimpan sebelum pelanggaran CBT gagal.",
                  );
                }
              }
              const violation = await recordCbtTabViolation(attemptId);
              setAttemptState((current) =>
                current
                  ? {
                      ...current,
                      violationCount: violation.violationCount,
                      lockedAt: violation.lockedAt,
                    }
                  : current,
              );
              const message = violation.lockedAt
                ? "CBT dikunci setelah tiga kali berganti tab. Tunggu Panitia mengizinkan kamu melanjutkan."
                : `Peringatan: terdeteksi berganti tab (${violation.violationCount}/3). Pelanggaran ketiga akan mengunci CBT.`;
              if (document.visibilityState === "visible") notify(message, Boolean(violation.lockedAt));
              else pendingViolationNoticeRef.current = message;
            } catch (error) {
              console.error("Gagal mencatat pelanggaran tab CBT.", error);
              const message =
                error instanceof Error
                  ? error.message
                  : "Pelanggaran tab CBT gagal dicatat.";
              if (document.visibilityState === "visible") notify(message, true);
              else pendingViolationNoticeRef.current = message;
            } finally {
              reportingViolation = false;
            }
          })();
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () =>
          document.removeEventListener(
            "visibilitychange",
            handleVisibilityChange,
          );
      }, [
        attemptId,
        attemptState,
        notify,
        recordCbtTabViolation,
        saveAnswerSnapshot,
        submission?.submitted,
      ]);

      React.useEffect(() => {
        if (
          !attemptState?.lockedAt ||
          !attemptId ||
          submission?.submitted
        ) {
          return;
        }
        const poll = window.setInterval(() => {
          void getCbtAttemptState(competitionId)
            .then((state) => {
              if (!state) return;
              setAttemptState((current) => {
                if (!current) return current;
                if (current.lockedAt && !state.lockedAt) {
                  notify("Panitia mengizinkan CBT dilanjutkan.", false);
                  setSupervisionError(null);
                }
                return {
                  ...current,
                  violationCount: state.violationCount,
                  lockedAt: state.lockedAt,
                };
              });
            })
            .catch((error: unknown) => {
              console.error("Gagal memeriksa status pengawasan CBT.", error);
              setSupervisionError(
                error instanceof Error
                  ? error.message
                  : "Status pengawasan CBT gagal diperiksa.",
              );
            });
        }, 3000);
        return () => window.clearInterval(poll);
      }, [
        attemptId,
        attemptState?.lockedAt,
        competitionId,
        getCbtAttemptState,
        notify,
        submission?.submitted,
      ]);

      React.useEffect(() => {
        if (!attemptState?.deadlineAt || !attemptId || submission?.submitted) {
          return;
        }
        let timeout = 0;
        const tick = () => {
          const now = Date.now();
          setCurrentTime(now);
          const remaining = Date.parse(attemptState.deadlineAt) - now;
          if (remaining > 0) {
            timeout = window.setTimeout(tick, 1000);
            return;
          }
          if (finalizingRef.current) return;
          finalizingRef.current = true;
          setFinalizing(true);
          void finalizeCbtAttemptAtDeadline(attemptId)
            .then((score) => {
              setFinalizationError(null);
              notify(
                `Waktu CBT habis. Jawaban dikirim otomatis. Nilai: ${score.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%.`,
              );
            })
            .catch((error: unknown) => {
              console.error("Gagal mengirim otomatis jawaban CBT.", error);
              setFinalizationError(
                error instanceof Error
                  ? error.message
                  : "Pengiriman otomatis CBT belum berhasil.",
              );
              timeout = window.setTimeout(tick, 5000);
            })
            .finally(() => {
              finalizingRef.current = false;
              setFinalizing(false);
            });
        };
        timeout = window.setTimeout(tick, 1000);
        return () => window.clearTimeout(timeout);
      }, [
        attemptId,
        attemptState?.deadlineAt,
        finalizeCbtAttemptAtDeadline,
        notify,
        submission?.submitted,
      ]);

      if (!competition) {
        return (
          <>
            <PageHeading
              title="Mata lomba tidak ditemukan"
              description="Tautan ini tidak mengarah ke tugas yang tersedia."
            />
            <Link className="button button-secondary" href="/dashboard">
              Kembali ke dashboard
            </Link>
          </>
        );
      }

      const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (
          !competition.isActive &&
          !(competition.taskType === "cbt" && attemptId)
        ) {
          notify("Tugas ini belum dirilis panitia.", true);
          return;
        }
        if (competition.taskType === "upload" && !url.trim() && !fileName) {
          notify("Tambahkan tautan berkas atau pilih nama berkas.", true);
          return;
        }
        try {
          setSubmitting(true);
          if (competition.taskType === "cbt") {
            if (attemptState?.lockedAt) {
              notify(
                "CBT terkunci. Tunggu Panitia mengizinkan kamu melanjutkan.",
                true,
              );
              return;
            }
            if (
              attemptState?.deadlineAt &&
              Date.parse(attemptState.deadlineAt) <= Date.now()
            ) {
              notify(
                "Waktu CBT sudah habis. Jawaban akan dikirim otomatis.",
                true,
              );
              return;
            }
            if (
              !attemptId ||
              quizQuestions.length === 0
            ) {
              notify(
                "Soal CBT belum berhasil dimuat. Muat ulang halaman lalu coba kembali.",
                true,
              );
              return;
            }
            const unansweredCount = quizQuestions.filter(
              (question) =>
                answersRef.current[question.questionId] === undefined,
            ).length;
            if (
              unansweredCount > 0 &&
              !window.confirm(
                `${unansweredCount} soal belum dijawab. Kirim jawaban sekarang? Soal kosong akan dihitung salah.`,
              )
            ) {
              return;
            }
            if (answersDirtyRef.current) {
              await saveAnswerSnapshot(
                { ...answersRef.current },
                answerRevisionRef.current,
              );
            }
            const score = await submitCbtAnswers(
              attemptId,
              answersRef.current,
            );
            notify(
              `Jawaban berhasil dikirim. Nilai otomatis: ${score.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%.`,
            );
          } else {
            await submitWork(
              competition.id,
              url.trim() || `demo-file:${fileName}`,
            );
            notify(
              isConnected
                ? "Tugas berhasil dikirim ke basis data kegiatan."
                : "Tugas berhasil dikirim pada data demo.",
            );
          }
        } catch (error) {
          console.error("Gagal mengirim tugas peserta.", error);
          notify(
            error instanceof Error ? error.message : "Tugas gagal dikirim.",
            true,
          );
        } finally {
          setSubmitting(false);
        }
      };

      const taskTypeCopy: Record<Competition["taskType"], string> = {
        cbt: "Tes berbasis komputer",
        upload: "Unggah hasil atau tautan",
        live: "Penilaian langsung di pos",
      };
      const timeRemaining = attemptState?.deadlineAt
        ? Math.max(0, Date.parse(attemptState.deadlineAt) - currentTime)
        : 0;
      const updateAnswer = (questionId: string, optionIndex: number) => {
        if (
          attemptState?.lockedAt ||
          !attemptState?.deadlineAt ||
          Date.parse(attemptState.deadlineAt) <= Date.now()
        ) {
          return;
        }
        const nextAnswers = {
          ...answersRef.current,
          [questionId]: optionIndex,
        };
        answersRef.current = nextAnswers;
        answerRevisionRef.current += 1;
        answersDirtyRef.current = true;
        setAnswers(nextAnswers);
        setAnswersDirty(true);
      };

      return (
        <>
          <PageHeading
            title={competition.title}
            description="Kerjakan tugas regu dan kirim sebelum batas waktu."
            actions={
              <Link className="button button-secondary" href="/dashboard">
                Kembali
              </Link>
            }
          />
          <div className="submit-layout">
            <section className="panel panel-pad">
              <div className="submission-type">
                {competition.taskType === "cbt" ? (
                  <BookOpen aria-hidden="true" />
                ) : competition.taskType === "upload" ? (
                  <FileText aria-hidden="true" />
                ) : (
                  <Flag aria-hidden="true" />
                )}
                {taskTypeCopy[competition.taskType]}
              </div>
              <p className="submission-instructions">{competition.description}</p>
              {!competition.isActive &&
              !(competition.taskType === "cbt" && attemptId) ? (
                <div className="notice" role="status">
                  <Clock3 aria-hidden="true" />
                  <p>Panitia belum merilis tugas ini. Coba kembali setelah ada pengumuman.</p>
                </div>
              ) : !canSubmit ? (
                <div className="notice" role="note">
                  <LockKeyhole aria-hidden="true" />
                  <p>
                    Hanya Pinru yang dapat mengirim atau memperbarui tugas atas
                    nama regu. Anggota dapat melihat status pengumpulan.
                  </p>
                </div>
              ) : competition.taskType === "cbt" && submission?.submitted ? (
                <div className="notice" role="status">
                  <CheckCircle2 aria-hidden="true" />
                  <p>
                    Jawaban CBT regumu sudah dikirim dan nilainya telah
                    dihitung otomatis.
                  </p>
                </div>
              ) : (
                <form className="form-stack" onSubmit={submit}>
                  {competition.taskType === "cbt" ? (
                    <div className="form-stack">
                      {quizLoading ? (
                        <p role="status">Memuat soal CBT…</p>
                      ) : quizError ? (
                        <div className="notice auth-error" role="alert">
                          <CircleHelp aria-hidden="true" />
                          <p>{quizError}</p>
                        </div>
                      ) : !isConnected ? (
                        <div className="notice" role="note">
                          <CircleHelp aria-hidden="true" />
                          <p>CBT memerlukan koneksi internet agar jawaban tersimpan dan diawasi panitia.</p>
                        </div>
                      ) : !attemptId ? (
                        <div className="form-stack">
                          <p className="field-hint">
                            Durasi ujian:{" "}
                            {competition.cbtDurationMinutes
                              ? `${competition.cbtDurationMinutes} menit`
                              : "belum diatur"}
                            . Timer dimulai otomatis setelah Pendamping Regu
                            memasukkan kode sesi dari Panitia.
                          </p>
                          <div className="notice" role="status">
                            <Clock3 aria-hidden="true" />
                            <p>
                              Belum ada percobaan CBT. Minta Panitia
                              menampilkan kode sesi, lalu masukkan melalui menu
                              Scan Tugas.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="activity-row">
                            <span className="activity-copy">
                              <strong>Sisa waktu</strong>
                              <span>
                                {Math.floor(timeRemaining / 60000)
                                  .toString()
                                  .padStart(2, "0")}
                                :
                                {Math.floor((timeRemaining % 60000) / 1000)
                                  .toString()
                                  .padStart(2, "0")}
                              </span>
                            </span>
                            <Clock3 aria-hidden="true" />
                          </div>
                          <p className="field-hint">
                            Pindah tab dihitung saat halaman CBT tidak terlihat. Pelanggaran: {attemptState?.violationCount ?? 0}/3. Peringatan ketiga mengunci ujian sampai Panitia mengizinkan kamu melanjutkan.
                          </p>
                          {attemptState?.lockedAt ? (
                            <div className="notice auth-error" role="alert">
                              <LockKeyhole aria-hidden="true" />
                              <p>Jawaban dibekukan. Tunggu Panitia yang ditugaskan membuka kembali ujian.</p>
                            </div>
                          ) : null}
                          {finalizing ? (
                            <p role="status">Waktu habis. Mengirim jawaban otomatis…</p>
                          ) : null}
                          {finalizationError ? (
                            <div className="notice auth-error" role="alert">
                              <CircleHelp aria-hidden="true" />
                              <p>Pengiriman otomatis belum selesai: {finalizationError}</p>
                            </div>
                          ) : null}
                          {saveError ? (
                            <div className="notice auth-error" role="alert">
                              <CircleHelp aria-hidden="true" />
                              <p>Autosimpan gagal: {saveError}</p>
                            </div>
                          ) : (
                            <p className="field-hint" role="status">
                              {answersDirty ? "Menyimpan jawaban…" : "Jawaban tersimpan otomatis."}
                            </p>
                          )}
                          {supervisionError ? (
                            <div className="notice auth-error" role="alert">
                              <CircleHelp aria-hidden="true" />
                              <p>Status izin Panitia gagal diperiksa: {supervisionError}</p>
                            </div>
                          ) : null}
                          <p className="field-hint">
                            Pilih satu jawaban pada setiap soal. Nilai akhir
                            dihitung sebagai persentase jawaban benar.
                          </p>
                          {quizQuestions.map((question) => (
                            <fieldset
                              className="quiz-question"
                              key={question.questionId}
                              disabled={
                                Boolean(attemptState?.lockedAt) ||
                                timeRemaining <= 0 ||
                                finalizing
                              }
                            >
                              <legend>
                                <strong>{question.position}.</strong> {question.prompt}
                              </legend>
                              <div className="quiz-options">
                                {question.options.map((option, optionIndex) => (
                                  <label className="quiz-option" key={optionIndex}>
                                    <input
                                      type="radio"
                                      name={`question-${question.questionId}`}
                                      value={optionIndex}
                                      checked={answers[question.questionId] === optionIndex}
                                      onChange={() =>
                                        updateAnswer(question.questionId, optionIndex)
                                      }
                                    />
                                    <span>
                                      {String.fromCharCode(65 + optionIndex)}. {option}
                                    </span>
                                  </label>
                                ))}
                              </div>
                            </fieldset>
                          ))}
                        </>
                      )}
                    </div>
                  ) : competition.taskType === "upload" ? (
                    <>
                      <label>
                        <span className="field-label">Tautan hasil tugas</span>
                        <input
                          className="field"
                          type="url"
                          placeholder="https://drive.google.com/…"
                          value={url.startsWith("demo-file:") ? "" : url}
                          onChange={(event) => setUrl(event.target.value)}
                        />
                        <span className="field-hint">
                          Gunakan tautan Google Drive atau YouTube Unlisted yang
                          dapat dibuka panitia.
                        </span>
                      </label>
                      <label>
                        <span className="field-label">Atau pilih foto hasil</span>
                        <input
                          className="field"
                          type="file"
                          accept="image/*"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            if (file.size > 2 * 1024 * 1024) {
                              setFileName("");
                              notify("Ukuran foto maksimal 2 MB.", true);
                              event.target.value = "";
                              return;
                            }
                            setFileName(file.name);
                          }}
                        />
                        <span className="field-hint">
                          Maksimum 2 MB. Pratinjau ini mencatat nama berkas saja,
                          bukan mengunggah isi berkas.
                        </span>
                      </label>
                    </>
                  ) : (
                    <div className="submission-status">
                      <CalendarCheck aria-hidden="true" />
                      <span>
                        <strong>Penilaian dilakukan langsung di pos</strong>
                        <span>
                          Kehadiran otomatis tercatat saat regu memindai QR lomba.
                        </span>
                      </span>
                    </div>
                  )}
                  {competition.taskType === "live" ? (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        if (data.attendance[`${currentTeamId}:${competition.id}`]) {
                          void submitWork(competition.id, "pos:hadir")
                            .then(() =>
                              notify(
                                isConnected
                              ? "Partisipasi regu berhasil dicatat."
                              : "Partisipasi regu dicatat pada pratinjau.",
                              ),
                            )
                            .catch((error: unknown) => {
                          console.error("Gagal mencatat partisipasi regu.", error);
                          notify("Partisipasi regu gagal dicatat.", true);
                            });
                        } else {
                          notify("Pindai QR lomba untuk mencatat kehadiran regumu terlebih dahulu.", true);
                        }
                      }}
                    >
                      <Check aria-hidden="true" />
                      Catat partisipasi
                    </button>
                  ) : (
                    <button
                      className="button"
                      type="submit"
                      disabled={
                        submitting ||
                        (competition.taskType === "cbt" &&
                          (quizLoading ||
                            Boolean(quizError) ||
                            !quizQuestions.length))
                      }
                    >
                      <Send aria-hidden="true" />
                      {submitting
                        ? "Mengirim…"
                        : competition.taskType === "cbt"
                          ? "Kirim jawaban"
                          : "Kirim tugas"}
                    </button>
                  )}
                </form>
              )}
            </section>
            <aside className="dashboard-column">
              <section className="panel panel-pad">
                <SectionHeading title="Status pengumpulan" />
                <div className="activity-list">
                  <div className="activity-row">
                    <span className="activity-copy">
                      <strong>Regu</strong>
                      <span>{getTeam(data, currentTeamId)?.name}</span>
                    </span>
                    <Users size={18} aria-hidden="true" />
                  </div>
                  <div className="activity-row">
                    <span className="activity-copy">
                      <strong>Status tugas</strong>
                      <span>{submission?.submitted ? "Sudah dikirim" : "Belum dikirim"}</span>
                    </span>
                    {submission?.submitted ? (
                      <CheckCircle2 size={18} aria-hidden="true" />
                    ) : (
                      <Clock3 size={18} aria-hidden="true" />
                    )}
                  </div>
                  <div className="activity-row">
                    <span className="activity-copy">
                      <strong>
                        {competition.taskType === "cbt"
                          ? "Nilai otomatis"
                          : "Penilaian juri"}
                      </strong>
                      <span>
                        {existingScore
                          ? existingScore.status === "approved"
                          ? competition.taskType === "cbt"
                            ? `${existingScore.score}%`
                            : `${existingScore.score} poin disahkan`
                            : existingScore.status === "pending_review"
                              ? "Menunggu tinjauan operator"
                              : existingScore.status === "revision_needed"
                                ? "Juri diminta meninjau ulang"
                                : "Draf juri"
                          : "Belum dinilai"}
                      </span>
                    </span>
                    <ClipboardCheck size={18} aria-hidden="true" />
                  </div>
                </div>
              </section>
              {!isConnected ? (
                <div className="notice" role="note">
                  <CircleHelp aria-hidden="true" />
                  <p>
                    Jawaban pada halaman ini adalah data pratinjau. Data tidak
                    terkirim ke panitia atau Supabase.
                  </p>
                </div>
              ) : null}
              <button
                className="button button-secondary"
                onClick={() => router.push("/dashboard")}
              >
                Kembali ke dashboard
              </button>
            </aside>
          </div>
        </>
      );
    }

    function VerificationPage({ userId }: { userId: string }) {
      const { data, isConnected } = useWorkspace();
      const [certificate, setCertificate] =
        React.useState<PublicCertificate | null>(null);
      const [verificationState, setVerificationState] = React.useState<
        "loading" | "ready" | "error"
      >(isConnected ? "loading" : "ready");
      const [retryCount, setRetryCount] = React.useState(0);
      const demoParticipant = data.participants.find(
        (person) => person.id === CURRENT_PARTICIPANT_ID,
      );
      const participant = isConnected
        ? certificate?.participant
        : demoParticipant;
      const team = isConnected
        ? certificate?.team
        : demoParticipant
          ? getTeam(data, demoParticipant.teamId)
          : getTeam(data, CURRENT_TEAM_ID);
      const school = isConnected
        ? certificate?.school
        : data.schools.find(
            (item) => item.id === demoParticipant?.schoolId,
          );
      const teamScores = certificate
        ? certificate.scores.map((score) => ({
            id: score.id,
            teamId: certificate.team.id,
            competitionId: score.competitionId,
            score: score.score,
            status: "approved" as const,
            feedback: "",
          }))
        : data.competitions.map((competition) =>
            team ? getScore(data.scores, team.id, competition.id) : undefined,
          );
      const allApproved =
        teamScores.length > 0 &&
        teamScores.every((score) => score?.status === "approved");
      const isKnownUser = isConnected
        ? certificate?.userId === userId
        : userId === CURRENT_USER_ID && Boolean(demoParticipant);
      const [fingerprint, setFingerprint] = React.useState("Menghitung sidik data…");
      const scoreTotal = teamScores.reduce(
        (total, score) =>
          total + (score?.status === "approved" ? score.score ?? 0 : 0),
        0,
      );
      const average = allApproved
        ? (scoreTotal / teamScores.length).toFixed(1)
        : "—";

      React.useEffect(() => {
        if (!isConnected) {
          setVerificationState("ready");
          return;
        }
        let active = true;
        setVerificationState("loading");
        const supabase = getSupabaseBrowserClient();
        if (!supabase) {
          setVerificationState("error");
          return () => {
            active = false;
          };
        }
        void (async () => {
          try {
            const { data: result, error } = await supabase.rpc(
              "get_public_certificate",
              { target_user_id: userId },
            );
            if (!active) return;
            if (error) {
              console.error("Gagal memverifikasi sertifikat melalui Supabase.", error);
              setCertificate(null);
              setVerificationState("error");
              return;
            }
            if (result === null) {
              setCertificate(null);
              setVerificationState("ready");
              return;
            }
            const parsed = parsePublicCertificate(result);
            if (!parsed || parsed.userId !== userId) {
              console.error("Respons verifikasi sertifikat tidak valid.");
              setCertificate(null);
              setVerificationState("error");
              return;
            }
            setCertificate(parsed);
            setVerificationState("ready");
          } catch (error: unknown) {
            console.error("Permintaan verifikasi sertifikat gagal.", error);
            if (!active) return;
            setCertificate(null);
            setVerificationState("error");
          }
        })();
        return () => {
          active = false;
        };
      }, [isConnected, retryCount, userId]);

      const fingerprintSource = JSON.stringify({
        userId,
        name: participant?.name,
        team: team?.name,
        school: school?.name,
        scores: teamScores.map((score) => ({
          score: score?.score ?? null,
          status: score?.status ?? "missing",
        })),
      });

      React.useEffect(() => {
        let active = true;
        void window.crypto.subtle
          .digest("SHA-256", new TextEncoder().encode(fingerprintSource))
          .then((digest) => {
            if (!active) return;
            const hex = Array.from(new Uint8Array(digest))
              .map((byte) => byte.toString(16).padStart(2, "0"))
              .join("");
            setFingerprint(`sha256:${hex}`);
          })
          .catch((error: unknown) => {
            console.error("Gagal menghitung sidik data sertifikat.", error);
            if (active) setFingerprint("Sidik data tidak dapat dihitung.");
          });
        return () => {
          active = false;
        };
      }, [fingerprintSource]);

      if (isConnected && verificationState === "loading") {
        return (
          <main className="verify-page">
            <div className="verify-wrap">
              <div className="verify-brand">
                <Logo />
              </div>
              <section className="verify-card" aria-live="polite">
                <div className="verify-head">
                  <span className="verify-status is-pending">
                    <Clock3 aria-hidden="true" />
                    Memeriksa sertifikat
                  </span>
                  <h1>Memeriksa data penerbit</h1>
                  <p>Data sertifikat sedang dicocokkan dengan catatan kegiatan.</p>
                </div>
              </section>
            </div>
          </main>
        );
      }

      if (isConnected && verificationState === "error") {
        return (
          <main className="verify-page">
            <div className="verify-wrap">
              <div className="verify-brand">
                <Logo />
              </div>
              <section className="verify-card" aria-live="polite">
                <div className="verify-head">
                  <span className="verify-status is-pending">
                    <CircleHelp aria-hidden="true" />
                    Pemeriksaan gagal
                  </span>
                  <h1>Sertifikat belum dapat diperiksa</h1>
                  <p>Periksa koneksi, lalu coba lagi.</p>
                </div>
                <div className="verify-body">
                  <button
                    className="button button-secondary"
                    onClick={() => setRetryCount((count) => count + 1)}
                  >
                    Coba lagi
                  </button>
                </div>
              </section>
            </div>
          </main>
        );
      }

      if (!isKnownUser || !participant || !team || !school) {
        return (
          <main className="verify-page">
            <div className="verify-wrap">
              <div className="verify-brand">
                <Logo />
              </div>
              <section className="verify-card">
                <div className="verify-head">
                  <span className="verify-status is-pending">
                    <CircleHelp aria-hidden="true" />
                    ID tidak ditemukan
                  </span>
                  <h1>Sertifikat tidak terdaftar</h1>
                  <p>
                    ID tidak ditemukan atau sertifikat belum diterbitkan. Periksa
                    kembali tautan atau hubungi operator kegiatan.
                  </p>
                </div>
                <div className="verify-body">
                  <Link className="button button-secondary" href="/dashboard">
                    Kembali ke ruang lomba
                  </Link>
                </div>
              </section>
            </div>
          </main>
        );
      }

      const verified = isConnected
        ? Boolean(certificate)
        : allApproved && data.certificatesPublished;
      const issuedAt = certificate?.issuedAt ?? data.certificatesPublishedAt;
      return (
        <main className="verify-page">
          <div className="verify-wrap">
            <div className="verify-brand">
              <Logo />
            </div>
            <section className="verify-card">
              <div className="verify-head">
                <span className={`verify-status${verified ? "" : " is-pending"}`}>
                  {verified ? (
                    <ShieldCheck aria-hidden="true" />
                  ) : (
                    <Clock3 aria-hidden="true" />
                  )}
                  {verified ? "VALID · TERVERIFIKASI" : "BELUM DITERBITKAN"}
                </span>
                <h1>Sertifikat Penghargaan LT-1</h1>
                <p>Gerakan Pramuka Islamiyah · Periode 2026</p>
              </div>
              <div className="verify-body">
                <div className="verify-person">
                  <div>
                    <h2>{participant.name}</h2>
                    <p>
                      Regu {team.name} · {team.category} · {school.name}
                    </p>
                  </div>
                  <div className="verify-score">
                    <strong>{verified ? scoreTotal : "—"}</strong>
                    <span>total poin disahkan</span>
                  </div>
                </div>
                <div className="verify-details">
                  <div className="verify-detail">
                    <span>Pangkalan</span>
                    <strong>{school.name}</strong>
                  </div>
                  <div className="verify-detail">
                    <span>Rata-rata nilai</span>
                    <strong>{average}</strong>
                  </div>
                  <div className="verify-detail">
                    <span>Pembina pramuka</span>
                    <strong>{school.pembinaName}</strong>
                  </div>
                  <div className="verify-detail">
                    <span>Kepala madrasah / Ka Mabigus</span>
                    <strong>{school.headmasterName}</strong>
                  </div>
                  <div className="verify-detail">
                    <span>Tanggal terbit</span>
                    <strong>
                      {verified && issuedAt
                        ? new Intl.DateTimeFormat("id-ID", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          }).format(new Date(issuedAt))
                        : "Belum diterbitkan"}
                    </strong>
                  </div>
                  <div className="verify-detail">
                    <span>ID dokumen</span>
                    <strong>LT1-2026-{participant.id.toUpperCase()}</strong>
                  </div>
                </div>
                <div className="verify-fingerprint">
                  <span>
                    Fingerprint tampilan SHA-256 · bukan tanda tangan elektronik
                  </span>
                  <code>{fingerprint}</code>
                </div>
                <p className="verify-footnote">
                  {isConnected
                    ? "Status valid berasal dari catatan nilai yang disahkan dan tanggal penerbitan di Supabase. Fingerprint tampilan bukan tanda tangan elektronik."
                    : "Halaman ini adalah pratinjau lokal. Fingerprint hanya membantu membandingkan data demo dan bukan bukti keaslian untuk keperluan resmi."}
                </p>
                <div style={{ marginTop: 18 }}>
                  <Link className="text-link" href="/dashboard">
                    Kembali ke ruang lomba <ArrowRight aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </main>
      );
    }

    function AuthPage() {
      const router = useRouter();
      const { isConnected, signIn } = useWorkspace();
      const [loginId, setLoginId] = React.useState("");
      const [password, setPassword] = React.useState("");
      const [busy, setBusy] = React.useState(false);
      const [errorMessage, setErrorMessage] = React.useState("");
      const [deviceNotice, setDeviceNotice] = React.useState("");
      React.useEffect(() => {
        const reason = new URLSearchParams(window.location.search).get("device");
        if (reason === "blocked") {
          setDeviceNotice(
            "Perangkat ini bukan perangkat terdaftar untuk akun tersebut. Hubungi operator untuk mereset perangkat, lalu masuk kembali.",
          );
        } else if (reason === "unregistered") {
          setDeviceNotice(
            "Perangkat ini belum terdaftar. Lanjutkan login untuk mendaftarkannya; jika akun sudah terikat ke perangkat lain, hubungi operator untuk melakukan reset.",
          );
        }
      }, []);
      const submit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setBusy(true);
        setErrorMessage("");
        try {
          if (!isConnected) {
            throw new Error(
              "Koneksi Supabase belum siap. Masukkan Project URL dan publishable key sebelum masuk.",
            );
          }
          await signIn(loginId, password);
          router.push("/dashboard");
        } catch (error) {
          console.error("Autentikasi Supabase gagal.", error);
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Autentikasi gagal. Periksa kembali data akun Anda.",
          );
        } finally {
          setBusy(false);
        }
      };
      return (
        <main className="auth-page">
          <section className="auth-story">
            <Logo light />
            <div className="auth-story-content">
              <h1>Setiap regu punya cerita untuk dituntaskan.</h1>
              <p>
                Satu ruang untuk tugas, penilaian, lencana, dan sertifikat Lomba
                Tingkat 1 Pramuka Islamiyah.
              </p>
            </div>
            <p className="auth-story-foot">
              {isConnected
                ? "Akun dan data kegiatan terhubung ke Supabase."
                : "Akses kegiatan hanya tersedia setelah Supabase dikonfigurasi."}
            </p>
          </section>
          <section className="auth-main">
            <form className="auth-card" onSubmit={submit}>
              <h2>Masuk ke Ruang LT-1</h2>
              <p>
                {isConnected
                  ? "Masuk menggunakan akun yang telah dibuat dan dibagikan oleh operator."
                  : "Akses akun sedang dinonaktifkan sampai koneksi Supabase disiapkan."}
              </p>
              {deviceNotice ? (
                <div className="notice" role="status">
                  <p>{deviceNotice}</p>
                </div>
              ) : null}
              {!isConnected ? (
                <div className="notice auth-error" role="alert">
                  <CircleHelp aria-hidden="true" />
                  <p>
                    Tambahkan NEXT_PUBLIC_SUPABASE_URL dan
                    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local, lalu
                    jalankan ulang aplikasi.
                  </p>
                </div>
              ) : null}
              <div className="form-stack">
                <label>
                  <span className="field-label">ID pengguna</span>
                  <input
                    className="field"
                    type="text"
                    placeholder="contoh: adellia.putri"
                    autoComplete="username"
                    value={loginId}
                    disabled={!isConnected || busy}
                    onChange={(event) => setLoginId(event.target.value)}
                    required
                  />
                </label>
                <label>
                  <span className="field-label">Kata sandi</span>
                  <input
                    className="field"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    disabled={!isConnected || busy}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </label>
                <button
                  className="button"
                  type="submit"
                  disabled={!isConnected || busy}
                >
                  {busy ? "Memproses…" : "Masuk"}
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>
              {errorMessage ? (
                <div className="notice auth-error" role="alert">
                  <CircleHelp aria-hidden="true" />
                  <p>{errorMessage}</p>
                </div>
              ) : null}
              <p className="field-hint">
                Akun dan peran dibuat oleh operator. Jika belum menerima akses,
                hubungi panitia kegiatan.
              </p>
            </form>
          </section>
        </main>
      );
    }

    function EventScheduleWorkspace({
      canEdit,
      notify,
    }: {
      canEdit: boolean;
      notify: Notify;
    }) {
      const {
        data,
        createEventSchedule,
        updateEventSchedule,
        deleteEventSchedule,
      } = useWorkspace();
      const [showForm, setShowForm] = React.useState(false);
      const [editingId, setEditingId] = React.useState<string | null>(null);
      const [draft, setDraft] = React.useState<Omit<EventScheduleItem, "id">>({
        title: "",
        responsiblePerson: "",
        eventDate: "",
        startTime: "",
        endTime: "",
      });
      const [formError, setFormError] = React.useState("");
      const [saving, setSaving] = React.useState(false);
      const [deletingId, setDeletingId] = React.useState<string | null>(null);
      const schedules = [...data.eventSchedules].sort(
        (left, right) =>
          left.eventDate.localeCompare(right.eventDate) ||
          left.startTime.localeCompare(right.startTime),
      );
      const groupedSchedules = schedules.reduce<Record<string, EventScheduleItem[]>>(
        (groups, schedule) => {
          groups[schedule.eventDate] ??= [];
          groups[schedule.eventDate].push(schedule);
          return groups;
        },
        {},
      );

      const resetForm = () => {
        setDraft({
          title: "",
          responsiblePerson: "",
          eventDate: "",
          startTime: "",
          endTime: "",
        });
        setEditingId(null);
        setFormError("");
      };

      const editSchedule = (schedule: EventScheduleItem) => {
        setDraft({
          title: schedule.title,
          responsiblePerson: schedule.responsiblePerson,
          eventDate: schedule.eventDate,
          startTime: schedule.startTime,
          endTime: schedule.endTime,
        });
        setEditingId(schedule.id);
        setFormError("");
        setShowForm(true);
      };

      const submitSchedule = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const title = draft.title.trim();
        const responsiblePerson = draft.responsiblePerson.trim();
        if (!title || !responsiblePerson || !draft.eventDate) {
          setFormError("Lengkapi nama kegiatan, penanggung jawab, dan tanggal.");
          return;
        }
        if (!draft.startTime || !draft.endTime || draft.startTime >= draft.endTime) {
          setFormError("Waktu selesai harus setelah waktu mulai.");
          return;
        }
        const hasOverlap = schedules.some(
          (schedule) =>
            schedule.id !== editingId &&
            schedule.eventDate === draft.eventDate &&
            draft.startTime < schedule.endTime &&
            draft.endTime > schedule.startTime,
        );
        if (hasOverlap) {
          setFormError("Waktu kegiatan bertumpang tindih dengan jadwal lain.");
          return;
        }

        setSaving(true);
        setFormError("");
        const schedule = { ...draft, title, responsiblePerson };
        try {
          if (editingId) {
            await updateEventSchedule(editingId, schedule);
            notify("Jadwal kegiatan diperbarui.");
          } else {
            await createEventSchedule(schedule);
            notify("Jadwal kegiatan ditambahkan.");
          }
          resetForm();
          setShowForm(false);
        } catch (error) {
          console.error("Gagal menyimpan jadwal kegiatan.", error);
          const errorCode = isJsonRecord(error) ? error.code : null;
          setFormError(
            errorCode === "23P01"
              ? "Waktu kegiatan bertumpang tindih dengan jadwal lain."
              : error instanceof Error
                ? error.message
                : "Jadwal kegiatan gagal disimpan.",
          );
        } finally {
          setSaving(false);
        }
      };

      const removeSchedule = async (schedule: EventScheduleItem) => {
        if (
          !window.confirm(
            `Hapus kegiatan "${schedule.title}" dari jadwal?`,
          )
        ) {
          return;
        }
        setDeletingId(schedule.id);
        try {
          await deleteEventSchedule(schedule.id);
          notify("Jadwal kegiatan dihapus.");
        } catch (error) {
          console.error("Gagal menghapus jadwal kegiatan.", error);
          notify(
            error instanceof Error
              ? error.message
              : "Jadwal kegiatan gagal dihapus.",
            true,
          );
        } finally {
          setDeletingId(null);
        }
      };

      const dateLabel = (date: string) => {
        const parsedDate = new Date(`${date}T12:00:00`);
        return Number.isNaN(parsedDate.getTime())
          ? date
          : parsedDate.toLocaleDateString("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            });
      };

      return (
        <>
          <PageHeading
            title="Jadwal kegiatan"
            description={
              canEdit
                ? "Susun rundown multi-hari. Pastikan waktu kegiatan berurutan dan tidak bertumpang tindih."
                : "Rundown kegiatan peserta, disusun menurut tanggal dan waktu."
            }
            actions={
              canEdit ? (
                <button
                  className="button"
                  onClick={() => {
                    if (showForm) {
                      resetForm();
                    }
                    setShowForm((open) => !open);
                  }}
                  type="button"
                >
                  {showForm ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
                  {showForm ? "Tutup formulir" : "Tambah kegiatan"}
                </button>
              ) : null
            }
          />

          {canEdit && showForm ? (
            <section className="schedule-form-card" aria-labelledby="schedule-form-title">
              <div className="section-heading">
                <div>
                  <h2 id="schedule-form-title">
                    {editingId ? "Edit kegiatan" : "Kegiatan baru"}
                  </h2>
                  <p>Waktu selesai harus setelah waktu mulai dan tidak boleh bentrok.</p>
                </div>
              </div>
              <form className="schedule-form" onSubmit={submitSchedule}>
                <label>
                  <span className="field-label">Nama kegiatan</span>
                  <input
                    className="field"
                    maxLength={150}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, title: event.target.value }))
                    }
                    required
                    value={draft.title}
                  />
                </label>
                <label>
                  <span className="field-label">Penanggung jawab</span>
                  <input
                    className="field"
                    maxLength={150}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        responsiblePerson: event.target.value,
                      }))
                    }
                    required
                    value={draft.responsiblePerson}
                  />
                </label>
                <label>
                  <span className="field-label">Tanggal</span>
                  <input
                    className="field"
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, eventDate: event.target.value }))
                    }
                    required
                    type="date"
                    value={draft.eventDate}
                  />
                </label>
                <label>
                  <span className="field-label">Waktu mulai</span>
                  <input
                    className="field"
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, startTime: event.target.value }))
                    }
                    required
                    type="time"
                    value={draft.startTime}
                  />
                </label>
                <label>
                  <span className="field-label">Waktu selesai</span>
                  <input
                    className="field"
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, endTime: event.target.value }))
                    }
                    required
                    type="time"
                    value={draft.endTime}
                  />
                </label>
                {formError ? (
                  <p className="schedule-form-error" role="alert">
                    {formError}
                  </p>
                ) : null}
                <div className="schedule-form-actions">
                  <button className="button" disabled={saving} type="submit">
                    {saving ? "Menyimpan…" : editingId ? "Simpan perubahan" : "Simpan kegiatan"}
                  </button>
                  <button
                    className="button-secondary"
                    disabled={saving}
                    onClick={() => {
                      resetForm();
                      setShowForm(false);
                    }}
                    type="button"
                  >
                    Batal
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          {schedules.length === 0 ? (
            <div className="empty-state schedule-empty-state">
              <CalendarDays aria-hidden="true" />
              <strong>Belum ada jadwal kegiatan</strong>
              <p>
                {canEdit
                  ? "Tambahkan kegiatan pertama untuk mulai menyusun rundown."
                  : "Rundown akan ditampilkan di sini setelah diterbitkan."}
              </p>
            </div>
          ) : (
            <div className="schedule-days">
              {Object.entries(groupedSchedules).map(([date, daySchedules]) => (
                <section className="schedule-day" key={date}>
                  <h2>{dateLabel(date)}</h2>
                  <ol className="schedule-list">
                    {daySchedules.map((schedule) => (
                      <li className="schedule-entry" key={schedule.id}>
                        <div className="schedule-entry-time">
                          <strong>{schedule.startTime}</strong>
                          <span>{schedule.endTime}</span>
                        </div>
                        <div className="schedule-entry-content">
                          <h3>{schedule.title}</h3>
                          <p>Penanggung jawab: {schedule.responsiblePerson}</p>
                        </div>
                        {canEdit ? (
                          <div className="schedule-entry-actions">
                            <button
                              aria-label={`Edit ${schedule.title}`}
                              className="icon-button"
                              onClick={() => editSchedule(schedule)}
                              type="button"
                            >
                              <Pencil aria-hidden="true" />
                            </button>
                            <button
                              aria-label={`Hapus ${schedule.title}`}
                              className="icon-button danger"
                              disabled={deletingId === schedule.id}
                              onClick={() => void removeSchedule(schedule)}
                              type="button"
                            >
                              <Trash2 aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </>
      );
    }

    export function WorkspaceApp({
      view,
      competitionId = "",
      userId = "",
    }: {
      view: View;
      competitionId?: string;
      userId?: string;
    }) {
      const {
        data,
        isConnected,
        authReady,
        dataLoading,
        dataError,
        dataRefreshError,
        session,
        profile,
        refreshWorkspace,
      } = useWorkspace();
      const router = useRouter();
      const [toast, setToast] = React.useState<{ message: string; error: boolean } | null>(
        null,
      );
      const notify = React.useCallback<Notify>((message, isError = false) => {
        setToast({ message, error: isError });
        window.setTimeout(() => setToast(null), 3600);
      }, []);

      const isAuthView = view === "login";
      const requiredRole: Role | null =
        view === "operator" ||
        view === "accounts" ||
        view === "scores" ||
        view === "schools" ||
        view === "teams" ||
        view === "competitions" ||
        view === "cbtQuestions" ||
        view === "judgeAssignments" ||
        view === "panitiaAssignments" ||
        view === "publication" ||
        view === "certificateArchive" ||
        view === "operatorSchedule" ||
        view === "trainingReports"
          ? "operator"
          : view === "juri" || view === "juriDashboard"
            ? "juri"
            : view === "panitia" ||
                view === "panitiaDashboard" ||
                view === "panitiaSchedule" ||
                view === "panitiaAttendance"
              ? "panitia"
              : view === "pendamping" ||
                  view === "pendampingDashboard" ||
                  view === "pendampingPlotting"
                ? "pendamping_regu"
                : ["participant", "attendanceScan"].includes(view)
                ? "peserta"
                : null;
      const roleLanding: Record<Role, string> = {
        peserta: "/dashboard",
        juri: "/juri/dashboard",
        panitia: "/panitia/dashboard",
        operator: "/operator",
        pendamping_regu: "/pendamping/dashboard",
      };

      React.useEffect(() => {
        if (!isConnected || !authReady || isAuthView) return;
        if (!session) {
          router.replace("/login");
        } else if (
          profile &&
          ((requiredRole && profile.role !== requiredRole) ||
            (["scan", "submit"].includes(view) &&
              !["peserta", "pendamping_regu"].includes(profile.role)) ||
            (view === "training" &&
              !["peserta", "pendamping_regu"].includes(profile.role)) ||
            (view === "schedule" &&
              !["peserta", "pendamping_regu"].includes(profile.role)) ||
            (view === "certificates" &&
              !["peserta", "pendamping_regu"].includes(profile.role)))
        ) {
          router.replace(roleLanding[profile.role]);
        }
      }, [
        authReady,
        isAuthView,
        isConnected,
        profile,
        requiredRole,
        router,
        session,
        view,
      ]);

      if (!isConnected && !isAuthView) {
        return (
          <main className="auth-main">
            <section className="auth-card" role="alert">
              <h2>Koneksi Supabase diperlukan</h2>
              <p>
                Halaman kegiatan hanya tersedia untuk akun yang sudah masuk.
                Konfigurasikan URL proyek dan publishable key Supabase terlebih
                dahulu.
              </p>
              <Link className="button" href="/login">
                Ke halaman masuk
              </Link>
            </section>
          </main>
        );
      }

      if (isConnected && !isAuthView) {
        if (!authReady || dataLoading || !session) {
          return (
            <main className="auth-main">
              <p role="status">Memeriksa sesi dan memuat data kegiatan…</p>
            </main>
          );
        }
        if (dataError) {
          return (
            <main className="auth-main">
              <section className="auth-card" role="alert">
                <h2>Data Supabase tidak dapat dimuat</h2>
                <p>{dataError}</p>
                <button className="button" onClick={() => window.location.reload()}>
                  Coba lagi
                </button>
              </section>
            </main>
          );
        }
        if (!profile) {
          return (
            <main className="auth-main">
              <section className="auth-card" role="alert">
                <h2>Profil akun belum tersedia</h2>
                <p>
                  Akun autentikasi ditemukan, tetapi profil aplikasi tidak ada.
                  Pastikan migration Supabase sudah dijalankan atau minta operator
                  memeriksa tabel profiles.
                </p>
              </section>
            </main>
          );
        }
        if (
          (requiredRole && profile.role !== requiredRole) ||
          (["scan", "submit"].includes(view) &&
            !["peserta", "pendamping_regu"].includes(profile.role)) ||
          (view === "training" &&
            !["peserta", "pendamping_regu"].includes(profile.role)) ||
          (view === "schedule" &&
            !["peserta", "pendamping_regu"].includes(profile.role)) ||
          (view === "certificates" &&
            !["peserta", "pendamping_regu"].includes(profile.role))
        ) {
          return (
            <main className="auth-main">
              <p role="status">Membuka ruang kerja sesuai peran akun…</p>
            </main>
          );
        }
      }

      if (view === "login") {
        return <AuthPage />;
      }
      if (view === "verify") {
        return <VerificationPage userId={userId} />;
      }

      let content: React.ReactNode;
      switch (view) {
        case "participant":
          content = <ParticipantDashboard notify={notify} />;
          break;
        case "leaderboard":
          content = <ParticipantLeaderboard />;
          break;
        case "scan":
          content = <ScanTaskPage />;
          break;
        case "attendanceScan":
          content = (
            <>
              <PageHeading
                title="Scan kehadiran"
                description="Pindai QR panitia untuk mencatat kedatangan, izin keluar, kembali, atau kepulangan."
              />
              <ParticipantAttendanceScanner notify={notify} />
            </>
          );
          break;
        case "teamScores":
          content = <ParticipantScoreRecap />;
          break;
        case "profile":
          content = <AccountProfile notify={notify} />;
          break;
        case "submit":
          content = <SubmissionPage competitionId={competitionId} notify={notify} />;
          break;
        case "operator":
          content = <OperatorDashboard />;
          break;
        case "accounts":
          content = <AccountManagement notify={notify} />;
          break;
        case "scores":
          content = <OperatorScores notify={notify} />;
          break;
        case "schools":
          content = <SchoolManagement notify={notify} />;
          break;
        case "teams":
          content = <TeamManagement notify={notify} />;
          break;
        case "competitions":
          content = <CompetitionManagement notify={notify} />;
          break;
        case "cbtQuestions":
          content = <CbtQuestionManagement notify={notify} />;
          break;
        case "judgeAssignments":
          content = <JudgeAssignmentManagement notify={notify} />;
          break;
        case "panitiaAssignments":
          content = <PanitiaAssignmentManagement notify={notify} />;
          break;
        case "publication":
          content = <PublicationSettings notify={notify} />;
          break;
        case "certificateArchive":
          content = <CertificateArchive notify={notify} />;
          break;
        case "certificates":
          content = <CertificateRoom notify={notify} />;
          break;
        case "training":
          content = <TrainingWorkspace notify={notify} />;
          break;
        case "trainingReports":
          content = <TrainingReports notify={notify} />;
          break;
        case "schedule":
          content = <EventScheduleWorkspace canEdit={false} notify={notify} />;
          break;
        case "operatorSchedule":
          content = <EventScheduleWorkspace canEdit notify={notify} />;
          break;
        case "panitiaSchedule":
          content = <EventScheduleWorkspace canEdit notify={notify} />;
          break;
        case "panitiaAttendance":
          content = (
            <>
              <PageHeading
                title="Kehadiran peserta"
                description="Pantau status peserta di bumi perkemahan dan tampilkan QR sesuai aksi."
              />
              <PanitiaAttendanceWorkspace notify={notify} />
            </>
          );
          break;
        case "juriDashboard":
          content = <RoleWorkspaceDashboard role="juri" />;
          break;
        case "panitiaDashboard":
          content = <RoleWorkspaceDashboard role="panitia" />;
          break;
        case "pendampingDashboard":
          content = <RoleWorkspaceDashboard role="pendamping_regu" />;
          break;
        case "pendampingPlotting":
          content = <CompanionCompetitionRoster notify={notify} />;
          break;
        case "juri":
          content = <JuryScoring notify={notify} />;
          break;
        case "panitia":
          content = <EventCoordination notify={notify} />;
          break;
        case "pendamping":
          content = <CompanionRegistration notify={notify} />;
          break;
      }

      return (
        <>
          <WorkspaceFrame view={view} notify={notify}>
            {dataRefreshError ? (
              <div className="notice auth-error" role="alert">
                <CircleHelp aria-hidden="true" />
                <p>
                  {dataRefreshError}{" "}
                  <button
                    className="text-link"
                    onClick={() => void refreshWorkspace()}
                    type="button"
                  >
                    Coba lagi
                  </button>
                </p>
              </div>
            ) : null}
            {content}
          </WorkspaceFrame>
          {toast ? <StateToast message={toast.message} isError={toast.error} /> : null}
        </>
      );
    }

export type { View };
