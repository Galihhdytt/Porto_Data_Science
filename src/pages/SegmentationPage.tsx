import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Eye, Search } from 'lucide-react';
import type { AnalyticsWorkspace, SegmentedCustomer, SegmentLabel } from '../types/analytics.ts';
import {
  exportSegmentedCustomersToCsv,
  formatCurrency,
  formatNumber,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface SegmentationPageProps {
  workspace: AnalyticsWorkspace;
  segmentFilter: SegmentLabel | 'ALL';
  onChangeSegmentFilter: (filter: SegmentLabel | 'ALL') => void;
  onSelectCustomer: (customerId: string) => void;
}

type SegSortField = 'customerId' | 'recency' | 'frequency' | 'monetary' | 'cluster';

export function SegmentationPage({
  workspace,
  segmentFilter,
  onChangeSegmentFilter,
  onSelectCustomer,
}: SegmentationPageProps) {
  const { segmentedCustomers, mlMetadata } = workspace;
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<SegSortField>('monetary');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = segmentedCustomers.filter((c) => {
      if (segmentFilter !== 'ALL' && c.segmentLabel !== segmentFilter) return false;
      if (q && !c.customerId.toLowerCase().includes(q) && !c.country.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    list.sort((a: SegmentedCustomer, b: SegmentedCustomer) => {
      if (sortField === 'customerId') {
        const cmp = a.customerId.localeCompare(b.customerId, undefined, { numeric: true });
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const diff = a[sortField] - b[sortField];
      return sortDir === 'asc' ? diff : -diff;
    });

    return list;
  }, [segmentedCustomers, segmentFilter, search, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const currentRows = filteredAndSorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (field: SegSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'customerId' || field === 'cluster' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const renderSortIcon = (field: SegSortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#2563EB]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#2563EB]" />
    );
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative w-full lg:w-80">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari CustomerID atau Negara..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          {/* Filter Dropdown + Page Size + CSV Export */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter segmen pelanggan"
              value={segmentFilter}
              onChange={(e) => {
                onChangeSegmentFilter(e.target.value as SegmentLabel | 'ALL');
                setPage(1);
              }}
              className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <option value="ALL">Semua Segmen ({formatNumber(segmentedCustomers.length)})</option>
              {mlMetadata.clusterProfiles.map((p) => (
                <option key={p.clusterId} value={p.segmentLabel}>
                  {p.segmentLabel} ({formatNumber(p.customerCount)})
                </option>
              ))}
            </select>

            <select
              aria-label="Jumlah baris per halaman"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <option value={25}>25 / halaman</option>
              <option value={50}>50 / halaman</option>
              <option value={100}>100 / halaman</option>
            </select>

            <button
              type="button"
              onClick={() =>
                exportSegmentedCustomersToCsv(
                  filteredAndSorted,
                  segmentFilter === 'ALL'
                    ? 'customerinsight_all_segments.csv'
                    : `customerinsight_${segmentFilter.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`
                )
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#111827] text-white text-xs sm:text-sm font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV ({formatNumber(filteredAndSorted.length)})</span>
            </button>
          </div>
        </div>

        {/* Segmented Quick Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              onChangeSegmentFilter('ALL');
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              segmentFilter === 'ALL'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-100 text-slate-600 hover:text-[#111827]'
            }`}
          >
            Semua
          </button>
          {mlMetadata.clusterProfiles.map((p) => {
            const active = segmentFilter === p.segmentLabel;
            return (
              <button
                key={p.clusterId}
                type="button"
                onClick={() => {
                  onChangeSegmentFilter(p.segmentLabel);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-[#111827]'
                }`}
              >
                {p.segmentLabel} · Cluster {p.clusterId} ({formatNumber(p.customerCount)})
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Segmentation Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('customerId')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>CustomerID</span>
                    {renderSortIcon('customerId')}
                  </button>
                </th>
                <th className="py-3 px-4 font-semibold">Negara</th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('recency')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>Recency</span>
                    {renderSortIcon('recency')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('frequency')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>Frequency</span>
                    {renderSortIcon('frequency')}
                  </button>
                </th>
                <th className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('monetary')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>Monetary</span>
                    {renderSortIcon('monetary')}
                  </button>
                </th>
                <th className="py-3 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort('cluster')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>Cluster</span>
                    {renderSortIcon('cluster')}
                  </button>
                </th>
                <th className="py-3 px-4 font-semibold">Segment Label</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Tidak ada pelanggan yang memenuhi kriteria pencarian atau filter.
                  </td>
                </tr>
              ) : (
                currentRows.map((row) => {
                  const style = getSegmentBadgeStyle(row.segmentLabel);
                  return (
                    <tr
                      key={row.customerId}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#2563EB]">
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(row.customerId)}
                          className="hover:underline cursor-pointer"
                        >
                          {row.customerId}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">{row.country}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#111827]">
                        {formatNumber(row.recency)} hari
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#111827]">
                        {formatNumber(row.frequency)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#111827]">
                        {formatCurrency(row.monetary)}
                      </td>
                      <td className="py-2.5 px-4 text-center font-mono tabular-nums text-slate-700">
                        {row.cluster}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
                        >
                          {row.segmentLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(row.customerId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-[#111827] cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Detail</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <span className="tabular-nums">
            Menampilkan {filteredAndSorted.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, filteredAndSorted.length)} dari{' '}
            {formatNumber(filteredAndSorted.length)} pelanggan
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(1)}
              className="px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Awal
            </button>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Sebelumnya
            </button>
            <span className="px-2 font-mono tabular-nums text-[#111827]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Berikutnya
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(totalPages)}
              className="px-2.5 py-1.5 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Akhir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
