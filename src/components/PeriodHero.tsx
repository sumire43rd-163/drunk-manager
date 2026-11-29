import type { Party } from '../types';
import { useApp } from '../context/AppContext';
import { rosterOf } from '../lib/party';
import { formatYen } from '../lib/format';
import { getMemberStats } from './MemberStatsList';
import { StatMetric } from './StatMetric';
import { Crown } from './icons';

interface Props {
  parties: Party[];
  heading: string;       // 例: MONTHLY / HALL OF FAME
  kingLabel: string;     // 王冠の読み上げ名（例: 今月の王）
  periodLabel: string;   // 例: 11月 / 通算
  spentLabel: string;    // 金額のラベル（「通算で」「11月に」と助詞が期間で変わるため丸ごと渡す）
}

const PODIUM_ORDER = [1, 0, 2];
const PODIUM_HEIGHT = [112, 78, 58];

// 栄光の記録の各タブ先頭に置く金パネル。見出し・杯数上位3人の表彰台・回数と金額
export function PeriodHero({ parties, heading, kingLabel, periodLabel, spentLabel }: Props) {
  const { state } = useApp();
  // 1杯以上飲んだ人が3人未満なら、いる人だけ並べる
  const top = getMemberStats(parties, rosterOf(state.groupInfo)).filter((m) => m.totalDrinks > 0).slice(0, 3);
  const totalSpent = parties.reduce((s, p) => s + (p.totalAmount || 0), 0);

  return (
    <section className="panel-gold mb-4" style={{ position: 'relative', overflow: 'hidden', padding: '20px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div className="rays" aria-hidden style={{ width: 520, height: 520, margin: '-260px 0 0 -260px' }} />
      <span className="num neon-text" style={{ position: 'relative', fontSize: '0.75rem', letterSpacing: '0.4em' }}>{heading}</span>
      {top.length > 0 && (
        <div className="podium" aria-label={`${periodLabel}の表彰台`} style={{ position: 'relative', width: '100%', paddingTop: 6 }}>
          {PODIUM_ORDER.map((idx) => {
            const m = top[idx];
            if (!m) return <div key={idx} />;
            return (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                {idx === 0 && <Crown size={38} label={kingLabel} className="crown-mark" />}
                <span className="disp" style={{ fontSize: idx === 0 ? '1.05rem' : '0.95rem' }}>{m.name}</span>
                <span className="chrome num" style={{ fontSize: idx === 0 ? '1.9rem' : '1.5rem', lineHeight: 1 }}>{m.totalDrinks}<span style={{ fontSize: '0.7rem' }}>杯</span></span>
                <div className={`podium-block medal-${idx + 1}`} style={{ height: PODIUM_HEIGHT[idx], fontSize: idx === 0 ? '2rem' : '1.7rem' }}>{idx + 1}</div>
              </div>
            );
          })}
        </div>
      )}
      <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, width: '100%', marginTop: 4 }}>
        <StatMetric label={`${periodLabel}の宴`} size="md" value={<>{parties.length} 回</>} />
        <StatMetric label={spentLabel} size="md" value={formatYen(totalSpent)} accent />
      </div>
    </section>
  );
}
