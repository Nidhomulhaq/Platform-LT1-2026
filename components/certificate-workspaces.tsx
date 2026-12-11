"use client";

import * as React from "react";
import {
  Archive,
  Award,
  CheckCircle2,
  Clock3,
  Download,
  FileCheck2,
  RotateCcw,
} from "lucide-react";
import {
  CERTIFICATE_COMPETITIONS,
  CERTIFICATE_COMPETITION_MAPPINGS,
  CERTIFICATE_DATABASE_TITLES,
  downloadCertificate,
  downloadCertificateArchive,
  parseCertificateIssue,
  type CertificateIssue,
} from "@/lib/certificates";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useWorkspace } from "@/components/workspace-state";

type Notify = (message: string, isError?: boolean) => void;

function messageFromError(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Terjadi kesalahan yang tidak diketahui.";
}

function CertificateHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action ? <div className="heading-actions">{action}</div> : null}
    </header>
  );
}

function formatIssuedDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function formattedSerial(issue: CertificateIssue) {
  return `${String(issue.serial_number).padStart(3, "0")}/SRT/PRAMUKA-ISLAMIYAH/XII/2026`;
}

function CertificateScoreTable({
  issue,
}: {
  issue: CertificateIssue;
}) {
  const scoreByTitle = new Map(
    issue.score_snapshot.map((score) => [score.title, score.rating]),
  );

  return (
    <div className="table-scroll">
      <table className="data-table certificate-score-table">
        <thead>
          <tr>
            <th>No.</th>
            <th>Nama mata lomba</th>
            <th>Predikat</th>
          </tr>
        </thead>
        <tbody>
          {CERTIFICATE_COMPETITIONS.map((title, index) => (
            <tr key={title}>
              <td className="numeric">{index + 1}</td>
              <td>{title}</td>
              <td>
                <strong>{scoreByTitle.get(title) ?? "—"}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CertificateRoom({ notify }: { notify: Notify }) {
  const { currentUserId, isConnected } = useWorkspace();
  const [issue, setIssue] = React.useState<CertificateIssue | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [downloading, setDownloading] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const loadCertificate = async () => {
      if (!isConnected) {
        setLoadError("Hubungkan aplikasi ke Supabase untuk memuat sertifikat.");
        setLoading(false);
        return;
      }
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setLoadError("Koneksi Supabase belum tersedia.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setLoadError(null);
      try {
        const { data, error } = await supabase
          .from("certificate_issues")
          .select("*")
          .eq("recipient_user_id", currentUserId)
          .eq("status", "issued")
          .order("issued_at", { ascending: false });
        if (error) throw error;
        if (!active) return;
        if (data.length > 1) {
          throw new Error("Lebih dari satu sertifikat aktif ditemukan untuk akun ini.");
        }
        setIssue(data[0] ? parseCertificateIssue(data[0]) : null);
      } catch (error) {
        console.error("Gagal memuat sertifikat peserta.", error);
        if (active) setLoadError(messageFromError(error));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadCertificate();
    return () => {
      active = false;
    };
  }, [currentUserId, isConnected]);

  const download = async () => {
    if (!issue) return;
    setDownloading(true);
    try {
      await downloadCertificate(issue);
      notify("Sertifikat berhasil diunduh.");
    } catch (error) {
      console.error("Gagal membuat PDF sertifikat peserta.", error);
      notify(`Sertifikat gagal diunduh: ${messageFromError(error)}`, true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <CertificateHeading
        title="Ruang Kerja Sertifikat"
        description="Sertifikat pribadi peserta dan pendamping regu yang telah diterbitkan operator."
      />
      {loading ? (
        <section className="panel panel-pad certificate-empty" role="status">
          <Clock3 aria-hidden="true" />
          <p>Memuat arsip sertifikat…</p>
        </section>
      ) : loadError ? (
        <section className="panel panel-pad certificate-empty" role="alert">
          <Award aria-hidden="true" />
          <h2>Sertifikat belum dapat dimuat</h2>
          <p>{loadError}</p>
        </section>
      ) : issue ? (
        <section className="panel panel-pad certificate-room-card">
          <div className="certificate-room-heading">
            <div className="certificate-room-icon">
              <FileCheck2 aria-hidden="true" />
            </div>
            <div>
              <span className="status-pill is-approved">
                <CheckCircle2 aria-hidden="true" />
                Diterbitkan
              </span>
              <h2>{issue.recipient_name}</h2>
              <p>
                Regu {issue.team_name} · {issue.recipient_role === "peserta" ? "Peserta" : "Pendamping regu"}
              </p>
            </div>
            <button
              className="button"
              type="button"
              disabled={downloading}
              onClick={() => void download()}
            >
              <Download aria-hidden="true" />
              {downloading ? "Menyiapkan PDF…" : "Unduh sertifikat"}
            </button>
          </div>
          <div className="certificate-issue-meta">
            <div>
              <span>Nomor sertifikat</span>
              <strong>{formattedSerial(issue)}</strong>
            </div>
            <div>
              <span>Tanggal terbit</span>
              <strong>{formatIssuedDate(issue.issued_at)}</strong>
            </div>
          </div>
          <CertificateScoreTable issue={issue} />
        </section>
      ) : (
        <section className="panel panel-pad certificate-empty">
          <Award aria-hidden="true" />
          <h2>Sertifikat belum diterbitkan</h2>
          <p>
            Sertifikat akan muncul di sini setelah operator menerbitkannya. Pastikan
            nama dan regu pada akun Anda sudah benar.
          </p>
        </section>
      )}
    </>
  );
}

interface CertificateRecipient {
  id: string;
  name: string;
  role: "peserta" | "pendamping_regu";
  teamId: string;
  teamName: string;
}

function CertificateArchiveTable({
  issues,
  busyIssueId,
  onDownload,
  onReissue,
}: {
  issues: CertificateIssue[];
  busyIssueId: string | null;
  onDownload: (issue: CertificateIssue) => void;
  onReissue: (issue: CertificateIssue) => void;
}) {
  if (issues.length === 0) {
    return (
      <div className="empty-state certificate-archive-empty">
        <Archive aria-hidden="true" />
        <strong>Belum ada riwayat penerbitan</strong>
        <span>Sertifikat yang diterbitkan akan tercatat di sini.</span>
      </div>
    );
  }

  const issueById = new Map(issues.map((issue) => [issue.id, issue]));
  return (
    <div className="table-scroll">
      <table className="data-table certificate-archive-table">
        <thead>
          <tr>
            <th>Nomor</th>
            <th>Penerima</th>
            <th>Regu</th>
            <th>Status</th>
            <th>Tanggal terbit</th>
            <th>Aksi</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => {
            const replacement = issue.replaced_by
              ? issueById.get(issue.replaced_by)
              : null;
            return (
              <tr key={issue.id}>
                <td>
                  <strong>{String(issue.serial_number).padStart(3, "0")}</strong>
                </td>
                <td>
                  <span className="table-primary">{issue.recipient_name}</span>
                  <span className="table-secondary">
                    {issue.recipient_role === "peserta" ? "Peserta" : "Pendamping regu"}
                  </span>
                </td>
                <td>{issue.team_name}</td>
                <td>
                  {issue.status === "issued" ? (
                    <span className="status-pill is-approved">Terbit</span>
                  ) : (
                    <span className="status-pill is-revision">
                      Diganti{replacement ? ` · ${String(replacement.serial_number).padStart(3, "0")}` : ""}
                    </span>
                  )}
                </td>
                <td>{formatIssuedDate(issue.issued_at)}</td>
                <td>
                  {issue.status === "issued" ? (
                    <div className="table-actions certificate-row-actions">
                      <button
                        className="button button-secondary button-small"
                        type="button"
                        disabled={busyIssueId !== null}
                        onClick={() => onDownload(issue)}
                      >
                        <Download aria-hidden="true" />
                        PDF
                      </button>
                      <button
                        className="button button-secondary button-small"
                        type="button"
                        disabled={busyIssueId !== null}
                        onClick={() => onReissue(issue)}
                      >
                        <RotateCcw aria-hidden="true" />
                        Terbitkan ulang
                      </button>
                    </div>
                  ) : (
                    <span className="table-secondary">Riwayat tersimpan</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function CertificateArchive({ notify }: { notify: Notify }) {
  const { data, isConnected } = useWorkspace();
  const [issues, setIssues] = React.useState<CertificateIssue[]>([]);
  const [nextSerial, setNextSerial] = React.useState<number | null>(null);
  const [startingSerial, setStartingSerial] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [busyIssueId, setBusyIssueId] = React.useState<string | null>(null);
  const [issuing, setIssuing] = React.useState(false);
  const [downloadingAll, setDownloadingAll] = React.useState(false);

  const loadArchive = React.useCallback(async () => {
    if (!isConnected) {
      setLoadError("Hubungkan aplikasi ke Supabase untuk membuka arsip sertifikat.");
      setLoading(false);
      return false;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setLoadError("Koneksi Supabase belum tersedia.");
      setLoading(false);
      return false;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [issueResult, settingsResult] = await Promise.all([
        supabase
          .from("certificate_issues")
          .select("*")
          .order("issued_at", { ascending: false }),
        supabase
          .from("event_settings")
          .select("certificate_next_serial")
          .eq("id", true)
          .maybeSingle(),
      ]);
      if (issueResult.error) throw issueResult.error;
      if (settingsResult.error) throw settingsResult.error;
      setIssues((issueResult.data ?? []).map(parseCertificateIssue));
      setNextSerial(settingsResult.data?.certificate_next_serial ?? null);
      return true;
    } catch (error) {
      console.error("Gagal memuat arsip penerbitan sertifikat.", error);
      setLoadError(messageFromError(error));
      return false;
    } finally {
      setLoading(false);
    }
  }, [isConnected]);

  React.useEffect(() => {
    void loadArchive();
  }, [loadArchive]);

  const recipients = React.useMemo<CertificateRecipient[]>(() => {
    const participants = data.participants.flatMap((participant) => {
      const team = data.teams.find((item) => item.id === participant.teamId);
      return team
        ? [{
            id: participant.id,
            name: participant.name,
            role: "peserta" as const,
            teamId: team.id,
            teamName: team.name,
          }]
        : [];
    });
    const companions = data.companions.flatMap((companion) => {
      const team = data.teams.find((item) => item.pendampingId === companion.id);
      return team
        ? [{
            id: companion.id,
            name: companion.name,
            role: "pendamping_regu" as const,
            teamId: team.id,
            teamName: team.name,
          }]
        : [];
    });
    return [...participants, ...companions].sort(
      (left, right) =>
        left.teamName.localeCompare(right.teamName, "id") ||
        left.name.localeCompare(right.name, "id"),
    );
  }, [data.companions, data.participants, data.teams]);

  const activeIssues = issues.filter((issue) => issue.status === "issued");
  const activeByRecipient = new Map(
    activeIssues
      .filter((issue) => issue.recipient_user_id)
      .map((issue) => [issue.recipient_user_id as string, issue]),
  );
  const unissuedRecipients = recipients.filter(
    (recipient) => !activeByRecipient.has(recipient.id),
  );

  const actualTitles = data.competitions.map((competition) => competition.title);
  const missingTitles = CERTIFICATE_DATABASE_TITLES.filter(
    (title) => !actualTitles.includes(title),
  );
  const extraTitles = actualTitles.filter(
    (title) =>
      !CERTIFICATE_DATABASE_TITLES.includes(
        title as (typeof CERTIFICATE_DATABASE_TITLES)[number],
      ),
  );
  const exactTitlesMatch =
    data.competitions.length === CERTIFICATE_DATABASE_TITLES.length &&
    missingTitles.length === 0 &&
    extraTitles.length === 0;
  const allScoresApproved =
    exactTitlesMatch &&
    data.teams.length > 0 &&
    data.teams.every((team) =>
      CERTIFICATE_COMPETITION_MAPPINGS.every(({ databaseTitle }) => {
        const competition = data.competitions.find(
          (item) => item.title === databaseTitle,
        );
        if (!competition) return false;
        const scores = data.scores.filter(
          (score) =>
            score.teamId === team.id &&
            score.competitionId === competition.id,
        );
        const assignedJudges = data.judgeAssignments.filter(
          (assignment) => assignment.competitionId === competition.id,
        );
        return (
          scores.length > 0 &&
          scores.every(
            (score) => score.status === "approved" && score.score !== null,
          ) &&
          assignedJudges.every((assignment) =>
            scores.some(
              (score) =>
                score.judgeId === assignment.juriId &&
                score.status === "approved" &&
                score.score !== null,
            ),
          )
        );
      }),
    );

  const issueAll = async () => {
    if (unissuedRecipients.length === 0) return;
    const serialToUse =
      nextSerial === null ? Number.parseInt(startingSerial, 10) : null;
    if (
      nextSerial === null &&
      (serialToUse === null ||
        !Number.isInteger(serialToUse) ||
        serialToUse < 1 ||
        serialToUse > 99999)
    ) {
      notify("Masukkan nomor seri awal antara 1 dan 99999.", true);
      return;
    }
    const shownSerial = String(nextSerial ?? serialToUse).padStart(3, "0");
    const confirmed = window.confirm(
      `Terbitkan ${unissuedRecipients.length} sertifikat mulai nomor ${shownSerial}? Nomor seri tidak dapat digunakan ulang.`,
    );
    if (!confirmed) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      notify("Koneksi Supabase belum tersedia.", true);
      return;
    }
    setIssuing(true);
    try {
      const { data: issuedCount, error } = await supabase.rpc(
        "issue_certificates",
        { starting_serial: serialToUse },
      );
      if (error) throw error;
      const archiveRefreshed = await loadArchive();
      notify(
        archiveRefreshed
          ? `${issuedCount} sertifikat berhasil diterbitkan dan diarsipkan.`
          : `${issuedCount} sertifikat telah diterbitkan, tetapi arsip gagal dimuat ulang.`,
        !archiveRefreshed,
      );
    } catch (error) {
      console.error("Gagal menerbitkan sertifikat.", error);
      notify(`Sertifikat gagal diterbitkan: ${messageFromError(error)}`, true);
    } finally {
      setIssuing(false);
    }
  };

  const reissue = async (issue: CertificateIssue) => {
    const confirmed = window.confirm(
      `Terbitkan ulang sertifikat ${String(issue.serial_number).padStart(3, "0")} untuk ${issue.recipient_name}? Sertifikat lama akan ditandai diganti dan nomor baru akan digunakan.`,
    );
    if (!confirmed) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !issue.recipient_user_id) {
      notify("Penerima tidak lagi memiliki akun aktif untuk diterbitkan ulang.", true);
      return;
    }
    setBusyIssueId(issue.id);
    try {
      const { data: newSerial, error } = await supabase.rpc(
        "reissue_certificate",
        { target_user_id: issue.recipient_user_id },
      );
      if (error) throw error;
      const archiveRefreshed = await loadArchive();
      notify(
        archiveRefreshed
          ? `Sertifikat diterbitkan ulang dengan nomor ${String(newSerial).padStart(3, "0")}.`
          : `Sertifikat telah diterbitkan ulang dengan nomor ${String(newSerial).padStart(3, "0")}, tetapi arsip gagal dimuat ulang.`,
        !archiveRefreshed,
      );
    } catch (error) {
      console.error("Gagal menerbitkan ulang sertifikat.", error);
      notify(`Sertifikat gagal diterbitkan ulang: ${messageFromError(error)}`, true);
    } finally {
      setBusyIssueId(null);
    }
  };

  const downloadOne = async (issue: CertificateIssue) => {
    setBusyIssueId(issue.id);
    try {
      await downloadCertificate(issue);
      notify(`Sertifikat ${String(issue.serial_number).padStart(3, "0")} berhasil diunduh.`);
    } catch (error) {
      console.error("Gagal membuat PDF sertifikat dari arsip.", error);
      notify(`PDF sertifikat gagal dibuat: ${messageFromError(error)}`, true);
    } finally {
      setBusyIssueId(null);
    }
  };

  const downloadAll = async () => {
    setDownloadingAll(true);
    try {
      await downloadCertificateArchive(activeIssues);
      notify(`${activeIssues.length} sertifikat berhasil dikemas dalam ZIP.`);
    } catch (error) {
      console.error("Gagal membuat ZIP arsip sertifikat.", error);
      notify(`Arsip sertifikat gagal diunduh: ${messageFromError(error)}`, true);
    } finally {
      setDownloadingAll(false);
    }
  };

  const teamSummary = data.teams
    .map((team) => {
      const teamRecipients = recipients.filter(
        (recipient) => recipient.teamId === team.id,
      );
      const issuedCount = teamRecipients.filter((recipient) =>
        activeByRecipient.has(recipient.id),
      ).length;
      return {
        team,
        total: teamRecipients.length,
        issued: issuedCount,
        missing: teamRecipients.length - issuedCount,
      };
    })
    .filter((entry) => entry.total > 0);

  return (
    <>
      <CertificateHeading
        title="Arsip Sertifikat"
        description="Terbitkan, unduh, dan pantau kelengkapan sertifikat peserta serta pendamping regu."
        action={
          <button
            className="button button-secondary"
            type="button"
            disabled={activeIssues.length === 0 || downloadingAll || loading}
            onClick={() => void downloadAll()}
          >
            <Download aria-hidden="true" />
            {downloadingAll
              ? "Menyiapkan ZIP…"
              : `Unduh semua (${activeIssues.length})`}
          </button>
        }
      />

      {loadError ? (
        <div className="notice auth-error" role="alert">
          <Award aria-hidden="true" />
          <p>{loadError}</p>
          <button className="button button-secondary button-small" onClick={() => void loadArchive()}>
            Coba lagi
          </button>
        </div>
      ) : null}

      <div className="stats-grid certificate-stats">
        <div className="stat-cell">
          <span>Penerima terdaftar</span>
          <strong>{recipients.length}</strong>
          <small>Peserta dan pendamping regu</small>
        </div>
        <div className="stat-cell">
          <span>Sertifikat aktif</span>
          <strong>{activeIssues.length}</strong>
          <small>Sudah diterbitkan</small>
        </div>
        <div className="stat-cell">
          <span>Belum terbit</span>
          <strong>{unissuedRecipients.length}</strong>
          <small>Penerima yang belum memiliki sertifikat</small>
        </div>
        <div className="stat-cell">
          <span>Regu belum lengkap</span>
          <strong>{teamSummary.filter((entry) => entry.missing > 0).length}</strong>
          <small>Masih memiliki penerima yang belum terbit</small>
        </div>
      </div>

      <section className="panel panel-pad certificate-issuance-panel">
        <div className="section-heading">
          <div>
            <h2>Penerbitan sertifikat</h2>
            <p>
              Sertifikat dibuat satu per penerima dengan nilai rata-rata juri yang
              sudah disahkan.
            </p>
          </div>
          <button
            className="button"
            type="button"
            disabled={
              !isConnected ||
              loading ||
              issuing ||
              unissuedRecipients.length === 0 ||
              !allScoresApproved
            }
            onClick={() => void issueAll()}
          >
            <Award aria-hidden="true" />
            {issuing
              ? "Menerbitkan…"
              : `Terbitkan ${unissuedRecipients.length} sertifikat`}
          </button>
        </div>

        {!exactTitlesMatch ? (
          <div className="notice auth-error certificate-readiness" role="status">
            <Clock3 aria-hidden="true" />
            <p>
              Nama mata lomba harus mengikuti pemetaan sertifikat sebelum penerbitan.
              {missingTitles.length
                ? ` Belum ditemukan: ${missingTitles.join(", ")}.`
                : ""}
              {extraTitles.length
                ? ` Mata lomba tambahan di aplikasi: ${extraTitles.join(", ")}.`
                : ""}
            </p>
          </div>
        ) : !allScoresApproved ? (
          <div className="notice certificate-readiness" role="status">
            <Clock3 aria-hidden="true" />
            <p>
              Penerbitan menunggu nilai setiap regu pada seluruh mata lomba
              disahkan operator.
            </p>
          </div>
        ) : unissuedRecipients.length === 0 ? (
          <div className="notice certificate-readiness is-positive" role="status">
            <CheckCircle2 aria-hidden="true" />
            <p>Semua peserta dan pendamping regu sudah memiliki sertifikat aktif.</p>
          </div>
        ) : null}

        {nextSerial === null ? (
          <label className="certificate-starting-serial">
            <span>Nomor seri awal</span>
            <input
              className="text-input"
              type="number"
              min={1}
              max={99999}
              step={1}
              inputMode="numeric"
              value={startingSerial}
              onChange={(event) => setStartingSerial(event.target.value)}
              placeholder="Contoh: 1"
            />
            <small>
              Nomor akan dicetak lima digit dan berlanjut otomatis untuk penerbitan
              berikutnya.
            </small>
          </label>
        ) : (
          <p className="field-hint certificate-next-serial">
            Nomor seri berikutnya:{" "}
            <strong>{String(nextSerial).padStart(3, "0")}</strong>
          </p>
        )}
      </section>

      <section className="panel panel-pad certificate-completeness-panel">
        <div className="section-heading">
          <div>
            <h2>Kelengkapan per regu</h2>
            <p>Jumlah peserta dan pendamping yang sudah atau belum menerima sertifikat.</p>
          </div>
        </div>
        {teamSummary.length ? (
          <div className="certificate-team-list">
            {teamSummary.map(({ team, total, issued, missing }) => (
              <article className="certificate-team-row" key={team.id}>
                <div>
                  <strong>{team.name}</strong>
                  <span>{team.category}</span>
                </div>
                <div
                  className={`certificate-team-progress${missing === 0 ? " is-complete" : ""}`}
                >
                  {missing === 0 ? (
                    <CheckCircle2 aria-hidden="true" />
                  ) : (
                    <Clock3 aria-hidden="true" />
                  )}
                  <strong>
                    {issued} / {total} terbit
                  </strong>
                  {missing > 0 ? <span>{missing} belum terbit</span> : <span>Lengkap</span>}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="field-hint">Belum ada penerima yang terhubung ke regu.</p>
        )}
      </section>

      <section className="panel panel-pad certificate-history-panel">
        <div className="section-heading">
          <div>
            <h2>Riwayat penerbitan</h2>
            <p>
              Snapshot data setiap sertifikat dipertahankan. Sertifikat yang
              diperbarui ditandai sebagai diganti.
            </p>
          </div>
        </div>
        {loading ? (
          <p role="status">Memuat riwayat penerbitan…</p>
        ) : (
          <CertificateArchiveTable
            issues={issues}
            busyIssueId={busyIssueId ?? (downloadingAll ? "archive" : null)}
            onDownload={(issue) => void downloadOne(issue)}
            onReissue={(issue) => void reissue(issue)}
          />
        )}
      </section>
    </>
  );
}
