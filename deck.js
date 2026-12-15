/* Deck navigation and the interactive slides. The questionnaire lives in quiz.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const slides = $$('.slide'), N = slides.length;
  const flowMQ = matchMedia('screen and (max-width:860px),screen and (max-aspect-ratio:4/5)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = n => String(n).padStart(2, '0');

  slides.forEach((s, i) => {
    const img = document.createElement('img');
    img.className = 'brand'; img.src = 'assets/logo-white.png'; img.alt = '';
    s.prepend(img);
    const f = document.createElement('div');
    f.className = 'sfoot';
    f.innerHTML = '<span>EndyMed · התוכנית אחרי השיחה · דצמבר 2026</span><span class="mono ltr">' + pad(i + 1) + ' / ' + pad(N) + '</span>';
    s.append(f);
  });

  /* ---------- navigation ---------- */
  let cur = 0;
  function paint() {
    const flow = flowMQ.matches;
    slides.forEach((s, i) => {
      s.classList.toggle('on', i === cur);
      s.toggleAttribute('inert', !flow && i !== cur);
    });
    $('#count').textContent = (cur + 1) + ' / ' + N;
    $('#progBar').style.width = ((cur + 1) / N * 100) + '%';
    $('#ttlNow').textContent = slides[cur].dataset.title;
    $('#prev').disabled = cur === 0;
    $('#next').disabled = cur === N - 1;
    $$('#menuList button').forEach((b, i) => b.setAttribute('aria-current', i === cur ? 'true' : 'false'));
  }
  function go(i) {
    cur = Math.max(0, Math.min(N - 1, i));
    paint();
    history.replaceState(null, '', location.search + '#' + (cur + 1));
    if (flowMQ.matches) slides[cur].scrollIntoView({behavior: reduce ? 'auto' : 'smooth'});
  }
  $('#next').addEventListener('click', () => go(cur + 1));
  $('#prev').addEventListener('click', () => go(cur - 1));
  $$('[data-next]').forEach(b => b.addEventListener('click', () => go(cur + 1)));
  $$('[data-quiz]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); go(N - 1); }));

  // Keys move the deck only when nobody is typing: the last slide is a form.
  document.addEventListener('keydown', e => {
    if (flowMQ.matches || e.metaKey || e.ctrlKey || e.altKey || $('dialog[open]')) return;
    const t = e.target, k = e.key;
    const inside = sel => t.closest && t.closest(sel);
    if (inside('input,textarea,select')) return;
    if (inside('[role="tablist"]') && (k.startsWith('Arrow') || k === 'Home' || k === 'End')) return;
    if ((k === ' ' || k === 'Enter') && inside('button,a')) return;
    if (['ArrowLeft', 'PageDown', 'ArrowDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); go(cur + 1); }
    else if (['ArrowRight', 'PageUp', 'ArrowUp'].includes(k)) { e.preventDefault(); go(cur - 1); }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(N - 1); }
  });

  $('#fsBtn').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => { $('#fsBtn').textContent = document.fullscreenElement ? 'יציאה ממסך מלא' : 'מסך מלא'; });

  const menu = $('#menu');
  slides.forEach((s, i) => {
    const li = document.createElement('li');
    li.innerHTML = '<button type="button"><span>' + pad(i + 1) + '</span>' + s.dataset.title + '</button>';
    li.firstChild.addEventListener('click', () => { menu.close(); go(i); });
    $('#menuList').append(li);
  });
  $('#menuBtn').addEventListener('click', () => menu.showModal());
  $('#menuX').addEventListener('click', () => menu.close());
  menu.addEventListener('click', e => { if (e.target === menu) menu.close(); });

  const io = new IntersectionObserver(es => es.forEach(en => {
    if (!flowMQ.matches || !en.isIntersecting) return;
    cur = slides.indexOf(en.target);
    history.replaceState(null, '', location.search + '#' + (cur + 1));
  }), {rootMargin: '-45% 0px -50% 0px'});
  slides.forEach(s => io.observe(s));
  flowMQ.addEventListener('change', paint);

  /* ---------- tabs ---------- */
  $$('[role="tablist"]').forEach(list => {
    const tabs = $$('[role="tab"]', list);
    const pick = (t, focus) => {
      tabs.forEach(x => {
        const on = x === t;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) t.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t));
      t.addEventListener('keydown', e => {
        const j = {ArrowLeft: i + 1, ArrowDown: i + 1, ArrowRight: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1}[e.key];
        if (j === undefined) return;
        e.preventDefault(); pick(tabs[(j + tabs.length) % tabs.length], true);
      });
    });
  });

  /* ---------- message language ---------- */
  $$('[data-msg]').forEach(m => $$('[data-l]', m).forEach(b => b.addEventListener('click', () => {
    $$('[data-l]', m).forEach(x => x.setAttribute('aria-pressed', x === b));
    $$('[data-b]', m).forEach(x => { x.hidden = x.dataset.b !== b.dataset.l; });
  })));

  /* ---------- the list filter (made-up companies) ---------- */
  const STEPS = [
    ['אוספים את כולן', 'לינקדאין, אתרי חברות, רשימות מציגים בכנסים ורשומות ציבוריות.', 'חברות שנראות מתאימות במדינה אחת'],
    ['מה הן מוכרות', 'נכנסים לאתר ולקטלוג של כל אחת, ובודקים לאילו קליניקות היא מוכרת.', 'נשארו אחרי בדיקת הקטלוג'],
    ['מי כבר תפוס', 'מורידים את מי שעובד איתכם, מדבר איתכם, או מוכר מותג RF מתחרה.', 'נשארו אחרי ההצלבה עם הרשימה שלכם'],
    ['מי מחליט שם', '2-3 אנשים בכל חברה, עם פרופיל לינקדאין וכתובת מייל שעברה אימות.', 'עם אנשים שאפשר לפנות אליהם'],
    ['למי פונים קודם', 'מסמנים את מי שיש סיבה לפנות אליו דווקא עכשיו.', 'נכנסות לקמפיין, וליד כל אחת הסיבה לפנות']
  ];
  const CO = [
    {n: 'חברה א׳', has: 'ציוד אסתטי לקליניקות', who: 'מנכ״ל, סמנכ״ל מכירות', k: 2, sig: 'מנכ״ל שנכנס לתפקיד לפני חודשיים'},
    {n: 'חברה ב׳', has: 'לייזרים ומכשירי פנים', out: 2, why: 'כבר מוכרת מותג RF אחר'},
    {n: 'חברה ג׳', has: 'ציוד רפואי', out: 1, why: 'מוכרת לבתי חולים, לא לקליניקות אסתטיות'},
    {n: 'חברה ד׳', has: 'מכשירים לרופאי עור', who: 'מנכ״ל, מנהל תפעול', k: 2, sig: 'מציגה בכנס הקרוב'},
    {n: 'חברה ה׳', has: 'קוסמטיקה מקצועית', out: 1, why: 'רק תכשירים, בלי מכשירים'},
    {n: 'חברה ו׳', has: 'ציוד אסתטי וחומרי מילוי', out: 2, why: 'כבר בשיחות איתכם'},
    {n: 'חברה ז׳', has: 'ציוד לקליניקות ולספא', out: 3, why: 'אין עדיין כתובת מאומתת, ממשיכים לחפש'},
    {n: 'חברה ח׳', has: 'מכשירים לכירורגיה פלסטית', who: 'מנכ״ל ושני מנהלי מכירות', k: 3, sig: 'מגייסת אנשי מכירות'}
  ];
  let fs = 0;
  $('#fsteps').innerHTML = STEPS.map((s, i) => '<li><button type="button" class="fst" data-f="' + i + '"><i>' + (i + 1) + '</i><span><b>' + s[0] + '</b><small>' + s[1] + '</small></span></button></li>').join('');
  function filter(i) {
    fs = i;
    $$('.fst').forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    $('#fnum').textContent = CO.filter(c => !c.out || c.out > i).length;
    $('#ftxt').textContent = STEPS[i][2];
    $('#cogrid').innerHTML = CO.map(c => {
      const out = c.out && c.out <= i, last = i === 4 && !out;
      const line = out ? c.why : last ? c.sig : i === 3 ? c.who : c.has;
      const tag = out ? 'ירדה' : last ? 'פונים עכשיו' : i === 3 ? c.k + ' אנשים' : '';
      return '<div class="co' + (out ? ' out' : last ? ' top' : '') + '"><div class="h"><span>' + c.n + '</span><em>' + tag + '</em></div><p>' + line + '</p></div>';
    }).join('');
    $('#fnext').disabled = i === 4;
  }
  $$('.fst').forEach(b => b.addEventListener('click', () => filter(+b.dataset.f)));
  $('#fnext').addEventListener('click', () => filter(Math.min(4, fs + 1)));
  $('#freset').addEventListener('click', () => filter(0));
  filter(0);

  /* ---------- variables in the real emails ---------- */
  $$('.real').forEach(r => $$('[data-vb]', r).forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    $$('[data-vb]', r).forEach(x => x.setAttribute('aria-pressed', on && x === b));
    $$('[data-v]', r).forEach(v => v.classList.toggle('lit', on && v.dataset.v === b.dataset.vb));
  })));

  const zoom = $('#zoom');
  $('#shot').addEventListener('click', () => zoom.showModal());
  zoom.addEventListener('click', () => zoom.close());

  const h = parseInt(location.hash.slice(1), 10);
  const toQuiz = location.hash === '#quiz' || new URLSearchParams(location.search).has('view');
  cur = toQuiz ? N - 1 : (h >= 1 && h <= N ? h - 1 : 0);
  paint();
  if (flowMQ.matches && cur > 0) slides[cur].scrollIntoView();
})();
