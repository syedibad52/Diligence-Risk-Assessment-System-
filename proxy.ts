import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { allowedRoles, HOME_BY_ROLE } from "@/lib/roles";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (pathname === "/login") {
    if (token) return NextResponse.redirect(new URL(HOME_BY_ROLE[token.role], req.url));
    return NextResponse.next();
  }

  if (!token) {
    const url = new URL("/login", req.url);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  const roles = allowedRoles(pathname);
  if (roles && !roles.includes(token.role)) {
    return NextResponse.redirect(new URL(HOME_BY_ROLE[token.role], req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/dashboard/:path*", "/suppliers/:path*", "/agent/:path*", "/admin/:path*"],
};
