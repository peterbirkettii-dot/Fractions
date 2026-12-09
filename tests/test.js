// Run: node tests/test.js
const Gen = require('../gen.js');
const Check = require('../check.js');

let problems = 0, steps = 0, wrongChecked = 0, withTag = 0, fails = [];
const tagsSeen = {};

function answerVal(s) {
  if (s.kind === 'frac') {
    const v = {};
    if (s.fixedN == null) v.n = String(s.answer.n);
    if (s.fixedD == null) v.d = String(s.answer.d);
    return v;
  }
  if (s.kind === 'dec') return String(s.answer);
  return String(s.answer);
}

for (let level = 1; level <= 12; level++) {
  for (let i = 0; i < 1500; i++) {
    const p = Gen.generate(level);
    problems++;
    if (!p.prompt || !p.steps.length || !p.solution.length) fails.push('empty parts L' + level);
    if (p.resultHtml == null && p.resultText == null && (p.fromLevel||level) !== 5) fails.push('no result L' + level + ' ' + p.key);
    for (const s of p.steps) {
      steps++;
      const r = Check.checkStep(s, answerVal(s));
      if (r.state !== 'right') fails.push('answer key rejected: L' + level + ' ' + p.key + ' step ' + s.id + ' ' + JSON.stringify(r));
      if (!s.hint) fails.push('no hint ' + p.key);
      // fuzz wrong answers
      const wrongs = [];
      if (s.kind === 'num') for (let v = 0; v <= 150; v++) if (v !== s.answer) wrongs.push(String(v));
      if (s.kind === 'dec') for (let v = 0; v <= 1000; v++) { const x = v / 100; if (Math.abs(x - s.answer) > 1e-9) wrongs.push(String(x)); }
      if (s.kind === 'choice') for (const o of s.options) if (o.v !== s.answer) wrongs.push(o.v);
      if (s.kind === 'frac') for (let n = 0; n <= 60; n++) for (const d of [s.answer.d, 2 * s.answer.d, s.answer.d + 1]) {
        if (n === s.answer.n && d === s.answer.d) continue;
        const v = {};
        if (s.fixedN == null) v.n = String(n);
        if (s.fixedD == null) v.d = String(d);
        wrongs.push(v);
      }
      for (const w of wrongs) {
        const r2 = Check.checkStep(s, w);
        wrongChecked++;
        if (r2.state === 'right' && !(s.kind === 'frac' && s.fixedD != null && w.n == s.answer.n)) {
          fails.push('wrong accepted L' + level + ' ' + p.key + ' ' + s.id + ' ' + JSON.stringify(w));
        }
        if (r2.state === 'wrong') { if (r2.tag) { withTag++; tagsSeen[r2.tag] = (tagsSeen[r2.tag] || 0) + 1; if (!Gen.TAGS[r2.tag]) fails.push('unknown tag ' + r2.tag); } }
      }
    }
  }
}
console.log('problems:', problems, 'steps:', steps, 'wrong answers checked:', wrongChecked, 'diagnosed:', withTag);
console.log('tags seen:', tagsSeen);
if (fails.length) { console.log('FAILS:', fails.length); console.log(fails.slice(0, 20).join('\n')); process.exit(1); }
console.log('ALL OK');
