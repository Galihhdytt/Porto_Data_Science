import type {
  ClusterMappingInfo,
  MLMetadata,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
} from '../types/analytics.ts';

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (base + 1 < sorted.length) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return quantile(sorted, 0.5);
}

function meanOf(values: number[]): number {
  if (values.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

// Deterministic Mulberry32 PRNG to emulate random_state = 42 reproducibly
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sqDist3(a: [number, number, number], b: [number, number, number]): number {
  const d0 = a[0] - b[0];
  const d1 = a[1] - b[1];
  const d2 = a[2] - b[2];
  return d0 * d0 + d1 * d1 + d2 * d2;
}

function initKMeansPlusPlus(
  points: [number, number, number][],
  k: number,
  rng: () => number
): [number, number, number][] {
  const n = points.length;
  const centroids: [number, number, number][] = [];
  const firstIdx = Math.floor(rng() * n);
  centroids.push([points[firstIdx][0], points[firstIdx][1], points[firstIdx][2]]);

  const minSqDists = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    minSqDists[i] = sqDist3(points[i], centroids[0]);
  }

  for (let c = 1; c < k; c++) {
    let totalWeight = 0;
    for (let i = 0; i < n; i++) {
      totalWeight += minSqDists[i];
    }

    let nextIdx = Math.floor(rng() * n);
    if (totalWeight > 0) {
      const target = rng() * totalWeight;
      let cumulative = 0;
      for (let i = 0; i < n; i++) {
        cumulative += minSqDists[i];
        if (cumulative >= target) {
          nextIdx = i;
          break;
        }
      }
    }

    const chosen: [number, number, number] = [
      points[nextIdx][0],
      points[nextIdx][1],
      points[nextIdx][2],
    ];
    centroids.push(chosen);

    for (let i = 0; i < n; i++) {
      const d = sqDist3(points[i], chosen);
      if (d < minSqDists[i]) {
        minSqDists[i] = d;
      }
    }
  }

  return centroids;
}

function runSingleKMeans(
  points: [number, number, number][],
  k: number,
  rng: () => number,
  maxIter = 300,
  tol = 1e-4
): {
  labels: number[];
  centroids: [number, number, number][];
  inertia: number;
  iterations: number;
} {
  const n = points.length;
  let centroids = initKMeansPlusPlus(points, k, rng);
  const labels = new Array<number>(n).fill(0);
  let iterations = 0;
  let inertia = Infinity;

  for (let iter = 0; iter < maxIter; iter++) {
    iterations = iter + 1;
    let currentInertia = 0;
    const sums: [number, number, number][] = Array.from({ length: k }, () => [0, 0, 0]);
    const counts = new Array<number>(k).fill(0);

    for (let i = 0; i < n; i++) {
      const p = points[i];
      let bestC = 0;
      let bestD = sqDist3(p, centroids[0]);
      for (let c = 1; c < k; c++) {
        const d = sqDist3(p, centroids[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      labels[i] = bestC;
      currentInertia += bestD;
      sums[bestC][0] += p[0];
      sums[bestC][1] += p[1];
      sums[bestC][2] += p[2];
      counts[bestC] += 1;
    }

    let maxShiftSq = 0;
    const nextCentroids: [number, number, number][] = [];

    for (let c = 0; c < k; c++) {
      if (counts[c] === 0) {
        // Re-seed empty cluster with farthest point
        let farIdx = 0;
        let farDist = -1;
        for (let i = 0; i < n; i++) {
          const d = sqDist3(points[i], centroids[labels[i]]);
          if (d > farDist) {
            farDist = d;
            farIdx = i;
          }
        }
        nextCentroids.push([points[farIdx][0], points[farIdx][1], points[farIdx][2]]);
      } else {
        const nc: [number, number, number] = [
          sums[c][0] / counts[c],
          sums[c][1] / counts[c],
          sums[c][2] / counts[c],
        ];
        const shift = sqDist3(nc, centroids[c]);
        if (shift > maxShiftSq) maxShiftSq = shift;
        nextCentroids.push(nc);
      }
    }

    centroids = nextCentroids;
    inertia = currentInertia;

    if (maxShiftSq <= tol * tol) {
      break;
    }
  }

  return { labels, centroids, inertia, iterations };
}

function computeSilhouetteScore(
  points: [number, number, number][],
  labels: number[],
  k: number,
  rng: () => number
): number {
  const n = points.length;
  if (n <= k) return 0;

  // Use deterministic sampling above 1200 points so UI stays responsive on large retail datasets
  const maxSample = 1200;
  let indices: number[];
  if (n <= maxSample) {
    indices = Array.from({ length: n }, (_, i) => i);
  } else {
    const step = n / maxSample;
    indices = Array.from({ length: maxSample }, (_, i) =>
      Math.min(n - 1, Math.floor(i * step + rng() * Math.min(1, step)))
    );
  }

  const m = indices.length;
  let totalSil = 0;
  let validCount = 0;

  for (let ii = 0; ii < m; ii++) {
    const idxA = indices[ii];
    const pA = points[idxA];
    const cA = labels[idxA];

    const clusterSum = new Array<number>(k).fill(0);
    const clusterCnt = new Array<number>(k).fill(0);

    for (let jj = 0; jj < m; jj++) {
      if (ii === jj) continue;
      const idxB = indices[jj];
      const d = Math.sqrt(sqDist3(pA, points[idxB]));
      const cB = labels[idxB];
      clusterSum[cB] += d;
      clusterCnt[cB] += 1;
    }

    if (clusterCnt[cA] === 0) continue;
    const a = clusterSum[cA] / clusterCnt[cA];
    let b = Infinity;
    for (let c = 0; c < k; c++) {
      if (c === cA || clusterCnt[c] === 0) continue;
      const avgDist = clusterSum[c] / clusterCnt[c];
      if (avgDist < b) b = avgDist;
    }

    if (!Number.isFinite(b)) continue;
    const denom = Math.max(a, b);
    const sil = denom === 0 ? 0 : (b - a) / denom;
    totalSil += sil;
    validCount += 1;
  }

  return validCount > 0 ? totalSil / validCount : 0;
}

export function profileClusters(
  rfmRecords: RFMRecord[],
  labels: number[],
  k = 3
): {
  clusterToLabel: Record<number, SegmentLabel>;
  profiles: ClusterMappingInfo[];
} {
  const totalCustomers = rfmRecords.length;
  const totalRevenue = rfmRecords.reduce((acc, r) => acc + r.monetary, 0);

  const buckets: RFMRecord[][] = Array.from({ length: k }, () => []);
  for (let i = 0; i < rfmRecords.length; i++) {
    const c = labels[i];
    if (buckets[c]) buckets[c].push(rfmRecords[i]);
  }

  const rawStats = buckets.map((rows, clusterId) => {
    const recencies = rows.map((r) => r.recency);
    const frequencies = rows.map((r) => r.frequency);
    const monetaries = rows.map((r) => r.monetary);
    const clusterRev = monetaries.reduce((a, b) => a + b, 0);

    return {
      clusterId,
      customerCount: rows.length,
      percentage: totalCustomers > 0 ? (rows.length / totalCustomers) * 100 : 0,
      meanRecency: meanOf(recencies),
      meanFrequency: meanOf(frequencies),
      meanMonetary: meanOf(monetaries),
      medianRecency: medianOf(recencies),
      medianFrequency: medianOf(frequencies),
      medianMonetary: medianOf(monetaries),
      totalRevenue: clusterRev,
      revenueShare: totalRevenue > 0 ? (clusterRev / totalRevenue) * 100 : 0,
    };
  });

  // Min-max normalize across clusters so profiling is driven strictly by actual RFM characteristics
  const recList = rawStats.map((s) => s.meanRecency);
  const freqList = rawStats.map((s) => Math.log1p(Math.max(0, s.meanFrequency)));
  const monList = rawStats.map((s) => Math.log1p(Math.max(0, s.meanMonetary)));

  const normalize = (vals: number[], idx: number): number => {
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    if (maxV - minV < 1e-9) return 0.5;
    return (vals[idx] - minV) / (maxV - minV);
  };

  const scored = rawStats.map((s, idx) => {
    const recScore = 1 - normalize(recList, idx); // Lower recency = higher activity
    const freqScore = normalize(freqList, idx);
    const monScore = normalize(monList, idx);
    const engagementScore = Number(((recScore + freqScore + monScore) / 3).toFixed(4));
    return { ...s, engagementScore };
  });

  // Sort ascending by engagementScore: lowest = Dormant, middle = Regular, highest = Loyal High-Value
  const sortedByScore = [...scored].sort((a, b) => a.engagementScore - b.engagementScore);

  const orderedLabels: SegmentLabel[] = [
    'Dormant Customers',
    'Regular / Medium Customers',
    'Loyal High-Value Customers',
  ];

  const clusterToLabel: Record<number, SegmentLabel> = {};
  const profiles: ClusterMappingInfo[] = [];

  for (let rank = 0; rank < sortedByScore.length; rank++) {
    const item = sortedByScore[rank];
    const label = orderedLabels[rank] ?? 'Regular / Medium Customers';
    clusterToLabel[item.clusterId] = label;

    let rationale = '';
    if (label === 'Dormant Customers') {
      rationale = `Cluster ${item.clusterId} ditetapkan sebagai Dormant Customers karena memiliki rata-rata Recency tertinggi (${item.meanRecency.toFixed(1)} hari) dengan aktivitas Frequency terendah (${item.meanFrequency.toFixed(2)} transaksi) dan Monetary rata-rata £${item.meanMonetary.toFixed(2)}.`;
    } else if (label === 'Regular / Medium Customers') {
      rationale = `Cluster ${item.clusterId} ditetapkan sebagai Regular / Medium Customers karena memiliki karakteristik pembelian menengah dengan rata-rata Recency ${item.meanRecency.toFixed(1)} hari, Frequency ${item.meanFrequency.toFixed(2)} transaksi, dan Monetary £${item.meanMonetary.toFixed(2)}.`;
    } else {
      rationale = `Cluster ${item.clusterId} ditetapkan sebagai Loyal High-Value Customers karena pelanggan paling aktif (rata-rata Recency ${item.meanRecency.toFixed(1)} hari) dengan Frequency tertinggi (${item.meanFrequency.toFixed(2)} transaksi) dan Monetary tertinggi (£${item.meanMonetary.toFixed(2)}).`;
    }

    profiles.push({
      ...item,
      segmentLabel: label,
      rationale,
    });
  }

  // Return profiles ordered from Loyal -> Regular -> Dormant for clean presentation
  profiles.sort((a, b) => b.engagementScore - a.engagementScore);

  return { clusterToLabel, profiles };
}

export function runTypeScriptKMeansSegmentation(
  rfmRecords: RFMRecord[],
  options?: { nClusters?: number; randomState?: number; nInit?: number }
): {
  segmentedCustomers: SegmentedCustomer[];
  mlMetadata: MLMetadata;
} {
  const nClusters = options?.nClusters ?? 3;
  const randomState = options?.randomState ?? 42;
  const nInit = options?.nInit ?? 20;

  if (rfmRecords.length < nClusters) {
    throw new Error(
      `Minimal ${nClusters} pelanggan unik diperlukan untuk menjalankan K-Means Clustering (ditemukan ${rfmRecords.length}).`
    );
  }

  // 1 & 2. log1p transform for Frequency and Monetary
  const rawRec = rfmRecords.map((r) => r.recency);
  const logFreq = rfmRecords.map((r) => Math.log1p(Math.max(0, r.frequency)));
  const logMon = rfmRecords.map((r) => Math.log1p(Math.max(0, r.monetary)));

  // 3. RobustScaler: (x - median) / IQR
  const calcRobustParams = (arr: number[]) => {
    const sorted = [...arr].sort((a, b) => a - b);
    const med = quantile(sorted, 0.5);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    return { median: med, iqr: iqr > 1e-9 ? iqr : 1 };
  };

  const recParams = calcRobustParams(rawRec);
  const freqParams = calcRobustParams(logFreq);
  const monParams = calcRobustParams(logMon);

  const scaledPoints: [number, number, number][] = rfmRecords.map((_, idx) => [
    (rawRec[idx] - recParams.median) / recParams.iqr,
    (logFreq[idx] - freqParams.median) / freqParams.iqr,
    (logMon[idx] - monParams.median) / monParams.iqr,
  ]);

  // 4. K-Means with n_clusters=3, random_state=42, n_init=20
  const rng = createSeededRng(randomState);
  let bestRun = runSingleKMeans(scaledPoints, nClusters, rng);

  for (let initRun = 1; initRun < nInit; initRun++) {
    const candidate = runSingleKMeans(scaledPoints, nClusters, rng);
    if (candidate.inertia < bestRun.inertia) {
      bestRun = candidate;
    }
  }

  const silhouetteScore = computeSilhouetteScore(scaledPoints, bestRun.labels, nClusters, rng);

  // 5. Dynamic cluster profiling
  const { clusterToLabel, profiles } = profileClusters(rfmRecords, bestRun.labels, nClusters);

  const segmentedCustomers: SegmentedCustomer[] = rfmRecords.map((rec, idx) => {
    const cluster = bestRun.labels[idx];
    return {
      ...rec,
      cluster,
      segmentLabel: clusterToLabel[cluster],
      logFrequency: logFreq[idx],
      logMonetary: logMon[idx],
      scaledRecency: scaledPoints[idx][0],
      scaledFrequency: scaledPoints[idx][1],
      scaledMonetary: scaledPoints[idx][2],
    };
  });

  const mlMetadata: MLMetadata = {
    engine: 'typescript-kmeans',
    engineDescription:
      'In-App TypeScript Mathematical K-Means (log1p + RobustScaler + k=3, random_state=42, n_init=20)',
    pythonIntegrated: false,
    nClusters,
    randomState,
    nInit,
    inertia: bestRun.inertia,
    silhouetteScore,
    iterations: bestRun.iterations,
    scalerParams: {
      recencyMedian: recParams.median,
      recencyIqr: recParams.iqr,
      logFreqMedian: freqParams.median,
      logFreqIqr: freqParams.iqr,
      logMonetaryMedian: monParams.median,
      logMonetaryIqr: monParams.iqr,
    },
    clusterProfiles: profiles,
    executedAtIso: new Date().toISOString(),
  };

  return { segmentedCustomers, mlMetadata };
}
