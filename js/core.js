'use strict';
// ================= 官網核心：語言、讀取畫面與「點擊進入」、區塊導覽、捲動淡入、背景音樂 =================
// 內容資料在 site_data.js（window.SITE，由 test/build_site.py 產生）。各區塊的繪製在 sections.js、heroes.js、music.js，用 registerSection 登記。
const LINKS = {
  play: 'https://tw0206.github.io/shattered-realm/',
  apk: 'https://github.com/tw0206/shattered-realm/releases/latest',
  itch: 'https://qazxcdew100.itch.io/njo4ru4g3j4',
  youtube: 'https://www.youtube.com/@%E8%B3%A3%E8%90%8C%E5%B0%8F%E8%9C%A5%E8%9C%B4'
};
const LANG_NAMES = { 'zh-TW': '繁體中文', 'zh-CN': '简体中文', en: 'English', ja: '日本語', ko: '한국어' };
// 區塊順序固定（不受 script 載入順序影響）
const SECTION_ORDER = ['top', 'news', 'movie', 'heroes', 'game', 'music', 'download'];

// localStorage 在私密視窗或被擋時會丟錯：一律包起來，讀不到就當第一次來
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};

const G_LANG = (() => {
  const ok = l => SITE.langs.includes(l);
  let q = null;
  try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  if (q && ok(q)) { LS.set('site_lang', q); return q; }
  const s = LS.get('site_lang');
  if (s && ok(s)) return s;
  const n = (navigator.language || 'zh-TW').toLowerCase();
  if (n.startsWith('zh')) return /cn|hans|sg/.test(n) ? 'zh-CN' : 'zh-TW';
  return SITE.langs.find(l => n.startsWith(l)) || 'en';
})();

function tx(o) { return o ? (o[G_LANG] != null ? o[G_LANG] : o['zh-TW']) : ''; }
function t(key, vars) {
  let s = SITE.ui[key] ? tx(SITE.ui[key]) : key;
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

// ---------- 背景音樂：主選單 BGM。duck()／unduck() 可以疊加，全部結束才淡回 ----------
const SiteAudio = {
  el: null, vol: 0.45, duckCount: 0, enabled: false, _raf: 0,
  start() {
    if (!this.el) { this.el = new Audio('media/bgm_menu.mp3'); this.el.loop = true; this.el.volume = 0; }
    const p = this.el.play(); if (p && p.catch) p.catch(() => {});
    this.fadeTo(this.duckCount ? 0 : this.vol);
  },
  fadeTo(v, ms) {
    if (!this.el) return;
    cancelAnimationFrame(this._raf);
    // 每次淡入淡出都有編號：舊的保險計時器晚到時不能蓋掉新的音量（換曲時會先淡回、又馬上淡出）
    const id = this._fid = (this._fid || 0) + 1;
    const el = this.el, from = el.volume, t0 = performance.now(), d = ms || 600;
    const step = now => { if (id !== this._fid) return; const k = Math.min(1, (now - t0) / d); el.volume = Math.max(0, Math.min(1, from + (v - from) * k)); if (k < 1) this._raf = requestAnimationFrame(step); };
    this._raf = requestAnimationFrame(step);
    // 背景分頁裡 requestAnimationFrame 不會跑：保險起見到時間直接設定
    setTimeout(() => { if (id === this._fid && el.volume !== v && performance.now() - t0 >= d) el.volume = Math.max(0, Math.min(1, v)); }, d + 50);
  },
  setEnabled(on) {
    this.enabled = on; LS.set('site_sound', on ? '1' : '0');
    if (on) this.start(); else if (this.el) { this.fadeTo(0, 400); setTimeout(() => { if (!this.enabled && this.el) this.el.pause(); }, 450); }
    renderSoundBtn();
  },
  duck() { this.duckCount++; if (this.el) this.fadeTo(0, 500); },
  unduck() { this.duckCount = Math.max(0, this.duckCount - 1); if (!this.duckCount && this.el && this.enabled) this.fadeTo(this.vol); }
};
document.addEventListener('visibilitychange', () => {
  if (!SiteAudio.el) return;
  if (document.hidden) SiteAudio.el.pause();
  else if (SiteAudio.enabled) { const p = SiteAudio.el.play(); if (p && p.catch) p.catch(() => {}); }
});
function renderSoundBtn() {
  const b = $('#sndBtn'); if (!b) return;
  b.classList.toggle('on', SiteAudio.enabled); b.setAttribute('aria-pressed', SiteAudio.enabled ? 'true' : 'false');
  b.innerHTML = `<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span><span>${esc(t(SiteAudio.enabled ? 'sound_on' : 'sound_off'))}</span>`;
}

// ---------- 區塊登記與繪製 ----------
const SECTIONS = {};
function registerSection(id, title, outline, render) { SECTIONS[id] = { id, title, outline, render }; }
let revealIO = null;
function revealAll(root) {
  const els = root.classList && root.classList.contains('rv') ? [root] : [];
  for (const e of els.concat($$('.rv', root))) { if (revealIO) revealIO.observe(e); else e.classList.add('in'); }
}

function renderTop(el) {
  el.innerHTML = `<div class="kv" aria-hidden="true"></div><div class="shade"></div><canvas aria-hidden="true"></canvas>
    <div class="center">
      <h1 class="logo"><b>${esc(t('name1'))}</b><small>${esc(t('name2'))}</small></h1>
      <p class="tag">${esc(t('site_desc'))}</p>
      <div class="play"><a class="gbtn big" href="${LINKS.play}" target="_blank" rel="noopener">${esc(t('play'))}</a><small>${esc(t('play_sub'))}</small></div>
      <div class="subs"><a class="obtn" href="${LINKS.apk}" target="_blank" rel="noopener">${esc(t('apk'))}</a><a class="obtn" href="${LINKS.itch}" target="_blank" rel="noopener">${esc(t('itch'))}</a></div>
    </div>
    <div class="badge">${esc(t('latest', { v: latestName() }))}</div>
    <div class="scroll">${esc(t('scroll'))}</div>`;
  embers($('canvas', el));
}
function latestName() { const n = SITE.news[0]; return n ? tx(n.name) : SITE.version.name; }

// 首頁的光點粒子（往上飄的金色與水晶色碎光）
function embers(cv) {
  if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = cv.getContext('2d'); let W = 0, H = 0, ps = [];
  const fit = () => { const r = devicePixelRatio > 1.5 ? 1.5 : devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); };
  const spawn = y => ({ x: Math.random() * W, y: y == null ? H + 10 : y, r: 0.6 + Math.random() * 2.2, v: 0.25 + Math.random() * 0.9, w: Math.random() * 6.28, c: Math.random() < 0.7 ? '241,217,160' : '127,214,232', a: 0.3 + Math.random() * 0.6 });
  fit(); addEventListener('resize', fit);
  const N = W < 768 ? 40 : 90;
  for (let i = 0; i < N; i++) ps.push(spawn(Math.random() * H));
  let vis = true;
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(cv);
  const loop = () => {
    requestAnimationFrame(loop); if (!vis || document.hidden) return;
    g.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.y -= p.v; p.w += 0.02; p.x += Math.sin(p.w) * 0.3;
      if (p.y < -10) Object.assign(p, spawn());
      const k = Math.min(1, p.y / H * 1.4);
      g.beginPath(); g.fillStyle = `rgba(${p.c},${p.a * k})`; g.shadowColor = `rgba(${p.c},.9)`; g.shadowBlur = 8; g.arc(p.x, p.y, p.r, 0, 6.283); g.fill();
    }
  };
  loop();
}

function buildPage() {
  const main = $('#main'), nav = $('#sidenav');
  registerSection('top', t('nav_top'), '', renderTop);
  for (const id of SECTION_ORDER) {
    const s = SECTIONS[id]; if (!s) continue;
    const sec = document.createElement('section'); sec.id = 's-' + id; sec.className = 'sec';
    if (id === 'top') s.render(sec);
    else {
      sec.innerHTML = `<header class="sh rv"><span class="ol" aria-hidden="true">${esc(s.outline)}</span><h2>${esc(s.title)}</h2></header><div class="body"></div>`;
      try { s.render($('.body', sec)); } catch (e) { console.error('區塊繪製失敗：' + id, e); }
    }
    main.appendChild(sec);
    const a = document.createElement('a'); a.href = '#s-' + id; a.dataset.id = id; a.innerHTML = `<span>${esc(t('nav_' + id))}</span>`;
    nav.appendChild(a);
  }
  $('#foot').innerHTML = `<div class="fl">${esc(t('name1'))}</div><div>${esc(t('name2'))}</div>
    <div class="links"><a class="obtn" href="${LINKS.play}" target="_blank" rel="noopener">${esc(t('play'))}</a><a class="obtn" href="${LINKS.youtube}" target="_blank" rel="noopener">${esc(t('youtube'))}</a></div>
    <p>${esc(t('foot_note'))}</p><p>© 2026 碎界守望：萬界之心</p>`;
}

function initNav() {
  const links = $$('#sidenav a'), hdr = $('#hdr'), nav = $('#sidenav'), nb = $('#navBtn');
  const io = new IntersectionObserver(es => {
    for (const e of es) if (e.isIntersecting) for (const a of links) a.classList.toggle('on', a.dataset.id === e.target.id.slice(2));
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const s of $$('#main > section')) io.observe(s);
  const onScroll = () => hdr.classList.toggle('solid', scrollY > innerHeight * 0.6);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  nb.setAttribute('aria-label', t('menu'));
  nb.addEventListener('click', () => { const o = !nav.classList.contains('open'); nav.classList.toggle('open', o); nb.setAttribute('aria-expanded', o ? 'true' : 'false'); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('open'); nb.setAttribute('aria-expanded', 'false'); } });
  // 語言選單
  const lb = $('#langBtn'), lm = $('#langMenu');
  lb.setAttribute('aria-label', t('language'));
  lm.innerHTML = SITE.langs.map(l => `<li><button type="button" data-l="${l}" class="${l === G_LANG ? 'on' : ''}" lang="${l}">${LANG_NAMES[l]}</button></li>`).join('');
  lb.addEventListener('click', e => { e.stopPropagation(); lm.hidden = !lm.hidden; lb.setAttribute('aria-expanded', lm.hidden ? 'false' : 'true'); });
  document.addEventListener('click', () => { lm.hidden = true; lb.setAttribute('aria-expanded', 'false'); });
  lm.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    LS.set('site_lang', b.dataset.l);
    const u = new URL(location.href); u.searchParams.set('lang', b.dataset.l); location.href = u.toString();
  });
  $('#sndBtn').addEventListener('click', () => SiteAudio.setEnabled(!SiteAudio.enabled));
  renderSoundBtn();
}

// 讀取畫面：這一版有的英雄法陣隨機輪流出現，一直慢慢轉；每 7 秒換一張，新舊兩層交叉淡化；沒有法陣圖的舊版用金色法陣徽記
function initRunes(ld) {
  const rs = (SITE.runes || []).slice(), box = $('.runes', ld);
  if (!rs.length || !box) return;
  box.hidden = false; $('.sigil', ld).style.display = 'none';
  const layers = $$('i', box);
  // 變數裡的相對網址會被當成相對於 css/ 資料夾，所以換成完整網址；先預載，轉場時不會閃空白
  for (const r of rs) { const im = new Image(); im.src = r.src; }
  // 洗牌：每次進站順序都不同，一輪內不重複
  for (let i = rs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rs[i], rs[j]] = [rs[j], rs[i]]; }
  let n = 0, cur = 0;
  const next = () => {
    if (!document.body.contains(box)) return;
    const r = rs[n++ % rs.length], old = layers[cur];
    cur = 1 - cur;
    const el = layers[cur];
    el.style.setProperty('--rs', 'url("' + new URL(r.src, location.href).href + '")'); el.style.setProperty('--rc', r.color || '#c9a96a');
    el.classList.add('on');
    old.classList.remove('on');
    if (rs.length > 1) setTimeout(next, 7000);
  };
  next();
}

function initLoader() {
  const ld = $('#loader'), bar = $('.bar i', ld);
  initRunes(ld);
  document.body.classList.add('locked');
  let k = 0; const tick = setInterval(() => { k = Math.min(90, k + 7); bar.style.width = k + '%'; }, 80);
  const show = () => { clearInterval(tick); bar.style.width = '100%'; ld.classList.add('ready'); $('.enter', ld).hidden = false; $('#enterSound').focus({ preventScroll: true }); };
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([Promise.all([fonts, new Promise(r => document.readyState === 'complete' ? r() : addEventListener('load', r))]), new Promise(r => setTimeout(r, 4000))]).then(() => setTimeout(show, 300));
  const go = sound => {
    ld.classList.add('out'); document.body.classList.remove('locked');
    if (sound) SiteAudio.setEnabled(true); else { SiteAudio.enabled = false; renderSoundBtn(); }
    setTimeout(() => { ld.remove(); }, 1200);
  };
  $('#enterSound').addEventListener('click', () => go(true));
  $('#enterMute').addEventListener('click', () => go(false));
}

const Site = {
  ready: false,
  boot() {
    document.documentElement.lang = G_LANG;
    document.title = t('site_title');
    for (const e of $$('[data-t]')) e.textContent = t(e.dataset.t);
    // 記住的「開」只是喇叭鈕的初始狀態；瀏覽器規定一定要點過才能出聲，所以每次都要經過「點擊進入」
    SiteAudio.enabled = false;
    if ('IntersectionObserver' in window) revealIO = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
    buildPage(); initNav(); initLoader(); revealAll($('#main'));
    this.ready = true;
  }
};
