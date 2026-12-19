import type { Group, Balance, Settlement, ExpenseCategory, PersonalExpense } from './types';
import { format as dateFnsFormat, parseISO } from 'date-fns';

/**
 * Calculate per-member balances for a group.
 * Balance = (amount they paid for expenses + advances) - their share of expenses
 * Positive balance → they are owed money
 * Negative balance → they owe money
 */
export function calculateBalances(group: Group): Balance[] {
  const { members, expenses, advances } = group;

  const balanceMap: Record<string, Balance> = {};
  for (const m of members) {
    balanceMap[m.id] = {
      memberId: m.id,
      memberName: m.name,
      totalPaid: 0,
      totalShare: 0,
      advancePaid: 0,
      netBalance: 0,
    };
  }

  // Add expense payments
  for (const exp of expenses) {
    if (!balanceMap[exp.paidBy]) continue;
    balanceMap[exp.paidBy].totalPaid += exp.amount;

    // Calculate share per person
    const validSplitMembers = exp.splitAmong.filter((id) => balanceMap[id]);
    if (validSplitMembers.length === 0) continue;
    const share = exp.amount / validSplitMembers.length;
    for (const memberId of validSplitMembers) {
      balanceMap[memberId].totalShare += share;
    }
  }

  // Add advances
  for (const adv of advances) {
    if (!balanceMap[adv.paidBy]) continue;
    balanceMap[adv.paidBy].advancePaid += adv.amount;
    balanceMap[adv.paidBy].totalPaid += adv.amount;
  }

  // Compute net balance: positive = owed, negative = owes
  for (const b of Object.values(balanceMap)) {
    b.netBalance = b.totalPaid - b.totalShare;
  }

  return Object.values(balanceMap);
}

/**
 * Compute minimum transactions to settle all debts (greedy algorithm).
 */
export function calculateSettlements(balances: Balance[]): Settlement[] {
  // Deep copy net balances
  const nets = balances.map((b) => ({ ...b, net: b.netBalance }));

  const settlements: Settlement[] = [];

  // Separate creditors (positive) and debtors (negative)
  const creditors = nets.filter((b) => b.net > 0.005).sort((a, b) => b.net - a.net);
  const debtors = nets.filter((b) => b.net < -0.005).sort((a, b) => a.net - b.net);

  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci];
    const debtor = debtors[di];

    const amount = Math.min(creditor.net, -debtor.net);
    if (amount > 0.005) {
      settlements.push({
        from: debtor.memberId,
        fromName: debtor.memberName,
        to: creditor.memberId,
        toName: creditor.memberName,
        amount: Math.round(amount * 100) / 100,
        key: `${debtor.memberId}->${creditor.memberId}`,
      });
    }

    creditor.net -= amount;
    debtor.net += amount;

    if (Math.abs(creditor.net) < 0.005) ci++;
    if (Math.abs(debtor.net) < 0.005) di++;
  }

  return settlements;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export const CATEGORY_ICONS: Record<string, string> = {
  food: '🍔',
  transport: '🚗',
  accommodation: '🏨',
  activities: '🎯',
  shopping: '🛍️',
  utilities: '💡',
  other: '📦',
};

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  food: '#F59E0B',
  transport: '#3B82F6',
  accommodation: '#8B5CF6',
  activities: '#EC4899',
  shopping: '#10B981',
  utilities: '#F97316',
  other: '#6B7280',
};

export const CATEGORY_LABELS: Record<string, string> = {
  food: 'Food & Drinks',
  transport: 'Transport',
  accommodation: 'Accommodation',
  activities: 'Activities',
  shopping: 'Shopping',
  utilities: 'Utilities',
  other: 'Other',
};

export interface MonthExpenseItem {
  id: string;
  groupId: string | null;
  groupName: string;
  groupEmoji: string;
  title: string;
  amount: number;
  date: string;
  category: ExpenseCategory;
  paidBy: string;
  paidByName: string;
  isPaidByMe: boolean;
  isSharedWithMe: boolean;
  myShare: number;
  myNet: number;
  splitCount: number;
  splitMembers: string[];
  note?: string;
}

export interface MonthlyExpenseReport {
  monthKey: string;
  monthLabel: string;
  totalGroupSpend: number;
  personalTotal: number;
  groupShare: number;
  youPaidTotal: number;
  yourShareTotal: number;
  youLentTotal: number;
  youBorrowedTotal: number;
  netBalance: number;
  dailyAverage: number;
  transactionCount: number;
  categoryBreakdown: {
    category: ExpenseCategory;
    label: string;
    icon: string;
    color: string;
    totalAmount: number;
    yourShare: number;
    count: number;
    percentage: number;
  }[];
  dailySpend: {
    day: number;
    dateStr: string;
    dayName: string;
    totalAmount: number;
    yourShare: number;
  }[];
  transactions: MonthExpenseItem[];
}

/**
 * Calculates a detailed monthly expense analysis and report across all user groups.
 */
export function calculateMonthlyExpenseReport(
  groups: Group[],
  currentUserIdOrPhone: string,
  targetDate: Date,
  personal: PersonalExpense[] = [],
  userId?: string
): MonthlyExpenseReport {
  const targetYear = targetDate.getFullYear();
  const targetMonth = targetDate.getMonth(); // 0-indexed
  const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const monthKey = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}`;
  const monthLabel = dateFnsFormat(targetDate, 'MMMM yyyy');

  const transactions: MonthExpenseItem[] = [];
  const normalizedUserIdent = (currentUserIdOrPhone || '').trim().toLowerCase();
  const userDigits = normalizedUserIdent.replace(/\D/g, '');

  for (const group of groups) {
    // Find this user's member entry in the group
    const myMember = (userId && group.members.find((m) => m.userId === userId)) || group.members.find((m) => {
      if (m.userId && m.userId === currentUserIdOrPhone) return true;
      const mIdent = (m.phone || m.identifier || '').trim().toLowerCase();
      if (mIdent && mIdent === normalizedUserIdent) return true;
      const mDigits = mIdent.replace(/\D/g, '');
      if (mDigits && userDigits && mDigits.length >= 7 && mDigits === userDigits) return true;
      return false;
    });

    const myMemberId = myMember?.id;
    const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m.name]));

    for (const exp of group.expenses) {
      const expDate = new Date(exp.date);
      if (isNaN(expDate.getTime())) continue;
      if (expDate.getFullYear() !== targetYear || expDate.getMonth() !== targetMonth) continue;

      const isPaidByMe = Boolean(myMemberId && exp.paidBy === myMemberId);
      const isSharedWithMe = Boolean(myMemberId && exp.splitAmong.includes(myMemberId));

      const splitCount = exp.splitAmong.length || 1;
      const myShare = isSharedWithMe ? Math.round((exp.amount / splitCount) * 100) / 100 : 0;
      const myNet = (isPaidByMe ? exp.amount : 0) - myShare;

      transactions.push({
        id: exp.id,
        groupId: group.id,
        groupName: group.name,
        groupEmoji: group.emoji,
        title: exp.title,
        amount: exp.amount,
        date: exp.date,
        category: exp.category,
        paidBy: exp.paidBy,
        paidByName: memberMap[exp.paidBy] || 'Someone',
        isPaidByMe,
        isSharedWithMe,
        myShare,
        myNet,
        splitCount,
        splitMembers: exp.splitAmong.map((id) => memberMap[id] || 'Unknown'),
        note: exp.note,
      });
    }
  }

  // A private purchase is paid and consumed in full, never lent or borrowed.
  // Use local calendar dates so 1 January stays in January in every time zone.
  for (const item of personal) {
    if (!item.date.startsWith(monthKey + '-') || isNaN(parseISO(item.date).getTime())) continue;
    transactions.push({
      ...item, groupId: null, groupName: 'Personal', groupEmoji: '',
      date: item.date + 'T00:00:00', paidBy: 'self', paidByName: 'You',
      isPaidByMe: true, isSharedWithMe: false, myShare: item.amount, myNet: 0,
      splitCount: 1, splitMembers: ['You'],
    });
  }

  // Sort descending by date
  transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  let totalGroupSpend = 0;
  let personalPaise = 0;
  let youPaidTotal = 0;
  let yourShareTotal = 0;
  let youLentTotal = 0;
  let youBorrowedTotal = 0;

  for (const t of transactions) {
    if (t.groupId === null) {
      personalPaise += Math.round(t.amount * 100);
      continue;
    }
    totalGroupSpend += t.amount;
    if (t.isPaidByMe) youPaidTotal += t.amount;
    yourShareTotal += t.myShare;
    if (t.myNet > 0) youLentTotal += t.myNet;
    if (t.myNet < 0) youBorrowedTotal += Math.abs(t.myNet);
  }

  const netBalance = youPaidTotal - yourShareTotal;
  const groupShare = yourShareTotal;
  const personalTotal = personalPaise / 100;
  yourShareTotal = (Math.round(groupShare * 100) + personalPaise) / 100;
  youPaidTotal = (Math.round(youPaidTotal * 100) + personalPaise) / 100;
  const now = new Date();
  const isCurrentMonth = now.getFullYear() === targetYear && now.getMonth() === targetMonth;
  const passedDays = isCurrentMonth ? Math.max(1, now.getDate()) : daysInMonth;
  const dailyAverage = Math.round((yourShareTotal / passedDays) * 100) / 100;

  // Category breakdown
  const categoryMap: Record<
    ExpenseCategory,
    { total: number; yourShare: number; count: number }
  > = {
    food: { total: 0, yourShare: 0, count: 0 },
    transport: { total: 0, yourShare: 0, count: 0 },
    accommodation: { total: 0, yourShare: 0, count: 0 },
    activities: { total: 0, yourShare: 0, count: 0 },
    shopping: { total: 0, yourShare: 0, count: 0 },
    utilities: { total: 0, yourShare: 0, count: 0 },
    other: { total: 0, yourShare: 0, count: 0 },
  };

  for (const t of transactions) {
    const cat = categoryMap[t.category] ? t.category : 'other';
    categoryMap[cat].total += t.amount;
    categoryMap[cat].yourShare += t.myShare;
    categoryMap[cat].count += 1;
  }

  const categoryBreakdown = (Object.keys(categoryMap) as ExpenseCategory[])
    .map((cat) => {
      const data = categoryMap[cat];
      const baseTotal = yourShareTotal > 0 ? yourShareTotal : totalGroupSpend;
      const compareAmount = yourShareTotal > 0 ? data.yourShare : data.total;
      const percentage = baseTotal > 0 ? Math.round((compareAmount / baseTotal) * 100) : 0;
      return {
        category: cat,
        label: CATEGORY_LABELS[cat] || cat,
        icon: CATEGORY_ICONS[cat] || '📦',
        color: CATEGORY_COLORS[cat] || '#6B7280',
        totalAmount: data.total,
        yourShare: data.yourShare,
        count: data.count,
        percentage,
      };
    })
    .sort((a, b) => b.yourShare - a.yourShare || b.totalAmount - a.totalAmount);

  // Daily spend breakdown for the entire month
  const dailyMap: Record<number, { total: number; yourShare: number }> = {};
  for (let d = 1; d <= daysInMonth; d++) {
    dailyMap[d] = { total: 0, yourShare: 0 };
  }

  for (const t of transactions) {
    const day = new Date(t.date).getDate();
    if (dailyMap[day]) {
      dailyMap[day].total += t.amount;
      dailyMap[day].yourShare += t.myShare;
    }
  }

  const dailySpend = Object.entries(dailyMap).map(([dayStr, data]) => {
    const day = Number(dayStr);
    const dateObj = new Date(targetYear, targetMonth, day);
    return {
      day,
      dateStr: dateFnsFormat(dateObj, 'yyyy-MM-dd'),
      dayName: dateFnsFormat(dateObj, 'EEE'),
      totalAmount: data.total,
      yourShare: data.yourShare,
    };
  });

  return {
    monthKey,
    monthLabel,
    totalGroupSpend,
    personalTotal,
    groupShare,
    youPaidTotal,
    yourShareTotal,
    youLentTotal,
    youBorrowedTotal,
    netBalance,
    dailyAverage,
    transactionCount: transactions.length,
    categoryBreakdown,
    dailySpend,
    transactions,
  };
}

/**
 * Generates an exportable / shareable text report for a month's expenses.
 */
export function generateMonthlyReportSummary(
  report: MonthlyExpenseReport,
  userName: string
): string {
  const div = '━━━━━━━━━━━━━━━━━━━━━━';
  const thin = '─────────────────────';
  const lines: string[] = [];

  lines.push(`📊 *SPLITKARO MONTHLY EXPENSE REPORT*`);
  lines.push(`📅 *${report.monthLabel}*`);
  lines.push(`👤 Member: *${userName}*`);
  lines.push(div);
  lines.push('');

  lines.push(`💰 *FINANCIAL SUMMARY*`);
  lines.push(thin);
  lines.push(`• Total Expenses: *${report.transactionCount} transactions*`);
  lines.push(`• Total Shared Spend: *${formatCurrency(report.totalGroupSpend)}*`);
  if (report.personalTotal) {
    lines.push(`• Your Group Share: *${formatCurrency(report.groupShare)}*`);
    lines.push(`• Personal Expenses: *${formatCurrency(report.personalTotal)}*`);
  }
  lines.push(`• Paid by You: *${formatCurrency(report.youPaidTotal)}*`);
  lines.push(`• Your Total Spending: *${formatCurrency(report.yourShareTotal)}*`);
  lines.push(`• Daily Average Share: *${formatCurrency(report.dailyAverage)} / day*`);
  lines.push('');

  if (report.netBalance > 0.01) {
    lines.push(`✅ *Net Settlement: You are owed ${formatCurrency(report.netBalance)}*`);
  } else if (report.netBalance < -0.01) {
    lines.push(`❌ *Net Settlement: You owe ${formatCurrency(Math.abs(report.netBalance))}*`);
  } else {
    lines.push(`✅ *Net Settlement: All settled up!*`);
  }
  lines.push('');

  const activeCategories = report.categoryBreakdown.filter((c) => c.count > 0);
  if (activeCategories.length > 0) {
    lines.push(`🏷️ *CATEGORY BREAKDOWN*`);
    lines.push(thin);
    for (const c of activeCategories) {
      lines.push(
        `${c.icon} *${c.label}*: ${formatCurrency(report.yourShareTotal ? c.yourShare : c.totalAmount)} (${c.percentage}%) · ${c.count} items`
      );
    }
    lines.push('');
  }

  if (report.transactions.length > 0) {
    lines.push(`🧾 *TOP EXPENSES*`);
    lines.push(thin);
    const topExpenses = [...report.transactions]
      .sort((a, b) => (b.myShare || b.amount) - (a.myShare || a.amount))
      .slice(0, 8);

    for (const t of topExpenses) {
      const dateFormatted = dateFnsFormat(new Date(t.date), 'dd MMM');
      const actionText = t.isPaidByMe ? 'You paid' : `${t.paidByName} paid`;
      lines.push(`• ${t.title} [${t.groupName}] — *${formatCurrency(t.amount)}*`);
      lines.push(`  (${dateFormatted} · ${actionText} · Your share: ${formatCurrency(t.myShare)})`);
    }
    lines.push('');
  }

  lines.push(div);
  lines.push(`_Generated by SplitKaro Expense Tracker_`);
  lines.push(`_${dateFnsFormat(new Date(), 'dd MMM yyyy, hh:mm a')}_`);

  return lines.join('\n');
}

/**
 * Generate a personal bill text for a single member — suitable for WhatsApp.
 */
export function generatePersonalBill(group: Group, memberId: string): string {
  const member = group.members.find((m) => m.id === memberId);
  if (!member) return '';

  const allBalances = calculateBalances(group);
  const allSettlements = calculateSettlements(allBalances);
  const b = allBalances.find((x) => x.memberId === memberId);
  if (!b) return '';

  const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m]));
  const isPos = b.netBalance > 0.01;
  const isNeg = b.netBalance < -0.01;

  // Expenses this member paid for
  const paidExpenses = group.expenses.filter((e) => e.paidBy === memberId);
  // Expenses this member is split into
  const sharedExpenses = group.expenses.filter((e) => e.splitAmong.includes(memberId));
  // Advances this member gave
  const myAdvances = group.advances.filter((a) => a.paidBy === memberId);
  // Settlements involving this member
  const mySettlements = allSettlements.filter((s) => s.from === memberId || s.to === memberId);

  const div = '━━━━━━━━━━━━━━━━━━━━━━';
  const thin = '─────────────────────';
  const lines: string[] = [];

  lines.push(`👋 Hi *${member.name}*!`);
  lines.push('');
  lines.push(`Here's your personal bill for`);
  lines.push(`${group.emoji} *${group.name}*`);
  lines.push(div);
  lines.push('');

  // Their share breakdown
  if (sharedExpenses.length > 0) {
    lines.push(`📋 *YOUR EXPENSE SHARE*`);
    lines.push(thin);
    for (const e of sharedExpenses) {
      const share = e.amount / e.splitAmong.length;
      const payer = memberMap[e.paidBy];
      const youPaid = e.paidBy === memberId;
      lines.push(
        `${CATEGORY_ICONS[e.category]} ${e.title}` +
        ` — *${formatCurrency(share)}*` +
        (youPaid ? ' _(you paid)_' : ` _(paid by ${payer?.name ?? '?'})_`)
      );
    }
    lines.push(`📊 *Total share: ${formatCurrency(b.totalShare)}*`);
    lines.push('');
  }

  // What they actually paid
  if (paidExpenses.length > 0) {
    lines.push(`💳 *YOU PAID FOR*`);
    lines.push(thin);
    for (const e of paidExpenses) {
      lines.push(`${CATEGORY_ICONS[e.category]} ${e.title} — *${formatCurrency(e.amount)}*`);
    }
    lines.push(`💰 *Total paid: ${formatCurrency(paidExpenses.reduce((s, e) => s + e.amount, 0))}*`);
    lines.push('');
  }

  // Advances
  if (myAdvances.length > 0) {
    lines.push(`🤝 *YOUR ADVANCE PAYMENTS*`);
    lines.push(thin);
    for (const a of myAdvances) {
      lines.push(`💰 ${a.note} — *${formatCurrency(a.amount)}*`);
    }
    lines.push('');
  }

  // Net summary
  lines.push(`📊 *YOUR SUMMARY*`);
  lines.push(thin);
  lines.push(`Total paid (expenses + advance): *${formatCurrency(b.totalPaid)}*`);
  lines.push(`Your share of all expenses: *${formatCurrency(b.totalShare)}*`);
  lines.push(
    isPos
      ? `✅ *Net: You get back ${formatCurrency(b.netBalance)}*`
      : isNeg
      ? `❌ *Net: You owe ${formatCurrency(Math.abs(b.netBalance))}*`
      : `✅ *Net: You are fully settled!*`
  );
  lines.push('');

  // Action items
  if (mySettlements.length > 0) {
    lines.push(`💳 *WHAT YOU NEED TO DO*`);
    lines.push(thin);
    for (const s of mySettlements) {
      if (s.from === memberId) {
        lines.push(`👉 Pay *${s.toName}*: *${formatCurrency(s.amount)}*`);
      } else {
        lines.push(`✅ Receive from *${s.fromName}*: *${formatCurrency(s.amount)}*`);
      }
    }
    lines.push('');
  } else {
    lines.push(`🎉 *No action needed — you're all settled!*`);
    lines.push('');
  }

  lines.push(div);
  lines.push(`_Generated by SplitKaro Expense Tracker_`);
  lines.push(`_${dateFnsFormat(new Date(), 'dd MMM yyyy, hh:mm a')}_`);

  return lines.join('\n');
}

/**
 * Generate a plain-text receipt suitable for WhatsApp / SMS messaging.
 */
export function generateTextReceipt(group: Group): string {
  const balances = calculateBalances(group);
  const settlements = calculateSettlements(balances);
  const settledPairs = group.settledPairs ?? [];
  const completedSettlements = settlements.filter((settlement) => settledPairs.includes(settlement.key));
  const pendingSettlements = settlements.filter((settlement) => !settledPairs.includes(settlement.key));
  const totalExpenses = group.expenses.reduce((s, e) => s + e.amount, 0);
  const totalAdvances = group.advances.reduce((s, a) => s + a.amount, 0);
  const memberMap = Object.fromEntries(group.members.map((m) => [m.id, m]));
  const isSettled = pendingSettlements.length === 0;
  const now = dateFnsFormat(new Date(), 'dd MMM yyyy, hh:mm a');

  const lines: string[] = [];

  const div = '━━━━━━━━━━━━━━━━━━━━━━';
  const thin = '─────────────────────';

  lines.push(`*SplitKaro Group Receipt*`);
  lines.push(div);
  lines.push(`${group.emoji} *${group.name}*`);
  if (group.description) lines.push(`📝 ${group.description}`);
  lines.push(`👥 Members: ${group.members.map((m) => m.name).join(', ')}`);
  lines.push(`🗓️ Generated: ${now}`);
  lines.push('');

  lines.push(`📊 *SUMMARY*`);
  lines.push(thin);
  lines.push(`💰 Total Expenses: *${formatCurrency(totalExpenses)}*`);
  if (totalAdvances > 0) lines.push(`🤝 Advance Pool: *${formatCurrency(totalAdvances)}*`);
  lines.push(`📌 Status: ${isSettled ? '✅ All Settled!' : `⏳ ${pendingSettlements.length} payment(s) pending`}`);
  if (completedSettlements.length > 0) {
    lines.push(`✅ Payments marked paid: ${completedSettlements.length}`);
  }
  lines.push('');

  // Per-member breakdown
  lines.push(`👤 *INDIVIDUAL BREAKDOWN*`);
  lines.push(thin);
  for (const b of balances) {
    const settledPaid = completedSettlements
      .filter((settlement) => settlement.from === b.memberId)
      .reduce((sum, settlement) => sum + settlement.amount, 0);
    const settledReceived = completedSettlements
      .filter((settlement) => settlement.to === b.memberId)
      .reduce((sum, settlement) => sum + settlement.amount, 0);
    const outstandingBalance = b.netBalance + settledPaid - settledReceived;
    const isPos = outstandingBalance > 0.01;
    const isNeg = outstandingBalance < -0.01;
    lines.push(`*${b.memberName}*`);
    lines.push(`  💳 Paid for expenses: ${formatCurrency(b.totalPaid - b.advancePaid)}`);
    if (b.advancePaid > 0) lines.push(`  🤝 Advance given: ${formatCurrency(b.advancePaid)}`);
    lines.push(`  📤 Their share: ${formatCurrency(b.totalShare)}`);
    lines.push(
      isPos
        ? `  ✅ Gets back: *${formatCurrency(outstandingBalance)}*`
        : isNeg
        ? `  ❌ Should pay: *${formatCurrency(Math.abs(outstandingBalance))}*`
        : `  ✅ All squared up`
    );
    lines.push('');
  }

  // Expense log
  if (group.expenses.length > 0) {
    lines.push(`🧾 *EXPENSE LOG*`);
    lines.push(thin);
    for (const exp of [...group.expenses].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    )) {
      const payer = memberMap[exp.paidBy];
      lines.push(
        `${CATEGORY_ICONS[exp.category]} ${exp.title} — *${formatCurrency(exp.amount)}* (paid by ${payer?.name ?? '?'})`
      );
    }
    lines.push(`   *Total: ${formatCurrency(totalExpenses)}*`);
    lines.push('');
  }

  // Advance log
  if (group.advances.length > 0) {
    lines.push(`💰 *ADVANCE PAYMENTS*`);
    lines.push(thin);
    for (const adv of group.advances) {
      const payer = memberMap[adv.paidBy];
      lines.push(`🤝 ${adv.note} — *${formatCurrency(adv.amount)}* (by ${payer?.name ?? '?'})`);
    }
    lines.push('');
  }

  // Settlements
  lines.push(`💳 *SETTLEMENT INSTRUCTIONS*`);
  lines.push(thin);
  if (isSettled) {
    lines.push(`🎉 Everyone is settled! No payments needed.`);
  } else {
    if (completedSettlements.length > 0) {
      lines.push(`✅ Completed payments: ${completedSettlements.length}`);
    }
    for (const s of pendingSettlements) {
      lines.push(`👉 *${s.fromName}* pays *${s.toName}* → *${formatCurrency(s.amount)}*`);
    }
  }
  lines.push('');
  lines.push(div);
  lines.push(`_Powered by SplitKaro Expense Tracker_`);

  return lines.join('\n');
}
