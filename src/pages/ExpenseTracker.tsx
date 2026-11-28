import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { useAuth } from '../auth';
import {
  calculateMonthlyExpenseReport,
  generateMonthlyReportSummary,
  formatCurrency,
  CATEGORY_ICONS,
} from '../utils';
import type { ExpenseCategory } from '../types';
import { useToast } from '../components/Toast';
import {
  ChevronLeft,
  ChevronRight,
  PieChart,
  TrendingUp,
  Share2,
  Copy,
  Check,
  Search,
  FileText,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
} from 'lucide-react';
import { format, subMonths, addMonths, isSameMonth } from 'date-fns';

export const ExpenseTracker: React.FC = () => {
  const groups = useStore((s) => s.groups);
  const { user, displayName } = useAuth();
  const { showToast } = useToast();

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [activeTab, setActiveTab] = useState<'categories' | 'trend'>('categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'paid' | 'lent' | 'borrowed'>('all');
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory | 'all'>('all');
  const [showReportModal, setShowReportModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const userIdentifier = user?.email || user?.phone || user?.user_metadata?.identifier || '';

  // Calculate monthly analytics
  const report = useMemo(() => {
    return calculateMonthlyExpenseReport(groups, userIdentifier, currentDate);
  }, [groups, userIdentifier, currentDate]);

  const handlePrevMonth = () => setCurrentDate((prev) => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentDate((prev) => addMonths(prev, 1));
  const handleCurrentMonth = () => setCurrentDate(new Date());

  const isCurrent = isSameMonth(currentDate, new Date());

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return report.transactions.filter((t) => {
      // Search query
      const matchSearch =
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.groupName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.paidByName.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchSearch) return false;

      // Filter type
      if (filterType === 'paid' && !t.isPaidByMe) return false;
      if (filterType === 'lent' && t.myNet <= 0) return false;
      if (filterType === 'borrowed' && t.myNet >= 0) return false;

      // Category filter
      if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;

      return true;
    });
  }, [report.transactions, searchQuery, filterType, selectedCategory]);

  // Group transactions by date
  const transactionsByDate = useMemo(() => {
    const map: Record<string, typeof filteredTransactions> = {};
    for (const t of filteredTransactions) {
      const dateKey = format(new Date(t.date), 'yyyy-MM-dd');
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(t);
    }
    return Object.entries(map).sort(
      ([a], [b]) => new Date(b).getTime() - new Date(a).getTime()
    );
  }, [filteredTransactions]);

  const reportText = useMemo(() => {
    return generateMonthlyReportSummary(report, displayName || 'You');
  }, [report, displayName]);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      showToast('Monthly report copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Could not copy report', 'error');
    }
  };

  const handleWhatsAppShare = () => {
    const encoded = encodeURIComponent(reportText);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  const maxDailySpend = useMemo(() => {
    return Math.max(1, ...report.dailySpend.map((d) => d.yourShare));
  }, [report.dailySpend]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-20 animate-fade-in">
      {/* ── Top Header & Month Navigator ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <img
            src="/icon.png"
            alt="SplitWise"
            className="w-8 h-8 rounded-lg object-contain shrink-0"
          />
          <div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">
              Monthly Expense Statement
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              Personal consumption ledger, category allocation, and net settlements
            </p>
          </div>
        </div>

        {/* Date Pager */}
        <div className="flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg p-1 shadow-sm">
          <button
            onClick={handlePrevMonth}
            className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors"
            title="Previous month"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="px-3 py-1 text-xs font-bold text-gray-800 min-w-[120px] text-center">
            {report.monthLabel}
          </div>
          <button
            onClick={handleNextMonth}
            className="p-1.5 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors"
            title="Next month"
          >
            <ChevronRight size={16} />
          </button>
          {!isCurrent && (
            <button
              onClick={handleCurrentMonth}
              className="ml-1 text-[11px] font-semibold text-[#1CC29F] hover:bg-gray-50 px-2 py-1 rounded transition-colors border-l border-gray-200"
            >
              Current
            </button>
          )}
        </div>
      </div>

      {/* ── Financial Ledger Statement Card ── */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 mb-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-gray-100">
          <div>
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
              {report.monthLabel} Net Settlement Position
            </span>

            {report.netBalance > 0.01 ? (
              <div>
                <div className="text-2xl sm:text-3xl font-bold text-[#059669] flex items-center gap-1.5 tabular-nums">
                  <ArrowUpRight size={24} className="stroke-[2.5]" />
                  <span>You are owed {formatCurrency(report.netBalance)}</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  You paid more upfront than your personal share across groups this month.
                </p>
              </div>
            ) : report.netBalance < -0.01 ? (
              <div>
                <div className="text-2xl sm:text-3xl font-bold text-[#DC2626] flex items-center gap-1.5 tabular-nums">
                  <ArrowDownLeft size={24} className="stroke-[2.5]" />
                  <span>You owe {formatCurrency(Math.abs(report.netBalance))}</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Your personal share exceeded the upfront money you paid this month.
                </p>
              </div>
            ) : (
              <div>
                <div className="text-2xl sm:text-3xl font-bold text-gray-800 flex items-center gap-1.5 tabular-nums">
                  <CheckCircle2 size={24} className="text-[#059669]" />
                  <span>Balanced & Settled</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  All debts and credits are balanced for {report.monthLabel}.
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => setShowReportModal(true)}
            className="btn-secondary text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <FileText size={14} /> Export Statement
          </button>
        </div>

        {/* 4 Metric Columns */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
          <div>
            <span className="text-[11px] font-semibold text-gray-500 block">
              Your Share (Consumption)
            </span>
            <span className="text-base font-bold text-gray-900 mt-0.5 block tabular-nums">
              {formatCurrency(report.yourShareTotal)}
            </span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-gray-500 block">
              Paid by You Upfront
            </span>
            <span className="text-base font-bold text-gray-900 mt-0.5 block tabular-nums">
              {formatCurrency(report.youPaidTotal)}
            </span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-gray-500 block">
              Lent to Members
            </span>
            <span className="text-base font-bold text-[#059669] mt-0.5 block tabular-nums">
              +{formatCurrency(report.youLentTotal)}
            </span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-gray-500 block">
              Borrowed from Members
            </span>
            <span className="text-base font-bold text-[#DC2626] mt-0.5 block tabular-nums">
              -{formatCurrency(report.youBorrowedTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* ── Category Breakdown & Daily Trend ── */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 mb-6 shadow-sm">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
          <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setActiveTab('categories')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                activeTab === 'categories'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <PieChart size={13} /> Categories
            </button>
            <button
              onClick={() => setActiveTab('trend')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                activeTab === 'trend'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <TrendingUp size={13} /> Daily Trend
            </button>
          </div>

          <span className="text-xs text-gray-500 font-medium">
            Daily Average: <strong className="text-gray-800 tabular-nums">{formatCurrency(report.dailyAverage)}</strong>/day
          </span>
        </div>

        {activeTab === 'categories' ? (
          <div>
            {/* Clean stacked horizontal distribution bar */}
            <div className="h-2 w-full bg-gray-100 rounded flex overflow-hidden mb-5">
              {report.categoryBreakdown
                .filter((c) => c.percentage > 0)
                .map((cat) => (
                  <div
                    key={cat.category}
                    style={{
                      width: `${cat.percentage}%`,
                      backgroundColor: cat.color,
                    }}
                    title={`${cat.label}: ${cat.percentage}%`}
                    className="h-full first:rounded-l last:rounded-r"
                  />
                ))}
            </div>

            {/* Category rows */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {report.categoryBreakdown
                .filter((c) => c.count > 0)
                .map((cat) => (
                  <div
                    key={cat.category}
                    onClick={() =>
                      setSelectedCategory((prev: ExpenseCategory | 'all') =>
                        prev === cat.category ? 'all' : cat.category
                      )
                    }
                    className={`p-3 rounded-lg border transition-all cursor-pointer flex items-center justify-between ${
                      selectedCategory === cat.category
                        ? 'border-[#1CC29F] bg-[#1CC29F]/5'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-md flex items-center justify-center text-sm shrink-0 font-bold"
                        style={{ backgroundColor: `${cat.color}15`, color: cat.color }}
                      >
                        {cat.icon}
                      </div>
                      <div>
                        <div className="font-semibold text-xs text-gray-900">{cat.label}</div>
                        <div className="text-[11px] text-gray-400">
                          {cat.count} {cat.count === 1 ? 'item' : 'items'} · {cat.percentage}%
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-xs text-gray-900 tabular-nums">
                        {formatCurrency(cat.yourShare || cat.totalAmount)}
                      </div>
                      <div className="text-[10px] text-gray-400">your share</div>
                    </div>
                  </div>
                ))}
            </div>

            {report.categoryBreakdown.every((c) => c.count === 0) && (
              <div className="py-6 text-center text-gray-400 text-xs">
                No recorded categories for this month.
              </div>
            )}
          </div>
        ) : (
          <div>
            <p className="text-xs text-gray-500 mb-2">
              Personal share per day in {report.monthLabel}:
            </p>
            <div className="h-32 flex items-end gap-1 pt-4 pb-2 px-1 border-b border-gray-200 overflow-x-auto">
              {report.dailySpend.map((d) => {
                const heightPercent = maxDailySpend > 0 ? (d.yourShare / maxDailySpend) * 100 : 0;
                const hasSpend = d.yourShare > 0;
                return (
                  <div
                    key={d.day}
                    className="flex-1 min-w-[12px] flex flex-col items-center group relative h-full justify-end"
                  >
                    <div
                      style={{ height: `${Math.max(4, heightPercent)}%` }}
                      className={`w-full rounded-t-sm transition-all ${
                        hasSpend ? 'bg-[#1CC29F]' : 'bg-gray-100'
                      }`}
                    />
                    <span className="text-[9px] text-gray-400 mt-1 select-none">
                      {d.day % 5 === 0 || d.day === 1 ? d.day : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Transaction Ledger Feed ── */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wide flex items-center gap-2">
            <span>Transaction Ledger</span>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-medium">
              {filteredTransactions.length}
            </span>
          </h2>

          <div className="relative w-full sm:w-56">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search expenses…"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md border border-gray-200 focus:border-[#1CC29F] focus:ring-1 focus:ring-[#1CC29F] outline-none"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100 flex flex-wrap items-center gap-1.5 text-xs">
          <button
            onClick={() => setFilterType('all')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              filterType === 'all'
                ? 'bg-gray-800 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilterType('paid')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              filterType === 'paid'
                ? 'bg-gray-800 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            Paid by You
          </button>
          <button
            onClick={() => setFilterType('lent')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              filterType === 'lent'
                ? 'bg-[#059669] text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            You Lent (+₹)
          </button>
          <button
            onClick={() => setFilterType('borrowed')}
            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
              filterType === 'borrowed'
                ? 'bg-[#DC2626] text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
            }`}
          >
            You Borrowed (-₹)
          </button>

          {selectedCategory !== 'all' && (
            <button
              onClick={() => setSelectedCategory('all')}
              className="ml-auto text-xs text-rose-600 flex items-center gap-1 font-semibold hover:underline"
            >
              Reset Category <X size={12} />
            </button>
          )}
        </div>

        {/* Ledger Rows */}
        {transactionsByDate.length === 0 ? (
          <div className="py-12 text-center text-gray-400 text-xs">
            No transactions found for the selected criteria.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {transactionsByDate.map(([dateKey, items]) => {
              const dateObj = new Date(dateKey);
              const dayStr = format(dateObj, 'dd');
              const monthShort = format(dateObj, 'MMM').toUpperCase();
              const fullDayFormatted = format(dateObj, 'EEEE, dd MMMM');

              return (
                <div key={dateKey}>
                  <div className="bg-gray-50/60 px-4 py-1.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    {fullDayFormatted}
                  </div>

                  <div className="divide-y divide-gray-100">
                    {items.map((t) => (
                      <Link
                        key={t.id}
                        to={`/groups/${t.groupId}`}
                        className="p-3.5 flex items-center gap-3.5 hover:bg-gray-50/70 transition-colors group"
                      >
                        {/* Two-Line Date Stamp */}
                        <div className="w-10 h-10 rounded border border-gray-200 bg-white flex flex-col items-center justify-center shrink-0 leading-none">
                          <span className="text-[9px] font-bold text-gray-400 uppercase">
                            {monthShort}
                          </span>
                          <span className="text-sm font-bold text-gray-800 mt-0.5 tabular-nums">
                            {dayStr}
                          </span>
                        </div>

                        {/* Category icon */}
                        <div className="w-8 h-8 rounded border border-gray-200 bg-gray-50 flex items-center justify-center text-sm shrink-0">
                          {CATEGORY_ICONS[t.category] || '📦'}
                        </div>

                        {/* Details */}
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-xs text-gray-900 truncate group-hover:text-[#1CC29F] transition-colors">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-gray-400 mt-0.5 truncate">
                            <span className="text-gray-600 font-medium">
                              {t.groupEmoji} {t.groupName}
                            </span>
                            <span> • </span>
                            <span>
                              {t.isPaidByMe ? 'You paid' : `${t.paidByName} paid`}{' '}
                              <strong className="text-gray-700 tabular-nums">{formatCurrency(t.amount)}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Right side status */}
                        <div className="text-right shrink-0">
                          {t.myNet > 0.01 ? (
                            <div>
                              <span className="text-[10px] text-gray-400 block font-medium uppercase tracking-tight">
                                you lent
                              </span>
                              <span className="text-xs font-bold text-[#059669] tabular-nums">
                                +{formatCurrency(t.myNet)}
                              </span>
                            </div>
                          ) : t.myNet < -0.01 ? (
                            <div>
                              <span className="text-[10px] text-gray-400 block font-medium uppercase tracking-tight">
                                you borrowed
                              </span>
                              <span className="text-xs font-bold text-[#DC2626] tabular-nums">
                                -{formatCurrency(Math.abs(t.myNet))}
                              </span>
                            </div>
                          ) : t.isPaidByMe ? (
                            <div>
                              <span className="text-[10px] text-gray-400 block font-medium uppercase tracking-tight">
                                you paid
                              </span>
                              <span className="text-xs font-semibold text-gray-700 tabular-nums">
                                {formatCurrency(t.amount)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-gray-400 font-medium">—</span>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Statement Export Modal ── */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 shadow-xl border border-gray-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <h3 className="font-bold text-gray-900 text-sm">
                Monthly Statement — {report.monthLabel}
              </h3>
              <button
                onClick={() => setShowReportModal(false)}
                className="p-1 text-gray-400 hover:text-gray-700 rounded"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3">
              <pre className="text-xs font-mono bg-gray-50 p-3 rounded-lg border border-gray-200 text-gray-800 whitespace-pre-wrap leading-relaxed select-all">
                {reportText}
              </pre>
            </div>

            <div className="pt-3 border-t border-gray-200 flex items-center justify-between gap-2">
              <button
                onClick={handleCopyReport}
                className="btn-secondary text-xs flex-1 inline-flex items-center justify-center gap-1.5"
              >
                {copied ? <Check size={14} className="text-[#059669]" /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy Text'}
              </button>
              <button
                onClick={handleWhatsAppShare}
                className="btn-primary text-xs flex-1 inline-flex items-center justify-center gap-1.5"
              >
                <Share2 size={14} /> Share via WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
