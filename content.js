// תוכן שניתן לעריכה, טופס פניות, וטעינה של אזור הניהול.
// כל טקסט באתר שמסומן ב-data-edit, כל תמונה שמסומנת ב-data-edit-img וכל תגית meta שמסומנת ב-data-edit-meta
// אפשר לשנות מאזור הניהול. התוכן המקורי כתוב בדף עצמו, כך שהאתר עובד גם בלי חיבור.
(function () {
  const CFG = window.SITE_CONFIG || {};
  const LIVE = Boolean(CFG.supabaseUrl && CFG.supabaseKey);
  const STORE = { content: 'coach-train-content', leads: 'coach-train-leads', seeded: 'coach-train-seeded' };
  const THEME_VARS = { 'theme.ink': '--ink', 'theme.blue': '--blue', 'theme.yellow': '--yellow', 'theme.teal': '--teal' };

  const readJSON = (key, fallback) => {
    try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
  };
  const writeJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };

  // טלפונים: "050-123-4567" הופך ל-972501234567
  const digits = s => String(s || '').replace(/\D/g, '');
  const intl = s => {
    let d = digits(s);
    if (d.startsWith('972')) return d;
    if (d.startsWith('0')) d = d.slice(1);
    return '972' + d;
  };

  const defaults = {};
  const state = {};
  const sel = (attr, key) => document.querySelectorAll(`[${attr}="${CSS.escape(key)}"]`);
  const inAdmin = el => Boolean(el.closest('.adm'));

  // שומרים את התוכן המקורי של הדף, לפני כל שינוי
  function collectDefaults() {
    document.querySelectorAll('[data-edit]').forEach(el => {
      const k = el.dataset.edit;
      if (k in defaults || inAdmin(el)) return;
      defaults[k] = el.dataset.type === 'list'
        ? [...el.children].map(li => li.textContent.trim()).join(', ')
        : el.textContent.trim();
    });
    document.querySelectorAll('[data-edit-meta]').forEach(el => {
      defaults[el.dataset.editMeta] = el.getAttribute('content') || '';
    });
    document.querySelectorAll('[data-edit-img]').forEach(el => {
      const k = el.dataset.editImg;
      if (!(k in defaults)) defaults[k] = el.getAttribute('src') || '';
    });
    const css = getComputedStyle(document.documentElement);
    for (const [k, v] of Object.entries(THEME_VARS)) defaults[k] = css.getPropertyValue(v).trim();
  }

  const current = k => (k in state ? state[k] : defaults[k]);
  const safeImage = v => v === '' || /^(https:\/\/|data:image\/|assets\/)/.test(v);

  // מחילים שינויים על הדף
  function apply(map) {
    for (const [k, raw] of Object.entries(map || {})) {
      const v = raw ?? defaults[k] ?? '';
      if (k in THEME_VARS) {
        if (/^#[0-9a-f]{3,8}$/i.test(v)) document.documentElement.style.setProperty(THEME_VARS[k], v);
        continue;
      }
      sel('data-edit', k).forEach(el => {
        if (inAdmin(el)) return;
        if (el.dataset.type === 'list') {
          el.replaceChildren(...String(v).split(',').map(s => s.trim()).filter(Boolean).map(t => {
            const li = document.createElement('li');
            li.textContent = t;
            return li;
          }));
        } else {
          el.textContent = v;
        }
      });
      sel('data-edit-meta', k).forEach(el => el.setAttribute('content', v));
      sel('data-edit-img', k).forEach(el => {
        if (!safeImage(v)) return;
        if (v) { el.src = v; el.hidden = false; } else { el.removeAttribute('src'); el.hidden = el.classList.contains('logo__img'); }
        const logo = el.closest('.logo');
        if (logo && el.classList.contains('logo__img')) logo.classList.toggle('logo--has-img', Boolean(v));
      });
    }
    // קישורי טלפון ווואטסאפ נבנים מהמספרים שבתוכן
    const phone = current('contact.phone');
    const wa = current('contact.whatsapp') || phone;
    const msg = current('contact.wa_message');
    document.querySelectorAll('[data-edit-tel]').forEach(a => { a.href = 'tel:+' + intl(phone); a.hidden = !digits(phone); });
    const mail = current('contact.email');
    document.querySelectorAll('[data-edit-mail]').forEach(a => { a.href = 'mailto:' + mail; a.hidden = !mail; });
    document.querySelectorAll('[data-edit-wa]').forEach(a => {
      a.href = 'https://wa.me/' + intl(wa) + (msg ? '?text=' + encodeURIComponent(msg) : ''); a.hidden = !digits(wa);
    });
  }

  // שינוי זמני לתצוגה (מאזור הניהול), לפני שמירה
  function preview(key, value) {
    if (value === null) delete state[key]; else state[key] = value;
    apply({ [key]: value });
  }

  // ---------- שמירה: Supabase או מצב הדגמה ----------
  const headers = () => ({ apikey: CFG.supabaseKey, 'Content-Type': 'application/json' });

  async function loadContent() {
    if (!LIVE) return readJSON(STORE.content, {});
    const res = await fetch(`${CFG.supabaseUrl}/rest/v1/site_content?select=key,value`, { headers: headers() });
    if (!res.ok) throw new Error('content ' + res.status);
    const rows = await res.json();
    return Object.fromEntries(rows.map(r => [r.key, r.value]));
  }

  // שליחה לסקריפט של גוגל: שורה בגיליון הלידים + מייל התראה
  function notifyHook(lead) {
    if (!CFG.leadsHook) return;
    try {
      fetch(CFG.leadsHook, { method: 'POST', mode: 'no-cors', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(lead) });
    } catch {}
  }

  // שליחה למערכת הלידים ותיאום השיחות. תוספת בלבד: אם היא נכשלת, הגיליון והמייל עדיין מקבלים את הפנייה
  function notifyCrm(lead) {
    if (!CFG.crmHook) return;
    try {
      const data = { name: lead.name, phone: lead.phone, email: lead.email, interest: 'הכשרת מאמנים', 'מה מעניין': lead.service || '', 'הודעה': lead.message || '' };
      fetch(CFG.crmHook, { method: 'POST', mode: 'no-cors', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) }).catch(() => {});
    } catch {}
  }

  async function addLead(lead) {
    notifyHook(lead);
    notifyCrm(lead);
    if (!LIVE) {
      const leads = readJSON(STORE.leads, []);
      leads.unshift({ id: String(Date.now()), created_at: new Date().toISOString(), status: 'חדש', ...lead });
      if (!writeJSON(STORE.leads, leads)) throw new Error('storage');
      return;
    }
    // בטבלה בענן אין עמודת מייל, ולכן המייל נשמר שם בתוך ההודעה
    const { email, ...row } = lead;
    if (email) row.message = ['מייל: ' + email, lead.message].filter(Boolean).join(' · ').slice(0, 1000);
    const res = await fetch(`${CFG.supabaseUrl}/rest/v1/leads`, {
      method: 'POST',
      headers: { ...headers(), Prefer: 'return=minimal' },
      body: JSON.stringify(row)
    }).catch(() => null);
    // גם אם הענן לא זמין, הפנייה כבר נשלחה לגיליון הלידים ובמייל, ולכן לא מציגים שגיאה
    if ((!res || !res.ok) && !CFG.leadsHook) throw new Error('lead ' + (res ? res.status : 'net'));
  }

  // ---------- טופס הפניות ----------
  function setupForm() {
    const form = document.getElementById('lead-form');
    if (!form) return;
    const field = n => form.querySelector(`[name="${n}"]`);
    const msg = form.querySelector('.lead__msg');
    const button = form.querySelector('.lead__submit');
    const say = (text, bad) => { msg.textContent = text; msg.classList.toggle('lead__msg--bad', Boolean(bad)); };

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (field('company').value) return; // מלכודת לרובוטים
      const name = field('name').value.trim();
      const phone = field('phone').value.trim();
      if (!name) { say('איך קוראים לך?', true); field('name').focus(); return; }
      const email = field('email').value.trim();
      if (digits(phone).length < 9) { say('חסר מספר טלפון תקין', true); field('phone').focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('חסרה כתובת מייל תקינה', true); field('email').focus(); return; }
      const lead = {
        name: name.slice(0, 80),
        phone: phone.slice(0, 20),
        email: email.slice(0, 120),
        service: field('service').value.slice(0, 60) || null,
        message: field('message').value.trim().slice(0, 1000) || null
      };
      button.disabled = true;
      say('שולח...');
      try {
        await addLead(lead);
        form.querySelectorAll('.lead__field, .lead__submit, .lead__msg').forEach(el => { el.hidden = true; });
        const done = form.querySelector('.lead__done');
        done.hidden = false;
        // הפרטים נשמרים בענן, ובנוסף אפשר לשלוח אותם לבעל העסק בוואטסאפ או במייל
        const wa = digits(current('contact.whatsapp') || current('contact.phone'));
        if (wa) {
          const NL = String.fromCharCode(10);
          const text = ['שלום אלחנן, אשמח לבדיקת התאמה להכשרה.', 'שם: ' + lead.name, 'טלפון: ' + lead.phone, 'מייל: ' + lead.email,
            lead.service ? 'מה מעניין אותי: ' + lead.service : '', lead.message || ''].filter(Boolean).join(NL);
          const url = 'https://wa.me/' + intl(wa) + '?text=' + encodeURIComponent(text);
          done.textContent = LIVE
            ? 'קיבלתי! אחזור אליכם בימים הקרובים. רוצים תשובה מהירה יותר? שלחו לי גם הודעה:'
            : 'עוד לחיצה אחת: שלחו לי את הפרטים בוואטסאפ, ואחזור אליכם.';
          const a = document.createElement('a');
          a.className = 'btn btn--green btn--lg lead__wa';
          a.href = url; a.target = '_blank'; a.rel = 'noopener';
          a.textContent = 'שליחה בוואטסאפ';
          done.after(a);
          const mail = current('contact.email');
          if (mail) {
            const m = document.createElement('a');
            m.className = 'btn btn--outline-ink btn--lg lead__wa';
            m.href = 'mailto:' + mail + '?subject=' + encodeURIComponent('בדיקת התאמה להכשרה') + '&body=' + encodeURIComponent(text);
            m.textContent = 'אין לי וואטסאפ? שליחה במייל';
            a.after(m);
          }
        }
      } catch {
        button.disabled = false;
        say('משהו השתבש. אפשר להתקשר או לשלוח וואטסאפ, ונחזור אליכם.', true);
      }
    });
  }

  // ---------- טעינה ----------
  async function init() {
    collectDefaults();
    try { Object.assign(state, await loadContent()); } catch { /* נשארים עם התוכן המקורי */ }
    apply(state);
    setupForm();

    if (new URLSearchParams(location.search).has('admin')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'admin/admin.css?v=3';
      document.head.append(css);
      const js = document.createElement('script');
      js.src = 'admin/admin.js?v=4';
      document.body.append(js);
    }
  }

  window.LazySite = {
    CFG, LIVE, STORE, THEME_VARS, defaults, state, current, apply, preview, intl, digits,
    demo: {
      getContent: () => readJSON(STORE.content, {}),
      setContent: c => writeJSON(STORE.content, c),
      getLeads: () => readJSON(STORE.leads, []),
      setLeads: l => writeJSON(STORE.leads, l),
      isSeeded: () => readJSON(STORE.seeded, false),
      markSeeded: () => writeJSON(STORE.seeded, true)
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
