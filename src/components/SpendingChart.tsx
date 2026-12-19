import { useState } from 'react';
import { formatCurrency, type MonthlyExpenseReport } from '../utils';
import { palette } from './Spending';

type View = 'Week' | 'Day' | 'Category';

export function SpendingChart({ report }: { report: MonthlyExpenseReport }) {
  const [view, setView] = useState<View>('Week');
  const [focus, setFocus] = useState<number>();
  const groupSize = view === 'Week' ? 7 : 1;
  const days = report.dailySpend;
  const bars = Array.from({ length: Math.ceil(days.length / groupSize) }, (_, index) => {
    const start = index * groupSize;
    const period = days.slice(start, start + groupSize);
    const label = groupSize === 1 ? String(start + 1) : (start + 1) + '–' + (start + period.length);
    return { label, amount: period.reduce((total, day) => total + day.yourShare, 0) };
  });
  const maximum = Math.max(...bars.map(bar => bar.amount), 1);
  const ticks = [1, .75, .5, .25, 0];
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
  const selected = focus === undefined ? -1 : focus;
  const selectedBar = bars[selected];
  let offset = 0;
  const segments = report.categoryBreakdown.filter(c => c.yourShare > 0).map(c => {
    const start = offset;
    offset += c.yourShare * 100 / report.yourShareTotal;
    return palette[c.category] + ' ' + start + '% ' + offset + '%';
  });
  return (
    <section className="spending-chart" aria-label="Spending chart">
      <div className="segmented">
        {(['Week', 'Day', 'Category'] as const).map(item => (
          <button key={item} aria-pressed={item === view} onClick={() => { setView(item); setFocus(undefined); }}>{item}</button>
        ))}
      </div>
      <div className="chart-summary">
        <p>{selectedBar ? report.monthLabel + ' · ' + selectedBar.label : 'Total spending'}</p>
        <strong>{formatCurrency(selectedBar?.amount ?? report.yourShareTotal)}</strong>
        <small>{selectedBar ? 'Select again for the monthly total' : formatCurrency(report.dailyAverage) + ' daily average'}</small>
      </div>
      {view === 'Category' ? (
        <div className="chart-ring" style={{ background: segments.length ? 'conic-gradient(' + segments.join(',') + ')' : '#edf4f2' }}>
          <div><strong>{segments.length}</strong><span>{segments.length === 1 ? 'category' : 'categories'}</span></div>
        </div>
      ) : !report.yourShareTotal ? (
        <div className="chart-empty">Your spending chart will appear here.</div>
      ) : (
        <div className="bars">
          <div className="bar-axis" aria-hidden="true">
            {ticks.map(tick => <span key={tick}>{compact.format(maximum * tick)}</span>)}
          </div>
          <div className="bar-area">
            {ticks.map(tick => <i key={tick} style={{ bottom: tick * 100 + '%' }} />)}
            {bars.map(({ label, amount }, index) => (
              <button key={label} onClick={() => setFocus(selected === index ? undefined : index)}
                aria-pressed={selected === index} aria-label={label + ': ' + formatCurrency(amount)}>
                <span style={{ height: amount > 0 ? 'max(4px, ' + amount / maximum * 100 + '%)' : '2px' }} />
              </button>
            ))}
            {bars.map(({ label }, index) => (
              groupSize > 1 || index === 0 || (index + 1) % 5 === 0
            ) && (
              <small key={label} aria-hidden="true" style={{ left: (index + .5) / bars.length * 100 + '%' }}>{label}</small>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
