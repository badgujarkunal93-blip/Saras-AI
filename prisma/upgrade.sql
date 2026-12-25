CREATE TABLE IF NOT EXISTS "Mistake" (
 "id" TEXT NOT NULL PRIMARY KEY, "user_id" TEXT NOT NULL, "question_id" TEXT NOT NULL,
 "video_id" TEXT NOT NULL, "topic" TEXT NOT NULL, "start_seconds" INTEGER NOT NULL,
 "question" TEXT NOT NULL, "answer" TEXT NOT NULL, "correct" TEXT NOT NULL,
 "explanation" TEXT, "due" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "reviews" INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS "Mistake_user_id_question_id_key" ON "Mistake"("user_id", "question_id");
CREATE INDEX IF NOT EXISTS "Mistake_user_id_due_idx" ON "Mistake"("user_id","due");
CREATE TABLE IF NOT EXISTS "PersonalCard" (
 "id" TEXT NOT NULL PRIMARY KEY, "user_id" TEXT NOT NULL, "video_id" TEXT NOT NULL,
 "original_id" TEXT, "front" TEXT NOT NULL, "back" TEXT NOT NULL,
 "mastered" BOOLEAN NOT NULL DEFAULT false,"hidden" BOOLEAN NOT NULL DEFAULT false,
 "generated" BOOLEAN NOT NULL DEFAULT false,"created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("video_id") REFERENCES "Video"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "PersonalCard_user_id_original_id_key" ON "PersonalCard"("user_id","original_id");
CREATE INDEX IF NOT EXISTS "PersonalCard_user_id_video_id_idx" ON "PersonalCard"("user_id","video_id");
