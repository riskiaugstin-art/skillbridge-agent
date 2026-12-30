CREATE TABLE "ModuleSave" (
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "documentId" TEXT NOT NULL REFERENCES "StudyDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 
 PRIMARY KEY ("userId","documentId")
);
ALTER TABLE "ModuleSave" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON "ModuleSave" FROM anon; END IF;
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN REVOKE ALL ON "ModuleSave" FROM authenticated; END IF;
END $$;
CREATE TABLE "ModuleReview" (
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "documentId" TEXT NOT NULL REFERENCES "StudyDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5), "body" VARCHAR(500) NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
 PRIMARY KEY ("userId","documentId")
);
ALTER TABLE "ModuleReview" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON "ModuleReview" FROM anon; END IF;
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='authenticated') THEN REVOKE ALL ON "ModuleReview" FROM authenticated; END IF;
END $$;
CREATE INDEX "ModuleSave_documentId_idx" ON "ModuleSave" ("documentId");
CREATE INDEX "ModuleReview_documentId_updatedAt_idx" ON "ModuleReview" ("documentId","updatedAt");
