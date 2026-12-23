import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  FilterX,
  History,
  Landmark,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useChurchStore } from '../store';
import { TranslatedText, useTranslationEngine } from '../lib/translationProvider';
import {
  ExpenseCategory,
  FinanceAuditLog,
  FinanceCategory,
  FinanceTransaction,
  FinanceTransactionType,
  FinanceTransparencySettings,
  IncomeCategory,
  PaymentMethod,
} from '../types';
import {
  computeFinanceMetrics,
  DEFAULT_TRANSPARENCY_SETTINGS,
  EXPENSE_CATEGORIES,
  formatMonthKeyLabel,
  formatMzn,
  formatYmdDisplay,
  getFinanceCategoryLabel,
  getPaymentMethodLabel,
  getQuarterRange,
  getTodayYmd,
  getWeekRangeFromYmd,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from '../lib/financeUtils';
import {
  exportTransactionsToExcel,
  GeneratedPdfResult,
  generateFinancialStatementPdf,
  generateTransactionVoucherPdf,
} from '../lib/financeExports';
import {
  deleteFinanceAttachment,
  resolveFinanceAttachmentUrl,
  uploadFinanceReceiptFile,
} from '../lib/firebase';
import {
  ExpenseCategoryDonutChart,
  InteractiveDualBarChart,
  InteractiveLineBarChart,
  mapMonthlySeriesForCharts,
  mapYearlySeriesForCharts,
} from './FinanceCharts';
import {
  downloadFileCrossPlatform,
  sanitizeDownloadFilename,
  useIsMobileBrowser,
} from '../lib/downloadUtils';
import { cn } from '../lib/utils';

type FinanceSubTab =
  | 'overview'
  | 'income'
  | 'expenses'
  | 'ledger'
  | 'charts'
  | 'reports'
  | 'transparency';

type ReportType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'annual'
  | 'income'
  | 'expense'
  | 'complete';

interface TransactionFormState {
  id?: string;
  type: FinanceTransactionType;
  transactionDate: string;
  category: FinanceCategory;
  amount: string;
  paymentMethod: PaymentMethod;
  description: string;
  reason: string;
  contributorName: string;
  recipientSupplier: string;
  receiptNumber: string;
  attachmentUrl: string;
  attachmentStoragePath: string;
  attachmentFileName: string;
  attachmentContentType: string;
}

function makeEmptyForm(type: FinanceTransactionType): TransactionFormState {
  return {
    type,
    transactionDate: getTodayYmd(),
    category: type === 'income' ? 'tithe' : 'utilities',
    amount: '',
    paymentMethod: 'cash',
    description: '',
    reason: '',
    contributorName: '',
    recipientSupplier: '',
    receiptNumber: '',
    attachmentUrl: '',
    attachmentStoragePath: '',
    attachmentFileName: '',
    attachmentContentType: '',
  };
}

export const AdminFinanceManager: React.FC = () => {
  const { t } = useTranslation();
  const { lang } = useTranslationEngine();
  const isMobileBrowser = useIsMobileBrowser();

  const {
    financeTransactions,
    publicFinanceSummary,
    createFinanceTransaction,
    updateFinanceTransaction,
    reverseFinanceTransaction,
    fetchTransactionAuditLogs,
    saveFinanceTransparencySettings,
  } = useChurchStore();
  const actorLabel = t('admin.sharedAdminLabel', lang === 'en' ? 'Administration' : 'Administração');

  const [subTab, setSubTab] = useState<FinanceSubTab>('overview');
  const [formState, setFormState] = useState<TransactionFormState | null>(null);
  const [savingTx, setSavingTx] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachmentProgress, setAttachmentProgress] = useState(0);

  // Quick status filter inside income/expense tabs
  const [incomeStatusFilter, setIncomeStatusFilter] = useState<'all' | 'confirmed' | 'reversed'>('all');
  const [expenseStatusFilter, setExpenseStatusFilter] = useState<'all' | 'confirmed' | 'reversed'>('all');

  // Ledger filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterType, setFilterType] = useState<'all' | FinanceTransactionType>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | FinanceCategory>('all');
  const [filterMethod, setFilterMethod] = useState<'all' | PaymentMethod>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'confirmed' | 'reversed'>('all');

  // Reports state
  const today = getTodayYmd();
  const [reportType, setReportType] = useState<ReportType>('monthly');
  const [reportDate, setReportDate] = useState(today);
  const [reportMonth, setReportMonth] = useState(today.slice(0, 7));
  const [reportYear, setReportYear] = useState(today.slice(0, 4));
  const [reportQuarter, setReportQuarter] = useState<1 | 2 | 3 | 4>(
    (Math.floor(new Date().getMonth() / 3) + 1) as 1 | 2 | 3 | 4
  );

  // Modals: Audit details, Reversal, PDF Preview, Attachment Viewer
  const [detailTx, setDetailTx] = useState<FinanceTransaction | null>(null);
  const [auditLogs, setAuditLogs] = useState<FinanceAuditLog[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const [reverseTarget, setReverseTarget] = useState<FinanceTransaction | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reversing, setReversing] = useState(false);

  const [pdfPreview, setPdfPreview] = useState<GeneratedPdfResult | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<{
    url: string;
    fileName: string;
    contentType: string;
  } | null>(null);

  // Transparency settings draft
  const [transparencyDraft, setTransparencyDraft] = useState<FinanceTransparencySettings>(
    DEFAULT_TRANSPARENCY_SETTINGS
  );
  const [savingTransparency, setSavingTransparency] = useState(false);

  useEffect(() => {
    if (publicFinanceSummary) {
      setTransparencyDraft({
        isPublished: publicFinanceSummary.isPublished,
        showIncome: publicFinanceSummary.showIncome,
        showExpenses: publicFinanceSummary.showExpenses,
        showBalance: publicFinanceSummary.showBalance,
        showTithesOfferings: publicFinanceSummary.showTithesOfferings,
        showMonthlyCharts: publicFinanceSummary.showMonthlyCharts,
        transparencyNotePt: publicFinanceSummary.transparencyNotePt || '',
        transparencyNoteEn: publicFinanceSummary.transparencyNoteEn || '',
      });
    }
  }, [publicFinanceSummary]);

  useEffect(() => {
    return () => {
      if (pdfPreview?.blobUrl) {
        URL.revokeObjectURL(pdfPreview.blobUrl);
      }
    };
  }, [pdfPreview]);

  const metrics = useMemo(() => computeFinanceMetrics(financeTransactions), [financeTransactions]);
  const monthlyChartData = useMemo(
    () => mapMonthlySeriesForCharts(metrics.monthlySeries, lang),
    [metrics.monthlySeries, lang]
  );
  const yearlyChartData = useMemo(
    () => mapYearlySeriesForCharts(metrics.yearlySeries, lang),
    [metrics.yearlySeries, lang]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const tx of financeTransactions) {
      if (/^\d{4}-\d{2}/.test(tx.transactionDate)) {
        set.add(tx.transactionDate.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [financeTransactions]);

  const availableYears = useMemo(() => {
    const set = new Set<string>([today.slice(0, 4)]);
    for (const tx of financeTransactions) {
      if (/^\d{4}/.test(tx.transactionDate)) {
        set.add(tx.transactionDate.slice(0, 4));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [financeTransactions, today]);

  const incomeTransactions = useMemo(
    () =>
      financeTransactions.filter(
        (tx) =>
          tx.type === 'income' &&
          (incomeStatusFilter === 'all' || tx.status === incomeStatusFilter)
      ),
    [financeTransactions, incomeStatusFilter]
  );

  const expenseTransactions = useMemo(
    () =>
      financeTransactions.filter(
        (tx) =>
          tx.type === 'expense' &&
          (expenseStatusFilter === 'all' || tx.status === expenseStatusFilter)
      ),
    [financeTransactions, expenseStatusFilter]
  );

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return financeTransactions.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterCategory !== 'all' && tx.category !== filterCategory) return false;
      if (filterMethod !== 'all' && tx.paymentMethod !== filterMethod) return false;
      if (filterStatus !== 'all' && tx.status !== filterStatus) return false;
      if (filterMonth !== 'all' && !tx.transactionDate.startsWith(filterMonth)) return false;
      if (filterYear !== 'all' && !tx.transactionDate.startsWith(filterYear)) return false;
      if (filterFrom && tx.transactionDate < filterFrom) return false;
      if (filterTo && tx.transactionDate > filterTo) return false;
      if (q) {
        const hay = [
          tx.referenceCode,
          tx.description,
          tx.contributorName || '',
          tx.recipientSupplier || '',
          tx.receiptNumber || '',
          tx.createdByEmail,
          getFinanceCategoryLabel(tx.category, lang),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    financeTransactions,
    searchQuery,
    filterType,
    filterCategory,
    filterMethod,
    filterStatus,
    filterMonth,
    filterYear,
    filterFrom,
    filterTo,
    lang,
  ]);

  const filteredMetrics = useMemo(() => computeFinanceMetrics(filteredLedger), [filteredLedger]);

  // Report filtered data & period label
  const reportResult = useMemo(() => {
    let list = [...financeTransactions];
    let periodLabel = '';
    let title = '';

    if (reportType === 'daily') {
      list = list.filter((tx) => tx.transactionDate === reportDate);
      periodLabel = formatYmdDisplay(reportDate, lang);
      title = t('finance.reports.daily');
    } else if (reportType === 'weekly') {
      const range = getWeekRangeFromYmd(reportDate);
      list = list.filter(
        (tx) => tx.transactionDate >= range.start && tx.transactionDate <= range.end
      );
      periodLabel = `${formatYmdDisplay(range.start, lang)} — ${formatYmdDisplay(range.end, lang)}`;
      title = t('finance.reports.weekly');
    } else if (reportType === 'monthly') {
      list = list.filter((tx) => tx.transactionDate.startsWith(reportMonth));
      periodLabel = formatMonthKeyLabel(reportMonth, lang);
      title = t('finance.reports.monthly');
    } else if (reportType === 'quarterly') {
      const range = getQuarterRange(Number(reportYear) || new Date().getFullYear(), reportQuarter);
      list = list.filter(
        (tx) => tx.transactionDate >= range.start && tx.transactionDate <= range.end
      );
      periodLabel = `Q${reportQuarter} ${reportYear}`;
      title = t('finance.reports.quarterly');
    } else if (reportType === 'annual') {
      list = list.filter((tx) => tx.transactionDate.startsWith(reportYear));
      periodLabel = reportYear;
      title = t('finance.reports.annual');
    } else if (reportType === 'income') {
      list = list.filter((tx) => tx.type === 'income');
      periodLabel = reportYear === 'all' ? (lang === 'en' ? 'All Records' : 'Todo o Histórico') : reportYear;
      if (reportYear !== 'all') {
        list = list.filter((tx) => tx.transactionDate.startsWith(reportYear));
      }
      title = t('finance.reports.incomeOnly');
    } else if (reportType === 'expense') {
      list = list.filter((tx) => tx.type === 'expense');
      periodLabel = reportYear === 'all' ? (lang === 'en' ? 'All Records' : 'Todo o Histórico') : reportYear;
      if (reportYear !== 'all') {
        list = list.filter((tx) => tx.transactionDate.startsWith(reportYear));
      }
      title = t('finance.reports.expenseOnly');
    } else {
      periodLabel = lang === 'en' ? 'Complete Cumulative Ledger' : 'Histórico Financeiro Completo';
      title = t('finance.reports.complete');
    }

    return {
      transactions: list,
      metrics: computeFinanceMetrics(list),
      title,
      periodLabel,
    };
  }, [financeTransactions, reportType, reportDate, reportMonth, reportYear, reportQuarter, lang, t]);

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[13px] sm:text-sm text-[#243B32] dark:text-[#F4F8F5] focus:outline-none focus:bg-white dark:focus:bg-[#193328] focus:border-[#075B46] dark:focus:border-[#D6B34A] min-h-[36px]';
  const labelClass = 'block text-xs font-bold uppercase tracking-wider text-[#243B32] mb-1';

  const openNewForm = (type: FinanceTransactionType) => {
    setFormState(makeEmptyForm(type));
    setSubTab(type === 'income' ? 'income' : 'expenses');
  };

  const openEditForm = (tx: FinanceTransaction) => {
    if (tx.status !== 'confirmed') return;
    setFormState({
      id: tx.id,
      type: tx.type,
      transactionDate: tx.transactionDate,
      category: tx.category,
      amount: String(tx.amountMzn),
      paymentMethod: tx.paymentMethod,
      description: tx.description,
      reason: tx.reason || '',
      contributorName: tx.contributorName || '',
      recipientSupplier: tx.recipientSupplier || '',
      receiptNumber: tx.receiptNumber || '',
      attachmentUrl: tx.attachmentUrl || '',
      attachmentStoragePath: tx.attachmentStoragePath || '',
      attachmentFileName: tx.attachmentFileName || '',
      attachmentContentType: tx.attachmentContentType || '',
    });
    setSubTab(tx.type === 'income' ? 'income' : 'expenses');
  };

  const handleAttachmentUpload = async (file: File | undefined) => {
    if (!file || !formState) return;
    setUploadingAttachment(true);
    setAttachmentProgress(0);
    try {
      const uploaded = await uploadFinanceReceiptFile(file, (pct) => setAttachmentProgress(pct));
      setFormState((prev) =>
        prev
          ? {
              ...prev,
              attachmentUrl: uploaded.url,
              attachmentStoragePath: uploaded.storagePath,
              attachmentFileName: uploaded.fileName,
              attachmentContentType: uploaded.contentType,
            }
          : prev
      );
      toast.success(t('admin.savedSuccess'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('too-large')) {
        toast.error(
          lang === 'en'
            ? 'Attachment exceeds the 12 MB size limit.'
            : 'O comprovativo excede o limite de 12 MB.'
        );
      } else if (msg.includes('invalid-type')) {
        toast.error(
          lang === 'en'
            ? 'Use PDF, JPG, PNG, or WEBP files.'
            : 'Carregue ficheiros em formato PDF, JPG, PNG ou WEBP.'
        );
      } else {
        toast.error(t('admin.libraryStorageError'));
      }
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleSubmitTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState) return;

    const numericAmount = Number(formState.amount.replace(',', '.'));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error(
        lang === 'en'
          ? 'Enter a valid amount greater than zero (MZN).'
          : 'Indique um valor válido superior a zero (MZN).'
      );
      return;
    }

    if (formState.description.trim().length < 2) {
      toast.error(
        lang === 'en'
          ? 'Enter a description with at least 2 characters.'
          : 'Escreva uma descrição com pelo menos 2 caracteres.'
      );
      return;
    }

    if (formState.type === 'expense' && !formState.id && formState.recipientSupplier.trim().length < 2) {
      toast.error(
        lang === 'en'
          ? 'Specify the recipient or supplier name.'
          : 'Indique o beneficiário ou fornecedor da despesa.'
      );
      return;
    }

    setSavingTx(true);
    try {
      if (formState.id) {
        await updateFinanceTransaction(formState.id, {
          transactionDate: formState.transactionDate,
          category: formState.category,
          amountMzn: numericAmount,
          paymentMethod: formState.paymentMethod,
          description: formState.description.trim(),
          reason: formState.reason.trim() || undefined,
          contributorName:
            formState.type === 'income' ? formState.contributorName.trim() || undefined : undefined,
          recipientSupplier:
            formState.type === 'expense'
              ? formState.recipientSupplier.trim() || undefined
              : undefined,
          receiptNumber: formState.receiptNumber.trim() || undefined,
          attachmentUrl: formState.attachmentUrl || undefined,
          attachmentStoragePath: formState.attachmentStoragePath || undefined,
          attachmentFileName: formState.attachmentFileName || undefined,
          attachmentContentType: formState.attachmentContentType || undefined,
        });
      } else {
        await createFinanceTransaction({
          type: formState.type,
          transactionDate: formState.transactionDate,
          category: formState.category,
          amountMzn: numericAmount,
          paymentMethod: formState.paymentMethod,
          description: formState.description.trim(),
          reason: formState.reason.trim() || undefined,
          contributorName:
            formState.type === 'income' ? formState.contributorName.trim() || undefined : undefined,
          recipientSupplier:
            formState.type === 'expense'
              ? formState.recipientSupplier.trim() || undefined
              : undefined,
          receiptNumber: formState.receiptNumber.trim() || undefined,
          attachmentUrl: formState.attachmentUrl || undefined,
          attachmentStoragePath: formState.attachmentStoragePath || undefined,
          attachmentFileName: formState.attachmentFileName || undefined,
          attachmentContentType: formState.attachmentContentType || undefined,
        });
      }
      setFormState(null);
      toast.success(t('admin.savedSuccess'));
    } catch {
      // Errors surfaced by handleFirestoreError
    } finally {
      setSavingTx(false);
    }
  };

  const handleOpenDetails = async (tx: FinanceTransaction) => {
    setDetailTx(tx);
    setLoadingAudit(true);
    setAuditLogs([]);
    try {
      const logs = await fetchTransactionAuditLogs(tx.id);
      setAuditLogs(logs);
    } finally {
      setLoadingAudit(false);
    }
  };

  const handleViewAttachment = async (tx: FinanceTransaction) => {
    if (!tx.attachmentUrl) return;
    try {
      const resolvedUrl = await resolveFinanceAttachmentUrl(
        tx.attachmentUrl,
        tx.attachmentContentType
      );
      setAttachmentPreview({
        url: resolvedUrl,
        fileName: tx.attachmentFileName || `${tx.referenceCode}_comprovativo`,
        contentType: tx.attachmentContentType || 'application/pdf',
      });
    } catch {
      toast.error(
        lang === 'en'
          ? 'Could not open supporting attachment.'
          : 'Não foi possível abrir o comprovativo anexado.'
      );
    }
  };

  const handleConfirmReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget) return;
    if (reverseReason.trim().length < 3) {
      toast.error(
        lang === 'en'
          ? 'Enter a reversal reason (at least 3 characters).'
          : 'Indique o motivo da anulação (mínimo 3 caracteres).'
      );
      return;
    }
    setReversing(true);
    try {
      await reverseFinanceTransaction(reverseTarget.id, reverseReason.trim());
      setReverseTarget(null);
      setReverseReason('');
      toast.success(t('admin.savedSuccess'));
    } catch {
      // Handled by store
    } finally {
      setReversing(false);
    }
  };

  const handleSaveTransparency = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTransparency(true);
    try {
      await saveFinanceTransparencySettings(transparencyDraft);
      toast.success(t('admin.savedSuccess'));
    } catch {
      // Handled by store
    } finally {
      setSavingTransparency(false);
    }
  };

  const subTabs: { id: FinanceSubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: t('finance.subtabs.overview'), icon: <Landmark size={15} /> },
    { id: 'income', label: t('finance.subtabs.income'), icon: <ArrowDownLeft size={15} /> },
    { id: 'expenses', label: t('finance.subtabs.expenses'), icon: <ArrowUpRight size={15} /> },
    { id: 'ledger', label: t('finance.subtabs.ledger'), icon: <ClipboardList size={15} /> },
    { id: 'charts', label: t('finance.subtabs.charts'), icon: <BarChart3 size={15} /> },
    { id: 'reports', label: t('finance.subtabs.reports'), icon: <FileText size={15} /> },
    { id: 'transparency', label: t('finance.subtabs.transparency'), icon: <Eye size={15} /> },
  ];

  const renderTransactionForm = (type: FinanceTransactionType) => {
    if (!formState || formState.type !== type) return null;
    const isIncome = type === 'income';
    const categories = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

    return (
      <form
        onSubmit={handleSubmitTransaction}
        className="sacred-surface rounded-xl p-3.5 space-y-2 border-[#0B7659]/35"
      >
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#D6E5DC] dark:border-[#294638]">
          <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {formState.id
              ? isIncome
                ? t('finance.form.editIncomeTitle')
                : t('finance.form.editExpenseTitle')
              : isIncome
                ? t('finance.form.addIncomeTitle')
                : t('finance.form.addExpenseTitle')}
          </h3>
          <button
            type="button"
            onClick={() => setFormState(null)}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
            aria-label={t('common.cancel')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelClass}>{t('finance.form.date')}</label>
            <input
              type="date"
              required
              value={formState.transactionDate}
              onChange={(e) =>
                setFormState({ ...formState, transactionDate: e.target.value })
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>{t('finance.form.category')}</label>
            <select
              value={formState.category}
              onChange={(e) =>
                setFormState({
                  ...formState,
                  category: e.target.value as IncomeCategory | ExpenseCategory,
                })
              }
              className={inputClass}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {getFinanceCategoryLabel(cat, lang)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>{t('finance.form.amount')}</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={formState.amount}
              onChange={(e) => setFormState({ ...formState, amount: e.target.value })}
              className={cn(inputClass, 'font-mono-tabular font-semibold')}
            />
          </div>

          <div>
            <label className={labelClass}>{t('finance.form.paymentMethod')}</label>
            <select
              value={formState.paymentMethod}
              onChange={(e) =>
                setFormState({
                  ...formState,
                  paymentMethod: e.target.value as PaymentMethod,
                })
              }
              className={inputClass}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {getPaymentMethodLabel(pm, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{t('finance.form.description')}</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={500}
              placeholder={t('finance.form.descriptionPlaceholder')}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              className={inputClass}
            />
          </div>

          {isIncome ? (
            <div>
              <label className={labelClass}>{t('finance.form.contributorName')}</label>
              <input
                type="text"
                maxLength={160}
                placeholder={t('finance.form.contributorPlaceholder')}
                value={formState.contributorName}
                onChange={(e) =>
                  setFormState({ ...formState, contributorName: e.target.value })
                }
                className={inputClass}
              />
            </div>
          ) : (
            <div>
              <label className={labelClass}>{t('finance.form.recipientSupplier')}</label>
              <input
                type="text"
                required={!formState.id}
                maxLength={160}
                placeholder={t('finance.form.recipientPlaceholder')}
                value={formState.recipientSupplier}
                onChange={(e) =>
                  setFormState({ ...formState, recipientSupplier: e.target.value })
                }
                className={inputClass}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>{t('finance.form.receiptNumber')}</label>
            <input
              type="text"
              maxLength={100}
              placeholder="Ex.: REC-001 / FAT-2026"
              value={formState.receiptNumber}
              onChange={(e) => setFormState({ ...formState, receiptNumber: e.target.value })}
              className={inputClass}
            />
          </div>

          {!isIncome && (
            <div>
              <label className={labelClass}>{t('finance.form.expenseReason')}</label>
              <input
                type="text"
                maxLength={1000}
                placeholder={t('finance.form.expenseReasonPlaceholder')}
                value={formState.reason}
                onChange={(e) => setFormState({ ...formState, reason: e.target.value })}
                className={inputClass}
              />
            </div>
          )}
        </div>

        {!isIncome && (
          <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-4 space-y-3">
            <label className={labelClass}>{t('finance.form.attachmentLabel')}</label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 min-h-[36px] rounded-xl bg-white dark:bg-[#193328] border border-[#C2D7CC] dark:border-[#294638] hover:border-[#0B7659] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] cursor-pointer">
                <Upload size={15} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                <span>
                  {uploadingAttachment
                    ? `${t('finance.form.attachmentUploading')} ${attachmentProgress}%`
                    : t('finance.form.attachmentUpload')}
                </span>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={uploadingAttachment}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    void handleAttachmentUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>

              {formState.attachmentUrl && (
                <div className="inline-flex items-center gap-2 text-xs text-[#243B32] dark:text-[#F4F8F5] bg-white dark:bg-[#193328] px-3 py-1.5 rounded-lg border border-[#D6E5DC] dark:border-[#294638]">
                  <Paperclip size={13} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                  <span className="truncate max-w-[200px]">
                    {formState.attachmentFileName || (lang === 'en' ? 'Attached receipt' : 'Comprovativo anexado')}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const prevUrl = formState.attachmentUrl;
                      const prevPath = formState.attachmentStoragePath;
                      setFormState({
                        ...formState,
                        attachmentUrl: '',
                        attachmentStoragePath: '',
                        attachmentFileName: '',
                        attachmentContentType: '',
                      });
                      if (!formState.id) {
                        await deleteFinanceAttachment(prevUrl, prevPath).catch(() => undefined);
                      }
                    }}
                    className="text-[#B83232] dark:text-red-300 hover:underline font-semibold ml-1"
                  >
                    {t('finance.form.attachmentRemove')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D6E5DC] dark:border-[#294638]">
          <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
            {t('finance.form.registeredBy')}:{' '}
            <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">{actorLabel}</span>
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setFormState(null)}
              className="px-4 py-2.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={savingTx || uploadingAttachment}
              className="px-3 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
            >
              {savingTx
                ? t('common.saving')
                : formState.id
                  ? t('finance.form.updateTransaction')
                  : isIncome
                    ? t('finance.form.saveIncome')
                    : t('finance.form.saveExpense')}
            </button>
          </div>
        </div>
      </form>
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Header Banner */}
      <div className="sacred-surface rounded-xl p-3.5 border-t-4 border-t-[#075B46] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#57C99E]">
            {lang === 'en' ? 'MZN · Mozambican Metical' : 'MZN · Metical de Moçambique'}
          </p>
          <h2 className="font-display text-[16px] sm:text-lg font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {t('finance.title')}
          </h2>
          <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] max-w-3xl">{t('finance.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => openNewForm('income')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[36px] rounded-xl bg-[#075B46] text-white text-xs sm:text-sm font-semibold hover:bg-[#064536] transition-colors shadow-sm"
          >
            <Plus size={15} />
            <span>{t('finance.overview.quickIncome')}</span>
          </button>
          <button
            type="button"
            onClick={() => openNewForm('expense')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[36px] rounded-xl bg-[#075B46] dark:bg-[#16805E] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B7659] transition-colors shadow-sm"
          >
            <Plus size={15} />
            <span>{t('finance.overview.quickExpense')}</span>
          </button>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-2 pb-1 print:hidden">
        {subTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 px-3.5 py-2 min-h-[36px] shrink-0 rounded-xl text-xs sm:text-sm font-semibold transition-colors',
              subTab === tab.id
                ? 'brand-gradient-primary text-white shadow-sm'
                : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5] hover:border-[#0B7659]/50'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* A. FINANCIAL OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-2.5">
          {/* 8 Primary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: t('finance.kpi.totalIncome'),
                value: formatMzn(metrics.totalIncomeMzn, lang),
                tone: 'text-[#075B46] dark:text-[#57C99E]',
                borderTop: 'border-t-[#075B46]',
                icon: <TrendingUp size={18} className="text-[#075B46] dark:text-[#57C99E]" />,
              },
              {
                label: t('finance.kpi.totalTithes'),
                value: formatMzn(metrics.totalTithesMzn, lang),
                tone: 'text-[#243B32] dark:text-[#F4F8F5]',
                borderTop: 'border-t-[#C9A227]',
                icon: <Landmark size={18} className="text-[#8B6C12] dark:text-[#E2C879]" />,
              },
              {
                label: t('finance.kpi.totalOfferings'),
                value: formatMzn(metrics.totalOfferingsMzn, lang),
                tone: 'text-[#243B32] dark:text-[#F4F8F5]',
                borderTop: 'border-t-[#0B7659]',
                icon: <Wallet size={18} className="text-[#0B7659] dark:text-[#6CD0A9]" />,
              },
              {
                label: t('finance.kpi.totalDonations'),
                value: formatMzn(metrics.totalDonationsMzn, lang),
                tone: 'text-[#243B32] dark:text-[#F4F8F5]',
                borderTop: 'border-t-[#16805E]',
                icon: <CheckCircle2 size={18} className="text-[#075B46] dark:text-[#57C99E]" />,
              },
              {
                label: t('finance.kpi.totalExpenses'),
                value: formatMzn(metrics.totalExpensesMzn, lang),
                tone: 'text-[#B83232] dark:text-red-300',
                borderTop: 'border-t-red-600',
                icon: <TrendingDown size={18} className="text-[#B83232] dark:text-red-300" />,
              },
              {
                label: t('finance.kpi.currentBalance'),
                value: formatMzn(metrics.currentBalanceMzn, lang),
                tone: metrics.currentBalanceMzn >= 0 ? 'text-[#0B7659] dark:text-[#6CD0A9]' : 'text-[#B83232] dark:text-red-300',
                borderTop: metrics.currentBalanceMzn >= 0 ? 'border-t-[#0B7659]' : 'border-t-red-600',
                icon: <Wallet size={18} className="text-[#0B7659] dark:text-[#6CD0A9]" />,
              },
              {
                label: t('finance.kpi.incomeThisMonth'),
                value: formatMzn(metrics.incomeThisMonthMzn, lang),
                tone: 'text-[#075B46] dark:text-[#57C99E]',
                borderTop: 'border-t-[#075B46]',
                sub:
                  metrics.incomeGrowthPct !== null
                    ? `${metrics.incomeGrowthPct >= 0 ? '+' : ''}${metrics.incomeGrowthPct}% ${t('finance.overview.vsPrevMonth')}`
                    : undefined,
                icon: <ArrowDownLeft size={18} className="text-[#075B46] dark:text-[#57C99E]" />,
              },
              {
                label: t('finance.kpi.expensesThisMonth'),
                value: formatMzn(metrics.expensesThisMonthMzn, lang),
                tone: 'text-[#B83232] dark:text-red-300',
                borderTop: 'border-t-red-600',
                sub:
                  metrics.expenseChangePct !== null
                    ? `${metrics.expenseChangePct >= 0 ? '+' : ''}${metrics.expenseChangePct}% ${t('finance.overview.vsPrevMonth')}`
                    : undefined,
                icon: <ArrowUpRight size={18} className="text-[#B83232] dark:text-red-300" />,
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className={cn('sacred-surface rounded-xl p-3 space-y-2 border-t-4', kpi.borderTop)}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                    {kpi.label}
                  </p>
                  {kpi.icon}
                </div>
                <p className={cn('font-mono-tabular text-[16px] font-bold', kpi.tone)}>
                  {kpi.value}
                </p>
                {kpi.sub && <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">{kpi.sub}</p>}
              </div>
            ))}
          </div>

          {/* Monthly & Yearly Overviews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            <div className="sacred-surface rounded-xl p-3 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('finance.overview.monthlyTitle')}
                </h3>
                <span className="text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9]">
                  {formatMonthKeyLabel(metrics.currentMonthKey, lang)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] font-semibold">
                    {t('finance.ledger.typeIncome')}
                  </p>
                  <p className="font-mono-tabular text-[13px] font-bold text-[#075B46] dark:text-[#57C99E] mt-1">
                    {formatMzn(metrics.incomeThisMonthMzn, lang)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] font-semibold">
                    {t('finance.ledger.typeExpense')}
                  </p>
                  <p className="font-mono-tabular text-[13px] font-bold text-[#B83232] dark:text-red-300 mt-1">
                    {formatMzn(metrics.expensesThisMonthMzn, lang)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] font-semibold">
                    {t('finance.overview.netPeriod')}
                  </p>
                  <p
                    className={cn(
                      'font-mono-tabular text-[13px] font-bold mt-1',
                      metrics.netThisMonthMzn >= 0 ? 'text-[#243B32] dark:text-[#F4F8F5]' : 'text-[#B83232] dark:text-red-300'
                    )}
                  >
                    {formatMzn(metrics.netThisMonthMzn, lang)}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                {formatMonthKeyLabel(metrics.previousMonthKey, lang)}:{' '}
                <span className="font-mono-tabular font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {formatMzn(metrics.incomePrevMonthMzn, lang)}
                </span>{' '}
                / {t('finance.ledger.typeExpense').toLowerCase()}{' '}
                <span className="font-mono-tabular font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {formatMzn(metrics.expensesPrevMonthMzn, lang)}
                </span>
              </p>
            </div>

            <div className="sacred-surface rounded-xl p-3 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('finance.overview.yearlyTitle')}
                </h3>
                <span className="text-xs font-bold text-[#0B7659] dark:text-[#6CD0A9]">
                  {metrics.currentYearKey}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] font-semibold">
                    {t('finance.ledger.typeIncome')}
                  </p>
                  <p className="font-mono-tabular text-[13px] font-bold text-[#075B46] dark:text-[#57C99E] mt-1">
                    {formatMzn(metrics.incomeThisYearMzn, lang)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] font-semibold">
                    {t('finance.ledger.typeExpense')}
                  </p>
                  <p className="font-mono-tabular text-[13px] font-bold text-[#B83232] dark:text-red-300 mt-1">
                    {formatMzn(metrics.expensesThisYearMzn, lang)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE] font-semibold">
                    {t('finance.overview.availableFunds')}
                  </p>
                  <p className="font-mono-tabular text-[13px] font-bold text-[#0B7659] dark:text-[#6CD0A9] mt-1">
                    {formatMzn(metrics.currentBalanceMzn, lang)}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] font-mono-tabular">
                {t('finance.overview.confirmedEntries')}: {metrics.confirmedCount} ·{' '}
                {t('finance.overview.reversedEntries')}: {metrics.reversedCount}
              </p>
            </div>
          </div>

          {/* Quick Preview Chart */}
          <InteractiveDualBarChart
            title={t('finance.charts.incomeVsExpenses')}
            items={monthlyChartData.map((m) => ({
              label: m.label,
              aValue: m.incomeMzn,
              bValue: m.expensesMzn,
              aName: t('finance.ledger.typeIncome'),
              bName: t('finance.ledger.typeExpense'),
              extraLabel: `${t('finance.overview.netPeriod')}: ${formatMzn(m.netBalanceMzn, lang)}`,
            }))}
            aLegend={t('finance.ledger.typeIncome')}
            bLegend={t('finance.ledger.typeExpense')}
            lang={lang}
            emptyText={t('finance.charts.empty')}
          />
        </div>
      )}

      {/* B. INCOME MANAGEMENT */}
      {subTab === 'income' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['all', 'confirmed', 'reversed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setIncomeStatusFilter(st)}
                  className={cn(
                    'px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-semibold transition-colors',
                    incomeStatusFilter === st
                      ? 'brand-gradient-primary text-white shadow-sm'
                      : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5]'
                  )}
                >
                  {st === 'all'
                    ? t('common.all')
                    : st === 'confirmed'
                      ? t('finance.status.confirmed')
                      : t('finance.status.reversed')}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openNewForm('income')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl bg-[#075B46] text-white text-sm font-semibold hover:bg-[#064536] shadow-sm"
            >
              <Plus size={16} />
              <span>{t('finance.form.addIncomeTitle')}</span>
            </button>
          </div>

          {renderTransactionForm('income')}

          <div className="space-y-3">
            {incomeTransactions.length === 0 ? (
              <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
                {t('finance.ledger.empty')}
              </div>
            ) : (
              incomeTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className={cn(
                    'sacred-surface rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-4',
                    tx.status === 'reversed' && 'opacity-70'
                  )}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64766D] dark:text-[#B6C9BE] font-mono-tabular">
                      <span className="font-bold text-[#243B32] dark:text-[#F4F8F5]">{tx.referenceCode}</span>
                      <span>·</span>
                      <span>{formatYmdDisplay(tx.transactionDate, lang)}</span>
                      <span>·</span>
                      <span className="font-sans font-semibold text-[#0B7659] dark:text-[#6CD0A9]">
                        {getFinanceCategoryLabel(tx.category, lang)}
                      </span>
                      <span>·</span>
                      <span className="font-sans">{getPaymentMethodLabel(tx.paymentMethod, lang)}</span>
                      <span>·</span>
                      <span
                        className={cn(
                          'font-sans font-semibold',
                          tx.status === 'confirmed' ? 'text-[#075B46] dark:text-[#57C99E]' : 'text-[#B83232] dark:text-red-300'
                        )}
                      >
                        {tx.status === 'confirmed'
                          ? t('finance.status.confirmed')
                          : t('finance.status.reversed')}
                      </span>
                    </div>
                    <p className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                      <TranslatedText text={tx.description} context="Church financial transaction description" />
                    </p>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                      {tx.contributorName ? `${tx.contributorName} · ` : ''}
                      {tx.receiptNumber ? `${tx.receiptNumber} · ` : ''}
                      {tx.createdByEmail}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                    <span
                      className={cn(
                        'font-mono-tabular text-[14px] font-bold',
                        tx.status === 'confirmed' ? 'text-[#075B46] dark:text-[#57C99E]' : 'line-through text-[#64766D] dark:text-[#B6C9BE]'
                      )}
                    >
                      +{formatMzn(tx.amountMzn, lang)}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleOpenDetails(tx)}
                        title={t('finance.actions.details')}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5]"
                      >
                        <History size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfPreview(generateTransactionVoucherPdf(tx, lang))}
                        title={t('finance.actions.receiptPdf')}
                        className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
                      >
                        <FileText size={14} />
                        <span>PDF</span>
                      </button>
                      {tx.status === 'confirmed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditForm(tx)}
                            title={t('finance.actions.edit')}
                            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5]"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReverseTarget(tx);
                              setReverseReason('');
                            }}
                            title={t('finance.actions.reverse')}
                            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20"
                          >
                            <RotateCcw size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* C. EXPENSE MANAGEMENT */}
      {subTab === 'expenses' && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['all', 'confirmed', 'reversed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setExpenseStatusFilter(st)}
                  className={cn(
                    'px-3.5 py-2 min-h-[36px] rounded-xl text-xs font-semibold transition-colors',
                    expenseStatusFilter === st
                      ? 'brand-gradient-primary text-white shadow-sm'
                      : 'bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5]'
                  )}
                >
                  {st === 'all'
                    ? t('common.all')
                    : st === 'confirmed'
                      ? t('finance.status.confirmed')
                      : t('finance.status.reversed')}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openNewForm('expense')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl bg-[#075B46] dark:bg-[#16805E] text-white text-sm font-semibold hover:bg-[#0B7659] shadow-sm"
            >
              <Plus size={16} />
              <span>{t('finance.form.addExpenseTitle')}</span>
            </button>
          </div>

          {renderTransactionForm('expense')}

          <div className="space-y-3">
            {expenseTransactions.length === 0 ? (
              <div className="sacred-surface rounded-xl p-3.5 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
                {t('finance.ledger.empty')}
              </div>
            ) : (
              expenseTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className={cn(
                    'sacred-surface rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-4',
                    tx.status === 'reversed' && 'opacity-70'
                  )}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64766D] dark:text-[#B6C9BE] font-mono-tabular">
                      <span className="font-bold text-[#243B32] dark:text-[#F4F8F5]">{tx.referenceCode}</span>
                      <span>·</span>
                      <span>{formatYmdDisplay(tx.transactionDate, lang)}</span>
                      <span>·</span>
                      <span className="font-sans font-semibold text-[#0B7659] dark:text-[#6CD0A9]">
                        {getFinanceCategoryLabel(tx.category, lang)}
                      </span>
                      <span>·</span>
                      <span className="font-sans">{getPaymentMethodLabel(tx.paymentMethod, lang)}</span>
                      <span>·</span>
                      <span
                        className={cn(
                          'font-sans font-semibold',
                          tx.status === 'confirmed' ? 'text-[#243B32] dark:text-[#F4F8F5]' : 'text-[#B83232] dark:text-red-300'
                        )}
                      >
                        {tx.status === 'confirmed'
                          ? t('finance.status.confirmed')
                          : t('finance.status.reversed')}
                      </span>
                    </div>
                    <p className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                      <TranslatedText text={tx.description} context="Church financial transaction description" />
                    </p>
                    <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                      {tx.recipientSupplier ? `${tx.recipientSupplier} · ` : ''}
                      {tx.reason ? (
                        <>
                          <TranslatedText text={tx.reason} context="Church expense reason" />
                          {' · '}
                        </>
                      ) : null}
                      {tx.createdByEmail}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                    <span
                      className={cn(
                        'font-mono-tabular text-[14px] font-bold',
                        tx.status === 'confirmed' ? 'text-[#B83232] dark:text-red-300' : 'line-through text-[#64766D] dark:text-[#B6C9BE]'
                      )}
                    >
                      -{formatMzn(tx.amountMzn, lang)}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {tx.attachmentUrl && (
                        <button
                          type="button"
                          onClick={() => void handleViewAttachment(tx)}
                          title={t('finance.actions.viewAttachment')}
                          className="inline-flex items-center justify-center gap-1 min-w-[34px] min-h-[34px] px-3 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] text-xs font-semibold hover:bg-[#0B7659]/15"
                        >
                          <Paperclip size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleOpenDetails(tx)}
                        title={t('finance.actions.details')}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5]"
                      >
                        <History size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfPreview(generateTransactionVoucherPdf(tx, lang))}
                        title={t('finance.actions.voucherPdf')}
                        className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] text-xs font-semibold"
                      >
                        <FileText size={14} />
                        <span>PDF</span>
                      </button>
                      {tx.status === 'confirmed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditForm(tx)}
                            title={t('finance.actions.edit')}
                            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5]"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReverseTarget(tx);
                              setReverseReason('');
                            }}
                            title={t('finance.actions.reverse')}
                            className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-[#B83232] dark:text-red-300 hover:bg-red-50 dark:hover:bg-[#D64545]/20"
                          >
                            <RotateCcw size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* D. TRANSACTION HISTORY (LEDGER) */}
      {subTab === 'ledger' && (
        <div className="space-y-2">
          <div className="sacred-surface rounded-xl p-3 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64766D] dark:text-[#B6C9BE]"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('finance.ledger.searchPlaceholder')}
                  className={cn(inputClass, 'pl-10')}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportTransactionsToExcel(
                      filteredLedger,
                      t('finance.subtabs.ledger'),
                      `livro_razao_${getTodayYmd()}`,
                      lang
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl bg-[#075B46] text-white text-xs font-semibold hover:bg-[#064536] shadow-sm"
                >
                  <FileSpreadsheet size={15} />
                  <span>{t('finance.actions.exportExcel')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPdfPreview(
                      generateFinancialStatementPdf({
                        transactions: filteredLedger,
                        reportTitle: t('finance.subtabs.ledger'),
                        periodLabel:
                          filterMonth !== 'all'
                            ? formatMonthKeyLabel(filterMonth, lang)
                            : filterYear !== 'all'
                              ? filterYear
                              : lang === 'en'
                                ? 'Filtered Ledger'
                                : 'Livro Razão Filtrado',
                        generatedByEmail: actorLabel,
                        fileNamePrefix: `livro_razao_${getTodayYmd()}`,
                        lang,
                      })
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-xs font-semibold hover:opacity-95 shadow-sm"
                >
                  <FileText size={15} />
                  <span>{t('finance.actions.exportPdf')}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('finance.ledger.filterFrom')}
                </label>
                <input
                  type="date"
                  value={filterFrom}
                  onChange={(e) => setFilterFrom(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('finance.ledger.filterTo')}
                </label>
                <input
                  type="date"
                  value={filterTo}
                  onChange={(e) => setFilterTo(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('finance.ledger.filterMonth')}
                </label>
                <select
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className={inputClass}
                >
                  <option value="all">{t('common.all')}</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthKeyLabel(m, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('finance.ledger.filterYear')}
                </label>
                <select
                  value={filterYear}
                  onChange={(e) => setFilterYear(e.target.value)}
                  className={inputClass}
                >
                  <option value="all">{t('common.all')}</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('finance.ledger.filterType')}
                </label>
                <select
                  value={filterType}
                  onChange={(e) =>
                    setFilterType(e.target.value as 'all' | FinanceTransactionType)
                  }
                  className={inputClass}
                >
                  <option value="all">{t('finance.ledger.typeAll')}</option>
                  <option value="income">{t('finance.ledger.typeIncome')}</option>
                  <option value="expense">{t('finance.ledger.typeExpense')}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('finance.ledger.filterCategory')}
                </label>
                <select
                  value={filterCategory}
                  onChange={(e) =>
                    setFilterCategory(e.target.value as 'all' | FinanceCategory)
                  }
                  className={inputClass}
                >
                  <option value="all">{t('common.all')}</option>
                  {[...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].map((cat) => (
                    <option key={cat} value={cat}>
                      {getFinanceCategoryLabel(cat, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-1">
                  {t('finance.ledger.filterMethod')}
                </label>
                <select
                  value={filterMethod}
                  onChange={(e) => setFilterMethod(e.target.value as 'all' | PaymentMethod)}
                  className={inputClass}
                >
                  <option value="all">{t('common.all')}</option>
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {getPaymentMethodLabel(pm, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterFrom('');
                    setFilterTo('');
                    setFilterMonth('all');
                    setFilterYear('all');
                    setFilterType('all');
                    setFilterCategory('all');
                    setFilterMethod('all');
                    setFilterStatus('all');
                  }}
                  className="w-full min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]"
                >
                  <FilterX size={14} />
                  <span>{t('finance.actions.clearFilters')}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D6E5DC] dark:border-[#294638] text-xs font-mono-tabular">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-[#075B46] dark:text-[#57C99E] font-bold">
                  {t('finance.ledger.typeIncome')}: {formatMzn(filteredMetrics.totalIncomeMzn, lang)}
                </span>
                <span className="text-[#B83232] dark:text-red-300 font-bold">
                  {t('finance.ledger.typeExpense')}: {formatMzn(filteredMetrics.totalExpensesMzn, lang)}
                </span>
                <span className="text-[#0B7659] dark:text-[#6CD0A9] font-bold">
                  {t('finance.overview.netPeriod')}: {formatMzn(filteredMetrics.currentBalanceMzn, lang)}
                </span>
              </div>
              <span className="text-[#64766D] dark:text-[#B6C9BE]">
                {filteredLedger.length} {lang === 'en' ? 'records' : 'registos'}
              </span>
            </div>
          </div>

          {/* Mobile Ledger Cards */}
          <div className="md:hidden space-y-3">
            {filteredLedger.length === 0 ? (
              <div className="sacred-surface rounded-xl p-3 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
                {t('finance.ledger.empty')}
              </div>
            ) : (
              filteredLedger.map((tx) => (
                <div
                  key={tx.id}
                  className={cn(
                    'sacred-surface rounded-xl p-4 space-y-2.5',
                    tx.status === 'reversed' && 'opacity-70'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                        <span className="font-bold text-[#243B32] dark:text-[#F4F8F5]">{tx.referenceCode}</span> ·{' '}
                        {formatYmdDisplay(tx.transactionDate, lang)}
                      </p>
                      <p className="text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5] break-words">
                        <TranslatedText text={tx.description} context="Church financial transaction description" />
                      </p>
                    </div>
                    <span
                      className={cn(
                        'font-mono-tabular text-sm font-bold shrink-0',
                        tx.type === 'income' ? 'text-[#075B46] dark:text-[#57C99E]' : 'text-[#B83232] dark:text-red-300'
                      )}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMzn(tx.amountMzn, lang)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64766D] dark:text-[#B6C9BE] pt-1 border-t border-[#D6E5DC] dark:border-[#294638]">
                    <span>
                      {getFinanceCategoryLabel(tx.category, lang)} ·{' '}
                      {getPaymentMethodLabel(tx.paymentMethod, lang)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleOpenDetails(tx)}
                        title={t('finance.actions.details')}
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5]"
                      >
                        <History size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfPreview(generateTransactionVoucherPdf(tx, lang))}
                        title="PDF"
                        className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 rounded-lg bg-[#DCECE5] dark:bg-[#11241C] hover:bg-[#DCECE5] text-[#243B32] dark:text-[#F4F8F5] font-semibold"
                      >
                        <FileText size={14} />
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block sacred-surface rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#D6E5DC] dark:border-[#294638] bg-[#EAF3EF] dark:bg-[#11241C] text-[11px] uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]">
                    <th className="py-2 px-4">{t('finance.ledger.colDate')}</th>
                    <th className="py-2 px-4">{t('finance.ledger.colRef')}</th>
                    <th className="py-2 px-4">{t('finance.ledger.colDescription')}</th>
                    <th className="py-2 px-4">{t('finance.ledger.colCategory')}</th>
                    <th className="py-2 px-4 text-right">{t('finance.ledger.colIncome')}</th>
                    <th className="py-2 px-4 text-right">{t('finance.ledger.colExpense')}</th>
                    <th className="py-2 px-4">{t('finance.ledger.colMethod')}</th>
                    <th className="py-2 px-4">{t('finance.ledger.colRegisteredBy')}</th>
                    <th className="py-2 px-4">{t('finance.ledger.colStatus')}</th>
                    <th className="py-2 px-4 text-right">{t('common.edit')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {filteredLedger.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-4 text-center text-sm text-[#64766D] dark:text-[#B6C9BE]">
                        {t('finance.ledger.empty')}
                      </td>
                    </tr>
                  ) : (
                    filteredLedger.map((tx) => (
                      <tr
                        key={tx.id}
                        className={cn(
                          'hover:bg-[#EAF3EF]/90 dark:hover:bg-[#11241C]/90 transition-colors',
                          tx.status === 'reversed' && 'opacity-65'
                        )}
                      >
                        <td className="py-1.5 px-4 font-mono-tabular whitespace-nowrap text-[#243B32] dark:text-[#F4F8F5]">
                          {formatYmdDisplay(tx.transactionDate, lang)}
                        </td>
                        <td className="py-1.5 px-4 font-mono-tabular font-semibold whitespace-nowrap text-[#243B32] dark:text-[#F4F8F5]">
                          {tx.referenceCode}
                        </td>
                        <td className="py-1.5 px-4 min-w-[200px]">
                          <p className="font-medium text-[#243B32] dark:text-[#F4F8F5]">
                            <TranslatedText text={tx.description} context="Church financial transaction description" />
                          </p>
                          {(tx.contributorName || tx.recipientSupplier) && (
                            <p className="text-[11px] text-[#64766D] dark:text-[#B6C9BE]">
                              {tx.contributorName || tx.recipientSupplier}
                            </p>
                          )}
                        </td>
                        <td className="py-1.5 px-4 whitespace-nowrap text-[#243B32] dark:text-[#F4F8F5]">
                          {getFinanceCategoryLabel(tx.category, lang)}
                        </td>
                        <td className="py-1.5 px-4 text-right font-mono-tabular font-bold text-[#075B46] dark:text-[#57C99E] whitespace-nowrap">
                          {tx.type === 'income' ? formatMzn(tx.amountMzn, lang) : '—'}
                        </td>
                        <td className="py-1.5 px-4 text-right font-mono-tabular font-bold text-[#B83232] dark:text-red-300 whitespace-nowrap">
                          {tx.type === 'expense' ? formatMzn(tx.amountMzn, lang) : '—'}
                        </td>
                        <td className="py-1.5 px-4 whitespace-nowrap text-[#243B32] dark:text-[#F4F8F5]">
                          {getPaymentMethodLabel(tx.paymentMethod, lang)}
                        </td>
                        <td className="py-1.5 px-4 text-xs text-[#64766D] dark:text-[#B6C9BE] max-w-[160px] truncate">
                          {tx.createdByEmail}
                        </td>
                        <td className="py-1.5 px-4 whitespace-nowrap text-xs font-semibold">
                          <span
                            className={
                              tx.status === 'confirmed' ? 'text-[#075B46] dark:text-[#57C99E]' : 'text-[#B83232] dark:text-red-300'
                            }
                          >
                            {tx.status === 'confirmed'
                              ? t('finance.status.confirmed')
                              : t('finance.status.reversed')}
                          </span>
                        </td>
                        <td className="py-1.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleOpenDetails(tx)}
                              title={t('finance.actions.details')}
                              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                            >
                              <History size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPdfPreview(generateTransactionVoucherPdf(tx, lang))}
                              title="PDF"
                              className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                            >
                              <FileText size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* E. ALL 7 INTERACTIVE FINANCIAL CHARTS */}
      {subTab === 'charts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <InteractiveLineBarChart
            title={t('finance.charts.incomeEvolution')}
            points={monthlyChartData.map((m) => ({ label: m.label, value: m.incomeMzn }))}
            color="#075B46"
            variant="area"
            lang={lang}
            emptyText={t('finance.charts.empty')}
          />

          <InteractiveDualBarChart
            title={t('finance.charts.tithesVsOfferings')}
            items={monthlyChartData.map((m) => ({
              label: m.label,
              aValue: m.tithesMzn,
              bValue: m.offeringsMzn,
              aName: getFinanceCategoryLabel('tithe', lang),
              bName: getFinanceCategoryLabel('offering', lang),
            }))}
            aColor="#075B46"
            bColor="#0B7659"
            aLegend={getFinanceCategoryLabel('tithe', lang)}
            bLegend={getFinanceCategoryLabel('offering', lang)}
            lang={lang}
            emptyText={t('finance.charts.empty')}
          />

          <InteractiveLineBarChart
            title={t('finance.charts.monthlyExpenses')}
            points={monthlyChartData.map((m) => ({ label: m.label, value: m.expensesMzn }))}
            color="#DC2626"
            variant="bar"
            lang={lang}
            emptyText={t('finance.charts.empty')}
          />

          <InteractiveDualBarChart
            title={t('finance.charts.incomeVsExpenses')}
            items={monthlyChartData.map((m) => ({
              label: m.label,
              aValue: m.incomeMzn,
              bValue: m.expensesMzn,
              aName: t('finance.ledger.typeIncome'),
              bName: t('finance.ledger.typeExpense'),
            }))}
            aLegend={t('finance.ledger.typeIncome')}
            bLegend={t('finance.ledger.typeExpense')}
            lang={lang}
            emptyText={t('finance.charts.empty')}
          />

          <InteractiveLineBarChart
            title={t('finance.charts.balanceEvolution')}
            points={monthlyChartData.map((m) => ({
              label: m.label,
              value: m.runningBalanceMzn,
            }))}
            color="#0B7659"
            variant="area"
            allowNegative
            lang={lang}
            emptyText={t('finance.charts.empty')}
          />

          <ExpenseCategoryDonutChart
            title={t('finance.charts.expenseByCategory')}
            items={metrics.expenseByCategory}
            totalAmountMzn={metrics.totalExpensesMzn}
            lang={lang}
            emptyText={t('finance.charts.empty')}
          />

          <div className="lg:col-span-2">
            <InteractiveDualBarChart
              title={t('finance.charts.yearlyPerformance')}
              items={yearlyChartData}
              aLegend={t('finance.ledger.typeIncome')}
              bLegend={t('finance.ledger.typeExpense')}
              lang={lang}
              emptyText={t('finance.charts.empty')}
            />
          </div>
        </div>
      )}

      {/* F. FINANCIAL REPORTS */}
      {subTab === 'reports' && (
        <div className="space-y-2.5">
          <div className="sacred-surface rounded-xl p-3 space-y-2 print:hidden">
            <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('finance.reports.title')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className={labelClass}>{t('finance.reports.typeLabel')}</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as ReportType)}
                  className={inputClass}
                >
                  <option value="daily">{t('finance.reports.daily')}</option>
                  <option value="weekly">{t('finance.reports.weekly')}</option>
                  <option value="monthly">{t('finance.reports.monthly')}</option>
                  <option value="quarterly">{t('finance.reports.quarterly')}</option>
                  <option value="annual">{t('finance.reports.annual')}</option>
                  <option value="income">{t('finance.reports.incomeOnly')}</option>
                  <option value="expense">{t('finance.reports.expenseOnly')}</option>
                  <option value="complete">{t('finance.reports.complete')}</option>
                </select>
              </div>

              {(reportType === 'daily' || reportType === 'weekly') && (
                <div>
                  <label className={labelClass}>{t('finance.reports.date')}</label>
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              {reportType === 'monthly' && (
                <div>
                  <label className={labelClass}>{t('finance.reports.month')}</label>
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className={inputClass}
                  />
                </div>
              )}

              {(reportType === 'quarterly' ||
                reportType === 'annual' ||
                reportType === 'income' ||
                reportType === 'expense') && (
                <div>
                  <label className={labelClass}>{t('finance.reports.year')}</label>
                  <select
                    value={reportYear}
                    onChange={(e) => setReportYear(e.target.value)}
                    className={inputClass}
                  >
                    {(reportType === 'income' || reportType === 'expense') && (
                      <option value="all">{t('common.all')}</option>
                    )}
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {reportType === 'quarterly' && (
                <div>
                  <label className={labelClass}>{t('finance.reports.quarter')}</label>
                  <select
                    value={reportQuarter}
                    onChange={(e) =>
                      setReportQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)
                    }
                    className={inputClass}
                  >
                    <option value={1}>Q1 (Jan–Mar)</option>
                    <option value={2}>Q2 (Abr–Jun)</option>
                    <option value={3}>Q3 (Jul–Set)</option>
                    <option value={4}>Q4 (Out–Dez)</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-xs sm:text-sm font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]"
              >
                <Printer size={15} />
                <span>{t('finance.actions.print')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setPdfPreview(
                    generateFinancialStatementPdf({
                      transactions: reportResult.transactions,
                      reportTitle: reportResult.title,
                      periodLabel: reportResult.periodLabel,
                      generatedByEmail: actorLabel,
                      fileNamePrefix: `relatorio_${reportType}_${getTodayYmd()}`,
                      lang,
                    })
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-xs sm:text-sm font-semibold hover:opacity-95 shadow-sm"
              >
                <FileText size={15} />
                <span>{t('finance.actions.exportPdf')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportTransactionsToExcel(
                    reportResult.transactions,
                    `${reportResult.title} (${reportResult.periodLabel})`,
                    `relatorio_${reportType}_${getTodayYmd()}`,
                    lang
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[36px] rounded-xl bg-[#075B46] text-white text-xs sm:text-sm font-semibold hover:bg-[#064536] shadow-sm"
              >
                <FileSpreadsheet size={15} />
                <span>{t('finance.actions.exportExcel')}</span>
              </button>
            </div>
          </div>

          {/* Printable Statement View */}
          <div className="sacred-surface rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#D6E5DC] dark:border-[#294638]">
              <div>
                <h4 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {reportResult.title}
                </h4>
                <p className="text-sm text-[#0B7659] dark:text-[#6CD0A9] font-semibold">
                  {reportResult.periodLabel}
                </p>
              </div>
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                Ministério Reavivamento – Cura e Libertação · {actorLabel}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: t('finance.kpi.totalIncome'), val: reportResult.metrics.totalIncomeMzn, cls: 'text-[#075B46] dark:text-[#57C99E]' },
                { label: t('finance.kpi.totalTithes'), val: reportResult.metrics.totalTithesMzn, cls: 'text-[#243B32] dark:text-[#F4F8F5]' },
                { label: t('finance.kpi.totalOfferings'), val: reportResult.metrics.totalOfferingsMzn, cls: 'text-[#243B32] dark:text-[#F4F8F5]' },
                { label: t('finance.kpi.totalDonations'), val: reportResult.metrics.totalDonationsMzn, cls: 'text-[#243B32] dark:text-[#F4F8F5]' },
                { label: t('finance.kpi.totalExpenses'), val: reportResult.metrics.totalExpensesMzn, cls: 'text-[#B83232] dark:text-red-300' },
                { label: t('finance.overview.netPeriod'), val: reportResult.metrics.currentBalanceMzn, cls: 'text-[#0B7659] dark:text-[#6CD0A9]' },
              ].map((cell) => (
                <div key={cell.label} className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                    {cell.label}
                  </p>
                  <p className={cn('font-mono-tabular text-sm font-bold mt-1', cell.cls)}>
                    {formatMzn(cell.val, lang)}
                  </p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#D6E5DC] dark:border-[#294638] text-[#243B32] dark:text-[#F4F8F5] uppercase">
                    <th className="py-1.5 pr-2.5">{t('finance.ledger.colDate')}</th>
                    <th className="py-1.5 pr-2.5">{t('finance.ledger.colRef')}</th>
                    <th className="py-1.5 pr-2.5">{t('finance.ledger.colCategory')}</th>
                    <th className="py-1.5 pr-2.5">{t('finance.ledger.colDescription')}</th>
                    <th className="py-1.5 pr-2.5 text-right">{t('finance.ledger.colIncome')}</th>
                    <th className="py-1.5 pr-2.5 text-right">{t('finance.ledger.colExpense')}</th>
                    <th className="py-2.5 text-right">{t('finance.ledger.colStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {reportResult.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-3 text-center text-[#64766D] dark:text-[#B6C9BE]">
                        {t('finance.ledger.empty')}
                      </td>
                    </tr>
                  ) : (
                    reportResult.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-1.5 pr-2.5 font-mono-tabular whitespace-nowrap">
                          {formatYmdDisplay(tx.transactionDate, lang)}
                        </td>
                        <td className="py-1.5 pr-2.5 font-mono-tabular font-semibold">
                          {tx.referenceCode}
                        </td>
                        <td className="py-1.5 pr-2.5">
                          {getFinanceCategoryLabel(tx.category, lang)}
                        </td>
                        <td className="py-1.5 pr-2.5">
                          <TranslatedText text={tx.description} context="Church financial transaction description" />
                        </td>
                        <td className="py-1.5 pr-2.5 text-right font-mono-tabular text-[#075B46] dark:text-[#57C99E] font-semibold">
                          {tx.type === 'income' ? formatMzn(tx.amountMzn, lang) : '—'}
                        </td>
                        <td className="py-1.5 pr-2.5 text-right font-mono-tabular text-[#B83232] dark:text-red-300 font-semibold">
                          {tx.type === 'expense' ? formatMzn(tx.amountMzn, lang) : '—'}
                        </td>
                        <td className="py-2.5 text-right">
                          {tx.status === 'confirmed'
                            ? t('finance.status.confirmed')
                            : t('finance.status.reversed')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TRANSPARENCY CONTROLS FOR MEMBERS */}
      {subTab === 'transparency' && (
        <form
          onSubmit={handleSaveTransparency}
          className="sacred-surface rounded-xl p-3.5 space-y-2.5"
        >
          <div className="space-y-1">
            <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
              {t('finance.transparencySettings.title')}
            </h3>
            <p className="text-sm text-[#64766D] dark:text-[#B6C9BE]">
              {t('finance.transparencySettings.subtitle')}
            </p>
          </div>

          <div className="rounded-xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#0B7659]/25 p-4 flex items-start gap-3">
            <ShieldCheck size={20} className="text-[#0B7659] dark:text-[#6CD0A9] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
              {t('finance.publicPage.privacyNotice')}
            </p>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 p-4 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] cursor-pointer">
              <input
                type="checkbox"
                checked={transparencyDraft.isPublished}
                onChange={(e) =>
                  setTransparencyDraft({ ...transparencyDraft, isPublished: e.target.checked })
                }
                className="mt-1 h-4 w-4 accent-[#0B7659]"
              />
              <div>
                <p className="font-semibold text-sm text-[#243B32] dark:text-[#F4F8F5]">
                  {t('finance.transparencySettings.masterPublish')}
                </p>
                <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">
                  {t('finance.transparencySettings.masterPublishDesc')}
                </p>
              </div>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'showIncome' as const, label: t('finance.transparencySettings.showIncome') },
                { key: 'showExpenses' as const, label: t('finance.transparencySettings.showExpenses') },
                { key: 'showBalance' as const, label: t('finance.transparencySettings.showBalance') },
                {
                  key: 'showTithesOfferings' as const,
                  label: t('finance.transparencySettings.showTithesOfferings'),
                },
                {
                  key: 'showMonthlyCharts' as const,
                  label: t('finance.transparencySettings.showMonthlyCharts'),
                },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center gap-3 p-3.5 min-h-[36px] rounded-xl bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={transparencyDraft[opt.key]}
                    onChange={(e) =>
                      setTransparencyDraft({
                        ...transparencyDraft,
                        [opt.key]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#0B7659]"
                  />
                  <span className="text-sm font-medium text-[#243B32] dark:text-[#F4F8F5]">{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className={labelClass}>{t('finance.transparencySettings.noteLabel')}</label>
            <textarea
              rows={3}
              maxLength={1200}
              placeholder={t('finance.transparencySettings.notePlaceholder')}
              value={transparencyDraft.transparencyNotePt}
              onChange={(e) =>
                setTransparencyDraft({
                  ...transparencyDraft,
                  transparencyNotePt: e.target.value,
                })
              }
              className={inputClass}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingTransparency}
              className="px-3.5 py-1.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60 shadow-sm"
            >
              {savingTransparency ? t('common.saving') : t('finance.transparencySettings.saveBtn')}
            </button>
          </div>
        </form>
      )}

      {/* MODAL 1: TRANSACTION DETAILS + AUDIT HISTORY */}
      {detailTx && (
        <div className="fixed inset-0 z-50 bg-[#064536]/65 dark:bg-[#0B1713]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#193328] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-3.5 space-y-2 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#D6E5DC] dark:border-[#294638]">
              <div>
                <p className="text-xs font-mono-tabular font-bold text-[#0B7659] dark:text-[#6CD0A9]">
                  {detailTx.referenceCode}
                </p>
                <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('finance.audit.title')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailTx(null)}
                className="p-2 rounded-lg hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
                <span className="text-xs text-[#64766D] dark:text-[#B6C9BE] block">{t('finance.ledger.colDate')}</span>
                <span className="font-semibold font-mono-tabular text-[#243B32] dark:text-[#F4F8F5]">
                  {formatYmdDisplay(detailTx.transactionDate, lang)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
                <span className="text-xs text-[#64766D] dark:text-[#B6C9BE] block">{t('finance.form.amount')}</span>
                <span className="font-bold font-mono-tabular text-[#243B32] dark:text-[#F4F8F5]">
                  {formatMzn(detailTx.amountMzn, lang)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
                <span className="text-xs text-[#64766D] dark:text-[#B6C9BE] block">{t('finance.ledger.colCategory')}</span>
                <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {getFinanceCategoryLabel(detailTx.category, lang)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
                <span className="text-xs text-[#64766D] dark:text-[#B6C9BE] block">{t('finance.ledger.colMethod')}</span>
                <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                  {getPaymentMethodLabel(detailTx.paymentMethod, lang)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] sm:col-span-2">
                <span className="text-xs text-[#64766D] dark:text-[#B6C9BE] block">
                  {t('finance.ledger.colDescription')}
                </span>
                <span className="font-medium text-[#243B32] dark:text-[#F4F8F5]">
                  <TranslatedText text={detailTx.description} context="Church financial transaction description" />
                </span>
              </div>
              {detailTx.contributorName && (
                <div className="p-3 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
                  <span className="text-xs text-[#64766D] dark:text-[#B6C9BE] block">
                    {t('finance.form.contributorName')}
                  </span>
                  <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">{detailTx.contributorName}</span>
                </div>
              )}
              {detailTx.recipientSupplier && (
                <div className="p-3 rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638]">
                  <span className="text-xs text-[#64766D] dark:text-[#B6C9BE] block">
                    {t('finance.form.recipientSupplier')}
                  </span>
                  <span className="font-semibold text-[#243B32] dark:text-[#F4F8F5]">{detailTx.recipientSupplier}</span>
                </div>
              )}
              {detailTx.reversalReason && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-[#D64545]/15 border border-red-200 dark:border-[#D64545]/35 sm:col-span-2 text-red-900">
                  <span className="text-xs font-bold block uppercase">
                    {t('finance.reversal.reasonLabel')}
                  </span>
                  <TranslatedText
                    text={detailTx.reversalReason}
                    context="Church financial transaction reversal reason"
                  />
                </div>
              )}
            </div>

            {detailTx.attachmentUrl && (
              <div>
                <button
                  type="button"
                  onClick={() => void handleViewAttachment(detailTx)}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[36px] rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] text-xs font-semibold hover:bg-[#0B7659]/15"
                >
                  <Paperclip size={14} />
                  <span>{t('finance.actions.viewAttachment')}</span>
                </button>
              </div>
            )}

            <div className="space-y-2.5 pt-2 border-t border-[#D6E5DC] dark:border-[#294638]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#243B32] dark:text-[#F4F8F5]">
                {t('finance.audit.historyHeading')}
              </h4>
              {loadingAudit ? (
                <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">{t('common.loading')}</p>
              ) : auditLogs.length === 0 ? (
                <p className="text-xs text-[#64766D] dark:text-[#B6C9BE]">{t('finance.audit.empty')}</p>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl bg-[#EAF3EF] dark:bg-[#11241C] border border-[#D6E5DC] dark:border-[#294638] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-[#243B32] dark:text-[#F4F8F5]">
                        <span className="uppercase">{log.action}</span>
                        <span className="font-mono-tabular text-[#64766D] dark:text-[#B6C9BE]">
                          {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
                        </span>
                      </div>
                      <p className="text-[#243B32] dark:text-[#F4F8F5]">
                        <TranslatedText text={log.summary} context="Financial audit log entry summary" />
                      </p>
                      <p className="text-[#64766D] dark:text-[#B6C9BE]">{log.actorEmail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: REVERSAL CONFIRMATION */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 bg-[#064536]/65 dark:bg-[#0B1713]/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReverse}
            className="bg-white dark:bg-[#193328] rounded-xl max-w-lg w-full p-3.5 space-y-2 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono-tabular font-bold text-[#B83232] dark:text-red-300">
                  {reverseTarget.referenceCode} · {formatMzn(reverseTarget.amountMzn, lang)}
                </p>
                <h3 className="font-display text-[16px] font-bold text-[#243B32] dark:text-[#F4F8F5]">
                  {t('finance.reversal.title')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="p-2 rounded-lg hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-xl bg-[#FBF5E3] dark:bg-[#2A2210] border border-[#C9A227]/50 p-4 text-xs text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
              {t('finance.reversal.warning')}
            </div>

            <div>
              <label className={labelClass}>{t('finance.reversal.reasonLabel')}</label>
              <textarea
                required
                minLength={3}
                maxLength={500}
                rows={3}
                placeholder={t('finance.reversal.reasonPlaceholder')}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="px-4 py-2.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={reversing}
                className="px-3 py-2.5 min-h-[36px] rounded-xl bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-60"
              >
                {reversing ? t('common.saving') : t('finance.reversal.confirmBtn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: PDF RECEIPT / REPORT PREVIEW */}
      {pdfPreview && (
        <div className="fixed inset-0 z-50 bg-[#064536]/75 dark:bg-[#0B1713]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
          <div className="bg-white dark:bg-[#193328] rounded-xl max-w-5xl w-full h-[90dvh] flex flex-col overflow-hidden shadow-2xl pb-safe">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-3 py-2 border-b border-[#D6E5DC] dark:border-[#294638]">
              <p className="font-semibold text-sm text-[#243B32] dark:text-[#F4F8F5] truncate min-w-0 flex-1">
                {pdfPreview.fileName}
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    pdfPreview.download();
                    toast.success(t('library.downloadStarted'));
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-xs font-semibold shadow-sm"
                >
                  <Download size={14} />
                  <span>{t('finance.actions.downloadPdf')}</span>
                </button>
                <a
                  href={pdfPreview.blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl border border-[#C2D7CC] dark:border-[#294638] text-xs font-semibold text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]"
                >
                  <ExternalLink size={14} />
                  <span>{t('finance.actions.openNewTab')}</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(pdfPreview.blobUrl);
                    setPdfPreview(null);
                  }}
                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                  aria-label={t('common.close')}
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            {isMobileBrowser ? (
              <div className="flex-1 bg-[#EAF3EF] dark:bg-[#11241C] p-3 flex flex-col items-center justify-center text-center gap-2.5">
                <div className="w-16 h-16 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center">
                  <FileText size={32} />
                </div>
                <div className="space-y-2 max-w-md">
                  <h4 className="font-display text-[15px] font-bold text-[#243B32] dark:text-[#F4F8F5] break-words">
                    {pdfPreview.fileName}
                  </h4>
                  <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                    {t('library.mobilePdfViewerNote')}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xs">
                  <button
                    type="button"
                    onClick={() => {
                      pdfPreview.download();
                      toast.success(t('library.downloadStarted'));
                    }}
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                  >
                    <Download size={16} />
                    <span>{t('finance.actions.downloadPdf')}</span>
                  </button>
                  <a
                    href={pdfPreview.blobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl border border-[#C2D7CC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] text-sm font-semibold"
                  >
                    <ExternalLink size={16} />
                    <span>{t('finance.actions.openNewTab')}</span>
                  </a>
                </div>
              </div>
            ) : (
              <iframe
                src={pdfPreview.blobUrl}
                title={pdfPreview.fileName}
                className="flex-1 w-full bg-[#EAF3EF] dark:bg-[#11241C]"
              />
            )}
          </div>
        </div>
      )}

      {/* MODAL 4: ATTACHMENT PREVIEW */}
      {attachmentPreview && (
        <div className="fixed inset-0 z-50 bg-[#064536]/75 dark:bg-[#0B1713]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">
          <div className="bg-white dark:bg-[#193328] rounded-xl max-w-4xl w-full h-[90dvh] flex flex-col overflow-hidden shadow-2xl pb-safe">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-3 py-2 border-b border-[#D6E5DC] dark:border-[#294638]">
              <p className="font-semibold text-sm text-[#243B32] dark:text-[#F4F8F5] truncate min-w-0 flex-1">
                {attachmentPreview.fileName}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const ext = attachmentPreview.contentType.includes('png')
                      ? 'png'
                      : attachmentPreview.contentType.includes('webp')
                        ? 'webp'
                        : attachmentPreview.contentType.startsWith('image/')
                          ? 'jpg'
                          : 'pdf';
                    const outcome = await downloadFileCrossPlatform(
                      attachmentPreview.url,
                      sanitizeDownloadFilename(attachmentPreview.fileName, ext),
                      attachmentPreview.contentType
                    );
                    if (outcome === 'downloaded') {
                      toast.success(t('library.downloadStarted'));
                    } else {
                      toast.success(t('library.openedExternal'));
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-xl brand-gradient-primary text-white text-xs font-semibold shadow-sm"
                >
                  <Download size={14} />
                  <span>{t('library.downloadBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAttachmentPreview(null)}
                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-xl hover:bg-[#DCECE5] dark:hover:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5]"
                  aria-label={t('common.close')}
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-[#EAF3EF] dark:bg-[#11241C] p-4 flex items-center justify-center">
              {attachmentPreview.contentType.startsWith('image/') ? (
                <img
                  src={attachmentPreview.url}
                  alt={attachmentPreview.fileName}
                  className="max-w-full max-h-[72dvh] object-contain rounded-xl"
                />
              ) : isMobileBrowser ? (
                <div className="p-3 flex flex-col items-center justify-center text-center gap-2.5 max-w-md">
                  <div className="w-16 h-16 rounded-xl bg-[#DCECE5] dark:bg-[#11241C] text-[#0B7659] dark:text-[#6CD0A9] flex items-center justify-center">
                    <FileText size={32} />
                  </div>
                  <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                    {t('library.mobilePdfViewerNote')}
                  </p>
                  <a
                    href={attachmentPreview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl brand-gradient-primary text-white text-sm font-semibold shadow-sm"
                  >
                    <ExternalLink size={16} />
                    <span>{t('finance.actions.openNewTab')}</span>
                  </a>
                </div>
              ) : (
                <iframe
                  src={attachmentPreview.url}
                  title={attachmentPreview.fileName}
                  className="w-full h-[72dvh] rounded-xl bg-white dark:bg-[#193328]"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
