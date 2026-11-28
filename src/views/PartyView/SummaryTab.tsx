import type { PartyState } from '../../types';

interface Props {
  partyState: PartyState;
  onUpdate: (updated: PartyState) => void;
}

export function SummaryTab({ partyState, onUpdate }: Props) {
  return (
    <section className="panel-gold mb-4" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 className="disp text-center" style={{ fontSize: '1.1rem', color: 'var(--accent-bright)' }}>今夜の名場面</h2>

      <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="text-muted" style={{ fontSize: '0.78rem', fontWeight: 700 }}>会話ログ（全文）</span>
        <textarea
          className="input-field w-full"
          style={{ height: 130, resize: 'vertical', fontSize: '0.82rem', lineHeight: 1.7 }}
          placeholder="レコーダーアプリから共有すると、ここに会話が入ります"
          value={partyState.summary.rawText}
          onChange={(e) => onUpdate({ ...partyState, summary: { ...partyState.summary, rawText: e.target.value } })}
        />
      </label>

      <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="text-muted" style={{ fontSize: '0.78rem', fontWeight: 700 }}>ハイライト</span>
        <textarea
          className="input-field w-full"
          style={{ minHeight: 220, fontSize: '0.9rem', lineHeight: 1.7, boxShadow: 'inset 0 0 0 2px var(--accent-color), 0 0 14px rgba(255,213,74,0.25)' }}
          placeholder="レコーダーやClaudeで作った要約をここに貼り付け"
          value={partyState.summary.result}
          onChange={(e) => onUpdate({ ...partyState, summary: { ...partyState.summary, result: e.target.value } })}
        />
      </label>
    </section>
  );
}
