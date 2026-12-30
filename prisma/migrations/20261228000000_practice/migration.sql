BEGIN;
CREATE TABLE "StudyAttempt"(
 "id" TEXT PRIMARY KEY,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "mixed" BOOLEAN NOT NULL,
 "questions" JSONB NOT NULL,
 "answers" JSONB,
 "points" INTEGER NOT NULL DEFAULT 0,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "finishedAt" TIMESTAMP(3)
);
CREATE INDEX "StudyAttempt_userId_finishedAt_idx" ON "StudyAttempt"("userId","finishedAt");
ALTER TABLE "StudyAttempt" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "StudyAttempt" FROM anon; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "StudyAttempt" FROM authenticated; END IF;
END $$;
COMMIT;
