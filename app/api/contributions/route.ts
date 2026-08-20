import { auth } from "@/lib/auth";
import prisma from "@/lib/db";
import { fetchContributionCalendar } from "@/lib/github-contributions";
import { headers } from "next/headers";

export async function GET(request: Request) {
  const requestHeaders = await headers();

  const session = await auth.api.getSession({ headers: requestHeaders });

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const account = await prisma.account.findFirst({
    where: { userId: session.user.id, providerId: "github" },
  });

  if (!account) {
    return Response.json(
      { error: "GitHub account is not connected" },
      { status: 400 },
    );
  }

  const { accessToken } = await auth.api.getAccessToken({
    body: { accountId: account.id },
    headers: requestHeaders,
  });

  if (!accessToken) {
    return Response.json(
      { error: "GitHub access token is unavailable" },
      { status: 400 },
    );
  }

  const yearParam = new URL(request.url).searchParams.get("year");
  const year = yearParam ? Number(yearParam) : undefined;

  try {
    const calendar = await fetchContributionCalendar(accessToken, year);
    return Response.json(calendar);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to load GitHub contributions",
      },
      { status: 502 },
    );
  }
}
