'use strict';
// ================= 最新消息（NEWS）、影片（MOVIE）、遊戲介紹（GAME）、下載與更新紀錄（DOWNLOAD） =================
const HERO_BY_KEY = Object.fromEntries(SITE.heroes.map(h => [h.key, h]));
const heroName = k => { const x = SITE.text[G_LANG].heroes[k]; return x ? x.name : k; };

// ---------- 最新消息：每次改版一張卡，左右滑；點卡片跳到下面那一版的更新紀錄 ----------
registerSection('news', t('h_news'), 'NEWS', el => {
  el.innerHTML = `<div class="news rv"><button class="nav prev" type="button" aria-label="${esc(t('prev'))}">‹</button>
    <div class="ntrack">${SITE.news.map((n, i) => `
      <article class="ncard frame" tabindex="0" role="button" data-name="${esc(n.name['zh-TW'])}">
        <div class="nhead"><time>${esc(n.date.replace(/-/g, '.'))}</time><h3>${esc(tx(n.name))}</h3>${i === 0 ? '<span class="new">NEW</span>' : ''}</div>
        ${n.heroes.length ? `<div class="nheroes"><small>${esc(t('new_heroes'))}</small>${n.heroes.filter(k => HERO_BY_KEY[k]).map(k => `<span class="av"><img src="${HERO_BY_KEY[k].avatar}" alt="" loading="lazy"><em>${esc(heroName(k))}</em></span>`).join('')}</div>` : ''}
        <ul>${(n.points[G_LANG] || n.points['zh-TW']).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
        <span class="more">${esc(t('news_more'))}</span>
      </article>`).join('')}</div>
    <button class="nav next" type="button" aria-label="${esc(t('next'))}">›</button></div>`;
  const tr = $('.ntrack', el);
  $('.prev', el).addEventListener('click', () => tr.scrollBy({ left: -tr.clientWidth * 0.8, behavior: 'smooth' }));
  $('.next', el).addEventListener('click', () => tr.scrollBy({ left: tr.clientWidth * 0.8, behavior: 'smooth' }));
  const open = card => {
    const d = $$('#s-download details').find(x => x.dataset.name === card.dataset.name); if (!d) return;
    d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  tr.addEventListener('click', e => { const c = e.target.closest('.ncard'); if (c) open(c); });
  tr.addEventListener('keydown', e => { const c = e.target.closest('.ncard'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(c); } });
});

// ---------- 影片：底片框播放器（YouTube），分頁切換宣傳影片／改版介紹／微電影 ----------
const Movie = {
  player: null, ducked: false, apiP: null,
  noYT: /[?&]noyt=1/.test(location.search),
  onState(s) {
    // 1 播放中；0 結束、2 暫停
    if (s === 1 && !this.ducked) { this.ducked = true; SiteAudio.duck(); }
    else if ((s === 0 || s === 2) && this.ducked) { this.ducked = false; SiteAudio.unduck(); }
  },
  api() {
    if (this.noYT) return Promise.reject(new Error('noyt'));
    if (this.apiP) return this.apiP;
    this.apiP = new Promise((res, rej) => {
      if (window.YT && YT.Player) return res();
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
      const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => rej(new Error('yt')); document.head.appendChild(s);
      setTimeout(() => rej(new Error('timeout')), 8000);
    });
    return this.apiP;
  },
  poster(box, v) {
    if (this.ducked) { this.ducked = false; SiteAudio.unduck(); }
    if (this.player && this.player.destroy) { try { this.player.destroy(); } catch (e) {} this.player = null; }
    box.innerHTML = `<button class="poster" type="button" aria-label="${esc(t('play_video'))}"><img src="https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg" alt="" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${v.id}/hqdefault.jpg'"><span class="pbtn"></span></button>
      <div class="ptitle">${esc(tx(v.title))}</div>
      ${this.noYT ? `<a class="ytlink" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">${esc(t('watch_on_yt'))}</a>` : ''}`;
    $('.poster', box).addEventListener('click', () => this.play(box, v));
  },
  play(box, v) {
    this.api().then(() => {
      const holder = document.createElement('div'); box.innerHTML = ''; box.appendChild(holder);
      this.player = new YT.Player(holder, { videoId: v.id, host: 'https://www.youtube-nocookie.com', playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1 },
        events: { onStateChange: e => this.onState(e.data) } });
    }).catch(() => {
      if (!$('.ytlink', box)) box.insertAdjacentHTML('beforeend', `<a class="ytlink" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener">${esc(t('watch_on_yt'))}</a>`);
    });
  }
};
window.Movie = Movie;

registerSection('movie', t('h_movie'), 'MOVIE', el => {
  const order = SITE.news.map(n => n.ver).concat(['base']);
  const cats = ['film', 'update', 'promo'].filter(c => SITE.videos.some(v => v.cat === c));
  const byCat = c => SITE.videos.filter(v => v.cat === c).sort((a, b) => order.indexOf(a.ver) - order.indexOf(b.ver));
  el.innerHTML = `<div class="movie rv">
      <div class="tabs" role="tablist">${cats.map((c, i) => `<button type="button" role="tab" data-c="${c}" aria-selected="${i === 0}">${esc(t('cat_' + c))}</button>`).join('')}</div>
      <div class="film"><div class="player"></div></div>
      ${cats.map((c, i) => `<div class="vlist" data-c="${c}"${i ? ' hidden' : ''}>${byCat(c).map(v => `
        <button type="button" class="vthumb" data-id="${v.id}"><img src="https://i.ytimg.com/vi/${v.id}/mqdefault.jpg" alt=""><span>${esc(tx(v.title))}</span></button>`).join('')}</div>`).join('')}
    </div>`;
  const box = $('.player', el), find = id => SITE.videos.find(v => v.id === id);
  const select = id => { for (const b of $$('.vthumb', el)) b.classList.toggle('on', b.dataset.id === id); Movie.poster(box, find(id)); };
  $('.tabs', el).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $$('.tabs button', el)) x.setAttribute('aria-selected', x === b ? 'true' : 'false');
    for (const l of $$('.vlist', el)) l.hidden = l.dataset.c !== b.dataset.c;
    const first = $(`.vlist[data-c="${b.dataset.c}"] .vthumb`, el); if (first) select(first.dataset.id);
  });
  el.addEventListener('click', e => { const b = e.target.closest('.vthumb'); if (b) { select(b.dataset.id); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
  const first = $('.vthumb', el); if (first) select(first.dataset.id);
  // 還沒公開的影片（YouTube 排程中）拿不到縮圖，會回一張 120×90 的灰色預設圖：先藏起來，公開後自然就會出現
  for (const im of $$('.vthumb img', el)) {
    const check = () => {
      if (im.naturalWidth !== 120) return;
      const b = im.closest('.vthumb'); b.hidden = true;
      if (b.classList.contains('on')) { const nx = $$('.vlist:not([hidden]) .vthumb', el).find(x => !x.hidden); if (nx) select(nx.dataset.id); }
      for (const tab of $$('.tabs button', el)) tab.hidden = !$$(`.vlist[data-c="${tab.dataset.c}"] .vthumb`, el).some(x => !x.hidden);
    };
    if (im.complete) check(); else { im.addEventListener('load', check); im.addEventListener('error', () => { Object.defineProperty(im, 'naturalWidth', { value: 120 }); check(); }); }
  }
});

// ---------- 遊戲介紹：玩法圖卡（左右交錯）＋這一版有的模式 ----------
registerSection('game', t('h_game'), 'GAME', el => {
  const cards = [['heart', 'g1'], ['heroes', 'g2'], ['awaken', 'g3'], ['boss', 'g4']];
  const mi = { normal: 'Ⅰ', endless: '∞', abyss: '◈', drama: '✧' };
  el.innerHTML = `<div class="gcards">${cards.map(([img, k], i) => `
      <article class="gcard rv${i % 2 ? ' flip' : ''}">
        <div class="gimg frame"><img src="assets/game/${img}.webp" alt="" loading="lazy"></div>
        <div class="gtxt"><span class="gno">0${i + 1}</span><h3>${esc(t(k + '_t'))}</h3><p>${esc(t(k + '_d'))}</p></div>
      </article>`).join('')}</div>
    <h3 class="subh rv">${esc(t('game_modes'))}</h3>
    <div class="modes rv">${SITE.modes.map(m => `
      <div class="mode frame" data-m="${m}"><i>${mi[m] || '◆'}</i><b>${esc(t('mode_' + m))}</b><p>${esc(t('mode_' + m + '_d'))}</p></div>`).join('')}</div>`;
});

// ---------- 下載與更新紀錄 ----------
registerSection('download', t('h_download'), 'DOWNLOAD', el => {
  const zh = SITE.text['zh-TW'].changelog, cl = SITE.text[G_LANG].changelog;
  const ico = {
    web: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/></svg>',
    apk: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M10 18.5h4"/></svg>',
    itch: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9l2-5h12l2 5M4 9v10h16V9M4 9h16M9 13h6"/></svg>'
  };
  el.innerHTML = `<div class="dl rv">
      <a class="plat frame" href="${LINKS.play}" target="_blank" rel="noopener">${ico.web}<b>${esc(t('dl_web'))}</b><small>${esc(t('dl_web_sub'))}</small></a>
      <a class="plat frame" href="${LINKS.apk}" target="_blank" rel="noopener">${ico.apk}<b>${esc(t('dl_apk'))}</b><small>${esc(t('dl_apk_sub'))}</small></a>
      <a class="plat frame" href="${LINKS.itch}" target="_blank" rel="noopener">${ico.itch}<b>${esc(t('dl_itch'))}</b><small>${esc(t('dl_itch_sub'))}</small></a>
    </div>
    <h3 class="subh rv">${esc(t('changelog'))}</h3>
    <div class="cl rv">${cl.map((c, i) => `
      <details data-name="${esc(zh[i] ? zh[i].name : c.name)}"${i === 0 ? ' open' : ''}>
        <summary><time>${esc(c.date)}</time><b>${esc(c.name)}</b></summary>
        <ul>${c.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      </details>`).join('')}</div>`;
});
