import { newCode, isCode } from './code.js';
import { isKey } from './keys.js';
export { GameRoom } from './game-room.js';

// Everything that is not a room request is a static file and never reaches this code.
const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });

// Browsers always send Origin on these requests, so other websites cannot use the rooms.
const sameSite = request => request.headers.get('Origin') === new URL(request.url).origin;

async function readBody(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return null;
  if (!(Number(request.headers.get('Content-Length')) <= 512)) return null;
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function createRoom(request, env) {
  const body = await readBody(request);
  if (!isKey(body?.key)) return json({ error: 'bad-request' }, 400);
  for (let tries = 0; tries < 5; tries++) {
    const code = newCode();
    if (await env.ROOMS.getByName(code).create(code, body.key, body.name)) return json({ code }, 201);
  }
  return json({ error: 'busy' }, 503);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url),
      socket = pathname.match(/^\/api\/rooms\/([^/]+)\/socket$/);
    if (pathname !== '/api/rooms' && !socket) return json({ error: 'not-found' }, 404);
    if (!sameSite(request)) return json({ error: 'forbidden' }, 403);

    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    if (!socket) {
      if (request.method !== 'POST') return json({ error: 'method' }, 405);
      if (!(await env.CREATE_LIMIT.limit({ key: ip })).success) return json({ error: 'slow-down' }, 429);
      return createRoom(request, env);
    }
    if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'upgrade' }, 426);
    if (!isCode(socket[1])) return json({ error: 'not-found' }, 404);
    if (!(await env.JOIN_LIMIT.limit({ key: ip })).success) return json({ error: 'slow-down' }, 429);
    return env.ROOMS.getByName(socket[1]).fetch(request);
  },
};
