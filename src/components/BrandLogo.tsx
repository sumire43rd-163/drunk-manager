import { JewelCrown } from './icons';

interface Props {
  size?: 'lg' | 'md';        // lg=ホーム/ログイン, md=グループ設定
  lantern?: boolean;         // 上に王冠を出す（旧名のまま：提灯→王冠に置き換え）
  subtitle?: string;         // リボンの文言（省略時は出さない）
}

export function BrandLogo({ size = 'lg', lantern = false, subtitle }: Props) {
  // 端末幅に追従（狭幅でもはみ出さず、広幅でも大きくなりすぎない上限）
  const fontSize = size === 'lg' ? 'clamp(3.6rem, 20vw, 5.2rem)' : 'clamp(2.6rem, 13vw, 3.3rem)';
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      {lantern && <JewelCrown size={64} className="crown-mark" />}
      <div className="logo-3d" style={{ fontSize }}>Drunk</div>
      {subtitle && <div style={{ marginTop: '1rem' }}><span className="logo-sub">{subtitle}</span></div>}
    </div>
  );
}
