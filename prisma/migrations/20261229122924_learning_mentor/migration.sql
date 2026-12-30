BEGIN;
-- CreateTable
CREATE TABLE "LearningData" (
    "userId" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "LearningData_pkey" PRIMARY KEY ("userId","slot")
);

-- CreateTable
CREATE TABLE "StudyDuel" (
    "id" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "questions" JSONB NOT NULL,
    "firstScore" INTEGER,
    "secondScore" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyDuel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudyDuel_fromId_createdAt_idx" ON "StudyDuel"("fromId", "createdAt");

-- CreateIndex
CREATE INDEX "StudyDuel_toId_createdAt_idx" ON "StudyDuel"("toId", "createdAt");

-- AddForeignKey
ALTER TABLE "LearningData" ADD CONSTRAINT "LearningData_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyDuel" ADD CONSTRAINT "StudyDuel_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyDuel" ADD CONSTRAINT "StudyDuel_toId_fkey" FOREIGN KEY ("toId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LearningData" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudyDuel" ENABLE ROW LEVEL SECURITY;
COMMIT;
