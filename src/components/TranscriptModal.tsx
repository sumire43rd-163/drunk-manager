import type { Party } from '../types';
import { partyName } from '../lib/format';

interface Props {
  party: Party;
  onClose: () => void;
}

export function TranscriptModal({ party, onClose }: Props) {
  const date = new Date(party.startTime).toLocaleDateString('ja-JP', {
    year: 'numeric', month: 'short', day: 'numeric',
  });

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <section
        className="panel-gold"
        role="dialog"
        aria-modal="true"
        aria-label={`${partyName(party)} の会話ログ`}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 420, width: '100%', maxHeight: '85vh', padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div className="flex justify-between items-center" style={{ gap: 10 }}>
          <div>
            <div className="disp chrome chrome-shadow" style={{ fontSize: '1.35rem' }}>{partyName(party)}</div>
            <div className="text-muted" style={{ fontSize: '0.75rem' }}>{date}</div>
          </div>
          <button onClick={onClose} className="btn btn-sm">閉じる</button>
        </div>
        <div className="text-muted" style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingTop: 12, borderTop: '1px dashed rgba(255,213,74,0.4)', whiteSpace: 'pre-wrap', fontSize: '0.88rem', lineHeight: 1.8 }}>
          {party.summaryRaw || party.summaryText || 'まだ会話ログはありません'}
        </div>
      </section>
    </div>
  );
}
