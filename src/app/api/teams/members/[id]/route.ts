import { requireApiTeam } from '@/server/api-auth';
import { isSameOriginRequest, jsonError, jsonOk, readJsonBody, rejectCsrf, withApi } from '@/server/http';
import { logEvent } from '@/server/logger';
import {
  changeTeamMemberRole,
  removeTeamMemberFromTeam,
} from '@/server/team-members';
import { clearTeamCookie, listMemberships, setTeamCookie } from '@/server/workspace';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

const ADMIN_ROLE_MESSAGE = 'Hanya admin tim yang dapat mengubah peran anggota.';
const ADMIN_REMOVE_MESSAGE = 'Hanya admin tim yang dapat menghapus anggota.';

/** PATCH /api/teams/members/[id] — ubah peran anggota (khusus ADMIN tim aktif). */
export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') return jsonError(403, 'FORBIDDEN', ADMIN_ROLE_MESSAGE);

    const { id } = await context.params;
    const body = await readJsonBody(request);
    if (!body) return jsonError(400, 'INVALID_BODY', 'Permintaan tidak valid.');

    const role = body.role === 'ADMIN' || body.role === 'MEMBER' ? body.role : null;
    if (!role) {
      return jsonError(422, 'VALIDATION_ERROR', 'Periksa kembali peran anggota.', {
        fields: { role: 'Peran harus Admin atau Anggota.' },
      });
    }

    const result = await changeTeamMemberRole(auth.teamId, id, role);
    if (!result.ok) {
      if (result.code === 'NOT_FOUND') {
        return jsonError(404, 'MEMBER_NOT_FOUND', 'Anggota tidak ditemukan.');
      }
      return jsonError(409, 'LAST_ADMIN', result.message);
    }

    logEvent('info', 'team.member.role_changed', { requestId, teamId: auth.teamId, role });
    return jsonOk({ members: result.members, member: { userId: id, role } });
  });
}

/** DELETE /api/teams/members/[id] — hapus anggota (khusus ADMIN; admin terakhir ditolak). */
export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;
    if (auth.role !== 'ADMIN') return jsonError(403, 'FORBIDDEN', ADMIN_REMOVE_MESSAGE);

    const { id } = await context.params;
    const result = await removeTeamMemberFromTeam(auth.teamId, id);
    if (!result.ok) {
      if (result.code === 'NOT_FOUND') {
        return jsonError(404, 'MEMBER_NOT_FOUND', 'Anggota tidak ditemukan.');
      }
      return jsonError(409, 'LAST_ADMIN', result.message);
    }

    const response = jsonOk({ members: result.members, removedUserId: id });
    if (id === auth.user.id) {
      // Admin menghapus dirinya sendiri lewat endpoint ini = keluar dari tim.
      const remaining = await listMemberships(auth.user.id);
      const next = remaining[0];
      if (next) setTeamCookie(response, next.teamId);
      else clearTeamCookie(response);
    }
    logEvent('info', 'team.member.removed', { requestId, teamId: auth.teamId });
    return response;
  });
}
