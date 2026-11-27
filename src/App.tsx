import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { EmptyDatasetPrompt } from './components/common/EmptyDatasetPrompt.tsx';
import { Header } from './components/layout/Header.tsx';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { parseAndInspectExcelFile } from './dataProcessing/excelParser.ts';
import { runPreprocessingAndRFM } from './dataProcessing/preprocessor.ts';
import { CustomerDetailPage } from './pages/CustomerDetailPage.tsx';
import { DatasetManagementPage } from './pages/DatasetManagementPage.tsx';
import { MarketingRecommendationPage } from './pages/MarketingRecommendationPage.tsx';
import { OverviewPage } from './pages/OverviewPage.tsx';
import { RfmAnalysisPage } from './pages/RfmAnalysisPage.tsx';
import { SegmentAnalysisPage } from './pages/SegmentAnalysisPage.tsx';
import { SegmentationPage } from './pages/SegmentationPage.tsx';
import {
  computeTopProductsBySegment,
  fetchBackendHealth,
  runSegmentationViaApi,
} from './services/mlApiService.ts';
import type {
  AnalyticsWorkspace,
  DatasetInspection,
  PageId,
  RawTransactionRow,
  SegmentLabel,
} from './types/analytics.ts';
import { exportSegmentedCustomersToCsv } from './utils/formatters.ts';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rawRows, setRawRows] = useState<RawTransactionRow[]>([]);
  const [inspection, setInspection] = useState<DatasetInspection | null>(null);
  const [workspace, setWorkspace] = useState<AnalyticsWorkspace | null>(null);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [segmentFilter, setSegmentFilter] = useState<SegmentLabel | 'ALL'>('ALL');

  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [backendEngineLabel, setBackendEngineLabel] = useState('TypeScript K-Means');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetchBackendHealth().then((health) => {
      if (health.pythonReachable) {
        setBackendEngineLabel('Python Scikit-learn');
      } else {
        setBackendEngineLabel('TypeScript K-Means');
      }
    });
  }, []);

  const executePipelineFromRaw = async (
    rows: RawTransactionRow[],
    insp: DatasetInspection
  ) => {
    setLoadingMessage('Menjalankan preprocessing 8 tahap dan perhitungan RFM...');
    await new Promise((r) => setTimeout(r, 20));

    const prepResult = runPreprocessingAndRFM(rows);
    if (prepResult.rfmRecords.length < 3) {
      throw new Error(
        `Setelah preprocessing hanya tersisa ${prepResult.rfmRecords.length} pelanggan valid. Minimal 3 pelanggan diperlukan untuk K-Means Clustering (k=3).`
      );
    }

    setLoadingMessage('Menjalankan K-Means Clustering (log1p + RobustScaler + k=3, n_init=20)...');
    await new Promise((r) => setTimeout(r, 20));

    const { segmentedCustomers, mlMetadata } = await runSegmentationViaApi(prepResult.rfmRecords);
    const segmentTopProducts = computeTopProductsBySegment(
      segmentedCustomers,
      prepResult.customerTransactionsIndex
    );

    setBackendEngineLabel(
      mlMetadata.pythonIntegrated ? 'Python Scikit-learn' : 'TypeScript K-Means'
    );

    setWorkspace({
      inspection: insp,
      previewRows: rows.slice(0, 200),
      preprocessing: prepResult.preprocessing,
      cleanTransactions: prepResult.cleanTransactions,
      rfmRecords: prepResult.rfmRecords,
      rfmStats: prepResult.rfmStats,
      segmentedCustomers,
      mlMetadata,
      customerTransactionsIndex: prepResult.customerTransactionsIndex,
      segmentTopProducts,
    });

    setSelectedCustomerId(segmentedCustomers[0]?.customerId ?? null);
    setSegmentFilter('ALL');
  };

  const handleFileSelected = async (file: File) => {
    setErrorMessage(null);
    setIsLoading(true);
    setLoadingMessage(`Memuat ${file.name}...`);

    try {
      const { rawRows: parsedRows, inspection: insp } = await parseAndInspectExcelFile(
        file,
        (msg) => setLoadingMessage(msg)
      );
      setRawRows(parsedRows);
      setInspection(insp);

      await executePipelineFromRaw(parsedRows, insp);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses file dataset.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleRerunPreprocessing = async () => {
    if (!inspection || rawRows.length === 0) return;
    setErrorMessage(null);
    setIsLoading(true);
    try {
      await executePipelineFromRaw(rawRows, inspection);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menjalankan preprocessing ulang.'
      );
    } finally {
      setIsLoading(false);
      setLoadingMessage('');
    }
  };

  const handleResetDataset = () => {
    setRawRows([]);
    setInspection(null);
    setWorkspace(null);
    setSelectedCustomerId(null);
    setSegmentFilter('ALL');
    setErrorMessage(null);
    setActivePage('overview');
  };

  const handleNavigate = (page: PageId, nextSegmentFilter?: SegmentLabel | 'ALL') => {
    if (nextSegmentFilter) {
      setSegmentFilter(nextSegmentFilter);
    }
    setActivePage(page);
  };

  const handleSelectCustomer = (customerId: string) => {
    setSelectedCustomerId(customerId);
    setActivePage('customer-detail');
  };

  const handleExportCsv = () => {
    if (!workspace) return;
    exportSegmentedCustomersToCsv(
      workspace.segmentedCustomers,
      'customerinsight_segmentation_results.csv'
    );
  };

  const renderMainContent = () => {
    if (activePage === 'dataset') {
      return (
        <DatasetManagementPage
          workspace={workspace}
          rawRows={rawRows}
          inspection={inspection}
          isLoading={isLoading}
          loadingMessage={loadingMessage}
          onFileSelected={handleFileSelected}
          onRerunPreprocessing={handleRerunPreprocessing}
          onResetDataset={handleResetDataset}
        />
      );
    }

    if (!workspace) {
      const pageTitles: Record<PageId, string> = {
        overview: 'Dashboard Overview',
        dataset: 'Dataset Management',
        rfm: 'RFM Analysis',
        segmentation: 'Customer Segmentation',
        'customer-detail': 'Customer Detail',
        segments: 'Segment Analysis',
        recommendations: 'Marketing Recommendation',
      };
      return (
        <EmptyDatasetPrompt
          pageName={pageTitles[activePage]}
          onFileSelected={handleFileSelected}
          onGoToDatasetPage={() => setActivePage('dataset')}
          isLoading={isLoading}
        />
      );
    }

    switch (activePage) {
      case 'overview':
        return <OverviewPage workspace={workspace} onNavigate={handleNavigate} />;
      case 'rfm':
        return (
          <RfmAnalysisPage
            workspace={workspace}
            onSelectCustomer={handleSelectCustomer}
          />
        );
      case 'segmentation':
        return (
          <SegmentationPage
            workspace={workspace}
            segmentFilter={segmentFilter}
            onChangeSegmentFilter={setSegmentFilter}
            onSelectCustomer={handleSelectCustomer}
          />
        );
      case 'customer-detail':
        return (
          <CustomerDetailPage
            workspace={workspace}
            selectedCustomerId={selectedCustomerId}
            onSelectCustomer={setSelectedCustomerId}
            onBackToSegmentation={() => setActivePage('segmentation')}
          />
        );
      case 'segments':
        return (
          <SegmentAnalysisPage
            workspace={workspace}
            onViewSegmentCustomers={(label) => {
              setSegmentFilter(label);
              setActivePage('segmentation');
            }}
          />
        );
      case 'recommendations':
        return (
          <MarketingRecommendationPage
            workspace={workspace}
            onViewSegmentCustomers={(label) => {
              setSegmentFilter(label);
              setActivePage('segmentation');
            }}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F3F4F6] text-[#111827]">
      {/* Hidden global file input triggered by Header Upload button */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
        className="sr-only"
      />

      <Sidebar
        activePage={activePage}
        onNavigate={(page) => handleNavigate(page)}
        hasData={Boolean(workspace)}
        fileName={inspection?.fileName ?? null}
        engineLabel={backendEngineLabel}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          activePage={activePage}
          hasData={Boolean(workspace)}
          customerCount={workspace?.preprocessing.uniqueCustomers ?? 0}
          transactionCount={workspace?.preprocessing.finalCleanTransactions ?? 0}
          selectedCustomerId={selectedCustomerId}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onTriggerUpload={() => fileInputRef.current?.click()}
          onExportCsv={handleExportCsv}
          onResetDataset={handleResetDataset}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto space-y-5">
          {isLoading && (
            <div className="bg-white border border-blue-200 rounded-xl px-4 py-3.5 flex items-center gap-3 text-sm text-[#111827]">
              <Loader2 className="h-4 w-4 text-[#2563EB] animate-spin shrink-0" />
              <span className="font-medium">{loadingMessage || 'Memproses dataset...'}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-xl px-4 py-3.5 flex items-start justify-between gap-3 text-xs sm:text-sm text-red-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-xs font-medium text-red-700 hover:underline shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {renderMainContent()}
        </main>
      </div>
    </div>
  );
}
