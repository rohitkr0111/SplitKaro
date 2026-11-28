import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { useAuth } from '../auth';
import { calculateBalances, formatCurrency } from '../utils';
import { AvatarStack } from '../components/Avatar';
import {
  Plus,
  ChevronRight,
  Database,
  BarChart3,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
} from 'lucide-react';

export const Home: React.FC = () => {
  const groups = useStore((s) => s.groups);
  const schemaError = useStore((s) => s.schemaError);
  const { user } = useAuth();

  const totalGroups = groups.length;
  const totalExpenses = groups.reduce((s, g) => s + g.expenses.reduce((a, e) => a + e.amount, 0), 0);

  const userIdentifier = user?.email || user?.phone || user?.user_metadata?.identifier || '';
  const userDigits = userIdentifier.replace(/\D/g, '');

  // Calculate user's overall net balance across all groups
  let overallOwedToMe = 0;
  let overallIOwe = 0;

  for (const g of groups) {
    const myMember = g.members.find((m) => {
      if (m.userId && user?.id && m.userId === user.id) return true;
      const mIdent = (m.phone || m.identifier || '').trim().toLowerCase();
      if (mIdent && mIdent === userIdentifier.toLowerCase()) return true;
      const mDigits = mIdent.replace(/\D/g, '');
      if (mDigits && userDigits && mDigits.length >= 7 && mDigits === userDigits) return true;
      return false;
    });
    if (!myMember) continue;
    const balances = calculateBalances(g);
    const myBal = balances.find((b) => b.memberId === myMember.id);
    if (!myBal) continue;
    if (myBal.netBalance > 0.01) {
      overallOwedToMe += myBal.netBalance;
    } else if (myBal.netBalance < -0.01) {
      overallIOwe += Math.abs(myBal.netBalance);
    }
  }

  const overallNet = overallOwedToMe - overallIOwe;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 pb-20">
      {/* ── Schema Alert ── */}
      {schemaError && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <div className="flex items-start gap-2.5">
            <Database size={16} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Database tables missing in Supabase</p>
              <p className="mb-2">Run <code>supabase/schema.sql</code> in your Supabase SQL Editor to create the required tables.</p>
            </div>
          </div>
        </div>
      )}

      {groups.length === 0 ? (
        /* ── Empty State ── */
        <div className="bg-white border border-gray-200 rounded-xl p-8 sm:p-12 text-center max-w-lg mx-auto my-8">
          <img
            src="/icon.png"
            alt="SplitWise"
            className="w-14 h-14 mx-auto mb-3 object-contain"
          />
          <h2 className="text-lg font-bold text-gray-900 mb-1">No groups yet</h2>
          <p className="text-xs text-gray-500 mb-6 max-w-xs mx-auto">
            Create a group for your trip, apartment, or outing to split bills and track settlements.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-2">
            <Link
              to="/groups/new"
              className="btn-primary inline-flex items-center justify-center gap-1.5"
            >
              <Plus size={16} /> Create Group
            </Link>
            <Link
              to="/analytics"
              className="btn-secondary inline-flex items-center justify-center gap-1.5"
            >
              <BarChart3 size={16} /> Monthly Tracker
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* ── Executive Account Summary Card ── */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 mb-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div>
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">
                  Total Balance
                </span>
                {overallNet > 0.01 ? (
                  <div className="text-2xl sm:text-3xl font-bold text-[#059669] flex items-center gap-1.5 tabular-nums">
                    <ArrowUpRight size={24} className="stroke-[2.5]" />
                    <span>+{formatCurrency(overallNet)}</span>
                  </div>
                ) : overallNet < -0.01 ? (
                  <div className="text-2xl sm:text-3xl font-bold text-[#DC2626] flex items-center gap-1.5 tabular-nums">
                    <ArrowDownLeft size={24} className="stroke-[2.5]" />
                    <span>-{formatCurrency(Math.abs(overallNet))}</span>
                  </div>
                ) : (
                  <div className="text-2xl sm:text-3xl font-bold text-gray-800 flex items-center gap-1.5 tabular-nums">
                    <CheckCircle2 size={24} className="text-[#059669]" />
                    <span>All settled up</span>
                  </div>
                )}
                <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                  <span>
                    Owed to you: <strong className="text-gray-700 tabular-nums">{formatCurrency(overallOwedToMe)}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    You owe: <strong className="text-gray-700 tabular-nums">{formatCurrency(overallIOwe)}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to="/analytics"
                  className="btn-secondary text-xs py-2 px-3 inline-flex items-center gap-1.5"
                >
                  <BarChart3 size={14} />
                  <span>Monthly Report</span>
                </Link>
                <Link
                  to="/groups/new"
                  className="btn-primary text-xs py-2 px-3 inline-flex items-center gap-1.5"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>New Group</span>
                </Link>
              </div>
            </div>

            {/* Micro overview bar */}
            <div className="flex items-center justify-between pt-3 text-xs text-gray-500 font-medium">
              <span>{totalGroups} {totalGroups === 1 ? 'active group' : 'active groups'}</span>
              <span>Total shared expenditure: <strong className="text-gray-800 tabular-nums">{formatCurrency(totalExpenses)}</strong></span>
            </div>
          </div>

          {/* ── Groups Ledger Table ── */}
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wide">
              Your Groups
            </h2>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100 overflow-hidden shadow-sm">
            {[...groups].reverse().map((group) => {
              const balances = calculateBalances(group);
              const totalExp = group.expenses.reduce((s, e) => s + e.amount, 0);

              const myMember = group.members.find((m) => {
                if (m.userId && user?.id && m.userId === user.id) return true;
                const mIdent = (m.phone || m.identifier || '').trim().toLowerCase();
                if (mIdent && mIdent === userIdentifier.toLowerCase()) return true;
                const mDigits = mIdent.replace(/\D/g, '');
                if (mDigits && userDigits && mDigits.length >= 7 && mDigits === userDigits) return true;
                return false;
              });

              const myBal = myMember ? balances.find((b) => b.memberId === myMember.id) : null;
              const net = myBal?.netBalance ?? 0;

              return (
                <Link
                  key={group.id}
                  to={`/groups/${group.id}`}
                  className="p-4 flex items-center gap-3.5 hover:bg-gray-50/80 transition-colors group"
                >
                  {/* Group icon tile */}
                  <div className="w-10 h-10 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center text-xl shrink-0">
                    {group.emoji}
                  </div>

                  {/* Group info */}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm text-gray-900 truncate group-hover:text-[#1CC29F] transition-colors">
                      {group.name}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500">
                      <AvatarStack members={group.members} max={3} />
                      <span>{group.members.length} members</span>
                      <span>•</span>
                      <span>Total {formatCurrency(totalExp)}</span>
                    </div>
                  </div>

                  {/* Balance on right */}
                  <div className="text-right shrink-0">
                    {net > 0.01 ? (
                      <div>
                        <span className="text-[10px] text-gray-400 block font-medium uppercase tracking-tight">
                          you are owed
                        </span>
                        <span className="text-sm font-bold text-[#059669] tabular-nums">
                          +{formatCurrency(net)}
                        </span>
                      </div>
                    ) : net < -0.01 ? (
                      <div>
                        <span className="text-[10px] text-gray-400 block font-medium uppercase tracking-tight">
                          you owe
                        </span>
                        <span className="text-sm font-bold text-[#DC2626] tabular-nums">
                          -{formatCurrency(Math.abs(net))}
                        </span>
                      </div>
                    ) : (
                      <div>
                        <span className="text-xs text-gray-400 font-medium">settled</span>
                      </div>
                    )}
                  </div>

                  <ChevronRight size={16} className="text-gray-300 group-hover:text-gray-500 transition-colors" />
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
