import Button from './Button.jsx';
import STR from '../strings.js';

export default function Toast({ toast, onUndo }) {
  if (!toast) return null;
  return (
    <div className="toast">
      <span>{toast.msg}</span>
      {toast.undoable && <Button onClick={onUndo}>{STR.undo}</Button>}
    </div>
  );
}
