import { useState } from 'react';
import type { Party } from '../types';
import { formatYen } from '../lib/format';
import { TranscriptModal } from './TranscriptModal';

interface Props {
  party: Party;
  title: string;
  onEdit: (party: Party) => void;
  onDelete: (party: Party) => void;
}

export function PartyHistoryCard({ party, title, onEdit, onDelete }: Props) {
  const [showTranscript, setShowTranscript] = useState(false);

  return (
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
        <button onClick={() => onEdit(party)} className="btn btn-sm btn-dashed" style={{ flex: 1 }}>編集</button>
        {party.summaryRaw && (
          <button onClick={() => setShowTranscript(true)} className="btn btn-sm btn-dashed">全文</button>
        )}
        <button onClick={() => onDelete(party)} className="btn btn-sm btn-dashed-danger">削除</button>
      </div>
      {showTranscript && <TranscriptModal party={party} onClose={() => setShowTranscript(false)} />}
    </article>
  );
}
