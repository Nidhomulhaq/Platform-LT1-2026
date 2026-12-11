import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  DEVICE_COOKIE_NAME,
  hashDeviceId,
  isDeviceId,
} from "@/lib/auth/device-binding";
import type { Database } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";

type DeviceAction = "prepare" | "bind";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function parseBody(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    return isRecord(body) ? body : null;
  } catch {
    return null;
  }
}

function isSameOrigin(request: NextRequest) {
  return request.headers.get("origin") === request.nextUrl.origin;
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "Permintaan lintas situs ditolak." }, 403);
  }

  const body = await parseBody(request);
  if (body?.action !== "prepare" && body?.action !== "bind") {
    return jsonResponse({ error: "Aksi perangkat tidak valid." }, 400);
  }

  const cookieStore = await cookies();
  let deviceId = cookieStore.get(DEVICE_COOKIE_NAME)?.value;
  if (!isDeviceId(deviceId)) {
    if (body.action === "bind") {
      return jsonResponse(
        {
          error:
            "Penanda perangkat tidak tersedia. Muat ulang halaman login dan coba lagi.",
        },
        409,
      );
    }

    deviceId = randomUUID();
    cookieStore.set(DEVICE_COOKIE_NAME, deviceId, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  if (body.action === "prepare") {
    return jsonResponse({ prepared: true });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return jsonResponse({ error: "Konfigurasi Supabase belum tersedia." }, 503);
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options),
        );
      },
    },
  });
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return jsonResponse({ error: "Sesi login tidak valid." }, 401);
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role,is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("Gagal memeriksa akun untuk ikatan perangkat.", profileError.message);
    return jsonResponse(
      { error: "Status akun gagal diverifikasi." },
      503,
    );
  }
  if (!profile?.is_active) {
    return jsonResponse({ error: "Akun tidak aktif." }, 403);
  }

  if (profile.role !== "peserta" && profile.role !== "pendamping_regu") {
    return jsonResponse({ registered: false });
  }

  const { data: registered, error: bindingError } = await supabase.rpc(
    "claim_account_device",
    { target_device_hash: await hashDeviceId(deviceId) },
  );
  if (bindingError) {
    console.error(
      "Gagal mendaftarkan perangkat akun.",
      bindingError.message,
    );
    return jsonResponse(
      {
        error:
          "Pendaftaran perangkat gagal. Pastikan migration pembatasan perangkat sudah diterapkan.",
      },
      503,
    );
  }
  if (registered !== true) {
    return jsonResponse(
      {
        error:
          "Akun atau perangkat ini sudah terikat pada perangkat atau akun lain. Hubungi operator untuk mereset perangkat terdaftar.",
      },
      409,
    );
  }

  return jsonResponse({ registered: true });
}
