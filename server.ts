import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  getServerFirebaseConfig,
  handleAuthoritativeRoll,
} from './server/multiplayerEngine.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/multiplayer/health', (_req, res) => {
    const cfg = getServerFirebaseConfig();
    res.json({
      ok: true,
      backend: 'firestore',
      hasApiKey: Boolean(cfg.apiKey),
      hasProjectId: Boolean(cfg.projectId),
      hasFirestoreDatabaseId: Boolean(cfg.firestoreDatabaseId),
      timestamp: Date.now(),
    });
  });

  app.post('/api/multiplayer/roll', async (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const body = (req.body || {}) as { roomCode?: unknown };
    const roomCode = typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase() : '';

    const result = await handleAuthoritativeRoll({
      idToken: token,
      roomCode,
    });
    res.status(result.status).json(result.body);
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CHANGA PO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CHANGA PO server:', err);
  process.exit(1);
});
