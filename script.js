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
