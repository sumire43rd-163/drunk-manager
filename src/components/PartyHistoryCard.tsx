import type { Party } from '../types';
import { useState } from 'react';
import { formatYen } from '../lib/format';
import { buildReplay } from '../lib/replay';
import { ReplayChart } from './ReplayChart';

interface Props {
  party: Party;
  title: string;
  onEdit: (party: Party) => void;
  onDelete: (party: Party) => void;
}

export function PartyHistoryCard({ party, title, onEdit, onDelete }: Props) {
  const [replayOpen, setReplayOpen] = useState(false);
  const end = party.endTime ?? new Date().toISOString();
  const hasReplay = buildReplay(party.members ?? [], party.startTime, end) !== null;
  return (
    <>
    <article className="glass" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="flex justify-between items-center" style={{ gap: 8 }}>
        <span className="disp" style={{ fontSize: '1rem' }}>{title}</span>
        <span className="chrome num" style={{ fontSize: '1.1rem' }}>{formatYen(party.totalAmount || 0)}</span>
      </div>
      {party.summaryText && (
        <div className="text-muted" style={{ paddingTop: 10, borderTop: '1px dashed rgba(255,213,74,0.4)', fontSize: '0.82rem', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
          {party.summaryText}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        {hasReplay && <button onClick={() => setReplayOpen(true)} className="btn btn-sm btn-dashed" style={{ flex: 1 }}>リプレイ</button>}
        <button onClick={() => onEdit(party)} className="btn btn-sm btn-dashed" style={{ flex: 1 }}>編集</button>
        <button onClick={() => onDelete(party)} className="btn btn-sm btn-dashed-danger">削除</button>
      </div>
    </article>
    {replayOpen && (
      <div className="dialog-backdrop" onClick={() => setReplayOpen(false)}>
        <section
          className="panel-gold"
          role="dialog"
          aria-modal="true"
          aria-label={`${title}のリプレイ`}
          onClick={(e) => e.stopPropagation()}
          style={{ maxWidth: 420, width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div className="flex justify-between items-center" style={{ gap: 8 }}>
            <span className="disp" style={{ fontSize: '1rem' }}>{title}</span>
            <button onClick={() => setReplayOpen(false)} className="btn btn-sm">閉じる</button>
          </div>
          <ReplayChart members={party.members ?? []} startTime={party.startTime} endTime={end} />
        </section>
      </div>
    )}
    </>
  );
}
