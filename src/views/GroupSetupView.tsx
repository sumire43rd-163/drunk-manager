import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { createGroup, joinGroupByCode } from '../lib/db';
import { logout } from '../lib/auth';
import { auth } from '../firebase';
import { BrandLogo } from '../components/BrandLogo';

export function GroupSetupView() {
  const { dispatch } = useApp();
  const [inviteCode, setInviteCode] = useState('');
  const [customCode, setCustomCode] = useState('');

  async function handleCreateGroup() {
    const user = auth.currentUser;
    if (!user) return;
    if (!user.email) return alert('メールアドレスが取得できませんでした。再ログインしてください。');
    const code = customCode.trim().toUpperCase();
    if (code && code.length < 2) return alert('合言葉は2文字以上で入力してください。');
    try {
      const group = await createGroup('いつメン', [], user.uid, user.email, code || undefined);
      dispatch({ type: 'SET_GROUP', group });
      alert(`クラブを作りました！\n\n合言葉: ${group.inviteCode}\n\n続いて仲間を名簿に追加しましょう。`);
      dispatch({ type: 'SET_VIEW', view: 'memberManage' });
    } catch {
      alert('クラブを作れませんでした。もう一度お試しください。');
    }
  }

  async function handleJoinGroup() {
    const user = auth.currentUser;
    const code = inviteCode.trim().toUpperCase();
    if (!user || !code) return alert('合言葉を入力してください。');
    if (!user.email) return alert('メールアドレスが取得できませんでした。再ログインしてください。');
    try {
      const group = await joinGroupByCode(code, user.uid, user.email);
      dispatch({ type: 'SET_GROUP', group });
      dispatch({ type: 'SET_VIEW', view: 'home' });
    } catch (error: unknown) {
      alert(error instanceof Error ? error.message : 'クラブに参加できませんでした。');
    }
  }

  return (
    <div className="view" style={{ justifyContent: 'center', alignItems: 'center', gap: '1rem' }}>
      <div className="text-center" style={{ marginBottom: '0.5rem' }}>
        <BrandLogo size="md" />
        <h1 className="disp" style={{ fontSize: '1.5rem', marginTop: '0.8rem', color: 'var(--accent-bright)' }}>クラブに入ろう</h1>
        <p className="text-muted" style={{ fontSize: '0.82rem' }}>自分たちのクラブを作るか、もらった招待状で参加</p>
      </div>

      <section className="panel-gold" style={{ width: '100%', maxWidth: 360, padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <h2 className="disp text-center" style={{ fontSize: '1.1rem' }}>新しいクラブを作る</h2>
        <input
          type="text"
          value={customCode}
          onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
          className="input-field w-full text-center num"
          style={{ textTransform: 'uppercase', letterSpacing: '0.25rem', fontSize: '1.1rem', color: 'var(--accent-bright)' }}
          placeholder="合言葉を決める（なくてもOK）"
          aria-label="招待コード（省略可）"
          maxLength={16}
        />
        <p className="text-muted text-center" style={{ fontSize: '0.75rem' }}>空欄ならランダムな合言葉を発行します</p>
        <button onClick={handleCreateGroup} className="btn btn-primary w-full" style={{ minHeight: 54, fontSize: '1.1rem' }}>
          クラブを作る
        </button>
      </section>

      <section className="glass" style={{ width: '100%', maxWidth: 360, padding: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
        <h2 className="disp text-center" style={{ fontSize: '1.1rem' }}>招待状で参加する</h2>
        <input
          type="text"
          value={inviteCode}
          onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
          className="input-field w-full text-center num"
          style={{ textTransform: 'uppercase', letterSpacing: '0.35rem', fontSize: '1.3rem', color: 'var(--accent-bright)' }}
          placeholder="合言葉を入力"
          aria-label="招待コード"
          maxLength={16}
        />
        <button onClick={handleJoinGroup} className="btn w-full" style={{ minHeight: 52, fontSize: '1.05rem' }}>
          入場する
        </button>
      </section>

      <button onClick={logout} className="btn btn-sm btn-ghost" style={{ fontFamily: 'var(--font-family)' }}>
        ログアウト
      </button>
    </div>
  );
}
