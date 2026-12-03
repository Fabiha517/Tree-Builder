import { useState } from 'react';
import Button from '../components/Button.jsx';
import Field from '../components/Field.jsx';
import Icon from '../components/Icon.jsx';
import AuthArt from '../components/AuthArt.jsx';
import { checkPassword } from '../lib/password.js';
import STR from '../strings.js';

export default function AuthScreen({ auth, initialMode = 'register', onBack, onDone }) {
  const [mode, setMode] = useState(initialMode);
  const [f, setF] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reg = mode === 'register';
  const set = (k) => (v) => setF({ ...f, [k]: v });

  const submit = async (e) => {
    e.preventDefault();
    const email = f.email.trim().toLowerCase();
    if (reg) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setErr(STR.badEmail); return; }
      const c = checkPassword(f.password, { email });
      if (!c.ok) { setErr(c.error || STR.pwErr); return; }
    }
    setErr(''); setBusy(true);
    try {
      await (reg ? auth.register({ email: f.email, password: f.password }) : auth.login({ email: f.email, password: f.password }));
      onDone(mode);
    } catch (x) { setErr(x.message); setBusy(false); }
  };

  return (
    <div className="authpage">
      <aside className="aside">
        <div className="brand">
          <span className="mark"><Icon name="tree" size={20} /></span>
          <b>{STR.brand}</b>
        </div>
        <h2>{STR.authTag}</h2>
        <AuthArt />
      </aside>

      <main className="formside">
        <form className="fcard" onSubmit={submit}>
          <Button variant="ghost" icon="back" className="back" onClick={onBack}>{STR.back}</Button>
          <div className="fhead">
            <h1>{reg ? STR.signUpT : STR.logInT}</h1>
            <p>{reg ? STR.signUpS : STR.logInS}</p>
          </div>
          <Field label={STR.email} type="email" value={f.email} onChange={set('email')} autoFocus autoComplete="email" />
          <Field label={STR.password} type={show ? 'text' : 'password'} value={f.password} onChange={set('password')}
                 placeholder={reg ? STR.pwHint : ''} autoComplete={reg ? 'new-password' : 'current-password'} />
          <label className="chk">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
            {STR.showPw}
          </label>
          {err && <p className="err">{err}</p>}
          <Button type="submit" disabled={busy}>{reg ? STR.signUp : STR.logIn}</Button>
          <button type="button" className="swap" onClick={() => { setMode(reg ? 'login' : 'register'); setErr(''); }}>
            {reg ? STR.haveAcc : STR.noAcc}
          </button>
        </form>
      </main>
    </div>
  );
}
