import { NextResponse, type NextRequest } from "next/server";

const YETA_CHAT_URL = "https://platform.yeta.ai/v1/chat/completions";
const MODEL = "deepseek-v4.1-flash";
const MAX_BODY_BYTES = 64 * 1024;
const MAX_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 1200;

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES) {
    return null;
  }

  const messages: ChatMessage[] = [];
  for (const item of value) {
    if (
      !isRecord(item) ||
      (item.role !== "user" && item.role !== "assistant") ||
      typeof item.content !== "string"
    ) {
      return null;
    }

    const content = item.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) return null;
    messages.push({ role: item.role, content });
  }

  return messages.at(-1)?.role === "user" ? messages : null;
}

export async function POST(request: NextRequest) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return jsonResponse({ error: "Permintaan lintas situs ditolak." }, 403);
  }

  const apiKey = process.env.YETA_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      { error: "Asisten belum dikonfigurasi. Hubungi operator kegiatan." },
      503,
    );
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: "Pesan terlalu besar." }, 413);
  }

  let requestBody: unknown;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: "Pesan terlalu besar." }, 413);
    }
    requestBody = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "Format permintaan tidak valid." }, 400);
  }

  const messages = isRecord(requestBody)
    ? parseMessages(requestBody.messages)
    : null;
  if (!messages) {
    return jsonResponse({ error: "Periksa kembali pesan Anda." }, 400);
  }

  let providerResponse: Response;
  try {
    providerResponse = await fetch(YETA_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah elte.ai, asisten bantuan untuk aplikasi Lomba Tingkat 1 Pramuka Islamiyah 2026. Jika ditanya nama, perkenalkan dirimu sebagai elte.ai. Jawab dalam bahasa Indonesia dengan ramah, singkat, dan jelas. Bantu pengguna memahami cara menggunakan aplikasi, seperti login, profil, jadwal, latihan regu, pengumpulan tugas, dan informasi umum kegiatan. Jangan mengaku dapat melihat atau mengubah akun, nilai, penugasan, atau data pribadi. Jangan mengarang jadwal, aturan, hasil, atau informasi yang tidak tersedia dalam percakapan; jika tidak yakin, arahkan pengguna menghubungi operator kegiatan. Jangan meminta kata sandi, API key, atau data sensitif.",
          },
          ...messages,
        ],
        max_tokens: 500,
        temperature: 0.4,
      }),
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return jsonResponse(
        { error: "Asisten membutuhkan waktu terlalu lama. Coba lagi." },
        504,
      );
    }
    console.error(
      "Tidak dapat menghubungi layanan asisten Yeta.ai.",
      error instanceof Error ? error.message : "Kesalahan tidak diketahui.",
    );
    return jsonResponse(
      { error: "Asisten tidak dapat dihubungi. Coba lagi nanti." },
      502,
    );
  }

  let providerBody: unknown;
  try {
    providerBody = await providerResponse.json();
  } catch {
    return jsonResponse(
      { error: "Respons asisten tidak dapat dibaca. Coba lagi nanti." },
      502,
    );
  }

  if (!providerResponse.ok) {
    const providerError =
      isRecord(providerBody) &&
      isRecord(providerBody.error) &&
      typeof providerBody.error.message === "string"
        ? providerBody.error.message
        : "";
    console.error(
      "Layanan asisten Yeta.ai mengembalikan status gagal.",
      providerResponse.status,
    );

    if (
      /insufficient.*quota|quota.*(exhausted|remaining)|remaining quota/i.test(
        providerError,
      )
    ) {
      return jsonResponse(
        {
          error:
            "Kuota API Yeta.ai habis. Isi ulang kuota akun Yeta.ai atau gunakan API key dengan kuota aktif.",
        },
        503,
      );
    }

    return jsonResponse(
      { error: "Asisten sedang bermasalah. Coba lagi nanti." },
      502,
    );
  }

  if (
    !isRecord(providerBody) ||
    !Array.isArray(providerBody.choices) ||
    !isRecord(providerBody.choices[0]) ||
    !isRecord(providerBody.choices[0].message) ||
    typeof providerBody.choices[0].message.content !== "string" ||
    !providerBody.choices[0].message.content.trim()
  ) {
    return jsonResponse(
      { error: "Respons asisten tidak valid. Coba lagi nanti." },
      502,
    );
  }

  return jsonResponse({
    reply: providerBody.choices[0].message.content.trim(),
  });
}
