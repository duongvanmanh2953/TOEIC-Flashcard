ALTER TABLE "CustomGameRoom"
ADD COLUMN "quizSettings" JSONB,
ADD COLUMN "quizQuestions" JSONB,
ADD COLUMN "quizResult" JSONB,
ADD COLUMN "quizStartsAt" TIMESTAMP(3);
