import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { addMonths, format, isSameMonth, subMonths } from 'date-fns';
import {
  ArrowRight, ChevronLeft, ChevronRight, CirclePlus, Copy, FileText, Search, Share2, X,
} from 'lucide-react';
import { useAuth } from '../auth';
import { PersonalExpenseForm } from '../components/PersonalExpenseForm';
import { CategoryIcon, DayLabel, ExpenseRow, PageHeading } from '../components/Spending';
import { SpendingChart } from '../components/SpendingChart';
import { useToast } from '../components/Toast';
import { useMonthlySpending } from '../lib/useMonthlySpending';
import type { PersonalExpense } from '../types';
import {
  calculateMonthlyExpenseReport, formatCurrency, generateMonthlyReportSummary, CATEGORY_LABELS,
  type MonthExpenseItem,
} from '../utils';

const filters = {
  all: 'All', personal: 'Personal', shared: 'Groups', paid: 'Paid by you', lent: 'You lent', borrowed: 'You borrowed',
};

export function ExpenseTracker({ activity = false }: { activity?: boolean }) {
  const { displayName } = useAuth();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const editor = params.get('personal');
  const selected = params.get('month') ?? '';
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(selected) ? selected : format(new Date(), 'yyyy-MM');
  const { report, currentDate, groups, identifier, userId, current, ledger, setPersonal, loadError, retry } = useMonthlySpending(month);
  const [search, setSearch] = useState('');
  const [includePrivate, setIncludePrivate] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const filter = params.get('filter') || 'all';
  const category = params.get('category') || '';
  const isCurrent = isSameMonth(currentDate, new Date());
  const editing = current?.items.find(item => item.id === editor);
  const activityUrl = '/transactions?month=' + month;

  function changeParam(key: string, value: string, replace = true) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace });
  }

  useEffect(() => {
    if (showReport) dialog.current?.showModal();
  }, [showReport]);

  const transactions = useMemo(() => {
    const byDate = new Map<string, MonthExpenseItem[]>();
    const query = search.trim().toLowerCase();
    for (const item of report.transactions) {
      if (category && item.category !== category) continue;
      if (filter === 'personal' && item.groupId !== null) continue;
      if (filter === 'shared' && item.groupId === null) continue;
      if (filter === 'paid' && !item.isPaidByMe) continue;
      if (filter === 'lent' && item.myNet <= 0) continue;
      if (filter === 'borrowed' && item.myNet >= 0) continue;
      if (query && ![item.title, item.groupName, item.paidByName, item.note, CATEGORY_LABELS[item.category]]
        .some(value => value?.toLowerCase().includes(query))) continue;
      const key = format(new Date(item.date), 'yyyy-MM-dd');
      if (!byDate.has(key)) byDate.set(key, []);
      byDate.get(key)!.push(item);
    }
    return Array.from(byDate);
  }, [report, search, category, filter]);

  const reportText = useMemo(() => {
    if (!showReport) return '';
    const exported = includePrivate ? report : calculateMonthlyExpenseReport(groups, identifier, currentDate, [], userId);
    return generateMonthlyReportSummary(exported, displayName || 'You');
  }, [report, displayName, showReport, includePrivate, groups, identifier, currentDate, userId]);

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(reportText);
      showToast('Monthly report copied');
      dialog.current?.close();
    } catch {
      showToast('Could not copy report', 'error');
    }
  }

  async function save(item: PersonalExpense, remove: boolean) {
    if (!ledger || !current) throw new Error('Please wait for your expenses to load.');
    await ledger.change(current.storage, remove ? 'delete' : editing ? 'edit' : 'add', item);
    const nextMonth = remove ? month : item.date.slice(0, 7);
    const remaining = current.items.filter(entry => entry.id !== item.id);
    setPersonal({ ...current, items: remove ? remaining : [item, ...remaining] });
    setSearch('');
    navigate('/transactions?month=' + nextMonth + (remove ? '' : '&filter=personal'), { replace: true });
    showToast(remove ? 'Personal expense deleted' : 'Personal expense saved');
  }

  const stateNotice = loadError ? (
    <div role="alert" className="sk-notice">
      Couldn’t load personal expenses. Totals only include groups. <button onClick={retry}>Retry</button>
    </div>
  ) : !current ? <p role="status" className="sk-muted">Loading personal expenses…</p> : null;

  if (editor) {
    const cancel = () => changeParam('personal', '');
    if (!current || (editor !== 'new' && !editing)) return (
      <div className="sk-page">
        {stateNotice ?? <p>Personal expense not found.</p>}
        <button onClick={cancel} className="sk-secondary mt-3">Back</button>
      </div>
    );
    return <PersonalExpenseForm key={editor} initial={editing} onSave={save} onCancel={cancel}
      defaultDate={isCurrent ? format(new Date(), 'yyyy-MM-dd') : month + '-01'} deviceOnly={current.storage === 'device'} />;
  }

  const categories = report.categoryBreakdown.filter(c => c.count > 0);
  const addExpense = () => changeParam('personal', 'new', false);
  const changeMonth = (d: Date) => changeParam('month', format(d, 'yyyy-MM'));
  return (
    <div className="sk-page">
      <PageHeading title={activity ? 'Transactions' : 'Spending analytics'}>
        <button className="sk-icon" title="Export Statement" aria-label="Export Statement"
          onClick={() => { setIncludePrivate(false); setShowReport(true); }}>
          <FileText size={20} />
        </button>
        <button className="sk-icon sk-positive" disabled={!current} onClick={addExpense} aria-label="Add personal expense">
          <CirclePlus size={22} />
        </button>
      </PageHeading>
      <div className="month-switch">
        <button className="sk-icon" aria-label="Previous month" onClick={() => changeMonth(subMonths(currentDate, 1))}><ChevronLeft size={20} /></button>
        <strong>{report.monthLabel}</strong>
        <button className="sk-icon" aria-label="Next month" onClick={() => changeMonth(addMonths(currentDate, 1))}><ChevronRight size={20} /></button>
        {!isCurrent && <button className="reset-month" onClick={() => changeMonth(new Date())}>Current</button>}
      </div>
      {stateNotice}
      {activity ? (
        <>
          <label className="sk-search"><Search size={18} /><input type="search" placeholder="Search transactions" value={search} onChange={e => setSearch(e.target.value)} /></label>
          <div className="filter-list">
            {Object.entries(filters).map(([key, label]) => (
              <button key={key} aria-pressed={filter === key} onClick={() => changeParam('filter', key)}>{label}</button>
            ))}
            {category && <button className="clear-category" onClick={() => changeParam('category', '')}>{CATEGORY_LABELS[category]} <X size={14} /></button>}
          </div>
          {transactions.map(([day, items]) => (
            <section key={day}>
              <h2 className="day-title"><DayLabel date={day} /></h2>
              {items.map(item => <ExpenseRow key={item.id} item={item} />)}
            </section>
          ))}
          {!transactions.length && !stateNotice && (
            <div className="sk-empty">
              <Search /><strong>{search || filter !== 'all' || category ? 'No matching transactions' : 'No transactions this month'}</strong>
              <button onClick={addExpense}>Add personal expense <ArrowRight size={16} /></button>
            </div>
          )}
        </>
      ) : (
        <>
          <SpendingChart report={report} key={month} />
          <div className="section-title">
            <h2>Top spending categories</h2>
            <Link to={activityUrl}>See all <ArrowRight size={15} /></Link>
          </div>
          {categories.map(c => (
            <Link key={c.category} to={activityUrl + '&category=' + c.category} className="money-row category-row">
              <CategoryIcon category={c.category} />
              <span className="money-info"><strong>{c.label}</strong><small>{c.count} {c.count === 1 ? 'expense' : 'expenses'}</small></span>
              <span className="cat-percent">{report.yourShareTotal ? c.percentage : 0}%</span>
              <strong className="money-amount">{formatCurrency(c.yourShare)}</strong>
            </Link>
          ))}
          {!categories.length && <p className="sk-muted">No expenses this month.</p>}
          <div className="section-title"><h2>Monthly breakdown</h2></div>
          <div className="report-breakdown">
            <Link to={activityUrl + '&filter=personal'}>Personal expenses <strong>{current ? formatCurrency(report.personalTotal) : '—'}</strong></Link>
            <Link to={activityUrl + '&filter=shared'}>Your group share <strong>{formatCurrency(report.groupShare)}</strong></Link>
            <Link to={activityUrl + '&filter=paid'}>Paid by you <strong>{formatCurrency(report.youPaidTotal)}</strong></Link>
            <Link to={activityUrl + '&filter=lent'}>You lent <strong className="sk-positive">{formatCurrency(report.youLentTotal)}</strong></Link>
            <Link to={activityUrl + '&filter=borrowed'}>You borrowed <strong className="sk-negative">{formatCurrency(report.youBorrowedTotal)}</strong></Link>
            <p>Net group balance <strong>{formatCurrency(report.netBalance)}</strong></p>
          </div>
          <button className="sk-primary mt-5" onClick={addExpense} disabled={!current}>Add personal expense <CirclePlus size={18} /></button>
        </>
      )}
      {current?.storage === 'device' && <p className="sk-muted storage-note">Personal entries are saved on this device until cloud sync is set up.</p>}
      {showReport && (
        <dialog className="report-dialog" ref={dialog} onClose={() => setShowReport(false)} aria-label="Monthly statement">
          <div className="section-title">
            <h2>{report.monthLabel} statement</h2>
            <button onClick={() => dialog.current?.close()} aria-label="Close statement" className="sk-icon"><X size={19} /></button>
          </div>
          {report.personalTotal > 0 && (
            <label className="flex gap-2 items-center text-sm py-3">
              <input type="checkbox" checked={includePrivate} onChange={e => setIncludePrivate(e.target.checked)} />
              Include private personal expenses in this export
            </label>
          )}
          <pre>{reportText}</pre>
          <div className="group-tools">
            <button onClick={copyReport} className="sk-secondary"><Copy size={16} />Copy text</button>
            <a className="sk-primary" href={'https://api.whatsapp.com/send?text=' + encodeURIComponent(reportText)} target="_blank" rel="noreferrer">
              <Share2 size={16} />WhatsApp
            </a>
          </div>
        </dialog>
      )}
    </div>
  );
}
