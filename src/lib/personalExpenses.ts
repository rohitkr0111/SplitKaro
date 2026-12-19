import type { SupabaseClient } from '@supabase/supabase-js';
import { endOfMonth, format, parseISO } from 'date-fns';
import type { PersonalExpense } from '../types';

export type PersonalMonth = {
  items: PersonalExpense[];
  storage: 'device' | 'cloud';
};

export function validAmount(value: string) {
  return /^\d{1,10}(\.\d{1,2})?$/.test(value.trim()) && Number(value) > 0;
}

// Older deployments don't have the personal table yet. Keep their entries
// separate by auth UUID, never by user-provided name, phone number or email.
export function personalStorageKey(userId: string) {
  if (!userId) throw new Error('Please sign in again.');
  return 'splitkaro:personal:v1:' + userId;
}

export function personalLedger(client: SupabaseClient, userId: string, device: Storage) {
  const key = personalStorageKey(userId);
  const pending = (): PersonalExpense[] => JSON.parse(device.getItem(key) ?? '[]');
  const table = () => client.from('personal_expenses');
  const row = (item: PersonalExpense) => ({ ...item, note: item.note || null, user_id: userId });
  const missing = (code: string) => code === 'PGRST205' || code === '42P01';

  async function load(month: string): Promise<PersonalMonth> {
    const local = pending();
    const deviceMonth = (): PersonalMonth => ({
      storage: 'device', items: local.filter(item => item.date.startsWith(month + '-')),
    });
    if (local.length) {
      // Verify the table exists before sending any pending details.
      const check = await table().select('id').eq('user_id', userId).limit(0);
      if (check.error) {
        if (missing(check.error.code) || !check.error.code) return deviceMonth();
        throw check.error;
      }
      // UUIDs make a retry safe after a lost response. Never overwrite a cloud edit.
      const { error } = await table().upsert(local.map(row), { onConflict: 'id', ignoreDuplicates: true });
      if (error) {
        if (missing(error.code)) return deviceMonth();
        throw error;
      }
      const uploaded = new Set(local.map(item => item.id));
      const remaining = pending().filter(item => !uploaded.has(item.id));
      if (remaining.length) device.setItem(key, JSON.stringify(remaining));
      else device.removeItem(key);
    }

    const first = month + '-01';
    const last = format(endOfMonth(parseISO(first)), 'yyyy-MM-dd');
    const items: PersonalExpense[] = [];
    // Page in a stable order instead of silently truncating large months.
    const size = 500;
    for (let offset = 0; ; offset += size) {
      const { data, error } = await table().select('id,title,amount,date,category,note')
        .eq('user_id', userId).gte('date', first).lte('date', last)
        .order('date', { ascending: false }).order('id').range(offset, offset + size - 1);
      if (error) {
        if (missing(error.code)) return deviceMonth();
        throw error;
      }
      for (const entry of data) items.push({ ...entry, amount: Number(entry.amount), note: entry.note ?? undefined });
      if (data.length < size) break;
    }
    return { items, storage: 'cloud' };
  }

  async function change(storage: PersonalMonth['storage'], action: 'add' | 'edit' | 'delete', item: PersonalExpense) {
    if (storage === 'device') {
      const items = pending();
      const index = items.findIndex(other => other.id === item.id);
      if (action === 'add') items.unshift(item);
      else if (index < 0) throw new Error('This expense has changed. Reopen the tracker.');
      else if (action === 'delete') items.splice(index, 1);
      else items[index] = item;
      device.setItem(key, JSON.stringify(items));
      return;
    }
    const query = action === 'add'
      ? table().insert(row(item))
      : (action === 'edit' ? table().update(row(item)) : table().delete())
        .eq('user_id', userId).eq('id', item.id);
    const { error } = await query.select('id').single();
    if (error) throw new Error('Could not save the change. Check your connection and try again.');
  }

  return { load, change };
}
