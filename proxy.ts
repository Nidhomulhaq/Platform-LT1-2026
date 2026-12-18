import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  DEVICE_COOKIE_NAME,
  hashDeviceId,
  isDeviceId,
} from "@/lib/auth/device-binding";
import type { Database } from "@/lib/supabase/database.types";

const publicPaths = ["/login"];
type UserRole = Database["public"]["Enums"]["user_role"];
const roleRoutes: { prefix: string; roles: UserRole[] }[] = [
  { prefix: "/operator", roles: ["operator"] },
  { prefix: "/juri", roles: ["juri"] },
  { prefix: "/panitia", roles: ["panitia"] },
  { prefix: "/pendamping", roles: ["pendamping_regu"] },
  { prefix: "/api/pendamping", roles: ["pendamping_regu"] },
  { prefix: "/dashboard/submit", roles: ["peserta", "pendamping_regu"] },
  { prefix: "/scan-task", roles: ["peserta", "pendamping_regu"] },
  { prefix: "/dashboard", roles: ["peserta"] },
];

function isPublicPath(pathname: string) {
  return (
    publicPaths.some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    ) ||
    pathname === "/api/auth/device" ||
    pathname === "/verify" ||
    pathname.startsWith("/verify/")
  );
}

function allowedRolesForPath(pathname: string) {
  return roleRoutes.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )?.roles;
}

function withRefreshedAuthCookies(
  source: NextResponse,
  destination: NextResponse,
) {
  source.cookies.getAll().forEach((cookie) => destination.cookies.set(cookie));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = source.headers.get(header);
    if (value) destination.headers.set(header, value);
  }
  return destination;
}

function deviceAccessResponse(
  request: NextRequest,
  source: NextResponse,
  reason: "unregistered" | "blocked",
) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return withRefreshedAuthCookies(
      source,
      NextResponse.json(
        {
          error:
            reason === "blocked"
              ? "Akun hanya dapat digunakan pada perangkat yang terdaftar. Hubungi operator untuk mereset perangkat."
              : "Perangkat belum terdaftar untuk akun ini.",
        },
        { status: 403 },
      ),
    );
  }

  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set("device", reason);
  return withRefreshedAuthCookies(
    source,
    NextResponse.redirect(loginUrl),
  );
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/register") {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    if (isPublicPath(request.nextUrl.pathname)) return NextResponse.next();
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("setup", "required");
    return NextResponse.redirect(loginUrl);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  let registeredDeviceId: string | undefined;

  if (error) {
    console.error("Gagal memvalidasi sesi Supabase.", error.message);
  }

  if (!user && !isPublicPath(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && !isPublicPath(request.nextUrl.pathname)) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role,is_active")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      console.error("Gagal memvalidasi role akun.", profileError.message);
      return new NextResponse("Hak akses akun gagal diverifikasi.", {
        status: 503,
      });
    }
    if (!profile || !profile.is_active) {
      if (request.nextUrl.pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Akun tidak aktif atau profil tidak tersedia." },
          { status: 403 },
        );
      }
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("access", "disabled");
      return NextResponse.redirect(loginUrl);
    }
    const allowedRoles = allowedRolesForPath(request.nextUrl.pathname);
    if (allowedRoles && !allowedRoles.includes(profile.role)) {
      if (request.nextUrl.pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Role akun tidak diizinkan mengakses endpoint ini." },
          { status: 403 },
        );
      }
      const homeByRole: Record<
        Database["public"]["Enums"]["user_role"],
        string
      > = {
        operator: "/operator",
        panitia: "/panitia/dashboard",
        juri: "/juri/dashboard",
        peserta: "/dashboard",
        pendamping_regu: "/pendamping/dashboard",
      };
      const landingUrl = request.nextUrl.clone();
      landingUrl.pathname = homeByRole[profile.role];
      landingUrl.search = "";
      return NextResponse.redirect(landingUrl);
    }

    if (
      profile.role === "peserta" ||
      profile.role === "pendamping_regu"
    ) {
      const deviceId = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
      if (!isDeviceId(deviceId)) {
        return deviceAccessResponse(request, response, "unregistered");
      }

      const { data: isRegisteredDevice, error: deviceError } =
        await supabase.rpc("is_current_account_device", {
          target_device_hash: await hashDeviceId(deviceId),
        });
      if (deviceError) {
        console.error(
          "Gagal memvalidasi perangkat akun.",
          deviceError.message,
        );
        return withRefreshedAuthCookies(
          response,
          new NextResponse(
            "Validasi perangkat gagal. Pastikan migration pembatasan perangkat sudah diterapkan.",
            { status: 503 },
          ),
        );
      }
      if (isRegisteredDevice !== true) {
        return deviceAccessResponse(request, response, "blocked");
      }
      registeredDeviceId = deviceId;
    }
  }

  if (user && request.nextUrl.pathname === "/login") {
    const hasDeviceNotice =
      request.nextUrl.searchParams.get("device") === "blocked" ||
      request.nextUrl.searchParams.get("device") === "unregistered";
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role,is_active")
      .eq("id", user.id)
      .maybeSingle();
    if (profileError) {
      console.error("Gagal memvalidasi status akun.", profileError.message);
      return new NextResponse("Status akun gagal diverifikasi.", {
        status: 503,
      });
    }
    if (!hasDeviceNotice && profile?.is_active && profile.role) {
      const dashboardUrl = request.nextUrl.clone();
      dashboardUrl.pathname = {
        operator: "/operator",
        panitia: "/panitia/dashboard",
        juri: "/juri/dashboard",
        peserta: "/dashboard",
        pendamping_regu: "/pendamping/dashboard",
      }[profile.role];
      dashboardUrl.search = "";
      return NextResponse.redirect(dashboardUrl);
    }
  }

  if (registeredDeviceId) {
    response.cookies.set(DEVICE_COOKIE_NAME, registeredDeviceId, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
