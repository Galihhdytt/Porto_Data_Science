import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type {
  ClusterMappingInfo,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
} from '../../types/analytics.ts';
import { formatCurrency, formatNumber, getSegmentBadgeStyle } from '../../utils/formatters.ts';

const SEGMENT_COLORS: Record<SegmentLabel, string> = {
  'Loyal High-Value Customers': '#10B981',
  'Regular / Medium Customers': '#2563EB',
  'Dormant Customers': '#64748B',
};

export function SegmentDistributionChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    fullName: p.segmentLabel,
    customers: p.customerCount,
    percentage: Number(p.percentage.toFixed(1)),
    revenue: Number(p.totalRevenue.toFixed(2)),
    color: SEGMENT_COLORS[p.segmentLabel],
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="customers"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={92}
            paddingAngle={3}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: unknown, _name: unknown, item: { payload?: { fullName?: string; percentage?: number; revenue?: number } }) => {
              const num = Number(value || 0);
              const pct = item?.payload?.percentage ?? 0;
              return [`${formatNumber(num)} pelanggan (${pct}%)`, item?.payload?.fullName || 'Segmen'];
            }}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SegmentRfmComparisonChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    segment: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    Recency: Number(p.meanRecency.toFixed(1)),
    Frequency: Number(p.meanFrequency.toFixed(2)),
    Monetary: Number(p.meanMonetary.toFixed(2)),
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="segment" tick={{ fontSize: 12, fill: '#475569' }} />
          <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748B' }} />
          <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#10B981' }} />
          <Tooltip
            formatter={(value: unknown, name: unknown) => {
              const v = Number(value || 0);
              const key = String(name);
              if (key === 'Monetary') return [formatCurrency(v), 'Avg Monetary'];
              if (key === 'Recency') return [`${v.toFixed(1)} hari`, 'Avg Recency'];
              return [`${v.toFixed(2)} transaksi`, 'Avg Frequency'];
            }}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar yAxisId="left" dataKey="Recency" name="Avg Recency (hari)" fill="#64748B" radius={[4, 4, 0, 0]} />
          <Bar yAxisId="left" dataKey="Frequency" name="Avg Frequency" fill="#2563EB" radius={[4, 4, 0, 0]} />
          <Bar yAxisId="right" dataKey="Monetary" name="Avg Monetary (£)" fill="#10B981" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RfmHistogramChart({
  records,
  metric,
  barColor,
}: {
  records: RFMRecord[];
  metric: 'recency' | 'frequency' | 'monetary';
  barColor: string;
}) {
  const values = records.map((r) => r[metric]).filter((v) => Number.isFinite(v));
  if (values.length === 0) return null;

  // Cap outliers at 98th percentile for readable histogram bins on skewed monetary/frequency
  const sorted = [...values].sort((a, b) => a - b);
  const p98 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))];
  const minVal = sorted[0];
  const upperBound = metric === 'recency' ? sorted[sorted.length - 1] : Math.max(minVal + 1, p98);

  const binCount = 10;
  const step = Math.max(1e-6, (upperBound - minVal) / binCount);
  const bins = Array.from({ length: binCount }, (_, i) => {
    const start = minVal + i * step;
    const end = start + step;
    const label =
      metric === 'monetary'
        ? `£${Math.round(start)}`
        : `${Math.round(start)}–${Math.round(end)}`;
    return { range: label, count: 0 };
  });

  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor((v - minVal) / step)));
    bins[idx].count += 1;
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bins} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#64748B' }} interval={1} />
          <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
          <Tooltip
            formatter={(val: unknown) => [`${formatNumber(Number(val || 0))} pelanggan`, 'Jumlah']}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="count" fill={barColor} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RfmScatterChart({
  customers,
  xAxisMetric,
  yAxisMetric,
}: {
  customers: SegmentedCustomer[];
  xAxisMetric: 'recency' | 'frequency';
  yAxisMetric: 'monetary' | 'frequency';
}) {
  // Deterministic downsample up to 600 points for smooth SVG rendering in Recharts
  const sampleLimit = 600;
  const stride = Math.max(1, Math.floor(customers.length / sampleLimit));

  const bySegment: Record<SegmentLabel, Array<{ customerId: string; x: number; y: number; r: number; f: number; m: number }>> = {
    'Loyal High-Value Customers': [],
    'Regular / Medium Customers': [],
    'Dormant Customers': [],
  };

  for (let i = 0; i < customers.length; i += stride) {
    const c = customers[i];
    bySegment[c.segmentLabel].push({
      customerId: c.customerId,
      x: c[xAxisMetric],
      y: c[yAxisMetric],
      r: c.recency,
      f: c.frequency,
      m: c.monetary,
    });
  }

  const xLabel = xAxisMetric === 'recency' ? 'Recency (hari)' : 'Frequency (invoice)';
  const yLabel = yAxisMetric === 'monetary' ? 'Monetary (£)' : 'Frequency (invoice)';

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 16, bottom: 16, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis
            type="number"
            dataKey="x"
            name={xLabel}
            tick={{ fontSize: 11, fill: '#64748B' }}
            label={{ value: xLabel, position: 'insideBottom', offset: -8, fontSize: 11, fill: '#475569' }}
          />
          <YAxis
            type="number"
            dataKey="y"
            name={yLabel}
            tick={{ fontSize: 11, fill: '#64748B' }}
          />
          <ZAxis range={[36, 36]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0]?.payload as {
                customerId: string;
                r: number;
                f: number;
                m: number;
              };
              const segName = payload[0]?.name;
              return (
                <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm text-xs space-y-1">
                  <div className="font-mono font-semibold text-[#111827]">
                    CustomerID: {point.customerId}
                  </div>
                  <div className="text-slate-600">{segName}</div>
                  <div className="pt-1 border-t border-slate-100 font-mono tabular-nums text-slate-700">
                    R: {point.r} hari · F: {point.f} · M: {formatCurrency(point.m)}
                  </div>
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
          <Scatter
            name="Loyal High-Value"
            data={bySegment['Loyal High-Value Customers']}
            fill="#10B981"
          />
          <Scatter
            name="Regular / Medium"
            data={bySegment['Regular / Medium Customers']}
            fill="#2563EB"
          />
          <Scatter
            name="Dormant"
            data={bySegment['Dormant Customers']}
            fill="#64748B"
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CustomerComparisonChart({
  customer,
  segmentMean,
  globalMean,
}: {
  customer: SegmentedCustomer;
  segmentMean: { recency: number; frequency: number; monetary: number };
  globalMean: { recency: number; frequency: number; monetary: number };
}) {
  // Normalize relative to global mean (=100%) so R, F, M can be compared cleanly on one chart
  const toIndex = (val: number, base: number) => (base > 0 ? Number(((val / base) * 100).toFixed(1)) : 0);

  const data = [
    {
      metric: 'Recency (hari)',
      Pelanggan: toIndex(customer.recency, globalMean.recency),
      RataRataSegmen: toIndex(segmentMean.recency, globalMean.recency),
      RataRataGlobal: 100,
      rawCust: `${customer.recency} hari`,
      rawSeg: `${segmentMean.recency.toFixed(1)} hari`,
    },
    {
      metric: 'Frequency',
      Pelanggan: toIndex(customer.frequency, globalMean.frequency),
      RataRataSegmen: toIndex(segmentMean.frequency, globalMean.frequency),
      RataRataGlobal: 100,
      rawCust: `${customer.frequency} invoice`,
      rawSeg: `${segmentMean.frequency.toFixed(2)} invoice`,
    },
    {
      metric: 'Monetary',
      Pelanggan: toIndex(customer.monetary, globalMean.monetary),
      RataRataSegmen: toIndex(segmentMean.monetary, globalMean.monetary),
      RataRataGlobal: 100,
      rawCust: formatCurrency(customer.monetary),
      rawSeg: formatCurrency(segmentMean.monetary),
    },
  ];

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#475569' }} />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            formatter={(value: unknown, name: unknown) => [`${Number(value || 0).toFixed(1)}% dari rata-rata global`, String(name)]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="Pelanggan" name={`Customer ${customer.customerId}`} fill="#2563EB" radius={[4, 4, 0, 0]} />
          <Bar dataKey="RataRataSegmen" name="Rata-rata Segmen" fill="#10B981" radius={[4, 4, 0, 0]} />
          <Bar dataKey="RataRataGlobal" name="Baseline Global (100%)" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
