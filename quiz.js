/* The questionnaire on the last slide.
 * The link in the email carries ?k=<key>. Without it the form is locked; with &view=1 it is read-only and shows who
 * wrote each answer and when (Noam's view). Answers are saved while typing, field by field, so several people at EndyMed
 * can fill the same questionnaire. Every unsaved answer also stays in this browser until the server confirms it.
 */
(() => {
  const ENDPOINT = ['localhost', '127.0.0.1'].includes(location.hostname)
    ? '/quiz' : 'https://bennivbee.app.n8n.cloud/webhook/endymed-quiz';
  const q = new URLSearchParams(location.search);
  const KEY = (q.get('k') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  const VIEW = q.has('view');
  const $ = s => document.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- the questions ---------- */
  const SECTIONS = [
    {t: 'הכיוון', q: [
      {n: '1.1', l: 'במי מתחילים?', h: 'אפשר לסמן יותר מאחד.', type: 'multi', id: 'start', o: ['מפיצים חדשים', 'לקוחות קצה למפיצים הקיימים', 'מפיצים לפני כנס'], other: 'start_other'},
      {n: '1.2', l: 'אילו מדינות הכי חשובות עכשיו?', h: 'לפי הסדר.', type: 'countries'},
      {n: '1.3', l: 'איזה מכשיר הכי חשוב לכם למכור קודם?', h: 'ולמה דווקא הוא.', id: 'device', rows: 2}
    ]},
    {t: 'המפיץ שאתם מחפשים', q: [
      {n: '2.1', l: 'איך נראה מפיץ טוב בשבילכם?', h: 'גודל, כמה אנשי מכירות, מה הוא כבר מוכר ולאילו קליניקות.', id: 'good', rows: 2},
      {n: '2.2', l: 'חמש דוגמאות', h: 'המפיצים הכי טובים שלכם, או כאלה שהייתם רוצים. שם, מדינה ואתר. מהם נחפש חברות דומות.', id: 'examples', rows: 4},
      {n: '2.3', l: 'מי מחליט אצל המפיץ?', h: 'התפקיד שחותם, מי בודק, ומי יכול לעצור.', id: 'decider', rows: 2, half: 1},
      {n: '2.4', l: 'מה פוסל מפיץ?', h: 'מותג מתחרה בקטלוג, אין רישוי, גודל, בלעדיות.', id: 'disq', rows: 2, half: 1},
      {n: '2.5', l: 'למה שמפיץ ייקח אתכם לקטלוג?', h: 'התנאים, ההדרכה, התמיכה, או מה שאין לאחרים.', id: 'why', rows: 2}
    ]},
    {t: 'אם גם לקוחות קצה', q: [
      {n: '3.1', l: 'לאיזה מפיץ ובאיזו מדינה מתחילים, ואילו קליניקות מתאימות לו?', h: 'סוג הקליניקה, גודל, ומי מחליט שם על מכשיר חדש.', id: 'clinics', rows: 5}
    ]},
    {t: 'למי לא לפנות', q: [
      {n: '4.1', l: 'מפיצים קיימים, שיחות פתוחות ומתחרים', h: 'שמות ואתרים. יש קובץ מוכן? אפשר לשלוח אותו בתשובה למייל.', id: 'exclude', rows: 5},
      {n: '4.2', l: 'מה מותר ומה אסור לכתוב בפנייה?', h: 'FDA, תוצאות קליניות, תמונות לפני ואחרי.', id: 'claims', rows: 3}
    ]},
    {t: 'חומרים שיעזרו', q: [
      {n: '5.1', l: 'סיפור אחד של מפיץ או קליניקה שהצליחו איתכם', h: 'עם מספר, אם יש.', id: 'story', rows: 4},
      {n: '5.2', l: 'באילו כנסים אתם בחצי השנה הקרובה?', h: 'שם ותאריך.', id: 'events', rows: 3}
    ]}
  ];
  const COLS = [['country', 'מדינה'], ['status', 'מצב היום'], ['lang', 'שפה לפנייה'], ['manager', 'מי מנהל האזור']];
  const STATUS = ['אין מפיץ', 'יש מפיץ', 'מחפשים חדש'];

  const val = {}, meta = {};           // field -> value, field -> {by, at}
  const LS = 'endymed-quiz-' + KEY.slice(0, 6);
  let dirty = {};                      // field -> value not confirmed by the server yet
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };

  /* ---------- build the form ---------- */
  const el = (tag, at = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(at)) { if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
    kids.forEach(x => n.append(x));
    return n;
  };
  const head = (tag, x, at = {}) => el(tag, at, [x.n + ' ' + x.l + ' ', el('span', {class: 'hintx', text: x.h})]);
  const who1 = id => el('div', {class: 'meta1', 'data-m': id});
  const secs = $('#qsecs'), side = $('#qside'), whoBox = side.firstElementChild;
  const ids = x => x.type === 'countries' ? [1, 2, 3, 4].flatMap(r => COLS.map(c => 'c' + r + '_' + c[0])) : x.other ? [x.id, x.other] : [x.id];

  SECTIONS.forEach((s, i) => {
    const sec = el('section', {class: 'qsec', 'data-s': i, 'aria-label': s.t}, [el('h3', {text: (i + 1) + ' · ' + s.t})]);
    let pair = null;
    s.q.forEach(x => {
      let box;
      if (x.type === 'multi') {
        box = el('fieldset', {class: 'fq'}, [head('legend', x)]);
        const opts = el('div', {class: 'opts'});
        x.o.forEach(o => opts.append(el('label', {class: 'opt1'}, [el('input', {type: 'checkbox', value: o, 'data-multi': x.id}), el('span', {text: o})])));
        opts.append(el('input', {type: 'text', 'data-f': x.other, maxlength: 300, placeholder: 'אחר', 'aria-label': 'אחר'}));
        box.append(opts, who1(x.id));
      } else if (x.type === 'countries') {
        box = el('fieldset', {class: 'fq'}, [head('legend', x)]);
        const g = el('div', {class: 'ctab'});
        COLS.forEach(c => g.append(el('div', {class: 'ch', text: c[1], 'aria-hidden': 'true'})));
        [1, 2, 3, 4].forEach(r => COLS.forEach((c, k) => {
          const at = {'data-f': 'c' + r + '_' + c[0], 'data-col': k, 'aria-label': c[1] + ', מדינה ' + r};
          if (c[0] === 'status') {
            g.append(el('select', at, [el('option', {value: '', text: 'מצב היום'}), ...STATUS.map(o => el('option', {value: o, text: o}))]));
          } else g.append(el('input', {...at, type: 'text', maxlength: 200, placeholder: k === 0 ? 'מדינה ' + r : c[1]}));
        }));
        box.append(g, who1('c1_country'));
      } else {
        box = el('div', {class: 'fq'}, [head('label', x, {class: 'ql1', for: 'f_' + x.id}),
          el('textarea', {id: 'f_' + x.id, 'data-f': x.id, rows: x.rows, maxlength: 4000}), who1(x.id)]);
      }
      if (x.half) { if (!pair) { pair = el('div', {class: 'q2'}); sec.append(pair); } pair.append(box); if (pair.children.length === 2) pair = null; }
      else sec.append(box);
    });
    secs.append(sec);
    const b = el('button', {class: 'qstep', type: 'button', 'data-step': i}, [el('span', {text: (i + 1) + ' · ' + s.t}), el('em', {class: 'ltr'})]);
    b.addEventListener('click', () => show(i));
    side.insertBefore(b, whoBox);
  });
  let at = 0;
  function show(i) {
    at = i;
    $$('.qsec').forEach((s, k) => s.classList.toggle('on', k === i));
    $$('.qstep').forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $('#qnext').hidden = i === SECTIONS.length - 1;
  }
  $('#qnext').addEventListener('click', () => { show(at + 1); const f = $('.qsec.on input,.qsec.on textarea'); if (f) f.focus(); });
  show(0);

  /* ---------- values <-> fields ---------- */
  const answered = x => ids(x).some(id => (val[id] || '').trim());
  function progress() {
    let done = 0, all = 0;
    SECTIONS.forEach((s, i) => {
      const d = s.q.filter(answered).length; done += d; all += s.q.length;
      const b = $$('.qstep')[i]; b.lastChild.textContent = d + '/' + s.q.length; b.classList.toggle('full', d === s.q.length);
    });
    return done + ' מתוך ' + all + ' שאלות';
  }
  function fill() {
    $$('[data-f]').forEach(f => { if (f !== document.activeElement) f.value = val[f.dataset.f] || ''; });
    $$('[data-multi]').forEach(c => { c.checked = (val[c.dataset.multi] || '').split(' | ').includes(c.value); });
    $$('[data-m]').forEach(m => {
      const x = SECTIONS.flatMap(s => s.q).find(y => ids(y).includes(m.dataset.m));
      const last = ids(x).map(id => meta[id]).filter(Boolean).sort((a, b) => a.at < b.at ? 1 : -1)[0];
      m.textContent = last ? (last.by || 'בלי שם') + ' · ' + when(last.at) : '';
    });
  }
  const when = iso => new Date(iso).toLocaleString('he-IL', {day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit'});

  /* ---------- server ---------- */
  const stt = $('#stt');
  const say = (t, cls = '') => { stt.textContent = t; stt.className = 'stt ' + cls; };
  const payload = (a, f) => new URLSearchParams({d: JSON.stringify({a, k: KEY, by: $('#who').value.trim().slice(0, 40), f: f || {}})});
  async function call(a, f) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(ENDPOINT, {method: 'POST', body: payload(a, f), signal: ctl.signal}); // form body: no CORS preflight
      const j = await r.json();
      if (!j || !j.ok) { const e = new Error('refused'); e.code = j && j.e; throw e; }
      return j;
    } finally { clearTimeout(t); }
  }
  function take(j) {
    (j.rows || []).forEach(r => { meta[r.f] = {by: r.by, at: r.at}; if (!(r.f in dirty)) val[r.f] = r.v; });
    fill();
  }
  let timer = 0, busy = null, sentAt = null;
  function save() {
    clearTimeout(timer);
    if (busy) return busy.then(save);
    const f = {...dirty};
    if (!Object.keys(f).length) return Promise.resolve(true);
    say('שומר…');
    busy = call('save', f).then(j => {
      Object.keys(f).forEach(k => { if (dirty[k] === f[k]) delete dirty[k]; });
      store.set(LS, JSON.stringify(dirty));
      take(j);
      say('נשמר ב-' + new Date().toLocaleTimeString('he-IL', {hour: '2-digit', minute: '2-digit'}) + ' · ' + progress(), 'good');
      return true;
    }).catch(() => {
      say('לא הצלחנו לשמור. התשובות נשארות בדפדפן הזה, ומנסים שוב עוד רגע.', 'bad');
      timer = setTimeout(save, 15000);
      return false;
    }).finally(() => { busy = null; });
    return busy;
  }
  function change(id, v) {
    val[id] = v; dirty[id] = v;
    store.set(LS, JSON.stringify(dirty));
    say(progress());
    clearTimeout(timer); timer = setTimeout(save, 2500);
  }
  $('#qform').addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f) change(t.dataset.f, t.value);
    if (t.dataset.multi) change(t.dataset.multi, $$('[data-multi="' + t.dataset.multi + '"]').filter(c => c.checked).map(c => c.value).join(' | '));
  });
  // Leaving the page: hand whatever is still unsaved to the browser to deliver.
  addEventListener('pagehide', () => { if (!VIEW && KEY && Object.keys(dirty).length) navigator.sendBeacon(ENDPOINT, payload('save', dirty)); });

  const done = $('#qdone');
  const doneLabel = () => { done.textContent = sentAt ? 'לשלוח עדכון לנעם' : 'סיימנו, לשלוח לנעם'; };
  done.addEventListener('click', async () => {
    if (!SECTIONS.some(s => s.q.some(answered))) { say('עוד לא כתבתם תשובה. גם שאלה אחת מספיקה כדי לשלוח.', 'bad'); return; }
    done.disabled = true;
    if (await save()) {
      try { const j = await call('done'); sentAt = j.done; doneLabel(); say('נשלח לנעם, תודה. אפשר להמשיך לעדכן, והכול נשמר.', 'good'); }
      catch (e) { say('השליחה לא עברה. התשובות שמורות, אפשר ללחוץ שוב.', 'bad'); }
    }
    done.disabled = false;
  });

  const who = $('#who');
  who.value = store.get('endymed-quiz-who') || '';
  who.addEventListener('input', () => store.set('endymed-quiz-who', who.value));

  /* ---------- start ---------- */
  const lock = text => { $('#locked').textContent = text; $('#locked').hidden = false; $$('#qz input,#qz textarea,#qz select').forEach(f => { f.disabled = true; }); done.disabled = true; };
  function status(j) {
    sentAt = j.done; doneLabel();
    const last = (j.rows || []).map(r => r.at).sort().pop();
    if (VIEW) say((sentAt ? 'נשלח ב-' + when(sentAt) : 'עוד לא לחצו על שליחה') + ' · ' + progress() + (last ? ' · עדכון אחרון ' + when(last) : ''), sentAt ? 'good' : '');
    else say(progress() + (last ? ' · ממשיכים מאיפה שעצרתם' : ''));
  }
  async function load() {
    try { const j = await call('load'); take(j); status(j); if (Object.keys(dirty).length && !VIEW) save(); }
    catch (e) {
      if (e.code === 'key') lock('הקישור לא מלא. צריך לפתוח את המצגת מהקישור שקיבלתם במייל.');
      else say(VIEW ? 'לא הצלחנו לטעון את התשובות. אפשר לרענן.' : 'לא הצלחנו לטעון תשובות קודמות. אפשר לכתוב, והכול יישמר כשהחיבור יחזור.', 'bad');
    }
  }
  progress();
  if (!KEY) { lock('כדי למלא את השאלון צריך לפתוח את המצגת מהקישור המלא שקיבלתם במייל.'); return; }
  if (VIEW) {
    document.body.classList.add('view');
    $$('#qz input,#qz textarea,#qz select').forEach(f => { f.disabled = true; });
    whoBox.hidden = true; done.hidden = true;
  } else {
    try { dirty = JSON.parse(store.get(LS) || '{}') || {}; } catch (e) { dirty = {}; }
    Object.assign(val, dirty); fill();
  }
  load();
  // Back to this tab after a while: pick up what the others wrote. No polling.
  let seen = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - seen > 120000) { seen = Date.now(); load(); }
  });
})();
