import { Honors } from '../../components/Honors';
import type { Party } from '../../types';
import { MemberStatsList, getMemberStats } from '../../components/MemberStatsList';
import { useApp } from '../../context/AppContext';
import { rosterOf } from '../../lib/party';
import { TrophyIcon } from '../../components/icons';
import { StatMetric } from '../../components/StatMetric';
import { formatYen } from '../../lib/format';

interface Props {
  historyData: Party[];
}

export function AllStats({ historyData }: Props) {
  const { state } = useApp();
  const totalParties = historyData.length;
  const totalSpent = historyData.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
  const top = getMemberStats(historyData, rosterOf(state.groupInfo))[0];
  const champion = top && top.totalDrinks > 0 ? top : null;

  return (
    <div>
      <section className="panel-gold mb-4" style={{ position: 'relative', overflow: 'hidden', padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div className="rays" aria-hidden style={{ width: 520, height: 520, margin: '-260px 0 0 -260px' }} />
        {champion && (
          <>
            <span className="num neon-text" style={{ position: 'relative', fontSize: '0.75rem', letterSpacing: '0.4em' }}>HALL OF FAME</span>
            <div style={{ position: 'relative' }}><TrophyIcon size={64} /></div>
            <span className="disp" style={{ position: 'relative', fontSize: '1.6rem', color: '#fff', textShadow: '0 3px 0 #5a0030, 0 0 16px var(--neon)' }}>殿堂入り：{champion.name}</span>
            <span className="text-muted" style={{ position: 'relative', fontSize: '0.82rem', marginTop: -6 }}>通算 {champion.totalDrinks} 杯</span>
          </>
        )}
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, width: '100%', marginTop: 4 }}>
          <StatMetric label="通算の宴" size="md" value={<>{totalParties} 回</>} />
          <StatMetric label="通算で使った金額" size="md" value={formatYen(totalSpent)} accent />
        </div>
      </section>
      <Honors parties={historyData} periodLabel="通算" />
      <MemberStatsList historyArray={historyData} title="通算の番付" />
    </div>
  );
}
