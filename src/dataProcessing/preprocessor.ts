import type {
  CleanTransaction,
  NumericDistributionStats,
  PreprocessingSummary,
  RawTransactionRow,
  RFMRecord,
} from '../types/analytics.ts';
import { computeDistributionStats } from '../utils/formatters.ts';

// Research reference date: 10 Desember 2011
export const RFM_REFERENCE_DATE = new Date(Date.UTC(2011, 11, 10, 0, 0, 0));
const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function runPreprocessingAndRFM(rawRows: RawTransactionRow[]): {
  preprocessing: PreprocessingSummary;
  cleanTransactions: CleanTransaction[];
  rfmRecords: RFMRecord[];
  rfmStats: {
    recency: NumericDistributionStats;
    frequency: NumericDistributionStats;
    monetary: NumericDistributionStats;
  };
  customerTransactionsIndex: Record<string, CleanTransaction[]>;
} {
  const startMs = performance.now();
  const rawRowCount = rawRows.length;

  // Step 1: Remove duplicate rows
  const seen = new Set<string>();
  const deduped: RawTransactionRow[] = [];
  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i];
    const fp = `${r.InvoiceNo}\u0001${r.StockCode}\u0001${r.Description}\u0001${r.Quantity ?? ''}\u0001${r.InvoiceDate}\u0001${r.UnitPrice ?? ''}\u0001${r.CustomerID}\u0001${r.Country}`;
    if (!seen.has(fp)) {
      seen.add(fp);
      deduped.push(r);
    }
  }
  const afterDeduplication = deduped.length;
  const removedDuplicates = rawRowCount - afterDeduplication;

  // Step 2: Drop rows missing CustomerID
  const withCustomer: RawTransactionRow[] = [];
  for (let i = 0; i < deduped.length; i++) {
    if (deduped[i].CustomerID !== '') {
      withCustomer.push(deduped[i]);
    }
  }
  const afterDropMissingCustomer = withCustomer.length;
  const removedMissingCustomer = afterDeduplication - afterDropMissingCustomer;

  // Step 3: Exclude cancellation transactions (InvoiceNo starts with 'C')
  const nonCancelled: RawTransactionRow[] = [];
  for (let i = 0; i < withCustomer.length; i++) {
    const inv = withCustomer[i].InvoiceNo.toUpperCase();
    if (inv !== '' && !inv.startsWith('C')) {
      nonCancelled.push(withCustomer[i]);
    }
  }
  const afterRemoveCancellations = nonCancelled.length;
  const removedCancellations = afterDropMissingCustomer - afterRemoveCancellations;

  // Step 4: Keep Quantity > 0
  const positiveQty: RawTransactionRow[] = [];
  for (let i = 0; i < nonCancelled.length; i++) {
    const q = nonCancelled[i].Quantity;
    if (q !== null && q > 0) {
      positiveQty.push(nonCancelled[i]);
    }
  }
  const afterPositiveQuantity = positiveQty.length;
  const removedNonPositiveQuantity = afterRemoveCancellations - afterPositiveQuantity;

  // Step 5: Keep UnitPrice > 0
  const positivePrice: RawTransactionRow[] = [];
  for (let i = 0; i < positiveQty.length; i++) {
    const p = positiveQty[i].UnitPrice;
    if (p !== null && p > 0) {
      positivePrice.push(positiveQty[i]);
    }
  }
  const afterPositivePrice = positivePrice.length;
  const removedNonPositivePrice = afterPositiveQuantity - afterPositivePrice;

  // Step 6 & 7: Parse InvoiceDate & compute TotalAmount = Quantity * UnitPrice
  const cleanTransactions: CleanTransaction[] = [];
  for (let i = 0; i < positivePrice.length; i++) {
    const r = positivePrice[i];
    if (r.parsedTimestamp === null) continue;
    const qty = r.Quantity as number;
    const price = r.UnitPrice as number;
    cleanTransactions.push({
      InvoiceNo: r.InvoiceNo,
      StockCode: r.StockCode,
      Description: r.Description || '(Tanpa Deskripsi)',
      Quantity: qty,
      InvoiceDate: new Date(r.parsedTimestamp).toISOString(),
      timestamp: r.parsedTimestamp,
      UnitPrice: price,
      TotalAmount: qty * price,
      CustomerID: r.CustomerID,
      Country: r.Country || 'Unknown',
    });
  }
  const afterValidDate = cleanTransactions.length;
  const removedInvalidDates = afterPositivePrice - afterValidDate;

  // Step 8: Group transactions by CustomerID and compute RFM
  interface CustomerBucket {
    invoices: Set<string>;
    monetary: number;
    transactionCount: number;
    maxTs: number;
    minTs: number;
    countryCounts: Map<string, number>;
    transactions: CleanTransaction[];
  }

  const customerMap = new Map<string, CustomerBucket>();
  let totalRevenue = 0;

  for (let i = 0; i < cleanTransactions.length; i++) {
    const tx = cleanTransactions[i];
    totalRevenue += tx.TotalAmount;

    let bucket = customerMap.get(tx.CustomerID);
    if (!bucket) {
      bucket = {
        invoices: new Set<string>(),
        monetary: 0,
        transactionCount: 0,
        maxTs: tx.timestamp,
        minTs: tx.timestamp,
        countryCounts: new Map<string, number>(),
        transactions: [],
      };
      customerMap.set(tx.CustomerID, bucket);
    }

    bucket.invoices.add(tx.InvoiceNo);
    bucket.monetary += tx.TotalAmount;
    bucket.transactionCount += 1;
    if (tx.timestamp > bucket.maxTs) bucket.maxTs = tx.timestamp;
    if (tx.timestamp < bucket.minTs) bucket.minTs = tx.timestamp;
    bucket.countryCounts.set(tx.Country, (bucket.countryCounts.get(tx.Country) || 0) + 1);
    bucket.transactions.push(tx);
  }

  const refDateMidnightUtc = RFM_REFERENCE_DATE.getTime();
  const rfmRecords: RFMRecord[] = [];
  const customerTransactionsIndex: Record<string, CleanTransaction[]> = {};

  for (const [customerId, bucket] of customerMap.entries()) {
    // Normalize last purchase timestamp to UTC midnight day for exact calendar-day Recency matching pandas (ref - max_date).days
    const lastDateObj = new Date(bucket.maxTs);
    const lastMidnightUtc = Date.UTC(
      lastDateObj.getUTCFullYear(),
      lastDateObj.getUTCMonth(),
      lastDateObj.getUTCDate()
    );
    const rawRecencyDays = Math.floor((refDateMidnightUtc - lastMidnightUtc) / MS_PER_DAY);
    const recency = Math.max(0, rawRecencyDays);
    const frequency = bucket.invoices.size;
    const monetary = Number(bucket.monetary.toFixed(2));

    // Most frequent country for this customer
    let primaryCountry = 'Unknown';
    let bestCountryCount = -1;
    for (const [country, count] of bucket.countryCounts.entries()) {
      if (count > bestCountryCount) {
        bestCountryCount = count;
        primaryCountry = country;
      }
    }

    bucket.transactions.sort((a, b) => b.timestamp - a.timestamp);
    customerTransactionsIndex[customerId] = bucket.transactions;

    rfmRecords.push({
      customerId,
      recency,
      frequency,
      monetary,
      transactionCount: bucket.transactionCount,
      lastPurchaseDate: new Date(bucket.maxTs).toISOString(),
      firstPurchaseDate: new Date(bucket.minTs).toISOString(),
      country: primaryCountry,
      avgOrderValue: frequency > 0 ? monetary / frequency : 0,
    });
  }

  // Sort RFM records deterministically by CustomerID
  rfmRecords.sort((a, b) => a.customerId.localeCompare(b.customerId, undefined, { numeric: true }));

  const rfmStats = {
    recency: computeDistributionStats(rfmRecords.map((r) => r.recency)),
    frequency: computeDistributionStats(rfmRecords.map((r) => r.frequency)),
    monetary: computeDistributionStats(rfmRecords.map((r) => r.monetary)),
  };

  const endMs = performance.now();

  const preprocessing: PreprocessingSummary = {
    rawRowCount,
    afterDeduplication,
    removedDuplicates,
    afterDropMissingCustomer,
    removedMissingCustomer,
    afterRemoveCancellations,
    removedCancellations,
    afterPositiveQuantity,
    removedNonPositiveQuantity,
    afterPositivePrice,
    removedNonPositivePrice,
    afterValidDate,
    removedInvalidDates,
    finalCleanTransactions: cleanTransactions.length,
    uniqueCustomers: rfmRecords.length,
    totalRevenue,
    referenceDateIso: RFM_REFERENCE_DATE.toISOString(),
    processingTimeMs: Math.round(endMs - startMs),
  };

  return {
    preprocessing,
    cleanTransactions,
    rfmRecords,
    rfmStats,
    customerTransactionsIndex,
  };
}
