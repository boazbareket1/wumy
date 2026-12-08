// WUMY · מפת הצמתים — © Bareket Studio
import {
  initializeApp, getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  onAuthStateChanged, signOut, getFirestore, collection, doc, setDoc, deleteDoc, query, where, limit,
  onSnapshot, serverTimestamp, getDoc, addDoc, updateDoc
} from './fb.js';

/* ───────── Config ───────── */
const firebaseConfig = {
  apiKey: "AIzaSyCEEkltjPPrIlAp2yQMRZS3Ybkl4k-BV8E",
  authDomain: "wumy-aaf7b.firebaseapp.com",
  projectId: "wumy-aaf7b",
  storageBucket: "wumy-aaf7b.firebasestorage.app",
  messagingSenderId: "955428556806",
  appId: "1:955428556806:web:f7b7d12a9a25cba2733387"
};
const SITE = 'https://boazbareket1.github.io/wumy/';

const DOMAINS = [
  {id:'mind', name:'מחשבה', color:'#5b7fa6', deep:'#3f5f84', desc:'אמונות, תפיסות, רעיונות, ומה שעיצב את הדרך שבה אתה רואה את העולם'},
  {id:'heart',name:'לב',    color:'#c0623f', deep:'#9a4529', desc:'רגש, קשרים, אהבה וכל מה שמניע אותך מבפנים'},
  {id:'voice',name:'קול',   color:'#3f8f80', deep:'#2c6e62', desc:'ביטוי עצמי, יצירה, מוזיקה ושפה'},
  {id:'hands',name:'מעשה',  color:'#6f8a55', deep:'#4f6a3a', desc:'מה שבנית, יצרת, תיקנת ועשית בעולם'},
  {id:'gut',  name:'עומק',  color:'#8a68a8', deep:'#6a4a88', desc:'חלומות, אינסטינקט, פחד וכוח'},
  {id:'path', name:'מסע',   color:'#b88324', deep:'#8a6014', desc:'מקומות, בתים, פניות בדרך ומסלולי חיים'}
];
const THREAD_COLORS = ['#c0623f','#d4a13c','#6f8a55','#5b7fa6','#8a68a8','#3f8f80','#b88324','#c9748f','#7a8f3a','#4f7fa0'];
const SUGGEST = [
  ['האודיו שלי','voice'],['אני והמוזיקה','voice'],['קולינריה','hands'],['רומנטיקה','heart'],['חלומות לאורך חיי','gut'],
  ['בתים שגרתי בהם','path'],['חברויות','heart'],['מסעות וטיולים','path'],['ספרים שעיצבו אותי','mind'],
  ['עבודה ופרנסה','hands'],['טכנולוגיה וגאדג׳טים','hands'],['גוף ותנועה','gut'],['בעלי חיים בחיי','heart'],['אמונה ורוח','mind']
];
const PRIVACY = [
  {id:'private',  name:'אישי', icon:'i-lock',  color:'#9a4529', hint:'רק במכשיר הזה'},
  {id:'protected',name:'מוגן', icon:'i-circle',color:'#94681a', hint:'למשתתפים מחוברים'},
  {id:'public',   name:'פתוח', icon:'i-open',  color:'#4f6a3a', hint:'קיר פתוח ושיתוף ברשתות'}
];
const NK = 'nm-nodes-v1', AK = 'nm-axes-v1', UK = 'nm-user-v1';
const THIS_YEAR = new Date().getFullYear();

/* ───────── Helpers ───────── */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dom = id => DOMAINS.find(d => d.id === id);
const priv = id => PRIVACY.find(p => p.id === id) || PRIVACY[0];
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ic = (id, cls = 'ic') => `<svg class="${cls}"><use href="#${id}"/></svg>`;
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
let _tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(_tt); _tt = setTimeout(() => t.classList.remove('on'), 2800); }
function confirmDlg(title, body, okText = 'אישור') {
  return new Promise(res => {
    const d = $('#dlg'); $('#dlg-t').textContent = title; $('#dlg-b').textContent = body; $('#dlg-ok').textContent = okText;
    const done = v => { d.close(); res(v); };
    $('#dlg-ok').onclick = () => done(true); $('#dlg-cancel').onclick = () => done(false);
    d.oncancel = () => res(false); d.showModal();
  });
}

/* ───────── State ───────── */
const S = { user: null, cloud: [], cloudAxes: [], cloudReady: false, fbOk: false, talk: [] };
const getProfile = () => ls.get(UK, {});
const setProfile = p => ls.set(UK, { ...getProfile(), ...p });
const myName = () => getProfile().name || S.user?.displayName || '';

/* ───────── Migrate old domain-based nodes into axes ───────── */
(function migrate() {
  const nodes = ls.get(NK, []); let axes = ls.get(AK, null);
  if (axes) return;
  axes = [];
  nodes.forEach(n => {
    if (n.axisId) return;
    const d = dom(n.domainId) || DOMAINS[0];
    let a = axes.find(x => x.domainId === d.id);
    if (!a) { a = { id: 'a_' + rid(), title: d.name, domainId: d.id, color: d.color, createdAt: Date.now() }; axes.push(a); }
    n.axisId = a.id;
  });
  ls.set(AK, axes); ls.set(NK, nodes);
})();

/* ───────── Firebase ───────── */
let auth, db, unsubs = [];
try {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app); db = getFirestore(app); S.fbOk = true;
  getRedirectResult(auth).catch(() => {});
  onAuthStateChanged(auth, u => {
    S.user = u; S.cloud = []; S.cloudAxes = []; S.cloudReady = false; S.talk = [];
    unsubs.forEach(f => f()); unsubs = [];
    if (u) {
      if (!getProfile().name && u.displayName) setProfile({ name: u.displayName.split(' ')[0] });
      setDoc(doc(db, 'users', u.uid), { name: myName(), photo: u.photoURL || '', updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
      let got = 0; const ready = () => { if (++got >= 2) S.cloudReady = true; rerender(); };
      unsubs.push(onSnapshot(query(collection(db, 'nodes'), where('ownerId', '==', u.uid)),
        snap => { S.cloud = snap.docs.map(d => ({ ...d.data(), id: d.id, src: 'cloud' })); ready(); }, e => { console.warn(e); ready(); }));
      unsubs.push(onSnapshot(query(collection(db, 'talk'), where('ownerId', '==', u.uid)),
        snap => { S.talk = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)); renderAuth(); if (parse().wing === 'studio') rerender(); }, e => console.warn(e)));
      unsubs.push(onSnapshot(collection(db, 'users', u.uid, 'axes'),
        snap => { S.cloudAxes = snap.docs.map(d => ({ ...d.data(), id: d.id, src: 'cloud' })); syncLocalAxesUp(); ready(); }, e => { console.warn(e); ready(); }));
    }
    renderAuth(); rerender();
  });
} catch (e) { console.warn('Firebase unavailable', e); }

async function signIn() {
  if (!S.fbOk) { toast('החיבור לשרת לא זמין כרגע'); return; }
  const p = new GoogleAuthProvider();
  try { await signInWithPopup(auth, p); toast('התחברת. ברוך הבא'); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
      try { await signInWithRedirect(auth, p); } catch { toast('ההתחברות נכשלה. נסה שוב'); }
    } else if (e.code !== 'auth/popup-closed-by-user') toast('ההתחברות נכשלה. נסה שוב');
  }
}
window.__signIn = signIn;

/* ───────── Store ───────── */
const ts = n => n.clientAt || n.createdAt?.toMillis?.() || (typeof n.createdAt === 'number' ? n.createdAt : 0);
const Axes = {
  all() {
    const map = new Map(ls.get(AK, []).map(a => [a.id, { ...a, src: 'local' }]));
    S.cloudAxes.forEach(a => map.set(a.id, a));
    // stations whose axis was never synced (e.g. written on another device): rebuild the axis from the station itself
    S.cloud.forEach(n => { if (n.axisId && !map.has(n.axisId)) map.set(n.axisId, { id: n.axisId, title: n.axisTitle || 'ציר', color: n.axisColor || THREAD_COLORS[0], domainId: n.domainId || '', createdAt: ts(n), src: 'cloud' }); });
    return [...map.values()].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  },
  byId(id) { return this.all().find(a => a.id === id); },
  async save(a) {
    const rec = { id: a.id || 'a_' + rid(), title: a.title, color: a.color, domainId: a.domainId || '', createdAt: a.createdAt || Date.now() };
    const arr = ls.get(AK, []); const i = arr.findIndex(x => x.id === rec.id);
    if (i >= 0) arr[i] = rec; else arr.push(rec); ls.set(AK, arr);
    if (S.user) { const { id, ...data } = rec; await setDoc(doc(db, 'users', S.user.uid, 'axes', id), data).catch(e => console.warn(e)); }
    return rec.id;
  },
  async remove(a) {
    ls.set(AK, ls.get(AK, []).filter(x => x.id !== a.id));
    if (S.user) await deleteDoc(doc(db, 'users', S.user.uid, 'axes', a.id)).catch(() => {});
  }
};
function syncLocalAxesUp() {
  if (!S.user) return;
  const cloudIds = new Set(S.cloudAxes.map(a => a.id));
  ls.get(AK, []).forEach(a => { if (!cloudIds.has(a.id)) { const { id, ...data } = a; setDoc(doc(db, 'users', S.user.uid, 'axes', id), data).catch(() => {}); } });
}
const Stations = {
  local() { return ls.get(NK, []).map(n => ({ ...n, src: 'local' })); },
  all() { return [...this.local(), ...S.cloud]; },
  byAxis(axisId) { return this.all().filter(n => n.axisId === axisId).sort((a, b) => (a.year || 9999) - (b.year || 9999) || ts(a) - ts(b)); },
  byId(id) { return this.all().find(n => n.id === id); },
  async save(data, existing) {
    const target = data.privacy === 'private' ? 'local' : 'cloud';
    if (target === 'cloud' && !S.user) throw new Error('signin');
    const now = Date.now();
    const clientAt = existing ? ts(existing) || now : now;
    if (existing && existing.src !== target) await this.remove(existing);
    const ax = Axes.byId(data.axisId);
    const rec = { axisId: data.axisId, axisTitle: ax?.title || '', axisColor: ax?.color || '', domainId: ax?.domainId || '',
      title: data.title, year: data.year ?? null, myStory: data.myStory || '', insight: data.insight || '', tags: (data.tags || []).slice(0, 12), place: data.place || '',
      world: (data.world || []).slice(0, 5).map(w => ({ t: String(w.t || ''), u: String(w.u || '') })),
      sourceUrl: /^https:\/\//.test(data.sourceUrl || '') ? String(data.sourceUrl).slice(0, 500) : '', privacy: data.privacy, clientAt, updAt: now };
    if (target === 'local') {
      const arr = ls.get(NK, []); const id = existing?.src === 'local' ? existing.id : 'l_' + rid();
      const i = arr.findIndex(n => n.id === id); const r = { ...rec, id, createdAt: clientAt };
      if (i >= 0) arr[i] = r; else arr.push(r); ls.set(NK, arr); return id;
    }
    const id = existing?.src === 'cloud' ? existing.id : 'c_' + rid();
    await setDoc(doc(db, 'nodes', id), { ...rec, ownerId: S.user.uid, ownerName: myName() || 'משתתף',
      createdAt: existing?.src === 'cloud' && existing.createdAt ? existing.createdAt : serverTimestamp() });
    return id;
  },
  async remove(n) {
    if (n.src === 'local') ls.set(NK, ls.get(NK, []).filter(x => x.id !== n.id));
    else await deleteDoc(doc(db, 'nodes', n.id));
  }
};

/* ───────── Auth slot ───────── */
function renderAuth() {
  const el = $('#auth-slot');
  if (!S.user) { el.innerHTML = `<button class="btn-google" id="btn-signin">${ic('i-g')}<span class="gl">התחברות עם גוגל</span></button>`; $('#btn-signin').onclick = signIn; return; }
  const nm = myName();
  const av = S.user.photoURL ? `<img src="${esc(S.user.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="ini">${esc((nm || '?')[0])}</span>`;
  el.innerHTML = `<button class="me-chip" id="me-chip" aria-haspopup="true"><span>${esc(nm)}</span>${av}</button>
    <div class="menu-pop" id="me-menu"><div class="mm">${esc(S.user.email || '')}</div>
    <button data-act="rename">שינוי השם שמוצג</button><button data-act="out">התנתקות</button></div>`;
  const menu = $('#me-menu');
  $('#me-chip').onclick = e => { e.stopPropagation(); menu.classList.toggle('on'); };
  document.addEventListener('click', () => menu.classList.remove('on'));
  menu.onclick = async e => {
    const a = e.target.dataset.act; if (!a) return;
    if (a === 'out') { await signOut(auth); toast('התנתקת. תחנות אישיות נשארות במכשיר'); }
    if (a === 'rename') { const v = prompt('איך לקרוא לך?', myName()); if (v && v.trim()) { setProfile({ name: v.trim() }); renderAuth(); rerender(); setDoc(doc(db, 'users', S.user.uid), { name: v.trim(), updatedAt: serverTimestamp() }, { merge: true }).catch(() => {}); } }
  };
}

/* ───────── Router ───────── */
const parse = () => { const [wing = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/'); return { wing: wing || 'portal', rest: rest.map(decodeURIComponent) }; };
let threadAnim = null;
function rerender() { route(true); }
function route(soft = false) {
  const { wing, rest } = parse();
  const w = (wing === 's' || wing === 'u') ? 'horizon' : (['portal', 'studio', 'web', 'horizon', 'constellation'].includes(wing) ? wing : 'portal');
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + w));
  document.querySelectorAll('[data-wing]').forEach(a => a.classList.toggle('on', a.dataset.wing === w));
  if (threadAnim) { cancelAnimationFrame(threadAnim); threadAnim = null; }
  if (w === 'portal') renderHero();
  if (w === 'studio') renderStudio(rest);
  if (w === 'horizon') wing === 's' ? renderPublicStation(rest[0]) : wing === 'u' ? renderPortfolio(rest[0]) : renderWall();
  if (!soft) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => route());
const go = h => { location.hash = h; };

/* ───────── Portal ───────── */
function renderHero() {
  const nm = myName(), card = $('#hero-card');
  if (!nm) {
    card.innerHTML = `<div class="kicker">We · Us · Me · You</div><h1>מפת הצמתים</h1>
      <p class="lead">סיפור החיים שלך כצירים של נושאים, ועל כל ציר תחנות. אודיו, אוכל, אהבה, חלומות: כל פרק נכתב, נחרז על החוט, ומזמין אחרים להצטרף למסע.</p>
      <label class="field-lbl" for="hero-name">איך לקרוא לך?</label>
      <input class="name-in" id="hero-name" autocomplete="given-name" placeholder="השם שלך">
      <button class="btn btn-main btn-full" id="hero-go">להתחיל את המסע</button>
      <div class="hero-note">${ic('i-lock')}<span>אפשר להתחיל בלי להירשם. תחנות שתסמן כאישיות נשארות רק במכשיר שלך.</span></div>`;
    const f = () => { const v = $('#hero-name').value.trim(); if (!v) { toast('נא לכתוב שם'); $('#hero-name').focus(); return; } setProfile({ name: v, createdAt: Date.now() }); go('#/studio'); };
    $('#hero-go').onclick = f; $('#hero-name').onkeydown = e => { if (e.key === 'Enter') f(); };
  } else {
    const na = Axes.all().length, ns = Stations.all().length;
    card.innerHTML = `<div class="kicker">We · Us · Me · You</div><h1>שלום, ${esc(nm)}</h1>
      <p class="lead">${na ? `יש לך ${plural(na, 'ציר', 'צירים')} ו-${plural(ns, 'תחנה', 'תחנות')}. איזה פרק מחכה להיכתב היום?` : 'בוא נפתח את הציר הראשון שלך. על איזה נושא בחיים יש לך הכי הרבה סיפורים?'}</p>
      <div class="hero-row"><a class="btn btn-main" href="#/studio">${na ? 'לחוטים שלי' : 'לפתוח ציר ראשון'}</a><a class="btn btn-soft" href="#/horizon">לקרוא את הקיר</a></div>
      <div class="hero-note">${ic('i-lock')}<span>${S.user ? 'אתה מחובר. תחנות מוגנות ופתוחות נשמרות בחשבון, ואישיות נשארות במכשיר.' : 'כדי לשתף פרקים ולהזמין אחרים, התחבר עם גוגל בפינה העליונה.'}</span></div>`;
  }
  drawHeroThreads();
}
let heroDrawn = false;
function drawHeroThreads() {
  if (heroDrawn) return; heroDrawn = true;
  const svg = $('#hero-threads'); if (!svg) return;
  const cols = ['#d4a13c', '#c0623f', '#6f8a55', '#d4a13c', '#8a68a8'];
  const paths = ['M1180 330 C980 250 820 420 620 330 S320 300 120 360','M1170 360 C1000 470 800 300 600 400 S330 470 100 420','M1190 300 C1030 180 850 300 660 250 S360 210 140 280','M1160 600 C980 540 820 700 600 620 S300 600 80 660','M1175 390 C980 380 860 520 640 470 S360 520 120 500'];
  svg.innerHTML = paths.map((d, i) => `<path id="tp${i}" d="${d}" stroke="${cols[i]}" stroke-width="${i % 2 ? 1.4 : 2}" opacity=".55" stroke-dasharray="2 10"><animate attributeName="stroke-dashoffset" from="0" to="-240" dur="${9 + i * 2}s" repeatCount="indefinite"/></path>` +
    [0, 1].map(k => `<circle r="${5 + (i % 3)}" fill="${cols[i]}" opacity=".9"><animateMotion dur="${14 + i * 3}s" begin="${-k * 7 - i}s" repeatCount="indefinite"><mpath href="#tp${i}"/></animateMotion></circle>`).join('')).join('');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) svg.pauseAnimations?.();
}

/* ───────── Studio ───────── */
const SIL = `<svg viewBox="0 0 400 440" aria-label="האדם במעגל: לחץ על אזור כדי לפתוח תחום"><defs><filter id="vf-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="1.5"/></filter><radialGradient id="vf-parch" cx="50%" cy="46%" r="62%"><stop offset="0" stop-color="#fbf2df"/><stop offset="1" stop-color="#eedab4"/></radialGradient>__GRADS</defs><rect width="400" height="440" rx="18" fill="url(#vf-parch)"/>
<g fill="none" stroke="#6e5034" stroke-linecap="round" stroke-linejoin="round" filter="url(#vf-ink)">
<!-- notes (scribbles like mirror-script) -->
<g stroke-width=".8" opacity=".35">
<path d="M70 26 c6-3 9 2 15 0 s8-3 13 0 7 2 12-1 9 1 14 0 M140 26 c5-2 8 2 13 0 s9-2 14 1 M182 26 c6-3 10 2 16 0 s7-2 12 0 9 1 14-1 M240 26 c5-2 9 2 14 0 s8-2 13 1 7 1 12-1 M298 26 c4-2 8 1 12 0"/>
<path d="M90 40 c6-2 9 2 15 0 s8-3 13 0 M126 40 c5-2 10 2 15 0 s7-2 12 1 9 0 13-1 M196 40 c6-3 9 2 14 0 s8-2 13 0 M244 40 c5-2 9 2 14 0 s9-2 13 1 7 0 12-1"/>
<path d="M80 404 c6-3 9 2 15 0 s8-3 13 0 7 2 12-1 M136 404 c5-2 9 2 14 0 s8-2 13 1 M176 404 c6-3 10 2 16 0 s7-2 12 0 9 1 14-1 M236 404 c5-2 9 2 14 0 s8-2 13 1 7 1 12-1 M296 404 c5-2 8 1 13 0"/>
<path d="M110 418 c6-2 9 2 15 0 s8-3 13 0 M150 418 c5-2 10 2 15 0 s7-2 12 1 M208 418 c6-3 9 2 14 0 s8-2 13 0 9 1 12-1"/>
</g>
<!-- proportion frame -->
<circle cx="200" cy="198" r="178" stroke-width="1.1" opacity=".75"/>
<rect x="58" y="82" width="284" height="284" stroke-width="1.1" opacity=".75"/>
<g stroke-width=".6" opacity=".4">
<path d="M58 117H342M58 130H342M58 224H342M58 295H342M200 82V366"/>
<path d="M93 82v5M129 82v5M164 82v5M236 82v5M271 82v5M307 82v5M93 366v-5M129 366v-5M164 366v-5M236 366v-5M271 366v-5M307 366v-5"/>
</g>
<!-- second pose -->
<g stroke-width="1.05" opacity=".42">
<path d="M166 129 C142 112 112 92 84 74 C78 70 73 71 73 75 C73 79 77 81 82 83 C110 102 140 124 167 145"/>
<path d="M234 129 C258 112 288 92 316 74 C322 70 327 71 327 75 C327 79 323 81 318 83 C290 102 260 124 233 145"/>
<path d="M173 216 C160 252 140 292 116 330 L96 352 C93 356 98 359 103 357 L124 344 C148 306 172 268 197 228"/>
<path d="M227 216 C240 252 260 292 284 330 L304 352 C307 356 302 359 297 357 L276 344 C252 306 228 268 203 228"/>
</g>
<!-- main pose -->
<g stroke-width="1.55">
<path d="M186 99 C185 88 191 82 200 82 C210 82 216 89 214 100 C213 108 208 114 200 115 C192 114 187 108 186 99Z"/>
<path d="M186 96 C183 86 186 78 193 77 C196 73 205 73 208 77 C215 78 218 87 214 96 M189 84 c2-3 5-3 7-1 M199 79 c3-2 6-1 8 2 M207 84 c3 0 5 2 5 5 M186 90 c-3 2-3 6-1 9 M214 90 c3 2 3 6 1 9"/>
<path d="M194 114 L193 124 M206 114 L207 124"/>
<path d="M193 124 C182 125 172 126 164 129 C158 131 155 135 154 141 M207 124 C218 125 228 126 236 129 C242 131 245 135 246 141"/>
<path d="M164 128 C140 126 112 127 74 127 C66 127 61 129 61 131.5 C61 134 66 135.5 72 135 C110 135 138 137 162 144"/>
<path d="M236 128 C260 126 288 127 326 127 C334 127 339 129 339 131.5 C339 134 334 135.5 328 135 C290 135 262 137 238 144"/>
<path d="M160 145 C163 160 168 175 174 189 C177 198 175 207 172 216 M240 145 C237 160 232 175 226 189 C223 198 225 207 228 216"/>
<path d="M172 216 C169 240 174 266 180 292 C179 314 182 338 187 357 L183 362 C182 365 185 366 190 366 L196 366 C199 366 199 363 198 359 L196 350 C195 330 195 310 194 292 C194 270 196 248 199 226"/>
<path d="M228 216 C231 240 226 266 220 292 C221 314 218 338 213 357 L217 362 C218 365 215 366 210 366 L204 366 C201 366 201 363 202 359 L204 350 C205 330 205 310 206 292 C206 270 204 248 201 226"/>
</g>
<g stroke-width=".85" opacity=".72">
<path d="M178 128 C186 132 194 132 199 130 M222 128 C214 132 206 132 201 130"/>
<path d="M172 150 C180 160 191 161 198 155 M228 150 C220 160 209 161 202 155"/>
<path d="M186 172 C191 174 196 174 199 173 M214 172 C209 174 204 174 201 173 M187 186 C192 188 196 188 199 187 M213 186 C208 188 204 188 201 187"/>
<circle cx="200" cy="198" r="1.7"/>
<path d="M200 160 V194"/>
<path d="M182 288 C185 293 190 294 193 290 M218 288 C215 293 210 294 207 290"/>
<path d="M118 128 c2 3 2 5 0 7 M282 128 c-2 3-2 5 0 7"/>
<path d="M167 135 c4 6 4 12 1 18 M233 135 c-4 6-4 12-1 18"/>
<path d="M196 102 c2 1 6 1 8 0"/>
</g>
</g>
<g class="zones">__ZONES</g></svg>`;
const ZONES = {
  mind:  { g:[[200,99,24]],  lab:[226,97,'start'] },
  voice: { g:[[200,121,12]], lab:[156,121,'end'], lead:[[190,121],[160,121]] },
  heart: { g:[[213,156,19]], lab:[250,160,'start'] },
  hands: { g:[[66,131,15],[334,131,15]], lab:[66,156,'middle'], lab2:[334,156,'middle'] },
  gut:   { g:[[200,206,19]], lab:[152,208,'end'] },
  path:  { g:[[200,332,30]], lab:[236,336,'start'] }
};

function studioHead(sub) {
  const nm = myName(), na = Axes.all().length, ns = Stations.all().length;
  return `<div class="page-head"><div><h1>סדנת יצירת הסיפור</h1><div class="latin">The Story Studio</div>
    ${nm ? `<div class="who">${esc(nm)} · ${plural(na, 'ציר', 'צירים')} · ${plural(ns, 'תחנה', 'תחנות')}${S.user ? ` · <a href="#/u/${esc(S.user.uid)}">תיק העבודות הפתוח שלי</a>` : ''}</div>` : ''}</div>
    <div class="hd-acts">${S.user ? `<a class="btn btn-soft btn-sm talk-badge" href="#/studio/talk">שאלות ותגובות${S.talk.filter(t => !t.seen).length ? `<em>${S.talk.filter(t => !t.seen).length}</em>` : ''}</a>` : ''}
    <a class="btn btn-main" href="#/studio/new-axis">${ic('i-plus')}ציר נושא חדש</a></div></div>
    <div class="subtabs"><button class="${sub === 'threads' ? 'on' : ''}" onclick="location.hash='#/studio'">החוטים שלי</button>
    <button class="${sub === 'all' ? 'on' : ''}" onclick="location.hash='#/studio/all'">כל התחנות</button>
    <button class="${sub === 'body' ? 'on' : ''}" onclick="location.hash='#/studio/body'">האדם במעגל</button></div>`;
}
function emptyArt() {
  return `<svg viewBox="0 0 120 60" aria-hidden="true"><path d="M4 34 C30 14 50 50 70 30 S104 22 116 30" fill="none" stroke="#94681a" stroke-width="1.6" stroke-dasharray="2 6" stroke-linecap="round"/><circle cx="30" cy="26" r="6" fill="#6f8a55"/><circle cx="62" cy="36" r="8" fill="#fffaf0" stroke="#c0623f" stroke-width="1.6" stroke-dasharray="3 3"/><circle cx="96" cy="26" r="5" fill="#d4a13c"/></svg>`;
}

function renderStudio(rest) {
  const root = $('#studio-root');
  if (!myName()) {
    root.innerHTML = `<div class="page-head"><div><h1>סדנת יצירת הסיפור</h1><div class="latin">The Story Studio</div></div></div>
      <div class="empty" style="max-width:420px;margin:0 auto">${emptyArt()}<p>לפני שמתחילים, איך לקרוא לך?</p>
      <input class="name-in" id="st-name" placeholder="השם שלך"><button class="btn btn-main btn-full" id="st-go">להתחיל</button>
      <p style="margin-top:14px;font-size:14px">או <a href="#" id="st-g">להתחבר עם גוגל</a></p></div>`;
    const f = () => { const v = $('#st-name').value.trim(); if (!v) return toast('נא לכתוב שם'); setProfile({ name: v, createdAt: Date.now() }); rerender(); };
    $('#st-go').onclick = f; $('#st-name').onkeydown = e => e.key === 'Enter' && f(); $('#st-g').onclick = e => { e.preventDefault(); signIn(); };
    return;
  }
  const [sub, id, extra] = rest;
  if (sub === 'new-axis') return renderAxisForm(root, null, id);
  if (sub === 'edit-axis') return renderAxisForm(root, id);
  if (sub === 'axis') return renderAxis(root, id);
  if (sub === 'station') return renderStation(root, id);
  if (sub === 'new-station') return renderStationForm(root, null, id);
  if (sub === 'edit-station') return renderStationForm(root, id);
  if (sub === 'polish') return renderPolish(root, id);
  if (sub === 'body') return renderBody(root, id);
  if (sub === 'all') return renderAllStations(root);
  if (sub === 'export') return renderExport(root);
  if (sub === 'talk') return renderTalkInbox(root);
  renderThreads(root);
}

/* — Threads view: strands flowing from the head (facing the future) back toward the past — */
const FIGURES = {
  generic: { name: 'דמות כללית', src: 'figure-generic.webp', x: 150, y: 30, w: 270, h: 400, roots: [[212, 95], [186, 180], [178, 260]], dark: true,
    pieces: [[246, 80], [203, 226], [292, 252], [274, 140], [218, 320], [305, 344], [232, 180], [262, 290]] },
  woman:   { name: 'אישה', src: 'figure-woman.webp', x: 185, y: 40, w: 235, h: 340, roots: [[296, 92], [276, 170], [264, 222]] },
  man:     { name: 'גבר', src: 'figure.webp', x: 150, y: 64, w: 270, h: 305, roots: [[226, 112], [190, 168], [180, 214]] }
};
let CURFIG = FIGURES.generic;
const figSvg = f => `<image href="${f.src}" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true"/>`;
function strandPath(i, n, phase, off = 0) {
  // roots run from the back of the head down the back; threads trail behind (to the left), toward the past
  const f = n > 1 ? i / (n - 1) : .35;
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const R = CURFIG.roots; let [x0, y0] = CURFIG.pieces ? CURFIG.pieces[i % CURFIG.pieces.length] : (f < .5 ? lerp(R[0], R[1], f / .5) : lerp(R[1], R[2], (f - .5) / .5));
  y0 += off * 2; x0 -= Math.abs(off) * 2;
  const yEnd = 40 + (n > 1 ? i * (370 / (n - 1)) : 180) + off * 7;
  const x1 = 8, pts = [], curl = i % 3 === 1;
  for (let k = 0; k <= 44; k++) {
    const t = k / 44, x = x0 + (x1 - x0) * t;
    const amp = 3 + 20 * t;
    let y = y0 + (yEnd - y0) * (1 - Math.pow(1 - t, 1.7)) + Math.sin(t * 6.5 + i * 1.7 + phase + off * .9) * amp * (0.35 + 0.65 * t);
    let xx = x;
    if (curl && t > .84) { const u = (t - .84) / .16 * Math.PI * 1.7; xx += Math.sin(u) * 9; y += (1 - Math.cos(u)) * 6; }
    pts.push([xx, Math.max(16, Math.min(426, y))]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let k = 1; k < pts.length - 1; k++) { const [xa, ya] = pts[k], [xb, yb] = pts[k + 1]; d += ` Q${xa.toFixed(1)} ${ya.toFixed(1)} ${((xa + xb) / 2).toFixed(1)} ${((ya + yb) / 2).toFixed(1)}`; }
  return d;
}
const stage = s => (s.insight || '').trim() ? 'gem' : (s.myStory || '').trim() ? 'bead' : 'knot';
function beadSvg(st, color) {
  const k = stage(st);
  if (k === 'gem') return `<g class="gem"><polygon points="0,-10 8,-2 0,11 -8,-2" fill="${color}" stroke="#fff" stroke-width=".9"/><polyline points="-8,-2 8,-2" stroke="rgba(255,255,255,.8)" stroke-width=".8" fill="none"/><polyline points="-3.5,-2 0,-10 3.5,-2 0,11" stroke="rgba(255,255,255,.55)" stroke-width=".6" fill="none"/><circle r="15" fill="${color}" opacity=".12"/></g>`;
  if (k === 'bead') return `<circle r="6.5" fill="url(#th-bead-${color.slice(1)})" stroke="${color}" stroke-width=".6"/>`;
  return `<g><circle r="4" fill="#fbf3e4" stroke="${color}" stroke-width="1.4"/><path d="M-5 -3 L5 3 M-5 3 L5 -3" stroke="${color}" stroke-width=".8" opacity=".6"/></g>`;
}
const PROMPTS = {
  story: ['איפה זה קרה? תאר את המקום כאילו אתה עומד בו עכשיו.','מה שמעת שם? איזה צליל, ריח או מגע עולה כשאתה נזכר?','מי היה שם איתך, ומה הוא אמר או עשה?','כמה היית אז? מה עוד קרה בחיים שלך באותה תקופה?','מה הרגשת ברגע הזה, ומה הרגשת אחר כך?','מה השתנה בך בעקבות זה?','איך התחנה הזו הובילה לתחנה הבאה על הציר?','איזה חפץ, תמונה או משפט נשארו לך מהרגע הזה?'],
  insight: ['מה אתה יודע היום שלא ידעת אז?','איזה דפוס חוזר אתה מזהה בין התחנות על הציר הזה?','מה הסיפור הזה לימד אותך על עצמך?','איזה כוח, כישרון או אהבה נולדו כאן?','אם היית מסכם את הפרק במשפט אחד, מה הוא היה?','מה היית אומר היום לעצמך של אז?']
};
function promptHelper(btn, target, list) {
  let i = Math.floor(Math.random() * list.length);
  btn.onclick = () => { target.textContent = list[i % list.length]; target.classList.add('on'); i++; };
}
function dictate(btn, ta) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { btn.style.display = 'none'; return; }
  let rec = null;
  btn.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'he-IL'; rec.continuous = true; rec.interimResults = false;
    rec.onresult = e => { for (let k = e.resultIndex; k < e.results.length; k++) if (e.results[k].isFinal) ta.value += (ta.value && !/\s$/.test(ta.value) ? ' ' : '') + e.results[k][0].transcript; };
    rec.onend = () => { rec = null; btn.classList.remove('rec'); btn.lastChild.textContent = 'לספר בקול'; };
    rec.onerror = () => toast('ההקלטה לא הצליחה. בדוק הרשאת מיקרופון');
    rec.start(); btn.classList.add('rec'); btn.lastChild.textContent = 'מקליט… לחץ לסיום';
  };
}
/* — World window: what happened in the world that year (Hebrew Wikipedia) — */
const WIKI = 'https://he.wikipedia.org/w/api.php?format=json&origin=*&';
async function worldWindow(el, s, canAttach) {
  if (!s.year) { el.innerHTML = `<p class="ww-empty">הוסף שנה לתחנה כדי לראות מה קרה אז בעולם.</p>`; return; }
  el.innerHTML = `<p class="ww-empty">מחפש מה קרה ב-${s.year}…</p>`;
  const items = [];
  try {
    const r = await fetch(WIKI + 'action=query&prop=extracts&explaintext=1&redirects=1&titles=' + s.year).then(r => r.json());
    const pg = Object.values(r.query?.pages || {})[0]; const tx = pg?.extract || '';
    const sec = (tx.split(/\n==\s*אירועים\s*==\n/)[1] || '').split(/\n==\s[^=]/)[0];
    sec.split('\n').map(l => l.trim()).filter(l => l.length > 25 && !/^=/.test(l)).slice(0, 5)
      .forEach(l => items.push({ t: l, u: 'https://he.wikipedia.org/wiki/' + s.year, k: 'year' }));
  } catch (e) { console.warn(e); }
  const terms = (s.tags && s.tags.length ? s.tags.slice(0, 2) : [String(s.axisTitle || '').replace(/(שלי|^אני ו|לאורך חיי)/g, '').trim()]).filter(Boolean);
  for (const term of terms) {
    try {
      const r = await fetch(WIKI + 'action=query&list=search&srlimit=3&srsearch=' + encodeURIComponent(term + ' ' + s.year)).then(r => r.json());
      (r.query?.search || []).forEach(x => items.push({ t: x.title + ': ' + x.snippet.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').slice(0, 160) + '…', u: 'https://he.wikipedia.org/wiki/' + encodeURIComponent(x.title.replace(/ /g, '_')), k: 'topic' }));
    } catch {}
  }
  if (!items.length) { el.innerHTML = `<p class="ww-empty">לא מצאנו מידע על ${s.year} כרגע.</p>`; return; }
  const att = new Set((s.world || []).map(w => w.u + w.t));
  el.innerHTML = `<ul class="ww">${items.map((it, i) => `<li class="${it.k}"><a href="${esc(it.u)}" target="_blank" rel="noopener">${esc(it.t)}</a>
    ${canAttach ? (att.has(it.u + it.t) ? `<span class="att">צורף</span>` : `<button class="lnk" data-i="${i}">לצרף לפרק</button>`) : ''}</li>`).join('')}</ul><p class="ww-src">מתוך ויקיפדיה העברית</p>`;
  if (canAttach) el.onclick = async e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const it = items[+b.dataset.i]; const world = [...(s.world || []), { t: it.t.slice(0, 300), u: it.u }].slice(-5);
    try { await Stations.save({ ...s, world }, s); toast('צורף לפרק'); } catch { toast('לא הצלחנו לצרף. נסה שוב'); }
  };
}

function renderThreads(root) {
  const axes = Axes.all();
  const profile = getProfile();
  CURFIG = FIGURES[profile.figure] || FIGURES.generic;
  root.innerHTML = studioHead('threads') + (axes.length ? `
    <div class="threads-wrap ${CURFIG.dark ? 'dark' : ''}">
      <div class="fig-pick" role="radiogroup" aria-label="הדמות שלי"><span>הדמות שלי:</span>${Object.entries(FIGURES).map(([k, f]) => `<button type="button" class="chip ${f === CURFIG ? 'on' : ''}" data-fig="${k}">${f.name}</button>`).join('')}</div>
      <svg class="threads" id="threads" viewBox="0 0 420 460" aria-label="החוטים שלי: צירי הנושא נמשכים מהגוף לאחור, אל העבר"></svg>
      <div class="threads-legend"><span><svg viewBox="-6 -6 12 12" width="11"><circle r="4" fill="none" stroke="#94681a" stroke-width="1.4"/></svg>קשר: תחנה שמחכה לסיפור</span><span><svg viewBox="-7 -7 14 14" width="12"><circle r="6" fill="#d4a13c"/></svg>חרוז: סיפור</span><span><svg viewBox="-9 -11 18 23" width="13"><polygon points="0,-10 8,-2 0,11 -8,-2" fill="#c0623f"/></svg>יהלום: תובנה והסיפור שהביא אליה</span><span>ליד הדמות: היום. בקצה החוט: הילדות</span></div>
    </div>
    <div class="axis-list">${axes.map(a => { const st = Stations.byAxis(a.id); const w = st.filter(s => stage(s) !== 'knot').length, g = st.filter(s => stage(s) === 'gem').length;
      return `<a class="axis-row" href="#/studio/axis/${a.id}" style="--ac:${a.color}"><span class="sw"></span><span class="nm">${esc(a.title)}</span><span class="ct">${plural(st.length, 'תחנה', 'תחנות')}${w ? ` · ${plural(w, 'חרוז', 'חרוזים')}` : ''}${g ? ` · ${plural(g, 'יהלום', 'יהלומים')}` : ''}</span>${ic('i-back')}</a>`; }).join('')}</div>
    ${Stations.all().some(x => x.privacy !== 'public') ? `<p class="birth-q"><button class="btn btn-gem btn-sm" id="open-pub">${ic('i-open')}לפתוח את כל התחנות לעולם</button></p>` : ''}
    <p class="birth-q">${profile.birthYear ? `החוטים מתחילים בשנת ${profile.birthYear}. ` : ''}<a href="#" id="by">${profile.birthYear ? 'לשנות' : 'מה שנת הלידה שלך? (כדי למקם תחנות על החוט)'}</a></p>`
    : `<div class="first-thread">
      <svg class="ft-art" viewBox="0 0 420 460" aria-hidden="true"><defs><filter id="ft-glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="6"/></filter></defs>
        <image href="figure-generic.webp" x="150" y="30" width="270" height="400"/>
        <path id="ft-p" d="M246 80 C190 60 150 120 110 110 S40 70 10 120" fill="none" stroke="#d4a13c" stroke-width="2" stroke-dasharray="4 8"><animate attributeName="stroke-dashoffset" from="0" to="-120" dur="6s" repeatCount="indefinite"/></path>
        <circle r="7" fill="#d4a13c"><animateMotion dur="7s" repeatCount="indefinite"><mpath href="#ft-p"/></animateMotion></circle>
        <g transform="translate(246 80)"><circle r="20" fill="#d4a13c" opacity=".45" filter="url(#ft-glow)"><animate attributeName="opacity" values=".25;.7;.25" dur="2.6s" repeatCount="indefinite"/></circle>
        <path d="M-8 -8 h5 a3.5 3.5 0 1 1 7 0 h4 v5 a3.5 3.5 0 1 1 0 7 v4 h-16 z" fill="#d4a13c" stroke="#fff" stroke-width=".7"/></g></svg>
      <div class="ft-card"><h2>החוט הראשון שלך</h2>
        <p>כל אדם הוא פאזל של ההיסטוריה שלו, ומכל חלק נמשך חוט של חוויות אל העבר. מספיק נושא אחד ותחנה אחת כדי להתחיל.</p>
        <label class="flbl" for="ft-axis">על מה החוט?</label>
        <input class="in" id="ft-axis" maxlength="60" placeholder="למשל: האודיו שלי">
        <div class="sugg">${SUGGEST.slice(0, 8).map(([t, d]) => `<button type="button" class="chip" data-t="${esc(t)}" data-d="${d}">${esc(t)}</button>`).join('')}</div>
        <label class="flbl" for="ft-st" style="margin-top:16px">התחנה הראשונה</label>
        <div class="quick-row"><input class="in" id="ft-st" maxlength="160" placeholder="למשל: הפטיפון של ההורים בסלון"><input class="in yr" id="ft-yr" type="number" inputmode="numeric" placeholder="שנה"></div>
        <button class="btn btn-main btn-full" id="ft-go" style="margin-top:16px">למתוח את החוט הראשון</button>
        <a class="ft-more" href="#/studio/new-axis">או לפתוח ציר עם רשימה של ראשי פרקים</a></div></div>`);
  if (!axes.length) {
    let dom0 = '';
    root.querySelector('.ft-card .sugg').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { $('#ft-axis').value = b.dataset.t; dom0 = b.dataset.d; $('#ft-st').focus(); } };
    $('#ft-go').onclick = async () => {
      const t = $('#ft-axis').value.trim(); if (!t) { $('#ft-axis').focus(); return toast('על מה החוט? כתוב נושא או בחר הצעה'); }
      const st = $('#ft-st').value.trim(); if (!st) { $('#ft-st').focus(); return toast('כתוב את התחנה הראשונה, אפילו במילים ספורות'); }
      const aid = await Axes.save({ title: t, color: THREAD_COLORS[0], domainId: dom0 });
      const sid = await Stations.save({ axisId: aid, title: st, year: parseInt($('#ft-yr').value) || null, myStory: '', privacy: 'private' }, null);
      setProfile({ figure: getProfile().figure || 'generic' });
      toast('החוט הראשון נמתח'); rerender(); window.scrollTo(0, 0);
    };
    return;
  }

  root.querySelectorAll('[data-fig]').forEach(b => b.onclick = () => { setProfile({ figure: b.dataset.fig }); rerender(); });
  const op = $('#open-pub'); if (op) op.onclick = () => openAllPublic(op);
  $('#by').onclick = e => { e.preventDefault(); const v = parseInt(prompt('שנת לידה (למשל 1968)', profile.birthYear || '')); if (v > 1900 && v <= THIS_YEAR) { setProfile({ birthYear: v }); rerender(); } };
  const svg = $('#threads');
  const n = axes.length;
  const allSt = Stations.all();
  const minYear = profile.birthYear || Math.min(THIS_YEAR - 40, ...allSt.map(s => s.year || THIS_YEAR)) - 2;
  const span = Math.max(5, THIS_YEAR - minYear);
  const grads = [...new Set(axes.map(a => a.color))].map(c => `<radialGradient id="th-bead-${c.slice(1)}" cx="35%" cy="30%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".8"/></radialGradient>`).join('');
  svg.innerHTML = `<defs><filter id="th-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="1.4"/></filter>
    <filter id="th-glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter><radialGradient id="th-skin" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fbf0dc"/><stop offset="1" stop-color="#ead5ae"/></radialGradient>${grads}</defs>
    <g class="time" font-family="Noto Sans Hebrew" font-size="11" fill="#9a8471" style="direction:ltr"><text x="250" y="452" text-anchor="middle">היום</text><text x="10" y="452" text-anchor="start">${minYear}</text>
    <path d="M250 440 H10" stroke="#c9b597" stroke-dasharray="2 4"/><path d="M16 436 l-6 4 6 4" stroke="#c9b597" fill="none"/></g>
    <g class="dust" fill="#d4a13c">${Array.from({ length: 26 }, (_, k) => `<circle cx="${(10 + (k * 97) % 200).toFixed(0)}" cy="${(30 + (k * 151) % 390).toFixed(0)}" r="${(0.6 + (k % 3) * .5).toFixed(1)}" opacity="${(.25 + (k % 4) * .12).toFixed(2)}"/>`).join('')}</g>
    ${figSvg(CURFIG)}<g id="strands"></g>`;
  const g = $('#strands');
  g.innerHTML = axes.map((a, i) => { const st = Stations.byAxis(a.id);
    const pc = CURFIG.pieces ? CURFIG.pieces[i % CURFIG.pieces.length] : null;
    return `<g class="strand" data-a="${a.id}" style="cursor:pointer">${pc ? `<g class="piece" transform="translate(${pc[0]} ${pc[1]})"><circle r="17" fill="${a.color}" opacity=".35" filter="url(#th-glow)"/><path d="M-7 -7 h4 a3 3 0 1 1 6 0 h4 v4 a3 3 0 1 1 0 6 v4 h-14 z" fill="${a.color}" opacity=".85" stroke="#fff" stroke-width=".6"/></g>` : ''}<path class="s-hit" d="" stroke="transparent" stroke-width="16" fill="none"/>
      <path class="s-line" d="" stroke="${a.color}" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/>
      <path class="s-f1" d="" stroke="${a.color}" stroke-width=".7" fill="none" opacity=".5"/><path class="s-f2" d="" stroke="${a.color}" stroke-width=".55" fill="none" opacity=".35"/>
      ${st.map(s => `<g class="bead" data-s="${s.id}" data-y="${s.year || ''}"><title>${esc(s.title)}${s.year ? ' · ' + s.year : ''}</title>${beadSvg(s, a.color)}</g>`).join('')}
      <text class="s-lab" font-family="Frank Ruhl Libre" font-size="14" font-weight="600" fill="${a.color}" text-anchor="middle" style="direction:ltr;paint-order:stroke" stroke="${CURFIG.dark ? '#0b1020' : '#fbf3e4'}" stroke-width="3">${esc(a.title)}</text></g>`; }).join('');
  const strands = [...g.querySelectorAll('.strand')];
  strands.forEach((el, i) => {
    el.addEventListener('click', e => { const b = e.target.closest('.bead'); go(b ? '#/studio/station/' + b.dataset.s : '#/studio/axis/' + el.dataset.a); });
  });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  const frame = now => {
    const phase = reduce ? 0 : (now - t0) / 2600;
    strands.forEach((el, i) => {
      const d = strandPath(i, n, phase * (0.7 + (i % 4) * .15));
      el.querySelector('.s-line').setAttribute('d', d); el.querySelector('.s-hit').setAttribute('d', d);
      el.querySelector('.s-f1').setAttribute('d', strandPath(i, n, phase * (0.7 + (i % 4) * .15) + .5, 1)); el.querySelector('.s-f2').setAttribute('d', strandPath(i, n, phase * (0.7 + (i % 4) * .15) - .6, -1));
      const p = el.querySelector('.s-line'), L = p.getTotalLength();
      const beads = [...el.querySelectorAll('.bead')];
      beads.forEach((b, k) => {
        const y = +b.dataset.y;
        const rank = 1 - (k + 0.5) / beads.length;                    // stations sorted old→new; old = far end
        const tt = y ? Math.min(1, Math.max(0, (THIS_YEAR - y) / span)) : rank;
        const t = .1 + .86 * (0.2 * tt + 0.8 * rank);
        const pt = p.getPointAtLength(L * t);
        b.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      });
      const lp = p.getPointAtLength(L * .5), lab = el.querySelector('.s-lab');
      lab.setAttribute('x', lp.x.toFixed(1)); lab.setAttribute('y', (lp.y - 9).toFixed(1));
    });
    if (!reduce && location.hash.replace(/^#\/?/, '').split('/')[0] === 'studio') threadAnim = requestAnimationFrame(frame);
  };
  threadAnim = requestAnimationFrame(frame);
}


/* — All stations, across every axis: what is written and what is only a headline — */
function renderAllStations(root) {
  const axes = Axes.all(), all = Stations.all();
  const cnt = k => all.filter(x => stage(x) === k).length;
  const F = S.allFilter || 'all';
  const filters = [['all', 'הכל', all.length], ['knot', 'רק ראש פרק', cnt('knot')], ['bead', 'נכתבו', cnt('bead') + cnt('gem')], ['gem', 'יהלומים', cnt('gem')]];
  const pass = x => F === 'all' || (F === 'bead' ? stage(x) !== 'knot' : stage(x) === F);
  const mk = k => k === 'gem' ? '<svg viewBox="-9 -11 18 23"><polygon points="0,-10 8,-2 0,11 -8,-2" fill="currentColor"/></svg>' : k === 'bead' ? '<span class="bd"></span>' : '';
  root.innerHTML = studioHead('all') + (all.length ? `
    <div class="all-bar"><div class="chips" id="af">${filters.map(([k, n, c]) => `<button class="chip ${F === k ? 'on' : ''}" data-f="${k}">${n} · ${c}</button>`).join('')}</div>
      ${all.some(x => x.privacy !== 'public') ? `<button class="btn btn-gem btn-sm" id="open-pub">${ic('i-open')}לפתוח הכל לעולם</button>` : ''}
      <a class="btn btn-soft btn-sm" href="#/studio/export">שינוי פרטיות וייצוא</a>
      ${cnt('bead') + cnt('gem') ? `<button class="btn btn-soft btn-sm" id="open-all">${ic('i-studio')}${S.openAll ? 'לסגור את החרוזים' : 'לפתוח את כל החרוזים'}</button>` : ''}</div>
    ${axes.map(a => { const st = Stations.byAxis(a.id), shown = st.filter(pass); if (!shown.length) return '';
      const w = st.filter(x => stage(x) !== 'knot').length;
      return `<section class="all-axis" style="--ac:${a.color}"><h2><a href="#/studio/axis/${a.id}"><span class="sw"></span>${esc(a.title)}</a>
        <span class="prog" title="${w} מתוך ${st.length} נכתבו"><span style="width:${st.length ? Math.round(w / st.length * 100) : 0}%"></span></span><span class="pc">${w}/${st.length} נכתבו</span></h2>
        <ol class="line ${S.openAll ? 'open' : ''}" style="--ac:${a.color}">${shown.map(s => { const k = stage(s);
          return `<li class="k-${k}"><span class="mk">${mk(k)}</span><a href="#/studio/station/${esc(s.id)}"><span class="yr">${s.year || '?'}</span><b>${esc(s.title)}</b>
            <span class="m">${k === 'gem' ? 'יהלום: נכתב, עם תובנה' : k === 'bead' ? 'חרוז: נכתב' : 'רק ראש פרק'} · ${ic(priv(s.privacy).icon)}${priv(s.privacy).name}</span>
            ${S.openAll && k !== 'knot' ? `<span class="full">${esc(s.myStory)}</span>${k === 'gem' ? `<span class="ins">💎 ${esc(s.insight)}</span>` : ''}` : ''}</a>
            ${k === 'knot' ? `<a class="write" href="#/studio/edit-station/${esc(s.id)}">לכתוב את הסיפור</a>` : ''}</li>`; }).join('')}</ol></section>`; }).join('') || `<div class="empty"><p>אין תחנות שמתאימות לסינון הזה.</p></div>`}`
    : `<div class="empty">${emptyArt()}<p>עוד אין תחנות. פתח ציר ראשון בלשונית "החוטים שלי".</p></div>`);
  root.querySelectorAll('#af [data-f]').forEach(b => b.onclick = () => { S.allFilter = b.dataset.f; rerender(); });
  const op = $('#open-pub'); if (op) op.onclick = () => openAllPublic(op);
  const oa = $('#open-all'); if (oa) oa.onclick = () => { S.openAll = !S.openAll; rerender(); };
}



/* — One tap: open every station to the world — */
async function openAllPublic(btn) {
  if (!S.user) { toast('כדי לפתוח סיפורים לעולם צריך להתחבר עם גוגל'); return signIn(); }
  const list = Stations.all().filter(x => x.privacy !== 'public');
  if (!list.length) return toast('כל התחנות כבר פתוחות לעולם');
  if (!await confirmDlg('לפתוח הכל לעולם?', `${plural(list.length, 'תחנה תהיה גלויה', 'תחנות יהיו גלויות')} לכל מי שמקבל קישור, ויופיעו בקיר "פתיחה לעולם" ובתיק העבודות שלך, עם השם שלך. אפשר להחזיר כל תחנה ל"אישי" בכל רגע.`, 'לפתוח הכל')) return;
  if (btn) btn.disabled = true;
  let ok = 0, fail = 0;
  for (const x of list) { try { await Stations.save({ ...x, privacy: 'public' }, x); ok++; if (btn) btn.textContent = `פותח… ${ok}/${list.length}`; } catch (e) { console.warn(e); fail++; } }
  toast(fail ? `נפתחו ${ok}, נכשלו ${fail}. נסה שוב` : `${plural(ok, 'תחנה נפתחה', 'תחנות נפתחו')} לעולם`); rerender();
}

/* — Export: choose stories and download them — */
function renderExport(root) {
  const axes = Axes.all();
  const sel = S.exportSel || (S.exportSel = new Set(Stations.all().filter(x => stage(x) !== 'knot').map(x => x.id)));
  const opt = S.exportOpt || (S.exportOpt = { insight: true, meta: true });
  root.innerHTML = `<button class="back" onclick="location.hash='#/studio/all'">${ic('i-back')}לכל התחנות</button>
    <div class="page-head" style="padding-top:8px"><div><h1>בחירת תחנות</h1><div class="who">סמן תחנות, ואז בחר מה לעשות איתן: לשנות מי רואה אותן, או לייצא אותן לקובץ. מה שלא מסומן נשאר כמו שהוא.</div></div></div>
    <div class="exp-tools"><button class="lnk" id="ex-all">לסמן הכל</button><button class="lnk" id="ex-written">רק מה שנכתב</button><button class="lnk" id="ex-none">לנקות הכל</button>
      <label><input type="checkbox" id="ex-ins" ${opt.insight ? 'checked' : ''}> לכלול תובנות</label><label><input type="checkbox" id="ex-meta" ${opt.meta ? 'checked' : ''}> לכלול שנה, מקום ותגיות</label></div>
    <div class="exp-list">${axes.map(a => { const st = Stations.byAxis(a.id); if (!st.length) return '';
      return `<fieldset class="exp-axis" style="--ac:${a.color}"><legend><label><input type="checkbox" data-axis="${a.id}"> <span class="sw"></span>${esc(a.title)}</label></legend>
        ${st.map(x => { const k = stage(x); return `<label class="exp-row ${k}"><input type="checkbox" data-s="${esc(x.id)}" ${sel.has(x.id) ? 'checked' : ''}>
          <span class="yr">${x.year || ''}</span><span class="t">${esc(x.title)}</span><span class="st">${k === 'gem' ? 'יהלום' : k === 'bead' ? 'נכתב' : 'רק ראש פרק'} · ${priv(x.privacy).name}</span></label>`; }).join('')}</fieldset>`; }).join('')}</div>
    <div class="bulk-priv"><b>מי יראה את התחנות המסומנות?</b>
      ${PRIVACY.map(p => `<button class="btn btn-soft btn-sm" data-bp="${p.id}" style="--cd:${p.color}">${ic(p.icon)}${p.name}: ${p.hint}</button>`).join('')}</div>
    <div class="form-acts exp-acts"><b style="width:100%">ייצוא לקובץ</b><span id="ex-count"></span>
      <button class="btn btn-main" id="ex-print">${ic('i-studio')}מסמך לקריאה והדפסה (PDF)</button>
      <button class="btn btn-soft" id="ex-txt">קובץ טקסט</button>
      <button class="btn btn-soft" id="ex-copy">העתקה</button>
      <button class="btn btn-soft" id="ex-json">קובץ גיבוי</button></div>`;
  const paintAxes = () => {
    $('#ex-count').textContent = `${plural(sel.size, 'סיפור נבחר', 'סיפורים נבחרו')}`;
    root.querySelectorAll('[data-axis]').forEach(cb => { const ids = Stations.byAxis(cb.dataset.axis).map(x => x.id); const n = ids.filter(i => sel.has(i)).length; cb.checked = n === ids.length; cb.indeterminate = n > 0 && n < ids.length; });
  };
  root.querySelectorAll('[data-s]').forEach(cb => cb.onchange = () => { cb.checked ? sel.add(cb.dataset.s) : sel.delete(cb.dataset.s); paintAxes(); });
  root.querySelectorAll('[data-axis]').forEach(cb => cb.onchange = () => { Stations.byAxis(cb.dataset.axis).forEach(x => cb.checked ? sel.add(x.id) : sel.delete(x.id)); renderExport(root); });
  const setAll = f => { sel.clear(); Stations.all().filter(f).forEach(x => sel.add(x.id)); renderExport(root); };
  $('#ex-all').onclick = () => setAll(() => true); $('#ex-written').onclick = () => setAll(x => stage(x) !== 'knot'); $('#ex-none').onclick = () => setAll(() => false);
  $('#ex-ins').onchange = e => opt.insight = e.target.checked; $('#ex-meta').onchange = e => opt.meta = e.target.checked;
  paintAxes();
  const chosen = () => axes.map(a => ({ a, st: Stations.byAxis(a.id).filter(x => sel.has(x.id)) })).filter(g => g.st.length);
  const need = () => { if (!sel.size) { toast('לא נבחר אף סיפור'); return false; } return true; };
  const meta = x => [x.year, x.place, (x.tags || []).map(t => '#' + t).join(' ')].filter(Boolean).join(' · ');
  const asText = () => { const L = [`הסיפורים של ${myName()} · WUMY · מפת הצמתים`, ''];
    chosen().forEach(({ a, st }) => { L.push('════ ' + a.title + ' ════', '');
      st.forEach(x => { L.push('✦ ' + x.title); if (opt.meta && meta(x)) L.push(meta(x)); if (x.myStory) L.push('', x.myStory); if (opt.insight && x.insight) L.push('', '💎 ' + x.insight); if (x.sourceUrl) L.push('פורסם במקור: ' + x.sourceUrl); L.push('', ''); }); });
    return L.join('\n'); };
  const download = (name, data, type) => { const u = URL.createObjectURL(new Blob([data], { type })); const el = Object.assign(document.createElement('a'), { href: u, download: name }); document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); };
  const fname = ext => `WUMY ${myName() || ''} ${new Date().toISOString().slice(0, 10)}.${ext}`.replace(/\s+/g, ' ');
  root.querySelectorAll('[data-bp]').forEach(b => b.onclick = async () => {
    if (!need()) return; const pv = b.dataset.bp;
    if (pv !== 'private' && !S.user) { toast('כדי להפוך תחנות לגלויות צריך להתחבר עם גוגל'); return signIn(); }
    const list = Stations.all().filter(x => sel.has(x.id) && x.privacy !== pv);
    if (!list.length) return toast('כל התחנות המסומנות כבר במצב הזה');
    if (pv === 'public' && !await confirmDlg('להפוך לפתוח?', `${plural(list.length, 'תחנה תהיה גלויה', 'תחנות יהיו גלויות')} לכל מי שמקבל קישור, יופיעו בקיר "פתיחה לעולם" ובתיק העבודות שלך, עם השם שלך.`, 'להפוך לפתוח')) return;
    b.disabled = true; let ok = 0, fail = 0;
    for (const x of list) { try { await Stations.save({ ...x, privacy: pv }, x); ok++; } catch (e) { console.warn(e); fail++; } }
    S.exportSel = null; toast(fail ? `עודכנו ${ok}, נכשלו ${fail}. ייתכן שחוקי האבטחה ב-Firebase עוד לא עודכנו` : `${plural(ok, 'תחנה עודכנה', 'תחנות עודכנו')}`); rerender();
  });
  $('#ex-txt').onclick = () => { if (need()) { download(fname('txt'), '﻿' + asText(), 'text/plain;charset=utf-8'); toast('הקובץ ירד'); } };
  $('#ex-copy').onclick = async () => { if (!need()) return; try { await navigator.clipboard.writeText(asText()); toast('הועתק. אפשר להדביק במסמך או בהודעה'); } catch { toast('ההעתקה לא הצליחה'); } };
  $('#ex-json').onclick = () => { if (!need()) return; const g = chosen();
    download(fname('json'), JSON.stringify({ app: 'WUMY', version: 1, exportedAt: new Date().toISOString(), name: myName(), axes: g.map(({ a }) => ({ id: a.id, title: a.title, color: a.color, domainId: a.domainId })),
      stations: g.flatMap(({ st }) => st.map(({ src, ...x }) => ({ ...x, createdAt: ts(x) }))) }, null, 1), 'application/json'); toast('קובץ הגיבוי ירד'); };
  $('#ex-print').onclick = () => { if (!need()) return;
    const body = chosen().map(({ a, st }) => `<section><h2 style="color:${a.color}">${esc(a.title)}</h2>${st.map(x => `<article><h3>${esc(x.title)}</h3>${opt.meta && meta(x) ? `<div class="m">${esc(meta(x))}</div>` : ''}${x.myStory ? `<p>${esc(x.myStory)}</p>` : '<p class="e">(עוד לא נכתב)</p>'}${opt.insight && x.insight ? `<blockquote>💎 ${esc(x.insight)}</blockquote>` : ''}</article>`).join('')}</section>`).join('');
    const w = window.open('', '_blank'); if (!w) return toast('הדפדפן חסם חלון חדש. אפשר לבחור "קובץ טקסט" במקום');
    w.document.write(`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>הסיפורים של ${esc(myName())} · WUMY</title>
      <link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400;500&family=Noto+Sans+Hebrew:wght@400&display=swap" rel="stylesheet">
      <style>body{font-family:'Noto Sans Hebrew',sans-serif;max-width:680px;margin:40px auto;padding:0 24px;color:#3a2a1d;line-height:1.8;font-size:12pt}
      h1,h2,h3{font-family:'Frank Ruhl Libre',serif;font-weight:500}h1{font-size:28pt;margin-bottom:0}.sub{color:#6b5443;margin-bottom:30px}
      h2{font-size:20pt;border-bottom:1px solid #ddd;padding-bottom:6px;margin-top:40px;page-break-after:avoid}h3{font-size:15pt;margin:24px 0 2px;page-break-after:avoid}
      .m{color:#9a8471;font-size:10.5pt}p{white-space:pre-wrap;margin:8px 0}.e{color:#9a8471}article{page-break-inside:avoid}
      blockquote{margin:10px 0;padding:8px 14px;background:#f6efe0;border-radius:8px;font-family:'Frank Ruhl Libre',serif;font-size:13pt}
      .foot{margin-top:50px;color:#9a8471;font-size:10pt;text-align:center}@media print{.no{display:none}}</style></head><body>
      <button class="no" onclick="print()" style="float:left;padding:8px 18px;border-radius:20px;border:1px solid #ccc;background:#fff;cursor:pointer">הדפסה / שמירה כ-PDF</button>
      <h1>הסיפורים של ${esc(myName())}</h1><div class="sub">WUMY · מפת הצמתים · ${new Date().toLocaleDateString('he-IL')}</div>${body}
      <div class="foot">נכתב ב-WUMY · מפת הצמתים · ${SITE}<br>© Bareket Studio</div></body></html>`);
    w.document.close();
  };
}

/* — Body view (Vitruvian figure, axes grouped by domain) — */
function renderBody(root, filter) {
  const axes = Axes.all();
  const counts = Object.fromEntries(DOMAINS.map(d => [d.id, axes.filter(a => a.domainId === d.id).length]));
  const max = Math.max(1, ...Object.values(counts));
  let grads = '', zs = '';
  DOMAINS.forEach(d => {
    const c = counts[d.id], z = ZONES[d.id], op = c ? (.6 + .4 * c / max).toFixed(2) : '.32';
    grads += `<radialGradient id="vf-g-${d.id}"><stop offset="0" stop-color="${d.color}" stop-opacity=".85"/><stop offset=".55" stop-color="${d.color}" stop-opacity=".35"/><stop offset="1" stop-color="${d.color}" stop-opacity="0"/></radialGradient>`;
    const lbl = c ? c + ' · ' + d.name : d.name;
    const txt = ([x, y, a]) => `<text x="${x}" y="${y}" text-anchor="${a}" dominant-baseline="middle" font-family="Frank Ruhl Libre, serif" font-size="15" font-weight="500" fill="${d.deep}" style="direction:ltr">${lbl}</text>`;
    zs += `<g class="zone" data-d="${d.id}" role="button" tabindex="0" aria-label="${d.name}">` +
      z.g.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 1.6}" fill="url(#vf-g-${d.id})" opacity="${filter && filter !== d.id ? .15 : op}"/><circle cx="${x}" cy="${y}" r="${r}" fill="transparent" stroke="${d.color}" stroke-width="${c ? 1.3 : .8}" stroke-dasharray="${c ? '' : '2 3'}" opacity=".8"/>`).join('') +
      (z.lead ? `<path d="M${z.lead[0]} L${z.lead[1]}" stroke="${d.color}" stroke-width=".8"/>` : '') + txt(z.lab) + (z.lab2 ? txt(z.lab2) : '') + `</g>`;
  });
  const sil = SIL.replace('__GRADS', grads).replace('__ZONES', zs);
  const shown = filter ? DOMAINS.filter(d => d.id === filter) : DOMAINS;
  root.innerHTML = studioHead('body') + `<div class="studio-grid"><div class="body-map">${sil}<div class="cap">האדם במעגל: כל ציר שייך לאזור בגוף. לחץ על אזור.</div></div>
    <div>${shown.map(d => { const ax = axes.filter(a => a.domainId === d.id);
      return `<div class="dom-block" style="--dc:${d.color};--dcd:${d.deep}"><h3><span class="dot"></span>${d.name}</h3><p>${d.desc}</p>
      ${ax.length ? ax.map(a => `<a class="axis-row" href="#/studio/axis/${a.id}" style="--ac:${a.color}"><span class="sw"></span><span class="nm">${esc(a.title)}</span><span class="ct">${plural(Stations.byAxis(a.id).length, 'תחנה', 'תחנות')}</span>${ic('i-back')}</a>`).join('')
        : `<a class="add-in" href="#/studio/new-axis//${d.id}">${ic('i-plus')}ציר חדש ב${d.name}</a>`}</div>`; }).join('')}
      ${filter ? `<a class="back" href="#/studio/body">${ic('i-back')}כל האזורים</a>` : ''}</div></div>`;
  root.querySelectorAll('.zone').forEach(z => { z.onclick = () => go('#/studio/body/' + z.dataset.d); z.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); z.onclick(); } }; });
}


/* — Outline: a list of chapter headlines becomes knots on the thread — */
function parseOutline(text) {
  const by = getProfile().birthYear;
  // one chapter per line; also split inline numbering like "1. … 2. …"
  const lines = text.split(/\n+/).flatMap(l => l.split(/\s+(?=\d{1,2}[.)]\s)/));
  return lines.map(l => l.replace(/^\s*(?:[-–•*·]|\d{1,2}[.)])\s*/, '').trim()).filter(Boolean).map(l => {
    let year = null, m = l.match(/(?:^|\D)((?:19|20)\d{2})(?:\D|$)/);
    if (m) { year = +m[1]; l = l.replace(m[1], ''); }
    else if (by && (m = l.match(/(?:בגיל|גיל)\s*(\d{1,2})/))) { year = by + +m[1]; }
    l = l.replace(/[()\[\]]/g, '').replace(/\s*[-–,:]\s*$/, '').replace(/^\s*[-–,:]\s*/, '').replace(/\s{2,}/g, ' ').trim();
    if (!l) return null;
    // keep every word: a long line becomes a short title + the rest as the start of the story
    let title = l, rest = '';
    if (l.length > 90) {
      const cut = l.slice(0, 90).search(/[.!?:;](?=\s|$)[^.!?:;]*$/);
      const at = cut > 15 ? cut + 1 : (l.lastIndexOf(' ', 80) > 20 ? l.lastIndexOf(' ', 80) : 80);
      title = l.slice(0, at).replace(/[.,:;]\s*$/, '').trim(); rest = l.slice(at).trim();
    }
    return { title, year, myStory: rest };
  }).filter(Boolean);
}
async function addOutline(axisId, text) {
  const have = new Set(Stations.byAxis(axisId).map(x => (x.title || '').trim()));
  const items = parseOutline(text).filter(it => !have.has(it.title));
  for (const it of items) await Stations.save({ axisId, title: it.title, year: it.year, myStory: it.myStory || '', privacy: 'private' }, null);
  return items.length;
}
const OUTLINE_HINT = 'כל שורה היא תחנה. אפשר להוסיף שנה או גיל בכל שורה, למשל:\n1975 הפטיפון של ההורים בסלון\nמערכת הסטריאו שחיכתה אחרי מחנה הקיץ (1979)\nבגיל 12, הרדיו הישן שפירקתי\nהטייפ שחיברתי לרמקול של הרדיו\nהחשמלאים ומערכת ההגברה באירועי המושב';


/* — Axis form — */
function renderAxisForm(root, editId) {
  const [, p1, p2] = editId ? [] : parse().rest; // new-axis/<title>/<domain>
  const ex = editId ? Axes.byId(editId) : null;
  const used = Axes.all().map(a => a.color);
  const F = { title: ex?.title || p1 || '', domainId: ex?.domainId || p2 || '', color: ex?.color || THREAD_COLORS.find(c => !used.includes(c)) || THREAD_COLORS[0] };
  root.innerHTML = `<button class="back" onclick="history.back()">${ic('i-back')}חזרה</button>
    <div class="page-head" style="padding-top:8px"><div><h1>${ex ? 'עריכת ציר' : 'ציר נושא חדש'}</h1><div class="who">ציר הוא נושא אחד בחיים שיש לך מה לספר עליו. עליו נקשרות התחנות לפי סדר הזמן.</div></div></div>
    <div class="form">
      <div class="fsec"><label class="flbl" for="a-title">שם הציר</label><div class="fhint">על מה יהיו הסיפורים? אפשר לבחור הצעה או לכתוב משהו משלך.</div>
        <input class="in" id="a-title" maxlength="60" value="${esc(F.title)}" placeholder="למשל: האודיו שלי">
        <div class="sugg">${SUGGEST.map(([t, d]) => `<button type="button" class="chip" data-t="${esc(t)}" data-d="${d}">${esc(t)}</button>`).join('')}</div></div>
      ${ex ? '' : `<div class="fsec"><label class="flbl" for="a-outline">ראשי פרקים</label><div class="fhint">לא חובה. כתוב רשימה, שורה לכל תחנה, והכלי ימתח חוט ויקשור עליו את התחנות לפי השנים. את הסיפורים כותבים אחר כך.</div>
        <textarea class="in" id="a-outline" style="min-height:150px" placeholder="${esc(OUTLINE_HINT)}"></textarea></div>`}
      <div class="fsec"><span class="flbl">צבע החוט</span><div class="colors" id="a-col">${THREAD_COLORS.map(c => `<button type="button" data-v="${c}" style="--c:${c}" aria-label="צבע"></button>`).join('')}</div></div>
      <div class="fsec"><span class="flbl">איפה הנושא הזה יושב בך?</span><div class="fhint">לא חובה. זה ממקם את הציר על "האדם במעגל".</div>
        <div class="chips" id="a-dom">${DOMAINS.map(d => `<button type="button" class="chip" style="--dc:${d.color};--dcd:${d.deep}" data-v="${d.id}"><i></i>${d.name}</button>`).join('')}</div></div>
      <div class="form-acts"><button class="btn btn-main" id="a-save">${ex ? 'שמירה' : 'למתוח את החוט'}</button>
        ${ex ? `<button class="btn btn-danger" id="a-del">מחיקת הציר</button>` : `<button class="btn btn-soft" onclick="history.back()">ביטול</button>`}</div>
    </div>`;
  const paint = () => {
    root.querySelectorAll('#a-col [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === F.color));
    root.querySelectorAll('#a-dom [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === F.domainId));
  };
  $('#a-col').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { F.color = b.dataset.v; paint(); } };
  $('#a-dom').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { F.domainId = F.domainId === b.dataset.v ? '' : b.dataset.v; paint(); } };
  root.querySelector('.sugg').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { $('#a-title').value = b.dataset.t; if (!F.domainId) F.domainId = b.dataset.d; paint(); } };
  paint();
  $('#a-save').onclick = async () => {
    const title = $('#a-title').value.trim(); if (!title) { $('#a-title').focus(); return toast('נא לתת שם לציר'); }
    const btn = $('#a-save'); btn.disabled = true;
    const id = await Axes.save({ ...(ex || {}), title, color: F.color, domainId: F.domainId });
    if (ex) for (const s of Stations.byAxis(ex.id)) if (s.axisTitle !== title || s.axisColor !== F.color) await Stations.save({ ...s }, s).catch(() => {});
    const ol = !ex && $('#a-outline') ? $('#a-outline').value.trim() : '';
    if (ol) { const n = await addOutline(id, ol); toast(`החוט נמתח, ועליו ${plural(n, 'תחנה', 'תחנות')}`); go('#/studio/axis/' + id); return; }
    toast(ex ? 'הציר עודכן' : 'החוט נמתח. עכשיו התחנה הראשונה'); go(ex ? '#/studio/axis/' + id : '#/studio/new-station/' + id);
  };
  if (ex) $('#a-del').onclick = async () => {
    const st = Stations.byAxis(ex.id);
    if (!await confirmDlg('למחוק את הציר?', `"${ex.title}" יימחק${st.length ? ` יחד עם ${plural(st.length, 'תחנה', 'התחנות')} שעליו` : ''}. אי אפשר לבטל את הפעולה.`, 'מחיקה')) return;
    try { for (const s of st) await Stations.remove(s); await Axes.remove(ex); toast('הציר נמחק'); go('#/studio'); } catch { toast('המחיקה נכשלה. נסה שוב'); }
  };
}


/* — Bring in a post written elsewhere (Facebook, Instagram, blog…) — */
function sourceName(u) {
  try { const h = new URL(u).hostname.replace(/^www\.|^m\./, ''); return /facebook|fb\./.test(h) ? 'פייסבוק' : /instagram/.test(h) ? 'אינסטגרם' : /linkedin/.test(h) ? 'לינקדאין' : /x\.com|twitter/.test(h) ? 'X' : h; } catch { return ''; }
}
function sourceLink(s) {
  return s.sourceUrl ? `<a class="src-link" href="${esc(s.sourceUrl)}" target="_blank" rel="noopener">${ic('i-share')}פורסם במקור ב${esc(sourceName(s.sourceUrl))}</a>` : '';
}
function splitPost(text) {
  const t = text.trim(); const first = t.split(/\n/)[0].trim();
  let title = first, rest = t.slice(first.length).trim();
  const se = first.search(/[.!?](?=\s)/);
  if (se > 8 && se < 90) { title = first.slice(0, se).trim(); rest = (first.slice(se + 1).trim() + '\n' + rest).trim(); }
  else if (first.length > 90) {
    const cut = first.slice(0, 90).search(/[.!?:;](?=\s|$)[^.!?:;]*$/);
    const at = cut > 15 ? cut + 1 : (first.lastIndexOf(' ', 80) > 20 ? first.lastIndexOf(' ', 80) : 80);
    title = first.slice(0, at).replace(/[.,:;]\s*$/, '').trim(); rest = (first.slice(at).trim() + '\n' + rest).trim();
  }
  return { title, myStory: rest || t };
}

/* — Axis timeline — */
function renderAxis(root, id) {
  const a = Axes.byId(id);
  if (!a) { root.innerHTML = `<button class="back" onclick="location.hash='#/studio'">${ic('i-back')}לחוטים שלי</button><div class="empty"><p>${S.user && !S.cloudReady ? 'טוען…' : 'הציר לא נמצא.'}</p></div>`; return; }
  const st = Stations.byAxis(id), d = dom(a.domainId);
  const mk = k => k === 'gem' ? '<svg viewBox="-9 -11 18 23"><polygon points="0,-10 8,-2 0,11 -8,-2" fill="currentColor"/></svg>' : k === 'bead' ? '<span class="bd"></span>' : '';
  root.innerHTML = `<button class="back" onclick="location.hash='#/studio'">${ic('i-back')}לחוטים שלי</button>
    <div class="dom-hero" style="--dcd:${a.color}"><h1>${esc(a.title)}</h1>
      <p>${d ? `ציר ב${d.name} · ` : ''}${plural(st.length, 'תחנה', 'תחנות')} על החוט</p>
      <div class="acts">${st.some(x => stage(x) !== 'knot') ? `<button class="btn btn-main btn-sm" id="open-all">${ic('i-studio')}${S.openAll ? 'לסגור את החרוזים' : 'לפתוח את כל החרוזים'}</button>` : ''}<a class="btn btn-soft btn-sm" href="#/studio/edit-axis/${a.id}">עריכת הציר</a></div></div>
    <form class="quick" id="quick"><span class="flbl">לקשור תחנה חדשה לחוט</span><div class="fhint">רושמים עכשיו כותרת ושנה, ואת הסיפור כותבים מתי שבא.</div>
      <div class="quick-row"><input class="in" id="q-title" maxlength="160" placeholder="למשל: הפטיפון של ההורים בסלון"><input class="in yr" id="q-year" type="number" inputmode="numeric" placeholder="שנה"><button class="btn btn-main" type="submit">${ic('i-plus')}לקשור</button></div>
      <details class="outline"><summary>או לכתוב רשימה של ראשי פרקים</summary>
        <textarea class="in" id="q-outline" style="min-height:150px;margin-top:10px" placeholder="${esc(OUTLINE_HINT)}"></textarea>
        <button class="btn btn-main btn-sm" type="button" id="q-ol" style="margin-top:10px">למתוח את החוט</button></details>
      <details class="outline"><summary>או להביא פוסט שכבר כתבתי (פייסבוק, אינסטגרם…)</summary>
        <div class="fhint" style="margin-top:10px">פתח את הפוסט, העתק את הטקסט שלו והדבק כאן. אפשר להוסיף גם את הקישור, והתחנה תציין שהסיפור פורסם שם במקור.</div>
        <input class="in" id="p-url" type="url" inputmode="url" placeholder="קישור לפוסט (לא חובה)" style="margin-bottom:8px">
        <textarea class="in" id="p-text" style="min-height:150px" placeholder="הטקסט של הפוסט"></textarea>
        <div class="quick-row" style="margin-top:8px"><input class="in yr" id="p-year" type="number" inputmode="numeric" placeholder="שנה"><button class="btn btn-main btn-sm" type="button" id="p-go">להפוך לחרוז על החוט</button></div></details></form>
    ${st.length ? `<ol class="line ${S.openAll ? 'open' : ''}" style="--ac:${a.color}">${st.map(s => { const k = stage(s), p = priv(s.privacy);
      return `<li class="k-${k}"><span class="mk">${mk(k)}</span>
        <a href="#/studio/station/${esc(s.id)}"><span class="yr">${s.year || '?'}</span><b>${esc(s.title)}</b>
        <span class="m">${k === 'gem' ? 'יהלום: תובנה' : k === 'bead' ? 'חרוז: סיפור' : 'מחכה לסיפור'} · ${ic(p.icon)}${p.name}</span>
        ${S.openAll ? (k !== 'knot' ? `<span class="full">${esc(s.myStory)}</span>` : '') + (k === 'gem' ? `<span class="ins">💎 ${esc(s.insight)}</span>` : '')
          : k === 'gem' ? `<span class="ins">${esc(s.insight)}</span>` : k === 'bead' ? `<span class="x">${esc(s.myStory)}</span>` : ''}</a>
        ${k === 'knot' ? `<a class="write" href="#/studio/edit-station/${esc(s.id)}">לכתוב את הסיפור</a>` : k === 'bead' ? `<a class="write" href="#/studio/polish/${esc(s.id)}">לטש ליהלום</a>` : ''}</li>`; }).join('')}</ol>`
      : `<div class="empty">${emptyArt()}<p>הציר עוד ריק. מה התחנה הכי מוקדמת שאתה זוכר בנושא הזה?</p></div>`}`;
  const oa = $('#open-all'); if (oa) oa.onclick = () => { S.openAll = !S.openAll; rerender(); };
  $('#quick').onsubmit = async e => {
    e.preventDefault(); const t = $('#q-title').value.trim(); if (!t) { $('#q-title').focus(); return toast('נא לכתוב כותרת לתחנה'); }
    await Stations.save({ axisId: id, title: t, year: parseInt($('#q-year').value) || null, myStory: '', privacy: 'private' }, null);
    toast('תחנה חדשה נקשרה לחוט'); rerender(); setTimeout(() => $('#q-title')?.focus(), 50);
  };
  $('#q-ol').onclick = async () => {
    const t = $('#q-outline').value.trim(); if (!t) { $('#q-outline').focus(); return toast('כתוב רשימה, שורה לכל תחנה'); }
    const n = await addOutline(id, t); toast(`${plural(n, 'תחנה נקשרה', 'תחנות נקשרו')} לחוט`); rerender();
  };
  $('#p-go').onclick = async () => {
    const t = $('#p-text').value.trim(); if (!t) { $('#p-text').focus(); return toast('הדבק את הטקסט של הפוסט'); }
    const u = $('#p-url').value.trim(); const sp = splitPost(t);
    const nid = await Stations.save({ axisId: id, ...sp, year: parseInt($('#p-year').value) || null, sourceUrl: u, privacy: 'private' }, null);
    toast('הפוסט נקשר לחוט כחרוז'); go('#/studio/station/' + nid);
  };
}


/* — Gemini bridge: copy an interviewer prompt, paste back a structured block — */
function geminiPrompt(s, a) {
  const st = Stations.byAxis(s.axisId || a?.id), i = st.findIndex(x => x.id === s.id);
  const prev = i > 0 ? st[i - 1] : null, next = i >= 0 ? st[i + 1] : null;
  return `אתה מראיין ועורך סיפורי חיים בעברית. אתה עוזר לי לכתוב פרק אחד במסע שלי בכלי WUMY · מפת הצמתים.

ההקשר:
- ציר הנושא: "${a?.title || s.axisTitle}"
- התחנה: "${s.title || ''}"${s.year ? `\n- שנה: ${s.year}` : ''}${s.place ? `\n- מקום: ${s.place}` : ''}${prev ? `\n- התחנה הקודמת על הציר: "${prev.title}"${prev.year ? ` (${prev.year})` : ''}` : ''}${next ? `\n- התחנה הבאה על הציר: "${next.title}"${next.year ? ` (${next.year})` : ''}` : ''}${(s.myStory || '').trim() ? `\n- מה שכבר כתבתי:\n"""${s.myStory.trim()}"""` : ''}

איך לעבוד:
1. ראיין אותי. שאל שאלה אחת בכל פעם וחכה לתשובה. 5 עד 8 שאלות: איפה זה קרה, מה ראיתי ושמעתי, מי היה שם, מה הרגשתי, מה השתנה בי, ואיך זה הוביל לתחנה הבאה.
2. שמור על הקול שלי ועל המילים שלי. אל תמציא עובדות, שמות או פרטים שלא אמרתי. אם חסר משהו, תשאל.
3. כשנסיים, שזור את התשובות לסיפור קריא בגוף ראשון, באורך 120 עד 400 מילים, בעברית פשוטה וחמה, בלי מליצות.
4. אם עלתה תובנה (מה אני מבין היום מהסיפור הזה), נסח אותה במשפט או שניים, במילים שלי. אם לא עלתה, השאר את השורה ריקה.
5. בסוף החזר את התוצאה בדיוק בתבנית הזו, בתוך בלוק קוד אחד, כדי שאוכל להעתיק אותה לכלי:

###WUMY###
כותרת: 
שנה: 
מקום: 
תגיות: 
סיפור:

תובנה: 
###סוף###

בשורת התגיות כתוב 3 עד 6 מילים שמתארות במה הסיפור נוגע, מופרדות בפסיקים.
התחל עכשיו בשאלה הראשונה.`;
}
function parseGemini(text) {
  const m = text.match(/###\s*WUMY\s*###([\s\S]*?)(?:###\s*סוף\s*###|$)/);
  if (!m) return null;
  const body = m[1].replace(/```/g, '').trim();
  const get = k => { const r = body.match(new RegExp('^\\s*' + k + '\\s*:\\s*(.*)$', 'm')); return r ? r[1].trim() : ''; };
  const story = (body.match(/^\s*סיפור\s*:\s*([\s\S]*?)(?=^\s*תובנה\s*:|$(?![\s\S]))/m) || [])[1] || '';
  const ins = (body.match(/^\s*תובנה\s*:\s*([\s\S]*)$/m) || [])[1] || '';
  const year = parseInt(get('שנה')) || null;
  return { title: get('כותרת'), year, place: get('מקום'), tags: get('תגיות').split(/[,،]/).map(t => t.trim().replace(/^#/, '')).filter(Boolean).slice(0, 12),
    myStory: story.trim(), insight: ins.trim() };
}
function geminiPanel(s, a, onApply) {
  return {
    html: `<details class="gem-bridge"><summary>${ic('i-spark')}לכתוב עם גימיני</summary>
      <ol class="gb-steps">
        <li><b>מעתיקים את ההנחיה ופותחים את גימיני.</b> גימיני ישמש כמראיין, ישאל שאלות אחת-אחת וישזור את התשובות לסיפור.<br>
          <button type="button" class="btn btn-soft btn-sm" id="gb-copy">${ic('i-share')}להעתיק הנחיה ולפתוח את גימיני</button></li>
        <li><b>בסוף השיחה גימיני יחזיר בלוק שמתחיל ב-###WUMY###.</b> מעתיקים אותו (ואפשר גם לשמור כקובץ) ומדביקים כאן:
          <textarea class="in" id="gb-in" style="min-height:120px;margin-top:8px" placeholder="###WUMY###&#10;כותרת: …&#10;…&#10;###סוף###"></textarea>
          <button type="button" class="btn btn-main btn-sm" id="gb-apply" style="margin-top:8px">למלא מהבלוק</button></li>
      </ol></details>`,
    bind() {
      $('#gb-copy').onclick = async () => {
        const txt = geminiPrompt(s, a);
        try { await navigator.clipboard.writeText(txt); toast('ההנחיה הועתקה. הדבק אותה בגימיני'); } catch { prompt('העתק את ההנחיה:', txt); }
        window.open('https://gemini.google.com/app', '_blank', 'noopener');
      };
      $('#gb-apply').onclick = () => {
        const r = parseGemini($('#gb-in').value);
        if (!r || !r.myStory) return toast('לא מצאתי בלוק ###WUMY### עם סיפור. בדוק שהעתקת את כולו');
        onApply(r);
      };
    }
  };
}


/* — Questions & comments on stations ("talk") — */
const talkWhen = t => { const ms = t.createdAt?.toMillis?.(); return ms ? new Date(ms).toLocaleDateString('he-IL') : ''; };
function talkItem(t, owner) {
  return `<div class="talk-item ${t.kind === 'q' ? 'q' : 'c'} ${t.hidden ? 'hid' : ''}" data-t="${esc(t.id)}">
    <div class="th"><b>${esc(t.name)}</b><span>${t.kind === 'q' ? 'שאלה' : 'תגובה'} · ${talkWhen(t)}${owner && !t.seen ? ' · <em>חדש</em>' : ''}${t.hidden ? ' · מוסתר' : ''}</span></div>
    <div class="tx">${esc(t.text)}</div>
    ${t.reply ? `<div class="rp"><b>${esc(t.ownerName || 'תשובה')}:</b> ${esc(t.reply)}</div>` : ''}
    ${owner ? `<div class="ta"><textarea class="in" rows="2" placeholder="${t.reply ? 'עריכת התשובה' : 'לכתוב תשובה'}">${esc(t.reply || '')}</textarea>
      <div class="tb"><button class="btn btn-main btn-sm" data-act="reply">${t.reply ? 'לעדכן תשובה' : 'לפרסם תשובה'}</button>
      <button class="lnk" data-act="hide">${t.hidden ? 'להציג' : 'להסתיר'}</button><button class="lnk" data-act="del">מחיקה</button></div></div>` : ''}</div>`;
}
function bindOwnerTalk(root) {
  root.querySelectorAll('.talk-item').forEach(el => {
    const id = el.dataset.t, t = S.talk.find(x => x.id === id); if (!t) return;
    el.onclick = async e => {
      const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
      try {
        if (a === 'reply') { const r = el.querySelector('textarea').value.trim(); if (!r) return toast('כתוב תשובה'); await updateDoc(doc(db, 'talk', id), { reply: r.slice(0, 2000), repliedAt: serverTimestamp(), seen: true }); toast('התשובה פורסמה מתחת לפרק'); }
        if (a === 'hide') { await updateDoc(doc(db, 'talk', id), { hidden: !t.hidden, seen: true }); toast(t.hidden ? 'מוצג שוב' : 'הוסתר מהקוראים'); }
        if (a === 'del') { if (!await confirmDlg('למחוק?', 'השאלה או התגובה יימחקו לצמיתות.', 'מחיקה')) return; await deleteDoc(doc(db, 'talk', id)); toast('נמחק'); }
      } catch (err) { console.warn(err); toast('הפעולה נכשלה. ייתכן שחוקי האבטחה עוד לא עודכנו'); }
    };
  });
}
function markSeen(list) { list.filter(t => !t.seen).forEach(t => updateDoc(doc(db, 'talk', t.id), { seen: true }).catch(() => {})); }
function renderTalkInbox(root) {
  const list = S.talk;
  const groups = {}; list.forEach(t => (groups[t.nodeId] ||= { title: t.nodeTitle, items: [] }).items.push(t));
  root.innerHTML = `<button class="back" onclick="location.hash='#/studio'">${ic('i-back')}לסדנה</button>
    <div class="page-head" style="padding-top:8px"><div><h1>שאלות ותגובות</h1><div class="who">מה שקוראים כתבו מתחת לפרקים הפתוחים שלך. תשובה שתפרסם תופיע מתחת לפרק.</div></div></div>
    ${!S.user ? `<div class="empty"><p>כדי לראות שאלות ותגובות צריך להתחבר עם גוגל.</p></div>` : !list.length ? `<div class="empty">${emptyArt()}<p>עוד אין שאלות או תגובות. כשתשתף פרק, הקוראים יוכלו לכתוב לך מתחתיו.</p></div>`
      : Object.entries(groups).map(([nid, g]) => `<section class="talk-group"><h2><a href="#/studio/station/${esc(nid)}">${esc(g.title || 'תחנה')}</a></h2>${g.items.map(t => talkItem(t, true)).join('')}</section>`).join('')}`;
  bindOwnerTalk(root); setTimeout(() => markSeen(list), 1500);
}
function publicTalk(el, s) {
  el.innerHTML = `<h3>שאלות ותגובות</h3><div id="talk-list"><p class="ww-empty">טוען…</p></div>
    <div class="talk-form"><div class="chips" id="tk-kind"><button class="chip on" data-k="q">לשאול את ${esc(s.ownerName || 'הכותב/ת')}</button><button class="chip" data-k="c">להגיב</button></div>
      <input class="in" id="tk-name" maxlength="60" placeholder="השם שלך" value="${esc(myName())}">
      <textarea class="in" id="tk-text" maxlength="1500" rows="3" placeholder="מה תרצה לשאול על התחנה הזו?"></textarea>
      <button class="btn btn-main btn-sm" id="tk-send">לשלוח</button>
      <p class="ww-empty">השאלה או התגובה יופיעו כאן, ו${esc(s.ownerName || 'הכותב/ת')} יוכל/תוכל לענות.</p></div>`;
  let kind = 'q';
  el.querySelector('#tk-kind').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; el.querySelectorAll('#tk-kind .chip').forEach(x => x.classList.toggle('on', x === b)); el.querySelector('#tk-text').placeholder = kind === 'q' ? 'מה תרצה לשאול על התחנה הזו?' : 'מה עורר בך הסיפור? אולי יש לך תחנה דומה?'; };
  const un = onSnapshot(query(collection(db, 'talk'), where('nodeId', '==', s.id), where('hidden', '==', false)), snap => {
    const box = document.getElementById('talk-list'); if (!box) return un();
    const list = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
    box.innerHTML = list.length ? list.map(t => talkItem({ ...t, ownerName: s.ownerName }, false)).join('') : `<p class="ww-empty">עוד אין שאלות. אפשר להיות הראשון.</p>`;
  }, e => { console.warn(e); const box = document.getElementById('talk-list'); if (box) box.innerHTML = ''; });
  el.querySelector('#tk-send').onclick = async () => {
    const name = el.querySelector('#tk-name').value.trim(), text = el.querySelector('#tk-text').value.trim();
    if (!name) { el.querySelector('#tk-name').focus(); return toast('נא לכתוב שם'); }
    if (!text) { el.querySelector('#tk-text').focus(); return toast('נא לכתוב משהו'); }
    const btn = el.querySelector('#tk-send'); btn.disabled = true;
    try {
      await addDoc(collection(db, 'talk'), { nodeId: s.id, nodeTitle: String(s.title || '').slice(0, 200), ownerId: s.ownerId, ownerName: s.ownerName || '', kind, name: name.slice(0, 60), text: text.slice(0, 1500),
        askerId: S.user ? S.user.uid : null, reply: '', hidden: false, seen: false, createdAt: serverTimestamp() });
      el.querySelector('#tk-text').value = ''; toast(kind === 'q' ? 'השאלה נשלחה' : 'התגובה נשלחה');
    } catch (e) { console.warn(e); toast('השליחה נכשלה. נסה שוב'); }
    btn.disabled = false;
  };
}

/* — Station page — */
function shareText(s, url) {
  const ex = (s.myStory || '').trim(); const short = ex.length > 320 ? ex.slice(0, 320).replace(/\s+\S*$/, '') + '…' : ex;
  return `תחנה במסע שלי, בציר "${s.axisTitle}"${s.year ? ` · ${s.year}` : ''}\n\n✦ ${s.title}\n\n${short}${(s.insight || '').trim() ? `\n\n💎 מה הבנתי: ${s.insight.trim()}` : ''}\n\n———\nאת הסיפורים שלי אני כותב ב-WUMY · מפת הצמתים: כלי שבו כל אחד פורש את החיים שלו כצירים של נושאים (אודיו, אוכל, אהבה, חלומות…), ועל כל ציר תחנות. כל פרק הוא הזמנה.\nומה התחנות שלך בציר "${s.axisTitle}"? לקריאת הפרק המלא ולפתיחת ציר משלך:\n${url}`;
}

const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
async function doShare(s) {
  const url = `${SITE}#/s/${s.id}`, text = shareText(s, url), enc = encodeURIComponent(text);
  const copy = async (msg) => { try { await navigator.clipboard.writeText(text); toast(msg || 'הפוסט הועתק'); return true; } catch { prompt('העתק את הפוסט:', text); return false; } };
  const opts = [
    ['wa', 'וואטסאפ', isMobile() ? `https://wa.me/?text=${enc}` : `https://web.whatsapp.com/send?text=${enc}`],
    ['fb', 'פייסבוק', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
    ['tg', 'טלגרם', `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text.replace(url, '').trim())}`],
    ['mail', 'מייל', `mailto:?subject=${encodeURIComponent(s.title)}&body=${enc}`]
  ];
  let d = document.getElementById('share-dlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'share-dlg'; document.body.appendChild(d); }
  d.innerHTML = `<h3>יצא לפוסט</h3><p>לאן לשלוח את "${esc(s.title)}"?</p>
    <div class="share-grid">${opts.map(([k, n]) => `<button class="btn btn-soft" data-k="${k}">${n}</button>`).join('')}
      <button class="btn btn-soft" data-k="copy">העתקת הטקסט</button>${isMobile() && navigator.share ? '<button class="btn btn-soft" data-k="sys">עוד אפשרויות…</button>' : ''}</div>
    <p class="share-note">בפייסבוק נפתח רק הקישור, לכן הטקסט מועתק אוטומטית: הדבק אותו בתיבת הפוסט.</p>
    <div class="acts"><button class="btn btn-soft btn-sm" data-k="close">סגירה</button></div>`;
  d.onclick = async e => {
    if (e.target === d) return d.close();
    const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return;
    if (k === 'close') return d.close();
    if (k === 'copy') { await copy('הפוסט הועתק. אפשר להדביק בכל מקום'); return d.close(); }
    if (k === 'sys') { try { await navigator.share({ title: s.title, text }); } catch {} return d.close(); }
    const o = opts.find(x => x[0] === k);
    if (k === 'fb') await copy('הטקסט הועתק. הדבק אותו בפוסט שנפתח בפייסבוק');
    if (k === 'mail') location.href = o[2]; else window.open(o[2], '_blank', 'noopener');
    d.close();
  };
  d.showModal();
}
function metaLine(s) {
  return `${s.place ? `<span class="plc">${esc(s.place)}</span>` : ''}${(s.tags || []).map(t => `<span class="tg">#${esc(t)}</span>`).join('')}`;
}
function worldAttached(s) {
  return (s.world || []).length ? `<div class="wa"><div class="story-lbl">ומה קרה אז בעולם</div><ul>${s.world.map(w => `<li><a href="${esc(w.u)}" target="_blank" rel="noopener">${esc(w.t)}</a></li>`).join('')}</ul></div>` : '';
}
function renderStation(root, id) {
  const s = Stations.byId(id);
  if (!s) {
    root.innerHTML = `<button class="back" onclick="history.back()">${ic('i-back')}חזרה</button><div class="empty"><p>טוען…</p></div>`;
    if (S.fbOk && /^c_/.test(id)) getDoc(doc(db, 'nodes', id)).then(snap => {
      if (parse().rest[1] !== id) return;
      if (!snap.exists()) { root.querySelector('.empty p').textContent = 'התחנה לא נמצאה. אולי היא נמחקה.'; return; }
      const d = snap.data();
      if (S.user && d.ownerId === S.user.uid) { S.cloud = [...S.cloud.filter(x => x.id !== id), { ...d, id, src: 'cloud' }]; rerender(); }
      else go('#/s/' + id);                                     // someone else's story: show the reader view
    }).catch(() => { root.querySelector('.empty p').textContent = S.user ? 'אין גישה לתחנה הזו.' : 'התחנה שמורה בחשבון. התחבר עם גוגל כדי לפתוח אותה.'; });
    else setTimeout(() => { if (!Stations.byId(id) && parse().rest[1] === id) root.querySelector('.empty p').textContent = 'התחנה לא נמצאה במכשיר הזה. תחנות "אישיות" נשמרות רק במכשיר שבו נכתבו.'; }, 2500);
    return;
  }
  const a = Axes.byId(s.axisId), p = priv(s.privacy), k = stage(s);
  const st = Stations.byAxis(s.axisId), i = st.findIndex(x => x.id === s.id), prev = st[i - 1], next = st[i + 1];
  root.innerHTML = `<button class="back" onclick="location.hash='#/studio/axis/${s.axisId}'">${ic('i-back')}לציר ${esc(a?.title || s.axisTitle)}</button>
    <article class="sheet" style="--dc:${a?.color || s.axisColor}">
      <div class="tag"><i></i>${esc(a?.title || s.axisTitle)} · תחנה ${i + 1} מתוך ${st.length}${s.year ? ' · ' + esc(s.year) : ''} · ${ic(p.icon)}${p.name}</div>
      <h1>${esc(s.title)}</h1><div class="meta">${metaLine(s)}${sourceLink(s)}</div>
      ${k !== 'knot' ? `<div class="story">${esc(s.myStory)}</div>` : `<div class="empty" style="padding:20px 0"><p>הסיפור עוד לא נכתב. מה קרה שם? מה זה עשה בך? איך זה הוביל לתחנה הבאה?</p><a class="btn btn-main" href="#/studio/edit-station/${esc(s.id)}">לכתוב את הסיפור</a></div>`}
      ${k === 'gem' ? `<div class="insight"><svg viewBox="-9 -11 18 23" aria-hidden="true"><polygon points="0,-10 8,-2 0,11 -8,-2" fill="currentColor"/></svg><div><div class="story-lbl">התובנה</div>${esc(s.insight)}</div></div>` : ''}
      ${worldAttached(s)}
      <div class="quickpriv"><span>מי רואה את הסיפור?</span>${PRIVACY.map(pp => `<button class="chip ${s.privacy === pp.id ? 'on' : ''}" data-qp="${pp.id}" style="--cd:${pp.color}">${ic(pp.icon)}${pp.name}</button>`).join('')}
        ${s.privacy === 'public' ? `<a class="lnk" href="#/s/${esc(s.id)}">${ic('i-open')}לראות כמו הקוראים</a><button class="lnk" id="cplink">${ic('i-share')}העתקת הקישור לחברים</button>` : ''}</div>
      <div class="acts">
        ${k === 'bead' ? `<a class="btn btn-gem btn-sm" href="#/studio/polish/${esc(s.id)}">${ic('i-gem')}לטש ליהלום</a>` : ''}
        ${k !== 'knot' ? `<button class="btn btn-main btn-sm" id="share">${ic('i-share')}יצא לפוסט</button>` : ''}
        ${k !== 'knot' ? `<a class="btn btn-soft btn-sm" href="#/studio/edit-station/${esc(s.id)}">עריכה</a>` : ''}
        ${k === 'gem' ? `<a class="btn btn-soft btn-sm" href="#/studio/polish/${esc(s.id)}">ליטוש התובנה</a>` : ''}
        <button class="btn btn-danger btn-sm" id="del">מחיקה</button></div>
      ${(() => { const tl = S.talk.filter(t => t.nodeId === s.id); return tl.length ? `<div class="talk own"><h3>שאלות ותגובות מקוראים</h3>${tl.map(t => talkItem(t, true)).join('')}</div>` : ''; })()}
      <details class="world" ${s.year ? '' : ''}><summary>${ic('i-horizon')}חלון לעולם: מה קרה ${s.year ? 'ב-' + esc(s.year) : 'אז'}?</summary><div id="ww"></div></details>
      <nav class="stnav">${prev ? `<a href="#/studio/station/${esc(prev.id)}">${ic('i-back')}${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#/studio/station/${esc(next.id)}" class="nx">${esc(next.title)}${ic('i-back')}</a>` : ''}</nav>
    </article>`;
  bindOwnerTalk(root); { const tl = S.talk.filter(t => t.nodeId === s.id && !t.seen); if (tl.length) setTimeout(() => markSeen(tl), 1500); }
  const det = root.querySelector('details.world'); let loaded = false;
  det.addEventListener('toggle', () => { if (det.open && !loaded) { loaded = true; worldWindow($('#ww'), s, true); } });
  root.querySelectorAll('[data-qp]').forEach(b => b.onclick = async () => {
    const pv = b.dataset.qp; if (pv === s.privacy) return;
    if (pv !== 'private' && !S.user) { toast('כדי לפתוח את הסיפור לאחרים צריך להתחבר עם גוגל'); return signIn(); }
    if (pv === 'public' && !await confirmDlg('לפתוח את הסיפור לעולם?', 'הסיפור יהיה גלוי לכל מי שמקבל את הקישור, ויופיע בקיר "פתיחה לעולם" ובתיק העבודות שלך, עם השם שלך.', 'לפתוח לעולם')) return;
    try { const nid = await Stations.save({ ...s, privacy: pv }, s); toast(pv === 'public' ? 'הסיפור פתוח לעולם' : 'עודכן'); go('#/studio/station/' + nid); if (nid === s.id) rerender(); }
    catch (e) { console.warn(e); toast('השמירה נכשלה. נסה שוב'); }
  });
  const cl = $('#cplink'); if (cl) cl.onclick = async () => { try { await navigator.clipboard.writeText(`${SITE}#/s/${s.id}`); toast('הקישור הועתק. אפשר לשלוח לחברים'); } catch { prompt('הקישור:', `${SITE}#/s/${s.id}`); } };
  $('#del').onclick = async () => {
    if (!await confirmDlg('למחוק את התחנה?', `"${s.title}" תימחק לצמיתות, כולל הסיפור והתובנה. אי אפשר לבטל את הפעולה.`, 'מחיקה')) return;
    try { await Stations.remove(s); toast('התחנה נמחקה'); go('#/studio/axis/' + s.axisId); } catch { toast('המחיקה נכשלה. נסה שוב'); }
  };
  const sh = $('#share'); if (sh) sh.onclick = async () => {
    if (s.privacy !== 'public') {
      if (!S.user) { toast('כדי לשתף קישור צריך להתחבר ולהפוך את הפרק לפתוח'); return signIn(); }
      if (!await confirmDlg('להפוך את הפרק לפתוח?', 'כדי שהקישור בפוסט ייפתח לכל מי שיראה אותו, הפרק צריך להיות פתוח. הוא יופיע גם בקיר "פתיחה לעולם" ובתיק העבודות שלך, עם השם שלך.', 'להפוך לפתוח ולשתף')) return;
      try { const nid = await Stations.save({ ...s, privacy: 'public' }, s); await doShare({ ...s, id: nid, privacy: 'public' }); go('#/studio/station/' + nid); } catch { toast('לא הצלחנו לשמור. נסה שוב'); }
      return;
    }
    doShare(s);
  };
}
function renderPolish(root, id) {
  const s = Stations.byId(id); if (!s) return renderStation(root, id);
  const a = Axes.byId(s.axisId);
  root.innerHTML = `<button class="back" onclick="history.back()">${ic('i-back')}חזרה</button>
    <div class="page-head" style="padding-top:8px"><div><h1>לטש ליהלום</h1><div class="who">יהלום הוא תובנה, יחד עם הסיפור שהביא אליה.</div></div></div>
    <div class="form">
      <div class="recall" style="--dc:${a?.color || s.axisColor}"><div class="story-lbl">${esc(a?.title || s.axisTitle)}${s.year ? ' · ' + esc(s.year) : ''}</div><b>${esc(s.title)}</b><p>${esc(s.myStory)}</p></div>
      <div class="fsec"><label class="flbl" for="f-ins">מה הבנת מהסיפור הזה?</label><div class="fhint">משפט או שניים. לא חייב להיות חכם, רק אמיתי.</div>
        <div class="helper"><button type="button" class="lnk" id="pq">${ic('i-spark')}שאלה מנחה</button><button type="button" class="lnk" id="dc">${ic('i-mic')}<span>לספר בקול</span></button></div>
        <div class="prompt" id="pqt"></div>
        <textarea class="in" id="f-ins" maxlength="3000" style="min-height:140px">${esc(s.insight || '')}</textarea></div>
      <div class="form-acts"><button class="btn btn-gem" id="save">${ic('i-gem')}${s.insight ? 'שמירת התובנה' : 'ללטש ליהלום'}</button><button class="btn btn-soft" onclick="history.back()">ביטול</button></div>
    </div>`;
  promptHelper($('#pq'), $('#pqt'), PROMPTS.insight); dictate($('#dc'), $('#f-ins'));
  $('#save').onclick = async () => {
    const insight = $('#f-ins').value.trim(); if (!insight) { $('#f-ins').focus(); return toast('כתוב את התובנה, אפילו במשפט אחד'); }
    try { const nid = await Stations.save({ ...s, insight }, s); toast('החרוז לוטש ליהלום'); go('#/studio/station/' + nid); } catch (e) { toast(e.message === 'signin' ? 'צריך להתחבר' : 'השמירה נכשלה. נסה שוב'); }
  };
}

/* — Station form — */
function renderStationForm(root, editId, axisId) {
  const ex = editId ? Stations.byId(editId) : null;
  if (editId && !ex) return renderStation(root, editId);
  const aId = ex?.axisId || axisId, a = Axes.byId(aId);
  if (!a) return go('#/studio');
  const F = { privacy: ex?.privacy || 'private', tags: (ex?.tags || []).slice() };
  const GB = geminiPanel(ex || { axisId: aId, axisTitle: a.title, title: '' }, a, r => {
    if (r.title) $('#f-title').value = r.title; if (r.year) $('#f-year').value = r.year; if (r.place) $('#f-place').value = r.place;
    $('#f-story').value = r.myStory; if (r.insight) $('#f-ins').value = r.insight;
    r.tags.forEach(t => { if (!F.tags.includes(t) && F.tags.length < 12) F.tags.push(t); }); paintTags();
    root.querySelector('details.gem-bridge').open = false; toast(r.insight ? 'מולא מגימיני, כולל תובנה: החרוז יהיה יהלום' : 'מולא מגימיני. עבור על הטקסט ושמור');
    $('#f-story').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  root.innerHTML = `<button class="back" onclick="history.back()">${ic('i-back')}חזרה</button>
    <div class="page-head" style="padding-top:8px"><div><h1>${ex ? 'כתיבת הסיפור' : 'תחנה חדשה'}</h1><div class="who" style="color:${a.color}">בציר: ${esc(a.title)}</div></div></div>
    <div class="form">
      <div class="fsec"><label class="flbl" for="f-title">כותרת התחנה</label><input class="in" id="f-title" maxlength="160" value="${esc(ex?.title || '')}" placeholder="למשל: מערכת הסטריאו שחיכתה לי בסלון"></div>
      <div class="fsec two"><div><label class="flbl" for="f-year">באיזו שנה, בערך?</label><div class="fhint">השנה ממקמת את התחנה על החוט.</div><input class="in yr" id="f-year" type="number" inputmode="numeric" value="${esc(ex?.year || '')}" placeholder="שנה"></div>
        <div><label class="flbl" for="f-place">איפה?</label><div class="fhint">עיר, מושב או אזור. בלי כתובת.</div><input class="in" id="f-place" maxlength="60" value="${esc(ex?.place || '')}" placeholder="למשל: מושב בשרון"></div></div>
      <div class="fsec"><label class="flbl" for="f-src">פורסם במקור ברשת?</label><div class="fhint">אם הסיפור כבר פורסם כפוסט (פייסבוק, אינסטגרם), הדבק כאן את הקישור. לא חובה.</div>
        <input class="in" id="f-src" type="url" inputmode="url" value="${esc(ex?.sourceUrl || '')}" placeholder="https://www.facebook.com/..."></div>
      <div class="fsec"><label class="flbl" for="f-story">הסיפור</label><div class="fhint">מה קרה, איך זה הרגיש, ואיך זה הוביל לתחנה הבאה. כתוב כמו שהיית מספר לחבר.</div>
        <div class="helper"><button type="button" class="lnk" id="pq">${ic('i-spark')}שאלה מנחה</button><button type="button" class="lnk" id="dc">${ic('i-mic')}<span>לספר בקול</span></button></div>
        <div class="prompt" id="pqt"></div>
        <textarea class="in" id="f-story" maxlength="15000" style="min-height:260px">${esc(ex?.myStory || '')}</textarea>
        ${GB.html}</div>
      <input type="hidden" id="f-ins" value="${esc(ex?.insight || '')}">
      <div class="fsec"><span class="flbl">תגיות</span><div class="fhint">מילים שמתארות במה הסיפור נוגע (רדיו, סבתא, ים). דרכן הסיפור יתחבר לסיפורים של אחרים.</div>
        <div class="tagbox" id="f-tags"></div><input class="in" id="f-tag" maxlength="24" placeholder="מילה ואז Enter"></div>
      <div class="fsec"><span class="flbl">מי יראה את הסיפור?</span>
        <div class="privs" id="f-priv">${PRIVACY.map(p => `<button type="button" class="priv" style="--cd:${p.color}" data-v="${p.id}"><b>${ic(p.icon)}${p.name}</b><span>${p.hint}</span></button>`).join('')}</div>
        <div class="signin-hint" id="f-signhint">כדי לשמור סיפור מוגן או פתוח צריך להתחבר. <a href="#" id="f-sign">להתחבר עם גוגל</a></div></div>
      <div class="form-acts"><button class="btn btn-main" id="f-save">שמירה</button><button class="btn btn-soft" onclick="history.back()">ביטול</button></div>
    </div>`;
  promptHelper($('#pq'), $('#pqt'), PROMPTS.story); dictate($('#dc'), $('#f-story'));
  setTimeout(() => GB.bind());
  const paintTags = () => { $('#f-tags').innerHTML = F.tags.map((t, i) => `<span class="tg">#${esc(t)}<button type="button" data-rm="${i}" aria-label="הסרה">×</button></span>`).join(''); };
  $('#f-tags').onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { F.tags.splice(+b.dataset.rm, 1); paintTags(); } };
  const addTag = () => { const v = $('#f-tag').value.trim().replace(/^#/, ''); if (v && !F.tags.includes(v) && F.tags.length < 12) { F.tags.push(v); paintTags(); } $('#f-tag').value = ''; };
  $('#f-tag').onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } };
  $('#f-tag').onblur = addTag; paintTags();
  const hint = () => $('#f-signhint').classList.toggle('on', F.privacy !== 'private' && !S.user);
  const paint = () => root.querySelectorAll('#f-priv [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === F.privacy));
  $('#f-priv').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { F.privacy = b.dataset.v; paint(); hint(); } };
  paint(); hint(); $('#f-sign').onclick = e => { e.preventDefault(); signIn(); };
  $('#f-save').onclick = async () => {
    addTag();
    const title = $('#f-title').value.trim(); if (!title) { $('#f-title').focus(); return toast('נא לתת כותרת לתחנה'); }
    if (F.privacy !== 'private' && !S.user) { hint(); return toast('כדי לשתף צריך להתחבר, או לבחור "אישי"'); }
    const btn = $('#f-save'); btn.disabled = true; btn.textContent = 'שומר…';
    try {
      const id = await Stations.save({ ...(ex || {}), axisId: aId, title, year: parseInt($('#f-year').value) || null, place: $('#f-place').value.trim(),
        myStory: $('#f-story').value.trim(), insight: $('#f-ins').value.trim(), tags: F.tags, sourceUrl: $('#f-src').value.trim(), privacy: F.privacy }, ex);
      toast($('#f-story').value.trim() ? 'החרוז נקשר לחוט' : 'התחנה נשמרה'); go('#/studio/station/' + id);
    } catch (e) { console.warn(e); btn.disabled = false; btn.textContent = 'שמירה'; toast(e.message === 'signin' ? 'צריך להתחבר כדי לשתף' : 'השמירה נכשלה. בדוק חיבור ונסה שוב'); }
  };
}

/* ───────── Horizon: wall + public station page ───────── */
let wallUnsub = null, wallData = null;
function renderWall() {
  const root = $('#wall-root'); $('#horizon-intro').style.display = '';
  if (!S.fbOk) { root.innerHTML = `<div class="empty"><p>הקיר לא זמין כרגע.</p></div>`; return; }
  if (!wallUnsub) {
    root.innerHTML = `<div class="empty"><p>טוען פרקים…</p></div>`;
    wallUnsub = onSnapshot(query(collection(db, 'nodes'), where('privacy', '==', 'public'), limit(150)),
      snap => { wallData = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => ts(b) - ts(a)); if (parse().wing === 'horizon') paintWall(); },
      err => { console.warn(err); root.innerHTML = `<div class="empty"><p>לא הצלחנו לטעון את הקיר. נסה לרענן.</p></div>`; });
  } else paintWall();
}
function noteCard(n) {
  const gem = (n.insight || '').trim();
  return `<a class="note" href="#/s/${esc(n.id)}" style="--dc:${esc(n.axisColor || dom(n.domainId)?.color || '#94681a')}">
    <div class="ax">${gem ? '<svg viewBox="-9 -11 18 23" width="11"><polygon points="0,-10 8,-2 0,11 -8,-2" fill="currentColor"/></svg> ' : ''}${esc(n.axisTitle || dom(n.domainId)?.name || '')}${n.year ? ' · ' + esc(n.year) : ''}</div>
    <div class="t">${esc(n.title)}</div>${n.myStory ? `<div class="x">${esc(n.myStory)}</div>` : ''}
    ${gem ? `<div class="gi">${esc(n.insight)}</div>` : ''}
    <div class="by"><span>${esc(n.ownerName || 'משתתף')}</span><span>${n.place ? esc(n.place) : 'לקריאה'}</span></div></a>`;
}
function paintWall() {
  const root = $('#wall-root'); if (!wallData) return;
  if (!wallData.length) { root.innerHTML = `<div class="empty">${emptyArt()}<p>הקיר עוד ריק. אולי הפרק הראשון יהיה שלך? כתוב תחנה בסדנה ושתף אותה.</p><a class="btn btn-main" href="#/studio">לסדנה</a></div>`; return; }
  root.innerHTML = `<div class="wall">${wallData.map(noteCard).join('')}</div>`;
}

async function renderPublicStation(id) {
  $('#horizon-intro').style.display = 'none';
  const root = $('#wall-root');
  root.innerHTML = `<div class="empty"><p>טוען…</p></div>`;
  let s = null;
  try { const snap = await getDoc(doc(db, 'nodes', id)); if (snap.exists()) s = { ...snap.data(), id }; } catch (e) { console.warn(e); }
  if (!s) { root.innerHTML = `<div class="empty"><p>הפרק לא נמצא, או שהוא לא פתוח לציבור.</p><a class="btn btn-main" href="#/horizon">לקיר הפרקים</a></div>`; return; }
  const color = s.axisColor || dom(s.domainId)?.color || '#94681a';
  root.innerHTML = `<a class="back" href="#/horizon">${ic('i-back')}לכל הפרקים</a>
    <article class="sheet" style="--dc:${esc(color)};margin-top:10px">
      <div class="tag"><i></i><a href="#/u/${esc(s.ownerId)}">${esc(s.ownerName || 'משתתף')}</a> · הציר "${esc(s.axisTitle || '')}"${s.year ? ' · ' + esc(s.year) : ''}</div>
      <h1>${esc(s.title)}</h1><div class="meta">${metaLine(s)}${sourceLink(s)}</div><div class="story">${esc(s.myStory || '')}</div>
      ${(s.insight || '').trim() ? `<div class="insight"><svg viewBox="-9 -11 18 23" aria-hidden="true"><polygon points="0,-10 8,-2 0,11 -8,-2" fill="currentColor"/></svg><div><div class="story-lbl">התובנה</div>${esc(s.insight)}</div></div>` : ''}
      ${worldAttached(s)}
      <div class="talk" id="talk-pub"></div>
      <div class="invite">
        <h3>ומה התחנות שלך בציר "${esc(s.axisTitle || 'הזה')}"?</h3>
        <p>${esc(s.ownerName || 'המשתתף')} כתב/ה כאן תחנה אחת מתוך חוט של סיפורים. ב-WUMY · מפת הצמתים כל אחד פורש את החיים שלו כחוטים של נושאים: המוזיקה שלך, האוכל, האהבות, החלומות, הבתים שגרת בהם. על כל חוט נקשרות תחנות לפי השנים. סיפור שנכתב הוא חרוז, וסיפור שהוביל לתובנה מתלטש ליהלום.</p>
        <ul class="inv-why">
          <li><b>החוטים נפגשים.</b> כשכמה אנשים כותבים באותו נושא, באותו מקום או באותן שנים, נוצרים חיווטים בין הסיפורים, ומסיפור אחד אפשר לנדוד לאחר.</li>
          <li><b>הקצב והפרטיות שלך.</b> אפשר להתחיל בלי הרשמה. מה שמסומן "אישי" נשאר רק אצלך, ומה ש"פתוח" אפשר לשתף.</li>
          <li><b>לא צריך לדעת לכתוב.</b> מספיקה כותרת ושנה. את הסיפור אפשר לספר בקול, או להיעזר בגימיני שמראיין ושוזר.</li>
        </ul>
        <div class="inv-form"><b>לפתוח את החוט שלך עכשיו, בנושא "${esc(s.axisTitle || '')}"</b>
          ${myName() ? '' : `<input class="in" id="iv-name" maxlength="40" placeholder="איך לקרוא לך?">`}
          <div class="quick-row"><input class="in" id="iv-st" maxlength="160" placeholder="התחנה הראשונה שלך, במילים ספורות"><input class="in yr" id="iv-yr" type="number" inputmode="numeric" placeholder="שנה"></div>
          <button class="btn btn-main btn-full" id="iv-go">למתוח את החוט שלי</button>
          <a class="ft-more" href="#/studio/new-axis">או לפתוח חוט בנושא אחר לגמרי</a></div>
        <div class="inv-more"><a class="btn btn-soft btn-sm" href="#/u/${esc(s.ownerId)}">עוד חוטים של ${esc(s.ownerName || 'המשתתף')}</a>
          <button class="btn btn-soft btn-sm" id="sh2">${ic('i-share')}להעביר הלאה</button></div></div>
    </article>`;
  publicTalk($('#talk-pub'), s);
  $('#iv-go').onclick = async () => {
    const nm = $('#iv-name') ? $('#iv-name').value.trim() : myName(); if (!nm) { $('#iv-name').focus(); return toast('איך לקרוא לך?'); }
    const st = $('#iv-st').value.trim(); if (!st) { $('#iv-st').focus(); return toast('כתוב את התחנה הראשונה שלך, אפילו במילים ספורות'); }
    if (!myName()) setProfile({ name: nm, createdAt: Date.now() });
    const used = Axes.all().map(a => a.color);
    let ax = Axes.all().find(a => a.title === (s.axisTitle || ''));
    const aid = ax ? ax.id : await Axes.save({ title: s.axisTitle || 'החוט הראשון שלי', color: THREAD_COLORS.find(c => !used.includes(c)) || THREAD_COLORS[0], domainId: s.domainId || '' });
    await Stations.save({ axisId: aid, title: st, year: parseInt($('#iv-yr').value) || null, myStory: '', privacy: 'private' }, null);
    toast('החוט שלך נמתח. ברוך הבא'); go('#/studio');
  };
  $('#sh2').onclick = () => doShare(s);
}
async function renderPortfolio(uid) {
  $('#horizon-intro').style.display = 'none';
  const root = $('#wall-root'); root.innerHTML = `<div class="empty"><p>טוען…</p></div>`;
  let list = [];
  try {
    await new Promise((res, rej) => { const un = onSnapshot(query(collection(db, 'nodes'), where('ownerId', '==', uid), where('privacy', '==', 'public')), snap => { list = snap.docs.map(d => ({ ...d.data(), id: d.id })); un(); res(); }, e => { un?.(); rej(e); }); });
  } catch (e) { console.warn(e); }
  if (!list.length) { root.innerHTML = `<div class="empty"><p>אין כאן עדיין פרקים פתוחים.</p><a class="btn btn-main" href="#/horizon">לקיר הפרקים</a></div>`; return; }
  const name = list[0].ownerName || 'משתתף';
  const groups = {}; list.forEach(n => { (groups[n.axisTitle || 'ללא ציר'] ||= { color: n.axisColor || '#94681a', items: [] }).items.push(n); });
  Object.values(groups).forEach(g => g.items.sort((a, b) => (a.year || 9999) - (b.year || 9999)));
  root.innerHTML = `<a class="back" href="#/horizon">${ic('i-back')}לכל הפרקים</a>
    <div class="page-head" style="padding-top:8px"><div><h1>${esc(name)}</h1><div class="latin">תיק העבודות · ${plural(Object.keys(groups).length, 'ציר', 'צירים')} · ${plural(list.length, 'פרק', 'פרקים')}</div></div></div>
    ${Object.entries(groups).map(([t, g]) => `<section class="pf-axis" style="--ac:${esc(g.color)}"><h2><span class="sw"></span>${esc(t)}</h2>
      <div class="pf-row">${g.items.map(noteCard).join('')}</div></section>`).join('')}`;
}

/* ───────── Boot ───────── */
renderAuth();
route();
