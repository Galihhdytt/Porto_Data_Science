import { runTypeScriptKMeansSegmentation } from '../ml/kmeansEngine.ts';
import type {
  CleanTransaction,
  MLMetadata,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
  TopProductSummary,
} from '../types/analytics.ts';

export interface BackendHealthStatus {
  status: string;
  pythonConfigured: boolean;
  pythonReachable: boolean;
  activeEngine: 'python-sklearn' | 'typescript-kmeans';
}

export async function fetchBackendHealth(): Promise<BackendHealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health endpoint unavailable');
    return (await res.json()) as BackendHealthStatus;
  } catch {
    return {
      status: 'offline',
      pythonConfigured: false,
      pythonReachable: false,
      activeEngine: 'typescript-kmeans',
    };
  }
}

export async function runSegmentationViaApi(rfmRecords: RFMRecord[]): Promise<{
  segmentedCustomers: SegmentedCustomer[];
  mlMetadata: MLMetadata;
}> {
  try {
    const res = await fetch('/api/ml/segment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        records: rfmRecords,
        nClusters: 3,
        randomState: 42,
        nInit: 20,
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `API error (${res.status})`);
    }

    return (await res.json()) as {
      segmentedCustomers: SegmentedCustomer[];
      mlMetadata: MLMetadata;
    };
  } catch (err) {
    // If Express server isn't reachable (e.g., static preview), execute exact TypeScript engine locally
    if (err instanceof TypeError) {
      return runTypeScriptKMeansSegmentation(rfmRecords, {
        nClusters: 3,
        randomState: 42,
        nInit: 20,
      });
    }
    throw err;
  }
}

export function computeTopProductsBySegment(
  segmentedCustomers: SegmentedCustomer[],
  customerTransactionsIndex: Record<string, CleanTransaction[]>
): Record<SegmentLabel, TopProductSummary[]> {
  const segmentMaps: Record<SegmentLabel, Map<string, TopProductSummary>> = {
    'Loyal High-Value Customers': new Map(),
    'Regular / Medium Customers': new Map(),
    'Dormant Customers': new Map(),
  };

  for (let i = 0; i < segmentedCustomers.length; i++) {
    const cust = segmentedCustomers[i];
    const txs = customerTransactionsIndex[cust.customerId] || [];
    const targetMap = segmentMaps[cust.segmentLabel];

    for (let j = 0; j < txs.length; j++) {
      const tx = txs[j];
      const key = tx.StockCode || tx.Description;
      if (!key) continue;
      const existing = targetMap.get(key);
      if (existing) {
        existing.totalQuantity += tx.Quantity;
        existing.totalRevenue += tx.TotalAmount;
        existing.orderCount += 1;
      } else {
        targetMap.set(key, {
          stockCode: tx.StockCode,
          description: tx.Description,
          totalQuantity: tx.Quantity,
          totalRevenue: tx.TotalAmount,
          orderCount: 1,
        });
      }
    }
  }

  const sortTop = (m: Map<string, TopProductSummary>): TopProductSummary[] =>
    Array.from(m.values())
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 5);

  return {
    'Loyal High-Value Customers': sortTop(segmentMaps['Loyal High-Value Customers']),
    'Regular / Medium Customers': sortTop(segmentMaps['Regular / Medium Customers']),
    'Dormant Customers': sortTop(segmentMaps['Dormant Customers']),
  };
}
