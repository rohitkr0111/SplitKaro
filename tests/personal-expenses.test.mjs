import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMonthlyExpenseReport, generateTextReceipt, generateMonthlyReportSummary } from '../src/utils.ts';
import { personalLedger, validAmount } from '../src/lib/personalExpenses.ts';

const feb = new Date(2024, 1, 1);
const lunch = { id: 'a', category: 'food', title: 'Lunch', amount: 87.50, date: '2024-02-29' };
const report = (personal, groups = []) => calculateMonthlyExpenseReport(groups, 'me', feb, personal, 'me');

test('self-only purchases stay on the local calendar and in the selected month', () => {
  const month = report([lunch, { ...lunch, id: 'b', amount: 0.11, date: '2024-02-01' },
    { ...lunch, id: 'c', date: '2024-03-01' }, { ...lunch, id: 'd', date: '2023-02-01' }]);
  assert.equal(month.personalTotal, 87.61);
  assert.equal(month.transactionCount, 2);
  assert.equal(month.totalGroupSpend, 0);
  assert.equal(month.netBalance, 0);
  assert.equal(month.dailySpend[0].yourShare, 0.11);
  assert.equal(month.dailySpend[28].yourShare, 87.50);
  assert.equal(month.categoryBreakdown[0].percentage, 100);
  assert.equal(month.dailyAverage, 3.02);
});

test('private spending contributes to personal analytics, never to group debt or receipts', () => {
  const group = {
    id: 'g', name: 'Trip', emoji: '🚙', advances: [], settledPairs: [],
    members: [{ id: '1', userId: 'me', name: 'Me' }, { id: '2', name: 'Friend' }],
    expenses: [{ id: 'e', date: '2024-02-14T12:00:00', title: 'Train', category: 'transport',
      amount: 120, paidBy: '2', splitAmong: ['1','2'] }],
  };
  const month = report([lunch], [group]);
  assert.equal(month.groupShare, 60);
  assert.equal(month.personalTotal, 87.5);
  assert.equal(month.yourShareTotal, 147.5);
  assert.equal(month.youPaidTotal, 87.5);
  assert.equal(month.totalGroupSpend, 120);
  assert.equal(month.youBorrowedTotal, 60);
  assert.equal(month.youLentTotal, 0);
  assert.equal(month.netBalance, -60);
  assert.doesNotMatch(generateTextReceipt(group), /Lunch/);
  assert.doesNotMatch(generateMonthlyReportSummary(report([], [group]), 'Me'), /Lunch/);
  assert.match(generateMonthlyReportSummary(month, 'Me'), /Lunch/);
});

test('rejects invalid rupee values and sub-paise precision', () => {
  for (const value of ['', '0', '0.00', '1.001', '-1', '1e2', 'Infinity', '10000000000']) {
    assert.equal(validAmount(value), false, value);
  }
  for (const value of ['0.01', '2', '100.5', '9999999999.99']) assert.ok(validAmount(value));
});

test('device fallback is separate per auth UUID; edits move expenses across months', async () => {
  const store = new Map();
  const device = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) };
  const missing = { error: { code: 'PGRST205' } };
  const query = { select: () => query, eq: () => query, gte: () => query, lte: () => query,
    order: () => query, range: () => missing, limit: () => missing };
  const client = { from: () => query };
  const a = personalLedger(client, 'alice', device);
  const b = personalLedger(client, 'bob', device);
  const { storage } = await a.load('2024-02');
  assert.equal(storage, 'device');
  await a.change(storage, 'add', lunch);
  assert.deepEqual((await b.load('2024-02')).items, []);
  await assert.rejects(b.change(storage, 'delete', lunch));
  assert.deepEqual((await a.load('2024-02')).items, [lunch]);
  const updated = { ...lunch, date: '2024-03-02', amount: 10 };
  await a.change(storage, 'edit', updated);
  assert.deepEqual((await a.load('2024-02')).items, []);
  assert.deepEqual((await a.load('2024-03')).items, [updated]);
  await a.change(storage, 'delete', updated);
  assert.deepEqual((await a.load('2024-03')).items, []);
});
