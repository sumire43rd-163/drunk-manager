import { Honors } from '../../components/Honors';
import type { Party } from '../../types';
import { MemberStatsList } from '../../components/MemberStatsList';
import { useApp } from '../../context/AppContext';
import { DateNavigator } from '../../components/DateNavigator';
import { StatMetric } from '../../components/StatMetric';
import { formatYen } from '../../lib/format';

interface Props {
  historyData: Party[];
  statsDate: Date;
}

export function YearStats({ historyData, statsDate }: Props) {
  const { dispatch } = useApp();
  const y = statsDate.getFullYear();
  const yearHistory = historyData.filter((p) => new Date(p.startTime).getFullYear() === y);
  const totalSpent = yearHistory.reduce((s, p) => s + (p.totalAmount || 0), 0);
  const monthTotals = Array(12).fill(0) as number[];
  yearHistory.forEach((p) => { monthTotals[new Date(p.startTime).getMonth()] += p.totalAmount || 0; });
  const maxMonth = Math.max(...monthTotals, 1);
  const bestMonth = monthTotals.some((v) => v > 0) ? monthTotals.indexOf(Math.max(...monthTotals)) : -1;

  function changeYear(delta: number) {
    const next = new Date(statsDate);
    next.setFullYear(next.getFullYear() + delta);
    dispatch({ type: 'SET_STATS_DATE', date: next });
  }

  return (
    <div>
      <DateNavigator label={`${y}年`} onPrev={() => changeYear(-1)} onNext={() => changeYear(1)} />
      <div className="mb-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <StatMetric label={`${y}年の宴`} size="md" value={<>{yearHistory.length} 回</>} />
        <StatMetric label={`${y}年に使った金額`} size="md" value={formatYen(totalSpent)} accent />
      </div>
      <Honors parties={yearHistory} periodLabel={`${y}年`} />
      <MemberStatsList historyArray={yearHistory} title={`${y}年の番付`} />
      <div className="glass p-4 mb-4">
        <h3 className="text-center text-muted" style={{ fontSize: '0.85rem' }}>月ごとの金額</h3>
        {bestMonth >= 0 && (
          <p className="text-center mb-4" style={{ fontSize: '0.75rem', fontWeight: 900, color: '#ff9dd0', textShadow: '0 0 8px rgba(255,61,166,0.6)' }}>
            いちばん飲んだ月：{bestMonth + 1}月（約{Math.round(monthTotals[bestMonth] / 1000)}k）
          </p>
        )}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: 150, paddingBottom: 20, borderBottom: '1px solid var(--border-color)' }}>
          {monthTotals.map((amount, i) => (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '6%', height: '100%', justifyContent: 'flex-end', position: 'relative' }}>
              {amount > 0 && <div className="text-muted" style={{ fontSize: '0.6rem', marginBottom: 2, writingMode: 'vertical-rl', textOrientation: 'mixed', transform: 'rotate(180deg)' }}>{Math.round(amount / 1000)}k</div>}
              <div style={{ width: '100%', height: `${(amount / maxMonth) * 100}%`, background: i === bestMonth ? 'linear-gradient(180deg,#ffb3d6,#ff3da6 40%,#8a0050)' : 'linear-gradient(180deg,#fff6c8,#ffd54a 30%,#c98a0a 75%,#7a4a00)', boxShadow: i === bestMonth ? '0 0 14px rgba(255,61,166,0.8)' : '0 0 8px rgba(255,213,74,0.45)', borderRadius: '4px 4px 0 0', minHeight: amount > 0 ? 4 : 0 }} />
              <div className="text-muted" style={{ position: 'absolute', bottom: -20, left: 0, right: 0, textAlign: 'center', fontSize: '0.7rem' }}>{i + 1}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
