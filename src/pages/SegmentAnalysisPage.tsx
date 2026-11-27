import { useState } from 'react';
import {
  RfmScatterChart,
  SegmentRfmComparisonChart,
} from '../components/charts/SegmentCharts.tsx';
import type { AnalyticsWorkspace, SegmentLabel } from '../types/analytics.ts';
import {
  formatCurrency,
  formatNumber,
  formatPercentage,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface SegmentAnalysisPageProps {
  workspace: AnalyticsWorkspace;
  onViewSegmentCustomers: (label: SegmentLabel) => void;
}

export function SegmentAnalysisPage({
  workspace,
  onViewSegmentCustomers,
}: SegmentAnalysisPageProps) {
  const { mlMetadata, segmentedCustomers } = workspace;
  const profiles = mlMetadata.clusterProfiles;
  const [scatterX, setScatterX] = useState<'recency' | 'frequency'>('recency');

  return (
    <div className="space-y-6">
      {/* Segment Profiling Cards (Mean + Median + Rationale) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {profiles.map((p) => {
          const style = getSegmentBadgeStyle(p.segmentLabel);
          return (
            <div
              key={p.clusterId}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500">
                    Cluster {p.clusterId}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-medium ${style.bg} ${style.text} ${style.border}`}
                  >
                    {formatPercentage(p.percentage)} pelanggan
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-bold text-[#111827]">{p.segmentLabel}</h2>
                <div className="mt-1 text-xs text-slate-500 tabular-nums">
                  {formatNumber(p.customerCount)} pelanggan · Revenue{' '}
                  <strong className="text-[#111827]">{formatCurrency(p.totalRevenue)}</strong> (
                  {formatPercentage(p.revenueShare)})
                </div>
              </div>

              <div className="border-t border-b border-slate-100 py-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400">
                      <th className="py-1 text-left font-medium">Indikator</th>
                      <th className="py-1 text-right font-medium">Rata-rata</th>
                      <th className="py-1 text-right font-medium">Median</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    <tr>
                      <td className="py-1.5 font-sans text-slate-700">Recency (hari)</td>
                      <td className="py-1.5 text-right font-semibold text-[#111827]">
                        {p.meanRecency.toFixed(1)}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        {p.medianRecency.toFixed(1)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 font-sans text-slate-700">Frequency (invoice)</td>
                      <td className="py-1.5 text-right font-semibold text-[#111827]">
                        {p.meanFrequency.toFixed(2)}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        {p.medianFrequency.toFixed(1)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 font-sans text-slate-700">Monetary (£)</td>
                      <td className="py-1.5 text-right font-semibold text-[#111827]">
                        {formatCurrency(p.meanMonetary)}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        {formatCurrency(p.medianMonetary)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">{p.rationale}</p>
                <button
                  type="button"
                  onClick={() => onViewSegmentCustomers(p.segmentLabel)}
                  className="w-full py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-[#111827] transition-colors cursor-pointer"
                >
                  Lihat {formatNumber(p.customerCount)} Pelanggan di Segmen Ini
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Cross-Segment Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-bold text-[#111827] mb-3">
          Matriks Perbandingan Antarsegmen (Dynamic Cluster Profiling)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-semibold">Segmen</th>
                <th className="py-2.5 px-3 font-semibold text-center">Cluster ID</th>
                <th className="py-2.5 px-3 font-semibold text-right">Pelanggan</th>
                <th className="py-2.5 px-3 font-semibold text-right">% Populasi</th>
                <th className="py-2.5 px-3 font-semibold text-right">Avg R</th>
                <th className="py-2.5 px-3 font-semibold text-right">Med R</th>
                <th className="py-2.5 px-3 font-semibold text-right">Avg F</th>
                <th className="py-2.5 px-3 font-semibold text-right">Med F</th>
                <th className="py-2.5 px-3 font-semibold text-right">Avg M</th>
                <th className="py-2.5 px-3 font-semibold text-right">Med M</th>
                <th className="py-2.5 pl-3 font-semibold text-right">Share Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {profiles.map((p) => (
                <tr key={p.clusterId} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-4 font-sans font-semibold text-[#111827]">
                    {p.segmentLabel}
                  </td>
                  <td className="py-2.5 px-3 text-center">{p.clusterId}</td>
                  <td className="py-2.5 px-3 text-right">{formatNumber(p.customerCount)}</td>
                  <td className="py-2.5 px-3 text-right">{formatPercentage(p.percentage)}</td>
                  <td className="py-2.5 px-3 text-right">{p.meanRecency.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-500">
                    {p.medianRecency.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right">{p.meanFrequency.toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-500">
                    {p.medianFrequency.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-3 text-right">{formatCurrency(p.meanMonetary)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-500">
                    {formatCurrency(p.medianMonetary)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-semibold text-[#10B981]">
                    {formatPercentage(p.revenueShare)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Visual Comparison & Scatter Plot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#111827]">Perbandingan Rata-Rata RFM</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-3">
            Validasi pemisahan karakteristik tiap cluster
          </p>
          <SegmentRfmComparisonChart profiles={profiles} />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[#111827]">
                Sebaran Cluster Pelanggan (Scatter Plot)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Arahkan kursor pada titik untuk melihat CustomerID dan nilai RFM aktual
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setScatterX('recency')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  scatterX === 'recency'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-[#111827]'
                }`}
              >
                Recency vs Monetary
              </button>
              <button
                type="button"
                onClick={() => setScatterX('frequency')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  scatterX === 'frequency'
                    ? 'bg-white text-[#111827] shadow-xs'
                    : 'text-slate-600 hover:text-[#111827]'
                }`}
              >
                Frequency vs Monetary
              </button>
            </div>
          </div>
          <RfmScatterChart
            customers={segmentedCustomers}
            xAxisMetric={scatterX}
            yAxisMetric="monetary"
          />
        </div>
      </div>
    </div>
  );
}
