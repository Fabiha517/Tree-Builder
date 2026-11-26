import Icon from './Icon.jsx';
import { checkPassword } from '../lib/password.js';

// A strength bar plus three small rules that tick off as the password improves.
export default function PasswordMeter({ password, email, name }) {
  const c = checkPassword(password, { email, name });
  return (
    <div >
      <div >
        <div className={'pbar s' + c.score}><i /><i /><i /><i /></div>
        <b>{password ? c.label : ''}</b>
      </div>
      <div >
        {c.rules.map((r) => (
          <span key={r.text} className={r.ok ? 'ok' : ''}>  
            {r.ok ? <Icon name="check" size={12} /> : <u />}{r.text}
          </span>
        ))}
      </div>
    </div>
  );
}
