/* check.js - reads what a step's answer box holds and decides if it is right.
 * Fractions are exact, so we compare numbers directly. Each step decides
 * whether "same value" or "exactly this" is the rule (here: exactly this).
 * When wrong, the step's own explain() names the mistake. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Check = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function parseInt0(s) {
    s = String(s == null ? '' : s).trim();
    if (!s) return { empty: true };
    if (!/^\d+$/.test(s)) return { bad: true };
    return { v: parseInt(s, 10) };
  }
  function parseDec(s) {
    s = String(s == null ? '' : s).trim().replace(',', '.');
    if (!s) return { empty: true };
    if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return { bad: true };
    return { v: parseFloat(s) };
  }
  const close = (a, b) => Math.abs(a - b) < 1e-9;

  const BAD_NUM = 'Use digits only, like 12.';
  const BAD_DEC = 'Use digits and a dot, like 0.6';

  function generic(extra) {
    return 'Not yet. ' + (extra || 'Look again and try once more.');
  }

  // returns { state: 'right'|'wrong'|'empty'|'unreadable', msg, tag, fields }
  function checkStep(step, val) {
    switch (step.kind) {
      case 'num': {
        const p = parseInt0(val);
        if (p.empty) return { state: 'empty' };
        if (p.bad) return { state: 'unreadable', msg: BAD_NUM };
        if (p.v === step.answer) return { state: 'right' };
        const ex = step.explain ? step.explain(p.v) : null;
        return { state: 'wrong', msg: generic(ex && ex.msg), tag: ex && ex.tag };
      }
      case 'dec': {
        const p = parseDec(val);
        if (p.empty) return { state: 'empty' };
        if (p.bad) return { state: 'unreadable', msg: BAD_DEC };
        if (close(p.v, step.answer)) return { state: 'right' };
        const ex = step.explain ? step.explain(p.v) : null;
        return { state: 'wrong', msg: generic(ex && ex.msg), tag: ex && ex.tag };
      }
      case 'choice': {
        if (!val) return { state: 'empty' };
        if (val === step.answer) return { state: 'right' };
        const ex = step.explain ? step.explain(val) : null;
        return { state: 'wrong', msg: generic(ex && ex.msg), tag: ex && ex.tag };
      }
      case 'frac': {
        const need = [];
        if (step.fixedN == null) need.push('n');
        if (step.fixedD == null) need.push('d');
        const u = { n: step.fixedN, d: step.fixedD };
        for (const f of need) {
          const p = parseInt0(val && val[f]);
          if (p.empty) return { state: 'empty' };
          if (p.bad) return { state: 'unreadable', msg: BAD_NUM };
          u[f] = p.v;
        }
        const fields = { n: u.n === step.answer.n, d: u.d === step.answer.d };
        if (fields.n && fields.d) return { state: 'right', fields: fields };
        const ex = step.explain ? step.explain(u) : null;
        return { state: 'wrong', msg: generic(ex && ex.msg), tag: ex && ex.tag, fields: fields };
      }
    }
    return { state: 'empty' };
  }

  return { checkStep: checkStep, parseDec: parseDec, parseInt0: parseInt0 };
});
