'use strict';

/* ---------- Chapter 1: scroll-scrub wash video ----------
   The hero is a generated 10s video (dirty SUV -> foam -> rinse ->
   glossy) extracted to 72 WebP frames. Scroll progress through the
   sticky track maps to a frame index drawn on canvas; a lerp in the
   rAF loop smooths the scrub so it feels like the reel. Frames
   preload progressively (first + last, then a coarse stride, then
   the rest) and drawing always uses the nearest loaded frame, so a
   slow connection still scrubs, just at lower frame density. The
   clean final frame sits underneath as poster / no-JS fallback. */
const track = document.getElementById('washTrack');
const stage = track.querySelector('.wash-stage');
const canvas = document.getElementById('washCanvas');
const ctx = canvas.getContext('2d');
const range = document.getElementById('washRange');
const output = document.getElementById('washValue');
const headline = document.getElementById('heroHeadline');
const stageLine = document.getElementById('stageLine');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const FRAME_COUNT = 72;
const frameSrc = (i) => 'assets/frames/frame-' + String(i + 1).padStart(3, '0') + '.webp';
const frames = new Array(FRAME_COUNT).fill(null);
let loadedCount = 0;
let drawnIndex = -1;

const STAGES = [
  [0, 'Road grime, meet your match.'],
  [0.18, 'Foam lifts the grit away.'],
  [0.55, 'Rinse reveals the gloss.'],
  [0.92, 'Clean, protected, ready.']
];

let target = 0;    // where scroll/slider says we should be (0..1)
let display = 0;   // lerped value actually drawn
let manual = false;
let rafId = null;

function clamp01(v) { return Math.min(1, Math.max(0, v)); }

function renderText(p) {
  stage.style.setProperty('--wash', p.toFixed(4));
  const pct = Math.round(p * 100);
  output.textContent = pct + '%';
  if (document.activeElement !== range) range.value = String(pct);
  const head = p >= 0.92 ? 'Leave<br>glossy.' : 'Arrive<br>filthy.';
  if (headline.innerHTML !== head) headline.innerHTML = head;
  let line = STAGES[0][1];
  for (const [at, text] of STAGES) if (p >= at) line = text;
  if (stageLine.textContent !== line) stageLine.textContent = line;
}

function sizeCanvas() {
  const rect = stage.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.max(2, Math.round(rect.width * scale));
  const h = Math.max(2, Math.round(rect.height * scale));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    drawnIndex = -1; // force redraw at new size
  }
}

/* Nearest loaded frame to the wanted index (search outward). */
function nearestLoaded(want) {
  if (frames[want]) return want;
  for (let d = 1; d < FRAME_COUNT; d++) {
    if (want - d >= 0 && frames[want - d]) return want - d;
    if (want + d < FRAME_COUNT && frames[want + d]) return want + d;
  }
  return -1;
}

function draw(p) {
  const want = Math.round(clamp01(p) * (FRAME_COUNT - 1));
  const idx = nearestLoaded(want);
  if (idx === -1 || idx === drawnIndex) return;
  const img = frames[idx];
  sizeCanvas();
  /* object-fit: cover crop. Portrait screens crop hard into the
     16:9 frame, so bias the focal point to the car's front half. */
  const cw = canvas.width, ch = canvas.height;
  const focalX = cw / ch < 0.8 ? 0.42 : 0.5;
  const focalY = 0.55;
  const srcRatio = img.naturalWidth / img.naturalHeight;
  let sw, sh;
  if (cw / ch > srcRatio) { sw = img.naturalWidth; sh = sw * ch / cw; }
  else { sh = img.naturalHeight; sw = sh * cw / ch; }
  const sx = Math.min(img.naturalWidth - sw, Math.max(0, focalX * img.naturalWidth - sw / 2));
  const sy = Math.min(img.naturalHeight - sh, Math.max(0, focalY * img.naturalHeight - sh / 2));
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  drawnIndex = idx;
  canvas.classList.add('is-ready');
}

/* Lerp loop: runs only while display is catching up to target. */
function tick() {
  rafId = null;
  const diff = target - display;
  if (Math.abs(diff) < 0.0006) {
    display = target;
    draw(display);
    return;
  }
  display += diff * 0.16;
  draw(display);
  rafId = requestAnimationFrame(tick);
}
function kick() { if (rafId === null) rafId = requestAnimationFrame(tick); }

function setTarget(p, snap) {
  target = clamp01(p);
  renderText(target);
  if (snap) { display = target; draw(display); }
  else kick();
}

function scrollProgress() {
  const rect = track.getBoundingClientRect();
  const travel = track.offsetHeight - window.innerHeight;
  if (travel <= 0) return 0;
  return clamp01(-rect.top / travel);
}

/* Progressive preload: first + last first (poster swap + payoff),
   then every 6th frame so early scrubbing already moves, then the
   rest. Six at a time; each arrival redraws if it is nearer. */
function preload() {
  const saveData = navigator.connection && navigator.connection.saveData;
  const order = [0, FRAME_COUNT - 1];
  const stride = saveData ? 3 : 6;
  for (let i = stride; i < FRAME_COUNT; i += stride) order.push(i);
  if (!saveData) for (let i = 1; i < FRAME_COUNT; i++) if (!order.includes(i)) order.push(i);
  let next = 0, active = 0;
  function pump() {
    while (active < 6 && next < order.length) {
      const i = order[next++];
      active++;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        frames[i] = img;
        loadedCount++;
        active--;
        drawnIndex = -1; // a nearer frame may now exist
        draw(display);
        pump();
      };
      img.onerror = () => { active--; pump(); };
      img.src = frameSrc(i);
    }
  }
  pump();
}

/* Chapters 2-4: slow zoom as each full-screen chapter passes. */
const zoomImgs = document.querySelectorAll('[data-zoom]');
function renderZooms() {
  if (reducedMotion.matches) return;
  for (const img of zoomImgs) {
    const rect = img.parentElement.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) continue;
    const p = clamp01((window.innerHeight - rect.top) / (window.innerHeight + rect.height));
    img.style.transform = 'scale(' + (1.16 - p * 0.1).toFixed(4) + ')';
  }
}

let scrollTicking = false;
function onScroll() {
  if (scrollTicking) return;
  scrollTicking = true;
  requestAnimationFrame(() => {
    if (!manual && !reducedMotion.matches) setTarget(scrollProgress());
    renderZooms();
    scrollTicking = false;
  });
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => { drawnIndex = -1; draw(display); onScroll(); });

range.addEventListener('input', () => {
  manual = true;
  setTarget(Number(range.value) / 100);
});
window.addEventListener('wheel', () => { manual = false; }, { passive: true });
window.addEventListener('touchmove', () => { manual = false; }, { passive: true });

/* Start state: ?wash=50 deep-links a scrub state (screenshots use
   it). Reduced motion starts on the clean final frame with the
   slider as the scrub control and no sticky track. */
const startWash = new URLSearchParams(location.search).get('wash');
if (startWash !== null && !Number.isNaN(Number(startWash))) {
  manual = true;
  setTarget(Number(startWash) / 100, true);
} else if (reducedMotion.matches) {
  manual = true;
  setTarget(1, true);
} else {
  setTarget(scrollProgress(), true);
}
preload();
renderZooms();

/* Verification hook: lets checks confirm scrub state honestly. */
window.__aresWash = {
  get target() { return target; },
  get display() { return display; },
  get frameIndex() { return drawnIndex; },
  get loadedCount() { return loadedCount; },
  get frameCount() { return FRAME_COUNT; }
};

/* ---------- Package shortcuts fill the booking panel ---------- */
const packageSelect = document.getElementById('fPackage');
document.querySelectorAll('[data-package]').forEach((link) => {
  link.addEventListener('click', () => { packageSelect.value = link.dataset.package; });
});

/* ---------- Demo booking + leads (localStorage only) ---------- */
const KEY = 'aresDetailingDemoLeads';
const form = document.getElementById('bookingForm');
const success = document.getElementById('bookingSuccess');
const leadList = document.getElementById('leadList');
const leadEmpty = document.getElementById('leadEmpty');
const leadCount = document.getElementById('leadCount');

const fields = {
  name: document.getElementById('fName'),
  car: document.getElementById('fCar'),
  package: packageSelect,
  date: document.getElementById('fDate'),
  phone: document.getElementById('fPhone')
};
const errors = {
  name: document.getElementById('eName'),
  car: document.getElementById('eCar'),
  package: document.getElementById('ePackage'),
  date: document.getElementById('eDate'),
  phone: document.getElementById('ePhone')
};

const today = new Date();
const isoToday = today.getFullYear() + '-' +
  String(today.getMonth() + 1).padStart(2, '0') + '-' +
  String(today.getDate()).padStart(2, '0');
fields.date.min = isoToday;

function loadLeads() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
}
function saveLeads(leads) { localStorage.setItem(KEY, JSON.stringify(leads)); }

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function renderLeads() {
  const leads = loadLeads();
  leadCount.textContent = leads.length + (leads.length === 1 ? ' demo lead' : ' demo leads');
  leadEmpty.hidden = leads.length > 0;
  leadList.innerHTML = leads.map((lead, i) => `
    <article class="lead">
      <div><strong>${escapeHtml(lead.name)}</strong><br><span>${escapeHtml(lead.car)}</span></div>
      <span class="lead-package">${escapeHtml(lead.package)}</span>
      <span class="lead-when">${escapeHtml(lead.date)}<br>${escapeHtml(lead.phone)}</span>
      <span class="chip">New demo</span>
      <button type="button" class="lead-delete" data-delete="${i}" aria-label="Delete demo lead for ${escapeHtml(lead.name)}">Delete</button>
    </article>`).join('');
}

leadList.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-delete]');
  if (!btn) return;
  const leads = loadLeads();
  leads.splice(Number(btn.dataset.delete), 1);
  saveLeads(leads);
  renderLeads();
});

function validate(values) {
  const problems = {};
  if (values.name.length < 2) problems.name = 'Enter your name.';
  if (values.car.length < 2) problems.car = 'Enter the car make and model.';
  if (!values.package) problems.package = 'Choose a package.';
  if (!values.date) problems.date = 'Choose a preferred date.';
  else if (values.date < isoToday) problems.date = 'Choose a date from today onwards.';
  const digits = values.phone.replace(/[\s()-]/g, '');
  if (!/^\+?\d{10,13}$/.test(digits)) problems.phone = 'Enter a valid mobile number, e.g. 07123 456789.';
  return problems;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const values = {
    name: fields.name.value.trim(),
    car: fields.car.value.trim(),
    package: fields.package.value,
    date: fields.date.value,
    phone: fields.phone.value.trim()
  };
  const problems = validate(values);
  let firstBad = null;
  for (const key of Object.keys(fields)) {
    const msg = problems[key] || '';
    errors[key].textContent = msg;
    errors[key].hidden = !msg;
    fields[key].setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg && !firstBad) firstBad = fields[key];
  }
  if (firstBad) { firstBad.focus(); return; }
  const leads = loadLeads();
  leads.unshift({ ...values, savedAt: new Date().toISOString() });
  saveLeads(leads);
  renderLeads();
  form.reset();
  form.hidden = true;
  success.hidden = false;
});

document.getElementById('bookAnother').addEventListener('click', () => {
  success.hidden = true;
  form.hidden = false;
  fields.name.focus();
});

renderLeads();
