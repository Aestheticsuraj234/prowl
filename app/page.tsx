
import { Button, buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { requireAuth } from "@/features/auth/actions";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { authClient } from "@/lib/auth-client";
import prisma from "@/lib/db";
import { cn } from "@/lib/utils";
import Image from "next/image";

export default async function Home() {

  const session = await requireAuth();

  const installations = await prisma.gitHubInstallation.findMany({
    where: {
      userId: session.user.id,
    },
    include: {
      repositories: {
        orderBy: {
          fullName: "asc",
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  })

  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-10 dark:bg-black">
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">GitHub App</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as {session.user.email}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/github/install"
            className={cn(buttonVariants({ size: "lg" }))}
          >
            Connect GitHub App
          </a>
        <SignOutButton />
        </div>
      </header>

      {installations.length === 0 ? (
        <section className="rounded-2xl border bg-background p-8 text-center">
          <h2 className="text-xl font-medium">No installation connected</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Install the app on your personal account or an organization.
          </p>
        </section>
      ) : (
        installations.map((installation) => (
          <section
            key={installation.id}
            className="rounded-2xl border bg-background p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-semibold">
                    {installation.targetLogin}
                  </h2>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs">
                    {installation.targetType}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs">
                    {installation.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {installation.repositories.length} repositories ·{" "}
                  {installation.repositorySelection} access
                </p>
              </div>

              <a
                href={`https://github.com/settings/installations/${installation.githubInstallationId}`}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                Configure on GitHub
              </a>
            </div>

            <div className="mt-5 divide-y rounded-xl border">
              {installation.repositories.map((repository) => (
                <div
                  key={repository.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <span className="font-medium">{repository.fullName}</span>
                  <span className="text-xs text-muted-foreground">
                    {repository.private ? "Private" : "Public"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  </main>
  );
}
