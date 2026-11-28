import { JewelCrown } from '../components/icons';

export function LoadingView() {
  return (
    <div className="view" style={{ justifyContent: 'center', alignItems: 'center', gap: '1rem', position: 'relative', overflow: 'hidden' }}>
      <div className="rays" aria-hidden />
      <JewelCrown size={88} className="crown-mark crown-pulse" />
      <div className="logo-3d" style={{ position: 'relative', fontSize: '3.6rem' }}>Drunk</div>
      <p role="status" className="disp" style={{ position: 'relative', color: 'var(--accent-bright)', letterSpacing: '0.1em' }}>開栓中…</p>
    </div>
  );
}
