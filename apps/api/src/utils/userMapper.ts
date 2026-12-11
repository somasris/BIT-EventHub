import type { AuthUserDto } from '@bit-event-hub/shared';
import type { MemberProfile, User } from '../generated/prisma/client.js';

export type UserWithProfile = User & {
  profile: MemberProfile | null;
};

export function toAuthUserDto(user: UserWithProfile): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status,
    createdVia: user.createdVia,
    mustChangePassword: user.mustChangePassword,
    approvedAt: user.approvedAt ? user.approvedAt.toISOString() : null,
    rejectedReason: user.rejectedReason ?? null,
    suspendedReason: user.suspendedReason ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    profile: user.profile
      ? {
          id: user.profile.id,
          department: user.profile.department,
          yearOfStudy: user.profile.yearOfStudy,
          bio: user.profile.bio ?? null,
          skills: user.profile.skills,
          interests: user.profile.interests,
          updatedAt: user.profile.updatedAt.toISOString(),
        }
      : null,
  };
}
