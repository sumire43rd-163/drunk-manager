import { useState, type ReactNode } from 'react';

const ICON = { width: 58, height: 58, viewBox: '0 0 24 24', fill: 'none', stroke: '#3A0020', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

const SLIDES: { icon: ReactNode; title: string; body: string }[] = [
  {
    icon: <svg {...ICON}><path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" /><path d="M15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2" /><path d="M5 8a3 3 0 0 1 5-2 3 3 0 0 1 5 2" /></svg>,
    title: 'ようこそ、Drunk へ',
    body: '今夜の杯数、割り勘、名場面。\n仲間との飲み会を、ぜんぶ一枚の記録に残すアプリです。',
  },
  {
    icon: <svg {...ICON} strokeWidth={1.6}><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10l5.2.9a2 2 0 0 1 1.6 2.3l-.9 5A3 3 0 0 1 14.9 21H11a3 3 0 0 1-2.4-1.2L5.4 15.5a1.5 1.5 0 0 1 2.2-2L9 15z" /></svg>,
    title: '飲んだら、タップ',
    body: 'ポンと押して＋1、長押しで－1。\nメガジョッキは「MEGA FEVER」をONにして数えます。',
  },
  {
    icon: <svg width={56} height={56} viewBox="0 0 24 24" fill="#3A0020" aria-hidden><path d="M13 2L4 14h6l-1 8 9-12h-6z" /></svg>,
    title: '全員の画面が、ひとつに',
    body: '誰かが宴をはじめたら、全員のスマホに同じ記録がリアルタイムで並びます。\n酔ってきたら、1台を卓に置いてもOK。',
  },
  {
    icon: <svg {...ICON}><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" /><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></svg>,
    title: 'お会計も、名場面も',
    body: '飲んだ量に合わせて割合を変えられる割り勘、会話ログとハイライトの保存。\n過去の宴は「栄光の記録」でいつでも振り返れます。',
  },
];

export function OnboardingOverlay({ onClose }: { onClose: () => void }) {
  const [page, setPage] = useState(0);
  const isLast = page === SLIDES.length - 1;
  const slide = SLIDES[page];

  return (
    <div className="dialog-backdrop" style={{ padding: '1.75rem' }}>
      <section className="dialog" role="dialog" aria-modal="true" aria-label="はじめての案内" style={{ maxWidth: 360, paddingTop: '2.25rem' }}>
        <div aria-hidden style={{
          width: 112, height: 112, borderRadius: '50%', display: 'grid', placeItems: 'center',
          background: 'radial-gradient(circle at 35% 30%, #fff6c8, #ffd54a 45%, #b07400)',
          boxShadow: 'inset 0 -8px 12px rgba(0,0,0,0.3), 0 0 30px rgba(255,213,74,0.7)',
        }}>
          {slide.icon}
        </div>
        <h2 className="disp chrome chrome-shadow" style={{ fontSize: '1.75rem', lineHeight: 1.3 }}>{slide.title}</h2>
        <p className="text-muted" style={{ fontSize: '0.95rem', lineHeight: 1.75, minHeight: '6.5rem', whiteSpace: 'pre-line' }}>{slide.body}</p>

        <div className="flex justify-center" style={{ gap: 7, alignItems: 'center' }} aria-label={`${page + 1} / ${SLIDES.length}`}>
          {SLIDES.map((_, i) => (
            <span key={i} style={{
              width: i === page ? 26 : 9, height: 9, borderRadius: 5,
              background: i === page ? 'var(--accent-color)' : 'rgba(255,213,74,0.3)',
              boxShadow: i === page ? '0 0 8px var(--accent-color)' : undefined,
            }} />
          ))}
        </div>

        <button onClick={() => (isLast ? onClose() : setPage((p) => p + 1))} className="btn btn-primary">
          {isLast ? '乾杯してはじめる' : '次へ'}
        </button>
        {!isLast && (
          <button onClick={onClose} className="btn btn-sm btn-ghost" style={{ fontFamily: 'var(--font-family)' }}>スキップ</button>
        )}
      </section>
    </div>
  );
}
