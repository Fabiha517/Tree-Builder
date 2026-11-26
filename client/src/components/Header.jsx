import Button from './Button.jsx';
import Icon from './Icon.jsx';
import STR from '../strings.js';

export default function Header({ status, onUndo, onTidy, onStartOver, onLogout ,onPdf}) {
  return (
    <header>
      <div className="brand">
        <span className="mark"><Icon name="tree" size={20} /></span>
        <h2>{STR.title}</h2>
      </div>
      <span className={'sv' + (status === 'error' ? ' bad' : '')} aria-live="polite">
        {status === 'saved' && <><Icon name="check" size={14} />{STR.saved}</>}
        {status === 'error' && STR.saveErr}
      </span>
      <div className="tools">
        <Button variant="ghost" icon="undo" onClick={onUndo}>{STR.undo}</Button>
        <Button variant="ghost" icon="tidy" onClick={onTidy}>{STR.tidy}</Button>
                <Button variant="ghost" icon="download" onClick={onPdf}>{STR.pdf}</Button>
        <Button variant="ghost" icon="restart" onClick={onStartOver}>{STR.over}</Button>
      </div>
      <Button variant="secondary" icon="logout" onClick={onLogout}>{STR.logOut}</Button>
    </header>
  );
}
