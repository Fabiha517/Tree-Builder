import Button from './Button.jsx';
import Icon from './Icon.jsx';
import STR from '../strings.js';

export default function Header({ isGuest, status, hasPeople, onUndo, onTidy, onStartOver, onLogout, onAuth, onPdf, onZoomIn, onZoomOut, onFitTree }) {
  return (
    <header>
      <div className="brand">
        <span className="mark"><Icon name="tree" size={20} /></span>
        <h2>{STR.title}</h2>
      </div>
      {status === 'error' && (
        <span className="sv bad" aria-live="polite">
          {isGuest ? STR.saveErrGuest : STR.saveErr}
        </span>
      )}
      <div className="tools">
        {hasPeople && (
          <>
            <Button variant="ghost" icon="zoomOut" title={STR.zout} aria-label={STR.zout} className="ticon" onClick={onZoomOut} />
            <Button variant="ghost" icon="zoomIn" title={STR.zin} aria-label={STR.zin} className="ticon" onClick={onZoomIn} />
            <Button variant="ghost" icon="target" title={STR.fitTree} aria-label={STR.fitTree} onClick={onFitTree}>{STR.fitTree}</Button>
            <span className="tsep" aria-hidden="true" />
          </>
        )}
        <Button variant="ghost" icon="undo" title={STR.undo} onClick={onUndo}>{STR.undo}</Button>
        <Button variant="ghost" icon="tidy" title={STR.tidy} onClick={onTidy}>{STR.tidy}</Button>
        <Button variant="ghost" icon="download" title={STR.pdf} onClick={onPdf}>{STR.pdf}</Button>
        <Button variant="ghost" icon="restart" title={STR.over} onClick={onStartOver}>{STR.over}</Button>
      </div>
      {isGuest ? (
        <Button variant="secondary" icon="lock" onClick={() => onAuth('login')}>{STR.logIn}</Button>
      ) : (
        <Button variant="secondary" icon="logout" onClick={onLogout}>{STR.logOut}</Button>
      )}
    </header>
  );
}
