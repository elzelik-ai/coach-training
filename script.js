// הופעה עדינה של מקטעים בגלילה, פעם אחת בלבד.
// המחלקה js נוספת כבר בראש העמוד. בלי JavaScript, הכל מוצג כרגיל.
document.addEventListener('DOMContentLoaded', () => {
  const items = document.querySelectorAll('.rv');
  if (!('IntersectionObserver' in window)) {
    items.forEach(el => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  items.forEach(el => io.observe(el));
});

// הגדלת צילומי מסך של המלצות
document.addEventListener('DOMContentLoaded', () => {
  const box = document.querySelector('.lightbox');
  if (!box || !box.showModal) return;
  const img = box.querySelector('img');
  document.querySelectorAll('.shot').forEach(b => b.addEventListener('click', () => {
    img.src = b.querySelector('img').src;
    box.showModal();
  }));
  box.querySelector('.lightbox__close').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
});

// המלצות מצולמות: פתיחת הסרטון בחלון, וכפתור "עוד המלצות"
document.addEventListener('DOMContentLoaded', () => {
  const box = document.querySelector('.vidbox');
  if (!box || !box.showModal) return;
  const video = box.querySelector('video');
  const fail = box.querySelector('.vidbox__fail');
  document.querySelectorAll('.vid__open').forEach(b => b.addEventListener('click', () => {
    fail.hidden = true;
    video.poster = b.querySelector('img').src;
    video.src = b.dataset.video;
    fail.querySelector('a').href = b.dataset.video;
    box.showModal();
    video.play().catch(() => {});
  }));
  video.addEventListener('error', () => { if (video.getAttribute('src')) fail.hidden = false; });
  const stop = () => { video.pause(); if (video.getAttribute('src')) { video.removeAttribute('src'); video.load(); } };
  const shut = () => { stop(); box.close(); };
  box.addEventListener('close', stop);
  box.addEventListener('cancel', stop);
  box.querySelector('.lightbox__close').addEventListener('click', shut);
  box.addEventListener('click', e => { if (e.target === box) shut(); });
  const more = document.querySelector('.vids__more');
  if (more) more.addEventListener('click', () => {
    document.querySelector('.vids').classList.add('vids--all');
    more.hidden = true;
  });
});

// סינון אינטרנט מחליף לפעמים תמונה בתמונה ריקה (פיקסל אחד). לא משאירים מסגרת ריקה.
document.addEventListener('DOMContentLoaded', () => {
  const watch = (img, onBlocked) => {
    const check = () => { if (img.naturalWidth < 3) onBlocked(); };
    if (img.complete && img.naturalWidth) check();
    img.addEventListener('load', check);
    img.addEventListener('error', onBlocked);
  };
  document.querySelectorAll('.shot img').forEach(img => watch(img, () => { img.closest('.shot').hidden = true; }));
  document.querySelectorAll('.client__logo img').forEach(img => watch(img, () => {
    const mark = document.querySelector('.client__mark');
    if (mark && img.parentNode) img.replaceWith(mark.cloneNode(true));
  }));
  document.querySelectorAll('.vid__open img').forEach(img => watch(img, () => {
    const b = img.closest('.vid__open');
    if (b.classList.contains('vid__open--noimg')) return;
    b.classList.add('vid__open--noimg');
    const name = document.createElement('span');
    name.className = 'vid__alt';
    name.textContent = img.alt;
    b.append(name);
  }));
});

// המלצות כתובות וצילומי מסך: מציגים שלוש, והשאר בלחיצה
document.addEventListener('DOMContentLoaded', () => {
  const box = document.querySelector('.more-box');
  const btn = document.querySelector('.more-open');
  if (!box || !btn) return;
  btn.addEventListener('click', () => { box.classList.add('more-box--all'); btn.parentNode.hidden = true; });
});

// קטע שמוסתר לבד אחרי תאריך (שעון ישראל)
document.querySelectorAll('[data-until]').forEach(el => {
  if (Date.now() >= Date.parse(el.dataset.until + 'T00:00:00+02:00')) el.hidden = true;
});
