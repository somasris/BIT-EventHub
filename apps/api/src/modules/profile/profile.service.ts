import type { AuthUserDto, UpdateMyProfileInput } from '@bit-event-hub/shared';
import { HttpError } from '../../middleware/errorHandler.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { toAuthUserDto } from '../../utils/userMapper.js';

export async function getMemberProfile(db: AppDbClient, userId: string): Promise<AuthUserDto> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });

  if (!user) {
    throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member profile was not found.');
  }

  return toAuthUserDto(user);
}

export async function updateMemberProfile(
  db: AppDbClient,
  userId: string,
  input: UpdateMyProfileInput,
): Promise<AuthUserDto> {
  const updatedUser = await db.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member account was not found.');
    }

    await tx.user.update({
      where: { id: userId },
      data: {
        name: input.name,
      },
    });

    await tx.memberProfile.upsert({
      where: { userId },
      update: {
        department: input.department,
        yearOfStudy: input.yearOfStudy,
        bio: input.bio && input.bio.length > 0 ? input.bio : null,
        skills: input.skills,
        interests: input.interests,
      },
      create: {
        userId,
        department: input.department,
        yearOfStudy: input.yearOfStudy,
        bio: input.bio && input.bio.length > 0 ? input.bio : null,
        skills: input.skills,
        interests: input.interests,
      },
    });

    const refreshed = await tx.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });
    if (!refreshed) {
      throw new HttpError(404, 'MEMBER_NOT_FOUND', 'Member account was not found.');
    }
    return refreshed;
  });

  return toAuthUserDto(updatedUser);
}
