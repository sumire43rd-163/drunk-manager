interface Props {
  label: string;
  onPrev: () => void;
  onNext: () => void;
}

const ARROW = { width: 20, height: 20, viewBox: '0 0 24 24', fill: '#FFD54A', 'aria-hidden': true };

export function DateNavigator({ label, onPrev, onNext }: Props) {
  return (
    <div className="glass flex justify-between items-center mb-4" style={{ padding: 2 }}>
      <button onClick={onPrev} className="btn btn-ghost" aria-label="前へ" style={{ width: 44, padding: 0 }}><svg {...ARROW}><path d="M16 5v14L5 12z" /></svg></button>
      <span className="disp" style={{ fontSize: '1.05rem' }}>{label}</span>
      <button onClick={onNext} className="btn btn-ghost" aria-label="次へ" style={{ width: 44, padding: 0 }}><svg {...ARROW}><path d="M8 5v14l11-7z" /></svg></button>
    </div>
  );
}
