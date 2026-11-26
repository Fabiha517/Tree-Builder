import { useEffect, useState } from 'react';

// The sample tree on the landing page. It builds itself, holds, fades out and starts again, forever.
const CARDS = [
  ['Ahmed', '1948', 80, 8, 0], ['Maya', '1952', 230, 8, 0],
  ['Sara', '1976', 40, 140, 1], ['Hamza', '1974', 190, 140, 1], ['Bilal', '1980', 380, 140, 1],
  ['Zain', '2005', 55, 272, 2], ['Amal', '2008', 205, 272, 2],
];
const LINES = [
  ['M204 29H230M204 35H230', 0.5],
  ['M142 56V76M292 56V76M142 76H292M217 76V104', 0.8],
  ['M102 104H442M102 104V140M442 104V140', 1.1],
  ['M164 161H190M164 167H190', 1.3],
  ['M102 188V208M252 188V208M102 208H252M177 208V236', 1.5],
  ['M117 236H267M117 236V272M267 236V272', 1.8],
];
const LOOP_MS = 12000;

export default function TreeArt() {
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setCycle((c) => c + 1), LOOP_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="artwrap" aria-hidden="true">
      <div className="art">
        <div className="cyc" key={cycle}>
          <svg width="520" height="340" viewBox="0 0 520 340" fill="none" stroke="#8E9684" strokeWidth="2.2" strokeLinecap="round">
            {LINES.map(([d, delay], i) => (
              <path key={i} d={d} pathLength="1" className="ln" style={{ '--d': delay + 's' }} />
            ))}
          </svg>
          {CARDS.map(([n, y, l, t, z], i) => (
            <div key={n} className="ac" style={{ left: l, top: t, '--z': z * 18 + 'px', '--d': 0.1 + i * 0.12 + 's' }}>
              <i className={'v' + (i % 3)}>{n[0]}</i>
              <span><b>{n}</b><small>{y}</small></span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
