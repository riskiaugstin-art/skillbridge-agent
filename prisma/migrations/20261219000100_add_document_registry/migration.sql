CREATE TYPE "StudyDocumentStatus" AS ENUM ('UPLOADED', 'QUEUED', 'PROCESSING', 'READY', 'FAILED', 'ARCHIVED');
CREATE TYPE "DocumentJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELED');

CREATE TABLE "StudyDocument" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "moduleName" TEXT NOT NULL,
  "title" TEXT,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" BIGINT NOT NULL,
  "sha256" TEXT NOT NULL,
  "storageBucket" TEXT NOT NULL DEFAULT 'study-documents',
  "storagePath" TEXT NOT NULL,
  "status" "StudyDocumentStatus" NOT NULL DEFAULT 'UPLOADED',
  "pageCount" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "processedAt" TIMESTAMP(3),
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudyDocument_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DocumentPage" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "pageNumber" INTEGER NOT NULL,
  "text" TEXT NOT NULL,
  "charCount" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentPage_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DocumentChunk" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "pageId" TEXT,
  "chunkIndex" INTEGER NOT NULL,
  "pageStart" INTEGER,
  "pageEnd" INTEGER,
  "content" TEXT NOT NULL,
  "tokenCount" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentChunk_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DocumentAsset" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "pageId" TEXT,
  "assetType" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "fileSize" BIGINT NOT NULL,
  "storageBucket" TEXT NOT NULL DEFAULT 'study-documents',
  "storagePath" TEXT NOT NULL,
  "width" INTEGER,
  "height" INTEGER,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentAsset_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DocumentAnalysis" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT,
  "status" TEXT NOT NULL DEFAULT 'COMPLETED',
  "isWinner" BOOLEAN NOT NULL DEFAULT false,
  "durationMs" INTEGER,
  "inputTokens" INTEGER,
  "outputTokens" INTEGER,
  "resultJson" JSONB,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentAnalysis_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DocumentJob" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "jobType" TEXT NOT NULL,
  "status" "DocumentJobStatus" NOT NULL DEFAULT 'QUEUED',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "payload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudyDocument_storagePath_key" ON "StudyDocument"("storagePath");
CREATE UNIQUE INDEX "StudyDocument_userId_sha256_key" ON "StudyDocument"("userId", "sha256");
CREATE INDEX "StudyDocument_userId_createdAt_idx" ON "StudyDocument"("userId", "createdAt");
CREATE INDEX "StudyDocument_userId_status_idx" ON "StudyDocument"("userId", "status");
CREATE UNIQUE INDEX "DocumentPage_documentId_pageNumber_key" ON "DocumentPage"("documentId", "pageNumber");
CREATE INDEX "DocumentPage_documentId_pageNumber_idx" ON "DocumentPage"("documentId", "pageNumber");
CREATE UNIQUE INDEX "DocumentChunk_documentId_chunkIndex_key" ON "DocumentChunk"("documentId", "chunkIndex");
CREATE INDEX "DocumentChunk_documentId_pageStart_pageEnd_idx" ON "DocumentChunk"("documentId", "pageStart", "pageEnd");
CREATE UNIQUE INDEX "DocumentAsset_storagePath_key" ON "DocumentAsset"("storagePath");
CREATE INDEX "DocumentAsset_documentId_pageId_idx" ON "DocumentAsset"("documentId", "pageId");
CREATE INDEX "DocumentAnalysis_documentId_createdAt_idx" ON "DocumentAnalysis"("documentId", "createdAt");
CREATE INDEX "DocumentAnalysis_documentId_isWinner_idx" ON "DocumentAnalysis"("documentId", "isWinner");
CREATE INDEX "DocumentJob_status_availableAt_idx" ON "DocumentJob"("status", "availableAt");
CREATE INDEX "DocumentJob_documentId_createdAt_idx" ON "DocumentJob"("documentId", "createdAt");

ALTER TABLE "StudyDocument" ADD CONSTRAINT "StudyDocument_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentPage" ADD CONSTRAINT "DocumentPage_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "StudyDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "StudyDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "DocumentPage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DocumentAsset" ADD CONSTRAINT "DocumentAsset_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "StudyDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentAsset" ADD CONSTRAINT "DocumentAsset_pageId_fkey" FOREIGN KEY ("pageId") REFERENCES "DocumentPage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DocumentAnalysis" ADD CONSTRAINT "DocumentAnalysis_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "StudyDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DocumentJob" ADD CONSTRAINT "DocumentJob_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "StudyDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
