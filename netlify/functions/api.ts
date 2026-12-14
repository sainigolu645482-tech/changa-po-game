import {
  getServerFirebaseConfig,
  handleAuthoritativeRoll,
} from '../../server/multiplayerEngine';

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  headers: Record<string, string | undefined>;
  body: string | null;
}

export async function handler(event: NetlifyEvent) {
  const cleanPath = event.path.replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '');

  if (event.httpMethod === 'GET' && cleanPath === '/multiplayer/health') {
    const cfg = getServerFirebaseConfig();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: true,
        backend: 'firestore',
        hasApiKey: Boolean(cfg.apiKey),
        hasProjectId: Boolean(cfg.projectId),
        hasFirestoreDatabaseId: Boolean(cfg.firestoreDatabaseId),
        timestamp: Date.now(),
      }),
    };
  }

  if (event.httpMethod === 'POST' && cleanPath === '/multiplayer/roll') {
    const authHeader = event.headers.authorization || event.headers.Authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    let parsed: { roomCode?: unknown } = {};
    try {
      parsed = event.body ? (JSON.parse(event.body) as { roomCode?: unknown }) : {};
    } catch {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Invalid JSON request body.' }),
      };
    }

    const roomCode = typeof parsed.roomCode === 'string' ? parsed.roomCode.trim().toUpperCase() : '';

    const result = await handleAuthoritativeRoll({
      idToken: token,
      roomCode,
    });
    return {
      statusCode: result.status,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result.body),
    };
  }

  return {
    statusCode: 404,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ok: false, error: 'Endpoint not found.' }),
  };
}
