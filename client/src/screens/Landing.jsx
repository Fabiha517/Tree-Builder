	import Button from '../components/Button.jsx';
	import Icon from '../components/Icon.jsx';
	import TreeArt from '../components/TreeArt.jsx';
	import STR from '../strings.js';

	const ROW1 = [['parent', 'aFa'], ['parent', 'aMo'], ['heart', 'aPa'], ['child', 'aCh'], ['users', 'aSi'], ['link', 'cLink']];
	const ROW2 = [['heart', 'cMarr'], ['users', 'cHalf'], ['parent', 'cUnk'], ['tidy', 'cAuto'], ['target', 'cDrag'], ['undo', 'cUndo'], ['check', 'cSaved']];
	const FACTS = [['users', 'f1'], ['tidy', 'f2'], ['check', 'f3']];

	// A row of chips that scrolls forever. The list is doubled so the loop has no gap.
	function Row({ items, reverse }) {
		return (
			<div className="marq">
				<div className={'track' + (reverse ? ' rev' : '')}>
					{[...items, ...items].map(([ic, k], i) => (
						<span className="chip" key={i}><span className="ico"><Icon name={ic} size={18} /></span>{STR[k]}</span>
					))}
				</div>
			</div>
		);
	}

	export default function Landing({ onStart, onLogin }) {
		const how = () => document.getElementById('how')?.scrollIntoView({ behavior: 'smooth' });
		return (
			<div className="land">
				<span className="blob b1" />
				<span className="blob b2" />
				<span className="dgrid" />
				<nav className="nav">
					<div className="brand">
						<span className="mark"><Icon name="tree" size={20} /></span>
						<b>{STR.brand}</b>
					</div>
					{onLogin && <Button variant="secondary" onClick={onLogin}>{STR.logIn}</Button>}
				</nav>

				<section className="hero">
					<div className="copy">
						<span className="eyebrow">{STR.eyebrow}</span>
						<h1>{STR.h1a} <em>{STR.h1em}</em> {STR.h1b}</h1>
						<p className="lead">{STR.sub}</p>
						<div className="row">
							<Button icon="arrow" onClick={onStart}>{STR.start}</Button>
							<Button variant="ghost" onClick={how}>{STR.cSee}</Button>
						</div>
						<p className="fine">{STR.note}</p>
					</div>
					<TreeArt />
				</section>

				<section className="band" id="how">
					<h2 >{STR.bandT}</h2>
					<Row items={ROW1} />
					<Row items={ROW2} reverse />
					<div className="facts">
						{FACTS.map(([ic, k]) => (
							<div className="fact" key={k}>
								<span className="ico"><Icon name={ic} size={20} /></span>
								<div><h3>{STR[k + 't']}</h3><p>{STR[k + 'd']}</p></div>
							</div>
						))}
					</div>
				</section>
			</div>
		);
	}
