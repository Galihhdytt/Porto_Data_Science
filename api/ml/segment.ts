import type { IncomingMessage, ServerResponse } from 'node:http';
import { profileClusters, runTypeScriptKMeansSegmentation } from '../../src/ml/kmeansEngine.ts';
import type { RFMRecord, SegmentedCustomer } from '../../src/types/analytics.ts';

interface VercelRequestLike extends IncomingMessage {
  body?: unknown;
}

async function readJsonBody(req: VercelRequestLike): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: VercelRequestLike, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const records = body.records as RFMRecord[] | undefined;

    if (!Array.isArray(records) || records.length < 3) {
      sendJson(res, 400, {
        error: 'Minimal 3 record RFM pelanggan diperlukan untuk menjalankan K-Means (k=3).',
      });
      return;
    }

    const nClusters = typeof body.nClusters === 'number' ? body.nClusters : 3;
    const randomState = typeof body.randomState === 'number' ? body.randomState : 42;
    const nInit = typeof body.nInit === 'number' ? body.nInit : 20;

    const pythonUrl = (process.env.PYTHON_ML_API_URL || '').trim().replace(/\/+$/, '');
    if (pythonUrl) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        const pyRes = await fetch(`${pythonUrl}/segment`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: records.map((r) => ({
              customerId: r.customerId,
              recency: r.recency,
              frequency: r.frequency,
              monetary: r.monetary,
            })),
            n_clusters: nClusters,
            random_state: randomState,
            n_init: nInit,
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (pyRes.ok) {
          const pyData = (await pyRes.json()) as {
            labels: number[];
            logFrequency: number[];
            logMonetary: number[];
            scaledFeatures: number[][];
            inertia: number;
            silhouetteScore: number;
            iterations: number;
            scalerParams: {
              recencyMedian: number;
              recencyIqr: number;
              logFreqMedian: number;
              logFreqIqr: number;
              logMonetaryMedian: number;
              logMonetaryIqr: number;
            };
          };

          const { clusterToLabel, profiles } = profileClusters(records, pyData.labels, nClusters);
          const segmentedCustomers: SegmentedCustomer[] = records.map((rec, idx) => {
            const cluster = pyData.labels[idx];
            const scaled = pyData.scaledFeatures[idx] || [0, 0, 0];
            return {
              ...rec,
              cluster,
              segmentLabel: clusterToLabel[cluster],
              logFrequency: pyData.logFrequency[idx],
              logMonetary: pyData.logMonetary[idx],
              scaledRecency: scaled[0],
              scaledFrequency: scaled[1],
              scaledMonetary: scaled[2],
            };
          });

          sendJson(res, 200, {
            segmentedCustomers,
            mlMetadata: {
              engine: 'python-sklearn',
              engineDescription:
                'Python Scikit-learn API (log1p + RobustScaler + KMeans n_clusters=3, random_state=42, n_init=20)',
              pythonIntegrated: true,
              nClusters,
              randomState,
              nInit,
              inertia: pyData.inertia,
              silhouetteScore: pyData.silhouetteScore,
              iterations: pyData.iterations,
              scalerParams: pyData.scalerParams,
              clusterProfiles: profiles,
              executedAtIso: new Date().toISOString(),
            },
          });
          return;
        }
      } catch {
        // Fallback to TypeScript mathematical engine
      }
    }

    const result = runTypeScriptKMeansSegmentation(records, {
      nClusters,
      randomState,
      nInit,
    });
    sendJson(res, 200, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan K-Means clustering.';
    sendJson(res, 500, { error: message });
  }
}
