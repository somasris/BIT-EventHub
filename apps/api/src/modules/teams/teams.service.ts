import type {
  CreateJoinRequestInput,
  CreateTeamInput,
  InviteTeamMemberInput,
  PaginationMeta,
  RejectJoinRequestInput,
  TeamDiscoverQuery,
  TeamDto,
  TeamJoinRequestDto,
  TransferLeadershipInput,
  UpdateTeamInput,
} from '@bit-event-hub/shared';
import type { Event, MemberProfile, Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../middleware/errorHandler.js';
import { recordAuditLog } from '../../services/audit.service.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toTeamDto, toTeamJoinRequestDto } from '../../utils/phase5Mapper.js';
import type { RequestMeta } from '../../utils/requestMeta.js';
import { createNotificationSafe } from '../notifications/notifications.service.js';

export const TEAM_INCLUDE = {
  event: {
    include: {
      category: {
        select: {
          id: true,
          name: true,
          slug: true,
        },
      },
    },
  },
  leader: {
    select: {
      id: true,
      name: true,
      profile: {
        select: {
          department: true,
          yearOfStudy: true,
          skills: true,
        },
      },
    },
  },
  members: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          profile: {
            select: {
              department: true,
              yearOfStudy: true,
              skills: true,
            },
          },
        },
      },
    },
    orderBy: [{ joinedAt: 'asc' }],
  },
  joinRequests: {
    select: {
      id: true,
      applicantId: true,
      status: true,
    },
  },
} satisfies Prisma.TeamInclude;

export const JOIN_REQUEST_INCLUDE = {
  team: {
    select: {
      id: true,
      name: true,
      status: true,
      event: {
        select: {
          title: true,
        },
      },
    },
  },
  applicant: {
    select: {
      id: true,
      name: true,
      profile: {
        select: {
          department: true,
          yearOfStudy: true,
          skills: true,
        },
      },
    },
  },
} as const;

export interface TeamDiscoverResult {
  items: TeamDto[];
  pagination: PaginationMeta;
}

function assertEventSupportsTeams(event: Pick<Event, 'status' | 'participationType'>): void {
  if (event.status !== 'PUBLISHED') {
    throw new HttpError(
      409,
      'EVENT_NOT_PUBLISHED',
      'Teams can only be created or joined for published events.',
    );
  }
  if (event.participationType === 'INDIVIDUAL') {
    throw new HttpError(
      409,
      'INDIVIDUAL_ONLY_EVENT',
      'This event only allows individual participation and does not support teams.',
    );
  }
}

function assertMemberEligibleForEvent(
  event: Pick<Event, 'eligibleYears' | 'eligibleDepartments'>,
  profile: Pick<MemberProfile, 'yearOfStudy' | 'department'> | null,
): void {
  if (event.eligibleYears.length > 0) {
    if (!profile || !event.eligibleYears.includes(profile.yearOfStudy)) {
      throw new HttpError(
        403,
        'NOT_ELIGIBLE_FOR_EVENT',
        'Your year of study does not match this event’s eligibility criteria.',
      );
    }
  }

  if (event.eligibleDepartments.length > 0) {
    const dept = profile?.department.toLowerCase();
    if (!dept || !event.eligibleDepartments.some((d) => d.toLowerCase() === dept)) {
      throw new HttpError(
        403,
        'NOT_ELIGIBLE_FOR_EVENT',
        'Your department does not match this event’s eligibility criteria.',
      );
    }
  }
}

function assertTeamCapacityWithinEventBounds(
  maxMembers: number,
  event: Pick<Event, 'minimumTeamSize' | 'maximumTeamSize'>,
): void {
  if (event.minimumTeamSize !== null && maxMembers < event.minimumTeamSize) {
    throw new HttpError(
      400,
      'TEAM_SIZE_TOO_SMALL',
      `Team capacity must be at least ${event.minimumTeamSize} members for this event.`,
    );
  }
  if (event.maximumTeamSize !== null && maxMembers > event.maximumTeamSize) {
    throw new HttpError(
      400,
      'TEAM_SIZE_TOO_LARGE',
      `Team capacity cannot exceed ${event.maximumTeamSize} members for this event.`,
    );
  }
}

export async function createTeam(
  db: AppDbClient,
  userId: string,
  input: CreateTeamInput,
  meta: RequestMeta,
): Promise<TeamDto> {
  const [event, profile, existingLeaderTeam] = await Promise.all([
    db.event.findUnique({ where: { id: input.eventId } }),
    db.memberProfile.findUnique({ where: { userId } }),
    db.team.findFirst({
      where: {
        eventId: input.eventId,
        leaderId: userId,
        status: { in: ['OPEN', 'CLOSED'] },
      },
    }),
  ]);

  if (!event) {
    throw new HttpError(404, 'EVENT_NOT_FOUND', 'Event was not found.');
  }

  assertEventSupportsTeams(event);
  assertMemberEligibleForEvent(event, profile);
  assertTeamCapacityWithinEventBounds(input.maxMembers, event);

  if (existingLeaderTeam) {
    throw new HttpError(
      409,
      'DUPLICATE_TEAM_FOR_EVENT',
      'You already lead an active team for this event.',
    );
  }

  const created = await db.$transaction(async (tx) => {
    const team = await tx.team.create({
      data: {
        eventId: event.id,
        leaderId: userId,
        name: input.name,
        description: input.description,
        requiredSkills: input.requiredSkills ?? [],
        maxMembers: input.maxMembers,
        collaborationNote: input.collaborationNote ?? null,
        status: 'OPEN',
      },
    });

    await tx.teamMember.create({
      data: {
        teamId: team.id,
        userId,
        role: 'LEADER',
      },
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'TEAM_CREATED',
      entityType: 'Team',
      entityId: team.id,
      metadata: { eventId: event.id, name: team.name, maxMembers: team.maxMembers },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return tx.team.findUnique({
      where: { id: team.id },
      include: TEAM_INCLUDE,
    });
  });

  return toTeamDto(created!, userId, true);
}

export async function listMyTeams(db: AppDbClient, userId: string): Promise<TeamDto[]> {
  const teams = await db.team.findMany({
    where: {
      status: { not: 'DISBANDED' },
      members: {
        some: { userId },
      },
    },
    include: TEAM_INCLUDE,
    orderBy: [{ updatedAt: 'desc' }],
  });

  return teams.map((t) => toTeamDto(t, userId, true));
}

export async function discoverTeams(
  db: AppDbClient,
  userId: string,
  query: TeamDiscoverQuery,
): Promise<TeamDiscoverResult> {
  const teams = await db.team.findMany({
    where: {
      status: query.status ?? { in: ['OPEN', 'CLOSED'] },
      event: {
        status: 'PUBLISHED',
        participationType: { in: ['TEAM', 'BOTH'] },
      },
      ...(query.eventId ? { eventId: query.eventId } : {}),
    },
    include: TEAM_INCLUDE,
    orderBy: [{ createdAt: 'desc' }],
  });

  const skillNeedle = query.skill?.trim().toLowerCase();
  const searchNeedle = query.search?.trim().toLowerCase();

  const filtered = teams.filter((team) => {
    if (skillNeedle) {
      const hasSkill = team.requiredSkills.some((s) => s.toLowerCase().includes(skillNeedle));
      if (!hasSkill) return false;
    }

    if (query.hasOpenPositions === true) {
      if (team.status !== 'OPEN' || team.members.length >= team.maxMembers) {
        return false;
      }
    }

    if (searchNeedle) {
      const matchesName = team.name.toLowerCase().includes(searchNeedle);
      const matchesDesc = team.description.toLowerCase().includes(searchNeedle);
      const matchesEvent = team.event.title.toLowerCase().includes(searchNeedle);
      if (!matchesName && !matchesDesc && !matchesEvent) {
        return false;
      }
    }

    return true;
  });

  const totalItems = filtered.length;
  const skip = (query.page - 1) * query.pageSize;
  const paged = filtered.slice(skip, skip + query.pageSize);

  return {
    items: paged.map((t) => toTeamDto(t, userId, false)),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / query.pageSize),
    },
  };
}

export async function getTeamById(
  db: AppDbClient,
  userId: string,
  teamId: string,
): Promise<TeamDto> {
  const team = await db.team.findUnique({
    where: { id: teamId },
    include: TEAM_INCLUDE,
  });

  if (!team || team.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }

  return toTeamDto(team, userId, true);
}

export async function updateTeam(
  db: AppDbClient,
  userId: string,
  teamId: string,
  input: UpdateTeamInput,
  meta: RequestMeta,
): Promise<TeamDto> {
  const existing = await db.team.findUnique({
    where: { id: teamId },
    include: TEAM_INCLUDE,
  });

  if (!existing || existing.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }

  if (existing.leaderId !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only the team leader can update this team.');
  }

  if (input.maxMembers !== undefined) {
    if (input.maxMembers < existing.members.length) {
      throw new HttpError(
        409,
        'TEAM_CAPACITY_BELOW_MEMBERS',
        `Team capacity cannot be reduced below current member count (${existing.members.length}).`,
      );
    }
    assertTeamCapacityWithinEventBounds(input.maxMembers, existing.event);
  }

  const updated = await db.$transaction(async (tx) => {
    const team = await tx.team.update({
      where: { id: teamId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.requiredSkills !== undefined ? { requiredSkills: input.requiredSkills } : {}),
        ...(input.maxMembers !== undefined ? { maxMembers: input.maxMembers } : {}),
        ...(input.collaborationNote !== undefined
          ? { collaborationNote: input.collaborationNote }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
      include: TEAM_INCLUDE,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'TEAM_UPDATED',
      entityType: 'Team',
      entityId: team.id,
      metadata: { name: team.name, status: team.status },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return team;
  });

  return toTeamDto(updated, userId, true);
}

export async function disbandTeam(
  db: AppDbClient,
  userId: string,
  teamId: string,
  meta: RequestMeta,
): Promise<void> {
  const existing = await db.team.findUnique({
    where: { id: teamId },
    include: TEAM_INCLUDE,
  });

  if (!existing || existing.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }

  if (existing.leaderId !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only the team leader can disband this team.');
  }

  await db.$transaction(async (tx) => {
    await tx.team.update({
      where: { id: teamId },
      data: { status: 'DISBANDED' },
    });

    const pendingRequests = await tx.teamJoinRequest.findMany({
      where: { teamId, status: 'PENDING' },
    });

    for (const req of pendingRequests) {
      await tx.teamJoinRequest.update({
        where: { id: req.id },
        data: {
          status: 'REJECTED',
          reviewedById: userId,
          reviewedAt: new Date(),
          decisionNote: 'Team was disbanded by its leader.',
        },
      });
      await createNotificationSafe(tx, {
        userId: req.applicantId,
        type: 'TEAM_JOIN_REQUEST_REJECTED',
        title: `Team disbanded: ${existing.name}`,
        message: `Your pending request to join "${existing.name}" was closed because the team was disbanded.`,
        entityType: 'Team',
        entityId: teamId,
        actionUrl: '/teams/discover',
        dedupeKey: `team-disband-req:${req.id}`,
      });
    }

    for (const member of existing.members) {
      if (member.userId !== userId) {
        await createNotificationSafe(tx, {
          userId: member.userId,
          type: 'TEAM_MEMBERSHIP_CHANGED',
          title: `Team disbanded: ${existing.name}`,
          message: `The team "${existing.name}" for ${existing.event.title} has been disbanded by the leader.`,
          entityType: 'Team',
          entityId: teamId,
          actionUrl: '/teams',
          dedupeKey: `team-disband-member:${teamId}:${member.userId}`,
        });
      }
    }

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'TEAM_DISBANDED',
      entityType: 'Team',
      entityId: teamId,
      metadata: { name: existing.name },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });
}

export async function submitJoinRequest(
  db: AppDbClient,
  userId: string,
  teamId: string,
  input: CreateJoinRequestInput,
): Promise<TeamJoinRequestDto> {
  const [team, profile] = await Promise.all([
    db.team.findUnique({ where: { id: teamId }, include: TEAM_INCLUDE }),
    db.memberProfile.findUnique({ where: { userId } }),
  ]);

  if (!team || team.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }

  assertEventSupportsTeams(team.event);
  assertMemberEligibleForEvent(team.event, profile);

  if (team.status !== 'OPEN') {
    throw new HttpError(409, 'TEAM_NOT_OPEN', 'This team is currently closed to new requests.');
  }

  if (team.members.some((m) => m.userId === userId)) {
    throw new HttpError(409, 'ALREADY_TEAM_MEMBER', 'You are already a member of this team.');
  }

  if (team.members.length >= team.maxMembers) {
    throw new HttpError(409, 'TEAM_FULL', 'This team has already reached maximum capacity.');
  }

  const created = await db.$transaction(async (tx) => {
    const existingPending = await tx.teamJoinRequest.findFirst({
      where: {
        teamId,
        applicantId: userId,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      throw new HttpError(
        409,
        'DUPLICATE_JOIN_REQUEST',
        'You already have a pending join request for this team.',
      );
    }

    const req = await tx.teamJoinRequest.create({
      data: {
        teamId,
        applicantId: userId,
        message: input.message ?? null,
        status: 'PENDING',
      },
      include: JOIN_REQUEST_INCLUDE,
    });

    await createNotificationSafe(tx, {
      userId: team.leaderId,
      type: 'TEAM_JOIN_REQUEST_RECEIVED',
      title: `New join request for ${team.name}`,
      message: `${req.applicant.name} requested to join "${team.name}" (${team.event.title}).`,
      entityType: 'Team',
      entityId: team.id,
      actionUrl: `/teams/${team.id}`,
      dedupeKey: `team-join-req:${req.id}`,
    });

    return req;
  });

  return toTeamJoinRequestDto(created);
}

export async function listTeamJoinRequests(
  db: AppDbClient,
  userId: string,
  teamId: string,
): Promise<TeamJoinRequestDto[]> {
  const team = await db.team.findUnique({ where: { id: teamId } });
  if (!team || team.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }

  if (team.leaderId !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only the team leader can view incoming join requests.');
  }

  const requests = await db.teamJoinRequest.findMany({
    where: { teamId },
    include: JOIN_REQUEST_INCLUDE,
    orderBy: [{ createdAt: 'desc' }],
  });

  return requests.map(toTeamJoinRequestDto);
}

export async function listMyJoinRequests(
  db: AppDbClient,
  userId: string,
): Promise<TeamJoinRequestDto[]> {
  const requests = await db.teamJoinRequest.findMany({
    where: { applicantId: userId },
    include: JOIN_REQUEST_INCLUDE,
    orderBy: [{ createdAt: 'desc' }],
  });

  return requests.map(toTeamJoinRequestDto);
}

export async function approveJoinRequest(
  db: AppDbClient,
  leaderUserId: string,
  teamId: string,
  requestId: string,
  meta: RequestMeta,
): Promise<{ request: TeamJoinRequestDto; team: TeamDto }> {
  const result = await db.$transaction(async (tx) => {
    const team = await tx.team.findUnique({
      where: { id: teamId },
      include: TEAM_INCLUDE,
    });

    if (!team || team.status === 'DISBANDED') {
      throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
    }
    if (team.leaderId !== leaderUserId) {
      throw new HttpError(403, 'FORBIDDEN', 'Only the team leader can approve join requests.');
    }

    assertEventSupportsTeams(team.event);

    const req = await tx.teamJoinRequest.findUnique({
      where: { id: requestId },
      include: JOIN_REQUEST_INCLUDE,
    });
    if (!req || req.teamId !== teamId) {
      throw new HttpError(404, 'JOIN_REQUEST_NOT_FOUND', 'Join request was not found.');
    }
    if (req.status !== 'PENDING') {
      throw new HttpError(
        409,
        'REQUEST_ALREADY_PROCESSED',
        'Only pending join requests can be approved.',
      );
    }

    if (team.status !== 'OPEN') {
      throw new HttpError(409, 'TEAM_NOT_OPEN', 'Re-open team recruitment before approving.');
    }

    const currentMemberCount = await tx.teamMember.count({ where: { teamId } });
    if (currentMemberCount >= team.maxMembers) {
      throw new HttpError(409, 'TEAM_FULL', 'Cannot approve request because the team is full.');
    }

    const alreadyMember = await tx.teamMember.findUnique({
      where: {
        teamId_userId: {
          teamId,
          userId: req.applicantId,
        },
      },
    });
    if (alreadyMember) {
      throw new HttpError(409, 'ALREADY_TEAM_MEMBER', 'Applicant is already a member.');
    }

    await tx.teamMember.create({
      data: {
        teamId,
        userId: req.applicantId,
        role: 'MEMBER',
      },
    });

    const updatedRequest = await tx.teamJoinRequest.update({
      where: { id: requestId },
      data: {
        status: 'APPROVED',
        reviewedById: leaderUserId,
        reviewedAt: new Date(),
      },
      include: JOIN_REQUEST_INCLUDE,
    });

    // Auto-close recruitment if team reaches capacity after adding this member
    if (currentMemberCount + 1 >= team.maxMembers) {
      await tx.team.update({
        where: { id: teamId },
        data: { status: 'CLOSED' },
      });
    }

    await createNotificationSafe(tx, {
      userId: req.applicantId,
      type: 'TEAM_JOIN_REQUEST_APPROVED',
      title: `Joined team: ${team.name}`,
      message: `Your request to join "${team.name}" for ${team.event.title} was approved.`,
      entityType: 'Team',
      entityId: team.id,
      actionUrl: `/teams/${team.id}`,
      dedupeKey: `team-join-decision:${req.id}:APPROVED`,
    });

    await recordAuditLog(tx, {
      actorId: leaderUserId,
      targetUserId: req.applicantId,
      action: 'TEAM_JOIN_REQUEST_APPROVED',
      entityType: 'TeamJoinRequest',
      entityId: req.id,
      metadata: { teamId: team.id },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const refreshedTeam = await tx.team.findUnique({
      where: { id: teamId },
      include: TEAM_INCLUDE,
    });

    return {
      request: updatedRequest,
      team: refreshedTeam!,
    };
  });

  return {
    request: toTeamJoinRequestDto(result.request),
    team: toTeamDto(result.team, leaderUserId, true),
  };
}

export async function rejectJoinRequest(
  db: AppDbClient,
  leaderUserId: string,
  teamId: string,
  requestId: string,
  input: RejectJoinRequestInput,
  meta: RequestMeta,
): Promise<TeamJoinRequestDto> {
  const team = await db.team.findUnique({
    where: { id: teamId },
    include: { event: true },
  });

  if (!team || team.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }
  if (team.leaderId !== leaderUserId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only the team leader can reject join requests.');
  }

  const req = await db.teamJoinRequest.findUnique({
    where: { id: requestId },
    include: JOIN_REQUEST_INCLUDE,
  });
  if (!req || req.teamId !== teamId) {
    throw new HttpError(404, 'JOIN_REQUEST_NOT_FOUND', 'Join request was not found.');
  }
  if (req.status !== 'PENDING') {
    throw new HttpError(
      409,
      'REQUEST_ALREADY_PROCESSED',
      'Only pending join requests can be rejected.',
    );
  }

  const updated = await db.$transaction(async (tx) => {
    const nextReq = await tx.teamJoinRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        reviewedById: leaderUserId,
        reviewedAt: new Date(),
        decisionNote: input.reason ?? null,
      },
      include: JOIN_REQUEST_INCLUDE,
    });

    await createNotificationSafe(tx, {
      userId: req.applicantId,
      type: 'TEAM_JOIN_REQUEST_REJECTED',
      title: `Join request declined: ${team.name}`,
      message: input.reason
        ? `Your request to join "${team.name}" was declined: ${input.reason}`
        : `Your request to join "${team.name}" for ${team.event.title} was declined.`,
      entityType: 'Team',
      entityId: team.id,
      actionUrl: '/teams/discover',
      dedupeKey: `team-join-decision:${req.id}:REJECTED`,
    });

    await recordAuditLog(tx, {
      actorId: leaderUserId,
      targetUserId: req.applicantId,
      action: 'TEAM_JOIN_REQUEST_REJECTED',
      entityType: 'TeamJoinRequest',
      entityId: req.id,
      metadata: { teamId: team.id, reason: input.reason ?? null },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return nextReq;
  });

  return toTeamJoinRequestDto(updated);
}

export async function withdrawJoinRequest(
  db: AppDbClient,
  userId: string,
  teamId: string,
  requestId: string,
): Promise<TeamJoinRequestDto> {
  const req = await db.teamJoinRequest.findUnique({
    where: { id: requestId },
    include: JOIN_REQUEST_INCLUDE,
  });

  if (!req || req.teamId !== teamId) {
    throw new HttpError(404, 'JOIN_REQUEST_NOT_FOUND', 'Join request was not found.');
  }
  if (req.applicantId !== userId) {
    throw new HttpError(403, 'FORBIDDEN', 'You can only withdraw your own join requests.');
  }
  if (req.status !== 'PENDING') {
    throw new HttpError(
      409,
      'REQUEST_ALREADY_PROCESSED',
      'Only pending join requests can be withdrawn.',
    );
  }

  const updated = await db.teamJoinRequest.update({
    where: { id: requestId },
    data: { status: 'WITHDRAWN' },
    include: JOIN_REQUEST_INCLUDE,
  });

  return toTeamJoinRequestDto(updated);
}

export async function leaveTeam(
  db: AppDbClient,
  userId: string,
  teamId: string,
  meta: RequestMeta,
): Promise<{ disbanded: boolean }> {
  const team = await db.team.findUnique({
    where: { id: teamId },
    include: TEAM_INCLUDE,
  });

  if (!team || team.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }

  const membership = team.members.find((m) => m.userId === userId);
  if (!membership) {
    throw new HttpError(404, 'NOT_A_TEAM_MEMBER', 'You are not a member of this team.');
  }

  if (membership.role === 'LEADER') {
    if (team.members.length > 1) {
      throw new HttpError(
        409,
        'LEADERSHIP_TRANSFER_REQUIRED',
        'Transfer team leadership to another member before leaving, or disband the team.',
      );
    }

    // Leader is the sole remaining member — disband safely so no leaderless team remains.
    await disbandTeam(db, userId, teamId, meta);
    return { disbanded: true };
  }

  await db.$transaction(async (tx) => {
    await tx.teamMember.delete({ where: { id: membership.id } });

    await createNotificationSafe(tx, {
      userId: team.leaderId,
      type: 'TEAM_MEMBERSHIP_CHANGED',
      title: `Member left ${team.name}`,
      message: `${membership.user.name} left your team "${team.name}".`,
      entityType: 'Team',
      entityId: team.id,
      actionUrl: `/teams/${team.id}`,
    });

    await recordAuditLog(tx, {
      actorId: userId,
      action: 'TEAM_MEMBER_LEFT',
      entityType: 'Team',
      entityId: team.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  });

  return { disbanded: false };
}

export async function transferTeamLeadership(
  db: AppDbClient,
  leaderUserId: string,
  teamId: string,
  input: TransferLeadershipInput,
  meta: RequestMeta,
): Promise<TeamDto> {
  if (input.newLeaderUserId === leaderUserId) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'You are already the leader of this team.');
  }

  const updated = await db.$transaction(async (tx) => {
    const team = await tx.team.findUnique({
      where: { id: teamId },
      include: TEAM_INCLUDE,
    });

    if (!team || team.status === 'DISBANDED') {
      throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
    }
    if (team.leaderId !== leaderUserId) {
      throw new HttpError(403, 'FORBIDDEN', 'Only the current leader can transfer leadership.');
    }

    const currentLeaderMembership = team.members.find((m) => m.userId === leaderUserId);
    const targetMembership = team.members.find((m) => m.userId === input.newLeaderUserId);

    if (!currentLeaderMembership || !targetMembership) {
      throw new HttpError(404, 'MEMBER_NOT_IN_TEAM', 'Selected member is not part of this team.');
    }

    await tx.teamMember.update({
      where: { id: currentLeaderMembership.id },
      data: { role: 'MEMBER' },
    });
    await tx.teamMember.update({
      where: { id: targetMembership.id },
      data: { role: 'LEADER' },
    });
    await tx.team.update({
      where: { id: teamId },
      data: { leaderId: input.newLeaderUserId },
    });

    await createNotificationSafe(tx, {
      userId: input.newLeaderUserId,
      type: 'TEAM_MEMBERSHIP_CHANGED',
      title: `Team leadership transferred: ${team.name}`,
      message: `You are now the leader of "${team.name}" for ${team.event.title}.`,
      entityType: 'Team',
      entityId: team.id,
      actionUrl: `/teams/${team.id}`,
    });

    await recordAuditLog(tx, {
      actorId: leaderUserId,
      targetUserId: input.newLeaderUserId,
      action: 'TEAM_LEADERSHIP_TRANSFERRED',
      entityType: 'Team',
      entityId: team.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return tx.team.findUnique({
      where: { id: teamId },
      include: TEAM_INCLUDE,
    });
  });

  return toTeamDto(updated!, leaderUserId, true);
}

export async function removeTeamMember(
  db: AppDbClient,
  leaderUserId: string,
  teamId: string,
  memberUserId: string,
  meta: RequestMeta,
): Promise<TeamDto> {
  if (memberUserId === leaderUserId) {
    throw new HttpError(
      400,
      'CANNOT_REMOVE_LEADER',
      'Transfer leadership or disband the team instead of removing yourself.',
    );
  }

  const updated = await db.$transaction(async (tx) => {
    const team = await tx.team.findUnique({
      where: { id: teamId },
      include: TEAM_INCLUDE,
    });

    if (!team || team.status === 'DISBANDED') {
      throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
    }
    if (team.leaderId !== leaderUserId) {
      throw new HttpError(403, 'FORBIDDEN', 'Only the team leader can remove members.');
    }

    const target = team.members.find((m) => m.userId === memberUserId);
    if (!target) {
      throw new HttpError(404, 'MEMBER_NOT_IN_TEAM', 'Member is not part of this team.');
    }

    await tx.teamMember.delete({ where: { id: target.id } });

    await createNotificationSafe(tx, {
      userId: memberUserId,
      type: 'TEAM_MEMBERSHIP_CHANGED',
      title: `Removed from team: ${team.name}`,
      message: `You were removed from "${team.name}" by the team leader.`,
      entityType: 'Team',
      entityId: team.id,
      actionUrl: '/teams',
    });

    await recordAuditLog(tx, {
      actorId: leaderUserId,
      targetUserId: memberUserId,
      action: 'TEAM_MEMBER_REMOVED',
      entityType: 'Team',
      entityId: team.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return tx.team.findUnique({
      where: { id: teamId },
      include: TEAM_INCLUDE,
    });
  });

  return toTeamDto(updated!, leaderUserId, true);
}

export async function inviteMemberToTeam(
  db: AppDbClient,
  leaderUserId: string,
  teamId: string,
  input: InviteTeamMemberInput,
): Promise<void> {
  const team = await db.team.findUnique({
    where: { id: teamId },
    include: TEAM_INCLUDE,
  });

  if (!team || team.status === 'DISBANDED') {
    throw new HttpError(404, 'TEAM_NOT_FOUND', 'Team was not found.');
  }
  if (team.leaderId !== leaderUserId) {
    throw new HttpError(403, 'FORBIDDEN', 'Only the team leader can invite members.');
  }
  if (team.status !== 'OPEN') {
    throw new HttpError(409, 'TEAM_NOT_OPEN', 'Re-open team recruitment before inviting members.');
  }

  const invitedUser = await db.user.findUnique({
    where: { email: input.email },
  });

  // Avoid user-existence enumeration if email doesn't belong to an active eligible member.
  if (!invitedUser || invitedUser.status !== 'ACTIVE') {
    return;
  }
  if (team.members.some((m) => m.userId === invitedUser.id)) {
    return;
  }

  await createNotificationSafe(db, {
    userId: invitedUser.id,
    type: 'TEAM_INVITATION',
    title: `Team invitation: ${team.name}`,
    message: `${team.leader.name} invited you to consider joining "${team.name}" for ${team.event.title}.`,
    entityType: 'Team',
    entityId: team.id,
    actionUrl: `/teams/${team.id}`,
    dedupeKey: `team-invite:${team.id}:${invitedUser.id}`,
  });
}
