import { create } from 'zustand';
import type { AdvancePayment, Expense, Group, Member, MemberDraft } from './types';
import { supabase } from './lib/supabase';
import { doesMemberMatchUser } from './lib/auth-helpers';

interface StoreState {
  groups: Group[];
  loadingGroups: boolean;
  schemaError: string | null;
  loadGroups: () => Promise<void>;
  reset: () => void;
  createGroup: (name: string, description: string, emoji: string, members: MemberDraft[]) => Promise<string>;
  updateGroup: (groupId: string, updates: Partial<Pick<Group, 'name' | 'description' | 'emoji'>>) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<void>;
  addMember: (groupId: string, member: MemberDraft) => Promise<void>;
  removeMember: (groupId: string, memberId: string) => Promise<void>;
  addExpense: (groupId: string, expense: Omit<Expense, 'id' | 'groupId'>) => Promise<void>;
  updateExpense: (groupId: string, expenseId: string, updates: Partial<Omit<Expense, 'id' | 'groupId'>>) => Promise<void>;
  deleteExpense: (groupId: string, expenseId: string) => Promise<void>;
  addAdvance: (groupId: string, advance: Omit<AdvancePayment, 'id' | 'groupId'>) => Promise<void>;
  deleteAdvance: (groupId: string, advanceId: string) => Promise<void>;
  toggleSettledPair: (groupId: string, key: string) => Promise<void>;
}

const MEMBER_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#8b5cf6', '#14b8a6', '#f97316', '#84cc16'];
const assertCloud = () => { if (!supabase) throw new Error('Cloud sync is not configured.'); return supabase; };
const assertOk = (error: { message: string } | null) => { if (error) throw new Error(error.message); };

function mapGroup(raw: Record<string, any>): Group {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description ?? '',
    emoji: raw.emoji,
    createdAt: raw.created_at,
    members: (raw.group_members ?? []).map((member: Record<string, any>): Member => ({
      id: member.id,
      name: member.name,
      color: member.color,
      phone: member.phone,
      identifier: member.phone ?? member.identifier,
      userId: member.user_id,
    })),
    expenses: (raw.expenses ?? []).map((expense: Record<string, any>) => ({
      id: expense.id,
      groupId: expense.group_id,
      title: expense.title,
      amount: Number(expense.amount),
      paidBy: expense.paid_by,
      splitAmong: expense.split_among,
      date: expense.date,
      category: expense.category,
      note: expense.note ?? undefined,
    })),
    advances: (raw.advances ?? []).map((advance: Record<string, any>) => ({
      id: advance.id,
      groupId: advance.group_id,
      paidBy: advance.paid_by,
      amount: Number(advance.amount),
      note: advance.note,
      date: advance.date,
    })),
    settledPairs: (raw.settlements ?? []).map((settlement: Record<string, any>) => settlement.key),
  };
}

export const useStore = create<StoreState>((set, get) => ({
  groups: [],
  loadingGroups: false,
  schemaError: null,
  reset: () => set({ groups: [], loadingGroups: false, schemaError: null }),
  loadGroups: async () => {
    const client = assertCloud();
    set({ loadingGroups: true, schemaError: null });
    const { data, error } = await client
      .from('groups')
      .select('id,name,description,emoji,created_at,group_members(id,name,color,phone,user_id),expenses(id,group_id,title,amount,paid_by,split_among,date,category,note),advances(id,group_id,paid_by,amount,note,date),settlements(key)')
      .order('created_at');
    if (error) {
      console.error('Database error in loadGroups:', error.message);
      set({ loadingGroups: false, schemaError: error.message });
      return;
    }
    set({ groups: (data ?? []).map(mapGroup), loadingGroups: false, schemaError: null });
  },
  createGroup: async (name, description, emoji, members) => {
    const client = assertCloud();
    const { data: auth, error: authError } = await client.auth.getUser();
    assertOk(authError);
    if (!auth.user) throw new Error('Please sign in again.');
    const { data: group, error } = await client
      .from('groups')
      .insert({ name, description, emoji, created_by: auth.user.id })
      .select('id')
      .single();
    assertOk(error);
    if (!group) throw new Error('Could not create the group.');

    const rows = members.map((member, index) => {
      const memberIdent = (member.identifier || member.phone || '').trim();
      const isCurrentUser = doesMemberMatchUser(memberIdent, auth.user);
      return {
        group_id: group.id,
        name: member.name.trim(),
        phone: memberIdent,
        color: MEMBER_COLORS[index % MEMBER_COLORS.length],
        user_id: isCurrentUser ? auth.user.id : null,
      };
    });

    const { error: membersError } = await client.from('group_members').insert(rows);
    assertOk(membersError);
    await get().loadGroups();
    return group.id;
  },
  updateGroup: async (groupId, updates) => {
    const { error } = await assertCloud().from('groups').update(updates).eq('id', groupId);
    assertOk(error);
    await get().loadGroups();
  },
  deleteGroup: async (groupId) => {
    const { error } = await assertCloud().from('groups').delete().eq('id', groupId);
    assertOk(error);
    await get().loadGroups();
  },
  addMember: async (groupId, member) => {
    const group = get().groups.find((item) => item.id === groupId);
    const memberIdent = (member.identifier || member.phone || '').trim();
    const { error } = await assertCloud().from('group_members').insert({
      group_id: groupId,
      name: member.name.trim(),
      phone: memberIdent,
      color: MEMBER_COLORS[(group?.members.length ?? 0) % MEMBER_COLORS.length],
    });
    assertOk(error);
    await get().loadGroups();
  },
  removeMember: async (groupId, memberId) => {
    const { error } = await assertCloud().from('group_members').delete().eq('id', memberId).eq('group_id', groupId);
    assertOk(error);
    await get().loadGroups();
  },
  addExpense: async (groupId, expense) => {
    const { error } = await assertCloud().from('expenses').insert({
      group_id: groupId,
      title: expense.title,
      amount: expense.amount,
      paid_by: expense.paidBy,
      split_among: expense.splitAmong,
      date: expense.date,
      category: expense.category,
      note: expense.note ?? null,
    });
    assertOk(error);
    await get().loadGroups();
  },
  updateExpense: async (groupId, expenseId, updates) => {
    const mapped = {
      title: updates.title,
      amount: updates.amount,
      paid_by: updates.paidBy,
      split_among: updates.splitAmong,
      date: updates.date,
      category: updates.category,
      note: updates.note,
    };
    const { error } = await assertCloud().from('expenses').update(mapped).eq('id', expenseId).eq('group_id', groupId);
    assertOk(error);
    await get().loadGroups();
  },
  deleteExpense: async (groupId, expenseId) => {
    const { error } = await assertCloud().from('expenses').delete().eq('id', expenseId).eq('group_id', groupId);
    assertOk(error);
    await get().loadGroups();
  },
  addAdvance: async (groupId, advance) => {
    const { error } = await assertCloud().from('advances').insert({
      group_id: groupId,
      paid_by: advance.paidBy,
      amount: advance.amount,
      note: advance.note,
      date: advance.date,
    });
    assertOk(error);
    await get().loadGroups();
  },
  deleteAdvance: async (groupId, advanceId) => {
    const { error } = await assertCloud().from('advances').delete().eq('id', advanceId).eq('group_id', groupId);
    assertOk(error);
    await get().loadGroups();
  },
  toggleSettledPair: async (groupId, key) => {
    const existing = get().groups.find((group) => group.id === groupId)?.settledPairs.includes(key);
    const query = assertCloud().from('settlements');
    const { error } = existing
      ? await query.delete().eq('group_id', groupId).eq('key', key)
      : await query.insert({ group_id: groupId, key });
    assertOk(error);
    await get().loadGroups();
  },
}));
