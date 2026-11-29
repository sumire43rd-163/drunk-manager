import { Honors } from '../../components/Honors';
import type { Party } from '../../types';
import { MemberStatsList } from '../../components/MemberStatsList';
import { useApp } from '../../context/AppContext';
import { DateNavigator } from '../../components/DateNavigator';
import { StatMetric } from '../../components/StatMetric';
import { PartyHistoryCard } from '../../components/PartyHistoryCard';
import { formatYen, partyName } from '../../lib/format';
import { getMemberStats } from '../../components/MemberStatsList';
import { rosterOf } from '../../lib/party';
import { Crown } from '../../components/icons';

interface Props {
  historyData: Party[];
  statsDate: Date;
  onEditParty: (party: Party) => void;
  onDeleteParty: (party: Party) => void;
}

export function MonthStats({ historyData, statsDate, onEditParty, onDeleteParty }: Props) {
  const { dispatch } = useApp();
  const y = statsDate.getFullYear(), m = statsDate.getMonth();
  const monthHistory = historyData.filter((p) => {
    const d = new Date(p.startTime);
    return d.getFullYear() === y && d.getMonth() === m;
  });
  const totalSpent = monthHistory.reduce((s, p) => s + (p.totalAmount || 0), 0);

  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const firstDay = new Date(y, m, 1).getDay();
  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  for (let i = 1; i <= daysInMonth; i++) calendarDays.push(i);
  const partyDays = monthHistory.map((p) => new Date(p.startTime).getDate());
  const sorted = [...monthHistory].sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

  function changeMonth(delta: number) {
    const next = new Date(statsDate);
    next.setMonth(next.getMonth() + delta);
    dispatch({ type: 'SET_STATS_DATE', date: next });
  }

  return (
    <div>
      <DateNavigator label={`${y}年 ${m + 1}月`} onPrev={() => changeMonth(-1)} onNext={() => changeMonth(1)} />
      <div className="mb-4" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
        <StatMetric label={`${m + 1}月の宴`} size="md" value={<>{monthHistory.length} 回</>} />
        <StatMetric label={`${m + 1}月に使った金額`} size="md" value={formatYen(totalSpent)} accent />
      </div>
      <Podium historyArray={monthHistory} month={m + 1} />
      <Honors parties={monthHistory} periodLabel={`${m + 1}月`} />
      <MemberStatsList historyArray={monthHistory} title={`${m + 1}月の番付`} />
      <div className="glass p-3 mb-4">
        <div className="text-muted" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center', marginBottom: '0.5rem', fontSize: '0.8rem' }}>
          {['日','月','火','水','木','金','土'].map((d) => <div key={d}>{d}</div>)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
          {calendarDays.map((day, i) => {
            if (!day) return <div key={i} style={{ padding: '0.5rem' }} />;
            const hasParty = partyDays.includes(day);
            return (
              <div key={day} className="num" style={{ padding: '0.55rem 0', borderRadius: 8, background: hasParty ? 'var(--accent-gradient)' : 'rgba(255,255,255,0.05)', color: hasParty ? 'var(--on-gold)' : 'inherit', boxShadow: hasParty ? '0 0 12px rgba(255,213,74,0.6)' : undefined, fontSize: '0.8rem', position: 'relative' }}>
                {day}
                {hasParty && <span aria-label="宴の日" style={{ position: 'absolute', bottom: 3, left: '50%', width: 5, height: 5, marginLeft: -2.5, borderRadius: '50%', background: 'var(--neon)' }} />}
              </div>
            );
          })}
        </div>
      </div>
      <h3 className="text-muted" style={{ marginBottom: '0.5rem', fontSize: '0.9rem' }}>{m + 1}月の宴</h3>
      <div className="flex flex-col gap-3 mb-4">
        {monthHistory.length === 0 && <p className="text-center text-muted" style={{ fontSize: '0.9rem' }}>この月はまだ宴の記録がありません</p>}
        {sorted.map((p) => {
          const d = new Date(p.startTime);
          return (
            <PartyHistoryCard
              key={p._docId}
              party={p}
              title={`${d.getDate()}日: ${partyName(p)}`}
              onEdit={onEditParty}
              onDelete={onDeleteParty}
            />
          );
        })}
      </div>
    </div>
  );
}

const PODIUM_ORDER = [1, 0, 2];
const PODIUM_HEIGHT = [112, 78, 58];

// 杯数上位3人の表彰台。1杯以上飲んだ人が3人未満なら、いる人だけ並べる
function Podium({ historyArray, month }: { historyArray: Party[]; month: number }) {
  const { state } = useApp();
  const top = getMemberStats(historyArray, rosterOf(state.groupInfo)).filter((m) => m.totalDrinks > 0).slice(0, 3);
  if (top.length === 0) return null;
  return (
    <section className="podium mb-4" aria-label={`${month}月の表彰台`} style={{ paddingTop: 6 }}>
      {PODIUM_ORDER.map((idx) => {
        const m = top[idx];
        if (!m) return <div key={idx} />;
        return (
          <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            {idx === 0 && <Crown size={38} label="今月の王" className="crown-mark" />}
            <span className="disp" style={{ fontSize: idx === 0 ? '1.05rem' : '0.95rem' }}>{m.name}</span>
            <span className="chrome num" style={{ fontSize: idx === 0 ? '1.9rem' : '1.5rem', lineHeight: 1 }}>{m.totalDrinks}<span style={{ fontSize: '0.7rem' }}>杯</span></span>
            <div className={`podium-block medal-${idx + 1}`} style={{ height: PODIUM_HEIGHT[idx], fontSize: idx === 0 ? '2rem' : '1.7rem' }}>{idx + 1}</div>
          </div>
        );
      })}
    </section>
  );
}
