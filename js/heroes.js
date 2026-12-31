'use strict';
// ================= 英雄名冊（陣營分頁＋頭像格）與英雄詳細頁（立繪、故事、語音、技能短片） =================
// 網址 #hero=<key> 會直接打開那位英雄；返回鍵或 Esc 關閉。技能短片只在詳細頁打開、選到那一招時才載入。
const HEROES_UI = (() => {
  const HT = () => SITE.text[G_LANG].heroes;
  const SLOT_KEYS = ['q', 'w', 'e', 'r', 'aw'];
  let dlg = null, cur = null, voice = null, voiceDucked = false;

  const iconOf = s => (s && s.icon && s.icon.indexOf('<') < 0 ? s.icon : '');
  // 技能圖示：遊戲的圖片檔（build_site 複製到 media/icons）優先，沒有就用表情符號
  const iconHtml = s => (s && s.img ? `<img src="${s.img}" alt="">` : esc(iconOf(s)));

  function stopVoice() {
    if (voice) { try { voice.pause(); } catch (e) {} voice = null; }
    if (voiceDucked) { voiceDucked = false; SiteAudio.unduck(); }
    if (dlg) for (const b of $$('.vbtn', dlg)) b.classList.remove('on');
  }
  function playVoice(h, v, btn) {
    stopVoice();
    const a = new Audio(h.voice[v]); voice = a;
    voiceDucked = true; SiteAudio.duck();
    btn.classList.add('on');
    const end = () => { if (voice === a) stopVoice(); };
    a.addEventListener('ended', end); a.addEventListener('error', end);
    const p = a.play(); if (p && p.catch) p.catch(end);
  }

  function skillPanel(h, slot) {
    const d = HT()[h.key], box = $('.skp', dlg), vid = $('.skv video', dlg);
    for (const b of $$('.skb', dlg)) b.setAttribute('aria-selected', b.dataset.s === slot ? 'true' : 'false');
    vid.src = h.clips[slot]; vid.loop = true; vid.muted = true; vid.playsInline = true;
    const p = vid.play(); if (p && p.catch) p.catch(() => {});
    if (slot === 'aw') {
      box.innerHTML = `<h4>${esc(t('awaken'))}<small>${esc(t('awaken_r'))}</small></h4>
        <ul class="awl">${d.awaken.map(a => `<li><b>${esc(a.name)}</b><p>${esc(a.desc)}</p></li>`).join('')}</ul>`;
    } else {
      const s = d.skills['qwer'.indexOf(slot)] || {};
      box.innerHTML = `<h4><span class="ski">${iconHtml(s)}</span>${esc(s.name || '')}<small>${slot.toUpperCase()}</small></h4><p>${esc(s.desc || '')}</p>`;
    }
  }

  function render(h) {
    const d = HT()[h.key];
    const i = SITE.heroes.indexOf(h), n = SITE.heroes.length;
    const vlab = v => v === 'pick' ? t('v_pick') : v === 'die' ? t('v_die') : v.toUpperCase();
    dlg.style.setProperty('--hc', h.color || 'var(--gold)');
    dlg.innerHTML = `<div class="hd-bg" style="background-image:url('${h.still}')"></div>
      <div class="hd-in">
      <figure class="hd-art"><img class="hd-img" src="${h.portrait}" alt="${esc(d.name)}">
          ${h.skin ? `<div class="skin" role="group"><button type="button" data-k="0" aria-pressed="true">${esc(t('skin_classic'))}</button><button type="button" data-k="1" aria-pressed="false">${esc(t('skin_xmas'))}</button></div>` : ''}
      </figure>
        <div class="hd-txt">
          <p class="hd-ttl">${esc(d.title)}</p>
          <h3 class="hd-name">${esc(d.name)}</h3>
          <p class="hd-meta"><span>${esc(d.realm)}</span><span>${esc(d.role)}</span>${d.attr ? `<span>${esc(d.attr)}</span>` : ''}</p>
          <div class="hd-story"><h4>${esc(t('story'))}</h4><p>${esc(d.story).replace(/\n+/g, '</p><p>')}</p></div>
          <div class="hd-voice"><h4>${esc(t('voice'))}</h4>${VOICES_ORDER.map(v => `<button type="button" class="vbtn" data-v="${v}">${esc(vlab(v))}</button>`).join('')}</div>
          <div class="hd-sk"><h4>${esc(t('skills'))}</h4>
            <div class="skbs" role="tablist">${SLOT_KEYS.map(s => {
              const sk = s === 'aw' ? null : d.skills['qwer'.indexOf(s)];
              return `<button type="button" class="skb${s === 'aw' ? ' aw' : ''}" role="tab" data-s="${s}" aria-selected="false"><i>${sk ? iconHtml(sk) : '✦'}</i><span>${s === 'aw' ? esc(t('awaken')) : s.toUpperCase()}</span></button>`;
            }).join('')}</div>
            <div class="skv"><video preload="none" muted loop playsinline></video></div>
            <div class="skp"></div>
          </div>
        </div>
      </div>
      <button type="button" class="hd-x" aria-label="${esc(t('close'))}">×</button>
      <button type="button" class="hd-nav hd-prev" aria-label="${esc(t('prev'))}" data-k="${SITE.heroes[(i + n - 1) % n].key}">‹</button>
      <button type="button" class="hd-nav hd-next" aria-label="${esc(t('next'))}" data-k="${SITE.heroes[(i + 1) % n].key}">›</button>`;
    $('.hd-in', dlg).scrollTop = 0;
    skillPanel(h, 'q');
  }

  const VOICES_ORDER = ['pick', 'q', 'w', 'e', 'r', 'die'];

  function show(key, push) {
    const h = SITE.heroes.find(x => x.key === key); if (!h) return;
    stopVoice();
    const wasOpen = !!cur;
    cur = h; render(h);
    if (!wasOpen) { dlg.hidden = false; document.documentElement.classList.add('noscroll'); requestAnimationFrame(() => dlg.classList.add('on')); }
    const want = '#hero=' + key;
    if (location.hash !== want) { if (push && !wasOpen) history.pushState({ hero: key }, '', want); else history.replaceState({ hero: key }, '', want); }
  }
  function hide(fromHistory) {
    if (!cur) return;
    stopVoice();
    const v = $('.skv video', dlg); if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    cur = null; dlg.classList.remove('on'); document.documentElement.classList.remove('noscroll');
    setTimeout(() => { if (!cur) { dlg.hidden = true; dlg.innerHTML = ''; } }, 350);
    if (!fromHistory && /^#hero=/.test(location.hash)) {
      if (history.state && history.state.hero) history.back();
      else history.replaceState(null, '', location.pathname + location.search);
    }
  }
  const fromHash = () => { const m = /^#hero=([\w-]+)/.exec(location.hash); return m ? m[1] : null; };

  function init() {
    dlg = document.createElement('div'); dlg.id = 'heroDlg'; dlg.hidden = true;
    dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) { if (e.target === dlg || e.target.classList.contains('hd-bg')) hide(); return; }
      if (b.classList.contains('hd-x')) hide();
      else if (b.classList.contains('hd-nav')) show(b.dataset.k, false);
      else if (b.classList.contains('vbtn')) { if (b.classList.contains('on')) stopVoice(); else playVoice(cur, b.dataset.v, b); }
      else if (b.classList.contains('skb')) skillPanel(cur, b.dataset.s);
      else if (b.closest('.skin')) {
        for (const x of $$('.skin button', dlg)) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
        $('.hd-img', dlg).src = b.dataset.k === '1' ? cur.skin : cur.portrait;
      }
    });
    document.addEventListener('keydown', e => {
      if (!cur) return;
      if (e.key === 'Escape') hide();
      else if (e.key === 'ArrowLeft') $('.hd-prev', dlg).click();
      else if (e.key === 'ArrowRight') $('.hd-next', dlg).click();
    });
    window.addEventListener('popstate', () => { const k = fromHash(); if (k) show(k, false); else hide(true); });
    window.addEventListener('hashchange', () => { const k = fromHash(); if (k) show(k, false); else hide(true); });
    const k = fromHash(); if (k) show(k, false);
  }

  return { show, hide, init, get current() { return cur; }, stopVoice };
})();
window.HEROES_UI = HEROES_UI;

registerSection('heroes', t('h_heroes'), 'HEROES', el => {
  const HT = SITE.text[G_LANG].heroes;
  const realms = [];
  for (const h of SITE.heroes) if (!realms.includes(h.realm)) realms.push(h.realm);
  const realmName = r => { const h = SITE.heroes.find(x => x.realm === r); return h ? HT[h.key].realm : r; };
  el.innerHTML = `<div class="roster rv">
      <div class="tabs" role="tablist"><button type="button" role="tab" data-r="" aria-selected="true">${esc(t('all'))}</button>${realms.map(r => `<button type="button" role="tab" data-r="${esc(r)}" aria-selected="false">${esc(realmName(r))}</button>`).join('')}</div>
      <div class="hgrid">${SITE.heroes.map(h => `
        <button type="button" class="hcard" data-k="${h.key}" data-r="${esc(h.realm)}" style="--hc:${esc(h.color || '#c9a96a')}" aria-label="${esc(HT[h.key].name)}">
          <span class="hpic"><img src="${h.avatar}" alt="" loading="lazy"></span>
          <span class="hnm">${esc(HT[h.key].name)}</span><small>${esc(HT[h.key].role)}</small>
        </button>`).join('')}</div>
    </div>`;
  $('.tabs', el).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $$('.tabs button', el)) x.setAttribute('aria-selected', x === b ? 'true' : 'false');
    for (const c of $$('.hcard', el)) c.hidden = !!b.dataset.r && c.dataset.r !== b.dataset.r;
  });
  $('.hgrid', el).addEventListener('click', e => { const c = e.target.closest('.hcard'); if (c) HEROES_UI.show(c.dataset.k, true); });
  HEROES_UI.init();
});
