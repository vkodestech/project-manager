import {
  PROJECT_FILE_MAX_BYTES,
  PROJECT_FILE_TOO_LARGE_MESSAGE,
  sanitizeProjectFilename,
  validateProjectFile,
} from '@/domain/project-file';
import { requireApiTeam } from '@/server/api-auth';
import {
  isSameOriginRequest,
  jsonError,
  jsonOk,
  rejectCsrf,
  withApi,
} from '@/server/http';
import {
  createProjectFile,
  getProjectAccess,
  listProjectFiles,
} from '@/server/projects';

export const runtime = 'nodejs';

interface RouteContext {
  readonly params: Promise<{ id: string }>;
}

// Loose limit for multipart boundaries (header fields, boundary) above the
// maximum file size. The actual file size is still validated in the domain.
const MULTIPART_OVERHEAD_BYTES = 128 * 1024;
const UPLOAD_LIMIT_BYTES = PROJECT_FILE_MAX_BYTES + MULTIPART_OVERHEAD_BYTES;

function messageForCode(code: 'EMPTY' | 'TOO_LARGE' | 'UNSUPPORTED_TYPE'): string {
  if (code === 'TOO_LARGE') return PROJECT_FILE_TOO_LARGE_MESSAGE;
  if (code === 'EMPTY') return 'Image file is empty.';
  return 'Image format must be PNG, JPG, or WebP.';
}

/** GET /api/projects/[id]/files — list project image files (team members). */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async () => {
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');

    const files = await listProjectFiles(access.project.id);
    return jsonOk({ files });
  });
}

/** POST /api/projects/[id]/files — upload one project image file (all members, active project). */
export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return withApi(request, async ({ requestId }) => {
    if (!isSameOriginRequest(request)) return rejectCsrf(requestId);
    const auth = await requireApiTeam();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const access = await getProjectAccess(id, auth.user.id, auth.teamId);
    if (!access) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    if (access.project.archivedAt !== null) {
      return jsonError(409, 'PROJECT_ARCHIVED', 'The project is archived and read-only.');
    }

    const contentType = request.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
      return jsonError(400, 'INVALID_BODY', 'Invalid upload request.');
    }
    const contentLength = Number(request.headers.get('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > UPLOAD_LIMIT_BYTES) {
      return jsonError(413, 'PAYLOAD_TOO_LARGE', PROJECT_FILE_TOO_LARGE_MESSAGE, {
        fields: { file: PROJECT_FILE_TOO_LARGE_MESSAGE },
      });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return jsonError(400, 'INVALID_BODY', 'Invalid upload request.');
    }

    const file = form.get('file');
    if (file === null || typeof file === 'string') {
      const message = 'Select an image file to upload.';
      return jsonError(422, 'VALIDATION_ERROR', message, { fields: { file: message } });
    }

    if (file.size > PROJECT_FILE_MAX_BYTES) {
      return jsonError(413, 'PAYLOAD_TOO_LARGE', PROJECT_FILE_TOO_LARGE_MESSAGE, {
        fields: { file: PROJECT_FILE_TOO_LARGE_MESSAGE },
      });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = validateProjectFile(bytes);
    if (!parsed.ok) {
      const message = messageForCode(parsed.code);
      return jsonError(
        parsed.code === 'TOO_LARGE' ? 413 : 422,
        parsed.code === 'TOO_LARGE' ? 'PAYLOAD_TOO_LARGE' : 'VALIDATION_ERROR',
        message,
        { fields: { file: message } },
      );
    }

    const filename = sanitizeProjectFilename(file.name);
    const result = await createProjectFile(access.project.id, access.project.teamId, {
      filename,
      mimeType: parsed.mime,
      data: bytes,
    });
    if (!result.ok) return jsonError(404, 'NOT_FOUND', 'Project not found.');
    return jsonOk({ file: result.file }, 201);
  });
}
