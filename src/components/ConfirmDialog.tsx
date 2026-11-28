import type { ReactNode } from 'react';

interface Props {
  title: string;
  eyebrow?: string;
  body?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// 端末標準の confirm() の置き換え。背景タップでは閉じない（酔った指で誤って確定・取消しないように）
export function ConfirmDialog({ title, eyebrow, body, confirmLabel, cancelLabel = 'やめておく', danger, busy, onConfirm, onCancel }: Props) {
  return (
    <div className="dialog-backdrop">
      <section className={`dialog${danger ? ' danger' : ''}`} role="alertdialog" aria-modal="true" aria-label={title}>
        {eyebrow && <span className="num neon-text" style={{ fontSize: '0.75rem', letterSpacing: '0.4em' }}>{eyebrow}</span>}
        <h2 className={`disp${danger ? '' : ' chrome chrome-shadow'}`} style={{ fontSize: '1.45rem', lineHeight: 1.35, color: danger ? '#fff' : undefined }}>{title}</h2>
        {body}
        <button onClick={onConfirm} disabled={busy} className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} style={{ marginTop: '0.25rem' }}>
          {busy ? '処理中…' : confirmLabel}
        </button>
        <button onClick={onCancel} disabled={busy} className="btn">{cancelLabel}</button>
      </section>
    </div>
  );
}
