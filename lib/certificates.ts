import JSZip from "jszip";
import { jsPDF } from "jspdf";
import type { Json } from "@/lib/supabase/database.types";

export const CERTIFICATE_COMPETITION_MAPPINGS = [
  { databaseTitle: "Tapak Tenda", certificateTitle: "Tapak Tenda" },
  { databaseTitle: "PBB Variasi", certificateTitle: "Kreasi PBB" },
  { databaseTitle: "Semaphore Dance", certificateTitle: "Semaphore Dance" },
  {
    databaseTitle: "Senam Pramuka Jilid 2",
    certificateTitle: "Senam Pramuka Jilid 2",
  },
  { databaseTitle: "Pionering", certificateTitle: "Pionering" },
  { databaseTitle: "Menaksir", certificateTitle: "Menaksir Luas" },
  { databaseTitle: "Mini Pionering", certificateTitle: "Mini Pionering" },
  {
    databaseTitle: "SSC",
    certificateTitle: "Smart Scout Competition",
  },
  {
    databaseTitle: "SMS",
    certificateTitle: "Sandi Morse dan Semaphore",
  },
  { databaseTitle: "Sandi LEMDIKARNU", certificateTitle: "Sandi LEMDIKARNU" },
] as const;

type CertificateCompetitionMapping =
  (typeof CERTIFICATE_COMPETITION_MAPPINGS)[number];
type CertificateCompetitionTitle =
  CertificateCompetitionMapping["certificateTitle"];

export const CERTIFICATE_COMPETITIONS =
  CERTIFICATE_COMPETITION_MAPPINGS.map((mapping) => mapping.certificateTitle);
export const CERTIFICATE_DATABASE_TITLES =
  CERTIFICATE_COMPETITION_MAPPINGS.map((mapping) => mapping.databaseTitle);
const CERTIFICATE_LAYOUT_SIZE = { width: 768, height: 1086 };

export type CertificateRating = "Cukup" | "Baik" | "Sangat Baik";

function isCertificateRating(value: unknown): value is CertificateRating {
  return value === "Cukup" || value === "Baik" || value === "Sangat Baik";
}

export interface CertificateScoreSnapshot {
  title: CertificateCompetitionTitle;
  averageScore: number;
  roundedScore: number;
  rating: CertificateRating;
}

export interface CertificateIssue {
  id: string;
  serial_number: number;
  recipient_user_id: string | null;
  recipient_role: "peserta" | "pendamping_regu";
  recipient_name: string;
  team_id: string | null;
  team_name: string;
  team_category: "putra" | "putri";
  score_snapshot: CertificateScoreSnapshot[];
  template_version: string;
  status: "issued" | "replaced";
  issued_by: string | null;
  issued_at: string;
  replaced_by: string | null;
}

let templateImage: HTMLImageElement | null = null;
let templateLoad: Promise<HTMLImageElement> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseCertificateIssue(value: unknown): CertificateIssue {
  if (!isRecord(value) || !Array.isArray(value.score_snapshot)) {
    throw new Error("Data arsip sertifikat tidak valid.");
  }
  const scores = value.score_snapshot.map((score) => {
    if (
      !isRecord(score) ||
      typeof score.title !== "string" ||
      !CERTIFICATE_COMPETITIONS.includes(
        score.title as CertificateCompetitionTitle,
      ) ||
      typeof score.averageScore !== "number" ||
      typeof score.roundedScore !== "number" ||
      !isCertificateRating(score.rating)
    ) {
      throw new Error("Rincian nilai pada arsip sertifikat tidak valid.");
    }
    return {
      title: score.title as CertificateScoreSnapshot["title"],
      averageScore: score.averageScore,
      roundedScore: score.roundedScore,
      rating: score.rating,
    };
  });

  if (
    typeof value.id !== "string" ||
    typeof value.serial_number !== "number" ||
    (value.recipient_role !== "peserta" &&
      value.recipient_role !== "pendamping_regu") ||
    typeof value.recipient_name !== "string" ||
    typeof value.team_name !== "string" ||
    (value.team_category !== "putra" && value.team_category !== "putri") ||
    typeof value.template_version !== "string" ||
    (value.status !== "issued" && value.status !== "replaced") ||
    typeof value.issued_at !== "string"
  ) {
    throw new Error("Data arsip sertifikat tidak valid.");
  }

  return {
    id: value.id,
    serial_number: value.serial_number,
    recipient_user_id:
      typeof value.recipient_user_id === "string"
        ? value.recipient_user_id
        : null,
    recipient_role: value.recipient_role,
    recipient_name: value.recipient_name,
    team_id: typeof value.team_id === "string" ? value.team_id : null,
    team_name: value.team_name,
    team_category: value.team_category,
    score_snapshot: scores,
    template_version: value.template_version,
    status: value.status,
    issued_by: typeof value.issued_by === "string" ? value.issued_by : null,
    issued_at: value.issued_at,
    replaced_by: typeof value.replaced_by === "string" ? value.replaced_by : null,
  };
}

export function parseCertificateScoreSnapshot(
  value: Json,
): CertificateScoreSnapshot[] {
  if (!Array.isArray(value)) {
    throw new Error("Data nilai sertifikat tidak valid.");
  }
  const temporary = parseCertificateIssue({
    id: "certificate-score-check",
    serial_number: 1,
    recipient_role: "peserta",
    recipient_name: "Penerima",
    team_name: "Regu",
    team_category: "putra",
    score_snapshot: value,
    template_version: "lt-2026-v2",
    status: "issued",
    issued_at: new Date(0).toISOString(),
  });
  return temporary.score_snapshot;
}

function loadTemplateImage(): Promise<HTMLImageElement> {
  if (templateImage) return Promise.resolve(templateImage);
  if (templateLoad) return templateLoad;

  templateLoad = new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      templateImage = image;
      resolve(image);
    };
    image.onerror = () => {
      templateLoad = null;
      reject(new Error("Desain sertifikat tidak dapat dimuat."));
    };
    image.src = "/certificate-template-v2.png";
  });
  return templateLoad;
}

function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  weight: "400" | "600" | "700",
) {
  let size = fontSize;
  context.font = `${weight} ${size}px Arial, sans-serif`;
  while (context.measureText(text).width > maxWidth && size > 16) {
    size -= 1;
    context.font = `${weight} ${size}px Arial, sans-serif`;
  }
  context.fillText(text, x, y, maxWidth);
}

async function createCertificatePdf(issue: CertificateIssue): Promise<Blob> {
  const image = await loadTemplateImage();
  await document.fonts.ready;
  await document.fonts.load('12px "Lato"');

  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Peramban tidak dapat menyiapkan gambar sertifikat.");
  }
  context.drawImage(image, 0, 0);
  context.scale(
    image.naturalWidth / CERTIFICATE_LAYOUT_SIZE.width,
    image.naturalHeight / CERTIFICATE_LAYOUT_SIZE.height,
  );

  const serial = String(issue.serial_number).padStart(3, "0");
  context.fillStyle = "#111111";
  context.textBaseline = "alphabetic";
  context.fillStyle = "#f8f6f2";
  context.fillRect(220, 280, 335, 23);
  context.fillStyle = "#111111";
  context.textAlign = "left";
  context.font = "13px Arial, sans-serif";
  context.fillText("NOMOR:", 230, 296);
  context.textAlign = "center";
  context.font = '12px "Lato", Arial, sans-serif';
  context.fillText(serial, 305, 296, 42);
  context.textAlign = "left";
  context.font = "13px Arial, sans-serif";
  context.fillText("/SRT/PRAMUKA-ISLAMIYAH/XII/2026", 323, 296);

  context.textAlign = "center";
  fitText(context, issue.recipient_name, 352, 419, 350, 27, "600");
  fitText(context, issue.team_name, 352, 476, 350, 25, "400");

  const scoreByTitle = new Map(
    issue.score_snapshot.map((score) => [score.title, score.rating]),
  );
  if (scoreByTitle.size !== CERTIFICATE_COMPETITIONS.length) {
    throw new Error("Sertifikat harus memiliki predikat untuk 10 mata lomba.");
  }
  context.textAlign = "center";
  context.font = "15px Arial, sans-serif";
  CERTIFICATE_COMPETITIONS.forEach((title, index) => {
    const rating = scoreByTitle.get(title);
    if (!rating) {
      throw new Error(`Predikat untuk mata lomba ${title} tidak tersedia.`);
    }
    context.fillText(rating, 545, 628 + index * 25.4);
  });

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297);
  return pdf.output("blob");
}

function safeFilenamePart(value: string) {
  const normalized = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || "penerima";
}

function certificateFilename(issue: CertificateIssue) {
  return `sertifikat-lt1-${String(issue.serial_number).padStart(3, "0")}-${safeFilenamePart(issue.recipient_name)}.pdf`;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadCertificate(issue: CertificateIssue) {
  const pdf = await createCertificatePdf(issue);
  saveBlob(pdf, certificateFilename(issue));
}

export async function downloadCertificateArchive(issues: CertificateIssue[]) {
  if (issues.length === 0) {
    throw new Error("Belum ada sertifikat terbit untuk diunduh.");
  }
  const archive = new JSZip();
  for (const issue of issues) {
    archive.file(certificateFilename(issue), await createCertificatePdf(issue));
  }
  const blob = await archive.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  saveBlob(blob, "arsip-sertifikat-lt1.zip");
}
