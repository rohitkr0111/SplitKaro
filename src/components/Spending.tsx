import { Link } from 'react-router-dom';
import { ArrowLeft, BusFront, Gamepad2, House, Package, ShoppingBag, Utensils, Zap } from 'lucide-react';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import type { ReactNode } from 'react';
import type { ExpenseCategory } from '../types';
import { formatCurrency, type MonthExpenseItem } from '../utils';

export const palette = {
  food: '#ff773b', transport: '#586df6', accommodation: '#06a78c',
  activities: '#965af5', shopping: '#f7af21', utilities: '#0badd6', other: '#f24980',
};
const icons = { food: Utensils, transport: BusFront, accommodation: House, activities: Gamepad2, shopping: ShoppingBag, utilities: Zap, other: Package };

export function CategoryIcon({ category }: { category: ExpenseCategory }) {
  const Icon = icons[category] ?? Package;
  return <span className="expense-symbol" style={{ backgroundColor: palette[category] ?? palette.other }}><Icon size={21} strokeWidth={2} /></span>;
}

export function DayLabel({ date }: { date: string }) {
  const d = parseISO(date);
  return isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'd MMM yyyy');
}

export function ExpenseRow({ item, recent = false }: { item: MonthExpenseItem; recent?: boolean }) {
  const self = item.groupId === null;
  const date = parseISO(item.date);
  const status = self ? 'Personal' : item.myNet > 0.01 ? 'You lent' : item.myNet < -0.01 ? 'You borrowed' : item.isPaidByMe ? 'You paid' : 'Group total';
  const showNet = !self && Math.abs(item.myNet) > 0.01;
  const month = format(date, 'yyyy-MM');
  return (
    <Link className="money-row" aria-label={self ? 'Edit personal expense: ' + item.title : undefined}
      to={self ? '/transactions?month=' + month + '&personal=' + item.id : '/groups/' + item.groupId}>
      <CategoryIcon category={item.category} />
      <span className="money-info">
        <strong>{item.title}</strong>
        <small>{recent ? <DayLabel date={item.date} /> : self ? item.note || 'Personal' : item.groupName + ' · ' + (item.isPaidByMe ? 'You' : item.paidByName) + ' paid ' + formatCurrency(item.amount)}</small>
      </span>
      <span className="money-amount">
        <strong className={item.myNet > 0.01 ? 'sk-positive' : ''}>
          {showNet && item.myNet > 0 ? '+' : self || showNet || item.isPaidByMe ? '−' : ''}{formatCurrency(showNet ? Math.abs(item.myNet) : item.amount)}
        </strong>
        <small>{status}</small>
      </span>
    </Link>
  );
}

export function PageHeading({ title, children, back = '/' }: { title: string; children?: ReactNode; back?: string }) {
  return <div className="page-heading">
    <Link aria-label="Back" to={back} className="sk-icon"><ArrowLeft size={22}/></Link>
    <h1>{title}</h1>
    {children}
  </div>;
}
