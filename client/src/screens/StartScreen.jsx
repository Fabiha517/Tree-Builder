import { useState } from 'react';
import Button from '../components/Button.jsx';
import Field from '../components/Field.jsx';
import Icon from '../components/Icon.jsx';
import STR from '../strings.js';

export default function StartScreen({ onBegin, onBack }) {
  const [name, setName] = useState('');
  const [err, setErr] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) { setErr(true); return; }
    onBegin(name.trim());
  };
  return (
    <form className="c" onSubmit={submit}>
      <div className="pane">
        <span className="glyph"><Icon name="plus" size={26} /></span>
        <h1>{STR.who}</h1>
        <p>{STR.whoh}</p>
        <Field label="" value={name} onChange={setName} placeholder={STR.namePh} autoFocus />
        {err && <p className="err">{STR.needName}</p>}
        <div className="row center">
          <Button type="submit" icon="arrow">{STR.add}</Button>
          {onBack && <Button variant="ghost" onClick={onBack}>{STR.back}</Button>}
        </div>
      </div>
    </form>
  );
}
