ALTER TABLE "AdminAnnouncement"
  ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'INFO',
  ADD COLUMN "placement" TEXT NOT NULL DEFAULT 'POPUP',
  ADD COLUMN "imageUrl" TEXT,
  ADD COLUMN "actionLabel" TEXT,
  ADD COLUMN "actionUrl" TEXT,
  ADD COLUMN "filters" JSONB,
  ADD COLUMN "startsAt" TIMESTAMP(3),
  ADD COLUMN "endsAt" TIMESTAMP(3),
  ADD COLUMN "creatorId" TEXT;

CREATE INDEX "AdminAnnouncement_status_startsAt_endsAt_idx"
  ON "AdminAnnouncement"("status", "startsAt", "endsAt");
CREATE INDEX "AdminAnnouncement_createdAt_idx" ON "AdminAnnouncement"("createdAt");

CREATE TABLE "AnnouncementDelivery" (
  "id" TEXT NOT NULL,
  "announcementId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "impressionCount" INTEGER NOT NULL DEFAULT 0,
  "clickCount" INTEGER NOT NULL DEFAULT 0,
  "lastShownAt" TIMESTAMP(3),
  "dismissedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AnnouncementDelivery_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AnnouncementDelivery_announcementId_userId_key"
  ON "AnnouncementDelivery"("announcementId", "userId");
CREATE INDEX "AnnouncementDelivery_userId_dismissedAt_idx"
  ON "AnnouncementDelivery"("userId", "dismissedAt");
ALTER TABLE "AnnouncementDelivery" ADD CONSTRAINT "AnnouncementDelivery_announcementId_fkey"
  FOREIGN KEY ("announcementId") REFERENCES "AdminAnnouncement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AnnouncementDelivery" ADD CONSTRAINT "AnnouncementDelivery_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Subscription" ADD COLUMN "isTrial" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "TrialRedemption" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "deviceHash" TEXT,
  "campaignKey" TEXT NOT NULL DEFAULT 'new-user-pro-90d',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TrialRedemption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TrialRedemption_userId_key" ON "TrialRedemption"("userId");
CREATE UNIQUE INDEX "TrialRedemption_deviceHash_key" ON "TrialRedemption"("deviceHash");
CREATE INDEX "TrialRedemption_campaignKey_createdAt_idx" ON "TrialRedemption"("campaignKey", "createdAt");
ALTER TABLE "TrialRedemption" ADD CONSTRAINT "TrialRedemption_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ArenaBotProfile" (
  "id" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "avatarUrl" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "cefrLevel" "CefrLevel" NOT NULL DEFAULT 'B1',
  "accuracy" INTEGER NOT NULL DEFAULT 72,
  "responseTimeMs" INTEGER NOT NULL DEFAULT 3200,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ArenaBotProfile_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ArenaBotProfile_isActive_sortOrder_idx" ON "ArenaBotProfile"("isActive", "sortOrder");

INSERT INTO "ArenaBotProfile" ("id", "displayName", "avatarUrl", "description", "cefrLevel", "accuracy", "responseTimeMs", "sortOrder", "updatedAt") VALUES
('ai-rival-01', 'Linh Nguyễn', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-linh-01', 'Luyện từ vựng công sở TOEIC', 'A2', 58, 5200, 1, CURRENT_TIMESTAMP),
('ai-rival-02', 'Minh Trần', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-minh-02', 'Luyện phản xạ từ vựng thường gặp', 'A2', 62, 4800, 2, CURRENT_TIMESTAMP),
('ai-rival-03', 'An Phạm', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-an-03', 'Chủ đề văn phòng và lịch họp', 'B1', 67, 4200, 3, CURRENT_TIMESTAMP),
('ai-rival-04', 'Hà Lê', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-ha-04', 'Từ vựng mua sắm và dịch vụ', 'A2', 60, 4600, 4, CURRENT_TIMESTAMP),
('ai-rival-05', 'Quân Võ', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-quan-05', 'Thử thách nghe và từ vựng', 'B1', 70, 3900, 5, CURRENT_TIMESTAMP),
('ai-rival-06', 'Mai Đặng', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-mai-06', 'Từ vựng du lịch và khách sạn', 'B1', 68, 4100, 6, CURRENT_TIMESTAMP),
('ai-rival-07', 'Khoa Bùi', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-khoa-07', 'Luyện collocation công việc', 'B2', 76, 3300, 7, CURRENT_TIMESTAMP),
('ai-rival-08', 'Vy Hoàng', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-vy-08', 'Ôn từ vựng giao tiếp hàng ngày', 'A2', 64, 4300, 8, CURRENT_TIMESTAMP),
('ai-rival-09', 'Đức Phan', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-duc-09', 'Chủ đề tuyển dụng và nhân sự', 'B1', 72, 3700, 9, CURRENT_TIMESTAMP),
('ai-rival-10', 'Trang Đỗ', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-trang-10', 'Thử thách cụm động từ', 'B2', 78, 3100, 10, CURRENT_TIMESTAMP),
('ai-rival-11', 'Nam Hồ', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-nam-11', 'Luyện từ vựng tài chính cơ bản', 'B1', 70, 3800, 11, CURRENT_TIMESTAMP),
('ai-rival-12', 'Thảo Vũ', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-thao-12', 'Từ vựng nhà hàng và dịch vụ', 'A2', 61, 4500, 12, CURRENT_TIMESTAMP),
('ai-rival-13', 'Long Nguyễn', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-long-13', 'Luyện từ đồng nghĩa TOEIC', 'B2', 80, 2900, 13, CURRENT_TIMESTAMP),
('ai-rival-14', 'Chi Phạm', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-chi-14', 'Thử thách lịch trình và cuộc hẹn', 'B1', 69, 3900, 14, CURRENT_TIMESTAMP),
('ai-rival-15', 'Huy Lê', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-huy-15', 'Ôn từ vựng marketing và bán hàng', 'B2', 77, 3200, 15, CURRENT_TIMESTAMP),
('ai-rival-16', 'Yến Trần', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-yen-16', 'Luyện từ vựng dịch vụ khách hàng', 'B1', 71, 3600, 16, CURRENT_TIMESTAMP),
('ai-rival-17', 'Bảo Nguyễn', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-bao-17', 'Thử thách câu và ngữ cảnh', 'B2', 82, 2700, 17, CURRENT_TIMESTAMP),
('ai-rival-18', 'My Đặng', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-my-18', 'Luyện từ vựng vận tải và giao hàng', 'B1', 73, 3500, 18, CURRENT_TIMESTAMP),
('ai-rival-19', 'Tú Võ', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-tu-19', 'Thử thách nâng cao theo ngữ cảnh', 'C1', 88, 2300, 19, CURRENT_TIMESTAMP),
('ai-rival-20', 'Ngọc Bùi', 'https://api.dicebear.com/9.x/bottts/svg?seed=vocabflow-ngoc-20', 'Ôn tổng hợp từ vựng công sở', 'B2', 79, 3000, 20, CURRENT_TIMESTAMP);
