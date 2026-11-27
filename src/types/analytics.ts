export type PageId =
  | 'overview'
  | 'dataset'
  | 'rfm'
  | 'segmentation'
  | 'customer-detail'
  | 'segments'
  | 'recommendations';

export type SegmentLabel =
  | 'Loyal High-Value Customers'
  | 'Regular / Medium Customers'
  | 'Dormant Customers';

export interface RawTransactionRow {
  rowIndex: number;
  InvoiceNo: string;
  StockCode: string;
  Description: string;
  Quantity: number | null;
  InvoiceDate: string;
  parsedTimestamp: number | null;
  UnitPrice: number | null;
  CustomerID: string;
  Country: string;
}

export interface CleanTransaction {
  InvoiceNo: string;
  StockCode: string;
  Description: string;
  Quantity: number;
  InvoiceDate: string;
  timestamp: number;
  UnitPrice: number;
  TotalAmount: number;
  CustomerID: string;
  Country: string;
}

export interface ColumnInspection {
  column: string;
  missingCount: number;
  missingPercentage: number;
  nonNullCount: number;
}

export interface DatasetInspection {
  fileName: string;
  fileSizeBytes: number;
  sheetName: string;
  totalRows: number;
  totalColumns: number;
  columnsFound: string[];
  missingRequiredColumns: string[];
  duplicateRowsCount: number;
  cancelledInvoicesCount: number;
  nonPositiveQuantityCount: number;
  nonPositivePriceCount: number;
  invalidDateCount: number;
  columnStats: ColumnInspection[];
  numericSummary: {
    quantityMin: number;
    quantityMax: number;
    quantityMean: number;
    unitPriceMin: number;
    unitPriceMax: number;
    unitPriceMean: number;
    uniqueInvoices: number;
    uniqueProducts: number;
    uniqueCountries: number;
    uniqueCustomersRaw: number;
    minDate: string | null;
    maxDate: string | null;
  };
}

export interface PreprocessingSummary {
  rawRowCount: number;
  afterDeduplication: number;
  removedDuplicates: number;
  afterDropMissingCustomer: number;
  removedMissingCustomer: number;
  afterRemoveCancellations: number;
  removedCancellations: number;
  afterPositiveQuantity: number;
  removedNonPositiveQuantity: number;
  afterPositivePrice: number;
  removedNonPositivePrice: number;
  afterValidDate: number;
  removedInvalidDates: number;
  finalCleanTransactions: number;
  uniqueCustomers: number;
  totalRevenue: number;
  referenceDateIso: string;
  processingTimeMs: number;
}

export interface NumericDistributionStats {
  min: number;
  q1: number;
  median: number;
  mean: number;
  q3: number;
  max: number;
  stdDev: number;
}

export interface RFMRecord {
  customerId: string;
  recency: number;
  frequency: number;
  monetary: number;
  transactionCount: number;
  lastPurchaseDate: string;
  firstPurchaseDate: string;
  country: string;
  avgOrderValue: number;
}

export interface SegmentedCustomer extends RFMRecord {
  cluster: number;
  segmentLabel: SegmentLabel;
  logFrequency: number;
  logMonetary: number;
  scaledRecency: number;
  scaledFrequency: number;
  scaledMonetary: number;
}

export interface ClusterMappingInfo {
  clusterId: number;
  segmentLabel: SegmentLabel;
  customerCount: number;
  percentage: number;
  engagementScore: number;
  meanRecency: number;
  meanFrequency: number;
  meanMonetary: number;
  medianRecency: number;
  medianFrequency: number;
  medianMonetary: number;
  totalRevenue: number;
  revenueShare: number;
  rationale: string;
}

export interface MLMetadata {
  engine: 'typescript-kmeans' | 'python-sklearn';
  engineDescription: string;
  pythonIntegrated: boolean;
  nClusters: number;
  randomState: number;
  nInit: number;
  inertia: number;
  silhouetteScore: number;
  iterations: number;
  scalerParams: {
    recencyMedian: number;
    recencyIqr: number;
    logFreqMedian: number;
    logFreqIqr: number;
    logMonetaryMedian: number;
    logMonetaryIqr: number;
  };
  clusterProfiles: ClusterMappingInfo[];
  executedAtIso: string;
}

export interface TopProductSummary {
  stockCode: string;
  description: string;
  totalQuantity: number;
  totalRevenue: number;
  orderCount: number;
}

export interface AnalyticsWorkspace {
  inspection: DatasetInspection;
  previewRows: RawTransactionRow[];
  preprocessing: PreprocessingSummary;
  cleanTransactions: CleanTransaction[];
  rfmRecords: RFMRecord[];
  rfmStats: {
    recency: NumericDistributionStats;
    frequency: NumericDistributionStats;
    monetary: NumericDistributionStats;
  };
  segmentedCustomers: SegmentedCustomer[];
  mlMetadata: MLMetadata;
  customerTransactionsIndex: Record<string, CleanTransaction[]>;
  segmentTopProducts: Record<SegmentLabel, TopProductSummary[]>;
}
