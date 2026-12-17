import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// UX shortcut only: it checks that a session cookie exists, not that it is valid.
// Real checks happen in app/(app)/layout.tsx and every /api route handler.
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/trips/:path*"],
};
