import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Play,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import type { AnalyticsWorkspace, DatasetInspection, RawTransactionRow } from '../types/analytics.ts';
import {
  formatDateShort,
  formatFileSize,
  formatNumber,
  formatPercentage,
} from '../utils/formatters.ts';

interface DatasetManagementPageProps {
  workspace: AnalyticsWorkspace | null;
  rawRows: RawTransactionRow[];
  inspection: DatasetInspection | null;
  isLoading: boolean;
  loadingMessage: string;
  onFileSelected: (file: File) => void;
  onRerunPreprocessing: () => void;
  onResetDataset: () => void;
}

export function DatasetManagementPage({
  workspace,
  rawRows,
  inspection,
  isLoading,
  loadingMessage,
  onFileSelected,
  onRerunPreprocessing,
  onResetDataset,
}: DatasetManagementPageProps) {
  const [previewSearch, setPreviewSearch] = useState('');
  const [previewPage, setPreviewPage] = useState(1);
  const pageSize = 25;

  const filteredPreview = useMemo(() => {
    const q = previewSearch.trim().toLowerCase();
    // Cap raw search scan reasonably while still searching full dataset cleanly
    if (!q) return rawRows.slice(0, 500);
    const matches: RawTransactionRow[] = [];
    for (let i = 0; i < rawRows.length && matches.length < 500; i++) {
      const r = rawRows[i];
      if (
        r.InvoiceNo.toLowerCase().includes(q) ||
        r.StockCode.toLowerCase().includes(q) ||
        r.Description.toLowerCase().includes(q) ||
        r.CustomerID.toLowerCase().includes(q) ||
        r.Country.toLowerCase().includes(q)
      ) {
        matches.push(r);
      }
    }
    return matches;
  }, [rawRows, previewSearch]);

  const totalPreviewPages = Math.max(1, Math.ceil(filteredPreview.length / pageSize));
  const currentPreviewSlice = filteredPreview.slice(
    (previewPage - 1) * pageSize,
    previewPage * pageSize
  );

  const prep = workspace?.preprocessing;

  return (
    <div className="space-y-6">
      {/* Upload & Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="h-10 w-10 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#111827]">
              {inspection ? inspection.fileName : 'Belum Ada Dataset Diunggah'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {inspection
                ? `Sheet "${inspection.sheetName}" · ${formatFileSize(inspection.fileSizeBytes)} · ${formatNumber(inspection.totalRows)} baris × ${inspection.totalColumns} kolom`
                : 'Unggah file Online Retail.xlsx (.xlsx, .xls, atau .csv) untuk memulai inspeksi data dan preprocessing.'}
            </p>
            {isLoading && loadingMessage && (
              <p className="mt-1.5 text-xs font-medium text-[#2563EB]">{loadingMessage}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer">
            <Upload className="h-4 w-4" />
            <span>{inspection ? 'Unggah File Baru' : 'Pilih File Excel'}</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              disabled={isLoading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelected(file);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>

          {inspection && (
            <>
              <button
                type="button"
                disabled={isLoading}
                onClick={onRerunPreprocessing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#111827] text-white text-xs sm:text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Play className="h-4 w-4" />
                <span>Jalankan Preprocessing Ulang</span>
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={onResetDataset}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </button>
            </>
          )}
        </div>
      </div>

      {inspection && (
        <>
          {/* Dataset Inspection Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Missing Values Breakdown */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-sm font-bold text-[#111827]">
                Pemeriksaan Missing Values & Kualitas Kolom
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-4">
                Audit kelengkapan 8 atribut dataset mentah sebelum pembersihan
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Kolom</th>
                      <th className="py-2 px-3 font-semibold text-right">Terisi</th>
                      <th className="py-2 px-3 font-semibold text-right">Missing</th>
                      <th className="py-2 pl-3 font-semibold text-right">% Missing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inspection.columnStats.map((col) => (
                      <tr key={col.column} className="hover:bg-slate-50">
                        <td className="py-2 pr-3 font-mono font-medium text-[#111827]">
                          {col.column}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                          {formatNumber(col.nonNullCount)}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono tabular-nums ${
                            col.missingCount > 0 ? 'text-amber-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {formatNumber(col.missingCount)}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-600">
                          {formatPercentage(col.missingPercentage, 2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Duplicate, Anomaly & Basic Statistics */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">
                  Pemeriksaan Duplikasi & Statistik Dasar Dataset
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Deteksi anomali transaksi dan ringkasan kuantitatif dataset mentah
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Baris Duplikat</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#111827]">
                    {formatNumber(inspection.duplicateRowsCount)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Transaksi Pembatalan (C)</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#111827]">
                    {formatNumber(inspection.cancelledInvoicesCount)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Quantity &le; 0</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#111827]">
                    {formatNumber(inspection.nonPositiveQuantityCount)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">UnitPrice &le; 0</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#111827]">
                    {formatNumber(inspection.nonPositivePriceCount)}
                  </div>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Invoice Unik / Produk Unik</dt>
                  <dd className="font-mono tabular-nums text-[#111827]">
                    {formatNumber(inspection.numericSummary.uniqueInvoices)} invoice ·{' '}
                    {formatNumber(inspection.numericSummary.uniqueProducts)} SKU
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Negara / CustomerID Mentah</dt>
                  <dd className="font-mono tabular-nums text-[#111827]">
                    {formatNumber(inspection.numericSummary.uniqueCountries)} negara ·{' '}
                    {formatNumber(inspection.numericSummary.uniqueCustomersRaw)} ID
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Statistik Quantity (Min / Mean / Max)</dt>
                  <dd className="font-mono tabular-nums text-[#111827]">
                    {formatNumber(inspection.numericSummary.quantityMin)} /{' '}
                    {inspection.numericSummary.quantityMean.toFixed(2)} /{' '}
                    {formatNumber(inspection.numericSummary.quantityMax)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Statistik UnitPrice (Min / Mean / Max)</dt>
                  <dd className="font-mono tabular-nums text-[#111827]">
                    {inspection.numericSummary.unitPriceMin.toFixed(2)} /{' '}
                    {inspection.numericSummary.unitPriceMean.toFixed(2)} /{' '}
                    {inspection.numericSummary.unitPriceMax.toFixed(2)}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-4">
                  <dt className="text-slate-500">Rentang Tanggal Transaksi</dt>
                  <dd className="font-mono tabular-nums text-[#111827]">
                    {formatDateShort(inspection.numericSummary.minDate)} –{' '}
                    {formatDateShort(inspection.numericSummary.maxDate)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Preprocessing Before vs After Summary */}
          {prep && (
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Ringkasan Sebelum & Sesudah Preprocessing (8 Tahap Penelitian)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Proses selesai dalam {prep.processingTimeMs} ms · Menghasilkan{' '}
                    {formatNumber(prep.finalCleanTransactions)} transaksi bersih dari{' '}
                    {formatNumber(prep.uniqueCustomers)} pelanggan unik
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#10B981]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Preprocessing & RFM Tervalidasi</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Tahap Preprocessing</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Baris Tersisa</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Baris Dihapus</th>
                      <th className="py-2.5 pl-4 font-semibold text-right">Retensi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2.5 pr-4 font-medium text-[#111827]">
                        0. Dataset Mentah (Sebelum Preprocessing)
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.rawRowCount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400">
                        0
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums">100.0%</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">1. Menghapus data duplikat</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterDeduplication)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedDuplicates)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterDeduplication / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">
                        2. Menghapus baris tanpa CustomerID
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterDropMissingCustomer)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedMissingCustomer)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterDropMissingCustomer / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">
                        3. Mengeluarkan transaksi pembatalan (InvoiceNo awalan &apos;C&apos;)
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterRemoveCancellations)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedCancellations)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterRemoveCancellations / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">
                        4. Mempertahankan Quantity &gt; 0
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterPositiveQuantity)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedNonPositiveQuantity)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterPositiveQuantity / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 text-slate-700">
                        5. Mempertahankan UnitPrice &gt; 0
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterPositivePrice)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedNonPositivePrice)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterPositivePrice / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr className="bg-emerald-50/50 font-semibold text-[#111827]">
                      <td className="py-2.5 pr-4">
                        6–8. Validasi Tanggal, TotalAmount & Agregasi CustomerID
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.finalCleanTransactions)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                        -{formatNumber(prep.removedInvalidDates)}
                      </td>
                      <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-[#10B981]">
                        {formatPercentage((prep.finalCleanTransactions / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Raw Dataset Preview Table */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#111827]">
                  Preview Dataset Mentah
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Menampilkan maksimal 500 baris hasil filter dari total {formatNumber(rawRows.length)} baris
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={previewSearch}
                  onChange={(e) => {
                    setPreviewSearch(e.target.value);
                    setPreviewPage(1);
                  }}
                  placeholder="Cari Invoice, SKU, CustomerID..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">#</th>
                    <th className="py-2.5 px-3 font-semibold">InvoiceNo</th>
                    <th className="py-2.5 px-3 font-semibold">StockCode</th>
                    <th className="py-2.5 px-3 font-semibold">Description</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Quantity</th>
                    <th className="py-2.5 px-3 font-semibold">InvoiceDate</th>
                    <th className="py-2.5 px-3 font-semibold text-right">UnitPrice</th>
                    <th className="py-2.5 px-3 font-semibold">CustomerID</th>
                    <th className="py-2.5 px-3 font-semibold">Country</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentPreviewSlice.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500">
                        <div className="inline-flex items-center gap-2">
                          <AlertCircle className="h-4 w-4" />
                          <span>Tidak ada baris yang cocok dengan pencarian Anda.</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    currentPreviewSlice.map((row) => (
                      <tr key={row.rowIndex} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-mono text-slate-400 tabular-nums">
                          {row.rowIndex}
                        </td>
                        <td className="py-2 px-3 font-mono text-[#111827]">
                          {row.InvoiceNo || <span className="text-amber-600">NULL</span>}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-700">{row.StockCode}</td>
                        <td className="py-2 px-3 text-slate-700 max-w-[220px] truncate">
                          {row.Description || <span className="text-amber-600">NULL</span>}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.Quantity ?? <span className="text-amber-600">NULL</span>}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {row.InvoiceDate ? row.InvoiceDate.slice(0, 16).replace('T', ' ') : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700">
                          {row.UnitPrice !== null ? row.UnitPrice.toFixed(2) : 'NULL'}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-700">
                          {row.CustomerID || <span className="text-amber-600">Missing</span>}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{row.Country}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="tabular-nums">
                Halaman {previewPage} dari {totalPreviewPages} ({formatNumber(filteredPreview.length)} baris pratinjau)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={previewPage >= totalPreviewPages}
                  onClick={() => setPreviewPage((p) => Math.min(totalPreviewPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
