import prisma from "@/lib/db";
import { inngest } from "./client";
import { index } from "@/lib/pinecone";
import { getInstallationOctokit } from "@/features/github/lib/github-app";
import { embedTexts } from "@/lib/openai";

const CODE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".py",
  ".go",
  ".rs",
  ".md",
  ".json",
  ".css",
  ".html",
]

const SKIP_DIRS = ["node_modules", ".next", "dist", "build", ".git"];

function chunkText(text: string) {
  const chunkSize = 2000;
  const chunks = [];

  for (let i = 0; i < text.length; i += chunkSize) {
    chunks.push(text.slice(i, i + chunkSize));
  }

  return chunks;
}

function shouldSkipPath(path: string) {
  return SKIP_DIRS.some(
    (dir) => path.startsWith(`${dir}/`) || path.includes(`/${dir}/`),
  );
}

export const indexRepository = inngest.createFunction(
  {
    id: "index-repository",
    triggers: { event: "repo/index.requested" },
    onFailure: async ({ event }) => {
      const repositoryId = event.data.event.data.repositoryId as string;

      await prisma.gitHubRepository.update({
        where: { id: repositoryId },
        data: { indexStatus: "FAILED" },
      });
    },
  },

  async ({ event, step }) => {
    const repositoryId = event.data.repositoryId as string;

    await step.run("mark-indexing", async () => {
      await prisma.gitHubRepository.update({
        where: { id: repositoryId },
        data: { indexStatus: "INDEXING", indexedAt: null },
      })
    })

    const repo = await step.run("load-repository", async () => {
      return prisma.gitHubRepository.findUnique({
        where: { id: repositoryId },
        include: { installation: true },
      });
    });

    if (!repo) {
      throw new Error("Repository not found");
    }

    const files = await step.run("fetch-files", async () => {
      const octokit = await getInstallationOctokit(Number(repo.installation.githubInstallationId));

      const { data: ref } = await octokit.rest.git.getRef({
        owner: repo.owner,
        repo: repo.name,
        ref: `heads/${repo.defaultBranch}`
      });

      const { data: tree } = await octokit.rest.git.getTree({
        owner: repo.owner,
        repo: repo.name,
        tree_sha: ref.object.sha,
        recursive: "true",
      });

      return tree.tree.filter(
        (item) =>
          item.type === "blob" &&
          item.path &&
          !shouldSkipPath(item.path) &&
          CODE_EXTENSIONS.some((ext) => item.path!.endsWith(ext)) &&
          (item.size ?? 0) < 100_000,
      );

    });

    let indexedChunks = 0;
    const batchSize = 20;


    for (let i = 0; i < files.length; i += batchSize) {
      const batch = files.slice(i, i + batchSize);

      const chunksIndexed = await step.run(`index-batch-${i / batchSize}`, async () => {
        const octokit = await getInstallationOctokit(
          Number(repo.installation.githubInstallationId),
        );

        const fileContents = await Promise.all(
          batch.map(async (file) => {
            const { data } = await octokit.rest.repos.getContent({
              owner: repo.owner,
              repo: repo.name,
              path: file.path!,
            });

            if (Array.isArray(data) || data.type !== "file") {
              return null;
            }

            return {
              path: file.path!,
              content: Buffer.from(data.content, "base64").toString("utf8"),
            };
          }),
        );

        const allChunks: { path: string; chunk: string; chunkIndex: number }[] =
          [];

        for (const file of fileContents) {
          if (!file) continue;

          const chunks = chunkText(file.content);

          chunks.forEach((chunk, chunkIndex) => {
            allChunks.push({
              path: file.path,
              chunk,
              chunkIndex,
            });
          });
        }

        if (allChunks.length === 0) return 0;

        const embeddings = await embedTexts(allChunks.map((chunk) => chunk.chunk));

        const records = allChunks.map((item, i) => ({
          id: `${repositoryId}-${item.path}-${item.chunkIndex}`,
          values: embeddings[i],
          metadata: {
            repositoryId,
            fullName: repo.fullName,
            path: item.path,
            chunk: item.chunkIndex,
            content: item.chunk.slice(0, 1000),
          },
        }));

        await index.upsert({ records });

        return allChunks.length;

      });

      indexedChunks += chunksIndexed;
    }

    await step.run("mark-indexed", async () => {
      await prisma.gitHubRepository.update({
        where: { id: repositoryId },
        data: { indexStatus: "INDEXED", indexedAt: new Date() },
      });
    });

    return {
      repositoryId,
      fullName: repo.fullName,
      files: files.length,
      chunks: indexedChunks,
    };
  }
);