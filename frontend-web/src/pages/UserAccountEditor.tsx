import { FormEvent, useEffect, useRef, useState } from 'react';

export type EditableAccount = { id: number; email: string; study_number: string; full_name?: string };
type Call = <T>(path: string, init?: RequestInit) => Promise<T>;
export function UserAccountEditor({ account, call, onClose, onSaved }: { account: EditableAccount; call: Call; onClose: () => void; onSaved: () => void }) {
  const [original, setOriginal] = useState(account);
  const [name, setName] = useState(account.full_name ?? '');
  const [email, setEmail] = useState(account.email);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [operatorPassword, setOperatorPassword] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const saving = useRef(false);
  const modal = useRef<HTMLDivElement>(null);
  const sensitive = email.trim().toLowerCase() !== original.email || password.length > 0;
  const changed = name.trim() !== (original.full_name ?? '') || email.trim().toLowerCase() !== original.email || password.length > 0;
  useEffect(() => {
    let active = true; setError('');
    call<EditableAccount>(`admin/users/${account.id}`).then(value => { if (active) { setOriginal(value); setName(value.full_name ?? ''); setEmail(value.email); setReady(true); } })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Маалымат жүктөлгөн жок.'); });
    return () => { active = false; };
  }, [account.id, call, revision]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving.current) onClose();
      if (event.key === 'Tab') {
        const items = modal.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])');
        if (!items?.length) return;
        if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus(); }
        else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    modal.current?.querySelector<HTMLElement>('button')?.focus();
    return () => { document.removeEventListener('keydown', keydown); previous?.focus(); };
  }, [onClose]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving.current || !ready || !changed) return;
    if (password && (password.length < 8 || password !== confirm)) { setError('Жаңы сырсөз кеминде 8 белгиден туруп, эки талаада бирдей болушу керек.'); return; }
    const body: Record<string, string> = {};
    if (name.trim() !== (original.full_name ?? '')) body.full_name = name.trim();
    if (email.trim().toLowerCase() !== original.email) body.email = email.trim().toLowerCase();
    if (password) body.new_password = password;
    if (sensitive) body.operator_password = operatorPassword;
    saving.current = true; setBusy(true); setError('');
    try { await call(`admin/users/${account.id}`, { method: 'PATCH', body: JSON.stringify(body) }); onSaved(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Сакталган жок.'); }
    finally { saving.current = false; setBusy(false); }
  }
  return <div className="modal-bg"><div ref={modal} className="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="account-editor-title">
    <div className="modal-head"><h2 id="account-editor-title">Аккаунтту өзгөртүү</h2><button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onClose} aria-label="Жабуу">✕</button></div>
    <p className="muted">Окуу № {account.study_number}</p>
    <form onSubmit={event => { void save(event); }}>
      <label>Аты-жөнү<input maxLength={150} value={name} onChange={event => setName(event.target.value)} disabled={busy || !ready} /></label>
      <label>Gmail / Email — кирүү логини<input type="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} disabled={busy || !ready} autoComplete="off" /></label>
      <label>Жаңы сырсөз<input type="password" maxLength={128} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} disabled={busy || !ready} /></label>
      <small className="muted">Сырсөздү өзгөртпөсөңүз, бош калтырыңыз.</small>
      {!!password && <label>Жаңы сырсөздү кайталаңыз<input type="password" required maxLength={128} autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} disabled={busy} /></label>}
      {sensitive && <><label>Сиздин учурдагы сырсөзүңүз<input type="password" required maxLength={4096} autoComplete="current-password" value={operatorPassword} onChange={event => setOperatorPassword(event.target.value)} disabled={busy} /></label><small className="muted">Ырастоо үчүн өзүңүздүн сырсөзүңүз керек. Колдонуучунун эски сырсөзү талап кылынбайт.</small></>}
      <small className="muted">Почта же сырсөз өзгөрсө, колдонуучу аккаунтка кайра кирет.</small>
      {!!error && <div role="alert" className="alert">{error}{!ready && <button type="button" className="link-btn" onClick={() => setRevision(value => value + 1)}>Кайра жүктөө</button>}</div>}
      <div className="modal-actions"><button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Жокко чыгаруу</button><button className="btn btn-primary" disabled={busy || !ready || !changed}>{busy ? 'Сакталууда…' : 'Сактоо'}</button></div>
    </form>
  </div></div>;
}
