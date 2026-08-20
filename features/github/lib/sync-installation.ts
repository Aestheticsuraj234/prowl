import prisma from "@/lib/db";
import {
    getInstallationOctokit,
    githubApp,
} from "@/features/github/lib/github-app";

export async function syncInstalltion(githubInstallationId: number, userId?: string) {
    const { data: installation } =
        await githubApp.octokit.rest.apps.getInstallation({
            installation_id: githubInstallationId,
        });

    const octokit = await getInstallationOctokit(githubInstallationId);

    const repositories = await octokit.paginate(
        octokit.rest.apps.listReposAccessibleToInstallation,
        { per_page: 100 },
        (response) => response.data,
    )

    const account = installation.account as {
        id: number;
        login?: string;
        slug?: string;
      };

      await prisma.$transaction(async (tx) => {
        const savedInstallation = await tx.gitHubInstallation.upsert({
          where: {
            githubInstallationId: String(githubInstallationId),
          },
          create: {
            githubInstallationId: String(githubInstallationId),
            targetId: String(installation.target_id),
            targetLogin: account.login ?? account.slug ?? "unknown",
            targetType: installation.target_type,
            repositorySelection: installation.repository_selection,
            status: installation.suspended_at ? "SUSPENDED" : "ACTIVE",
            userId,
          },
          update: {
            targetId: String(installation.target_id),
            targetLogin: account.login ?? account.slug ?? "unknown",
            targetType: installation.target_type,
            repositorySelection: installation.repository_selection,
            status: installation.suspended_at ? "SUSPENDED" : "ACTIVE",
            ...(userId ? { userId } : {}),
          },
        });
    
        const repositoryIds = repositories.map((repository) =>
          String(repository.id),
        );
    
        await tx.gitHubRepository.deleteMany({
          where: {
            OR: [
              { installationId: savedInstallation.id },
              { githubRepositoryId: { in: repositoryIds } },
            ],
          },
        });
    
        await tx.gitHubRepository.createMany({
          data: repositories.map((repository) => ({
            githubRepositoryId: String(repository.id),
            nodeId: repository.node_id,
            owner: repository.owner.login,
            name: repository.name,
            fullName: repository.full_name,
            private: repository.private,
            defaultBranch: repository.default_branch,
            installationId: savedInstallation.id,
          })),
        });
      });    

}