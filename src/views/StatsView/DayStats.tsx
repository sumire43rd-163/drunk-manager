import { Honors } from '../../components/Honors';
import type { Party } from '../../types';
import { MemberStatsList } from '../../components/MemberStatsList';
import { useApp } from '../../context/AppContext';
import { DateNavigator } from '../../components/DateNavigator';
import { StatMetric } from '../../components/StatMetric';
import { PartyHistoryCard } from '../../components/PartyHistoryCard';
import { formatYen, partyName } from '../../lib/format';

interface Props {
  historyData: Party[];
  statsDate: Date;
  onEditParty: (party: Party) => void;
  onDeleteParty: (party: Party) => void;
}

export function DayStats({ historyData, statsDate, onEditParty, onDeleteParty }: Props) {
  const { dispatch } = useApp();
  const y = statsDate.getFullYear(), m = statsDate.getMonth(), d = statsDate.getDate();
  const dayHistory = historyData.filter((p) => {
    const pd = new Date(p.startTime);
    return pd.getFullYear() === y && pd.getMonth() === m && pd.getDate() === d;
  });
  const totalSpent = dayHistory.reduce((s, p) => s + (p.totalAmount || 0), 0);
  const sorted = [...dayHistory].sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

  function changeDate(delta: number) {
    const next = new Date(statsDate);
    next.setDate(next.getDate() + delta);
    dispatch({ type: 'SET_STATS_DATE', date: next });
  }

  return (
    <div>
      <DateNavigator label={`${y}年 ${m + 1}月 ${d}日`} onPrev={() => changeDate(-1)} onNext={() => changeDate(1)} />
      <div className="mb-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <StatMetric label="この夜の宴" size="md" value={<>{dayHistory.length} 回</>} />
        <StatMetric label="この夜のお会計" size="md" value={formatYen(totalSpent)} accent />
      </div>
      <Honors parties={dayHistory} periodLabel="この夜" />
      <MemberStatsList historyArray={dayHistory} title="この夜の番付" />
      <h3 className="text-muted" style={{ marginBottom: '0.5rem', fontSize: '0.9rem' }}>この夜の宴</h3>
      <div className="flex flex-col gap-3 mb-4">
        {dayHistory.length === 0 && (
          <div className="text-center" style={{ padding: '2rem 0' }}>
            <p className="disp" style={{ fontSize: '1.1rem', color: 'var(--accent-bright)' }}>この日は休肝日でした</p>
            <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: 4 }}>◀ ▶ で別の日を見てみよう</p>
          </div>
        )}
        {sorted.map((p) => {
          const time = new Date(p.startTime).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
          return (
            <PartyHistoryCard
              key={p._docId}
              party={p}
              title={`${time} ~ ${partyName(p)}`}
              onEdit={onEditParty}
              onDelete={onDeleteParty}
            />
          );
        })}
      </div>
    </div>
  );
}
