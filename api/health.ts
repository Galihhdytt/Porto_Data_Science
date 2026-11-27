import type { IncomingMessage, ServerResponse } from 'node:http';

export default async function handler(_req: IncomingMessage, res: ServerResponse) {
  const pythonUrl = (process.env.PYTHON_ML_API_URL || '').trim().replace(/\/+$/, '');
  let pythonReachable = false;

  if (pythonUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const r = await fetch(`${pythonUrl}/health`, { signal: controller.signal });
      clearTimeout(timer);
      pythonReachable = r.ok;
    } catch {
      pythonReachable = false;
    }
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      status: 'ok',
      pythonConfigured: Boolean(pythonUrl),
      pythonReachable,
      activeEngine: pythonReachable ? 'python-sklearn' : 'typescript-kmeans',
    })
  );
}
