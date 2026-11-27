import type { NumericDistributionStats, SegmentedCustomer, SegmentLabel } from '../types/analytics.ts';

export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) return '£0.00';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercentage(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(decimals)}%`;
}

export function formatDateShort(isoOrStr: string | null): string {
  if (!isoOrStr) return '-';
  const d = new Date(isoOrStr);
  if (Number.isNaN(d.getTime())) return isoOrStr;
  return d.toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getSegmentBadgeStyle(label: SegmentLabel): {
  text: string;
  bg: string;
  border: string;
  accentHex: string;
  shortLabel: string;
} {
  switch (label) {
    case 'Loyal High-Value Customers':
      return {
        text: 'text-emerald-800',
        bg: 'bg-emerald-50',
        border: 'border-emerald-200',
        accentHex: '#10B981',
        shortLabel: 'Loyal High-Value',
      };
    case 'Regular / Medium Customers':
      return {
        text: 'text-blue-800',
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        accentHex: '#2563EB',
        shortLabel: 'Regular / Medium',
      };
    case 'Dormant Customers':
      return {
        text: 'text-slate-700',
        bg: 'bg-slate-100',
        border: 'border-slate-300',
        accentHex: '#64748B',
        shortLabel: 'Dormant',
      };
  }
}

export function quantileSorted(sorted: number[], q: number): number {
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

export function computeDistributionStats(values: number[]): NumericDistributionStats {
  if (values.length === 0) {
    return { min: 0, q1: 0, median: 0, mean: 0, q3: 0, max: 0, stdDev: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) {
    sum += sorted[i];
  }
  const mean = sum / sorted.length;
  let sqDiffSum = 0;
  for (let i = 0; i < sorted.length; i++) {
    const diff = sorted[i] - mean;
    sqDiffSum += diff * diff;
  }
  const stdDev = Math.sqrt(sqDiffSum / sorted.length);
  return {
    min: sorted[0],
    q1: quantileSorted(sorted, 0.25),
    median: quantileSorted(sorted, 0.5),
    mean,
    q3: quantileSorted(sorted, 0.75),
    max: sorted[sorted.length - 1],
    stdDev,
  };
}

export function exportSegmentedCustomersToCsv(
  rows: SegmentedCustomer[],
  filename = 'customerinsight_segmentation.csv'
): void {
  const headers = [
    'CustomerID',
    'Country',
    'Recency_Days',
    'Frequency_Invoices',
    'Monetary_Total',
    'Transaction_Count',
    'Avg_Order_Value',
    'Last_Purchase_Date',
    'Cluster_ID',
    'Segment_Label',
  ];

  const escapeCell = (val: string | number): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.customerId,
        r.country,
        r.recency,
        r.frequency,
        r.monetary.toFixed(2),
        r.transactionCount,
        r.avgOrderValue.toFixed(2),
        r.lastPurchaseDate.slice(0, 10),
        r.cluster,
        r.segmentLabel,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
