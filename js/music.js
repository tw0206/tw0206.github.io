'use strict';
// ================= 音樂：唱片風播放器（曲目列表、播放／暫停、上下首、進度條） =================
// 播放時背景音樂避讓；停止或暫停後恢復。同時只會有一個聲音在播。
const MusicPlayer = (() => {
  let audio = null, idx = -1, ducked = false, el = null;
  const list = () => SITE.music;
  const fmt = s => isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00';

  function setDuck(on) {
    if (on && !ducked) { ducked = true; SiteAudio.duck(); }
    else if (!on && ducked) { ducked = false; SiteAudio.unduck(); }
  }
  function ui() {
    if (!el) return;
    const m = list()[idx], playing = !!(audio && !audio.paused);
    el.classList.toggle('playing', playing);
    $('.mp-play', el).setAttribute('aria-label', playing ? 'pause' : 'play');
    $('.mp-title', el).textContent = m ? tx(m.title) : '';
    $('.mp-note', el).textContent = m ? tx(m.note) : '';
    for (const li of $$('.mlist button', el)) li.classList.toggle('on', +li.dataset.i === idx);
  }
  function load(i) {
    // 換曲：只把舊的那首停掉，不讓背景音樂先淡回來（新的那首馬上就要播）
    release();
    idx = (i + list().length) % list().length;
    const a = new Audio(list()[idx].file); a.preload = 'auto'; audio = a;
    // 換曲時舊的那首會晚一點才送出 pause 事件：只理會目前這一首的事件
    a.addEventListener('timeupdate', () => { if (audio === a) tick(); });
    a.addEventListener('ended', () => { if (audio === a) { load(idx + 1); play(); } });
    a.addEventListener('pause', () => { if (audio === a) { setDuck(false); ui(); } });
    a.addEventListener('play', () => { if (audio === a) { setDuck(true); ui(); } });
    ui();
  }
  function play() {
    if (!audio) load(0);
    setDuck(true);
    const a = audio, p = a.play(); if (p && p.catch) p.catch(() => { if (audio === a) { setDuck(false); ui(); } });
    ui();
  }
  function pause() { if (audio) audio.pause(); setDuck(false); ui(); }
  function release() {
    if (audio) { const a = audio; audio = null; a.pause(); a.removeAttribute('src'); a.load(); }
  }
  function stop() { release(); setDuck(false); ui(); }
  function tick() {
    if (!audio || !el) return;
    const d = audio.duration || 0, c = audio.currentTime || 0;
    $('.mp-bar i', el).style.width = (d ? c / d * 100 : 0) + '%';
    $('.mp-time', el).textContent = fmt(c) + ' / ' + fmt(d);
  }
  function mount(root) {
    el = root;
    $('.mp-play', el).addEventListener('click', () => (audio && !audio.paused ? pause() : play()));
    $('.mp-prev', el).addEventListener('click', () => { load(idx - 1); play(); });
    $('.mp-next', el).addEventListener('click', () => { load(idx + 1); play(); });
    $('.mp-bar', el).addEventListener('click', e => {
      if (!audio || !audio.duration) return;
      const b = e.currentTarget.getBoundingClientRect();
      audio.currentTime = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * audio.duration;
    });
    $('.mlist', el).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { load(+b.dataset.i); play(); } });
    idx = 0; ui();
  }
  return { mount, play, pause, stop, get index() { return idx; }, get playing() { return !!(audio && !audio.paused); } };
})();
window.MusicPlayer = MusicPlayer;

registerSection('music', t('h_music'), 'MUSIC', el => {
  if (!SITE.music.length) { el.closest('section') && (el.innerHTML = ''); return; }
  el.innerHTML = `<div class="mp rv">
      <div class="disc-wrap"><div class="disc"><img src="assets/key_v.webp" alt=""></div><div class="arm"></div></div>
      <div class="mp-main">
        <p class="mp-title"></p><p class="mp-note"></p>
        <div class="mp-ctl">
          <button type="button" class="mp-prev" aria-label="${esc(t('prev'))}">⏮</button>
          <button type="button" class="mp-play" aria-label="play"></button>
          <button type="button" class="mp-next" aria-label="${esc(t('next'))}">⏭</button>
          <span class="mp-time">0:00 / 0:00</span>
        </div>
        <div class="mp-bar"><i></i></div>
        <ol class="mlist">${SITE.music.map((m, i) => `<li><button type="button" data-i="${i}"><em>${String(i + 1).padStart(2, '0')}</em>${esc(tx(m.title))}</button></li>`).join('')}</ol>
      </div>
    </div>`;
  MusicPlayer.mount($('.mp', el));
});
