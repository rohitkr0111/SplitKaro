import { useEffect, useMemo, useState } from 'react';
import { parseISO } from 'date-fns';
import { useAuth } from '../auth';
import { useStore } from '../store';
import { calculateMonthlyExpenseReport } from '../utils';
import { personalLedger, type PersonalMonth } from './personalExpenses';
import { supabase } from './supabase';

export function useMonthlySpending(month: string) {
  const groups = useStore(state => state.groups);
  const { user } = useAuth();
  const userId = user?.id;
  const identifier = user?.email || user?.phone || user?.user_metadata?.identifier || '';
  const [personal, setPersonal] = useState<PersonalMonth & { month: string }>();
  const [loadError, setLoadError] = useState(false);
  const [reload, setReload] = useState(0);
  const ledger = useMemo(() => userId && supabase ? personalLedger(supabase, userId, window.localStorage) : null, [userId]);
  const currentDate = useMemo(() => parseISO(month + '-01'), [month]);

  useEffect(() => {
    let active = true;
    setLoadError(false);
    setPersonal(undefined);
    ledger?.load(month).then(data => {
      if (active) setPersonal({ ...data, month });
    }).catch(() => { if (active) setLoadError(true); });
    return () => { active = false; };
  }, [ledger, month, reload]);

  const current = personal?.month === month ? personal : undefined;
  const report = useMemo(() => calculateMonthlyExpenseReport(groups, identifier, currentDate, current?.items, userId),
    [groups, identifier, currentDate, current, userId]);

  return { report, currentDate, groups, identifier, userId, current, ledger, setPersonal, loadError, retry: () => setReload(n => n + 1) };
}
