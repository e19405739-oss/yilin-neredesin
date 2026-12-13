const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

const state = {
  year: new Date().getFullYear(),
  mode: 'elapsed',
  theme: 'auto',
  yearStart: 0,
  yearEnd: 0,
  nextYearStart: 0,
  isLeap: false,
  totalMs: 0,
  lastPct: -1,
  lastUnits: { weeks: -1, days: -1, hours: -1, seconds: -1 },
  accentRgbCache: null,
  connectDist: 120,
  connectDistSq: 14400
};

const els = {
  canvas: $('#canvas-bg'),
  progressFill: $('#progressFill'),
  progressPercent: $('#progressPercent'),
  progressLabel: $('#progressLabel'),
  progressDetail: $('#progressDetail'),
  progressBar: $('#progressBar'),
  weeks: $('#weeks'),
  days: $('#days'),
  hours: $('#hours'),
  seconds: $('#seconds'),
  modeBtns: $$('.mode-btn'),
  themeToggle: $('#themeToggle'),
  errorCard: $('#errorCard'),
  errorMsg: $('#errorMsg'),
  yearLink: $('#yearLink')
};

function initYearData() {
  const y = state.year;
  state.isLeap = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  state.yearStart = new Date(y, 0, 1).getTime();
  state.yearEnd = new Date(y + 1, 0, 1).getTime();
  state.nextYearStart = state.yearEnd;
  state.totalMs = state.yearEnd - state.yearStart;
  els.yearLink.textContent = `${y} yılı detayları`;
  els.yearLink.href = `https://tr.wikipedia.org/api/rest_v1/page/summary/${y}_y%C4%B1l%C4%B1`;
}

async function fetchYearInfo() {
  try {
    const res = await fetch(`https://tr.wikipedia.org/api/rest_v1/page/summary/${state.year}_y%C4%B1l%C4%B1`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.extract) {
      els.progressDetail.textContent = data.extract.slice(0, 180) + '…';
      els.progressDetail.style.cursor = 'pointer';
      els.progressDetail.title = 'Tam makale için tıkla';
      els.progressDetail.onclick = () => window.open(els.yearLink.href, '_blank');
    }
  } catch (err) {
    console.debug('Wiki fetch failed:', err.message);
    const dayCount = state.totalMs / 864e5;
    els.progressDetail.textContent = `${state.year} yılı ${state.isLeap ? 'artık yıl' : 'normal yıl'} (${dayCount} gün). Yerel hesaplama.`;
    showErrorCard('Wikipedia verisi alınamadı, yerel hesaplama kullanılıyor.');
  }
}

function showErrorCard(msg) {
  els.errorMsg.textContent = msg;
  els.errorCard.classList.add('visible');
  setTimeout(() => els.errorCard.classList.remove('visible'), 8000);
}

function calcProgress(now = Date.now()) {
  const elapsed = now - state.yearStart;
  const remaining = state.yearEnd - now;
  const toNewYear = state.nextYearStart - now;
  const pct = Math.max(0, Math.min(100, (elapsed / state.totalMs) * 100));
  return { elapsed, remaining, toNewYear, pct };
}

function formatUnits(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const weeks = Math.floor(totalSec / 604800);
  const days = Math.floor((totalSec % 604800) / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const seconds = totalSec % 60;
  return { weeks, days, hours, seconds };
}

function updateUI(data) {
  const { pct, elapsed, remaining, toNewYear } = data;
  const isNewYearMode = state.mode === 'newyear';
  const targetMs = isNewYearMode ? toNewYear : (state.mode === 'elapsed' ? elapsed : remaining);
  const label = isNewYearMode ? 'Yılbaşı Kalan' : (state.mode === 'elapsed' ? 'Yılın Geçen Yüzdesi' : 'Yılın Kalan Yüzdesi');
  const displayPct = isNewYearMode ? Math.max(0, Math.min(100, ((state.totalMs - toNewYear) / state.totalMs) * 100)) : pct;

  if (displayPct !== state.lastPct) {
    els.progressLabel.textContent = label;
    els.progressPercent.textContent = `%${displayPct.toFixed(2)}`;
    els.progressFill.style.width = `${displayPct}%`;
    els.progressBar.setAttribute('aria-valuenow', displayPct.toFixed(2));
    state.lastPct = displayPct;
  }

  const u = formatUnits(targetMs);
  if (u.weeks !== state.lastUnits.weeks) { els.weeks.textContent = u.weeks; state.lastUnits.weeks = u.weeks; }
  if (u.days !== state.lastUnits.days) { els.days.textContent = u.days; state.lastUnits.days = u.days; }
  if (u.hours !== state.lastUnits.hours) { els.hours.textContent = u.hours; state.lastUnits.hours = u.hours; }
  if (u.seconds !== state.lastUnits.seconds) { els.seconds.textContent = u.seconds; state.lastUnits.seconds = u.seconds; }

  if (state.mode === 'newyear' && toNewYear <= 0) {
    els.progressDetail.textContent = `🎉 Mutlu Yıllar ${state.year + 1}!`;
    confettiBurst();
  }
}

function confettiBurst() {
  const colors = ['#00ff87', '#ffffff', '#00cc6a', '#66ffaa'];
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.style.cssText = `position:fixed;left:${Math.random()*100}vw;top:-10px;width:8px;height:8px;background:${colors[Math.floor(Math.random()*colors.length)]};border-radius:50%;pointer-events:none;z-index:100;transform:rotate(${Math.random()*360}deg);`;
    document.body.appendChild(p);
    const dur = 2000 + Math.random() * 2000;
    const x = (Math.random() - 0.5) * 300;
    const y = window.innerHeight + 100;
    p.animate([{ transform: `translate(0,0) rotate(0deg)`, opacity: 1 }, { transform: `translate(${x}px,${y}px) rotate(720deg)`, opacity: 0 }], { duration: dur, easing: 'cubic-bezier(0.25,0.46,0.45,0.94)' }).onfinish = () => p.remove();
  }
}

function tick() {
  const now = Date.now();
  const data = calcProgress(now);
  updateUI(data);
  requestAnimationFrame(tick);
}

function setMode(mode) {
  state.mode = mode;
  state.lastPct = -1;
  state.lastUnits = { weeks: -1, days: -1, hours: -1, seconds: -1 };
  els.modeBtns.forEach(b => {
    const active = b.dataset.mode === mode;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active);
  });
}

function setTheme(theme) {
  state.theme = theme;
  const root = document.documentElement;
  if (theme === 'auto') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', theme);
  }
  localStorage.setItem('theme', theme);
}

function initTheme() {
  const saved = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initial = saved || (prefersDark ? 'dark' : 'light');
  setTheme(initial);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    if (state.theme === 'auto') setTheme('auto');
  });
}

function initCanvas() {
  const ctx = els.canvas.getContext('2d');
  let particles = [];
  let w = 0, h = 0, rafId = null;
  const cellSize = 150;

  function getAccentRgb() {
    if (state.accentRgbCache) return state.accentRgbCache;
    const val = getComputedStyle(document.documentElement).getPropertyValue('--accent-rgb').trim();
    if (val) {
      state.accentRgbCache = val.replace(/\s+/g, '');
      return state.accentRgbCache;
    }
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (hex.startsWith('#')) {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      state.accentRgbCache = `${r},${g},${b}`;
      return state.accentRgbCache;
    }
    state.accentRgbCache = '0,255,135';
    return state.accentRgbCache;
  }

  function resize() {
    w = els.canvas.width = window.innerWidth;
    h = els.canvas.height = window.innerHeight;
  }

  function createParticles() {
    particles = [];
    const count = Math.min(80, Math.floor((w * h) / 15000));
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.5 + 0.5,
        vx: (Math.random() - 0.5) * 0.2,
        vy: (Math.random() - 0.5) * 0.2,
        opacity: Math.random() * 0.5 + 0.1
      });
    }
  }

  function getCellKey(x, y) {
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    return `${cx},${cy}`;
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const accentRgb = getAccentRgb();
    const grid = new Map();

    particles.forEach(p => {
      const key = getCellKey(p.x, p.y);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${accentRgb}, ${p.opacity})`;
      ctx.fill();

      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = w; else if (p.x > w) p.x = 0;
      if (p.y < 0) p.y = h; else if (p.y > h) p.y = 0;
    });

    const distSq = state.connectDistSq;
    grid.forEach((cellParticles, key) => {
      const [cx, cy] = key.split(',').map(Number);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const neighborKey = `${cx + dx},${cy + dy}`;
          const neighbors = grid.get(neighborKey);
          if (!neighbors) continue;
          cellParticles.forEach(p1 => {
            neighbors.forEach(p2 => {
              if (p1 === p2) return;
              const ddx = p1.x - p2.x;
              const ddy = p1.y - p2.y;
              const d2 = ddx * ddx + ddy * ddy;
              if (d2 < distSq) {
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.strokeStyle = `rgba(${accentRgb}, ${0.05 * (1 - d2 / distSq)})`;
                ctx.lineWidth = 0.5;
                ctx.stroke();
              }
            });
          });
        }
      }
    });

    rafId = requestAnimationFrame(draw);
  }

  function start() {
    resize();
    createParticles();
    draw();
  }

  function stop() { cancelAnimationFrame(rafId); }

  window.addEventListener('resize', () => { resize(); createParticles(); });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  start();
}

function init() {
  initYearData();
  fetchYearInfo();
  initTheme();
  initCanvas();

  els.modeBtns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  els.themeToggle.addEventListener('click', () => {
    const next = state.theme === 'dark' ? 'light' : state.theme === 'light' ? 'auto' : 'dark';
    setTheme(next);
  });

  tick();
}

document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();

export function getCurrentYear() { return new Date().getFullYear(); }
