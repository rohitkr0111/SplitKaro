import { useState } from 'react';
import { ArrowLeft, LockKeyhole, Trash2 } from 'lucide-react';
import { v4 as uuid } from 'uuid';
import { isValid, parseISO } from 'date-fns';
import { CATEGORY_ICONS, CATEGORY_LABELS } from '../utils';
import { validAmount } from '../lib/personalExpenses';
import type { ExpenseCategory, PersonalExpense } from '../types';

type Props = {
  initial?: PersonalExpense;
  defaultDate: string;
  deviceOnly: boolean;
  onCancel: () => void;
  onSave: (item: PersonalExpense, remove: boolean) => Promise<void>;
};

const field = 'block mt-1.5 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base font-normal text-gray-900 focus:outline-2 focus:outline-emerald-600';

export function PersonalExpenseForm({ initial, defaultDate, deviceOnly, onCancel, onSave }: Props) {
  const [id] = useState(() => initial?.id ?? uuid());
  const [title, setTitle] = useState(initial?.title ?? '');
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [date, setDate] = useState(initial?.date ?? defaultDate);
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category ?? 'other');
  const [note, setNote] = useState(initial?.note ?? '');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(remove = false) {
    if (busy) return;
    if (!remove) {
      if (!title.trim()) return setError('What did you spend on? Enter a title.');
      if (!validAmount(amount)) return setError('Enter a positive amount with up to two decimal places.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValid(parseISO(date))) return setError('Choose a valid date.');
    }
    setError('');
    setBusy(true);
    try {
      await onSave({ id, title: title.trim(), amount: Number(amount), date, category, note: note.trim() || undefined }, remove);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the change. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="sk-page personal-editor">
      <div className="flex items-center gap-2 mb-2">
        <button aria-label="Cancel" onClick={onCancel} disabled={busy} className="p-3 rounded-full hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-bold">{initial ? 'Edit' : 'Add'} personal expense</h1>
      </div>
      <form className="sk-form text-sm font-medium text-gray-700" onChange={() => setError('')} onSubmit={e => { e.preventDefault(); if (!confirm) void submit(); }}>
        <p className="flex items-center gap-2 mb-3 text-xs text-emerald-800">
          <LockKeyhole size={15} className="shrink-0" /> Only you. This won’t change any group balance.
        </p>
        <fieldset disabled={busy || confirm} className="min-w-0 grid gap-3">
          <label>Amount (₹)
            <input required type="text" inputMode="decimal" autoComplete="off" placeholder="0.00" value={amount}
              onChange={e => setAmount(e.target.value)} className={field + ' tabular-nums'} />
          </label>
          <label>Expense title
            <input required maxLength={120} placeholder="e.g. Lunch, rent, medicine" value={title}
              onChange={e => setTitle(e.target.value)} className={field} />
          </label>
          <div className="grid min-[480px]:grid-cols-2 gap-3">
            <label className="min-w-0">Date
              <input required type="date" min="0001-01-01" max="9999-12-31" value={date}
                onChange={e => setDate(e.target.value)} className={field} />
            </label>
            <label className="min-w-0">Category
              <select aria-label="Category" value={category} onChange={e => setCategory(e.target.value as ExpenseCategory)} className={field}>
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{CATEGORY_ICONS[value]} {label}</option>
                ))}
              </select>
            </label>
          </div>
          <label>Note (optional)
            <input maxLength={500} value={note} onChange={e => setNote(e.target.value)} className={field} />
          </label>
        </fieldset>
        {deviceOnly && <p className="sk-muted">Saved on this device for your account until cloud sync is set up.</p>}
        {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
        {confirm ? (
          <div className="mt-5" role="alert">
            <p className="mb-3">Delete this expense? This can’t be undone.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => setConfirm(false)} className="btn-secondary">Keep</button>
              <button type="button" disabled={busy} onClick={() => void submit(true)} className="rounded-xl bg-red-700 text-white font-semibold">Delete</button>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-2">
            <button type="submit" disabled={busy} className="sk-primary">
              {busy ? 'Saving…' : initial ? 'Save changes' : 'Save expense'}
            </button>
            {initial && <button type="button" disabled={busy} onClick={() => setConfirm(true)} className="flex items-center justify-center gap-2 text-red-700 py-3">
              <Trash2 size={16} /> Delete expense
            </button>}
          </div>
        )}
      </form>
    </div>
  );
}
