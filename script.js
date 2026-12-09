// Nav gets a soft background once you scroll
const nav = document.getElementById('nav');
const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 20);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Fade sections in as they scroll into view
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Tap the hero penguin: it hops and music notes float up
const penguin = document.getElementById('hero-penguin');
const notes = ['♪', '♫', '♬', '⚡'];
penguin.addEventListener('click', () => {
  penguin.classList.remove('hop');
  void penguin.offsetWidth; // restart the animation
  penguin.classList.add('hop');
  const box = penguin.parentElement;
  for (let i = 0; i < 4; i++) {
    const n = document.createElement('span');
    n.className = 'note';
    n.textContent = notes[Math.floor(Math.random() * notes.length)];
    n.style.left = 40 + Math.random() * 20 + '%';
    n.style.top = '30%';
    n.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    n.style.animationDelay = i * 0.12 + 's';
    box.appendChild(n);
    setTimeout(() => n.remove(), 3000);
  }
});
penguin.addEventListener('animationend', (e) => {
  if (e.animationName === 'hop') penguin.classList.remove('hop');
});

// "Spin it" record player
const player = document.getElementById('player');
const playLabel = document.getElementById('play-label');
player?.classList.add('playing');   // record just spins slowly as decoration

document.getElementById('year').textContent = new Date().getFullYear();

// Photo carousels (theater + dog rescue)
document.querySelectorAll('.carousel').forEach((car) => {
  const track = car.querySelector('.track');
  const slides = [...track.querySelectorAll('.slide')];
  const dots = car.querySelector('.dots');
  if (slides.length < 2) { car.classList.add('single'); slides[0]?.classList.add('active'); return; }
  slides.forEach(() => dots.appendChild(document.createElement('i')));
  const go = (i) => {
    const s = slides[(i + slides.length) % slides.length];
    track.scrollTo({ left: s.offsetLeft - (track.clientWidth - s.clientWidth) / 2 });
  };
  const current = () => {
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0, dist = Infinity;
    slides.forEach((s, i) => { const d = Math.abs(s.offsetLeft + s.clientWidth / 2 - mid); if (d < dist) { dist = d; best = i; } });
    return best;
  };
  const mark = () => {
    const c = current();
    slides.forEach((s, i) => s.classList.toggle('active', i === c));
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === c));
  };
  car.querySelector('.prev').addEventListener('click', () => go(current() - 1));
  car.querySelector('.next').addEventListener('click', () => go(current() + 1));
  track.addEventListener('scroll', () => requestAnimationFrame(mark), { passive: true });
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') go(current() + 1);
    if (e.key === 'ArrowLeft') go(current() - 1);
  });
  mark();
});

// Menu links: land each section right below the top bar
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href').slice(1);
    const el = id && id !== 'top' && document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    const navH = document.getElementById('nav').offsetHeight;
    // every section starts right under the top bar, so they all land the same way
    let y = el.getBoundingClientRect().top + window.scrollY - navH;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: Math.max(0, y), behavior: smooth ? 'smooth' : 'auto' });
    history.replaceState(null, '', '#' + id);
  });
});

// Song list: tap a song to switch the record card and the preview player
const songs = document.querySelectorAll('.setlist .song');
songs.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.classList.contains('active')) return;
    songs.forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', b === btn); });
    const d = btn.dataset;
    player.classList.add('swapping');
    setTimeout(() => {
      document.getElementById('np-label').textContent = d.label;
      document.getElementById('np-title').textContent = d.title;
      document.getElementById('np-artist').textContent = d.artist;
      const f = document.getElementById('np-embed');
      f.title = `Listen to a preview of ${d.title} by ${d.artist}`;
      f.src = d.src;
      player.classList.remove('swapping');
    }, 250);
  });
});
