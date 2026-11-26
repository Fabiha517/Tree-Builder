import { useState } from 'react';
import Button from '../components/Button.jsx';
import Field from '../components/Field.jsx';
import Icon from '../components/Icon.jsx';
import AuthArt from '../components/AuthArt.jsx';
import PasswordMeter from '../components/PasswordMeter.jsx';
import { checkPassword } from '../lib/password.js';
import STR from '../strings.js';

export default function AuthScreen({ auth, initialMode = 'register', onBack, onDone }) {
  const [mode, setMode] = useState(initialMode);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const reg = mode === 'register';
  const set = (k) => (v) => setF({ ...f, [k]: v });

  const submit = async (e) => {
    e.preventDefault();
    if (reg) {
      const c = checkPassword(f.password, { email: f.email, name: f.name });
      if (!c.ok) { setErr(c.own ? STR.pwOwn : STR.pwErr); return; }
    }
    setErr(''); setBusy(true);
    try {
      await (reg ? auth.register(f) : auth.login(f));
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
          {reg && <Field label={STR.yourName} value={f.name} onChange={set('name')} autoFocus autoComplete="name" />}
          <Field label={STR.email} type="email" value={f.email} onChange={set('email')} autoFocus={!reg} autoComplete="email" />
          <Field label={STR.password} type={show ? 'text' : 'password'} value={f.password} onChange={set('password')}
                 placeholder={reg ? STR.pwHint : ''} autoComplete={reg ? 'new-password' : 'current-password'} />
          {reg && <PasswordMeter password={f.password} email={f.email} name={f.name} />}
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
