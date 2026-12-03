import { useState } from 'react';
import Button from './Button.jsx';
import Field from './Field.jsx';
import STR from '../strings.js';

// Generic form dialog. `d` = { title, note, fields, ok, req, cb, del }
// A field can have `when: [otherKey, value]` to show only for that choice.
// `req` is a field key, or a function of the values that returns one.
export default function Dialog({ d, close }) {
  const init = (f) => f.v ?? (f.opts ? f.opts[0][0] : f.seg ? f.seg[0][0] : f.checks ? [] : '');
  const [v, setV] = useState(() => Object.fromEntries(d.fields.map((f) => [f.k, init(f)])));
  const [err, setErr] = useState('');
  const show = (f) => !f.when || (v[f.when[0]] ?? 'new') === f.when[1];

  const submit = (e) => {
    e.preventDefault();
    const rk = typeof d.req === 'function' ? d.req(v) : d.req;
    if (rk && !String(v[rk]).trim()) { setErr(d.reqMsg || (rk === 'n' ? STR.needName : STR.pickOne)); return; }
    close();
    d.cb(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? x.trim() : x])));
  };

  const dismiss = () => { close(); d.onCancel?.(); };

  return (
    <div className="modal" onMouseDown={(e) => e.target === e.currentTarget && dismiss()}
         onKeyDown={(e) => e.key === 'Escape' && dismiss()}>
      <form className="dlg" onSubmit={submit} role="dialog" aria-modal="true">
        <h2>{d.title}</h2>
        {d.note && <p>{d.note}</p>}
        {d.fields.filter(show).map((f) => (
          <Field key={f.k} label={f.l} value={v[f.k]} opts={f.opts} checks={f.checks} seg={f.seg} num={f.num}
                 placeholder={f.p} autoFocus={f.k === 'n'}
                 onChange={(val) => setV({ ...v, [f.k]: val })} />
        ))}
        {err && <p className="err">{err}</p>}
        <div className="row">
          <Button type="submit" variant={d.okVariant || 'primary'} className="grow">{d.ok}</Button>
          <Button variant="secondary" className="grow" onClick={dismiss}>{d.cancel || STR.cancel}</Button>
        </div>
        {d.del && <Button variant="danger" onClick={() => { close(); d.del(); }}>{STR.del}</Button>}
      </form>
    </div>
  );
}