import Button from './Button.jsx';
import STR from '../strings.js';

export default function ZoomControls({ onIn, onOut, onCenter }) {
  return (
    <div className="zc">
      <Button variant="ghost" icon="plus" aria-label={STR.zin} onClick={onIn} />
      <Button variant="ghost" icon="minus" aria-label={STR.zout} onClick={onOut} />
      <Button variant="ghost" icon="target" aria-label={STR.center} onClick={onCenter} />
    </div>
  );
}
