import { useState, type FormEvent } from 'react';
import { signIn } from '../account';
import { Logo } from './icons';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const problem = await signIn(email.trim(), password);
    if (problem) setError(`Could not sign in: ${problem}`);
    setBusy(false);
  };

  return (
    <form className="login" onSubmit={(e) => void submit(e)}>
      <h1><Logo />Idea Pipeline</h1>
      <p>Sign in to see your board on this device.</p>
      <label className="lbl" htmlFor="email">Email</label>
      <input id="email" className="in" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <label className="lbl" htmlFor="password">Password</label>
      <input id="password" className="in" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      <p className="msg" role="alert">{error}</p>
      <button className="btn pri" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  );
}
