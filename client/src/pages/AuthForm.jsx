import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Field from '../components/Field.jsx';
import Status from '../components/Status.jsx';

// Login and Register share one component.
export default function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({}); setStatus({ kind: 'loading', message: isRegister ? 'Creating your account…' : 'Logging in…' });
    try {
      if (isRegister) await auth.register(form); else await auth.login(form.email, form.password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setErrors(err.fields || {});
      setStatus({ kind: 'error', message: err.message });
      setBusy(false);
    }
  }

  return (
    <div className="narrow panel">
      <h2>{isRegister ? 'Create an account' : 'Log in'}</h2>
      <form onSubmit={submit} noValidate>
        {isRegister && (
          <Field label="Name" error={errors.name}>
            <input autoComplete="name" value={form.name} onChange={set('name')} />
          </Field>
        )}
        <Field label="Email" error={errors.email}>
          <input type="email" autoComplete="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Password" hint={isRegister ? 'At least 8 characters with a letter and a number' : undefined} error={errors.password}>
          <input type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
        </Field>
        <Status {...(status || {})} />
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{isRegister ? 'Create account' : 'Log in'}</button>
      </form>
      <p className="hint">
        {isRegister ? <>Already registered? <Link to="/login">Log in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}
      </p>
    </div>
  );
}
