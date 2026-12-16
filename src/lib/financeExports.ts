import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FinanceTransaction } from '../types';
import {
  computeFinanceMetrics,
  formatMzn,
  formatYmdDisplay,
  getFinanceCategoryLabel,
  getPaymentMethodLabel,
} from './financeUtils';

export interface GeneratedPdfResult {
  blobUrl: string;
  fileName: string;
  download: () => void;
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function exportTransactionsToExcel(
  transactions: FinanceTransaction[],
  reportTitle: string,
  fileNamePrefix: string,
  lang: 'pt' | 'en'
): void {
  const metrics = computeFinanceMetrics(transactions);

  const ledgerRows = transactions.map((tx) => ({
    [lang === 'en' ? 'Reference ID' : 'Ref. Transacção']: tx.referenceCode,
    [lang === 'en' ? 'Date' : 'Data']: tx.transactionDate,
    [lang === 'en' ? 'Type' : 'Tipo']:
      tx.type === 'income'
        ? lang === 'en'
          ? 'Income'
          : 'Receita'
        : lang === 'en'
          ? 'Expense'
          : 'Despesa',
    [lang === 'en' ? 'Category' : 'Categoria']: getFinanceCategoryLabel(tx.category, lang),
    [lang === 'en' ? 'Description' : 'Descrição']: tx.description,
    [lang === 'en' ? 'Income (MZN)' : 'Entrada (MZN)']: tx.type === 'income' ? tx.amountMzn : 0,
    [lang === 'en' ? 'Expense (MZN)' : 'Saída (MZN)']: tx.type === 'expense' ? tx.amountMzn : 0,
    [lang === 'en' ? 'Payment Method' : 'Método de Pagamento']: getPaymentMethodLabel(
      tx.paymentMethod,
      lang
    ),
    [lang === 'en' ? 'Contributor / Supplier' : 'Contribuinte / Fornecedor']:
      tx.type === 'income' ? tx.contributorName || '—' : tx.recipientSupplier || '—',
    [lang === 'en' ? 'Receipt Ref.' : 'N.º Recibo']: tx.receiptNumber || '—',
    [lang === 'en' ? 'Registered By' : 'Registado Por']: tx.createdByEmail,
    [lang === 'en' ? 'Status' : 'Estado']:
      tx.status === 'confirmed'
        ? lang === 'en'
          ? 'Confirmed'
          : 'Confirmada'
        : lang === 'en'
          ? 'Reversed'
          : 'Anulada',
  }));

  const summaryRows = [
    {
      [lang === 'en' ? 'Indicator' : 'Indicador']: reportTitle,
      [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)']: '',
    },
    {
      [lang === 'en' ? 'Indicator' : 'Indicador']:
        lang === 'en' ? 'Total Confirmed Income' : 'Total de Receitas Confirmadas',
      [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)']: metrics.totalIncomeMzn,
    },
    {
      [lang === 'en' ? 'Indicator' : 'Indicador']:
        lang === 'en' ? 'Total Tithes' : 'Total de Dízimos',
      [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)']: metrics.totalTithesMzn,
    },
    {
      [lang === 'en' ? 'Indicator' : 'Indicador']:
        lang === 'en' ? 'Total Offerings' : 'Total de Ofertas',
      [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)']: metrics.totalOfferingsMzn,
    },
    {
      [lang === 'en' ? 'Indicator' : 'Indicador']:
        lang === 'en' ? 'Total Donations' : 'Total de Doações',
      [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)']: metrics.totalDonationsMzn,
    },
    {
      [lang === 'en' ? 'Indicator' : 'Indicador']:
        lang === 'en' ? 'Total Confirmed Expenses' : 'Total de Despesas Confirmadas',
      [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)']: metrics.totalExpensesMzn,
    },
    {
      [lang === 'en' ? 'Indicator' : 'Indicador']:
        lang === 'en' ? 'Net Balance' : 'Saldo Líquido do Período',
      [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)']: metrics.currentBalanceMzn,
    },
  ];

  const monthlyRows = metrics.monthlySeries.map((m) => ({
    [lang === 'en' ? 'Month' : 'Mês']: m.monthKey,
    [lang === 'en' ? 'Income (MZN)' : 'Receitas (MZN)']: m.incomeMzn,
    [lang === 'en' ? 'Tithes (MZN)' : 'Dízimos (MZN)']: m.tithesMzn,
    [lang === 'en' ? 'Offerings (MZN)' : 'Ofertas (MZN)']: m.offeringsMzn,
    [lang === 'en' ? 'Expenses (MZN)' : 'Despesas (MZN)']: m.expensesMzn,
    [lang === 'en' ? 'Net (MZN)' : 'Saldo Mensal (MZN)']: m.netBalanceMzn,
  }));

  const wb = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  const wsLedger = XLSX.utils.json_to_sheet(
    ledgerRows.length > 0
      ? ledgerRows
      : [{ Info: lang === 'en' ? 'No transactions in period' : 'Sem transacções no período' }]
  );
  const wsMonthly = XLSX.utils.json_to_sheet(
    monthlyRows.length > 0
      ? monthlyRows
      : [{ Info: lang === 'en' ? 'No monthly data' : 'Sem dados mensais' }]
  );

  XLSX.utils.book_append_sheet(wb, wsSummary, lang === 'en' ? 'Summary' : 'Resumo');
  XLSX.utils.book_append_sheet(wb, wsLedger, lang === 'en' ? 'Transactions' : 'Transaccoes');
  XLSX.utils.book_append_sheet(wb, wsMonthly, lang === 'en' ? 'Monthly' : 'Mensal');

  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, `${fileNamePrefix}.xlsx`);
}

export function generateFinancialStatementPdf(options: {
  transactions: FinanceTransaction[];
  reportTitle: string;
  periodLabel: string;
  generatedByEmail: string;
  fileNamePrefix: string;
  lang: 'pt' | 'en';
}): GeneratedPdfResult {
  const { transactions, reportTitle, periodLabel, generatedByEmail, fileNamePrefix, lang } = options;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const metrics = computeFinanceMetrics(transactions);

  // Header
  doc.setFillColor(44, 27, 18); // espresso-900
  doc.rect(0, 0, 297, 28, 'F');
  doc.setTextColor(251, 249, 245);
  doc.setFontSize(16);
  doc.text('Ministério Reavivamento – Cura e Libertação', 14, 12);
  doc.setFontSize(10);
  doc.setTextColor(229, 209, 160);
  doc.text(`${reportTitle} · ${periodLabel}`, 14, 19);
  doc.setFontSize(8.5);
  doc.text(
    `${lang === 'en' ? 'Generated by' : 'Emitido por'}: ${generatedByEmail} · ${new Date().toLocaleString(
      lang === 'en' ? 'en-GB' : 'pt-MZ'
    )}`,
    14,
    24.5
  );

  // Summary strip
  autoTable(doc, {
    startY: 33,
    head: [
      [
        lang === 'en' ? 'Total Income' : 'Total Receitas',
        lang === 'en' ? 'Tithes' : 'Dízimos',
        lang === 'en' ? 'Offerings' : 'Ofertas',
        lang === 'en' ? 'Donations' : 'Doações',
        lang === 'en' ? 'Total Expenses' : 'Total Despesas',
        lang === 'en' ? 'Net Balance' : 'Saldo Líquido',
      ],
    ],
    body: [
      [
        formatMzn(metrics.totalIncomeMzn, lang),
        formatMzn(metrics.totalTithesMzn, lang),
        formatMzn(metrics.totalOfferingsMzn, lang),
        formatMzn(metrics.totalDonationsMzn, lang),
        formatMzn(metrics.totalExpensesMzn, lang),
        formatMzn(metrics.currentBalanceMzn, lang),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [184, 134, 11], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 9, fontStyle: 'bold', textColor: [44, 27, 18] },
  });

  const afterSummaryY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 55;

  const tableRows = transactions.map((tx) => [
    formatYmdDisplay(tx.transactionDate, lang),
    tx.referenceCode,
    getFinanceCategoryLabel(tx.category, lang),
    tx.description.slice(0, 60),
    tx.type === 'income' ? formatMzn(tx.amountMzn, lang) : '—',
    tx.type === 'expense' ? formatMzn(tx.amountMzn, lang) : '—',
    getPaymentMethodLabel(tx.paymentMethod, lang),
    tx.status === 'confirmed'
      ? lang === 'en'
        ? 'Confirmed'
        : 'Confirmada'
      : lang === 'en'
        ? 'Reversed'
        : 'Anulada',
  ]);

  autoTable(doc, {
    startY: afterSummaryY + 6,
    head: [
      [
        lang === 'en' ? 'Date' : 'Data',
        lang === 'en' ? 'Ref.' : 'Ref.',
        lang === 'en' ? 'Category' : 'Categoria',
        lang === 'en' ? 'Description' : 'Descrição',
        lang === 'en' ? 'Income' : 'Entrada',
        lang === 'en' ? 'Expense' : 'Saída',
        lang === 'en' ? 'Method' : 'Método',
        lang === 'en' ? 'Status' : 'Estado',
      ],
    ],
    body:
      tableRows.length > 0
        ? tableRows
        : [
            [
              '—',
              '—',
              '—',
              lang === 'en'
                ? 'No transactions found for the selected period.'
                : 'Nenhuma transacção encontrada para o período seleccionado.',
              '—',
              '—',
              '—',
              '—',
            ],
          ],
    theme: 'striped',
    headStyles: { fillColor: [44, 27, 18], textColor: [251, 249, 245], fontSize: 8 },
    bodyStyles: { fontSize: 7.8, textColor: [44, 27, 18] },
    alternateRowStyles: { fillColor: [251, 249, 245] },
  });

  const pdfBlob = doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);
  const fileName = `${fileNamePrefix}.pdf`;

  return {
    blobUrl,
    fileName,
    download: () => triggerBlobDownload(pdfBlob, fileName),
  };
}

export function generateTransactionVoucherPdf(
  tx: FinanceTransaction,
  lang: 'pt' | 'en'
): GeneratedPdfResult {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const isIncome = tx.type === 'income';
  const docTitle = isIncome
    ? lang === 'en'
      ? 'OFFICIAL INCOME RECEIPT'
      : 'RECIBO OFICIAL DE ENTRADA'
    : lang === 'en'
      ? 'CHURCH EXPENSE VOUCHER'
      : 'COMPROVATIVO DE DESPESA DA IGREJA';

  doc.setFillColor(44, 27, 18);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(251, 249, 245);
  doc.setFontSize(16);
  doc.text('Ministério Reavivamento – Cura e Libertação', 16, 14);
  doc.setFontSize(11);
  doc.setTextColor(229, 209, 160);
  doc.text(docTitle, 16, 23);
  doc.setFontSize(9);
  doc.text(`${lang === 'en' ? 'Reference' : 'Referência'}: ${tx.referenceCode}`, 16, 29.5);

  const statusText =
    tx.status === 'confirmed'
      ? lang === 'en'
        ? 'CONFIRMED'
        : 'CONFIRMADA'
      : lang === 'en'
        ? 'REVERSED / CANCELLED'
        : 'ANULADA / ESTORNADA';

  const rows: [string, string][] = [
    [lang === 'en' ? 'Transaction ID' : 'ID da Transacção', tx.referenceCode],
    [lang === 'en' ? 'Date' : 'Data da Transacção', formatYmdDisplay(tx.transactionDate, lang)],
    [lang === 'en' ? 'Category' : 'Categoria', getFinanceCategoryLabel(tx.category, lang)],
    [lang === 'en' ? 'Amount (MZN)' : 'Valor (MZN)', formatMzn(tx.amountMzn, lang)],
    [
      lang === 'en' ? 'Payment Method' : 'Método de Pagamento',
      getPaymentMethodLabel(tx.paymentMethod, lang),
    ],
    [lang === 'en' ? 'Description / Purpose' : 'Descrição / Finalidade', tx.description],
  ];

  if (isIncome && tx.contributorName) {
    rows.push([lang === 'en' ? 'Contributor' : 'Contribuinte', tx.contributorName]);
  }
  if (!isIncome && tx.recipientSupplier) {
    rows.push([lang === 'en' ? 'Recipient / Supplier' : 'Beneficiário / Fornecedor', tx.recipientSupplier]);
  }
  if (!isIncome && tx.reason) {
    rows.push([lang === 'en' ? 'Expense Justification' : 'Motivo da Despesa', tx.reason]);
  }
  if (tx.receiptNumber) {
    rows.push([lang === 'en' ? 'Receipt / Reference No.' : 'N.º de Recibo / Guia', tx.receiptNumber]);
  }
  rows.push([lang === 'en' ? 'Registered By' : 'Registado por', tx.createdByEmail]);
  rows.push([lang === 'en' ? 'Status' : 'Estado', statusText]);
  if (tx.status === 'reversed' && tx.reversalReason) {
    rows.push([lang === 'en' ? 'Reversal Reason' : 'Motivo da Anulação', tx.reversalReason]);
  }

  autoTable(doc, {
    startY: 42,
    body: rows,
    theme: 'grid',
    columnStyles: {
      0: { cellWidth: 62, fontStyle: 'bold', fillColor: [246, 241, 231], textColor: [44, 27, 18] },
      1: { cellWidth: 116, textColor: [44, 27, 18] },
    },
    styles: { fontSize: 10, cellPadding: 4 },
  });

  const endY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 150;

  doc.setFontSize(9);
  doc.setTextColor(93, 67, 52);
  doc.text(
    lang === 'en'
      ? 'Church Treasury Verification Signature: ____________________________________'
      : 'Assinatura / Verificação da Tesouraria: ____________________________________',
    16,
    endY + 24
  );

  doc.setFontSize(8);
  doc.text(
    `${lang === 'en' ? 'Document generated on' : 'Documento emitido em'} ${new Date().toLocaleString(
      lang === 'en' ? 'en-GB' : 'pt-MZ'
    )} · MZN (Metical de Moçambique)`,
    16,
    endY + 34
  );

  const pdfBlob = doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);
  const fileName = `${tx.referenceCode}_${isIncome ? 'recibo' : 'despesa'}.pdf`;

  return {
    blobUrl,
    fileName,
    download: () => triggerBlobDownload(pdfBlob, fileName),
  };
}
