/* gen.js - builds every problem backward from its answer.
 * A problem is a bundle: prompt, pictures, steps (each with answer, hint,
 * mistake-diagnosis), and a worked solution. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Gen = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEN = [2, 3, 4, 5, 6, 8, 10, 12];
  const DN = { 2: 'halves', 3: 'thirds', 4: 'fourths', 5: 'fifths', 6: 'sixths', 8: 'eighths', 10: 'tenths', 12: 'twelfths', 100: 'hundredths' };
  const NAMES = ['Mia', 'Jon', 'Ava', 'Leo', 'Zoe', 'Sam', 'Ivy', 'Max', 'Eli', 'Nia'];

  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  const close = (a, b) => Math.abs(a - b) < 1e-9;

  const F = (n, d) => '<span class="frac"><span class="fn">' + n + '</span><span class="fd">' + d + '</span></span>';
  const FQ = (d) => '<span class="frac"><span class="fn ans">?</span><span class="fd">' + d + '</span></span>';
  const ANS = '<span class="ans">?</span>';

  const TAGS = {
    'count-shaded': 'Counted only the shaded parts when asked for all the parts',
    'count-empty': 'Counted only the empty parts',
    'added-bottoms': 'Added the bottoms',
    'bottom-changed': 'Changed the bottom when it should stay the same',
    'added-instead': 'Added when it should be subtract (or the reverse)',
    'wrong-operation': 'Picked the wrong operation in a word problem',
    'top-not-changed': 'Changed the bottom but not the top (equal fractions)',
    'added-not-multiplied': 'Added instead of multiplying (equal fractions)',
    'bigger-bottom': 'Thought a bigger bottom means a bigger fraction',
    'not-smallest': 'Used a shared bottom that is not the smallest one',
    'place-value': 'Decimal place value (tenths vs hundredths)',
    'wrong-direction': 'Went the wrong direction (more vs less)',
    'arithmetic': 'Arithmetic slip'
  };

  // ---------- level info ----------
  const LEVELS = [
    { n: 1, title: 'Name the fraction', icon: '🍕',
      concept: '<p>A fraction counts <b>equal parts</b>.</p><p>The <b>bottom</b> is how many parts in all. The <b>top</b> is how many are shaded.</p>' +
        '<p class="ex">Example: 8 parts in all, 3 shaded → ' + F(3, 8) + '</p>' },
    { n: 2, title: 'Add: same bottom', icon: '➕',
      concept: '<p>When the bottoms match, the pieces are the same size. Just count pieces!</p><p><b>Add the tops. The bottom stays the same.</b></p>' +
        '<p class="ex">' + F(3, 8) + ' + ' + F(2, 8) + ': 3 + 2 = 5 pieces, still eighths → ' + F(5, 8) + '</p>' },
    { n: 3, title: 'Subtract: same bottom', icon: '➖',
      concept: '<p>Same idea, but we take pieces away.</p><p><b>Subtract the tops. The bottom stays the same.</b></p>' +
        '<p class="ex">' + F(7, 10) + ' − ' + F(3, 10) + ': 7 − 3 = 4 pieces, still tenths → ' + F(4, 10) + '</p>' },
    { n: 4, title: 'Break it apart', icon: '🧩',
      concept: '<p>A fraction can be split into smaller pieces that add back up to it.</p><p>The bottom stays the same. The <b>tops add up to the top</b>.</p>' +
        '<p class="ex">' + F(5, 6) + ' = ' + F(2, 6) + ' + ' + F(3, 6) + ' because 2 + 3 = 5</p>' },
    { n: 5, title: 'Story problems', icon: '📖',
      concept: '<p>First decide: are we <b>putting together</b> or <b>taking away</b>?</p>' +
        '<p>Clues: “in all” → put together. “left” or “how much farther” → take away.</p>' +
        '<p class="ex">Mia ate ' + F(2, 6) + ' and Jon ate ' + F(3, 6) + '. In all? Put together → ' + F(5, 6) + '</p>' },
    { n: 6, title: 'Equal fractions', icon: '🟰',
      concept: '<p>Cut every piece into smaller pieces and the amount stays the same!</p><p><b>Multiply the top AND the bottom by the same number.</b></p>' +
        '<p class="ex">' + F(1, 2) + ' = ' + F(2, 4) + ' = ' + F(4, 8) + ' (× 2, then × 4)</p>' },
    { n: 7, title: 'Which is bigger? (easy)', icon: '⚖️',
      concept: '<p>You can only compare when the bottoms match.</p><p>Rewrite one fraction so the bottoms are the same. Then the bigger top wins.</p>' +
        '<p class="ex">' + F(1, 2) + ' vs ' + F(3, 8) + ': ' + F(1, 2) + ' = ' + F(4, 8) + '. 4 is more than 3, so ' + F(1, 2) + ' is bigger.</p>' +
        '<p><b>Careful:</b> a bigger bottom means <i>smaller</i> pieces.</p>' },
    { n: 8, title: 'Which is bigger? (both change)', icon: '⚖️',
      concept: '<p>Sometimes neither bottom fits into the other. Find a bottom both can share (the smallest one), and rewrite <b>both</b>.</p>' +
        '<p class="ex">' + F(1, 3) + ' vs ' + F(1, 4) + ': shared bottom 12. ' + F(4, 12) + ' vs ' + F(3, 12) + '. ' + F(1, 3) + ' is bigger.</p>' },
    { n: 9, title: 'Tenths and decimals', icon: '🔟',
      concept: '<p>One digit after the dot means <b>tenths</b>.</p><p class="ex">' + F(3, 10) + ' = 0.3 &nbsp; (3 tenths)</p>' },
    { n: 10, title: 'Hundredths and decimals', icon: '💯',
      concept: '<p>Two digits after the dot means <b>hundredths</b>.</p><p class="ex">' + F(7, 100) + ' = 0.07 &nbsp; ' + F(25, 100) + ' = 0.25</p>' +
        '<p>Tenths can be rewritten as hundredths: multiply top and bottom by 10.</p><p class="ex">' + F(3, 10) + ' = ' + F(30, 100) + '</p>' },
    { n: 11, title: 'One more, one less', icon: '↕️',
      concept: '<p>One <b>tenth</b> is 0.1 (first digit after the dot).</p><p>One <b>hundredth</b> is 0.01 (second digit after the dot).</p>' +
        '<p class="ex">One tenth more than 0.6 → 0.7<br>One hundredth less than 0.50 → 0.49</p>' },
    { n: 12, title: 'Mixed review', icon: '🌟',
      concept: '<p>Problems from every level, mixed up. Figure out what kind it is, then use the steps you know!</p>' }
  ];

  // ---------- helpers ----------
  function num(o) { return Object.assign({ kind: 'num' }, o); }

  // ---------- level 1: name the fraction ----------
  function L1() {
    const d = pick(DEN), n = rnd(1, d - 1), shape = pick(['bar', 'pie']);
    return {
      level: 1, key: '1:' + n + '/' + d + shape,
      prompt: 'What fraction of the ' + (shape === 'pie' ? 'circle' : 'bar') + ' is shaded? ' + ANS,
      resultHtml: F(n, d),
      pics: [{ type: shape, d: d, segs: [{ from: 0, to: n, color: 'blue' }] }],
      steps: [
        num({ id: 'd', label: 'How many equal parts in all?', pre: 'Parts in all (bottom):', answer: d,
          hint: 'Count every piece, the blue ones and the white ones.',
          explain: (u) => {
            if (u === n) return { tag: 'count-shaded', msg: 'That is just the shaded pieces. Count ALL the pieces, blue and white.' };
            if (u === d - n) return { tag: 'count-empty', msg: 'That is just the white pieces. Count ALL the pieces, blue and white.' };
            return { tag: 'arithmetic', msg: 'Count every piece one at a time, blue and white.' };
          } }),
        num({ id: 'n', label: 'How many parts are shaded?', pre: 'Shaded (top):', answer: n,
          hint: 'Count only the blue pieces.',
          explain: (u) => {
            if (u === d) return { tag: 'count-shaded', msg: 'That is all the pieces. Count only the blue ones.' };
            if (u === d - n) return { tag: 'count-empty', msg: 'Those are the white pieces. Count the blue ones.' };
            return { tag: 'arithmetic', msg: 'Count only the blue pieces, one at a time.' };
          } })
      ],
      solution: [
        { label: 'Parts in all', math: String(d), why: 'Count every piece. This is the bottom number.' },
        { label: 'Shaded parts', math: String(n), why: 'Count only the blue pieces. This is the top number.' },
        { label: 'Fraction', math: F(n, d), why: 'Shaded on top, all the parts on the bottom.' }
      ]
    };
  }

  // ---------- level 2 / 3: add and subtract, same bottom ----------
  function L2() {
    const d = pick([3, 4, 5, 6, 8, 10, 12]);
    const a = rnd(1, d - 2), b = rnd(1, d - 1 - a), s = a + b;
    return {
      level: 2, key: '2:' + a + '+' + b + '/' + d,
      prompt: F(a, d) + ' <span class="op">+</span> ' + F(b, d) + ' <span class="op">=</span> ' + ANS,
      resultHtml: F(s, d),
      pics: [
        { type: 'bar', d: d, segs: [{ from: 0, to: a, color: 'blue' }], label: F(a, d) },
        { type: 'bar', d: d, segs: [{ from: 0, to: b, color: 'orange' }], label: F(b, d) }
      ],
      steps: [
        num({ id: 'top', label: 'Add the tops', pre: a + ' + ' + b + ' =', answer: s,
          hint: 'Count the pieces together: ' + a + ' pieces and ' + b + ' more pieces.',
          explain: (u) => (u === a * b ? { tag: 'arithmetic', msg: 'That is ' + a + ' × ' + b + '. We are adding: ' + a + ' + ' + b + '.' } : { tag: 'arithmetic', msg: 'Add the tops: ' + a + ' + ' + b + '.' }) }),
        num({ id: 'bot', label: 'What is the bottom now?', pre: 'The pieces are still the same size. Bottom =', answer: d,
          hint: 'The pieces did not change size. The bottom stays the same.',
          explain: (u) => {
            if (u === 2 * d) return { tag: 'added-bottoms', msg: 'Do not add the bottoms! The bottom is the size of the pieces, and the pieces did not change. They are still ' + DN[d] + '.' };
            if (u === s) return { tag: 'arithmetic', msg: 'That is the new top. The bottom is the size of the pieces: it stays ' + d + '.' };
            return { tag: 'bottom-changed', msg: 'The bottom stays the same: still ' + DN[d] + '.' };
          } })
      ],
      solution: [
        { label: 'Add the tops', math: a + ' + ' + b + ' = ' + s, why: 'We are counting pieces that are the same size.' },
        { label: 'The bottom stays', math: String(d), why: 'The pieces are still ' + DN[d] + ', so the bottom does not change.' },
        { label: 'Answer', math: F(a, d) + ' + ' + F(b, d) + ' = ' + F(s, d), why: '' }
      ]
    };
  }

  function L3() {
    const d = pick([3, 4, 5, 6, 8, 10, 12]);
    const a = rnd(2, d - 1), b = rnd(1, a - 1), r = a - b;
    return {
      level: 3, key: '3:' + a + '-' + b + '/' + d,
      prompt: F(a, d) + ' <span class="op">−</span> ' + F(b, d) + ' <span class="op">=</span> ' + ANS,
      resultHtml: F(r, d),
      pics: [{ type: 'bar', d: d, segs: [{ from: 0, to: a - b, color: 'blue' }, { from: a - b, to: a, color: 'gone' }], label: F(a, d) + ' (take away ' + b + ')' }],
      steps: [
        num({ id: 'top', label: 'Subtract the tops', pre: a + ' − ' + b + ' =', answer: r,
          hint: 'Start with ' + a + ' pieces. Take away ' + b + '.',
          explain: (u) => (u === a + b ? { tag: 'added-instead', msg: 'That is ' + a + ' + ' + b + '. The sign is minus, so take away: ' + a + ' − ' + b + '.' } : { tag: 'arithmetic', msg: 'Take ' + b + ' away from ' + a + '.' }) }),
        num({ id: 'bot', label: 'What is the bottom now?', pre: 'The pieces are still the same size. Bottom =', answer: d,
          hint: 'Taking pieces away does not change their size. The bottom stays the same.',
          explain: (u) => {
            if (u === 0) return { tag: 'bottom-changed', msg: 'Do not subtract the bottoms! They are still ' + DN[d] + '.' };
            return { tag: 'bottom-changed', msg: 'The bottom stays the same: still ' + DN[d] + '.' };
          } })
      ],
      solution: [
        { label: 'Subtract the tops', math: a + ' − ' + b + ' = ' + r, why: 'We take ' + b + ' pieces away from ' + a + ' pieces.' },
        { label: 'The bottom stays', math: String(d), why: 'The pieces are still ' + DN[d] + '.' },
        { label: 'Answer', math: F(a, d) + ' − ' + F(b, d) + ' = ' + F(r, d), why: '' }
      ]
    };
  }

  // ---------- level 4: break it apart ----------
  function L4() {
    const d = pick([4, 5, 6, 8, 10, 12]);
    const n = rnd(3, d - 1), x = rnd(1, n - 1), y = n - x;
    const first = Math.random() < 0.5;
    const left = first ? FQ(d) : F(x, d), right = first ? F(x, d) : FQ(d);
    return {
      level: 4, key: '4:' + n + '/' + d + 'x' + x + first,
      prompt: F(n, d) + ' <span class="op">=</span> ' + left + ' <span class="op">+</span> ' + right,
      resultText: String(y),
      pics: [{ type: 'bar', d: d, segs: [{ from: 0, to: x, color: 'blue' }, { from: x, to: n, color: 'orange' }], label: F(n, d) }],
      steps: [
        num({ id: 'miss', label: 'Which top goes in the blank?', pre: x + ' + ? = ' + n + '.  The blank is', answer: y,
          hint: 'The two tops must add up to ' + n + '. What do you add to ' + x + ' to make ' + n + '?',
          explain: (u) => {
            if (u === n + x) return { tag: 'added-instead', msg: 'That is ' + n + ' + ' + x + '. The two tops must add UP TO ' + n + ': ' + x + ' + ? = ' + n + '.' };
            if (u === x) return { tag: 'arithmetic', msg: 'The other top is already ' + x + '. Find what to add to ' + x + ' to reach ' + n + '.' };
            return { tag: 'arithmetic', msg: 'Check it: does ' + x + ' + ' + u + ' make ' + n + '?' };
          } })
      ],
      solution: [
        { label: 'Tops must add up to', math: String(n), why: 'The bottom stays ' + d + '. Only the tops split up.' },
        { label: 'Find the blank', math: x + ' + ? = ' + n + '  →  ' + n + ' − ' + x + ' = ' + y, why: 'Take the known top away from the whole top.' },
        { label: 'Answer', math: F(n, d) + ' = ' + F(x, d) + ' + ' + F(y, d), why: '' }
      ]
    };
  }

  // ---------- level 5: story problems ----------
  const WT = [
    { op: '+', shape: 'pie', unit: ' of the pizza', clue: '“in all” means we put the pieces together',
      make: (a, b, d, A, B) => A + ' ate ' + F(a, d) + ' of a pizza. ' + B + ' ate ' + F(b, d) + ' of the same pizza. How much pizza did they eat in all?' },
    { op: '+', shape: 'bar', unit: ' cup', clue: '“in all” means we put the amounts together',
      make: (a, b, d) => 'A recipe uses ' + F(a, d) + ' cup of milk and ' + F(b, d) + ' cup of sugar. How many cups is that in all?' },
    { op: '+', shape: 'bar', unit: ' mile', clue: '“in all” means we put the distances together',
      make: (a, b, d, A) => A + ' walked ' + F(a, d) + ' mile to school and then ' + F(b, d) + ' mile to the park. How far did ' + A + ' walk in all?' },
    { op: '-', shape: 'pie', unit: ' of the pizza', clue: '“left” means some was taken away',
      make: (a, b, d, A) => A + ' had ' + F(a, d) + ' of a pizza. Then ' + A + ' ate ' + F(b, d) + ' of the pizza. How much pizza is left?' },
    { op: '-', shape: 'bar', unit: ' mile', clue: '“how much farther” compares two amounts, so we take away',
      make: (a, b, d, A, B) => A + ' ran ' + F(a, d) + ' mile. ' + B + ' ran ' + F(b, d) + ' mile. How much farther did ' + A + ' run than ' + B + '?' },
    { op: '-', shape: 'bar', unit: ' yard', clue: '“left” means some was cut off, taken away',
      make: (a, b, d, A) => 'A ribbon is ' + F(a, d) + ' yard long. ' + A + ' cuts off ' + F(b, d) + ' yard. How much ribbon is left?' }
  ];

  function L5() {
    const t = pick(WT), d = pick([5, 6, 8, 10, 12]);
    let a, b, r;
    if (t.op === '+') { a = rnd(1, d - 2); b = rnd(1, d - 1 - a); r = a + b; }
    else { a = rnd(3, d - 1); b = rnd(1, a - 1); r = a - b; }
    const A = pick(NAMES); let B = pick(NAMES); while (B === A) B = pick(NAMES);
    const sym = t.op === '+' ? '+' : '−';
    const segs = t.op === '+'
      ? [{ from: 0, to: a, color: 'blue' }, { from: a, to: a + b, color: 'orange' }]
      : [{ from: 0, to: a - b, color: 'blue' }, { from: a - b, to: a, color: 'gone' }];
    return {
      level: 5, key: '5:' + t.op + a + ',' + b + '/' + d + t.unit,
      prompt: '<span class="story">' + t.make(a, b, d, A, B) + '</span>',
      pics: [{ type: t.shape, d: d, segs: segs }],
      steps: [
        { id: 'op', kind: 'choice', label: 'Are we putting pieces together or taking pieces away?',
          options: [{ v: '+', label: '➕ Put together' }, { v: '-', label: '➖ Take away' }], answer: t.op,
          hint: 'Look for the clue words. “In all” means put together. “Left” or “how much farther” means take away.',
          explain: () => ({ tag: 'wrong-operation', msg: 'Read the clue again: ' + t.clue + '.' }) },
        { id: 'ans', kind: 'frac', label: 'Do the math and write the answer', pre: 'Answer:', post: t.unit, answer: { n: r, d: d },
          hint: 'Use the tops: ' + a + ' ' + sym + ' ' + b + '. The bottom stays ' + d + '.',
          explain: (u) => {
            if (u.d !== d) return { tag: u.d === 2 * d && t.op === '+' ? 'added-bottoms' : 'bottom-changed', msg: 'The pieces are still ' + DN[d] + ', so the bottom stays ' + d + '.' };
            if (t.op === '+' && u.n === a - b) return { tag: 'added-instead', msg: 'We are putting together, so add the tops: ' + a + ' + ' + b + '.' };
            if (t.op === '-' && u.n === a + b) return { tag: 'added-instead', msg: 'We are taking away, so subtract the tops: ' + a + ' − ' + b + '.' };
            return { tag: 'arithmetic', msg: 'Check the tops: ' + a + ' ' + sym + ' ' + b + '.' };
          } }
      ],
      solution: [
        { label: 'Put together or take away?', math: t.op === '+' ? '➕ Put together' : '➖ Take away', why: 'Clue: ' + t.clue + '.' },
        { label: 'Do the tops', math: a + ' ' + sym + ' ' + b + ' = ' + r, why: 'The bottom stays ' + d + ' because the pieces are still ' + DN[d] + '.' },
        { label: 'Answer', math: F(r, d) + t.unit, why: '' }
      ]
    };
  }

  // ---------- level 6: equal fractions ----------
  function L6() {
    for (;;) {
      const d = pick([2, 3, 4, 5, 6]), k = pick([2, 3, 4, 5]), D = d * k;
      if (D > 12) continue;
      const n = rnd(1, d - 1), N = n * k;
      return {
        level: 6, key: '6:' + n + '/' + d + '=' + D,
        prompt: F(n, d) + ' <span class="op">=</span> ' + FQ(D),
        resultText: String(N),
        pics: [
          { type: 'bar', d: d, segs: [{ from: 0, to: n, color: 'blue' }], label: F(n, d) },
          { type: 'bar', d: D, segs: [], reveal: [{ from: 0, to: N, color: 'blue' }], label: FQ(D) }
        ],
        steps: [
          num({ id: 'k', label: 'What do you multiply the bottom by?', pre: d + ' × ? = ' + D + '.   Multiply by', answer: k,
            hint: 'What times ' + d + ' makes ' + D + '? Try counting by ' + d + 's.',
            explain: (u) => {
              if (u === D - d) return { tag: 'added-not-multiplied', msg: 'That is what you would ADD. Equal fractions use multiplying: ' + d + ' × ? = ' + D + '.' };
              return { tag: 'arithmetic', msg: 'Check: does ' + d + ' × ' + u + ' make ' + D + '?' };
            } }),
          num({ id: 'top', label: 'Now do the same to the top', pre: n + ' × ' + k + ' =', answer: N,
            hint: 'Whatever you multiply the bottom by, multiply the top by the same number: ' + n + ' × ' + k + '.',
            explain: (u) => {
              if (u === n) return { tag: 'top-not-changed', msg: 'You changed the bottom but not the top. Multiply the top by ' + k + ' too.' };
              if (u === n + (D - d)) return { tag: 'added-not-multiplied', msg: 'That is adding. Multiply: ' + n + ' × ' + k + '.' };
              return { tag: 'arithmetic', msg: 'Check: ' + n + ' × ' + k + '.' };
            } })
        ],
        solution: [
          { label: 'Bottom: ' + d + ' → ' + D, math: d + ' × ' + k + ' = ' + D, why: 'Each piece is cut into ' + k + ' smaller pieces.' },
          { label: 'Top: same number', math: n + ' × ' + k + ' = ' + N, why: 'Every shaded piece is cut up too, so the top gets multiplied by ' + k + '.' },
          { label: 'Answer', math: F(n, d) + ' = ' + F(N, D), why: 'Same amount, smaller pieces.' }
        ]
      };
    }
  }

  // ---------- compare ----------
  function cmpOptions() {
    return [{ v: '<', label: '<  first is smaller' }, { v: '>', label: '>  first is bigger' }];
  }
  function bigBottomChoice(L, R) { return L.d > R.d ? '>' : '<'; }

  function L7() {
    for (;;) {
      const d1 = pick([2, 3, 4, 5, 6]), k = pick([2, 3, 4]), d2 = d1 * k;
      if (d2 > 12) continue;
      const n1 = rnd(1, d1 - 1), n2 = rnd(1, d2 - 1);
      if (n1 * k === n2) continue;
      const small = { n: n1, d: d1 }, big = { n: n2, d: d2 };
      const smallFirst = Math.random() < 0.5;
      const L = smallFirst ? small : big, R = smallFirst ? big : small;
      const ans = L.n * R.d < R.n * L.d ? '<' : '>';
      const N1 = n1 * k;
      return {
        level: 7, key: '7:' + L.n + '/' + L.d + 'v' + R.n + '/' + R.d,
        prompt: F(L.n, L.d) + ' <span class="ans cmp">( ? )</span> ' + F(R.n, R.d),
        resultText: ans,
        pics: [
          { type: 'bar', d: L.d, segs: [{ from: 0, to: L.n, color: 'blue' }], label: F(L.n, L.d) },
          { type: 'bar', d: R.d, segs: [{ from: 0, to: R.n, color: 'orange' }], label: F(R.n, R.d) }
        ],
        steps: [
          { id: 'rw', kind: 'frac', fixedD: d2, label: 'Make the bottoms match. Rewrite ' + n1 + '/' + d1 + ' with a bottom of ' + d2 + '.',
            pre: F(n1, d1) + ' <span class="op">=</span>', answer: { n: N1, d: d2 },
            hint: d1 + ' × ' + k + ' = ' + d2 + ', so multiply the top by ' + k + ' too: ' + n1 + ' × ' + k + '.',
            explain: (u) => {
              if (u.n === n1) return { tag: 'top-not-changed', msg: 'You changed the bottom but not the top. Multiply the top by ' + k + ' too.' };
              if (u.n === n1 + (d2 - d1)) return { tag: 'added-not-multiplied', msg: 'That is adding. Multiply: ' + n1 + ' × ' + k + '.' };
              return { tag: 'arithmetic', msg: 'Check: ' + n1 + ' × ' + k + '.' };
            } },
          { id: 'cmp', kind: 'choice', label: 'Now the bottoms match. Is the first fraction smaller or bigger?',
            options: cmpOptions(), answer: ans,
            hint: 'Compare the tops: ' + (smallFirst ? N1 + ' and ' + n2 : n2 + ' and ' + N1) + '. The bigger top is the bigger fraction.',
            explain: (u) => {
              if (u === bigBottomChoice(L, R) && bigBottomChoice(L, R) !== ans) return { tag: 'bigger-bottom', msg: 'Careful! A bigger bottom means smaller pieces, so it does not make a bigger fraction. Compare the tops now that the bottoms match.' };
              return { tag: 'arithmetic', msg: 'Compare the tops now that the bottoms match: ' + (smallFirst ? N1 + ' and ' + n2 : n2 + ' and ' + N1) + '.' };
            } }
        ],
        solution: [
          { label: 'Match the bottoms', math: F(n1, d1) + ' = ' + F(N1, d2), why: 'Multiply top and bottom by ' + k + '.' },
          { label: 'Compare the tops', math: (smallFirst ? N1 + ' vs ' + n2 : n2 + ' vs ' + N1), why: 'Same size pieces, so the bigger top is the bigger fraction.' },
          { label: 'Answer', math: F(L.n, L.d) + ' ' + ans + ' ' + F(R.n, R.d), why: '' }
        ]
      };
    }
  }

  function L8() {
    for (;;) {
      const d1 = pick([2, 3, 4, 5, 6, 8]), d2 = pick([2, 3, 4, 5, 6, 8]);
      if (d1 === d2 || d1 % d2 === 0 || d2 % d1 === 0) continue;
      const M = lcm(d1, d2);
      if (M > 24) continue;
      const n1 = rnd(1, d1 - 1), n2 = rnd(1, d2 - 1);
      const k1 = M / d1, k2 = M / d2, N1 = n1 * k1, N2 = n2 * k2;
      if (N1 === N2) continue;
      const ans = N1 < N2 ? '<' : '>';
      const hb = d1 > d2 ? '>' : '<';
      const common = (u) => u % d1 === 0 && u % d2 === 0;
      return {
        level: 8, key: '8:' + n1 + '/' + d1 + 'v' + n2 + '/' + d2,
        prompt: F(n1, d1) + ' <span class="ans cmp">( ? )</span> ' + F(n2, d2),
        resultText: ans,
        pics: [
          { type: 'bar', d: d1, segs: [{ from: 0, to: n1, color: 'blue' }], label: F(n1, d1) },
          { type: 'bar', d: d2, segs: [{ from: 0, to: n2, color: 'orange' }], label: F(n2, d2) }
        ],
        steps: [
          num({ id: 'cb', label: 'Find the smallest bottom both fractions can share', pre: 'Shared bottom =', answer: M,
            hint: 'Count by ' + d1 + 's and count by ' + d2 + 's. Which is the first number that is in both lists?',
            explain: (u) => {
              if (u === d1 + d2) return { tag: 'added-bottoms', msg: 'Do not add the bottoms. Find a number in BOTH the ' + d1 + 's list and the ' + d2 + 's list.' };
              if (common(u) && u !== M) return { tag: 'not-smallest', msg: u + ' works, but use the smallest one that works, ' + M + ', so the next steps match.' };
              return { tag: 'arithmetic', msg: 'It has to be a number in BOTH the ' + d1 + 's list and the ' + d2 + 's list.' };
            } }),
          { id: 'r1', kind: 'frac', fixedD: M, label: 'Rewrite ' + n1 + '/' + d1 + ' with a bottom of ' + M, pre: F(n1, d1) + ' <span class="op">=</span>', answer: { n: N1, d: M },
            hint: d1 + ' × ' + k1 + ' = ' + M + ', so multiply the top by ' + k1 + ' too: ' + n1 + ' × ' + k1 + '.',
            explain: (u) => {
              if (u.n === n1) return { tag: 'top-not-changed', msg: 'You changed the bottom but not the top. Multiply the top by ' + k1 + ' too.' };
              if (u.n === n1 + (M - d1)) return { tag: 'added-not-multiplied', msg: 'That is adding. Multiply: ' + n1 + ' × ' + k1 + '.' };
              return { tag: 'arithmetic', msg: 'Check: ' + n1 + ' × ' + k1 + '.' };
            } },
          { id: 'r2', kind: 'frac', fixedD: M, label: 'Rewrite ' + n2 + '/' + d2 + ' with a bottom of ' + M, pre: F(n2, d2) + ' <span class="op">=</span>', answer: { n: N2, d: M },
            hint: d2 + ' × ' + k2 + ' = ' + M + ', so multiply the top by ' + k2 + ' too: ' + n2 + ' × ' + k2 + '.',
            explain: (u) => {
              if (u.n === n2) return { tag: 'top-not-changed', msg: 'You changed the bottom but not the top. Multiply the top by ' + k2 + ' too.' };
              if (u.n === n2 + (M - d2)) return { tag: 'added-not-multiplied', msg: 'That is adding. Multiply: ' + n2 + ' × ' + k2 + '.' };
              return { tag: 'arithmetic', msg: 'Check: ' + n2 + ' × ' + k2 + '.' };
            } },
          { id: 'cmp', kind: 'choice', label: 'Now the bottoms match. Is the first fraction smaller or bigger?', options: cmpOptions(), answer: ans,
            hint: 'Compare the tops: ' + N1 + ' and ' + N2 + '. The bigger top is the bigger fraction.',
            explain: (u) => {
              if (u === hb && hb !== ans) return { tag: 'bigger-bottom', msg: 'Careful! A bigger bottom means smaller pieces. Compare the new tops: ' + N1 + ' and ' + N2 + '.' };
              return { tag: 'arithmetic', msg: 'Compare the new tops: ' + N1 + ' and ' + N2 + '.' };
            } }
        ],
        solution: [
          { label: 'Shared bottom', math: String(M), why: 'The smallest number in both the ' + d1 + 's and the ' + d2 + 's.' },
          { label: 'Rewrite the first', math: F(n1, d1) + ' = ' + F(N1, M), why: 'Multiply top and bottom by ' + k1 + '.' },
          { label: 'Rewrite the second', math: F(n2, d2) + ' = ' + F(N2, M), why: 'Multiply top and bottom by ' + k2 + '.' },
          { label: 'Compare the tops', math: N1 + ' vs ' + N2, why: 'Same size pieces, so the bigger top is bigger.' },
          { label: 'Answer', math: F(n1, d1) + ' ' + ans + ' ' + F(n2, d2), why: '' }
        ]
      };
    }
  }

  // ---------- level 9: tenths <-> decimals ----------
  function L9() {
    const n = rnd(1, 9);
    if (Math.random() < 0.5) {
      return {
        level: 9, key: '9f:' + n,
        prompt: F(n, 10) + ' <span class="op">=</span> ' + ANS,
        resultText: (n / 10).toFixed(1),
        pics: [{ type: 'bar', d: 10, segs: [{ from: 0, to: n, color: 'blue' }], label: F(n, 10) }],
        steps: [
          { id: 'dec', kind: 'dec', label: 'Write it as a decimal', pre: F(n, 10) + ' <span class="op">=</span>', answer: n / 10,
            hint: n + ' tenths: put the ' + n + ' in the tenths place, right after the dot. It is less than 1 whole, so it starts with 0.',
            explain: (u) => {
              if (close(u, n / 100)) return { tag: 'place-value', msg: n + ' tenths has ONE digit after the dot. Two digits would be hundredths.' };
              if (close(u, n)) return { tag: 'place-value', msg: F(n, 10) + ' is less than 1 whole, so the decimal starts with 0 and a dot.' };
              if (close(u, 1 + n / 10)) return { tag: 'place-value', msg: F(n, 10) + ' is less than 1 whole, so it starts with 0.' };
              return { tag: 'arithmetic', msg: 'Put ' + n + ' right after the dot: 0.' + n + '?' };
            } }
        ],
        solution: [
          { label: 'Read it', math: n + ' tenths', why: 'The bottom is 10, so we count tenths.' },
          { label: 'Write it', math: F(n, 10) + ' = 0.' + n, why: 'One digit after the dot means tenths.' }
        ]
      };
    }
    return {
      level: 9, key: '9d:' + n,
      prompt: '0.' + n + ' <span class="op">=</span> ' + FQ(10),
      resultText: String(n),
      pics: [{ type: 'bar', d: 10, segs: [{ from: 0, to: n, color: 'blue' }], label: '0.' + n }],
      steps: [
        num({ id: 'top', label: 'Write it as a fraction with 10 on the bottom', pre: '0.' + n + ' = ?/10.   The top is', answer: n,
          hint: 'One digit after the dot means tenths. The digit is ' + n + ', so it is ' + n + ' tenths.',
          explain: (u) => {
            if (u === n * 10) return { tag: 'place-value', msg: 'One digit after the dot means tenths: 0.' + n + ' is ' + n + ' tenths, so the top is ' + n + '.' };
            return { tag: 'arithmetic', msg: 'Read the digit after the dot. That many tenths.' };
          } })
      ],
      solution: [
        { label: 'Read it', math: '0.' + n + ' = ' + n + ' tenths', why: 'One digit after the dot means tenths.' },
        { label: 'Write it', math: '0.' + n + ' = ' + F(n, 10), why: '' }
      ]
    };
  }

  // ---------- level 10: hundredths ----------
  function two(n) { return (n / 100).toFixed(2); }

  function L10() {
    const r = Math.random();
    if (r < 0.4) {
      const n = Math.random() < 0.4 ? rnd(1, 9) : rnd(10, 99);
      return {
        level: 10, key: '10f:' + n,
        prompt: F(n, 100) + ' <span class="op">=</span> ' + ANS,
        resultText: two(n),
        pics: [{ type: 'grid', shaded: n, label: F(n, 100) }],
        steps: [
          { id: 'dec', kind: 'dec', label: 'Write it as a decimal', pre: F(n, 100) + ' <span class="op">=</span>', answer: n / 100,
            hint: 'Hundredths need TWO digits after the dot.' + (n < 10 ? ' ' + n + ' hundredths is 0.0' + n + '.' : ''),
            explain: (u) => {
              if (close(u, n / 10)) return { tag: 'place-value', msg: 'Hundredths need TWO digits after the dot. ' + (n < 10 ? 'Put a 0 in the tenths place first: 0.0' + n + '.' : 'Check where the digits sit.') };
              if (close(u, n / 1000)) return { tag: 'place-value', msg: 'That has one digit too many. Hundredths use exactly two digits after the dot.' };
              if (close(u, n)) return { tag: 'place-value', msg: 'This is less than 1 whole, so it starts with 0 and a dot.' };
              return { tag: 'arithmetic', msg: 'Two digits after the dot: ' + n + ' hundredths.' };
            } }
        ],
        solution: [
          { label: 'Read it', math: n + ' hundredths', why: 'The bottom is 100, so we count hundredths.' },
          { label: 'Write it', math: F(n, 100) + ' = ' + two(n), why: 'Two digits after the dot means hundredths' + (n < 10 ? ', so a 0 holds the tenths place.' : '.') }
        ]
      };
    }
    if (r < 0.7) {
      const n = Math.random() < 0.3 ? rnd(1, 9) : rnd(11, 99);
      return {
        level: 10, key: '10d:' + n,
        prompt: two(n) + ' <span class="op">=</span> ' + FQ(100),
        resultText: String(n),
        pics: [{ type: 'grid', shaded: n, label: two(n) }],
        steps: [
          num({ id: 'top', label: 'Write it as a fraction with 100 on the bottom', pre: two(n) + ' = ?/100.   The top is', answer: n,
            hint: 'Two digits after the dot means hundredths. Read the two digits as one number' + (n < 10 ? ' (07 is just 7).' : '.'),
            explain: (u) => {
              if (n < 10 && u === n * 10) return { tag: 'place-value', msg: 'The digits after the dot are 0' + n + '. That is ' + n + ' hundredths, not ' + (n * 10) + '.' };
              return { tag: 'arithmetic', msg: 'Read the two digits after the dot as one number.' };
            } })
        ],
        solution: [
          { label: 'Read it', math: two(n) + ' = ' + n + ' hundredths', why: 'Two digits after the dot means hundredths.' },
          { label: 'Write it', math: two(n) + ' = ' + F(n, 100), why: '' }
        ]
      };
    }
    const n = rnd(1, 9), N = n * 10;
    return {
      level: 10, key: '10t:' + n,
      prompt: F(n, 10) + ' <span class="op">=</span> ' + FQ(100),
      resultText: String(N),
      pics: [{ type: 'grid', shaded: N, label: F(n, 10) + ' (columns)' }],
      steps: [
        num({ id: 'k', label: 'What do you multiply the bottom by?', pre: '10 × ? = 100.   Multiply by', answer: 10,
          hint: 'What times 10 makes 100?',
          explain: (u) => (u === 90 ? { tag: 'added-not-multiplied', msg: 'That is what you would ADD. Equal fractions use multiplying.' } : { tag: 'arithmetic', msg: 'Check: does 10 × ' + u + ' make 100?' }) }),
        num({ id: 'top', label: 'Now do the same to the top', pre: n + ' × 10 =', answer: N,
          hint: 'Whatever you multiply the bottom by, multiply the top by the same number: ' + n + ' × 10.',
          explain: (u) => {
            if (u === n) return { tag: 'top-not-changed', msg: 'You changed the bottom but not the top. Multiply the top by 10 too.' };
            if (u === n + 90) return { tag: 'added-not-multiplied', msg: 'That is adding. Multiply: ' + n + ' × 10.' };
            return { tag: 'arithmetic', msg: 'Check: ' + n + ' × 10.' };
          } })
      ],
      solution: [
        { label: 'Bottom: 10 → 100', math: '10 × 10 = 100', why: 'Each tenth is cut into 10 hundredths.' },
        { label: 'Top: same number', math: n + ' × 10 = ' + N, why: 'Multiply the top by 10 too.' },
        { label: 'Answer', math: F(n, 10) + ' = ' + F(N, 100), why: '' }
      ]
    };
  }

  // ---------- level 11: one more / one less ----------
  function L11() {
    const tenths = Math.random() < 0.5, more = Math.random() < 0.5;
    let v, den = tenths ? 10 : 100;
    if (tenths) v = more ? rnd(1, 9) : rnd(2, 9); else v = rnd(11, 89);
    const nv = more ? v + 1 : v - 1;
    const disp = tenths ? (v / 10).toFixed(1) : (v / 100).toFixed(2);
    const ans = nv / den, unit = tenths ? 0.1 : 0.01;
    const uname = tenths ? 'tenth' : 'hundredth';
    const otherUnit = tenths ? 0.01 : 0.1;
    const sign = more ? '+' : '−';
    return {
      level: 11, key: '11:' + tenths + more + v,
      prompt: '<span class="story">What is one ' + uname + ' ' + (more ? 'more' : 'less') + ' than ' + disp + '?</span> ' + ANS,
      resultText: String(ans),
      pics: [],
      steps: [
        { id: 'u', kind: 'dec', label: 'Write one ' + uname + ' as a decimal', pre: 'One ' + uname + ' =', answer: unit,
          hint: tenths ? 'One tenth is 1 in the first spot after the dot.' : 'One hundredth is 1 in the second spot after the dot.',
          explain: (u) => ({ tag: 'place-value', msg: tenths ? 'One tenth is 0.1 (the first digit after the dot).' : 'One hundredth is 0.01 (the second digit after the dot).' }) },
        { id: 'r', kind: 'dec', label: 'Now ' + (more ? 'add' : 'subtract') + ' it', pre: disp + ' ' + sign + ' ' + unit + ' =', answer: ans,
          hint: tenths ? 'Change only the digit right after the dot, the tenths place.' : 'Change only the second digit after the dot, the hundredths place.',
          explain: (u) => {
            if (close(u, v / den + (more ? otherUnit : -otherUnit))) return { tag: 'place-value', msg: 'That changed the wrong place. One ' + uname + ' is ' + unit + '.' };
            if (close(u, v / den + (more ? -unit : unit))) return { tag: 'wrong-direction', msg: 'That went the wrong way. The question says ' + (more ? 'MORE' : 'LESS') + '.' };
            return { tag: 'arithmetic', msg: disp + ' ' + sign + ' ' + unit + '. Change only the ' + (tenths ? 'tenths' : 'hundredths') + ' digit.' };
          } }
      ],
      solution: [
        { label: 'One ' + uname, math: String(unit), why: tenths ? 'The first digit after the dot.' : 'The second digit after the dot.' },
        { label: (more ? 'Add' : 'Subtract'), math: disp + ' ' + sign + ' ' + unit + ' = ' + (tenths ? ans.toFixed(1) : ans.toFixed(2)), why: 'Only that one place changes.' }
      ]
    };
  }

  const GENS = [null, L1, L2, L3, L4, L5, L6, L7, L8, L9, L10, L11];

  function generate(level) {
    if (level === 12) {
      const sub = rnd(1, 11);
      const p = GENS[sub]();
      p.fromLevel = sub; p.level = 12; p.key = 'm' + p.key;
      return p;
    }
    return GENS[level]();
  }

  return { generate: generate, LEVELS: LEVELS, TAGS: TAGS, DN: DN };
});
