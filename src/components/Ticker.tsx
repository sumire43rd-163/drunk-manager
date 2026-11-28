// 電光掲示板。2周分並べて -50% 送りでつなぎ目なくループさせる
export function Ticker({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  const line = items.map((t) => `★ ${t} `).join('');
  return (
    <div className="ticker-wrap" aria-label={items.join('、')}>
      <div className="ticker" aria-hidden>{line}{line}</div>
    </div>
  );
}
