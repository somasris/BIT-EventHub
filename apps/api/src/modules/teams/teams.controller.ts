import type {
  CreateJoinRequestInput,
  CreateTeamInput,
  InviteTeamMemberInput,
  RejectJoinRequestInput,
  TeamDiscoverQuery,
  TransferLeadershipInput,
  UpdateTeamInput,
} from '@bit-event-hub/shared';
import type { Request, Response } from 'express';
import { requireRequestAuth } from '../../middleware/auth.middleware.js';
import { getValidatedQuery } from '../../middleware/validate.middleware.js';
import type { AppDbClient } from '../../services/prisma.service.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getRequestMeta } from '../../utils/requestMeta.js';
import {
  approveJoinRequest,
  createTeam,
  disbandTeam,
  discoverTeams,
  getTeamById,
  inviteMemberToTeam,
  leaveTeam,
  listMyJoinRequests,
  listMyTeams,
  listTeamJoinRequests,
  rejectJoinRequest,
  removeTeamMember,
  submitJoinRequest,
  transferTeamLeadership,
  updateTeam,
  withdrawJoinRequest,
} from './teams.service.js';

function getParam(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function createTeamsController(getDb: () => AppDbClient) {
  return {
    async create(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as CreateTeamInput;
      const team = await createTeam(getDb(), auth.user.id, input, getRequestMeta(req));
      sendSuccess(res, { team, message: 'Team created successfully.' }, 201);
    },

    async myTeams(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const items = await listMyTeams(getDb(), auth.user.id);
      sendSuccess(res, { items });
    },

    async discover(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const query = getValidatedQuery<TeamDiscoverQuery>(res);
      const result = await discoverTeams(getDb(), auth.user.id, query);
      sendSuccess(res, result);
    },

    async myRequests(_req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const items = await listMyJoinRequests(getDb(), auth.user.id);
      sendSuccess(res, { items });
    },

    async detail(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const team = await getTeamById(getDb(), auth.user.id, getParam(req, 'id'));
      sendSuccess(res, { team });
    },

    async update(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as UpdateTeamInput;
      const team = await updateTeam(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { team, message: 'Team updated successfully.' });
    },

    async disband(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      await disbandTeam(getDb(), auth.user.id, getParam(req, 'id'), getRequestMeta(req));
      sendSuccess(res, { message: 'Team disbanded.' });
    },

    async submitJoinRequest(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = (req.body ?? {}) as CreateJoinRequestInput;
      const joinRequest = await submitJoinRequest(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
      );
      sendSuccess(res, { joinRequest, message: 'Join request sent to the team leader.' }, 201);
    },

    async listJoinRequests(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const items = await listTeamJoinRequests(getDb(), auth.user.id, getParam(req, 'id'));
      sendSuccess(res, { items });
    },

    async approveJoinRequest(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const result = await approveJoinRequest(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getParam(req, 'requestId'),
        getRequestMeta(req),
      );
      sendSuccess(res, { ...result, message: 'Join request approved.' });
    },

    async rejectJoinRequest(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = (req.body ?? {}) as RejectJoinRequestInput;
      const request = await rejectJoinRequest(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getParam(req, 'requestId'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { request, message: 'Join request rejected.' });
    },

    async withdrawJoinRequest(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const request = await withdrawJoinRequest(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getParam(req, 'requestId'),
      );
      sendSuccess(res, { request, message: 'Join request withdrawn.' });
    },

    async leave(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const result = await leaveTeam(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getRequestMeta(req),
      );
      sendSuccess(res, {
        ...result,
        message: result.disbanded ? 'Team disbanded as you were the sole member.' : 'Left team.',
      });
    },

    async transferLeadership(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as TransferLeadershipInput;
      const team = await transferTeamLeadership(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        input,
        getRequestMeta(req),
      );
      sendSuccess(res, { team, message: 'Team leadership transferred.' });
    },

    async removeMember(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const team = await removeTeamMember(
        getDb(),
        auth.user.id,
        getParam(req, 'id'),
        getParam(req, 'memberUserId'),
        getRequestMeta(req),
      );
      sendSuccess(res, { team, message: 'Member removed from team.' });
    },

    async invite(req: Request, res: Response): Promise<void> {
      const auth = requireRequestAuth(res);
      const input = req.body as InviteTeamMemberInput;
      await inviteMemberToTeam(getDb(), auth.user.id, getParam(req, 'id'), input);
      sendSuccess(res, { message: 'Invitation processed for eligible active member.' });
    },
  };
}
