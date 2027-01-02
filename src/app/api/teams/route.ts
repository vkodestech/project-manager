import { randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';
import { teamSlugBase, validateTeamName } from '@/domain/teams';
import { requireApiUser, requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import { deleteWorkspace, renameWorkspace } from '@/server/team-settings';
import {
  clearTeamCookie,
  getWorkspaceContext,
  listMemberships,
  setTeamCookie,
} from '@/server/workspace';

export const runtime = 'nodejs';

/** GET /api/teams — teams the user belongs to + the active team. */
export async function GET(request: Request): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;
    const context = await getWorkspaceContext(auth.user.id);
    return jsonOk({
      teams: context.memberships,
      activeTeamId: context.activeTeamId,
    });
  });
}

/** POST /api/teams — create a new team; the creator automatically becomes ADMIN. */
export async function POST(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiUser();
    if (!auth.ok) return auth.response;

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateTeamName(body.name);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check your team data again.', {
        fields: { name: parsed.message },
      });
    }

    const base = teamSlugBase(parsed.name);
    let created: { id: string; name: string; slug: string } | null = null;
    for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
      const slug = `${base}-${randomBytes(3).toString('hex')}`;
      try {
        created = await prisma.$transaction(async (tx) => {
          const team = await tx.team.create({
            data: { name: parsed.name, slug },
            select: { id: true, name: true, slug: true },
          });
          await tx.teamMembership.create({
            data: { teamId: team.id, userId: auth.user.id, role: 'ADMIN' },
          });
          return team;
        });
      } catch (error) {
        const code = (error as { code?: unknown } | null)?.code;
        if (code !== 'P2002') throw error;
      }
    }
    if (!created) {
      logEvent('error', 'team.create.slug_exhausted', { requestId });
      return jsonError(500, 'INTERNAL_ERROR', 'An error occurred on the server. Please try again.');
    }

    const response = jsonOk({ team: { ...created, role: 'ADMIN' } }, 201);
    setTeamCookie(response, created.id);
    return response;
  });
}

const ADMIN_SETTINGS_MESSAGE = 'Only team admins can manage workspace settings.';

/** PATCH /api/teams — rename the active workspace (ADMIN only). */
export async function PATCH(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', ADMIN_SETTINGS_MESSAGE);
    }

    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Invalid request.');

    const parsed = validateTeamName(body.name);
    if (!parsed.ok) {
      return jsonError(422, 'VALIDATION_ERROR', 'Check the workspace data again.', {
        fields: { name: parsed.message },
      });
    }

    const updated = await renameWorkspace(auth.teamId, parsed.name);
    if (!updated) {
      return jsonError(404, 'TEAM_NOT_FOUND', 'Team not found.');
    }

    logEvent('info', 'team.updated', { requestId, teamId: auth.teamId });
    return jsonOk({
      team: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        role: auth.role,
      },
    });
  });
}

/**
 * DELETE /api/teams — permanently delete the active workspace (ADMIN only).
 * When the user still belongs to another workspace, that workspace becomes active.
 */
export async function DELETE(request: Request): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') {
      return jsonError(403, 'FORBIDDEN', ADMIN_SETTINGS_MESSAGE);
    }

    const deleted = await deleteWorkspace(auth.teamId);
    if (!deleted) {
      return jsonError(404, 'TEAM_NOT_FOUND', 'Team not found.');
    }

    const remaining = await listMemberships(auth.user.id);
    const next = remaining[0] ?? null;
    const response = jsonOk({
      ok: true,
      deletedTeamId: deleted.id,
      nextTeamId: next?.teamId ?? null,
    });
    if (next) setTeamCookie(response, next.teamId);
    else clearTeamCookie(response);
    logEvent('info', 'team.deleted', { requestId, teamId: auth.teamId });
    return response;
  });
}
