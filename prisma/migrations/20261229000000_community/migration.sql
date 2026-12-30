BEGIN;
-- CreateTable
CREATE TABLE "CampusPost" (
    "id" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" VARCHAR(500) NOT NULL,
    "theme" VARCHAR(12) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampusPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampusComment" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" VARCHAR(350) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampusComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampusLike" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "CampusLike_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateTable
CREATE TABLE "CampusFollow" (
    "sourceId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,

    CONSTRAINT "CampusFollow_pkey" PRIMARY KEY ("sourceId","targetId")
);

-- CreateTable
CREATE TABLE "CampusNotice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "actorId" TEXT,
    "kind" VARCHAR(24) NOT NULL,
    "postId" TEXT,
    "detail" VARCHAR(180) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),

    CONSTRAINT "CampusNotice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampusMessage" (
    "id" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    "body" VARCHAR(1500) NOT NULL,
    "theme" VARCHAR(12),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMP(3),
    "clientId" TEXT NOT NULL,
    "replyTo" TEXT,

    CONSTRAINT "CampusMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CampusPost_createdAt_idx" ON "CampusPost"("createdAt");

-- CreateIndex
CREATE INDEX "CampusPost_authorId_createdAt_idx" ON "CampusPost"("authorId", "createdAt");

-- CreateIndex
CREATE INDEX "CampusComment_postId_createdAt_idx" ON "CampusComment"("postId", "createdAt");

-- CreateIndex
CREATE INDEX "CampusComment_authorId_idx" ON "CampusComment"("authorId");

-- CreateIndex
CREATE INDEX "CampusLike_userId_idx" ON "CampusLike"("userId");

-- CreateIndex
CREATE INDEX "CampusFollow_targetId_idx" ON "CampusFollow"("targetId");

-- CreateIndex
CREATE INDEX "CampusNotice_userId_createdAt_idx" ON "CampusNotice"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CampusNotice_userId_readAt_idx" ON "CampusNotice"("userId", "readAt");

-- CreateIndex
CREATE INDEX "CampusNotice_actorId_idx" ON "CampusNotice"("actorId");

-- CreateIndex
CREATE INDEX "CampusNotice_postId_idx" ON "CampusNotice"("postId");

-- CreateIndex
CREATE INDEX "CampusMessage_replyTo_idx" ON "CampusMessage"("replyTo");

-- CreateIndex
CREATE INDEX "CampusMessage_senderId_receiverId_createdAt_idx" ON "CampusMessage"("senderId", "receiverId", "createdAt");

-- CreateIndex
CREATE INDEX "CampusMessage_receiverId_readAt_createdAt_idx" ON "CampusMessage"("receiverId", "readAt", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CampusMessage_senderId_clientId_key" ON "CampusMessage"("senderId", "clientId");

-- AddForeignKey
ALTER TABLE "CampusPost" ADD CONSTRAINT "CampusPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusComment" ADD CONSTRAINT "CampusComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CampusPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusComment" ADD CONSTRAINT "CampusComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusLike" ADD CONSTRAINT "CampusLike_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CampusPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusLike" ADD CONSTRAINT "CampusLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusFollow" ADD CONSTRAINT "CampusFollow_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusFollow" ADD CONSTRAINT "CampusFollow_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusNotice" ADD CONSTRAINT "CampusNotice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusNotice" ADD CONSTRAINT "CampusNotice_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusNotice" ADD CONSTRAINT "CampusNotice_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CampusPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusMessage" ADD CONSTRAINT "CampusMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusMessage" ADD CONSTRAINT "CampusMessage_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusMessage" ADD CONSTRAINT "CampusMessage_replyTo_fkey" FOREIGN KEY ("replyTo") REFERENCES "CampusMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CampusPost" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CampusComment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CampusLike" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CampusFollow" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CampusNotice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CampusMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudyAttempt" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "CampusPost", "CampusComment", "CampusLike", "CampusFollow", "CampusNotice", "CampusMessage", "StudyAttempt" FROM anon; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "CampusPost", "CampusComment", "CampusLike", "CampusFollow", "CampusNotice", "CampusMessage", "StudyAttempt" FROM authenticated; END IF;
END $$;
COMMIT;
