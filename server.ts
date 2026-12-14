import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.set('trust proxy', 1);

interface PublicFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  return value.trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

function getPublicFirebaseConfig(): PublicFirebaseConfig {
  const pick = (viteKey: string, fallbackKey: string) =>
    cleanEnvValue(process.env[viteKey]) || cleanEnvValue(process.env[fallbackKey]);

  return {
    apiKey: pick('VITE_FIREBASE_API_KEY', 'FIREBASE_API_KEY'),
    authDomain: pick('VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_AUTH_DOMAIN'),
    projectId: pick('VITE_FIREBASE_PROJECT_ID', 'FIREBASE_PROJECT_ID'),
    storageBucket: pick('VITE_FIREBASE_STORAGE_BUCKET', 'FIREBASE_STORAGE_BUCKET'),
    messagingSenderId: pick(
      'VITE_FIREBASE_MESSAGING_SENDER_ID',
      'FIREBASE_MESSAGING_SENDER_ID'
    ),
    appId: pick('VITE_FIREBASE_APP_ID', 'FIREBASE_APP_ID'),
  };
}

function injectFirebaseConfigIntoHtml(html: string): string {
  const config = getPublicFirebaseConfig();
  const serialized = JSON.stringify(config).replace(/</g, '\\u003c');
  const scriptTag = `<script>window.__INNOLAB_FIREBASE_CONFIG__ = ${serialized};</script>`;
  if (html.includes('</head>')) {
    return html.replace('</head>', `  ${scriptTag}\n  </head>`);
  }
  return `${scriptTag}\n${html}`;
}

function isHtmlPageRequest(req: express.Request): boolean {
  if (req.method !== 'GET') return false;
  if (
    req.path.startsWith('/@') ||
    req.path.startsWith('/src/') ||
    req.path.startsWith('/node_modules/')
  ) {
    return false;
  }
  if (path.extname(req.path)) return false;
  const accept = req.headers.accept || '';
  return accept.includes('text/html') || req.path === '/';
}

/* ========================================================================== */
/* Vite Dev Middleware / Production Static Serving                            */
/* ========================================================================== */

let viteServer: Awaited<ReturnType<typeof import('vite')['createServer']>> | null = null;
let viteMiddleware: express.RequestHandler | null = null;
let viteInitError: unknown = null;
let viteReadyPromise: Promise<void> | null = null;

function initFrontendMiddleware(): Promise<void> {
  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (_req, res) => {
      try {
        const rawHtml = await fs.readFile(distIndexPath, 'utf8');
        const html = injectFirebaseConfigIntoHtml(rawHtml);
        res.setHeader('Cache-Control', 'no-store');
        res.type('html').send(html);
      } catch (err) {
        console.error('Failed to serve production index.html:', err);
        res.status(500).send('Frontend application is unavailable.');
      }
    });
    return Promise.resolve();
  }

  return (async () => {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteServer = vite;
    viteMiddleware = vite.middlewares as unknown as express.RequestHandler;
  })().catch((err) => {
    viteInitError = err;
    console.error('Failed to initialize Vite dev middleware:', err);
  });
}

if (!IS_PROD) {
  viteReadyPromise = initFrontendMiddleware();
  app.use(async (req, res, next) => {
    if (viteReadyPromise) {
      await viteReadyPromise;
    }
    if (viteInitError) {
      res.status(500).send('Frontend dev server failed to initialize.');
      return;
    }
    if (viteServer && isHtmlPageRequest(req)) {
      try {
        const rawHtml = await fs.readFile(
          path.resolve(process.cwd(), 'index.html'),
          'utf8'
        );
        const transformed = await viteServer.transformIndexHtml(
          req.originalUrl,
          rawHtml
        );
        const html = injectFirebaseConfigIntoHtml(transformed);
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).type('html').send(html);
        return;
      } catch (err) {
        viteServer.ssrFixStacktrace(err as Error);
        next(err);
        return;
      }
    }
    if (viteMiddleware) {
      viteMiddleware(req, res, next);
      return;
    }
    next();
  });
} else {
  void initFrontendMiddleware();
}

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`InnoLab server listening on http://0.0.0.0:${PORT}`);
});

server.on('error', (err) => {
  console.error('InnoLab server listen error:', err);
  process.exit(1);
});
