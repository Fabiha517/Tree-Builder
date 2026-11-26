// A labelled field: text input, select (`opts`), tick boxes (`checks`) or big toggle buttons (`seg`).
export default function Field({ label, value, onChange, opts, checks, seg, num, placeholder, autoFocus, type, autoComplete }) {
  if (seg) {
    return (
      <div>
        <label>{label}</label>
        <div className="seg" role="radiogroup">
          {seg.map(([val, text]) => (
            <button type="button" key={val} role="radio" aria-checked={value === val}
                    className={value === val ? 'on' : ''} onClick={() => onChange(val)}>{text}</button>
          ))}
        </div>
      </div>
    );
  }
  if (checks) {
    return (
      <div>
        <label>{label}</label>
        {checks.map(([id, text]) => (
          <label key={id} className="chk">
            <input type="checkbox" checked={value.includes(id)}
                   onChange={(e) => onChange(e.target.checked ? [...value, id] : value.filter((x) => x !== id))} />
            {text}
          </label>
        ))}
      </div>
    );
  }
  return (
    <div>
      <label>{label}</label>
      {opts ? (
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          {opts.map((o) => <option key={o[0]} value={o[0]}>{o[1]}</option>)}
        </select>
      ) : (
        <input
          autoFocus={autoFocus} value={value} placeholder={placeholder || ''} type={type || 'text'} autoComplete={autoComplete || 'off'}
          inputMode={num ? 'numeric' : undefined} maxLength={num ? 4 : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}