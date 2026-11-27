import { ArrowRight, Award, RefreshCw, TrendingUp } from 'lucide-react';
import type { AnalyticsWorkspace, SegmentLabel } from '../types/analytics.ts';
import {
  formatCurrency,
  formatNumber,
  formatPercentage,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface MarketingRecommendationPageProps {
  workspace: AnalyticsWorkspace;
  onViewSegmentCustomers: (label: SegmentLabel) => void;
}

interface PlaybookConfig {
  icon: typeof Award;
  objective: string;
  tactics: Array<{ title: string; detail: string }>;
  channelPriority: string;
}

const SEGMENT_PLAYBOOKS: Record<SegmentLabel, PlaybookConfig> = {
  'Loyal High-Value Customers': {
    icon: Award,
    objective: 'Retensi jangka panjang, perlindungan churn, dan maksimalisasi Customer Lifetime Value.',
    channelPriority: 'Account Manager / VIP Email / Early-Access Portal',
    tactics: [
      {
        title: 'Program Loyalitas Berjenjang',
        detail:
          'Berikan poin loyalitas berlipat ganda dan benefit keanggotaan tahunan berdasarkan akumulasi belanja tinggi.',
      },
      {
        title: 'Reward Eksklusif & Apresiasi VIP',
        detail:
          'Sediakan hadiah eksklusif, prioritas pengiriman, dan layanan pelanggan jalur khusus tanpa antrean.',
      },
      {
        title: 'Special Offers & Early Access',
        detail:
          'Beri akses prapeluncuran untuk produk musiman atau stok edisi terbatas sebelum dibuka untuk publik.',
      },
      {
        title: 'VIP Customer Treatment',
        detail:
          'Kirimkan rekomendasi produk terkurasi secara personal berdasarkan produk bernilai tinggi yang sering dibeli.',
      },
    ],
  },
  'Regular / Medium Customers': {
    icon: TrendingUp,
    objective: 'Meningkatkan frekuensi pembelian dan nilai rata-rata keranjang belanja menuju segmen Loyal.',
    channelPriority: 'Email Otomatis Pasca-Pembelian / Retargeting / In-App Banner',
    tactics: [
      {
        title: 'Cross-Selling Produk Terkait',
        detail:
          'Rekomendasikan produk pelengkap pada halaman checkout dan email konfirmasi pengiriman.',
      },
      {
        title: 'Upselling Paket & Volume',
        detail:
          'Tawarkan paket bundling atau diskon kuantitas bertingkat untuk menaikkan Average Order Value.',
      },
      {
        title: 'Promo Pembelian Berikutnya',
        detail:
          'Berikan voucher potongan harga untuk pesanan berikutnya yang berlaku dalam jendela waktu terbatas.',
      },
      {
        title: 'Program Peningkatan Frekuensi Pembelian',
        detail:
          'Terapkan tantangan pembelian berkala (misalnya bonus setelah 3 kali transaksi dalam 60 hari).',
      },
    ],
  },
  'Dormant Customers': {
    icon: RefreshCw,
    objective: 'Reaktivasi pelanggan tidak aktif dan memulihkan transaksi berulang secara efisien.',
    channelPriority: 'Email Win-Back / WhatsApp / Voucher Reaktivasi Terbatas',
    tactics: [
      {
        title: 'Kampanye Reaktivasi Pelanggan',
        detail:
          'Kirimkan alur pesan otomatis bertahap kepada pelanggan yang melewati ambang Recency segmen ini.',
      },
      {
        title: 'Voucher Diskon Win-Back',
        detail:
          'Tawarkan insentif diskon persentase atau gratis ongkos kirim dengan syarat minimum pembelian rendah.',
      },
      {
        title: 'Email Promosi Terpersonalisasi',
        detail:
          'Soroti pembaruan katalog, produk terlaris saat ini, dan penawaran khusus "Selamat Datang Kembali".',
      },
      {
        title: 'Penawaran Produk Sebelumnya',
        detail:
          'Ingatkan pelanggan akan produk yang pernah mereka beli sebelumnya lengkap dengan stok terbaru atau penggantinya.',
      },
    ],
  },
};

export function MarketingRecommendationPage({
  workspace,
  onViewSegmentCustomers,
}: MarketingRecommendationPageProps) {
  const { mlMetadata, segmentTopProducts } = workspace;

  return (
    <div className="space-y-6">
      {mlMetadata.clusterProfiles.map((profile) => {
        const playbook = SEGMENT_PLAYBOOKS[profile.segmentLabel];
        const Icon = playbook.icon;
        const style = getSegmentBadgeStyle(profile.segmentLabel);
        const topProducts = segmentTopProducts[profile.segmentLabel] || [];

        return (
          <section
            key={profile.clusterId}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            {/* Header & Real Metrics */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-start gap-3.5">
                <div
                  className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 ${style.bg} ${style.text} ${style.border}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-mono">
                    Cluster {profile.clusterId} · {formatNumber(profile.customerCount)} pelanggan (
                    {formatPercentage(profile.percentage)}) · Revenue{' '}
                    {formatPercentage(profile.revenueShare)}
                  </div>
                  <h2 className="mt-0.5 text-lg font-bold text-[#111827]">
                    {profile.segmentLabel}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">{playbook.objective}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onViewSegmentCustomers(profile.segmentLabel)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] text-white text-xs font-medium hover:bg-slate-800 transition-colors self-start lg:self-center shrink-0 cursor-pointer"
              >
                <span>Target {formatNumber(profile.customerCount)} Pelanggan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Data-Driven Threshold Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Rata-rata Recency</div>
                <div className="mt-0.5 font-mono font-bold text-[#111827] tabular-nums">
                  {profile.meanRecency.toFixed(1)} hari
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Rata-rata Frequency</div>
                <div className="mt-0.5 font-mono font-bold text-[#111827] tabular-nums">
                  {profile.meanFrequency.toFixed(2)} invoice
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Rata-rata Monetary</div>
                <div className="mt-0.5 font-mono font-bold text-[#111827] tabular-nums">
                  {formatCurrency(profile.meanMonetary)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Kanal Prioritas</div>
                <div className="mt-0.5 font-medium text-[#111827] truncate">
                  {playbook.channelPriority}
                </div>
              </div>
            </div>

            {/* Tactics + Top Products from Actual Dataset */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {playbook.tactics.map((tactic) => (
                  <div
                    key={tactic.title}
                    className="p-4 rounded-lg border border-slate-200 bg-white space-y-1.5"
                  >
                    <h3 className="text-xs font-bold text-[#111827]">{tactic.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{tactic.detail}</p>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 p-4 rounded-lg border border-slate-200 bg-slate-50/70">
                <h3 className="text-xs font-bold text-[#111827]">
                  Produk Terlaris di Segmen Ini (Data Aktual)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-3">
                  Gunakan daftar SKU berikut untuk materi promosi, bundling, atau re-engagement
                </p>
                {topProducts.length === 0 ? (
                  <p className="text-xs text-slate-500">Tidak ada data produk tersedia.</p>
                ) : (
                  <div className="divide-y divide-slate-200 text-xs">
                    {topProducts.map((prod) => (
                      <div
                        key={prod.stockCode + prod.description}
                        className="py-2 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#111827] truncate">
                            {prod.description}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            SKU {prod.stockCode} · {formatNumber(prod.totalQuantity)} unit
                          </div>
                        </div>
                        <div className="font-mono font-semibold text-[#111827] tabular-nums shrink-0">
                          {formatCurrency(prod.totalRevenue)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
