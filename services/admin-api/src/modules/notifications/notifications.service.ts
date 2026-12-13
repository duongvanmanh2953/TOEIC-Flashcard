import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private prisma: PrismaService) {}

  private async resolveCampaignAudience(audience: string, filters: any = {}) {
    if (audience === 'CUSTOM' && (!Array.isArray(filters.userIds) || !filters.userIds.length)) {
      throw new BadRequestException('Select at least one learner for a custom audience');
    }
    const where: any = { status: 'ACTIVE', role: { in: ['USER', 'PREMIUM_USER'] } };
    const activeSubscription = { status: 'ACTIVE', currentPeriodEnd: { gt: new Date() } };
    if (audience === 'FREE') {
      where.subscriptions = { none: { ...activeSubscription, plan: { tier: { in: ['PLUS', 'PRO', 'ENTERPRISE', 'CUSTOM'] } } } };
    } else if (audience === 'PREMIUM') {
      where.subscriptions = { some: { ...activeSubscription, plan: { tier: { in: ['PLUS', 'PRO', 'ENTERPRISE', 'CUSTOM'] } } } };
    } else if (audience === 'INACTIVE_7D') {
      where.lastActiveAt = { lte: new Date(Date.now() - 7 * 86400000) };
    } else if (audience !== 'ALL' && audience !== 'CUSTOM') {
      throw new BadRequestException('Unknown campaign audience');
    }
    if (Array.isArray(filters.userIds) && filters.userIds.length) where.id = { in: filters.userIds.slice(0, 500) };
    if (Array.isArray(filters.levels) && filters.levels.length) {
      const validLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
      if (filters.levels.some((level: string) => !validLevels.includes(level))) throw new BadRequestException('Invalid CEFR filter');
      where.profile = { is: { englishLevel: { in: filters.levels } } };
    }
    if (filters.joinedFrom || filters.joinedTo) {
      where.createdAt = {};
      if (filters.joinedFrom) {
        where.createdAt.gte = new Date(filters.joinedFrom);
        if (Number.isNaN(where.createdAt.gte.getTime())) throw new BadRequestException('Invalid join date filter');
      }
      if (filters.joinedTo) {
        where.createdAt.lte = new Date(filters.joinedTo);
        if (Number.isNaN(where.createdAt.lte.getTime())) throw new BadRequestException('Invalid join date filter');
      }
    }

    const users = await this.prisma.user.findMany({
      where,
      select: { id: true, displayName: true, email: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    const minimumMinutes = Number(filters.studyMinutes30d) || 0;
    if (minimumMinutes <= 0) return users;

    const since = new Date(Date.now() - 30 * 86400000);
    const ids = users.map((user) => user.id);
    if (!ids.length) return [];
    const [study, focus, listening] = await Promise.all([
      this.prisma.studySession.groupBy({ by: ['userId'], where: { userId: { in: ids }, startedAt: { gte: since }, completedAt: { not: null } }, _sum: { duration: true } }),
      this.prisma.userFocusSession.groupBy({ by: ['userId'], where: { userId: { in: ids }, createdAt: { gte: since }, status: 'COMPLETED' }, _sum: { actualMinutes: true } }),
      this.prisma.userListeningSession.groupBy({ by: ['userId'], where: { userId: { in: ids }, createdAt: { gte: since } }, _sum: { playedSeconds: true } }),
    ]);
    const minutes = new Map<string, number>();
    for (const row of study) minutes.set(row.userId, (minutes.get(row.userId) || 0) + (row._sum.duration || 0) / 60);
    for (const row of focus) minutes.set(row.userId, (minutes.get(row.userId) || 0) + (row._sum.actualMinutes || 0));
    for (const row of listening) minutes.set(row.userId, (minutes.get(row.userId) || 0) + (row._sum.playedSeconds || 0) / 60);
    return users.filter((user) => (minutes.get(user.id) || 0) >= minimumMinutes);
  }

  async previewCampaignAudience(audience: string, filters: any) {
    const users = await this.resolveCampaignAudience(audience, filters);
    return { targetCount: users.length, sample: users.slice(0, 8).map(({ id, displayName, email }) => ({ id, displayName, email })) };
  }

  async searchCampaignUsers(query: string) {
    const value = query.trim();
    if (value.length < 2) return [];
    return this.prisma.user.findMany({
      where: { status: 'ACTIVE', OR: [
        { displayName: { contains: value, mode: 'insensitive' } },
        { email: { contains: value, mode: 'insensitive' } },
      ] },
      select: { id: true, displayName: true, email: true, profile: { select: { englishLevel: true } } },
      take: 20,
      orderBy: { lastActiveAt: 'desc' },
    });
  }

  async createCampaign(input: any, adminId: string) {
    const title = String(input.title || '').trim();
    const content = String(input.content || '').trim();
    if (!title || title.length > 120 || !content || content.length > 10000) {
      throw new BadRequestException('Title and content are required and must be within the allowed length');
    }
    const actionUrl = input.actionUrl ? String(input.actionUrl).trim() : null;
    if (actionUrl && !(actionUrl.startsWith('/') && !actionUrl.startsWith('//') || /^https:\/\//i.test(actionUrl))) {
      throw new BadRequestException('Action URL must be an app path or HTTPS URL');
    }
    const imageUrl = input.imageUrl ? String(input.imageUrl).trim() : null;
    if (imageUrl && !/^https:\/\//i.test(imageUrl)) throw new BadRequestException('Image URL must use HTTPS');
    const startsAt = input.startsAt ? new Date(input.startsAt) : null;
    const endsAt = input.endsAt ? new Date(input.endsAt) : new Date((startsAt || new Date()).getTime() + 30 * 86400000);
    if ((startsAt && Number.isNaN(startsAt.getTime())) || (endsAt && Number.isNaN(endsAt.getTime()))) {
      throw new BadRequestException('Invalid campaign dates');
    }
    if (startsAt && endsAt && endsAt <= startsAt) throw new BadRequestException('Campaign end must be after its start');
    return this.prisma.adminAnnouncement.create({
      data: {
        title, content,
        audience: input.audience || 'ALL',
        status: 'DRAFT',
        kind: input.kind || 'INFO',
        placement: input.placement || 'BOTH',
        imageUrl,
        actionLabel: input.actionLabel || null,
        actionUrl,
        filters: input.filters || undefined,
        startsAt,
        endsAt,
        creatorId: adminId,
      },
    });
  }

  async publishCampaign(id: string, adminId: string, scheduledAt?: string) {
    const campaign = await this.prisma.adminAnnouncement.findUnique({ where: { id } });
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.status !== 'DRAFT') throw new BadRequestException('Only draft campaigns can be published');
    const users = await this.resolveCampaignAudience(campaign.audience, campaign.filters || {});
    const start = scheduledAt ? new Date(scheduledAt) : campaign.startsAt;
    if (start && Number.isNaN(start.getTime())) throw new BadRequestException('Invalid campaign start date');
    const status = start && start.getTime() > Date.now() ? 'SCHEDULED' : 'SENT';
    const sentAt = status === 'SENT' ? new Date() : null;
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.adminAnnouncement.update({
        where: { id },
        data: { status, targetCount: users.length, scheduledAt: start, startsAt: start, sentAt },
      });
      if (users.length) await tx.announcementDelivery.createMany({
        data: users.map((user) => ({ announcementId: id, userId: user.id })),
        skipDuplicates: true,
      });
      await tx.auditLog.create({
        data: { actorId: adminId, action: 'PUBLISH_ANNOUNCEMENT', targetType: 'ANNOUNCEMENT', targetId: id, metadata: { audience: campaign.audience, targetCount: users.length, status } },
      });
      return result;
    });
    return { campaign: updated, targetCount: users.length };
  }

  async getCampaignsForAdmin() {
    const campaigns = await this.prisma.adminAnnouncement.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
    const ids = campaigns.map((campaign) => campaign.id);
    const deliveryStats = ids.length ? await this.prisma.announcementDelivery.groupBy({
      by: ['announcementId'], where: { announcementId: { in: ids } },
      _sum: { impressionCount: true, clickCount: true },
      _count: { _all: true },
    }) : [];
    const stats = new Map(deliveryStats.map((row) => [row.announcementId, row]));
    return campaigns.map((campaign) => {
      const row = stats.get(campaign.id);
      return {
        ...campaign,
        metrics: {
          recipients: row?._count._all || 0,
          impressions: row?._sum.impressionCount || 0,
          clicks: row?._sum.clickCount || 0,
        },
      };
    });
  }

  async cancelCampaign(id: string, adminId: string) {
    const campaign = await this.prisma.adminAnnouncement.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (!['SENT', 'SCHEDULED'].includes(campaign.status)) throw new BadRequestException('Only active or scheduled campaigns can be stopped');
    const updated = await this.prisma.adminAnnouncement.update({ where: { id }, data: { status: 'CANCELLED' } });
    await this.prisma.auditLog.create({ data: { actorId: adminId, action: 'CANCEL_ANNOUNCEMENT', targetType: 'ANNOUNCEMENT', targetId: id } });
    return updated;
  }

  async getActiveCampaigns(userId: string, includeHidden = false) {
    const now = new Date();
    const deliveries = await this.prisma.announcementDelivery.findMany({
      where: {
        userId,
        ...(includeHidden ? {} : { dismissedAt: null }),
        announcement: {
          status: { in: ['SENT', 'SCHEDULED'] },
          OR: [{ startsAt: null }, { startsAt: { lte: now } }],
          AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, { OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }] }],
        },
      },
      include: { announcement: true },
      orderBy: { announcement: { createdAt: 'desc' } },
    });
    return deliveries.map(({ announcement, ...delivery }) => ({ ...announcement, delivery }));
  }

  async trackCampaignEvent(userId: string, campaignId: string, event: string) {
    if (!['IMPRESSION', 'CLICK', 'DISMISS'].includes(event)) throw new BadRequestException('Unknown campaign event');
    const data: any = event === 'IMPRESSION'
      ? { impressionCount: { increment: 1 }, lastShownAt: new Date() }
      : event === 'CLICK' ? { clickCount: { increment: 1 } } : { dismissedAt: new Date() };
    const result = await this.prisma.announcementDelivery.updateMany({ where: { announcementId: campaignId, userId }, data });
    if (!result.count) throw new NotFoundException('Campaign is not assigned to this user');
    return { success: true };
  }

  /**
   * Centralized Domain Event Notification Dispatcher
   */
  async createNotification(
    userId: string,
    type: string,
    title: string,
    body: string,
    data?: any,
    expiresAt?: Date,
  ) {
    try {
      return await this.prisma.notification.create({
        data: {
          userId,
          type,
          title,
          body,
          data: data || undefined,
          expiresAt: expiresAt || undefined,
        },
      });
    } catch (err) {
      this.logger.error(`Failed to create notification for ${userId}: ${err.message}`);
      return null;
    }
  }

  /**
   * Get user notifications with tab filtering & pagination
   */
  async getUserNotifications(
    userId: string,
    options: {
      type?: string;
      unreadOnly?: boolean;
      page?: number;
      limit?: number;
    } = {},
  ) {
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(50, options.limit || 20);
    const skip = (page - 1) * limit;

    const where: any = { userId };

    if (options.unreadOnly) {
      where.readAt = null;
    }

    if (options.type && options.type !== 'ALL') {
      if (options.type === 'SUPPORT') {
        where.type = { in: ['SUPPORT_REPLY', 'SUPPORT_TICKET_UPDATE'] };
      } else if (options.type === 'LEARNING') {
        where.type = { in: ['LEARNING_REMINDER', 'REVIEW_READY', 'ACHIEVEMENT', 'WEEKLY_REPORT'] };
      } else if (options.type === 'BILLING') {
        where.type = { in: ['BILLING', 'SUBSCRIPTION_CHANGED', 'PAYMENT_SUCCESS'] };
      } else if (options.type === 'SYSTEM') {
        where.type = { in: ['SYSTEM', 'ANNOUNCEMENT', 'FEEDBACK_REPLY', 'FEEDBACK_STATUS'] };
      } else {
        where.type = options.type;
      }
    }

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);

    return {
      items,
      total,
      unreadCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getUnreadCount(userId: string) {
    const unreadCount = await this.prisma.notification.count({
      where: { userId, readAt: null },
    });
    return { unreadCount };
  }

  async markAsRead(userId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
  }

  async deleteNotification(userId: string, notificationId: string) {
    return this.prisma.notification.deleteMany({
      where: { id: notificationId, userId },
    });
  }

  async clearAll(userId: string) {
    return this.prisma.notification.deleteMany({
      where: { userId },
    });
  }

  /**
   * Admin: Broadcast Announcement to target audience
   */
  async broadcastAnnouncement(
    title: string,
    content: string,
    audience: 'ALL' | 'FREE' | 'PREMIUM' | 'INACTIVE_7D',
    adminId?: string,
  ) {
    // 1. Determine target users
    const now = new Date();
    let userFilter: any = {};

    if (audience === 'FREE') {
      userFilter = { role: 'USER' };
    } else if (audience === 'PREMIUM') {
      userFilter = { role: { in: ['PREMIUM_USER', 'SUPER_ADMIN'] } };
    } else if (audience === 'INACTIVE_7D') {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      userFilter = { lastActiveAt: { lte: sevenDaysAgo } };
    }

    const targetUsers = await this.prisma.user.findMany({
      where: userFilter,
      select: { id: true },
    });

    // 2. Create Announcement Record
    const announcement = await this.prisma.adminAnnouncement.create({
      data: {
        title,
        content,
        audience,
        status: 'SENT',
        targetCount: targetUsers.length,
        sentAt: new Date(),
      },
    });

    // 3. Batch create notifications
    if (targetUsers.length > 0) {
      await this.prisma.notification.createMany({
        data: targetUsers.map((u) => ({
          userId: u.id,
          type: 'ANNOUNCEMENT',
          title,
          body: content,
          data: { announcementId: announcement.id, route: '/notifications' },
        })),
      });
    }

    if (adminId) {
      await this.prisma.auditLog.create({
        data: {
          actorId: adminId,
          action: 'BROADCAST_ANNOUNCEMENT',
          targetType: 'ANNOUNCEMENT',
          targetId: announcement.id,
          metadata: { title, audience, targetCount: targetUsers.length },
        },
      });
    }

    return {
      success: true,
      announcement,
      targetCount: targetUsers.length,
    };
  }

  async getAnnouncements() {
    return this.prisma.adminAnnouncement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async getAdminAllNotifications(page = 1, limit = 30) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              role: true,
            },
          },
        },
      }),
      this.prisma.notification.count(),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async adminClearAllNotifications(adminId?: string) {
    const deleted = await this.prisma.notification.deleteMany({});
    if (adminId) {
      await this.prisma.auditLog.create({
        data: {
          actorId: adminId,
          action: 'CLEAR_ALL_NOTIFICATIONS',
          targetType: 'NOTIFICATION',
          targetId: 'ALL',
          metadata: { count: deleted.count },
        },
      });
    }
    return { success: true, count: deleted.count };
  }
}
