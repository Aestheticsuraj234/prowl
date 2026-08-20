-- AlterTable
ALTER TABLE "GitHubRepository" ADD COLUMN     "indexStatus" TEXT NOT NULL DEFAULT 'NOT_INDEXED',
ADD COLUMN     "indexedAt" TIMESTAMP(3);
