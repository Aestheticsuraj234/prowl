import { NextRequest, NextResponse } from "next/server";
import { auth } from "./lib/auth";
import {
    AUTH_ROUTES,
    GUEST_ONLY_ROUTES,
    PROTECTED_ROUTES,
} from "@/features/auth/lib/routes";
import { headers } from "next/headers";

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

    const session = await auth.api.getSession({
        headers: await headers(),
    });

    const isProtected = PROTECTED_ROUTES.includes(pathname);
    const isGuestOnly = GUEST_ONLY_ROUTES.includes(pathname);
  
    if (isProtected && !session) {
        return NextResponse.redirect(new URL(AUTH_ROUTES.signIn, request.url));
      }

    if (isGuestOnly && session) {
        return NextResponse.redirect(new URL(AUTH_ROUTES.home, request.url));
    }

    return NextResponse.next(); 
}

export const config = {
    matcher: ["/", "/sign-in"],
};