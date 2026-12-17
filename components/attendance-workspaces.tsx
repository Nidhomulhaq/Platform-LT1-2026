"use client";

import * as React from "react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  CheckCircle2,
  CircleHelp,
  Clock3,
  Copy,
  QrCode,
  RotateCcw,
  UserRound,
  X,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { useWorkspace } from "@/components/workspace-state";

type AttendanceAction = "arrival" | "leave" | "return" | "departure";
type AttendanceStatus = "not_arrived" | "present" | "away" | "departed";
type Notify = (message: string, isError?: boolean) => void;

const actionLabels: Record<AttendanceAction, string> = {
  arrival: "Kedatangan di kemah",
  leave: "Izin keluar dari kemah",
  return: "Kembali ke kemah",
  departure: "Pulang dari kemah",
};

const statusLabels: Record<AttendanceStatus, string> = {
  not_arrived: "Belum datang",
  present: "Di lokasi kemah",
  away: "Sedang di luar kemah",
  departed: "Sudah pulang",
};

const statusClasses: Record<AttendanceStatus, string> = {
  not_arrived: "is-pending",
  present: "is-present",
  away: "is-away",
  departed: "is-departed",
};

type AttendanceEvent = Omit<
  Database["public"]["Tables"]["participant_attendance_events"]["Row"],
  "action"
> & { action: AttendanceAction };

type AttendanceMember = {
  id: string;
  name: string;
  teamName: string;
  status: AttendanceStatus;
  events: AttendanceEvent[];
};

type AttendanceQr = {
  token: string;
  image: string;
};

function isAttendanceAction(value: string): value is AttendanceAction {
  return value === "arrival" || value === "leave" || value === "return" || value === "departure";
}

function isAttendanceStatus(value: string): value is AttendanceStatus {
  return (
    value === "not_arrived" ||
    value === "present" ||
    value === "away" ||
    value === "departed"
  );
}

function formatAttendanceTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function getQrUrl(token: string) {
  const url = new URL("/attendance/scan", window.location.origin);
  url.searchParams.set("token", token);
  return url.toString();
}

export function PanitiaAttendanceWorkspace({ notify }: { notify: Notify }) {
  const [selectedAction, setSelectedAction] =
    React.useState<AttendanceAction>("arrival");
  const [qrCodes, setQrCodes] = React.useState<
    Partial<Record<AttendanceAction, AttendanceQr>>
  >({});
  const [members, setMembers] = React.useState<AttendanceMember[]>([]);
  const [staffNames, setStaffNames] = React.useState<Map<string, string>>(
    () => new Map(),
  );
  const [expandedParticipantId, setExpandedParticipantId] =
    React.useState<string | null>(null);
  const [loadingQr, setLoadingQr] = React.useState(false);
  const [loadingAttendance, setLoadingAttendance] = React.useState(true);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [cancelingEventId, setCancelingEventId] = React.useState("");
  const [qrError, setQrError] = React.useState("");
  const [attendanceError, setAttendanceError] = React.useState("");

  React.useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();
    if (!client) {
      setLoadingQr(false);
      setQrError("Koneksi Supabase diperlukan untuk menyiapkan QR kehadiran.");
      return;
    }

    const loadQrCodes = async () => {
      setLoadingQr(true);
      try {
        const { data, error } = await client.rpc("ensure_attendance_qr_codes");
        if (error) throw error;

        const entries = await Promise.all(
          (data ?? []).map(async (item) => {
            if (!isAttendanceAction(item.action)) {
              throw new Error("Jenis QR kehadiran yang diterima tidak valid.");
            }
            return [
              item.action,
              {
                token: item.token,
                image: await QRCode.toDataURL(getQrUrl(item.token), {
                  width: 320,
                  margin: 2,
                  color: { dark: "#203c2e", light: "#ffffff" },
                }),
              },
            ] as const;
          }),
        );
        if (active) {
          setQrCodes(Object.fromEntries(entries));
          setQrError("");
        }
      } catch (error) {
        console.error("Gagal menyiapkan QR kehadiran.", error);
        if (active) {
          setQrCodes({});
          setQrError(
            error instanceof Error
              ? error.message
              : "QR kehadiran tidak dapat disiapkan.",
          );
        }
      } finally {
        if (active) setLoadingQr(false);
      }
    };

    void loadQrCodes();
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();
    if (!client) {
      setMembers([]);
      setStaffNames(new Map());
      setLoadingAttendance(false);
      setAttendanceError("Koneksi Supabase diperlukan untuk memuat kehadiran.");
      return;
    }

    const loadAttendance = async () => {
      setLoadingAttendance(true);
      try {
        const { data: teamMembers, error: membersError } = await client
          .from("team_members")
          .select("user_id, team_id");
        if (membersError) throw membersError;

        const participantIds = Array.from(
          new Set((teamMembers ?? []).map((member) => member.user_id)),
        );
        if (participantIds.length === 0) {
          if (active) {
            setMembers([]);
            setStaffNames(new Map());
            setAttendanceError("");
          }
          return;
        }

        const profilesResult = await client
          .from("profiles")
          .select("id, full_name, role, is_active")
          .in("id", participantIds);
        if (profilesResult.error) throw profilesResult.error;

        const activeParticipantIds = new Set(
          (profilesResult.data ?? [])
            .filter(
              (profile) => profile.role === "peserta" && profile.is_active,
            )
            .map((profile) => profile.id),
        );
        const roster = (teamMembers ?? []).filter((member) =>
          activeParticipantIds.has(member.user_id),
        );
        const teamIds = Array.from(new Set(roster.map((member) => member.team_id)));

        if (roster.length === 0) {
          if (active) {
            setMembers([]);
            setStaffNames(new Map());
            setAttendanceError("");
          }
          return;
        }

        const [teamsResult, statesResult, eventsResult] = await Promise.all([
          client.from("teams").select("id, name").in("id", teamIds),
          client
            .from("participant_attendance_state")
            .select("participant_id, status"),
          client
            .from("participant_attendance_events")
            .select(
              "id, participant_id, sequence_number, action, recorded_by, created_at, voided_at, voided_by",
            )
            .order("sequence_number", { ascending: false }),
        ]);

        if (teamsResult.error) throw teamsResult.error;
        if (statesResult.error) throw statesResult.error;
        if (eventsResult.error) throw eventsResult.error;

        const profileNames = new Map(
          (profilesResult.data ?? []).map((profile) => [
            profile.id,
            profile.full_name,
          ]),
        );
        const teamNames = new Map(
          (teamsResult.data ?? []).map((team) => [team.id, team.name]),
        );
        const stateByParticipant = new Map(
          (statesResult.data ?? []).map((state) => {
            if (!isAttendanceStatus(state.status)) {
              throw new Error("Status kehadiran yang diterima tidak valid.");
            }
            return [state.participant_id, state.status] as const;
          }),
        );
        const eventByParticipant = new Map<string, AttendanceEvent[]>();
        const correctionIds = new Set<string>();

        const attendanceEvents: AttendanceEvent[] = (
          eventsResult.data ?? []
        ).map((event) => {
          if (!isAttendanceAction(event.action)) {
            throw new Error("Jenis aksi pada riwayat kehadiran tidak valid.");
          }
          return { ...event, action: event.action };
        });

        for (const event of attendanceEvents) {
          const events = eventByParticipant.get(event.participant_id) ?? [];
          events.push(event);
          eventByParticipant.set(event.participant_id, events);
          if (event.voided_by) correctionIds.add(event.voided_by);
        }

        const unknownCorrectionIds = Array.from(correctionIds).filter(
          (id) => !profileNames.has(id),
        );
        if (unknownCorrectionIds.length > 0) {
          const { data: corrections, error: correctionsError } = await client
            .from("profiles")
            .select("id, full_name")
            .in("id", unknownCorrectionIds);
          if (correctionsError) throw correctionsError;
          for (const correction of corrections ?? []) {
            profileNames.set(correction.id, correction.full_name);
          }
        }

        const membersWithAttendance = roster.map((participant) => {
          const name = profileNames.get(participant.user_id);
          const teamName = teamNames.get(participant.team_id);
          if (!name || !teamName) {
            throw new Error(
              "Nama anggota regu atau regu tidak ditemukan pada daftar kehadiran.",
            );
          }
          const events = eventByParticipant.get(participant.user_id) ?? [];
          return {
            id: participant.user_id,
            name,
            teamName,
            status: stateByParticipant.get(participant.user_id) ?? "not_arrived",
            events,
          };
        });

        if (active) {
          setMembers(membersWithAttendance);
          setStaffNames(profileNames);
          setAttendanceError("");
        }
      } catch (error) {
        console.error("Gagal memuat daftar kehadiran peserta.", error);
        if (active) {
          setAttendanceError(
            error instanceof Error
              ? error.message
              : "Daftar kehadiran tidak dapat dimuat.",
          );
        }
      } finally {
        if (active) setLoadingAttendance(false);
      }
    };

    void loadAttendance();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  React.useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;

    const channel = client
      .channel("panitia-camp-attendance")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "participant_attendance_events",
        },
        () => setRefreshKey((current) => current + 1),
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Langganan Realtime kehadiran gagal.", status);
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, []);

  const selectedQr = qrCodes[selectedAction];
  const statusCounts = members.reduce<Record<AttendanceStatus, number>>(
    (counts, member) => {
      counts[member.status] += 1;
      return counts;
    },
    { not_arrived: 0, present: 0, away: 0, departed: 0 },
  );

  const copyQrLink = async () => {
    if (!selectedQr) return;
    try {
      await navigator.clipboard.writeText(getQrUrl(selectedQr.token));
      notify("Tautan QR disalin.");
    } catch (error) {
      console.error("Gagal menyalin tautan QR kehadiran.", error);
      notify("Tautan QR tidak dapat disalin dari browser ini.", true);
    }
  };

  const cancelEvent = async (event: AttendanceEvent, participantName: string) => {
    if (
      !window.confirm(
        `Batalkan catatan ${actionLabels[event.action]} milik ${participantName}? Catatan akan tetap ada di riwayat.`,
      )
    ) {
      return;
    }

    const client = getSupabaseBrowserClient();
    if (!client) {
      notify("Koneksi Supabase tidak tersedia.", true);
      return;
    }

    setCancelingEventId(event.id);
    try {
      const { error } = await client.rpc("cancel_attendance_event", {
        target_event_id: event.id,
      });
      if (error) throw error;
      setRefreshKey((current) => current + 1);
      notify("Catatan kehadiran dibatalkan dan riwayat diperbarui.");
    } catch (error) {
      console.error("Gagal membatalkan catatan kehadiran.", error);
      notify(
        error instanceof Error
          ? error.message
          : "Catatan kehadiran tidak dapat dibatalkan.",
        true,
      );
    } finally {
      setCancelingEventId("");
    }
  };

  return (
    <>
      {[qrError, attendanceError].map((message, index) =>
        message ? (
          <div className="notice auth-error" role="alert" key={index}>
            <CircleHelp aria-hidden="true" />
            <p>{message}</p>
          </div>
        ) : null,
      )}

      <section className="attendance-workspace-grid">
        <div className="panel panel-pad">
          <div className="section-heading">
            <div>
              <h2>QR kehadiran</h2>
              <p>Pilih aksi untuk kehadiran di lokasi kegiatan kemah.</p>
            </div>
            <QrCode aria-hidden="true" />
          </div>

          <div className="attendance-action-options" aria-label="Pilih aksi QR">
            {(Object.keys(actionLabels) as AttendanceAction[]).map((action) => (
              <button
                key={action}
                className={`button ${
                  selectedAction === action ? "" : "button-secondary"
                }`}
                type="button"
                aria-pressed={selectedAction === action}
                disabled={loadingQr}
                onClick={() => setSelectedAction(action)}
              >
                {actionLabels[action]}
              </button>
            ))}
          </div>

          {loadingQr ? (
            <p className="attendance-loading" role="status">
              Menyiapkan QR…
            </p>
          ) : selectedQr ? (
            <div className="attendance-qr-card">
              <p>
                <strong>{actionLabels[selectedAction]}</strong>
                {" · Kehadiran kegiatan kemah"}
              </p>
              <Image
                className="attendance-qr-image"
                src={selectedQr.image}
                alt={`QR ${actionLabels[selectedAction]} di lokasi kegiatan kemah`}
                width={320}
                height={320}
                unoptimized
              />
              <p className="attendance-qr-help">
                Peserta membuka pemindai di akunnya, memindai QR ini, lalu
                mengonfirmasi pencatatan.
              </p>
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={() => void copyQrLink()}
              >
                <Copy aria-hidden="true" />
                Salin tautan pemindai
              </button>
            </div>
          ) : !loadingQr ? (
            <p className="attendance-loading" role="status">
              QR belum tersedia.
            </p>
          ) : null}
        </div>

        <div className="attendance-roster-column">
          <section className="attendance-status-summary" aria-label="Ringkasan status">
            {(
              Object.keys(statusLabels) as AttendanceStatus[]
            ).map((status) => (
              <div className="panel attendance-summary-card" key={status}>
                <span>{statusLabels[status]}</span>
                <strong>{statusCounts[status]}</strong>
              </div>
            ))}
          </section>

          <section className="panel panel-pad">
            <div className="section-heading">
              <div>
                <h2>Daftar peserta</h2>
                <p>
                  {members.length} anggota regu aktif · kegiatan kemah
                </p>
              </div>
              <button
                className="button button-secondary button-small"
                type="button"
                disabled={loadingAttendance}
                onClick={() => setRefreshKey((current) => current + 1)}
              >
                <RotateCcw aria-hidden="true" />
                Segarkan
              </button>
            </div>

            {loadingAttendance ? (
              <p className="attendance-loading" role="status">
                Memuat daftar peserta…
              </p>
            ) : members.length === 0 ? (
              <div className="empty-state">
                <UserRound aria-hidden="true" />
                <strong>Belum ada anggota regu aktif</strong>
                <p>Anggota regu aktif akan muncul di daftar kehadiran kemah.</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table attendance-table">
                  <thead>
                    <tr>
                      <th>Peserta / regu</th>
                      <th>Status</th>
                      <th>Kejadian terakhir</th>
                      <th>Riwayat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((member) => {
                      const latestEvent = member.events.find(
                        (event) => event.voided_at === null,
                      );
                      const isExpanded =
                        expandedParticipantId === member.id;
                      return (
                        <React.Fragment key={member.id}>
                          <tr>
                            <td>
                              <strong>{member.name}</strong>
                              <span className="attendance-team-name">
                                {member.teamName}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`attendance-status ${statusClasses[member.status]}`}
                              >
                                {statusLabels[member.status]}
                              </span>
                            </td>
                            <td>
                              {latestEvent ? (
                                <>
                                  <span>
                                    {actionLabels[latestEvent.action]}
                                  </span>
                                  <time
                                    className="attendance-event-time"
                                    dateTime={latestEvent.created_at}
                                  >
                                    {formatAttendanceTime(latestEvent.created_at)} WIB
                                  </time>
                                </>
                              ) : (
                                <span className="text-muted">Belum ada</span>
                              )}
                            </td>
                            <td>
                              <button
                                className="text-link"
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() =>
                                  setExpandedParticipantId(
                                    isExpanded ? null : member.id,
                                  )
                                }
                              >
                                {isExpanded ? "Tutup" : "Lihat riwayat"}
                              </button>
                            </td>
                          </tr>
                          {isExpanded ? (
                            <tr className="attendance-history-row">
                              <td colSpan={4}>
                                {member.events.length === 0 ? (
                                  <p>Belum ada catatan kehadiran.</p>
                                ) : (
                                  <ol className="attendance-history-list">
                                    {member.events.map((event) => (
                                      <li key={event.id}>
                                        <div>
                                          <strong>
                                            {actionLabels[event.action]}
                                          </strong>
                                          <time dateTime={event.created_at}>
                                            {formatAttendanceTime(event.created_at)} WIB
                                          </time>
                                          <span>
                                            Dicatat oleh{" "}
                                            {event.recorded_by
                                              ? staffNames.get(event.recorded_by) ??
                                                member.name
                                              : member.name}
                                          </span>
                                          {event.voided_at ? (
                                            <span className="attendance-canceled">
                                              Dibatalkan oleh{" "}
                                              {event.voided_by
                                                ? staffNames.get(event.voided_by) ??
                                                  "panitia"
                                                : "panitia"}
                                            </span>
                                          ) : null}
                                        </div>
                                        {!event.voided_at ? (
                                          <button
                                            className="button button-secondary button-small attendance-cancel-button"
                                            type="button"
                                            disabled={cancelingEventId === event.id}
                                            onClick={() =>
                                              void cancelEvent(event, member.name)
                                            }
                                          >
                                            <X aria-hidden="true" />
                                            {cancelingEventId === event.id
                                              ? "Membatalkan…"
                                              : "Batalkan"}
                                          </button>
                                        ) : null}
                                      </li>
                                    ))}
                                  </ol>
                                )}
                              </td>
                            </tr>
                          ) : null}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </section>
    </>
  );
}

type AttendanceDashboardParticipant = {
  id: string;
  name: string;
  teamName: string;
};

type AttendanceDashboardSummary = {
  presentCount: number;
  permittedParticipants: AttendanceDashboardParticipant[];
};

export function CampAttendanceDashboardSummary() {
  const [summary, setSummary] =
    React.useState<AttendanceDashboardSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [errorMessage, setErrorMessage] = React.useState("");

  React.useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();
    if (!client) {
      setSummary(null);
      setLoading(false);
      setErrorMessage("Koneksi Supabase diperlukan untuk memuat kehadiran.");
      return;
    }

    const loadSummary = async () => {
      setLoading(true);
      try {
        const { data: teamMembers, error: membersError } = await client
          .from("team_members")
          .select("user_id, team_id");
        if (membersError) throw membersError;

        const participantIds = Array.from(
          new Set((teamMembers ?? []).map((member) => member.user_id)),
        );
        if (participantIds.length === 0) {
          if (active) {
            setSummary({ presentCount: 0, permittedParticipants: [] });
            setErrorMessage("");
          }
          return;
        }

        const profilesResult = await client
          .from("profiles")
          .select("id, full_name, role, is_active")
          .in("id", participantIds);
        if (profilesResult.error) throw profilesResult.error;

        const activeParticipants = new Map(
          (profilesResult.data ?? [])
            .filter(
              (profile) => profile.role === "peserta" && profile.is_active,
            )
            .map((profile) => [profile.id, profile.full_name]),
        );
        const roster = (teamMembers ?? []).filter((member) =>
          activeParticipants.has(member.user_id),
        );
        if (roster.length === 0) {
          if (active) {
            setSummary({ presentCount: 0, permittedParticipants: [] });
            setErrorMessage("");
          }
          return;
        }

        const participantIdsInRoster = Array.from(
          new Set(roster.map((member) => member.user_id)),
        );
        const teamIds = Array.from(
          new Set(roster.map((member) => member.team_id)),
        );
        const [teamsResult, statesResult] = await Promise.all([
          client.from("teams").select("id, name").in("id", teamIds),
          client
            .from("participant_attendance_state")
            .select("participant_id, status")
            .in("participant_id", participantIdsInRoster),
        ]);
        if (teamsResult.error) throw teamsResult.error;
        if (statesResult.error) throw statesResult.error;

        const teamNames = new Map(
          (teamsResult.data ?? []).map((team) => [team.id, team.name]),
        );
        const statusByParticipant = new Map(
          (statesResult.data ?? []).map((state) => {
            if (!isAttendanceStatus(state.status)) {
              throw new Error("Status kehadiran yang diterima tidak valid.");
            }
            return [state.participant_id, state.status] as const;
          }),
        );
        const participants = roster.map((member) => {
          const name = activeParticipants.get(member.user_id);
          const teamName = teamNames.get(member.team_id);
          if (!name || !teamName) {
            throw new Error(
              "Nama peserta atau regu tidak ditemukan pada data kehadiran.",
            );
          }
          return {
            id: member.user_id,
            name,
            teamName,
            status:
              statusByParticipant.get(member.user_id) ?? "not_arrived",
          };
        });

        if (active) {
          setSummary({
            presentCount: participants.filter(
              (participant) => participant.status === "present",
            ).length,
            permittedParticipants: participants
              .filter((participant) => participant.status === "away")
              .map(({ id, name, teamName }) => ({ id, name, teamName }))
              .sort(
                (left, right) =>
                  left.teamName.localeCompare(right.teamName, "id") ||
                  left.name.localeCompare(right.name, "id"),
              ),
          });
          setErrorMessage("");
        }
      } catch (error) {
        console.error("Gagal memuat ringkasan kehadiran kemah.", error);
        if (active) {
          setSummary(null);
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Ringkasan kehadiran tidak dapat dimuat.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSummary();
    return () => {
      active = false;
    };
  }, [refreshKey]);

  React.useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;

    const channel = client
      .channel("camp-attendance-dashboard")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "participant_attendance_events",
        },
        () => setRefreshKey((current) => current + 1),
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Langganan ringkasan kehadiran gagal.", status);
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, []);

  return (
    <section className="panel panel-pad camp-attendance-dashboard-panel">
      <div className="section-heading">
        <div>
          <h2>Kehadiran di bumi perkemahan</h2>
          <p>Jumlah peserta di lokasi dan peserta yang sedang izin.</p>
        </div>
        <button
          className="button button-secondary button-small"
          type="button"
          disabled={loading}
          onClick={() => setRefreshKey((current) => current + 1)}
        >
          <RotateCcw aria-hidden="true" />
          Segarkan
        </button>
      </div>

      {errorMessage ? (
        <div className="notice auth-error" role="alert">
          <CircleHelp aria-hidden="true" />
          <p>{errorMessage}</p>
        </div>
      ) : null}

      <div className="camp-attendance-dashboard-grid" aria-busy={loading}>
        <div className="camp-attendance-present-count">
          <span>Di lokasi bumi perkemahan</span>
          <strong aria-live="polite">{summary?.presentCount ?? "—"}</strong>
          <span>peserta</span>
        </div>

        <div className="camp-attendance-permission-list">
          <h3>Peserta yang sedang izin</h3>
          {errorMessage ? (
            <p className="camp-attendance-list-message">
              Daftar izin tidak dapat dimuat.
            </p>
          ) : !summary && loading ? (
            <p className="camp-attendance-list-message">Memuat daftar izin…</p>
          ) : summary?.permittedParticipants.length ? (
            <ul>
              {summary.permittedParticipants.map((participant) => (
                <li key={participant.id}>
                  <strong>{participant.name}</strong>
                  <span>{participant.teamName}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="camp-attendance-list-message">
              Tidak ada peserta yang sedang izin.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

type AttendanceQrDetails = {
  action: AttendanceAction;
};

type QrDetector = {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
};

type QrDetectorConstructor = new (options: {
  formats: string[];
}) => QrDetector;

function attendanceTokenFromValue(value: string) {
  const trimmed = value.trim();
  const tokenPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (tokenPattern.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed, window.location.origin);
    const token = url.searchParams.get("token");
    if (url.pathname !== "/attendance/scan" || !tokenPattern.test(token ?? "")) {
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function ParticipantAttendanceScanner({ notify }: { notify: Notify }) {
  const { profile } = useWorkspace();
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const detectorRef = React.useRef<QrDetector | null>(null);
  const processingRef = React.useRef(false);
  const [cameraActive, setCameraActive] = React.useState(false);
  const [cameraStarting, setCameraStarting] = React.useState(false);
  const [loadingQr, setLoadingQr] = React.useState(false);
  const [savingAttendance, setSavingAttendance] = React.useState(false);
  const [scanValue, setScanValue] = React.useState("");
  const [scanError, setScanError] = React.useState("");
  const [scanSuccess, setScanSuccess] = React.useState("");
  const [scannedToken, setScannedToken] = React.useState("");
  const [qrDetails, setQrDetails] =
    React.useState<AttendanceQrDetails | null>(null);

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

  const loadQrDetails = React.useCallback(async (token: string) => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      throw new Error("Koneksi Supabase diperlukan untuk memeriksa QR.");
    }
    const { data, error } = await client.rpc("get_attendance_qr_details", {
      target_token: token,
    });
    if (error) throw error;
    const details = data?.[0];
    if (!details || !isAttendanceAction(details.action)) {
      throw new Error("QR kehadiran tidak ditemukan atau tidak valid.");
    }
    setScannedToken(token);
    setQrDetails({ ...details, action: details.action });
    setScanSuccess("");
  }, []);

  const processQrValue = React.useCallback(
    async (value: string) => {
      const token = attendanceTokenFromValue(value);
      if (!token) {
        setScanError("QR tidak dikenali. Pindai QR kehadiran dari panitia.");
        stopCamera();
        processingRef.current = false;
        return;
      }

      stopCamera();
      setScanError("");
      setScanSuccess("");
      setLoadingQr(true);
      try {
        await loadQrDetails(token);
      } catch (error) {
        console.error("Gagal memeriksa QR kehadiran.", error);
        setQrDetails(null);
        setScannedToken("");
        setScanError(
          error instanceof Error
            ? error.message
            : "QR kehadiran tidak dapat diperiksa.",
        );
      } finally {
        setLoadingQr(false);
        processingRef.current = false;
      }
    },
    [loadQrDetails, stopCamera],
  );

  React.useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (token) void processQrValue(token);
  }, [processQrValue]);

  React.useEffect(() => {
    if (!cameraActive || !detectorRef.current) return;
    let active = true;
    let frameId = 0;

    const scanFrame = async () => {
      if (!active || processingRef.current) return;
      const video = videoRef.current;
      const detector = detectorRef.current;
      if (
        video &&
        detector &&
        video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA
      ) {
        try {
          const codes = await detector.detect(video);
          if (codes[0]?.rawValue) {
            processingRef.current = true;
            active = false;
            void processQrValue(codes[0].rawValue);
            return;
          }
        } catch (error) {
          active = false;
          console.error("Pemindaian QR kehadiran gagal.", error);
          setScanError("Kamera tidak dapat membaca QR. Coba masukkan tautan QR.");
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
  }, [cameraActive, processQrValue, stopCamera]);

  const startCamera = async () => {
    setScanError("");
    const Detector = (
      window as Window & { BarcodeDetector?: QrDetectorConstructor }
    ).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setScanError(
        "Pemindaian kamera belum didukung di browser ini. Masukkan tautan QR dari panitia.",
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
      console.error("Tidak dapat memulai kamera kehadiran.", error);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      detectorRef.current = null;
      setScanError(
        error instanceof Error && error.name === "NotAllowedError"
          ? "Izin kamera ditolak. Aktifkan izin kamera atau masukkan tautan QR."
          : "Kamera tidak dapat dibuka. Masukkan tautan QR dari panitia.",
      );
    } finally {
      setCameraStarting(false);
    }
  };

  const submitManualQr = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (processingRef.current) return;
    processingRef.current = true;
    void processQrValue(scanValue);
  };

  const confirmAttendance = async () => {
    if (!scannedToken || savingAttendance) return;
    const client = getSupabaseBrowserClient();
    if (!client) {
      setScanError("Koneksi Supabase tidak tersedia.");
      return;
    }

    setSavingAttendance(true);
    setScanError("");
    try {
      const { data, error } = await client.rpc("record_attendance_scan", {
        target_token: scannedToken,
      });
      if (error) throw error;
      const result = data?.[0];
      if (
        !result ||
        !isAttendanceStatus(result.status) ||
        !isAttendanceAction(result.action)
      ) {
        throw new Error("Server tidak mengembalikan status kehadiran yang valid.");
      }
      setScanSuccess(
        `${actionLabels[result.action]} berhasil dicatat. Status Anda: ${statusLabels[result.status]}.`,
      );
      setQrDetails(null);
      setScannedToken("");
      setScanValue("");
      notify("Kehadiran berhasil dicatat.");
    } catch (error) {
      console.error("Gagal mencatat kehadiran peserta.", error);
      setScanError(
        error instanceof Error
          ? error.message
          : "Kehadiran tidak dapat dicatat.",
      );
      notify(
        error instanceof Error
          ? error.message
          : "Kehadiran tidak dapat dicatat.",
        true,
      );
    } finally {
      setSavingAttendance(false);
    }
  };

  return (
    <>
      <section className="scan-task-layout">
        <div className="panel panel-pad scan-task-panel">
          <div className="scan-camera-frame">
            <video
              ref={videoRef}
              className={cameraActive ? "is-active" : ""}
              aria-label="Pratinjau kamera pemindai QR kehadiran"
              muted
              playsInline
            />
            {!cameraActive ? (
              <div className="scan-camera-placeholder">
                <span>
                  <QrCode aria-hidden="true" />
                </span>
                <strong>Arahkan kamera ke QR panitia</strong>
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
                disabled={cameraStarting || loadingQr}
                type="button"
              >
                <QrCode aria-hidden="true" />
                {cameraStarting ? "Membuka kamera…" : "Buka pemindai"}
              </button>
            )}
          </div>
        </div>

        <aside className="panel panel-pad scan-task-help">
          <h2>Masukkan tautan QR</h2>
          <p>
            Jika kamera tidak tersedia, tempel tautan QR yang ditampilkan
            panitia.
          </p>
          <form className="attendance-manual-form" onSubmit={submitManualQr}>
            <label>
              <span className="field-label">Tautan atau kode QR</span>
              <input
                className="field"
                value={scanValue}
                onChange={(event) => setScanValue(event.target.value)}
                placeholder="https://…/attendance/scan?token=…"
                autoComplete="off"
                required
              />
            </label>
            <button
              className="button button-secondary"
              type="submit"
              disabled={loadingQr || !scanValue.trim()}
            >
              Periksa QR
            </button>
          </form>
        </aside>
      </section>

      {loadingQr ? (
        <p className="attendance-loading" role="status">
          Memeriksa QR…
        </p>
      ) : null}
      {scanError ? (
        <div className="notice auth-error" role="alert">
          <CircleHelp aria-hidden="true" />
          <p>{scanError}</p>
        </div>
      ) : null}
      {scanSuccess ? (
        <div className="notice attendance-success" role="status">
          <CheckCircle2 aria-hidden="true" />
          <p>{scanSuccess}</p>
        </div>
      ) : null}
      {qrDetails ? (
        <section className="panel panel-pad attendance-confirmation">
          <div>
            <span className="attendance-confirmation-label">
              Konfirmasi pencatatan
            </span>
            <h2>{actionLabels[qrDetails.action]}</h2>
            <p>Lokasi kegiatan kemah</p>
            <p>Peserta: {profile?.full_name ?? "Nama akun belum tersedia"}</p>
          </div>
          <p className="attendance-confirmation-note">
            Catatan akan disimpan atas nama akun Anda dengan waktu otomatis.
          </p>
          <div className="attendance-confirmation-actions">
            <button
              className="button"
              type="button"
              onClick={() => void confirmAttendance()}
              disabled={savingAttendance}
            >
              <CheckCircle2 aria-hidden="true" />
              {savingAttendance ? "Mencatat…" : "Konfirmasi kehadiran"}
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                setQrDetails(null);
                setScannedToken("");
                setScanError("");
              }}
              disabled={savingAttendance}
            >
              Batal
            </button>
          </div>
        </section>
      ) : null}
      {!qrDetails && !scanSuccess ? (
        <p className="attendance-scanner-note">
          <Clock3 aria-hidden="true" />
          Pencatatan hanya dapat dilakukan sesuai urutan status kehadiran.
        </p>
      ) : null}
    </>
  );
}
