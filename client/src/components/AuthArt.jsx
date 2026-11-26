import { useRef } from 'react';

// A glowing family tree on orbiting rings. It tilts a little as the mouse moves.
const NODES = [
  ['Ahmed', 140, 56], ['Maya', 260, 56],
  ['Sara', 60, 170], ['Bilal', 170, 170], ['Noor', 260, 170], ['Omar', 350, 170],
  ['Zain', 60, 284], ['Amal', 165, 284], ['Ayan', 265, 284],
];
const LINES = [
  ['M164 52H236M164 60H236', 0.3],
  ['M140 78V108M260 78V108M140 108H260M200 108V132M60 132H350M60 132V148M170 132V148M350 132V148', 0.7],
  ['M192 166H238M192 174H238', 1.1],
  ['M170 192V222M260 192V222M170 222H260M215 222V244M165 244H265M165 244V262M265 244V262', 1.4],
  ['M60 192V262', 1.2],
];

export default function AuthArt() {
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty('--ry', (x * 16).toFixed(2));
    ref.current.style.setProperty('--rx', (-y * 12).toFixed(2));
  };
  const leave = () => { ref.current.style.setProperty('--ry', 0); ref.current.style.setProperty('--rx', 0); };

  return (
    <div className="artpane" ref={ref} onPointerMove={move} onPointerLeave={leave} aria-hidden="true">
      <div className="rings"><i className="ring r1" /><i className="ring r2" /><i className="ring r3" /></div>
      <div className="scene">
        <svg viewBox="0 0 410 340" fill="none">
          <g stroke="rgba(230,201,142,.7)" strokeWidth="2" strokeLinecap="round">
            {LINES.map(([d, delay], i) => <path key={i} d={d} pathLength="1" className="aln" style={{ '--d': delay + 's' }} />)}
          </g>
          {NODES.map(([n, x, y], i) => (
            <g key={n} className="nd" style={{ '--d': 0.2 + i * 0.14 + 's' }} transform={`translate(${x} ${y})`}>
              <g className="ng">
                <circle className="halo" r="22" stroke="#E6C98E" strokeWidth="1.5" />
                <circle r="22" fill="rgba(230,201,142,.14)" stroke="rgba(230,201,142,.9)" strokeWidth="1.5" />
                <text y="6" textAnchor="middle" fontSize="17" fill="#F7F4ED" fontFamily="Fraunces, Georgia, serif" fontWeight="600">{n[0]}</text>
                <text y="40" textAnchor="middle" fontSize="11.5" fill="rgba(247,244,237,.72)">{n}</text>
              </g>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
