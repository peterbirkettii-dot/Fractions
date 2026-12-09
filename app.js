/* app.js - renders the page, handles buttons, tracks streaks, saves progress.
 * No libraries, no server, no build step. Works on GitHub Pages. */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const KEY = 'fractionDrills.v1';
  const NEED = 5;

  // ---------- saved progress ----------
  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY));
      if (o && o.levels) return o;
    } catch (e) { /* ignore */ }
    return { levels: {}, tags: {}, current: 1 };
  }
  let store = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  function lv(n) { return store.levels[n] || (store.levels[n] = { streak: 0, mastered: false, solved: 0, shown: 0 }); }

  // ---------- state ----------
  const S = { level: store.current || 1, prob: null, done: [], choice: [], shown: false, solved: false, lastKey: '' };

  // ---------- pictures ----------
  let uid = 0;
  const COLORS = { blue: '#4f9de0', orange: '#f4a259' };

  function colorFor(i, segs) {
    for (const s of segs) if (i >= s.from && i < s.to) return s.color;
    return null;
  }
  function cellFill(c, hatchId) {
    if (c === 'gone') return 'url(#' + hatchId + ')';
    return c ? COLORS[c] : '#ffffff';
  }
  function hatchDef(id) {
    return '<defs><pattern id="' + id + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<rect width="6" height="6" fill="#fbe3e6"/><line x1="0" y1="0" x2="0" y2="6" stroke="#d1495b" stroke-width="2"/></pattern></defs>';
  }

  function barSvg(d, segs) {
    const W = 360, H = 44, id = 'h' + (uid++), cw = W / d;
    let s = '<svg viewBox="0 0 ' + (W + 4) + ' ' + (H + 4) + '" width="' + (W + 4) + '" role="img">' + hatchDef(id);
    for (let i = 0; i < d; i++) {
      s += '<rect x="' + (2 + i * cw) + '" y="2" width="' + cw + '" height="' + H + '" fill="' + cellFill(colorFor(i, segs), id) + '" stroke="#2b2d42" stroke-width="2"/>';
    }
    return s + '</svg>';
  }
  function pieSvg(d, segs) {
    const R = 66, C = 70, id = 'h' + (uid++);
    let s = '<svg viewBox="0 0 140 140" width="140" role="img">' + hatchDef(id);
    for (let i = 0; i < d; i++) {
      const a0 = (i / d) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / d) * 2 * Math.PI - Math.PI / 2;
      const x0 = C + R * Math.cos(a0), y0 = C + R * Math.sin(a0), x1 = C + R * Math.cos(a1), y1 = C + R * Math.sin(a1);
      s += '<path d="M' + C + ',' + C + ' L' + x0 + ',' + y0 + ' A' + R + ',' + R + ' 0 0 1 ' + x1 + ',' + y1 + ' Z" fill="' + cellFill(colorFor(i, segs), id) + '" stroke="#2b2d42" stroke-width="2"/>';
    }
    return s + '</svg>';
  }
  function gridSvg(shaded) {
    const cs = 16;
    let s = '<svg viewBox="0 0 164 164" width="164" role="img">';
    for (let i = 0; i < 100; i++) {
      const col = Math.floor(i / 10), row = i % 10;
      s += '<rect x="' + (2 + col * cs) + '" y="' + (2 + row * cs) + '" width="' + cs + '" height="' + cs + '" fill="' + (i < shaded ? COLORS.blue : '#fff') + '" stroke="#2b2d42" stroke-width="1"/>';
    }
    s += '<rect x="2" y="2" width="160" height="160" fill="none" stroke="#2b2d42" stroke-width="3"/>';
    return s + '</svg>';
  }
  function picHtml(p, revealed) {
    let svg;
    const segs = revealed && p.reveal ? p.reveal : p.segs;
    if (p.type === 'bar') svg = barSvg(p.d, segs);
    else if (p.type === 'pie') svg = pieSvg(p.d, segs);
    else svg = gridSvg(p.shaded);
    return '<div class="pic">' + (p.label ? '<span class="lab">' + p.label + '</span>' : '') + svg + '</div>';
  }

  // ---------- level nav ----------
  function renderLevels() {
    const el = $('#levels');
    el.innerHTML = '';
    Gen.LEVELS.forEach((L) => {
      const d = lv(L.n);
      const b = document.createElement('button');
      b.className = 'lvl' + (L.n === S.level ? ' cur' : '') + (d.mastered ? ' done' : '');
      b.innerHTML = '<span class="ico">' + L.icon + '</span><span class="num">' + L.n + '</span><span class="st">' +
        (d.mastered ? 'Done ✓' : '●'.repeat(Math.min(d.streak, NEED)) + '○'.repeat(NEED - Math.min(d.streak, NEED))) + '</span>';
      b.title = L.title;
      b.onclick = () => { S.level = L.n; store.current = L.n; save(); renderLevels(); newProblem(true); };
      el.appendChild(b);
    });
  }

  function renderProgress() {
    const L = Gen.LEVELS[S.level - 1], d = lv(S.level);
    $('#progressText').innerHTML = '<b>Level ' + L.n + ': ' + L.title + '</b><br>' +
      (d.mastered ? 'Done! 🌟 (keep practicing any time)' : 'In a row so far: ' + d.streak + ' of ' + NEED + '. Showing the solution starts over.');
    let dots = '';
    for (let i = 0; i < NEED; i++) dots += '<div class="dot' + (i < d.streak || d.mastered ? ' on' : '') + '"></div>';
    $('#dots').innerHTML = dots;
  }

  // ---------- problem rendering ----------
  function stepHtml(st, i) {
    let input = '';
    if (st.kind === 'num') input = '<input class="in" inputmode="numeric" autocomplete="off" maxlength="3" data-i="' + i + '" aria-label="answer">';
    else if (st.kind === 'dec') input = '<input class="in wide" inputmode="decimal" autocomplete="off" maxlength="6" data-i="' + i + '" aria-label="answer">';
    else if (st.kind === 'frac') {
      const top = st.fixedN != null ? '<span class="fixed">' + st.fixedN + '</span>' : '<input class="in" data-f="n" data-i="' + i + '" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="top">';
      const bot = st.fixedD != null ? '<span class="fixed">' + st.fixedD + '</span>' : '<input class="in" data-f="d" data-i="' + i + '" inputmode="numeric" autocomplete="off" maxlength="3" aria-label="bottom">';
      input = '<span class="frac fin"><span class="fn">' + top + '</span><span class="fd">' + bot + '</span></span>';
    } else if (st.kind === 'choice') {
      input = '<span class="choices">' + st.options.map((o) => '<button class="choice" data-i="' + i + '" data-v="' + o.v + '">' + o.label + '</button>').join('') + '</span>';
    }
    return '<div class="step" data-i="' + i + '"><div class="slabel">' + (i + 1) + '. ' + st.label + '</div>' +
      '<div class="srow">' + (st.pre ? '<span>' + st.pre + '</span>' : '') + input + (st.post ? '<span>' + st.post + '</span>' : '') + '<span class="tag" hidden></span></div>' +
      '<div class="preview"></div><div class="fb"></div></div>';
  }

  function renderConcept() {
    const L = Gen.LEVELS[S.level - 1];
    $('#conceptTitle').textContent = 'How level ' + L.n + ' works: ' + L.title;
    $('#conceptBody').innerHTML = L.concept;
    $('#concept').open = lv(S.level).solved === 0;
  }

  function newProblem(levelChanged) {
    let p, tries = 0;
    do { p = Gen.generate(S.level); tries++; } while (p.key === S.lastKey && tries < 12);
    S.lastKey = p.key; S.prob = p;
    S.done = p.steps.map(() => false); S.choice = p.steps.map(() => null);
    S.shown = false; S.solved = false;
    if (levelChanged) renderConcept();
    renderProblem();
    renderProgress();
  }

  function renderProblem() {
    const p = S.prob;
    $('#prompt').innerHTML = (S.level === 12 ? '<div style="font-size:.9rem;color:var(--muted)">Mixed review</div>' : '') + p.prompt;
    $('#pics').innerHTML = p.pics.map((x) => picHtml(x, false)).join('');
    $('#steps').innerHTML = p.steps.map(stepHtml).join('');
    $('#banner').hidden = true;
    $('#solution').hidden = true;
    $('#btnNew').classList.remove('pulse');
    $('#btnCheck').disabled = false; $('#btnHint').disabled = false; $('#btnShow').disabled = false;
    const first = document.querySelector('#steps .in');
    if (first && window.matchMedia && !window.matchMedia('(pointer: coarse)').matches) first.focus();
  }

  function fillAnswers() {
    const el = $('#prompt').querySelectorAll('.ans');
    const p = S.prob;
    const text = p.resultHtml != null ? p.resultHtml : p.resultText;
    if (text == null) return;
    el.forEach((a) => { a.innerHTML = text; a.classList.add('done'); });
  }

  // ---------- reading the boxes ----------
  function stepEl(i) { return document.querySelector('.step[data-i="' + i + '"]'); }
  function getVal(i) {
    const st = S.prob.steps[i], row = stepEl(i);
    if (st.kind === 'choice') return S.choice[i];
    if (st.kind === 'frac') {
      const v = {};
      row.querySelectorAll('input[data-f]').forEach((x) => { v[x.dataset.f] = x.value; });
      return v;
    }
    return row.querySelector('input').value;
  }

  function showTag(row, right) {
    const t = row.querySelector('.tag');
    t.hidden = false;
    t.className = 'tag ' + (right ? 'right' : 'notyet');
    t.textContent = right ? '✓ Right!' : 'Not yet';
  }

  function lockRow(row) {
    row.classList.add('right'); row.classList.remove('wrong');
    row.querySelectorAll('input').forEach((x) => { x.readOnly = true; });
    row.querySelectorAll('input.bad').forEach((x) => x.classList.remove('bad'));
  }

  function checkStepAt(i, opts) {
    opts = opts || {};
    if (S.done[i]) return 'right';
    const st = S.prob.steps[i], row = stepEl(i), fb = row.querySelector('.fb');
    const r = Check.checkStep(st, getVal(i));
    if (r.state === 'empty') { return 'empty'; }
    if (r.state === 'unreadable') {
      showTag(row, false); fb.className = 'fb wrong'; fb.textContent = r.msg; return 'wrong';
    }
    if (r.state === 'right') {
      S.done[i] = true; lockRow(row); showTag(row, true);
      fb.className = 'fb ok'; fb.textContent = '';
      row.querySelector('.preview').textContent = '';
      return 'right';
    }
    row.classList.add('wrong'); showTag(row, false);
    row.querySelectorAll('input[data-f]').forEach((x) => {
      x.classList.toggle('bad', r.fields ? !r.fields[x.dataset.f] : false);
    });
    fb.className = 'fb wrong'; fb.textContent = r.msg;
    if (r.tag) { store.tags[r.tag] = (store.tags[r.tag] || 0) + 1; save(); }
    return 'wrong';
  }

  function afterChecks() {
    if (S.done.every(Boolean) && !S.solved) onSolved(false);
  }

  function nextOpenInput(from) {
    for (let j = from + 1; j < S.prob.steps.length; j++) {
      if (!S.done[j]) { const inp = stepEl(j).querySelector('input:not([readonly])'); if (inp) { inp.focus(); } return; }
    }
  }

  // ---------- solved / shown ----------
  function onSolved(viaSolution) {
    S.solved = true;
    fillAnswers();
    $('#pics').innerHTML = S.prob.pics.map((x) => picHtml(x, true)).join('');
    const d = lv(S.level);
    const banner = $('#banner');
    banner.hidden = false;
    if (!viaSolution) {
      d.streak++; d.solved++;
      const praise = ['You got it!', 'Nice work!', 'Yes! Exactly right!', 'Great thinking!'][d.solved % 4];
      let justMastered = false;
      if (d.streak >= NEED && !d.mastered) { d.mastered = true; justMastered = true; }
      banner.className = 'banner';
      banner.textContent = '🎉 ' + praise + '  (' + Math.min(d.streak, NEED) + ' in a row' + (d.mastered ? ' ✓' : '') + ')';
      save(); renderLevels(); renderProgress();
      $('#btnNew').classList.add('pulse');
      if (justMastered) celebrate();
    } else {
      banner.className = 'banner neutral';
      banner.textContent = 'Here is how it works. Your in-a-row count starts over. Try a new one!';
      save(); renderLevels(); renderProgress();
      $('#btnNew').classList.add('pulse');
    }
  }

  function showSolution() {
    if (S.solved) { $('#solution').hidden = false; return; }
    const p = S.prob, d = lv(S.level);
    p.steps.forEach((st, i) => {
      if (S.done[i]) return;
      const row = stepEl(i);
      if (st.kind === 'choice') {
        S.choice[i] = st.answer;
        row.querySelectorAll('.choice').forEach((b) => b.classList.toggle('sel', b.dataset.v === st.answer));
      } else if (st.kind === 'frac') {
        row.querySelectorAll('input[data-f]').forEach((x) => { x.value = st.answer[x.dataset.f]; });
      } else row.querySelector('input').value = st.answer;
      S.done[i] = true; lockRow(row);
      const t = row.querySelector('.tag'); t.hidden = false; t.className = 'tag notyet'; t.textContent = 'answer';
      row.querySelector('.fb').textContent = '';
    });
    S.shown = true; d.streak = 0; d.shown++;
    $('#solution').hidden = false;
    onSolved(true);
  }

  function renderSolutionBlock() {
    const p = S.prob;
    $('#solution').innerHTML = '<b>Worked solution</b>' + p.solution.map((l) =>
      '<div class="sline"><div class="slab">' + l.label + '</div><div class="smath">' + l.math + '</div>' +
      (l.why ? '<div class="swhy">' + l.why + '</div>' : '') + '</div>').join('');
  }

  // ---------- hints ----------
  function showHint() {
    const i = S.done.findIndex((x) => !x);
    if (i < 0) return;
    const fb = stepEl(i).querySelector('.fb');
    fb.className = 'fb hint';
    fb.textContent = '💡 ' + S.prob.steps[i].hint;
  }

  // ---------- live preview ----------
  function updatePreview(i) {
    const st = S.prob.steps[i], row = stepEl(i), pv = row.querySelector('.preview');
    if (S.done[i]) { pv.innerHTML = ''; return; }
    if (st.kind === 'dec') {
      const raw = row.querySelector('input').value.trim().replace(',', '.');
      const m = /^(\d*)\.(\d+)$/.exec(raw);
      if (m && m[2].length <= 2) {
        const w = parseInt(m[1] || '0', 10), f = parseInt(m[2], 10), unit = m[2].length === 1 ? 'tenth' : 'hundredth';
        pv.textContent = 'I read that as: ' + (w ? w + ' whole and ' : '') + f + ' ' + unit + (f === 1 ? '' : 's');
      } else if (m) pv.textContent = 'I read that as: ' + raw;
      else pv.textContent = '';
    } else if (st.kind === 'frac') {
      const g = (f) => {
        const fixed = f === 'n' ? st.fixedN : st.fixedD;
        if (fixed != null) return fixed;
        const x = row.querySelector('input[data-f="' + f + '"]').value.trim();
        return /^\d+$/.test(x) ? parseInt(x, 10) : null;
      };
      const n = g('n'), d = g('d');
      if (n != null && d != null && d >= 2 && d <= 12 && n <= d) pv.innerHTML = 'You wrote: ' + barSvg(d, [{ from: 0, to: n, color: 'blue' }]).replace('width="364"', 'width="160"');
      else pv.textContent = '';
    } else pv.textContent = '';
  }

  // ---------- celebration ----------
  function celebrate() {
    const L = Gen.LEVELS[S.level - 1];
    $('#celebrateTitle').textContent = 'Level ' + L.n + ' mastered!';
    $('#btnNext').style.display = S.level < 12 ? '' : 'none';
    $('#celebrate').hidden = false;
    confetti();
  }
  function confetti() {
    const cv = $('#confetti'), ctx = cv.getContext('2d');
    cv.width = innerWidth; cv.height = innerHeight;
    const cols = ['#4f9de0', '#f4a259', '#2fa36b', '#d1495b', '#5b5fd6', '#f2c94c'];
    const ps = [];
    for (let i = 0; i < 140; i++) ps.push({ x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.6, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4, s: 6 + Math.random() * 8, c: cols[i % cols.length], r: Math.random() * 6 });
    let t = 0;
    (function frame() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.r += .1; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore(); });
      if (++t < 220) requestAnimationFrame(frame); else ctx.clearRect(0, 0, cv.width, cv.height);
    })();
  }

  // ---------- grown-up panel ----------
  function renderGrownup() {
    let rows = '';
    Gen.LEVELS.forEach((L) => {
      const d = lv(L.n);
      rows += '<tr><td>' + L.n + '. ' + L.title + '</td><td>' + d.solved + '</td><td>' + d.shown + '</td><td>' + (d.mastered ? 'Done ✓' : d.streak + '/' + NEED) + '</td></tr>';
    });
    const tags = Object.keys(store.tags).sort((a, b) => store.tags[b] - store.tags[a]);
    const trows = tags.length ? tags.map((t) => '<tr><td>' + (Gen.TAGS[t] || t) + '</td><td>' + store.tags[t] + '</td></tr>').join('') : '<tr><td colspan="2">No mistakes recorded yet.</td></tr>';
    $('#grownupBody').innerHTML =
      '<p>Progress is saved in this browser only.</p>' +
      '<table><tr><th>Level</th><th>Solved</th><th>Solutions shown</th><th>Streak</th></tr>' + rows + '</table>' +
      '<table><tr><th>Mistakes caught (most common first)</th><th>Times</th></tr>' + trows + '</table>' +
      '<button class="link" id="btnReset">Reset all progress</button>';
    $('#btnReset').onclick = () => {
      if (confirm('Erase all saved progress and mistake counts?')) {
        store = { levels: {}, tags: {}, current: 1 }; save(); S.level = 1; renderLevels(); newProblem(true); renderGrownup();
      }
    };
  }

  // ---------- wiring ----------
  $('#steps').addEventListener('input', (e) => {
    const row = e.target.closest('.step'); if (!row) return;
    const i = +row.dataset.i;
    updatePreview(i);
    const fb = row.querySelector('.fb'); if (fb.classList.contains('hint')) { fb.textContent = ''; fb.className = 'fb'; }
  });
  $('#steps').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('input')) return;
    const i = +e.target.dataset.i;
    const res = checkStepAt(i);
    if (res === 'right') { nextOpenInput(i); afterChecks(); }
  });
  $('#steps').addEventListener('click', (e) => {
    const b = e.target.closest('.choice'); if (!b) return;
    const i = +b.dataset.i;
    if (S.done[i]) return;
    S.choice[i] = b.dataset.v;
    stepEl(i).querySelectorAll('.choice').forEach((x) => x.classList.toggle('sel', x === b));
    const res = checkStepAt(i);
    if (res === 'right') { nextOpenInput(i); afterChecks(); }
  });
  $('#btnCheck').onclick = () => {
    let any = false;
    S.prob.steps.forEach((st, i) => { if (!S.done[i]) { const r = checkStepAt(i); if (r !== 'empty') any = true; } });
    if (!any && !S.solved) {
      const i = S.done.findIndex((x) => !x);
      if (i >= 0) { const fb = stepEl(i).querySelector('.fb'); fb.className = 'fb hint'; fb.textContent = 'Type an answer in the box first.'; }
    }
    afterChecks();
  };
  $('#btnHint').onclick = showHint;
  $('#btnShow').onclick = () => { renderSolutionBlock(); showSolution(); };
  $('#btnNew').onclick = () => newProblem(false);
  $('#btnNext').onclick = () => { $('#celebrate').hidden = true; S.level = Math.min(12, S.level + 1); store.current = S.level; save(); renderLevels(); newProblem(true); };
  $('#btnStay').onclick = () => { $('#celebrate').hidden = true; };
  $('#grownup').addEventListener('toggle', () => { if ($('#grownup').open) renderGrownup(); });

  window.__fd = { S: S, store: function () { return store; } }; // test hook

  // ---------- go ----------
  renderLevels();
  newProblem(true);
})();
