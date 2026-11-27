import {
  ArrowRight,
  CreditCard,
  Receipt,
  ShoppingBag,
  Users,
} from 'lucide-react';
import {
  SegmentDistributionChart,
  SegmentRfmComparisonChart,
} from '../components/charts/SegmentCharts.tsx';
import { KpiCard } from '../components/common/KpiCard.tsx';
import type { AnalyticsWorkspace, PageId, SegmentLabel } from '../types/analytics.ts';
import {
  formatCurrency,
  formatDateShort,
  formatNumber,
  formatPercentage,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface OverviewPageProps {
  workspace: AnalyticsWorkspace;
  onNavigate: (page: PageId, segmentFilter?: SegmentLabel | 'ALL') => void;
}

export function OverviewPage({ workspace, onNavigate }: OverviewPageProps) {
  const { preprocessing, rfmStats, mlMetadata, inspection } = workspace;
  const profiles = mlMetadata.clusterProfiles;

  const loyal = profiles.find((p) => p.segmentLabel === 'Loyal High-Value Customers');
  const regular = profiles.find((p) => p.segmentLabel === 'Regular / Medium Customers');
  const dormant = profiles.find((p) => p.segmentLabel === 'Dormant Customers');

  const avgOrderPerCustomer =
    preprocessing.uniqueCustomers > 0
      ? preprocessing.finalCleanTransactions / preprocessing.uniqueCustomers
      : 0;

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Customers"
          value={formatNumber(preprocessing.uniqueCustomers)}
          subtext={`Dari ${formatNumber(inspection.totalRows)} baris mentah`}
          icon={Users}
          tone="blue"
        />
        <KpiCard
          label="Total Transactions"
          value={formatNumber(preprocessing.finalCleanTransactions)}
          subtext={`Rata-rata ${avgOrderPerCustomer.toFixed(1)} item per pelanggan`}
          icon={Receipt}
          tone="slate"
        />
        <KpiCard
          label="Total Revenue"
          value={formatCurrency(preprocessing.totalRevenue)}
          subtext={`Periode ${formatDateShort(inspection.numericSummary.minDate)} – ${formatDateShort(inspection.numericSummary.maxDate)}`}
          icon={ShoppingBag}
          tone="emerald"
        />
        <KpiCard
          label="Average Monetary"
          value={formatCurrency(rfmStats.monetary.mean)}
          subtext={`Median ${formatCurrency(rfmStats.monetary.median)} · Avg Freq ${rfmStats.frequency.mean.toFixed(2)}`}
          icon={CreditCard}
          tone="neutral"
        />
      </div>

      {/* Segment Count Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {profiles.map((profile) => {
          const style = getSegmentBadgeStyle(profile.segmentLabel);
          return (
            <div
              key={profile.clusterId}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 font-mono">
                    Cluster {profile.clusterId} · {formatPercentage(profile.percentage)} populasi
                  </div>
                  <h2 className="mt-1 text-base font-bold text-[#111827]">
                    {profile.segmentLabel}
                  </h2>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
                >
                  {formatNumber(profile.customerCount)} pelanggan
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Avg Recency</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#111827] tabular-nums">
                    {profile.meanRecency.toFixed(1)} hari
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Avg Frequency</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#111827] tabular-nums">
                    {profile.meanFrequency.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Avg Monetary</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#111827] tabular-nums">
                    {formatCurrency(profile.meanMonetary)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 text-xs">
                <span className="text-slate-500 tabular-nums">
                  Kontribusi revenue: <strong className="text-slate-800">{formatPercentage(profile.revenueShare)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('segmentation', profile.segmentLabel)}
                  className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline cursor-pointer"
                >
                  <span>Lihat daftar</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#111827]">
              Distribusi Pelanggan per Segmen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Proporsi {formatNumber(preprocessing.uniqueCustomers)} pelanggan hasil K-Means (k=3)
            </p>
          </div>
          <SegmentDistributionChart profiles={profiles} />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#111827]">
              Perbandingan Rata-Rata RFM Antarsegmen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan Recency (hari), Frequency (invoice), dan Monetary (£)
            </p>
          </div>
          <SegmentRfmComparisonChart profiles={profiles} />
        </div>
      </div>

      {/* Executive Summary & Model Execution Transparency */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111827]">
            Ringkasan Kondisi Pelanggan Berdasarkan Dataset Aktual
          </h2>
          <div className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
            {loyal && (
              <p>
                Segmen <strong className="text-[#111827]">Loyal High-Value Customers</strong> mencakup{' '}
                <span className="font-mono font-medium text-[#111827]">{formatNumber(loyal.customerCount)}</span> pelanggan ({formatPercentage(loyal.percentage)}) namun menyumbang{' '}
                <span className="font-mono font-medium text-[#10B981]">{formatPercentage(loyal.revenueShare)}</span> dari total pendapatan ({formatCurrency(loyal.totalRevenue)}), dengan rata-rata pembelian terakhir{' '}
                <span className="font-mono">{loyal.meanRecency.toFixed(1)}</span> hari yang lalu.
              </p>
            )}
            {regular && (
              <p>
                Segmen <strong className="text-[#111827]">Regular / Medium Customers</strong> berjumlah{' '}
                <span className="font-mono font-medium text-[#111827]">{formatNumber(regular.customerCount)}</span> pelanggan ({formatPercentage(regular.percentage)}) dengan rata-rata{' '}
                <span className="font-mono">{regular.meanFrequency.toFixed(2)}</span> kali transaksi dan belanja{' '}
                <span className="font-mono">{formatCurrency(regular.meanMonetary)}</span> per pelanggan, menjadikannya target potensial program upselling.
              </p>
            )}
            {dormant && (
              <p>
                Segmen <strong className="text-[#111827]">Dormant Customers</strong> terdiri dari{' '}
                <span className="font-mono font-medium text-[#111827]">{formatNumber(dormant.customerCount)}</span> pelanggan ({formatPercentage(dormant.percentage)}) yang rata-rata sudah tidak bertransaksi selama{' '}
                <span className="font-mono">{dormant.meanRecency.toFixed(1)}</span> hari sehingga membutuhkan kampanye reaktivasi terarah.
              </p>
            )}
          </div>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('segments')}
              className="px-4 py-2 rounded-lg bg-[#111827] text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Analisis Mendalam Segmen
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Lihat Rekomendasi Pemasaran
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111827]">
            Spesifikasi Eksekusi Model K-Means
          </h2>
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Engine Aktif</dt>
              <dd className="font-medium text-[#111827] text-right">
                {mlMetadata.pythonIntegrated ? 'Python Scikit-learn API' : 'TypeScript Mathematical Engine'}
              </dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Transformasi Fitur</dt>
              <dd className="font-mono text-slate-700 text-right">log1p(F, M) + RobustScaler</dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Hyperparameter</dt>
              <dd className="font-mono text-slate-700 text-right">
                k={mlMetadata.nClusters}, seed={mlMetadata.randomState}, n_init={mlMetadata.nInit}
              </dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Inertia (WCSS)</dt>
              <dd className="font-mono text-[#111827] tabular-nums">{mlMetadata.inertia.toFixed(2)}</dd>
            </div>
            <div className="py-2 flex items-center justify-between gap-4">
              <dt className="text-slate-500">Silhouette Score</dt>
              <dd className="font-mono text-[#111827] tabular-nums">{mlMetadata.silhouetteScore.toFixed(4)}</dd>
            </div>
          </dl>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            {mlMetadata.pythonIntegrated
              ? 'Clustering dieksekusi melalui layanan Python Scikit-learn eksternal.'
              : 'Clustering dieksekusi langsung dengan engine matematis TypeScript (bukan mock/dummy) dan siap dihubungkan ke layanan Python Scikit-learn melalui PYTHON_ML_API_URL.'}
          </p>
        </div>
      </div>
    </div>
  );
}
