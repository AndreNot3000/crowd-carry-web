import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PREFIXES = [
  "/shipper",
  "/carrier",
  "/apply-carrier",
  "/hub",
  "/operations",
  "/finance",
  "/admin",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const hasAuthCookie = request.cookies.get("cc_auth")?.value === "1";
  if (!hasAuthCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/shipper/:path*",
    "/carrier/:path*",
    "/apply-carrier/:path*",
    "/hub/:path*",
    "/operations/:path*",
    "/finance/:path*",
    "/admin/:path*",
  ],
};
