import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useRoster } from '../hooks/useRoster';
import { ConfirmDialog } from '../components/ConfirmDialog';
import type { GroupMember } from '../types';

export function MemberManageView() {
  const { state, dispatch } = useApp();
  const { addMember, removeMember, restoreMember, renameMember } = useRoster();
  const members = state.groupInfo?.members ?? [];
  const active = members.filter((m) => !m.removed);
  const removed = members.filter((m) => m.removed);

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [removing, setRemoving] = useState<GroupMember | null>(null);

  async function handleAdd() {
    const name = newName.trim();
    if (!name) return;
    setNewName('');
    await addMember(name);
  }

  async function handleRename(id: string) {
    const name = editName.trim();
    setEditingId(null);
    if (name) await renameMember(id, name);
  }

  function startEdit(id: string, name: string) {
    setEditingId(id);
    setEditName(name);
  }

  const rowStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 6px 6px 14px', minHeight: 56 } as const;

  return (
    <div className="view">
      <div className="page-head" style={{ gridTemplateColumns: '72px 1fr 72px' }}>
        <button onClick={() => dispatch({ type: 'SET_VIEW', view: 'home' })} className="btn btn-sm">戻る</button>
        <h2 className="page-title chrome chrome-shadow">メンバー名簿</h2>
        <span />
      </div>

      <div className="panel-gold" style={{ display: 'flex', gap: 8, padding: 12, marginBottom: '0.5rem' }}>
        <input
          className="input-field"
          style={{ flex: 1, minWidth: 0 }}
          placeholder="新しい仲間の名前"
          aria-label="新しい仲間の名前"
          value={newName}
          maxLength={20}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleAdd(); }}
        />
        <button onClick={handleAdd} className="btn btn-pink">＋追加</button>
      </div>

      <div className="sec-divider"><span>メンバー（{active.length}人）</span><div className="sec-line" /></div>
      <div className="flex flex-col gap-2 mb-4">
        {active.length === 0 && (
          <p className="text-muted text-center" style={{ fontSize: '0.9rem', lineHeight: 1.7, padding: '1.5rem 0' }}>
            まだ誰もいません。<br />最初の仲間を上から追加しよう。
          </p>
        )}
        {active.map((member) => (
          <div key={member.id} className="glass" style={editingId === member.id ? { ...rowStyle, boxShadow: 'inset 0 0 0 2px var(--accent-color), 0 0 16px rgba(255,213,74,0.35)' } : rowStyle}>
            {editingId === member.id ? (
              <>
                <input
                  className="input-field"
                  style={{ flex: 1, minWidth: 0, padding: '0.6rem 0.75rem' }}
                  value={editName}
                  aria-label="新しい名前"
                  autoFocus
                  maxLength={20}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleRename(member.id); }}
                />
                <button onClick={() => handleRename(member.id)} className="btn btn-sm btn-primary">保存</button>
              </>
            ) : (
              <>
                <span className="disp" style={{ fontSize: '1.05rem' }}>{member.name}</span>
                <div className="flex" style={{ gap: 2 }}>
                  <button onClick={() => startEdit(member.id, member.name)} className="btn btn-sm btn-ghost">改名</button>
                  <button onClick={() => setRemoving(member)} className="btn btn-sm btn-ghost" style={{ color: '#ff9dbb' }}>外す</button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      {removed.length > 0 && (
        <>
          <div className="sec-divider" style={{ marginTop: '0.5rem' }}><span>名簿から外したメンバー</span><div className="sec-line" /></div>
          <p className="text-muted" style={{ fontSize: '0.75rem', margin: '-0.4rem 0.1rem 0.6rem' }}>過去の記録は残っています。いつでも戻せます。</p>
          <div className="flex flex-col gap-2">
            {removed.map((member) => (
              <div key={member.id} className="glass" style={{ ...rowStyle, opacity: 0.55 }}>
                <span className="disp" style={{ fontSize: '1.05rem' }}>{member.name}</span>
                <button onClick={() => restoreMember(member.id)} className="btn btn-sm btn-ghost" style={{ color: 'var(--accent-bright)' }}>戻す</button>
              </div>
            ))}
          </div>
        </>
      )}

      {removing && (
        <ConfirmDialog
          danger
          title={`${removing.name} を名簿から外しますか？`}
          body={<p className="text-muted" style={{ fontSize: '0.85rem' }}>過去の記録は残り、いつでも戻せます。</p>}
          confirmLabel="名簿から外す"
          onConfirm={() => { removeMember(removing.id); setRemoving(null); }}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
