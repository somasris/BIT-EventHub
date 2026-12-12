import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_LEVELS,
  type AchievementCategory,
  type AchievementLevel,
  type AdminAnalyticsDto,
  type AdminAnalyticsQuery,
} from '@bit-event-hub/shared';
import type { AppDbClient } from '../../services/prisma.service.js';

function buildDateRangeFilter(from?: string, to?: string) {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: new Date(from) } : {}),
    ...(to ? { lte: new Date(to) } : {}),
  };
}

function buildMonthlyBuckets(
  from?: string,
  to?: string,
): Array<{
  month: string;
  label: string;
  start: Date;
  end: Date;
}> {
  const endAnchor = to ? new Date(to) : new Date();
  const endYear = endAnchor.getUTCFullYear();
  const endMonth = endAnchor.getUTCMonth();

  let startYear = endYear;
  let startMonth = endMonth - 5;
  while (startMonth < 0) {
    startMonth += 12;
    startYear -= 1;
  }

  if (from) {
    const fromDate = new Date(from);
    const fy = fromDate.getUTCFullYear();
    const fm = fromDate.getUTCMonth();
    const diffMonths = (endYear - fy) * 12 + (endMonth - fm) + 1;
    if (diffMonths >= 1 && diffMonths <= 12) {
      startYear = fy;
      startMonth = fm;
    } else if (diffMonths > 12) {
      // Cap trend window to 12 months ending at endAnchor
      startYear = endYear;
      startMonth = endMonth - 11;
      while (startMonth < 0) {
        startMonth += 12;
        startYear -= 1;
      }
    }
  }

  const buckets: Array<{ month: string; label: string; start: Date; end: Date }> = [];
  let cy = startYear;
  let cm = startMonth;

  while (cy < endYear || (cy === endYear && cm <= endMonth)) {
    const start = new Date(Date.UTC(cy, cm, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(cy, cm + 1, 0, 23, 59, 59, 999));
    const month = `${cy}-${String(cm + 1).padStart(2, '0')}`;
    const label = start.toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    buckets.push({ month, label, start, end });
    cm += 1;
    if (cm >= 12) {
      cm = 0;
      cy += 1;
    }
  }

  return buckets;
}

export async function getAdminAnalytics(
  db: AppDbClient,
  query: AdminAnalyticsQuery,
): Promise<AdminAnalyticsDto> {
  const dateFilter = buildDateRangeFilter(query.from, query.to);
  const memberWhere = dateFilter ? { createdAt: dateFilter } : undefined;
  const eventWhere = dateFilter ? { createdAt: dateFilter } : undefined;
  const participationWhere = dateFilter ? { createdAt: dateFilter } : undefined;
  const achievementWhere = dateFilter ? { achievementDate: dateFilter } : undefined;
  const experienceWhere = dateFilter ? { createdAt: dateFilter } : undefined;
  const suggestionWhere = dateFilter ? { createdAt: dateFilter } : undefined;

  const buckets = buildMonthlyBuckets(query.from, query.to);
  const trendStart = buckets[0]?.start ?? new Date();
  const trendEnd = buckets[buckets.length - 1]?.end ?? new Date();
  const trendFilter = { gte: trendStart, lte: trendEnd };

  const [
    totalMembers,
    activeMembers,
    pendingApprovalMembers,
    rejectedMembers,
    suspendedMembers,
    registrationsInRange,
    categories,
    eventsByStatusRows,
    eventsByCategoryRows,
    participationByStatusRows,
    participationByEventRows,
    participationCompletedByEventRows,
    achievementsTotalAllTime,
    achievementByCategoryRows,
    achievementByLevelRows,
    experiencesDraftCount,
    experiencesPublishedCount,
    experiencesByModerationRows,
    partUserGroups,
    completedPartUserGroups,
    achUserGroups,
    expUserGroups,
    sugUserGroups,
    trendUsers,
    trendEvents,
    trendParticipations,
    trendAchievements,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { status: 'ACTIVE' } }),
    db.user.count({ where: { status: 'PENDING_APPROVAL' } }),
    db.user.count({ where: { status: 'REJECTED' } }),
    db.user.count({ where: { status: 'SUSPENDED' } }),
    db.user.count({ where: memberWhere }),
    db.eventCategory.findMany({
      select: { id: true, name: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    db.event.groupBy({
      by: ['status'],
      where: eventWhere,
      _count: { _all: true },
    }),
    db.event.groupBy({
      by: ['categoryId', 'status'],
      where: eventWhere,
      _count: { _all: true },
    }),
    db.participation.groupBy({
      by: ['status'],
      where: participationWhere,
      _count: { _all: true },
    }),
    db.participation.groupBy({
      by: ['eventId', 'eventTitleSnapshot', 'categoryNameSnapshot'],
      where: participationWhere,
      _count: { _all: true },
    }),
    db.participation.groupBy({
      by: ['eventId', 'eventTitleSnapshot'],
      where: {
        ...participationWhere,
        status: 'COMPLETED',
      },
      _count: { _all: true },
    }),
    db.achievement.count(),
    db.achievement.groupBy({
      by: ['category'],
      where: achievementWhere,
      _count: { _all: true },
    }),
    db.achievement.groupBy({
      by: ['level'],
      where: achievementWhere,
      _count: { _all: true },
    }),
    db.experience.count({ where: { ...experienceWhere, status: 'DRAFT' } }),
    db.experience.count({ where: { ...experienceWhere, status: 'PUBLISHED' } }),
    db.experience.groupBy({
      by: ['moderationStatus'],
      where: experienceWhere,
      _count: { _all: true },
    }),
    db.participation.groupBy({
      by: ['userId'],
      where: {
        ...participationWhere,
        status: { in: ['REGISTERED', 'PARTICIPATING', 'COMPLETED'] },
      },
      _count: { _all: true },
    }),
    db.participation.groupBy({
      by: ['userId'],
      where: { ...participationWhere, status: 'COMPLETED' },
      _count: { _all: true },
    }),
    db.achievement.groupBy({
      by: ['userId'],
      where: achievementWhere,
      _count: { _all: true },
    }),
    db.experience.groupBy({
      by: ['userId'],
      where: {
        ...experienceWhere,
        status: 'PUBLISHED',
        moderationStatus: 'APPROVED',
      },
      _count: { _all: true },
    }),
    db.eventSuggestion.groupBy({
      by: ['submittedById'],
      where: { ...suggestionWhere, status: 'APPROVED' },
      _count: { _all: true },
    }),
    db.user.findMany({ where: { createdAt: trendFilter }, select: { createdAt: true } }),
    db.event.findMany({ where: { createdAt: trendFilter }, select: { createdAt: true } }),
    db.participation.findMany({ where: { createdAt: trendFilter }, select: { createdAt: true } }),
    db.achievement.findMany({
      where: { achievementDate: trendFilter },
      select: { achievementDate: true },
    }),
  ]);

  // Events status & categories
  const eventStatusMap: Record<'DRAFT' | 'PUBLISHED' | 'ARCHIVED', number> = {
    DRAFT: 0,
    PUBLISHED: 0,
    ARCHIVED: 0,
  };
  for (const row of eventsByStatusRows) {
    eventStatusMap[row.status as keyof typeof eventStatusMap] = row._count._all;
  }
  const eventsTotal = eventStatusMap.DRAFT + eventStatusMap.PUBLISHED + eventStatusMap.ARCHIVED;

  const categoryBuckets = new Map<
    string,
    { categoryId: string; categoryName: string; total: number; published: number }
  >();
  for (const cat of categories) {
    categoryBuckets.set(cat.id, {
      categoryId: cat.id,
      categoryName: cat.name,
      total: 0,
      published: 0,
    });
  }
  for (const row of eventsByCategoryRows) {
    const existing = categoryBuckets.get(row.categoryId);
    if (existing) {
      existing.total += row._count._all;
      if (row.status === 'PUBLISHED') {
        existing.published += row._count._all;
      }
    }
  }

  // Participation counts
  const participationStatusMap: Record<
    'INTERESTED' | 'REGISTERED' | 'PARTICIPATING' | 'COMPLETED' | 'WITHDRAWN',
    number
  > = {
    INTERESTED: 0,
    REGISTERED: 0,
    PARTICIPATING: 0,
    COMPLETED: 0,
    WITHDRAWN: 0,
  };
  for (const row of participationByStatusRows) {
    participationStatusMap[row.status as keyof typeof participationStatusMap] = row._count._all;
  }
  const totalParticipations = Object.values(participationStatusMap).reduce((a, b) => a + b, 0);
  const completionRatePercent =
    totalParticipations === 0
      ? null
      : Math.round((participationStatusMap.COMPLETED / totalParticipations) * 1000) / 10;

  const completedEventMap = new Map<string, number>();
  for (const row of participationCompletedByEventRows) {
    const key = `${row.eventId ?? 'none'}::${row.eventTitleSnapshot}`;
    completedEventMap.set(key, (completedEventMap.get(key) ?? 0) + row._count._all);
  }

  const eventAggregateMap = new Map<
    string,
    {
      eventId: string | null;
      eventTitle: string;
      categoryName: string | null;
      totalRecords: number;
      completedCount: number;
    }
  >();

  for (const row of participationByEventRows) {
    const key = `${row.eventId ?? 'none'}::${row.eventTitleSnapshot}`;
    const existing = eventAggregateMap.get(key) ?? {
      eventId: row.eventId,
      eventTitle: row.eventTitleSnapshot,
      categoryName: row.categoryNameSnapshot,
      totalRecords: 0,
      completedCount: completedEventMap.get(key) ?? 0,
    };
    existing.totalRecords += row._count._all;
    eventAggregateMap.set(key, existing);
  }

  const topEvents = [...eventAggregateMap.values()]
    .sort((a, b) => b.totalRecords - a.totalRecords || b.completedCount - a.completedCount)
    .slice(0, 8);

  // Achievements by category & level
  const achCatCounts = new Map<AchievementCategory, number>();
  for (const c of ACHIEVEMENT_CATEGORIES) achCatCounts.set(c, 0);
  let achievementsInRangeCount = 0;
  for (const row of achievementByCategoryRows) {
    achCatCounts.set(row.category, row._count._all);
    achievementsInRangeCount += row._count._all;
  }

  const achLevelCounts = new Map<AchievementLevel, number>();
  for (const l of ACHIEVEMENT_LEVELS) achLevelCounts.set(l, 0);
  for (const row of achievementByLevelRows) {
    achLevelCounts.set(row.level, row._count._all);
  }

  // Experiences moderation
  const expModMap: Record<'PENDING' | 'APPROVED' | 'REJECTED' | 'REMOVED', number> = {
    PENDING: 0,
    APPROVED: 0,
    REJECTED: 0,
    REMOVED: 0,
  };
  for (const row of experiencesByModerationRows) {
    expModMap[row.moderationStatus as keyof typeof expModMap] = row._count._all;
  }

  // Most Active Members (transparent metric)
  const memberMetricsMap = new Map<
    string,
    {
      participationsCount: number;
      completedCount: number;
      achievementsCount: number;
      publishedExperiencesCount: number;
      approvedSuggestionsCount: number;
    }
  >();

  const ensureMemberMetrics = (uid: string) => {
    let entry = memberMetricsMap.get(uid);
    if (!entry) {
      entry = {
        participationsCount: 0,
        completedCount: 0,
        achievementsCount: 0,
        publishedExperiencesCount: 0,
        approvedSuggestionsCount: 0,
      };
      memberMetricsMap.set(uid, entry);
    }
    return entry;
  };

  for (const row of partUserGroups) {
    ensureMemberMetrics(row.userId).participationsCount = row._count._all;
  }
  for (const row of completedPartUserGroups) {
    ensureMemberMetrics(row.userId).completedCount = row._count._all;
  }
  for (const row of achUserGroups) {
    ensureMemberMetrics(row.userId).achievementsCount = row._count._all;
  }
  for (const row of expUserGroups) {
    ensureMemberMetrics(row.userId).publishedExperiencesCount = row._count._all;
  }
  for (const row of sugUserGroups) {
    ensureMemberMetrics(row.submittedById).approvedSuggestionsCount = row._count._all;
  }

  const scoredIds = [...memberMetricsMap.entries()]
    .map(([userId, m]) => ({
      userId,
      ...m,
      activityScore:
        m.completedCount * 4 +
        m.participationsCount * 2 +
        m.achievementsCount * 3 +
        m.publishedExperiencesCount * 3 +
        m.approvedSuggestionsCount * 2,
    }))
    .filter((entry) => entry.activityScore > 0)
    .sort((a, b) => b.activityScore - a.activityScore)
    .slice(0, 15);

  const topUserProfiles =
    scoredIds.length > 0
      ? await db.user.findMany({
          where: {
            id: { in: scoredIds.map((s) => s.userId) },
            status: 'ACTIVE',
          },
          select: {
            id: true,
            name: true,
            profile: { select: { department: true, yearOfStudy: true } },
          },
        })
      : [];

  const profileById = new Map(topUserProfiles.map((u) => [u.id, u]));
  const mostActiveMembers = scoredIds
    .filter((entry) => profileById.has(entry.userId))
    .slice(0, 10)
    .map((entry) => {
      const user = profileById.get(entry.userId)!;
      return {
        userId: user.id,
        name: user.name,
        department: user.profile?.department ?? null,
        yearOfStudy: user.profile?.yearOfStudy ?? null,
        participationsCount: entry.participationsCount,
        completedCount: entry.completedCount,
        achievementsCount: entry.achievementsCount,
        publishedExperiencesCount: entry.publishedExperiencesCount,
        approvedSuggestionsCount: entry.approvedSuggestionsCount,
        activityScore: entry.activityScore,
      };
    });

  // Monthly Trends
  const bucketCounts = buckets.map((b) => ({
    month: b.month,
    label: b.label,
    registrations: 0,
    eventsCreated: 0,
    participations: 0,
    achievements: 0,
  }));
  const bucketIndexByMonth = new Map(bucketCounts.map((b, i) => [b.month, i]));
  const monthKey = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

  for (const row of trendUsers) {
    const idx = bucketIndexByMonth.get(monthKey(row.createdAt));
    if (idx !== undefined) bucketCounts[idx]!.registrations += 1;
  }
  for (const row of trendEvents) {
    const idx = bucketIndexByMonth.get(monthKey(row.createdAt));
    if (idx !== undefined) bucketCounts[idx]!.eventsCreated += 1;
  }
  for (const row of trendParticipations) {
    const idx = bucketIndexByMonth.get(monthKey(row.createdAt));
    if (idx !== undefined) bucketCounts[idx]!.participations += 1;
  }
  for (const row of trendAchievements) {
    const idx = bucketIndexByMonth.get(monthKey(row.achievementDate));
    if (idx !== undefined) bucketCounts[idx]!.achievements += 1;
  }

  const notes: string[] = [
    'Activity Score formula (transparently aggregated from verified member actions): Completed Participations × 4 + Active/Completed Participations × 2 + Achievements Logged × 3 + Approved Published Experiences × 3 + Approved Event Suggestions × 2.',
    'Participation records reflect self-reported member logs unless modified via audited administrator correction.',
  ];
  if (totalParticipations === 0) {
    notes.push(
      'Participation completion rate is unavailable (N/A) because no participation records match the selected date range.',
    );
  }
  if (dateFilter) {
    notes.push(
      'Date range filters apply to registrations, events, participation records, and experiences by creation timestamp, and to achievements by recorded achievement date.',
    );
  }

  return {
    range: {
      from: query.from ?? null,
      to: query.to ?? null,
    },
    members: {
      total: totalMembers,
      active: activeMembers,
      pendingApproval: pendingApprovalMembers,
      rejected: rejectedMembers,
      suspended: suspendedMembers,
      registrationsInRange,
    },
    events: {
      total: eventsTotal,
      byStatus: eventStatusMap,
      byCategory: [...categoryBuckets.values()],
    },
    participation: {
      total: totalParticipations,
      byStatus: participationStatusMap,
      completionRatePercent,
      topEvents,
    },
    achievements: {
      total: achievementsTotalAllTime,
      inRangeCount: achievementsInRangeCount,
      byCategory: ACHIEVEMENT_CATEGORIES.map((category) => ({
        category,
        count: achCatCounts.get(category) ?? 0,
      })),
      byLevel: ACHIEVEMENT_LEVELS.map((level) => ({
        level,
        count: achLevelCounts.get(level) ?? 0,
      })),
    },
    experiences: {
      total: experiencesDraftCount + experiencesPublishedCount,
      drafts: experiencesDraftCount,
      published: experiencesPublishedCount,
      byModerationStatus: expModMap,
    },
    mostActiveMembers,
    monthlyTrends: bucketCounts,
    notes,
  };
}
