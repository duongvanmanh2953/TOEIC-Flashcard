const { PrismaClient, CefrLevel, Role, UserStatus, SubscriptionTier } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  if (!['development', 'test'].includes(process.env.NODE_ENV || '') || process.env.ALLOW_ACCOUNT_SEED !== 'true') {
    throw new Error('Account seeding is disabled unless ALLOW_ACCOUNT_SEED=true in a non-production environment.');
  }
  const learnerPassword = process.env.INITIAL_LEARNER_PASSWORD;
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;
  if (!learnerPassword || !adminPassword) {
    throw new Error('Set INITIAL_LEARNER_PASSWORD and INITIAL_ADMIN_PASSWORD before seeding accounts.');
  }
  console.log('🚀 Creating / Updating VocabFlow Accounts (1 Full Pro & 1 Admin)...');

  // 1. Ensure PRO plan exists
  const proPlan = await prisma.plan.upsert({
    where: { tier: SubscriptionTier.PRO },
    update: {
      name: 'VocabFlow Pro (Unlimited)',
      priceMonthly: 199000,
      aiDailyQuota: -1,
      maxCustomDecks: 999,
      unlimitedReviews: true,
      features: [
        'Không giới hạn lượt trò chuyện & giải thích cùng AI Tutor',
        'Thuật toán Spaced Repetition (SRS) không giới hạn',
        'Tạo không giới hạn kho từ cá nhân & bộ thẻ riêng',
        'Phân tích ngữ cảnh chuyên sâu CEFR A1-C2',
        'Xuất/Nhập dữ liệu từ vựng Anki, CSV, Quizlet',
        'Toàn quyền truy cập mọi tính năng Pro vĩnh viễn',
      ],
    },
    create: {
      tier: SubscriptionTier.PRO,
      name: 'VocabFlow Pro (Unlimited)',
      priceMonthly: 199000,
      aiDailyQuota: -1,
      maxCustomDecks: 999,
      unlimitedReviews: true,
      features: [
        'Không giới hạn lượt trò chuyện & giải thích cùng AI Tutor',
        'Thuật toán Spaced Repetition (SRS) không giới hạn',
        'Tạo không giới hạn kho từ cá nhân & bộ thẻ riêng',
        'Phân tích ngữ cảnh chuyên sâu CEFR A1-C2',
        'Xuất/Nhập dữ liệu từ vựng Anki, CSV, Quizlet',
        'Toàn quyền truy cập mọi tính năng Pro vĩnh viễn',
      ],
    },
  });

  const lifetimeEnd = new Date('2099-12-31T23:59:59.000Z');
  const passwordHash = await bcrypt.hash(learnerPassword, 10);
  const adminHash = await bcrypt.hash(adminPassword, 10);

  // 2. ACCOUNT 1: Full Rights / Full Pro Learner Account
  // Email: pro@vocabflow.ai
  console.log('📦 Setting up Full PRO Account (pro@vocabflow.ai)...');
  const proUser = await prisma.user.upsert({
    where: { email: 'pro@vocabflow.ai' },
    update: {
      role: Role.PREMIUM_USER,
      status: UserStatus.ACTIVE,
      displayName: 'VocabFlow VIP Pro',
      passwordHash,
    },
    create: {
      email: 'pro@vocabflow.ai',
      username: 'vocabflow_pro',
      displayName: 'VocabFlow VIP Pro',
      passwordHash,
      role: Role.PREMIUM_USER,
      status: UserStatus.ACTIVE,
      profile: {
        create: {
          englishLevel: CefrLevel.B2,
          targetLevel: CefrLevel.C2,
          dailyGoal: 50,
          weeklyGoal: 300,
          learningGoal: 'Master TOEIC 990 & C2 Fluent English with Unlimited AI Tutor',
        },
      },
      streak: {
        create: {
          currentStreak: 28,
          longestStreak: 45,
          lastStudyDate: new Date(),
        },
      },
      xp: {
        create: {
          totalXP: 9990,
          currentLevel: 15,
        },
      },
    },
  });

  // Attach active lifetime PRO subscription
  await prisma.subscription.deleteMany({
    where: { userId: proUser.id },
  });
  await prisma.subscription.create({
    data: {
      userId: proUser.id,
      planId: proPlan.id,
      status: 'ACTIVE',
      currentPeriodEnd: lifetimeEnd,
    },
  });
  console.log('Seeded account; credentials were provided through environment configuration.');

  // 3. ACCOUNT 2: System Administrator Account
  // Email: admin@vocabflow.ai
  console.log('📦 Setting up Admin Account (admin@vocabflow.ai)...');
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@vocabflow.ai' },
    update: {
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      displayName: 'VocabFlow Administrator',
      passwordHash: adminHash,
    },
    create: {
      email: 'admin@vocabflow.ai',
      username: 'vocabflow_admin',
      displayName: 'VocabFlow Administrator',
      passwordHash: adminHash,
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      profile: {
        create: {
          englishLevel: CefrLevel.C2,
          targetLevel: CefrLevel.C2,
          dailyGoal: 50,
          weeklyGoal: 350,
          learningGoal: 'Platform Management & Curriculum Administration',
        },
      },
      streak: {
        create: {
          currentStreak: 99,
          longestStreak: 99,
          lastStudyDate: new Date(),
        },
      },
      xp: {
        create: {
          totalXP: 25000,
          currentLevel: 25,
        },
      },
    },
  });

  // Attach active lifetime PRO subscription to Admin as well
  await prisma.subscription.deleteMany({
    where: { userId: adminUser.id },
  });
  await prisma.subscription.create({
    data: {
      userId: adminUser.id,
      planId: proPlan.id,
      status: 'ACTIVE',
      currentPeriodEnd: lifetimeEnd,
    },
  });
  console.log('Seeded account; credentials were provided through environment configuration.');

  // Also update admin@vocabflow.ai so both email logins work seamlessly
  const existingLegacyAdmin = await prisma.user.findUnique({
    where: { email: 'admin@vocabflow.ai' },
  });
  if (existingLegacyAdmin) {
    await prisma.user.update({
      where: { id: existingLegacyAdmin.id },
      data: {
        role: Role.SUPER_ADMIN,
        status: UserStatus.ACTIVE,
        passwordHash: adminHash,
      },
    });
    await prisma.subscription.deleteMany({
      where: { userId: existingLegacyAdmin.id },
    });
    await prisma.subscription.create({
      data: {
        userId: existingLegacyAdmin.id,
        planId: proPlan.id,
        status: 'ACTIVE',
        currentPeriodEnd: lifetimeEnd,
      },
    });
    console.log('Seeded account; credentials were provided through environment configuration.');
  }

  // Also upgrade learner@vocabflow.ai to Pro
  const demoLearner = await prisma.user.findUnique({
    where: { email: 'learner@vocabflow.ai' },
  });
  if (demoLearner) {
    await prisma.user.update({
      where: { id: demoLearner.id },
      data: { role: Role.PREMIUM_USER },
    });
    await prisma.subscription.deleteMany({
      where: { userId: demoLearner.id },
    });
    await prisma.subscription.create({
      data: {
        userId: demoLearner.id,
        planId: proPlan.id,
        status: 'ACTIVE',
        currentPeriodEnd: lifetimeEnd,
      },
    });
    console.log('Seeded account; credentials were provided through environment configuration.');
  }

  console.log('\n🎉 ALL ACCOUNTS CREATED & VERIFIED SUCCESSFULLY!');
}

main()
  .catch((e) => {
    console.error('❌ Error creating accounts:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
