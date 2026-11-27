import { useState, type DragEvent } from 'react';
import { FileSpreadsheet, Upload, CheckCircle2, ArrowRight } from 'lucide-react';

interface EmptyDatasetPromptProps {
  pageName?: string;
  onFileSelected: (file: File) => void;
  onGoToDatasetPage?: () => void;
  isLoading: boolean;
}

const REQUIRED_COLS = [
  'InvoiceNo',
  'StockCode',
  'Description',
  'Quantity',
  'InvoiceDate',
  'UnitPrice',
  'CustomerID',
  'Country',
];

export function EmptyDatasetPrompt({
  pageName,
  onFileSelected,
  onGoToDatasetPage,
  isLoading,
}: EmptyDatasetPromptProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="max-w-2xl">
          <div className="text-xs font-medium text-[#2563EB]">
            Dataset Belum Diunggah{pageName ? ` · ${pageName}` : ''}
          </div>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#111827] [text-wrap:balance]">
            Unggah Dataset Online Retail.xlsx untuk Memulai Analisis RFM & K-Means
          </h2>
          <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
            CustomerInsight tidak menggunakan data dummy untuk hasil analisis. Unggah file transaksi
            e-commerce Anda dalam format Excel (<span className="font-mono text-slate-800">.xlsx</span> /{' '}
            <span className="font-mono text-slate-800">.xls</span>) atau CSV untuk menjalankan
            preprocessing 8 tahap, perhitungan RFM (acuan 10 Desember 2011), serta clustering K-Means
            (<span className="font-mono text-slate-800">k=3</span>).
          </p>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`mt-6 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? 'border-[#2563EB] bg-blue-50/60'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
          }`}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-slate-200 text-[#2563EB]">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <div className="mt-4 text-sm font-semibold text-[#111827]">
            Tarik dan lepaskan file Online Retail.xlsx di sini
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Mendukung file Excel (.xlsx, .xls) dan .csv dengan 8 atribut standar transaksi ritel
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer">
              <Upload className="h-4 w-4" />
              <span>{isLoading ? 'Memproses Dataset...' : 'Pilih File Excel'}</span>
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
            {onGoToDatasetPage && (
              <button
                type="button"
                onClick={onGoToDatasetPage}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>Buka Dataset Management</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Required Columns & Pipeline Summary */}
        <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-xs font-semibold text-slate-700">
              Atribut Wajib dalam Dataset
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs text-slate-600 font-mono">
              {REQUIRED_COLS.map((col) => (
                <div key={col} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
                  <span>{col}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-slate-700">
              Alur Pemrosesan Penelitian
            </h3>
            <ol className="mt-2.5 space-y-1.5 text-xs text-slate-600">
              <li>1. Deduplikasi, filter CustomerID valid, hapus retur (C), Quantity & UnitPrice &gt; 0.</li>
              <li>2. Hitung TotalAmount = Quantity × UnitPrice dan agregasi per CustomerID.</li>
              <li>3. Hitung Recency (acuan 10 Des 2011), Frequency, dan Monetary.</li>
              <li>4. Transformasi log1p(F, M), RobustScaler, dan K-Means (k=3, seed=42, n_init=20).</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
