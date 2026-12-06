// WUMY · מפת הצמתים — © Bareket Studio
import {
  initializeApp, getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult,
  onAuthStateChanged, signOut, getFirestore, collection, doc, setDoc, deleteDoc, query, where, limit,
  onSnapshot, serverTimestamp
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

const DOMAINS = [
  {id:'mind', name:'מחשבה', color:'#5b7fa6', deep:'#3f5f84', desc:'אמונות, תפיסות, אידיאלים, ומה שעיצב את הדרך שבה אתה רואה את העולם'},
  {id:'heart',name:'לב',    color:'#c0623f', deep:'#9a4529', desc:'רגש, קשרים, אהבה וכל מה שמניע אותך מבפנים'},
  {id:'voice',name:'קול',   color:'#3f8f80', deep:'#2c6e62', desc:'ביטוי עצמי, יצירה, שפה והכישרון הייחודי שלך'},
  {id:'hands',name:'מעשה',  color:'#6f8a55', deep:'#4f6a3a', desc:'מה שבנית, יצרת ועשית בעולם'},
  {id:'gut',  name:'עומק',  color:'#8a68a8', deep:'#6a4a88', desc:'אינסטינקט, פחד, כוח, ומה שנמצא מתחת לפני השטח'},
  {id:'path', name:'מסע',   color:'#b88324', deep:'#8a6014', desc:'בחירות גורליות, פניות בדרך ומסלולי חיים'}
];
const ERAS = [
  {id:'child',name:'ילדות', range:'עד גיל 12'},
  {id:'youth',name:'נעורים',range:'גיל 12 עד 22'},
  {id:'adult',name:'בגרות', range:'גיל 22 עד 40'},
  {id:'now',  name:'כיום',  range:'ההווה'}
];
const PRIVACY = [
  {id:'private',  name:'אישי', icon:'i-lock',  color:'#9a4529', hint:'רק במכשיר הזה'},
  {id:'protected',name:'מוגן', icon:'i-circle',color:'#94681a', hint:'למשתתפים מחוברים'},
  {id:'public',   name:'פתוח', icon:'i-open',  color:'#4f6a3a', hint:'בקיר הפתוח לכולם'}
];
const SK = 'nm-nodes-v1', UK = 'nm-user-v1';

/* ───────── Helpers ───────── */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dom = id => DOMAINS.find(d => d.id === id);
const era = id => ERAS.find(e => e.id === id);
const priv = id => PRIVACY.find(p => p.id === id) || PRIVACY[0];
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ic = (id, cls = 'ic') => `<svg class="${cls}"><use href="#${id}"/></svg>`;
const ls = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let _tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(_tt); _tt = setTimeout(() => t.classList.remove('on'), 2600); }
function confirmDlg(title, body, okText = 'אישור') {
  return new Promise(res => {
    const d = $('#dlg'); $('#dlg-t').textContent = title; $('#dlg-b').textContent = body; $('#dlg-ok').textContent = okText;
    const done = v => { d.close(); res(v); };
    $('#dlg-ok').onclick = () => done(true); $('#dlg-cancel').onclick = () => done(false);
    d.oncancel = () => res(false);
    d.showModal();
  });
}

/* ───────── State ───────── */
const S = { user: null, cloud: [], cloudReady: false, fbOk: false, beadFilter: 'all' };
const getProfile = () => ls.get(UK, {});
const setProfile = p => ls.set(UK, { ...getProfile(), ...p });
const myName = () => getProfile().name || S.user?.displayName || '';

/* ───────── Firebase ───────── */
let auth, db, unsubMine = null;
try {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app); db = getFirestore(app); S.fbOk = true;
  getRedirectResult(auth).catch(() => {});
  onAuthStateChanged(auth, u => {
    S.user = u; S.cloud = []; S.cloudReady = false;
    if (unsubMine) { unsubMine(); unsubMine = null; }
    if (u) {
      if (!getProfile().name && u.displayName) setProfile({ name: u.displayName.split(' ')[0] });
      setDoc(doc(db, 'users', u.uid), { name: myName(), photo: u.photoURL || '', updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
      unsubMine = onSnapshot(query(collection(db, 'nodes'), where('ownerId', '==', u.uid)),
        snap => { S.cloud = snap.docs.map(d => ({ ...d.data(), id: d.id, src: 'cloud' })); S.cloudReady = true; rerender(); },
        err => { console.warn(err); S.cloudReady = true; rerender(); });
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

/* ───────── Store (local "private" + cloud "protected/public") ───────── */
const Store = {
  local() { return ls.get(SK, []).map(n => ({ ...n, src: 'local' })); },
  all() {
    const ts = n => n.clientAt || n.createdAt?.toMillis?.() || (typeof n.createdAt === 'number' ? n.createdAt : 0);
    return [...this.local(), ...S.cloud].sort((a, b) => ts(b) - ts(a));
  },
  byId(id) { return this.all().find(n => n.id === id); },
  async save(data, existing) {
    const target = data.privacy === 'private' ? 'local' : 'cloud';
    if (target === 'cloud' && !S.user) throw new Error('signin');
    const now = Date.now();
    const base = { ...data, clientAt: existing?.clientAt || existing?.createdAt?.toMillis?.() || existing?.createdAt || now, updAt: now };
    if (existing && existing.src !== target) await this.remove(existing);
    if (target === 'local') {
      const arr = ls.get(SK, []);
      const id = existing?.src === 'local' ? existing.id : 'l_' + rid();
      const i = arr.findIndex(n => n.id === id);
      const rec = { ...base, id, createdAt: base.clientAt };
      if (i >= 0) arr[i] = rec; else arr.unshift(rec);
      ls.set(SK, arr); return id;
    }
    const id = existing?.src === 'cloud' ? existing.id : 'c_' + rid();
    const rec = {
      ownerId: S.user.uid, ownerName: myName() || 'משתתף', domainId: base.domainId, title: base.title,
      myStory: base.myStory || '', era: base.era || '', year: base.year ?? null, weight: base.weight || 3,
      privacy: base.privacy, perspectives: (base.perspectives || []).map(p => ({ author: p.author || '', story: p.story || '' })),
      clientAt: base.clientAt, updAt: now,
      createdAt: existing?.src === 'cloud' && existing.createdAt ? existing.createdAt : serverTimestamp()
    };
    await setDoc(doc(db, 'nodes', id), rec);
    return id;
  },
  async remove(n) {
    if (n.src === 'local') ls.set(SK, ls.get(SK, []).filter(x => x.id !== n.id));
    else await deleteDoc(doc(db, 'nodes', n.id));
  }
};

/* ───────── Auth slot ───────── */
function renderAuth() {
  const el = $('#auth-slot');
  if (!S.user) {
    el.innerHTML = `<button class="btn-google" id="btn-signin">${ic('i-g')}<span class="gl">התחברות עם גוגל</span></button>`;
    $('#btn-signin').onclick = signIn; return;
  }
  const nm = myName();
  const av = S.user.photoURL ? `<img src="${esc(S.user.photoURL)}" alt="" referrerpolicy="no-referrer">` : `<span class="ini">${esc((nm || '?')[0])}</span>`;
  el.innerHTML = `<button class="me-chip" id="me-chip" aria-haspopup="true"><span>${esc(nm)}</span>${av}</button>
    <div class="menu-pop" id="me-menu"><div class="mm">${esc(S.user.email || '')}</div>
    <button data-act="rename">שינוי השם שמוצג</button><button data-act="out">התנתקות</button></div>`;
  const menu = $('#me-menu');
  $('#me-chip').onclick = e => { e.stopPropagation(); menu.classList.toggle('on'); };
  document.addEventListener('click', () => menu.classList.remove('on'), { once: true });
  menu.onclick = async e => {
    const a = e.target.dataset.act; if (!a) return;
    if (a === 'out') { await signOut(auth); toast('התנתקת. צמתים אישיים נשארים במכשיר'); }
    if (a === 'rename') {
      const v = prompt('איך לקרוא לך?', myName()); if (v && v.trim()) { setProfile({ name: v.trim() }); renderAuth(); rerender(); setDoc(doc(db, 'users', S.user.uid), { name: v.trim(), updatedAt: serverTimestamp() }, { merge: true }).catch(() => {}); }
    }
  };
}

/* ───────── Router ───────── */
function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  const [wing = '', ...rest] = h.split('/');
  return { wing: wing || 'portal', rest };
}
function rerender() { route(true); }
function route(soft = false) {
  const { wing, rest } = parse();
  const w = ['portal', 'studio', 'web', 'horizon', 'constellation'].includes(wing) ? wing : 'portal';
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + w));
  document.querySelectorAll('[data-wing]').forEach(a => a.classList.toggle('on', a.dataset.wing === w));
  if (w === 'portal') renderHero();
  if (w === 'studio') renderStudio(rest);
  if (w === 'horizon') renderWall();
  if (!soft) window.scrollTo(0, 0);
}
window.addEventListener('hashchange', () => route());
const go = h => { location.hash = h; };

/* ───────── Portal ───────── */
function renderHero() {
  const nm = myName(), card = $('#hero-card');
  if (!nm) {
    card.innerHTML = `<div class="kicker">We · Us · Me · You</div>
      <h1>מפת הצמתים</h1>
      <p class="lead">מסע אל עצמך דרך הסיפורים שעיצבו אותך, ודרך החוטים שמחברים אותך לאחרים.</p>
      <label class="field-lbl" for="hero-name">איך לקרוא לך?</label>
      <input class="name-in" id="hero-name" autocomplete="given-name" placeholder="השם שלך">
      <button class="btn btn-main btn-full" id="hero-go">להתחיל את המסע</button>
      <div class="hero-note">${ic('i-lock')}<span>אפשר להתחיל בלי להירשם. צמתים שתסמן כאישיים נשארים רק במכשיר שלך.</span></div>`;
    const go1 = () => { const v = $('#hero-name').value.trim(); if (!v) { toast('נא לכתוב שם'); $('#hero-name').focus(); return; } setProfile({ name: v, createdAt: Date.now() }); go('#/studio'); };
    $('#hero-go').onclick = go1; $('#hero-name').onkeydown = e => { if (e.key === 'Enter') go1(); };
  } else {
    const n = Store.all().length;
    card.innerHTML = `<div class="kicker">We · Us · Me · You</div>
      <h1>שלום, ${esc(nm)}</h1>
      <p class="lead">${n ? `במפה שלך יש כבר ${n} ${n === 1 ? 'צומת' : 'צמתים'}. איזה רגע מחכה להיכתב היום?` : 'המפה שלך מחכה לצומת הראשון. איזה רגע עיצב אותך?'}</p>
      <div class="hero-row"><a class="btn btn-main" href="#/studio">${n ? 'להמשיך לסדנה' : 'לכתוב את הצומת הראשון'}</a><a class="btn btn-soft" href="#/horizon">לקרוא את הקיר</a></div>
      <div class="hero-note">${ic('i-lock')}<span>${S.user ? 'אתה מחובר. צמתים מוגנים ופתוחים נשמרים בחשבון שלך, ואישיים נשארים במכשיר.' : 'כדי לשתף צמתים עם משתתפים אחרים, התחבר עם גוגל בפינה העליונה.'}</span></div>`;
  }
  drawThreads();
}
let threadsDrawn = false;
function drawThreads() {
  if (threadsDrawn) return; threadsDrawn = true;
  const svg = $('#hero-threads'); if (!svg) return;
  const cols = ['#d4a13c', '#c0623f', '#6f8a55', '#d4a13c', '#8a68a8'];
  const paths = [
    'M1180 330 C980 250 820 420 620 330 S320 300 120 360',
    'M1170 360 C1000 470 800 300 600 400 S330 470 100 420',
    'M1190 300 C1030 180 850 300 660 250 S360 210 140 280',
    'M1160 600 C980 540 820 700 600 620 S300 600 80 660',
    'M1175 390 C980 380 860 520 640 470 S360 520 120 500'
  ];
  let html = '';
  paths.forEach((d, i) => {
    html += `<path id="tp${i}" d="${d}" stroke="${cols[i]}" stroke-width="${i % 2 ? 1.4 : 2}" opacity=".55" stroke-dasharray="2 10">
      <animate attributeName="stroke-dashoffset" from="0" to="-240" dur="${9 + i * 2}s" repeatCount="indefinite"/></path>`;
    for (let k = 0; k < 2; k++) {
      html += `<circle r="${5 + (i % 3)}" fill="${cols[i]}" opacity=".9"><animateMotion dur="${14 + i * 3}s" begin="${-k * 7 - i}s" repeatCount="indefinite" keyPoints="0;1" keyTimes="0;1" calcMode="linear"><mpath href="#tp${i}"/></animateMotion></circle>`;
    }
  });
  svg.innerHTML = html;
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

function studioHead(sub = 'map') {
  const nm = myName(), n = Store.all().length;
  return `<div class="page-head"><div><h1>סדנת יצירת הסיפור</h1><div class="latin">The Story Studio</div>
    ${nm ? `<div class="who">המפה של ${esc(nm)} · ${n} ${n === 1 ? 'צומת' : 'צמתים'}</div>` : ''}</div>
    <a class="btn btn-main" href="#/studio/add">${ic('i-plus')}צומת חדש</a></div>
    <div class="subtabs" role="tablist"><button class="${sub === 'map' ? 'on' : ''}" onclick="location.hash='#/studio'">המפה</button>
    <button class="${sub === 'all' ? 'on' : ''}" onclick="location.hash='#/studio/all'">כל הצמתים</button></div>`;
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
  const [sub, id] = rest;
  if (sub === 'domain') return renderDomain(root, id);
  if (sub === 'node') return renderNode(root, id);
  if (sub === 'add') return renderForm(root, null, id);
  if (sub === 'edit') return renderForm(root, id);
  if (sub === 'post') return renderPost(root, id);
  if (sub === 'all') return renderAll(root);
  renderMap(root);
}

function emptyArt() {
  return `<svg viewBox="0 0 120 60" aria-hidden="true"><path d="M4 34 C30 14 50 50 70 30 S104 22 116 30" fill="none" stroke="#94681a" stroke-width="1.6" stroke-dasharray="2 6" stroke-linecap="round"/>
  <circle cx="30" cy="26" r="6" fill="#6f8a55"/><circle cx="62" cy="36" r="8" fill="#fffaf0" stroke="#c0623f" stroke-width="1.6" stroke-dasharray="3 3"/><circle cx="96" cy="26" r="5" fill="#d4a13c"/></svg>`;
}

function entryRow(n) {
  const d = dom(n.domainId), e = era(n.era), p = priv(n.privacy), per = n.perspectives || [];
  return `<button class="entry" style="--dc:${d?.color}" onclick="location.hash='#/studio/node/${esc(n.id)}'">
    <div class="t"><i></i>${esc(n.title || 'ללא כותרת')}</div>
    <div class="m">${d?.name || ''}${e ? ' · ' + e.name : ''}${n.year ? ' · ' + esc(n.year) : ''} · ${ic(p.icon)}${p.name}${per.length ? ` · ${per.length} ${per.length > 1 ? 'זוויות' : 'זווית'}` : ''}</div>
    ${n.myStory ? `<div class="x">${esc(n.myStory)}</div>` : ''}</button>`;
}

function renderMap(root) {
  const nodes = Store.all();
  const counts = Object.fromEntries(DOMAINS.map(d => [d.id, nodes.filter(n => n.domainId === d.id).length]));
  const max = Math.max(1, ...Object.values(counts));
  let grads = '', zs = '';
  DOMAINS.forEach(d => {
    const c = counts[d.id], z = ZONES[d.id], op = c ? (.6 + .4 * c / max).toFixed(2) : '.32';
    grads += `<radialGradient id="vf-g-${d.id}"><stop offset="0" stop-color="${d.color}" stop-opacity=".85"/><stop offset=".55" stop-color="${d.color}" stop-opacity=".35"/><stop offset="1" stop-color="${d.color}" stop-opacity="0"/></radialGradient>`;
    const lbl = c ? c + ' · ' + d.name : d.name;
    const txt = ([x, y, a]) => `<text x="${x}" y="${y}" text-anchor="${a}" dominant-baseline="middle" font-family="Frank Ruhl Libre, serif" font-size="15" font-weight="500" fill="${d.deep}" style="direction:ltr">${lbl}</text>`;
    zs += `<g class="zone" data-d="${d.id}" role="button" tabindex="0" aria-label="${d.name}${c ? ', ' + c + ' צמתים' : ''}">` +
      z.g.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 1.6}" fill="url(#vf-g-${d.id})" opacity="${op}"/><circle cx="${x}" cy="${y}" r="${r}" fill="transparent" stroke="${d.color}" stroke-width="${c ? 1.3 : .8}" stroke-dasharray="${c ? '' : '2 3'}" opacity=".8"/>`).join('') +
      (z.lead ? `<path d="M${z.lead[0]} L${z.lead[1]}" stroke="${d.color}" stroke-width=".8"/>` : '') +
      txt(z.lab) + (z.lab2 ? txt(z.lab2) : '') + `</g>`;
  });
  const sil = SIL.replace('__GRADS', grads).replace('__ZONES', zs);
  const recent = nodes.slice(0, 5);
  root.innerHTML = studioHead('map') + `<div class="studio-grid">
    <div class="body-map">${sil}<div class="cap">האדם במעגל: לחץ על אזור כדי לפתוח את התחום</div></div>
    <div><ul class="dom-list">${DOMAINS.map(d => `<li class="dom-row ${counts[d.id] ? 'has' : ''}" style="--dc:${d.color};--dcd:${d.deep}" onclick="location.hash='#/studio/domain/${d.id}'">
      <span class="dot"></span><span class="nm">${d.name}</span><span class="ds">${d.desc}</span><span class="ct">${counts[d.id] ? counts[d.id] + ' ' + (counts[d.id] === 1 ? 'צומת' : 'צמתים') : 'ריק'}</span></li>`).join('')}</ul>
    <div class="blk-title">צמתים אחרונים</div>
    ${recent.length ? recent.map(entryRow).join('') : `<div class="empty">${emptyArt()}<p>עוד אין צמתים במפה. בחר תחום ותכתוב את הרגע הראשון שעולה לך.</p><a class="btn btn-main" href="#/studio/add">לכתוב צומת ראשון</a></div>`}
    ${cloudNotice()}</div></div>`;
  root.querySelectorAll('.zone').forEach(z => { z.onclick = () => go('#/studio/domain/' + z.dataset.d); z.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); z.onclick(); } }; });
}
function cloudNotice() {
  if (S.user || !S.fbOk) return '';
  return `<p style="font-size:14px;color:var(--ink-soft);margin-top:22px">צמתים מוגנים ופתוחים נשמרים בחשבון. <a href="#" onclick="event.preventDefault();window.__signIn()">להתחבר עם גוגל</a> כדי לראות אותם ולשתף.</p>`;
}
window.__signIn = signIn;

function renderAll(root) {
  const chips = [{ id: 'all', name: 'הכל' }, ...DOMAINS];
  const nodes = Store.all().filter(n => S.beadFilter === 'all' || n.domainId === S.beadFilter);
  root.innerHTML = studioHead('all') + `<div class="chips" style="margin-bottom:18px">${chips.map(c => `<button class="chip ${S.beadFilter === c.id ? 'on' : ''}" style="${c.color ? `--dc:${c.color};--dcd:${c.deep}` : ''}" data-f="${c.id}">${c.color ? '<i></i>' : ''}${c.name}</button>`).join('')}</div>
    <div style="max-width:760px;padding-bottom:60px">${nodes.length ? nodes.map(entryRow).join('') : `<div class="empty">${emptyArt()}<p>אין צמתים כאן עדיין.</p></div>`}</div>`;
  root.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { S.beadFilter = b.dataset.f; renderAll(root); });
}

function renderDomain(root, id) {
  const d = dom(id); if (!d) return go('#/studio');
  const nodes = Store.all().filter(n => n.domainId === id);
  let tl = '';
  const row = n => { const w = Math.min(5, Math.max(1, n.weight || 3)); return `<div class="bead-row"><span class="bd w${w}"></span>${entryRow(n)}</div>`; };
  ERAS.forEach(e => { const en = nodes.filter(n => n.era === e.id); if (en.length) tl += `<div class="era"><b>${e.name}</b> · ${e.range}</div>` + en.map(row).join(''); });
  const no = nodes.filter(n => !era(n.era)); if (no.length) tl += `<div class="era"><b>ללא תקופה</b></div>` + no.map(row).join('');
  root.innerHTML = `<button class="back" onclick="location.hash='#/studio'">${ic('i-back')}חזרה למפה</button>
    <div class="dom-hero" style="--dcd:${d.deep}"><h1>${d.name}</h1><p>${d.desc}</p>
    <div class="acts"><a class="btn btn-main btn-sm" href="#/studio/add/${d.id}">${ic('i-plus')}צומת חדש ב${d.name}</a>
    ${nodes.length ? `<a class="btn btn-soft btn-sm" href="#/studio/post/${d.id}">${ic('i-share')}להפוך לפוסט</a>` : ''}</div></div>
    ${nodes.length ? `<div class="timeline" style="--dc:${d.color};max-width:780px">${tl}</div>` : `<div class="empty">${emptyArt()}<p>עוד אין צמתים בתחום ${d.name}. כל סיפור שתוסיף יקבל מקום על החוט, לפי התקופה בחיים.</p><a class="btn btn-main" href="#/studio/add/${d.id}">לכתוב את הצומת הראשון</a></div>`}`;
}

function renderNode(root, id) {
  const n = Store.byId(id);
  if (!n) { root.innerHTML = `<button class="back" onclick="history.back()">${ic('i-back')}חזרה</button><div class="empty">${S.user && !S.cloudReady ? '<p>טוען…</p>' : '<p>הצומת לא נמצא. אולי הוא נמחק, או שהוא שמור בחשבון ואינך מחובר.</p>'}</div>`; return; }
  const d = dom(n.domainId), e = era(n.era), p = priv(n.privacy), per = n.perspectives || [];
  const stars = [1, 2, 3, 4, 5].map(i => `<svg class="${i <= (n.weight || 3) ? 'on' : ''}"><use href="#i-star"/></svg>`).join('');
  root.innerHTML = `<button class="back" onclick="location.hash='#/studio/domain/${n.domainId}'">${ic('i-back')}חזרה לתחום ${d?.name || ''}</button>
    <article class="sheet" style="--dc:${d?.color}">
      <div class="tag"><i></i>${d?.name || ''}${e ? ' · ' + e.name : ''}${n.year ? ' · ' + esc(n.year) : ''} · ${ic(p.icon)}${p.name}</div>
      <h1>${esc(n.title || 'ללא כותרת')}</h1><div class="stars" aria-label="חשיבות ${n.weight || 3} מתוך 5">${stars}</div>
      ${n.myStory ? `<div class="story-lbl">הסיפור שלי</div><div class="story">${esc(n.myStory)}</div>` : ''}
      ${per.length ? `<div class="persp-intro">זוויות משלימות: כל מי שהיה שם מחזיק חלק מהתמונה.</div>` + per.map(x => `<div class="persp"><div class="who">${esc(x.author || 'עד אחר')}</div><div class="story" style="font-size:17px;margin:0">${esc(x.story)}</div></div>`).join('') : ''}
      <div class="acts"><a class="btn btn-main btn-sm" href="#/studio/edit/${esc(n.id)}">עריכה והוספת זווית</a><button class="btn btn-danger btn-sm" id="del">מחיקה</button></div>
    </article>`;
  $('#del').onclick = async () => {
    if (!await confirmDlg('למחוק את הצומת?', `"${n.title}" יימחק לצמיתות, כולל הזוויות שנוספו לו. אי אפשר לבטל את הפעולה.`, 'מחיקה')) return;
    try { await Store.remove(n); toast('הצומת נמחק'); go('#/studio/domain/' + n.domainId); } catch { toast('המחיקה נכשלה. נסה שוב'); }
  };
}

function renderForm(root, editId, presetDomain) {
  const ex = editId ? Store.byId(editId) : null;
  if (editId && !ex) return renderNode(root, editId);
  const F = { domainId: ex?.domainId || presetDomain || '', era: ex?.era || '', weight: ex?.weight || 3, privacy: ex?.privacy || 'private' };
  const per = (ex?.perspectives || []).slice();
  root.innerHTML = `<button class="back" onclick="history.back()">${ic('i-back')}חזרה</button>
    <div class="page-head" style="padding-top:8px"><div><h1>${ex ? 'עריכת צומת' : 'צומת חדש'}</h1></div></div>
    <div class="form">
      <div class="fsec"><span class="flbl">באיזה תחום?</span><div class="fhint">איפה הרגע הזה יושב בך?</div>
        <div class="chips" id="f-dom">${DOMAINS.map(d => `<button type="button" class="chip" style="--dc:${d.color};--dcd:${d.deep}" data-v="${d.id}"><i></i>${d.name}</button>`).join('')}</div></div>
      <div class="fsec"><label class="flbl" for="f-title">שם לרגע</label><div class="fhint">כמה מילים שיזכירו לך אותו. למשל: "הפטיפון של ההורים"</div>
        <input class="in" id="f-title" maxlength="160" value="${esc(ex?.title || '')}"></div>
      <div class="fsec"><span class="flbl">מתי זה היה?</span>
        <div class="chips" id="f-era" style="margin:8px 0 12px">${ERAS.map(e => `<button type="button" class="chip" data-v="${e.id}">${e.name}</button>`).join('')}</div>
        <input class="in yr" id="f-year" type="number" inputmode="numeric" placeholder="שנה בערך" value="${esc(ex?.year || '')}"></div>
      <div class="fsec"><label class="flbl" for="f-story">הסיפור שלי</label><div class="fhint">מה קרה, מה הרגשת, ומה זה עשה בך. אין צורך בניסוח מושלם.</div>
        <textarea class="in" id="f-story" maxlength="15000">${esc(ex?.myStory || '')}</textarea></div>
      <div class="fsec"><span class="flbl">כמה הרגע הזה חשוב לך?</span><div class="wpick" id="f-w">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-v="${i}" aria-label="${i} מתוך 5"><svg><use href="#i-star"/></svg></button>`).join('')}</div></div>
      <div class="fsec"><span class="flbl">מי יראה את זה?</span>
        <div class="privs" id="f-priv">${PRIVACY.map(p => `<button type="button" class="priv" style="--cd:${p.color}" data-v="${p.id}"><b>${ic(p.icon)}${p.name}</b><span>${p.hint}</span></button>`).join('')}</div>
        <div class="signin-hint" id="f-signhint">כדי לשמור צומת מוגן או פתוח צריך להתחבר. <a href="#" id="f-sign">להתחבר עם גוגל</a></div></div>
      <div class="fsec"><span class="flbl">זוויות של אחרים</span><div class="fhint">מי עוד היה שם? איך הוא היה מספר את זה? הזווית שלו משלימה את שלך.</div>
        <div id="f-per"></div><button type="button" class="btn btn-soft btn-sm" id="f-addp">${ic('i-plus')}להוסיף זווית</button></div>
      <div class="form-acts"><button class="btn btn-main" id="f-save">שמירה</button><button class="btn btn-soft" onclick="history.back()">ביטול</button></div>
    </div>`;
  const pick = (box, key, multi = false) => {
    const el = $(box);
    const paint = () => el.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', String(F[key]) === b.dataset.v));
    el.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; F[key] = key === 'era' && F.era === b.dataset.v ? '' : b.dataset.v; paint(); if (key === 'privacy') hint(); };
    paint();
  };
  const hint = () => $('#f-signhint').classList.toggle('on', F.privacy !== 'private' && !S.user);
  pick('#f-dom', 'domainId'); pick('#f-era', 'era'); pick('#f-priv', 'privacy'); hint();
  $('#f-sign').onclick = e => { e.preventDefault(); signIn(); };
  const wbox = $('#f-w');
  const paintW = () => wbox.querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v <= F.weight));
  wbox.onclick = e => { const b = e.target.closest('button'); if (b) { F.weight = +b.dataset.v; paintW(); } }; paintW();
  const perBox = $('#f-per');
  const paintPer = () => {
    perBox.innerHTML = per.map((p, i) => `<div class="pf"><input class="in" data-pa="${i}" placeholder="שם האדם" value="${esc(p.author)}">
      <textarea class="in" data-ps="${i}" style="min-height:90px" placeholder="הסיפור כפי שהוא רואה אותו">${esc(p.story)}</textarea>
      <button type="button" class="btn btn-danger btn-sm" data-rm="${i}">הסרה</button></div>`).join('');
  };
  const syncPer = () => perBox.querySelectorAll('[data-pa]').forEach(el => { const i = +el.dataset.pa; per[i].author = el.value; per[i].story = perBox.querySelector(`[data-ps="${i}"]`).value; });
  perBox.onclick = e => { const r = e.target.closest('[data-rm]'); if (r) { syncPer(); per.splice(+r.dataset.rm, 1); paintPer(); } };
  $('#f-addp').onclick = () => { syncPer(); per.push({ author: '', story: '' }); paintPer(); perBox.querySelector(`[data-pa="${per.length - 1}"]`).focus(); };
  paintPer();
  $('#f-save').onclick = async () => {
    syncPer();
    const title = $('#f-title').value.trim();
    if (!F.domainId) return toast('נא לבחור תחום');
    if (!title) { $('#f-title').focus(); return toast('נא לתת שם לרגע'); }
    if (F.privacy !== 'private' && !S.user) { hint(); return toast('כדי לשתף צריך להתחבר, או לבחור "אישי"'); }
    const data = { domainId: F.domainId, title, era: F.era, year: parseInt($('#f-year').value) || null, myStory: $('#f-story').value.trim(),
      weight: F.weight, privacy: F.privacy, perspectives: per.filter(p => p.story.trim()).map(p => ({ author: p.author.trim(), story: p.story.trim() })) };
    const btn = $('#f-save'); btn.disabled = true; btn.textContent = 'שומר…';
    try { const id = await Store.save(data, ex); toast(ex ? 'הצומת עודכן' : 'חרוז חדש נוסף לחוט'); go('#/studio/node/' + id); }
    catch (e) { console.warn(e); btn.disabled = false; btn.textContent = 'שמירה'; toast(e.message === 'signin' ? 'צריך להתחבר כדי לשתף' : 'השמירה נכשלה. בדוק חיבור ונסה שוב'); }
  };
}

function renderPost(root, id) {
  const d = dom(id); if (!d) return go('#/studio');
  const nodes = Store.all().filter(n => n.domainId === id);
  const L = [`${d.name}${myName() ? ' · ' + myName() : ''}`, ''];
  const add = n => { L.push(`✦ ${n.title}${n.year ? ' (' + n.year + ')' : ''}`); if (n.myStory) L.push(n.myStory); (n.perspectives || []).forEach(p => L.push(`↔ ${p.author || 'עד אחר'}: ${p.story}`)); L.push(''); };
  ERAS.forEach(e => { const en = nodes.filter(n => n.era === e.id); if (en.length) { L.push(`· ${e.name}`); en.forEach(add); } });
  nodes.filter(n => !era(n.era)).forEach(add);
  L.push('מפת הצמתים · WUMY', 'boazbareket1.github.io/wumy');
  const text = L.join('\n');
  root.innerHTML = `<button class="back" onclick="location.hash='#/studio/domain/${id}'">${ic('i-back')}חזרה לתחום ${d.name}</button>
    <div class="page-head" style="padding-top:8px"><div><h1>פוסט מתוך ${d.name}</h1><div class="who">הטקסט מוכן להדבקה בפייסבוק, באינסטגרם, בוואטסאפ או בכל מקום אחר. כדאי לעבור עליו לפני שמשתפים.</div></div>
    <button class="btn btn-main" id="cp">${ic('i-share')}העתקה</button></div><div class="post-box">${esc(text)}</div>`;
  $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('הפוסט הועתק'); } catch { toast('סמן את הטקסט והעתק ידנית'); } };
}

/* ───────── Horizon wall ───────── */
let wallUnsub = null, wallData = null;
function renderWall() {
  const root = $('#wall-root');
  if (!S.fbOk) { root.innerHTML = `<div class="empty"><p>הקיר לא זמין כרגע.</p></div>`; return; }
  if (!wallUnsub) {
    root.innerHTML = `<div class="empty"><p>טוען סיפורים…</p></div>`;
    wallUnsub = onSnapshot(query(collection(db, 'nodes'), where('privacy', '==', 'public'), limit(120)),
      snap => { wallData = snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (b.clientAt || 0) - (a.clientAt || 0)); paintWall(); },
      err => { console.warn(err); root.innerHTML = `<div class="empty"><p>לא הצלחנו לטעון את הקיר. נסה לרענן.</p></div>`; });
  } else paintWall();
}
function paintWall() {
  const root = $('#wall-root'); if (!wallData) return;
  if (!wallData.length) { root.innerHTML = `<div class="empty">${emptyArt()}<p>הקיר עוד ריק. אולי הסיפור הראשון יהיה שלך? כתוב צומת בסדנה ובחר "פתוח".</p><a class="btn btn-main" href="#/studio/add">לכתוב צומת</a></div>`; return; }
  root.innerHTML = `<div class="wall">${wallData.map(n => { const d = dom(n.domainId), e = era(n.era); return `<article class="note" style="--dc:${d?.color || '#94681a'}">
    <div class="t">${esc(n.title)}</div>${n.myStory ? `<div class="x">${esc(n.myStory)}</div>` : ''}
    <div class="by"><span>${esc(n.ownerName || 'משתתף')}</span><span>${d?.name || ''}${e ? ' · ' + e.name : ''}</span></div></article>`; }).join('')}</div>`;
}

/* ───────── Boot ───────── */
renderAuth();
route();
