import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowRight, ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined, ChevronRight, CirclePlus, Eye, EyeOff,
  LogOut, ReceiptText, Search, ShieldCheck, Split, UserRoundPlus, UserMinus, UsersRound, Wallet, Wifi,
} from 'lucide-react';
import { useAuth } from '../auth';
import { useStore } from '../store';
import { calculateBalances, formatCurrency, getInitials } from '../utils';
import { doesMemberMatchUser } from '../lib/auth-helpers';
import { useMonthlySpending } from '../lib/useMonthlySpending';
import { ExpenseRow, PageHeading } from '../components/Spending';

function useGroupSummary() {
  const groups = useStore(s => s.groups);
  const { user } = useAuth();
  return useMemo(() => {
    const rows = [...groups].reverse().map(group => {
      const me = group.members.find(m => m.userId === user?.id) ??
        group.members.find(m => doesMemberMatchUser(m.phone || m.identifier || '', user));
      const net = me ? calculateBalances(group).find(b => b.memberId === me.id)?.netBalance ?? 0 : 0;
      const total = group.expenses.reduce((sum, e) => sum + e.amount, 0);
      return { group, net, total };
    });
    const owed = rows.reduce((sum, r) => sum + (r.net > 0.01 ? r.net : 0), 0);
    const owe = rows.reduce((sum, r) => sum + (r.net < -0.01 ? -r.net : 0), 0);
    const totalSpent = rows.reduce((sum, r) => sum + r.total, 0);
    return { rows, owed, owe, totalSpent };
  }, [groups, user]);
}
type Summary = ReturnType<typeof useGroupSummary>;

function AccountAvatar() {
  const { displayName } = useAuth();
  return <span className="account-avatar">{getInitials(displayName) || 'U'}</span>;
}

function BalanceCard({ summary }: { summary: Summary }) {
  const { owed, owe } = summary;
  const [hidden, setHidden] = useState(false);
  const money = (amount: number) => hidden ? '••••••' : formatCurrency(amount);
  const balance = money(owed - owe);
  return (
    <section aria-label="Group balance" className="jade-card balance-card">
      {balance.length <= 12 && (
        <div className="art-window" aria-hidden="true">
          <div className="bank-art">
            <span className="bank-chip" /><Wifi size={18} />
            <span className="bank-dots">•••• &nbsp;••••</span><i />
          </div>
        </div>
      )}
      <div className="balance-heading">Total group balance
        <button onClick={() => setHidden(!hidden)} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
          {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      <p className="balance-value">{balance}</p>
      <div className="balance-details">
        <div><span><ArrowDownLeft size={14} /> Owed to you</span><strong>{money(owed)}</strong></div>
        <div><span><ArrowUpRight size={14} /> You owe</span><strong>{money(owe)}</strong></div>
      </div>
    </section>
  );
}

function GroupList({ rows, split = false }: { rows: Summary['rows']; split?: boolean }) {
  const loadingGroups = useStore(state => state.loadingGroups);
  const schemaError = useStore(state => state.schemaError);
  const loadGroups = useStore(state => state.loadGroups);
  return (
    <>
      {schemaError && <div className="sk-notice" role="alert">Couldn’t load groups. <button onClick={() => void loadGroups()}>Try again</button></div>}
      {!schemaError && !rows.length && <div className="sk-empty">
        <UsersRound /><strong>{loadingGroups ? 'Loading groups…' : 'No groups yet'}</strong>
        {!loadingGroups && <Link to="/groups/new">Create a group to split bills <ArrowRight size={15} /></Link>}
      </div>}
      {rows.map(({ group, net, total }) => (
        <Link key={group.id} className="money-row group-link" to={'/groups/' + group.id + (split ? '/expenses/new' : '')}>
          <span className="group-emoji">{group.emoji}</span>
          <span className="money-info">
            <strong>{group.name}</strong>
            <small>{group.members.length} {group.members.length === 1 ? 'member' : 'members'} · {formatCurrency(total)} spent</small>
          </span>
          {split ? <ChevronRight size={18} /> : (
            <span className="money-amount">
              {Math.abs(net) > 0.01 ? <>
                <strong className={net > 0 ? 'sk-positive' : 'sk-negative'}>{formatCurrency(Math.abs(net))}</strong>
                <small>{net > 0 ? 'You are owed' : 'You owe'}</small>
              </> : <strong className="sk-positive">Settled</strong>}
            </span>
          )}
        </Link>
      ))}
    </>
  );
}

const actions = [
  { to: '/analytics?personal=new', name: 'Expense', label: 'Add personal expense', icon: CirclePlus },
  { to: '/groups?split=1', name: 'Split bill', label: 'Split a group bill', icon: Split },
  { to: '/groups/new', name: 'New group', label: 'New group', icon: UserRoundPlus },
  { to: '/analytics', name: 'Report', label: 'Monthly tracker', icon: ChartNoAxesCombined },
];

export function Home() {
  const { displayName } = useAuth();
  const summary = useGroupSummary();
  const now = new Date();
  const hour = now.getHours();
  const { report, current, loadError, retry } = useMonthlySpending(format(now, 'yyyy-MM'));
  return (
    <div className="sk-page dashboard">
      <div className="greeting">
        <div>
          <p>Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'},</p>
          <h1>{displayName} <span aria-hidden="true">👋</span></h1>
        </div>
        <Link to="/profile" aria-label="Open profile"><AccountAvatar /></Link>
      </div>
      <div className="dashboard-grid">
        <div className="dashboard-balance">
          <BalanceCard summary={summary} />
          <div className="quick-actions">
            {actions.map(({ to, icon: Icon, name, label }) => (
              <Link key={to} to={to} aria-label={label}><span><Icon size={23} /></span>{name}</Link>
            ))}
          </div>
        </div>
        <section className="recents">
          <div className="section-title">
            <h2>Recent transactions</h2>
            <Link to="/transactions">See all <ArrowRight size={15} /></Link>
          </div>
          {loadError && <p className="sk-notice">Personal expenses unavailable. <button onClick={retry}>Retry</button></p>}
          {report.transactions.slice(0, 5).map(item => <ExpenseRow recent key={item.id} item={item} />)}
          {!report.transactions.length && <div className="sk-empty">
            <ReceiptText /><strong>{!current && !loadError ? 'Loading…' : 'No transactions this month'}</strong>
            <Link to="/analytics?personal=new">Add personal expense <ArrowRight size={15} /></Link>
          </div>}
        </section>
        <section className="dashboard-groups">
          <div className="section-title">
            <h2>Your groups</h2>
            <Link to="/groups">See all <ArrowRight size={15} /></Link>
          </div>
          <GroupList rows={summary.rows.slice(0, 3)} />
        </section>
      </div>
    </div>
  );
}

export function Groups() {
  const [params] = useSearchParams();
  const split = params.has('split');
  const [query, setQuery] = useState('');
  const summary = useGroupSummary();
  const results = summary.rows.filter(({ group }) => group.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="sk-page">
      <PageHeading title={split ? 'Choose a group' : 'Groups'}>
        <Link to="/groups/new" className="sk-icon" aria-label="New group"><UserRoundPlus size={21} /></Link>
      </PageHeading>
      {split ? <p className="sk-muted">Select the group you want to split a bill with.</p> : <BalanceCard summary={summary} />}
      <div className="group-tools">
        <Link to="/groups/new" className="sk-primary"><UserRoundPlus size={17} />New group</Link>
        <Link to="/analytics?personal=new" className="sk-secondary" aria-label="Add personal expense"><Wallet size={17} />Personal</Link>
      </div>
      {summary.rows.length > 3 && <label className="sk-search"><Search size={18} /><input type="search" placeholder="Search groups" value={query} onChange={e => setQuery(e.target.value)} /></label>}
      <div className="section-title">
        <h2>Your groups ({results.length})</h2>
        <span>{formatCurrency(summary.totalSpent)} shared</span>
      </div>
      {query && !results.length ? <p className="sk-muted">No matching groups.</p> : <GroupList rows={results} split={split} />}
      <Link to="/analytics" className="sk-secondary mt-5"><ChartNoAxesCombined size={18} />Monthly tracker</Link>
    </div>
  );
}

export function Profile() {
  const { displayName, identifier, signOut } = useAuth();
  const { rows } = useGroupSummary();
  const settled = rows.filter(row => Math.abs(row.net) <= 0.01).length;
  const percentage = rows.length ? Math.round(100 * settled / rows.length) : 0;
  return (
    <div className="sk-page">
      <PageHeading title="Profile" />
      <div className="profile-header">
        <AccountAvatar /><div><h2>{displayName}</h2><p>{identifier}</p></div>
      </div>
      <section className="jade-card profile-card">
        <div><p>Group balances</p><h2>{settled} of {rows.length} settled</h2><small>Based on your net balances</small></div>
        <div className="profile-ring" style={{ background: 'conic-gradient(#9cfaaf ' + percentage + '%, #ffffff38 0)' }}><strong>{rows.length ? percentage + '%' : '—'}</strong></div>
      </section>
      <div className="profile-links">
        <Link to="/groups"><UsersRound />My groups<ChevronRight /></Link>
        <Link to="/transactions?filter=personal"><Wallet />Personal expenses<ChevronRight /></Link>
        <Link to="/analytics"><ChartNoAxesCombined />Spending analytics<ChevronRight /></Link>
        <Link to="/transactions"><ReceiptText />Transaction history<ChevronRight /></Link>
        <Link to="/privacy"><ShieldCheck />Privacy policy<ChevronRight /></Link>
        <Link to="/delete-account"><UserMinus />Delete account<ChevronRight /></Link>
      </div>
      <button className="sk-secondary" onClick={() => void signOut()}><LogOut size={18} />Log out</button>
    </div>
  );
}
