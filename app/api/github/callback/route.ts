import { Octokit } from "@octokit/rest";
import { auth } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { NextResponse, NextRequest } from "next/server";
import prisma from "@/lib/db";
import { syncInstalltion } from "@/features/github/lib/sync-installation";

export async function GET(request: NextRequest) {
    const session = await auth.api.getSession({
        headers: request.headers,
    });

    if (!session) {
        return NextResponse.redirect(appUrl("/sign-in"));
    }

    const installationId = request.nextUrl.searchParams.get("installation_id");
    const setupAction = request.nextUrl.searchParams.get("setup_action");
    const state = request.nextUrl.searchParams.get("state");
    const savedState = request.cookies.get("github_install_state")?.value;

    if (
        !installationId ||
        !["install", "update"].includes(setupAction ?? "") ||
        !state ||
        state !== savedState
    ) {
        return new Response("Invalid GitHub installation callback", {
            status: 400,
        });
    }

    const account = await prisma.account.findFirst({
        where: {
            userId: session.user.id,
            providerId: "github",
        },
    });

    if (!account) {
        return new Response("GitHub account is not connected", { status: 400 });
    }

    const { accessToken } = await auth.api.getAccessToken({
        body: {
            accountId: account.id,

        },
        headers: request.headers,
    });

    const userOctokit = new Octokit({ auth: accessToken });

    await userOctokit.request(
        "GET /user/installations/{installation_id}/repositories",
        {
            installation_id: Number(installationId),
            per_page: 1,
        },
    );

    await syncInstalltion(Number(installationId), session.user.id);

    const response = NextResponse.redirect(appUrl("/"));

    response.cookies.delete("github_install_state")
    return response;

}