import { useState } from 'react';
import { api } from '../api';
import { PageHeader, Field, useSubmit } from '../components/ui';

export default function ChangePassword() {
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm: '' });
  const [done, setDone] = useState(false);
  const { busy, error, submit, setError } = useSubmit(async () => {
    if (form.new_password !== form.confirm) return setError('The new passwords do not match');
    await api('/auth/change-password', { method: 'POST', body: { current_password: form.current_password, new_password: form.new_password } });
    setDone(true);
    setForm({ current_password: '', new_password: '', confirm: '' });
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <>
      <PageHeader title="Change password" />
      <form className="card form narrow" onSubmit={submit}>
        <Field label="Current password"><input type="password" value={form.current_password} onChange={set('current_password')} required /></Field>
        <Field label="New password" hint="At least 8 characters"><input type="password" value={form.new_password} onChange={set('new_password')} minLength={8} required /></Field>
        <Field label="Repeat new password"><input type="password" value={form.confirm} onChange={set('confirm')} required /></Field>
        {error && <div className="notice error">{error}</div>}
        {done && <div className="notice success">Password changed.</div>}
        <button className="btn primary" disabled={busy}>Save password</button>
      </form>
    </>
  );
}
