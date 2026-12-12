import type {
  NotificationDto,
  ParticipationDto,
  TeamDto,
  TeamJoinRequestDto,
  TeamMemberDto,
} from '@bit-event-hub/shared';
import type {
  Event,
  EventCategory,
  MemberProfile,
  Notification,
  Participation,
  Team,
  TeamJoinRequest,
  TeamMember,
  User,
} from '../generated/prisma/client.js';

export type TeamUserInfo = Pick<User, 'id' | 'name'> & {
  email?: string;
  profile: Pick<MemberProfile, 'department' | 'yearOfStudy' | 'skills'> | null;
};

export type TeamWithRelations = Team & {
  event: Event & {
    category: Pick<EventCategory, 'id' | 'name' | 'slug'>;
  };
  leader: TeamUserInfo;
  members: Array<
    TeamMember & {
      user: TeamUserInfo;
    }
  >;
  joinRequests?: Array<Pick<TeamJoinRequest, 'id' | 'applicantId' | 'status'>>;
};

export type TeamJoinRequestWithRelations = TeamJoinRequest & {
  team?: {
    id: string;
    name: string;
    status: Team['status'];
    event: { title: string };
  };
  applicant: TeamUserInfo;
};

export type ParticipationWithRelations = Participation & {
  user?: TeamUserInfo;
  event:
    | (Pick<Event, 'id' | 'title' | 'slug' | 'status'> & {
        category: Pick<EventCategory, 'id' | 'name' | 'slug'>;
      })
    | null;
  team: Pick<Team, 'id' | 'name' | 'status'> | null;
};

export function toNotificationDto(n: Notification): NotificationDto {
  return {
    id: n.id,
    userId: n.userId,
    type: n.type,
    title: n.title,
    message: n.message,
    entityType: n.entityType ?? null,
    entityId: n.entityId ?? null,
    actionUrl: n.actionUrl ?? null,
    isRead: n.isRead,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  };
}

export function toTeamMemberDto(m: TeamMember & { user: TeamUserInfo }): TeamMemberDto {
  return {
    id: m.id,
    userId: m.userId,
    name: m.user.name,
    department: m.user.profile?.department ?? null,
    yearOfStudy: m.user.profile?.yearOfStudy ?? null,
    role: m.role,
    joinedAt: m.joinedAt.toISOString(),
  };
}

export function toTeamDto(
  team: TeamWithRelations,
  viewerUserId: string,
  includeMembers = false,
): TeamDto {
  const isMember = team.members.some((m) => m.userId === viewerUserId);
  const isLeader = team.leaderId === viewerUserId;
  const currentMemberCount = team.members.length;
  const availablePositions =
    team.status === 'OPEN' ? Math.max(0, team.maxMembers - currentMemberCount) : 0;

  const myRequest = (team.joinRequests ?? []).find(
    (r) => r.applicantId === viewerUserId && r.status === 'PENDING',
  );

  return {
    id: team.id,
    eventId: team.eventId,
    event: {
      id: team.event.id,
      title: team.event.title,
      slug: team.event.slug,
      status: team.event.status,
      participationType: team.event.participationType,
      minimumTeamSize: team.event.minimumTeamSize ?? null,
      maximumTeamSize: team.event.maximumTeamSize ?? null,
      registrationDeadline: team.event.registrationDeadline
        ? team.event.registrationDeadline.toISOString()
        : null,
      eventStartDate: team.event.eventStartDate ? team.event.eventStartDate.toISOString() : null,
      category: {
        id: team.event.category.id,
        name: team.event.category.name,
        slug: team.event.category.slug,
      },
    },
    leaderId: team.leaderId,
    leader: {
      id: team.leader.id,
      name: team.leader.name,
      department: team.leader.profile?.department ?? null,
      yearOfStudy: team.leader.profile?.yearOfStudy ?? null,
    },
    name: team.name,
    description: team.description,
    requiredSkills: team.requiredSkills,
    maxMembers: team.maxMembers,
    currentMemberCount,
    availablePositions,
    // Private collaboration/contact message is strictly withheld from non-members.
    collaborationNote: isMember ? (team.collaborationNote ?? null) : null,
    status: team.status,
    isMember,
    isLeader,
    myJoinRequestStatus: myRequest ? myRequest.status : null,
    ...(includeMembers ? { members: team.members.map(toTeamMemberDto) } : {}),
    createdAt: team.createdAt.toISOString(),
    updatedAt: team.updatedAt.toISOString(),
  };
}

export function toTeamJoinRequestDto(req: TeamJoinRequestWithRelations): TeamJoinRequestDto {
  return {
    id: req.id,
    teamId: req.teamId,
    ...(req.team
      ? {
          team: {
            id: req.team.id,
            name: req.team.name,
            status: req.team.status,
            eventTitle: req.team.event.title,
          },
        }
      : {}),
    applicantId: req.applicantId,
    applicant: {
      id: req.applicant.id,
      name: req.applicant.name,
      department: req.applicant.profile?.department ?? null,
      yearOfStudy: req.applicant.profile?.yearOfStudy ?? null,
      skills: req.applicant.profile?.skills ?? [],
    },
    message: req.message ?? null,
    status: req.status,
    reviewedById: req.reviewedById ?? null,
    reviewedAt: req.reviewedAt ? req.reviewedAt.toISOString() : null,
    decisionNote: req.decisionNote ?? null,
    createdAt: req.createdAt.toISOString(),
    updatedAt: req.updatedAt.toISOString(),
  };
}

export function toParticipationDto(
  record: ParticipationWithRelations,
  options: { includeNotes?: boolean; includeUserEmail?: boolean } = {},
): ParticipationDto {
  const { includeNotes = true, includeUserEmail = false } = options;
  return {
    id: record.id,
    userId: record.userId,
    ...(record.user
      ? {
          user: {
            id: record.user.id,
            name: record.user.name,
            ...(includeUserEmail && record.user.email ? { email: record.user.email } : {}),
            department: record.user.profile?.department ?? null,
            yearOfStudy: record.user.profile?.yearOfStudy ?? null,
          },
        }
      : {}),
    eventId: record.eventId ?? null,
    eventTitle: record.event?.title ?? record.eventTitleSnapshot,
    categoryName: record.event?.category.name ?? record.categoryNameSnapshot ?? null,
    event: record.event
      ? {
          id: record.event.id,
          title: record.event.title,
          slug: record.event.slug,
          status: record.event.status,
          category: {
            id: record.event.category.id,
            name: record.event.category.name,
            slug: record.event.category.slug,
          },
        }
      : null,
    teamId: record.teamId ?? null,
    team: record.team
      ? {
          id: record.team.id,
          name: record.team.name,
          status: record.team.status,
        }
      : null,
    participationType: record.participationType,
    status: record.status,
    registeredAt: record.registeredAt ? record.registeredAt.toISOString() : null,
    participatedAt: record.participatedAt ? record.participatedAt.toISOString() : null,
    outcome: record.outcome ?? null,
    notes: includeNotes ? (record.notes ?? null) : null,
    proofReference: record.proofReference ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
