/* XP portfolio: original canvas / scroll choreography, inspired by wodniack.dev.
   Uses XPScroll for batched geometry reads. No animation library or remote runtime. */
(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const smooth = value => { const x = clamp(value); return x * x * (3 - 2 * x); };
  const motion = () => !reduced.matches && !document.hidden && !document.querySelector('dialog[open]');
  const animate = (element, frames, duration = 550) => {
    if (reduced.matches) return;
    element.animate(frames, { duration, easing: 'cubic-bezier(.22,1,.36,1)' });
  };

  // White is the new default, including visitors with a legacy yellow preference.
  const contrast = $('.contrast-toggle');
  function setTheme(paper) {
    document.body.classList.toggle('contrasted', paper);
    document.body.classList.toggle('theme-yellow', !paper);
    contrast.setAttribute('aria-pressed', String(paper));
    contrast.title = paper ? '切换为暖黄色' : '切换为灰白色';
    $('meta[name="theme-color"]').content = paper ? '#ffffff' : '#f4c95d';
  }
  setTheme(true);
  contrast.addEventListener('click', () => {
    const white = !document.body.classList.contains('contrasted'); setTheme(white);
  });

  // Rolling type: measured display faces turn into italic faces, glyph by glyph.
  const words = $$('[data-roll-word]');
  words.forEach(word => {
    const label = word.textContent.trim();
    word.classList.add('roll-word'); word.setAttribute('aria-label', label); word.textContent = '';
    [...label].forEach((letter, index) => {
      const glyph = document.createElement('span'); glyph.className = 'glyph'; glyph.setAttribute('aria-hidden', 'true');
      glyph.style.setProperty('--glyph-delay', index * 24 + 'ms');
      const measure = document.createElement('span'); measure.className = 'glyph-measure'; measure.textContent = letter;
      const drum = document.createElement('span'); drum.className = 'glyph-drum';
      const front = document.createElement('span'); front.className = 'glyph-face glyph-front'; front.textContent = letter;
      const alt = document.createElement('span'); alt.className = 'glyph-face glyph-alt'; alt.textContent = letter.toLowerCase();
      drum.append(front, alt); glyph.append(measure, drum); word.append(glyph);
    });
    const flip = state => { if (!reduced.matches) $$('.glyph', word).forEach(el => el.classList.toggle('is-flipped', state)); };
    word.addEventListener('pointerenter', () => flip(true));
    word.addEventListener('pointerleave', () => flip(false));
    word.closest('a')?.addEventListener('focus', () => flip(true));
    word.closest('a')?.addEventListener('blur', () => flip(false));
  });
  let fitFrame = 0;
  function fitType() {
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(() => {
      $$('.display-line').forEach(line => {
        const mobile = innerWidth <= 700 && !line.classList.contains('contact-title');
        const spans = $$('.roll-word', line), star = $('.display-star', line);
        const usable = line.clientWidth - (innerWidth <= 700 ? 24 : 40);
        const base = innerWidth * .17;
        line.style.setProperty('--display-size', base + 'px');
        const widths = spans.map(span => span.offsetWidth);
        const needed = mobile ? Math.max(...widths) : widths.reduce((a, b) => a + b, 0) + (star?.clientWidth || 0) + innerWidth * .032;
        line.style.setProperty('--display-size', (base * Math.min(1.35, usable / Math.max(1, needed))) + 'px');
      });
      window.XPScroll.request();
    });
  }
  new ResizeObserver(fitType).observe($('.site-shell'));
  document.fonts?.ready.then(fitType); fitType();
  if (!reduced.matches) {
    const introWords = $$('.opening .glyph');
    introWords.forEach((glyph, index) => {
      glyph.animate([{ opacity: 0, transform: 'translateY(35%) rotateX(-30deg)' }, { opacity: 1, transform: 'none' }],
        { duration: 650, delay: index * 28, fill: 'backwards', easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  }
  const consoleNode = $('[data-console]');
  const messages = ['AGENTS / REAL WORK_', 'GAMES / OPEN WORLDS_', 'IDEAS INTO SOFTWARE_'];
  let messageAt = 0, consoleTimer;
  function scheduleConsole() {
    clearTimeout(consoleTimer);
    if (!motion()) return;
    consoleTimer = setTimeout(() => {
      consoleNode.textContent = messages[messageAt++ % messages.length]; scheduleConsole();
    }, 3200);
  }
  scheduleConsole();

  // The carousel leads directly into the original moving type.
  const heading = $('.opening-sequence'), star = $('.display-star',heading);
  window.XPScroll.register('motto-scroll',({height,width})=>{
    const {top,bottom}=heading.getBoundingClientRect();
    if (bottom<0 || top>height) return;
    const p=reduced.matches ? .5 : clamp((height-top)/(height+bottom-top));
    return () => {
      heading.style.setProperty('--motto-x', ((.5-p)*width*.085)+'px');
      heading.style.setProperty('--motto-scale', String(1-Math.abs(.5-p)*.18));
      star.style.setProperty('--star-angle',(360*p)+'deg');
    };
  });

  // Keep each game screen and its introduction together as the wall scrolls.
  const walls = $$('[data-wall]').map(section => ({ section, stage: $('.wall-stage', section), gallery: $('.wall-gallery', section),
    entries: $$('[data-game-entry]', section).map(element => ({ element, video: $('video', element) })),
    counter: $('[data-wall-count]', section), visible: false }));
  const visibility = new IntersectionObserver(entries => {
    entries.forEach(entry => { const wall = walls.find(item => item.section === entry.target); wall.visible = entry.isIntersecting; });
    window.XPScroll.request();
  }, { rootMargin: '150px' });
  walls.forEach(wall => visibility.observe(wall.section));
  reduced.addEventListener('change', () => { walls.forEach(wall => { wall.rendered = false; }); window.XPScroll.request(); });
  function tileVideo(video, active) {
    if (!video) return;
    const play = active && !video.error && motion() && !navigator.connection?.saveData;
    if (video._tilePlaying === play) return;
    video._tilePlaying = play;
    if (!play) { video.pause(); return; }
    if (!video.getAttribute('src')) { video.src = video.dataset.tileVideo; video.load(); }
    if (video.paused) video.play().catch(error => {
      if (error.name === 'AbortError' && video.paused) video._tilePlaying = false;
    });
  }
  $$('[data-tile-video]').forEach(video => {
    video.addEventListener('loadeddata', () => video.classList.add('is-ready'));
    video.addEventListener('error', () => video.classList.remove('is-ready'));
  });
  window.XPScroll.register('kinetic-project-walls', context => {
    const snapshots = walls.map(wall => {
      const bounds = wall.section.getBoundingClientRect();
      return { wall, stageWidth: wall.stage.clientWidth, progress: clamp(-bounds.top / Math.max(1, bounds.height - context.height)) };
    });
    return () => {
      snapshots.forEach(({ wall, progress, stageWidth }) => {
        if (wall.rendered && !wall.visible && !wall.wasVisible) return;
        wall.rendered = true; wall.wasVisible = wall.visible;
        const open = smooth(progress / .14) * (1 - smooth((progress - .89) / .11));
        wall.gallery.style.setProperty('--portal-y', (18 * (1 - open)).toFixed(3) + '%');
        wall.gallery.style.setProperty('--portal-x', (29 * (1 - open)).toFixed(3) + '%');
        wall.gallery.style.setProperty('--portal-radius', (140 * (1 - open)).toFixed(1) + 'px');
        wall.gallery.style.setProperty('--portal-scale', (.78 + open * .22).toFixed(4));
        wall.stage.style.setProperty('--wall-open', open.toFixed(3));
        wall.stage.style.setProperty('--ghost-x', ((progress - .5) * stageWidth * .72).toFixed(2) + 'px');
        wall.stage.style.setProperty('--grid-scale', (.8 + open * .2).toFixed(3));
        const position = clamp((progress - .12) / .76) * (wall.entries.length - 1);
        wall.progress = progress;
        const nearest = Math.round(position);
        const still = reduced.matches;
        wall.entries.forEach(({ element, video }, index) => {
          const offset = index - position;
          const drift = smooth((Math.abs(offset) - .22) / .78);
          const opacity = wall.visible ? open * (1 - drift) : 0;
          const isCurrent = index === nearest;
          const interactive = still || (isCurrent && opacity > .35);
          if (element.inert === interactive) element.inert = !interactive;
          const alpha = still ? '' : opacity.toFixed(3);
          if (element.style.opacity !== alpha) element.style.opacity = alpha;
          tileVideo(video, !still && interactive);
          if (still || opacity < .005) return;
          const y = Math.sign(offset) * drift * context.height * .96 + (1 - open) * 35;
          const z = -100 * drift;
          const transform = `translate3d(-50%,calc(-50% + ${y.toFixed(1)}px),${z.toFixed(1)}px)`;
          if (element.style.transform !== transform) element.style.transform = transform;
          element.style.zIndex = isCurrent ? '1' : '0';
        });
        const count = String(nearest + 1).padStart(2, '0') + ' / ' + String(wall.entries.length).padStart(2, '0');
        if (wall.counter.textContent !== count) wall.counter.textContent = count;
      });
    };
  });

  // Product evidence shares the scroll scheduler with the game wall.
  const productRows = $$('[data-product-wall-row]').map(row => ({
    row,
    card: $('.product-wall-card', row),
    metric: $('.wall-metric', row),
    video: $('[data-tile-video]', row),
    transforms: ['', ''],
    opacities: ['', '']
  }));
  function paintProductLayer(state, index, transform, opacity) {
    const element = index === 0 ? state.card : state.metric;
    if (state.transforms[index] !== transform) {
      element.style.transform = transform;
      state.transforms[index] = transform;
    }
    if (state.opacities[index] !== opacity) {
      element.style.opacity = opacity;
      state.opacities[index] = opacity;
    }
  }
  window.XPScroll.register('product-wall-evidence', context => {
    const still = reduced.matches;
    const compact = context.width <= 760;
    const balanced = document.documentElement.classList.contains('effects-balanced');
    const distance = Math.min(context.height * .55, 380);
    const fadeDistance = Math.min(context.height * .29, 220);
    let playing = null;
    let bestDistance = Infinity;
    const visibleRows = [];
    for (const state of productRows) {
      const bounds = state.row.getBoundingClientRect();
      if (bounds.bottom < -120 || bounds.top > context.height + 120) continue;
      const entry = context.height - bounds.top;
      const cardProgress = smooth(entry / distance);
      const metricProgress = smooth((entry - (compact ? 16 : 46)) / distance);
      const exit = 1 - smooth(bounds.bottom / fadeDistance);
      visibleRows.push({ state, cardProgress, metricProgress, exit });
      if (!state.video || still || cardProgress < .85 || exit > .12) continue;
      const centerDistance = Math.abs(bounds.top + bounds.height / 2 - context.height / 2);
      if (centerDistance < bestDistance) {
        bestDistance = centerDistance;
        playing = state.video;
      }
    }
    return () => {
      for (const { state, cardProgress, metricProgress, exit } of visibleRows) {
        if (still) {
          paintProductLayer(state, 0, '', '');
          paintProductLayer(state, 1, '', '');
          continue;
        }
        const cardDepth = 1 - cardProgress;
        const metricDepth = 1 - metricProgress;
        const cardY = cardDepth * 44 - exit * 20;
        const metricY = metricDepth * 56 - exit * 13;
        const cardZ = compact || balanced ? 0 : -100 * cardDepth;
        const metricZ = compact || balanced ? 0 : -160 * metricDepth;
        const turn = compact || balanced ? 0 : 8 * cardDepth - 3 * exit;
        const cardTransform = `translate3d(0,${cardY.toFixed(1)}px,${cardZ.toFixed(1)}px) rotateY(${turn.toFixed(2)}deg)`;
        const metricTransform = `translate3d(0,${metricY.toFixed(1)}px,${metricZ.toFixed(1)}px) scale(${(1 - .045 * metricDepth).toFixed(4)})`;
        paintProductLayer(state, 0, cardTransform, (.32 + .68 * cardProgress * (1 - .45 * exit)).toFixed(3));
        paintProductLayer(state, 1, metricTransform, (.18 + .82 * metricProgress * (1 - .54 * exit)).toFixed(3));
      }
      for (const state of productRows) tileVideo(state.video, state.video === playing);
    };
  });

  $$('[data-wall-card]').forEach(card => {
    let pointerFrame = 0;
    card.addEventListener('pointermove', event => {
      if (pointerFrame || reduced.matches || event.pointerType !== 'mouse') return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0; const box = card.getBoundingClientRect();
        card.style.setProperty('--card-ry', ((event.clientX - box.left) / box.width - .5) * 13 + 'deg');
        card.style.setProperty('--card-rx', -((event.clientY - box.top) / box.height - .5) * 10 + 'deg');
      });
    }, { passive: true });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--card-rx', '0deg'); card.style.setProperty('--card-ry', '0deg'); });
  });

  // Small magnetic responses make the fixed controls and keyword cloud feel draggable
  // without adding a custom cursor or stealing the page scroll.
  const magneticTargets = $$('.kinetic-header nav a,.header-product,.github-cell,.contrast-toggle,.record-actions button,.record-actions a,.contact-email,.footer-base a,.keyword-cloud span');
  magneticTargets.forEach(element => {
    element.classList.add('magnetic');
    element.addEventListener('pointermove', event => {
      if (reduced.matches || innerWidth <= 700 || event.pointerType !== 'mouse') return;
      const bounds = element.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width - .5) * 9;
      const y = ((event.clientY - bounds.top) / bounds.height - .5) * 7;
      element.style.setProperty('--mag-x', x.toFixed(2) + 'px'); element.style.setProperty('--mag-y', y.toFixed(2) + 'px');
    }, { passive: true });
    element.addEventListener('pointerleave', () => { element.style.setProperty('--mag-x', '0px'); element.style.setProperty('--mag-y', '0px'); });
  });

  // Editorial scroll, hover depth and controls are coordinated by studio-depth.js.

  // Modal detail pages preserve a concise visual index on the main page.
  const dialogs = $$('dialog');
  function refreshMedia() {
    document.body.classList.toggle('modal-open', Boolean(document.querySelector('dialog[open]')));
    if (!motion()) $$('[data-tile-video]').forEach(video => tileVideo(video, false));
    scheduleConsole(); syncRecordings(); gallerySync.forEach(sync => sync()); window.XPScroll.request();
  }
  function openDialog(dialog) {
    if (!dialog || dialog.open) return;
    dialog.showModal(); dialog.scrollTop = 0;
    animate(dialog, [{ opacity: 0, transform: 'translateY(35px) scale(.965)' }, { opacity: 1, transform: 'none' }], 520);
  }
  const films = {
    yiheyuan: ['颐和园 · 雨霁湖山行 4.8', 'assets/films/yiheyuan.mp4','assets/films/yiheyuan.webp'],
    hunan: ['这里是湖南 · 20 秒地域影像', 'assets/films/hunan.mp4','assets/films/hunan.webp'],
    undertow: ['暗潮行动 · 1.3 实机演示', 'assets/films/undertow.mp4','assets/films/undertow.webp'],
    dream: ['Dream School · 完整宣传片', 'assets/portfolio/dream-pv.mp4', 'assets/portfolio/dream-poster.webp'],
    sakura: ['樱花小镇 · 完整宣传片', 'assets/portfolio/sakura-pv.mp4', 'assets/portfolio/sakura-poster.webp']
  };
  const film = $('#film-dialog'), filmVideo = $('video', film);
  const grades = $('[data-quality-picker]', film), status = $('[data-buffer]',film);
  let selectedFilm, preferredGrade = 'lite';
  function message(text) { status.textContent = text; }
  function playEdition(grade, start = 0) {
    const data = films[selectedFilm];
    const hasLite = data[1].startsWith('assets/films/');
    grades.hidden = !hasLite;
    film.querySelector('.film-steps').hidden = !hasLite;
    $('#film-title').textContent = data[0];
    film.dispatchEvent(new CustomEvent('filmchange',{detail:selectedFilm}));
    const lite = hasLite && grade === 'lite';
    const file = lite ? data[1].replace('.mp4','-lite.mp4') : data[1];
    $$('[data-video-grade]',grades).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.videoGrade === grade)));
    $('.video-error').hidden = true;
    $('[data-video-link]').href = file;
    filmVideo.poster = data[2];
    filmVideo.src = file;
    filmVideo.load();
    if (start > 0) filmVideo.currentTime = start;
    message('正在加载影片…');
    filmVideo.play().catch(e => { if (e.name === 'NotAllowedError') message('点击播放键开始观看'); });
  }
  const highlights = $$('.reel [data-film]').map(btn=>btn.dataset.film);
  film.querySelectorAll('[data-step]').forEach(btn => btn.onclick = () => {
    const i = highlights.indexOf(selectedFilm);
    if (i < 0) return;
    selectedFilm = highlights[(i+Number(btn.dataset.step)+highlights.length)%highlights.length];
    playEdition(preferredGrade);
  });
  grades.addEventListener('click', e => {
    const btn = e.target.closest('[data-video-grade]');
    if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
    preferredGrade = btn.dataset.videoGrade;
    playEdition(preferredGrade, filmVideo.ended ? 0 : filmVideo.currentTime);
  });
  filmVideo.addEventListener('waiting',()=>message(!grades.hidden && preferredGrade === 'hd' ? '正在缓冲，可切换流畅版' : '正在缓冲…'));
  filmVideo.addEventListener('playing',()=>message('正在播放'));
  filmVideo.addEventListener('pause',()=>{ if (film.open && !filmVideo.ended) message('已暂停'); });
  filmVideo.addEventListener('ended',()=>message('播放结束'));
  filmVideo.addEventListener('error',()=>message('未能加载影片'));
  film.addEventListener('close',()=>{
    if (film.open) return;
    filmVideo.removeAttribute('src');
    filmVideo.load();
  });
  const productDialogs = new Map([
    ['bot', $('#bot-product-dialog')],

    ['director', $('#director-product-dialog')]
  ]);
  let draggedGallery = false;
  document.addEventListener('click', event => {
    const button = event.target.closest('button,a'); if (!button) return;
    if (button.matches('[data-project]')) {
      const dialog = productDialogs.get(button.dataset.project);
      if (button.tagName === 'A') {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
      }
      openDialog(dialog);
    }
    else if (button.matches('[data-case]')) openDialog($('#' + button.dataset.case + '-case'));
    else if (button.matches('[data-film]')) {
      const data = films[button.dataset.film]; if (!data) return;
      $('#film-title').textContent = data[0];
      selectedFilm = button.dataset.film;
      openDialog(film);
      playEdition(preferredGrade);
    }
    else if (button.matches('[data-close]')) button.closest('dialog').close();
    else if (button.matches('[data-image]')) {
      if (draggedGallery) return;
      const source = $('img', button), dialog = $('#image-dialog');
      $('img', dialog).src = source.src; $('img', dialog).alt = source.alt; $('#image-title').textContent = source.alt;
      openDialog(dialog);
    }
  });
  dialogs.forEach(dialog => {
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => { $$('video', dialog).forEach(video => video.pause()); refreshMedia(); });
  });
  filmVideo.addEventListener('error', () => { $('.video-error').hidden = false; });
  const dialogObserver = new MutationObserver(refreshMedia);
  dialogs.forEach(dialog => dialogObserver.observe(dialog, { attributes: true, attributeFilter: ['open'] }));

  // Keyboard navigation for the game tabs.
  function tabKeys(list, tabs, select) {
    list.addEventListener('keydown', event => {
      const at = tabs.indexOf(document.activeElement); if (at < 0) return;
      let next;
      if (['ArrowDown', 'ArrowRight'].includes(event.key)) next = (at + 1) % tabs.length;
      else if (['ArrowUp', 'ArrowLeft'].includes(event.key)) next = (at + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault(); tabs[next].focus(); select(tabs[next]);
    });
  }
  $$('.case-tabs').forEach(list => {
    const group = $$('[role=tab]', list);
    function select(tab) {
      if (tab.getAttribute('aria-selected') === 'true') return;
      group.forEach(item => {
        const selected = item === tab; item.setAttribute('aria-selected', String(selected)); item.tabIndex = selected ? 0 : -1;
        $('#' + item.dataset.panel).hidden = !selected;
      });
      animate($('#' + tab.dataset.panel), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 500);
    }
    group.forEach(tab => tab.addEventListener('click', () => select(tab))); tabKeys(list, group, select);
  });
  function syncRecordings() {
    $$('[data-recording]').forEach(video => {
      const active = video.closest('dialog').open && !video.closest('[role=tabpanel]').hidden && !document.hidden && !film.open && !$('#image-dialog').open;
      if (!active) { video.pause(); return; }
      if (!video.getAttribute('src')) { video.src = video.dataset.recording; video.load(); }
      if (!reduced.matches && video.paused) video.play().catch(() => {});
    });
  }
  const gallerySync = [];
  $$('[data-gallery]').forEach(gallery => {
    const track = $('.gallery-track', gallery), pause = $('.gallery-pause', gallery), figures = $$('figure', track);
    let paused = reduced.matches, timer = 0, startX = 0, startScroll = 0, dragging = false;
    function go(direction) {
      const step = figures[1] ? figures[1].offsetLeft - figures[0].offsetLeft : track.clientWidth;
      let index = Math.round(track.scrollLeft / step) + direction;
      if (index >= figures.length) index = 0; if (index < 0) index = figures.length - 1;
      track.scrollTo({ left: index * step, behavior: reduced.matches ? 'instant' : 'smooth' });
    }
    function sync() {
      clearInterval(timer); timer = 0;
      const active = gallery.closest('dialog').open && !gallery.closest('[role=tabpanel]').hidden && !document.hidden && !film.open && !$('#image-dialog').open;
      if (active && !paused && !reduced.matches && !gallery.matches(':hover') && !gallery.contains(document.activeElement)) timer = setInterval(() => go(1), 4000);
    }
    gallerySync.push(sync);
    pause.addEventListener('click', () => {
      paused = !paused; pause.setAttribute('aria-pressed', String(paused)); pause.textContent = paused ? '继续轮播' : '暂停轮播'; pause.setAttribute('aria-label', pause.textContent); sync();
    });
    $('[data-prev]', gallery).addEventListener('click', () => go(-1)); $('[data-next]', gallery).addEventListener('click', () => go(1));
    track.addEventListener('keydown', event => { if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); go(event.key === 'ArrowRight' ? 1 : -1); } });
    track.addEventListener('pointerdown', event => { if (event.button !== 0 || event.pointerType === 'touch') return; startX = event.clientX; startScroll = track.scrollLeft; dragging = true; draggedGallery = false; });
    track.addEventListener('pointermove', event => {
      if (!dragging) return;
      const dx = event.clientX - startX;
      if (Math.abs(dx) > 7) { draggedGallery = true; track.style.scrollSnapType = 'none'; track.scrollLeft = startScroll - dx; }
    });
    const finish = () => { dragging = false; track.style.scrollSnapType = ''; setTimeout(() => { draggedGallery = false; }, 0); };
    track.addEventListener('pointerup', finish); track.addEventListener('pointerleave', finish); track.addEventListener('pointercancel', finish);
    ['mouseenter', 'mouseleave', 'focusin', 'focusout'].forEach(name => gallery.addEventListener(name, () => requestAnimationFrame(sync)));
    sync();
  });
  const panelObserver = new MutationObserver(() => { syncRecordings(); gallerySync.forEach(sync => sync()); });
  $$('[role=tabpanel]').forEach(panel => panelObserver.observe(panel, { attributes: true, attributeFilter: ['hidden'] }));
  document.addEventListener('visibilitychange', refreshMedia);
  reduced.addEventListener('change', refreshMedia);
  addEventListener('xp-qualitychange', () => { window.XPScroll.request(); });
  function openLinkedProduct() {
    const key = location.hash.startsWith('#xp-') ? location.hash.slice(4) : '';
    openDialog(productDialogs.get(key));
  }
  addEventListener('hashchange', openLinkedProduct);
  openLinkedProduct();
  window.XPScrollCoverage = () => walls.map(wall => ({ section: wall.section.dataset.wall, progress: +wall.progress.toFixed(3), visible: wall.visible }));
  refreshMedia();
})();

// Three covers rotate through the left, front and right positions.
(() => {
  const reel = document.querySelector('.reel');
  if (!reel) return;
  const rail = reel.querySelector('.reel-rail');
  const titles = [...reel.querySelectorAll('.reel-caption > div')];
  const tabs = [...reel.querySelectorAll('.reel-menu button')];
  const slides = [...rail.children];
  const toggle = reel.querySelector('[data-pause]');
  const film = document.getElementById('film-dialog');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width:800px)');
  let current = 0, visible = false, stopped = reduce.matches, timer, frame;
  function schedule() {
    clearTimeout(timer);
    const label = stopped ? '自动轮播' : '暂停轮播';
    toggle.setAttribute('aria-label',label);
    toggle.querySelector('i').textContent = stopped ? '▶' : 'Ⅱ';
    toggle.querySelector('span').textContent = label;
    if (!visible || stopped || document.hidden || document.querySelector('dialog[open]')) return;
    timer = setTimeout(() => go(current + 1, false), 8200);
  }
  function go(index, manual=true) {
    if (manual) stopped = true;
    current = (index + slides.length) % slides.length;
    reel.dataset.active = current;
    reel.querySelectorAll('.air-images i').forEach((el,i)=>el.classList.toggle('active',i===current));
    tabs.forEach((tab,i) => {
      const slide = slides[i], btn = slide.querySelector('button');
      const side = (i - current + 4) % 3 - 1;
      const old = Number(slide.dataset.side);
      titles[i].hidden = side !== 0;
      if (side === 0) tab.setAttribute('aria-current','true');
      else tab.removeAttribute('aria-current');
      btn.setAttribute('aria-label', (side ? '切换至' : '播放') + titles[i].querySelector('h2').textContent);
      if (old === side) return;
      slide.backMotion?.cancel();
      slide.dataset.side = side;
      if (!reduce.matches && old * side === -1) {
        // The wraparound cover passes behind both front covers.
        const edge = n => 'translateX(' + (87*n) + '%) perspective(calc(var(--size)*1.55)) rotateY(' + (35*n) + 'deg) scale(.71)';
        slide.backMotion = slide.animate([
          { transform:edge(old),zIndex:0,opacity:1 },
          { transform:'translateX(0%) perspective(calc(var(--size)*1.55)) rotateY(0deg) scale(.49)',zIndex:0,opacity:.35 },
          { transform:edge(side),zIndex:0,opacity:1 }
        ], {duration:680,easing:'ease-in-out'});
      }
    });
    reel.querySelector('[data-count]').textContent = '0'+(current+1)+' / 03';
    schedule();
  }
  tabs.forEach((tab,i) => tab.onclick = () => go(i));
  reel.querySelector('[data-prev]').onclick = () => go(current-1);
  reel.querySelector('[data-next]').onclick = () => go(current+1);
  toggle.onclick = () => { stopped = !stopped; schedule(); };
  reel.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    go(current + (e.key === 'ArrowRight' ? 1 : -1));
    if (rail.contains(e.target)) slides[current].querySelector('button').focus({preventScroll:true});
  });
  let pointer, ignoreClick = false;
  rail.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = {x:e.clientX,y:e.clientY};
    ignoreClick = false;
    clearTimeout(timer);
    e.target.setPointerCapture(e.pointerId);
  });
  rail.addEventListener('pointercancel', () => { pointer=null; schedule(); });
  rail.addEventListener('pointerup', e => {
    if (!pointer || !e.isPrimary) return;
    const dx = e.clientX-pointer.x, dy = e.clientY-pointer.y;
    pointer=null;
    if (Math.abs(dx)>32 && Math.abs(dx)>Math.abs(dy)) {
      ignoreClick=true;
      go(current+(dx<0 ? 1 : -1));
    } else schedule();
  });
  rail.addEventListener('click', e => {
    const i = slides.indexOf(e.target.closest('.reel-shot'));
    if (i < 0) return;
    if (ignoreClick && e.detail) { ignoreClick=false; e.stopPropagation(); return; }
    if (i !== current) { e.stopPropagation(); go(i); }
  });
  rail.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { stopped=true; schedule(); } });
  film.addEventListener('filmchange', e => {
    const i=slides.findIndex(slide=>slide.querySelector('button').dataset.film === e.detail);
    if (i>=0 && i!==current) go(i);
  });
  const air = reel.querySelector('.air-images');
  // Account for the opening frame expanding when a visitor jumps to a chapter.
  let alignTimer;
  function alignChapter() {
    const node = document.getElementById(location.hash.slice(1));
    if (!node || node === reel || reel.contains(node) || node.id === 'top') return;
    clearTimeout(alignTimer);
    const settle = () => {
      const delta = node.getBoundingClientRect().top;
      if (delta > 29 && delta < Math.max(280, innerHeight*.38) && location.hash==='#'+node.id) {
        node.scrollIntoView({behavior:'instant',block:'start'});
      }
    };
    alignTimer = setTimeout(settle,reduce.matches ? 100 : 950);
  }
  window.addEventListener('hashchange',alignChapter);
  for (const event of ['wheel','touchstart','pointerdown','keydown']) window.addEventListener(event,()=>clearTimeout(alignTimer),{passive:true});
  alignChapter();
  let lastScene = '';
  function depth(t,range) {
    const y=reduce.matches ? 0 : Math.max(0, Math.min(window.scrollY,range+window.innerHeight));
    const key = y.toFixed(1)+'/'+t.toFixed(3);
    if (key === lastScene) return;
    lastScene = key;
    // The far layer travels slowest. The front image moves independently inside its frame.
    air.style.setProperty('--drift', (y*.31).toFixed(2)+'px');
    reel.style.setProperty('--wing-y', (Math.min(1,y/(range+130))*26).toFixed(2)+'px');
    reel.style.setProperty('--focus-blur', (2.3+2.5*t).toFixed(2)+'px');
    reel.style.setProperty('--lens', (1.024+.064*t).toFixed(3));
    reel.style.setProperty('--look-y', (t*2.1).toFixed(2)+'%');
    reel.style.setProperty('--wing-opacity', (.78-.26*t).toFixed(3));
  }
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  function light(x,y) {
    reel.style.setProperty('--light-x',(50+x*44).toFixed(1)+'%');
    reel.style.setProperty('--light-y',(50+y*38).toFixed(1)+'%');
    reel.style.setProperty('--pan',(x*1.0).toFixed(2)+'%');
    reel.style.setProperty('--air-pan',(-x*2.8).toFixed(2)+'%');
  }
  rail.addEventListener('pointermove',e=>{
    if (reduce.matches || !fine.matches || e.buttons) return;
    const box=rail.getBoundingClientRect();
    light((e.clientX-box.left)/box.width*2-1,(e.clientY-box.top)/box.height*2-1);
  });
  rail.addEventListener('pointerleave',()=>light(0,0));
  function resize() {
    frame=0;
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const start=small.matches ? vw*.71 : Math.min(vw*.52,vh*.90);
    const end=small.matches ? vw*.87 : Math.min(vw*.78,vh*1.40);
    const range=rail.getBoundingClientRect().top + window.scrollY;
    const t=reduce.matches ? 0 : Math.max(0,Math.min(1,window.scrollY/Math.max(1,range-8)));
    depth(t,range);
    const width=(start+(end-start)*t*t*(3-2*t)).toFixed(2)+'px';
    if (width !== reel.style.getPropertyValue('--size')) reel.style.setProperty('--size',width);
  }
  function queue() { if (!frame) frame=requestAnimationFrame(resize); }
  window.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue);
  resize();
  new MutationObserver(schedule).observe(film,{attributes:true,attributeFilter:['open']});
  new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; schedule(); },{threshold:.25}).observe(rail);
  document.addEventListener('visibilitychange',schedule);
  reduce.addEventListener('change',() => { stopped=reduce.matches; schedule(); queue(); });
  go(0,false);


  function followNote() {
    if (location.hash !== '#hunan-film') return;
    const note = document.getElementById('hunan-film');
    note.open = true;
    note.scrollIntoView({block:'center'});
  }
  window.addEventListener('hashchange',followNote);
  reel.querySelector('a[href="#hunan-film"]').addEventListener('click',()=>{document.getElementById('hunan-film').open=true;});

  followNote();
})();


// Reversible motion. Read the positions of anchors, animate their children.
(()=>{
  const all = s => Array.from(document.querySelectorAll(s));
  const chapters = all('.tech-essay,.field-cases>article').map(node=>({
    node, columns:Array.from(node.children).filter(n=>n.matches('.field-summary,.field-body')),
    rows:Array.from(node.querySelectorAll('.field-body details')),
    shots:Array.from(node.querySelectorAll('.tech-shots button'))
  }));
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const cap = t=>Math.min(1,Math.max(0,t));
  const scenes = all('.editorial-statement,.about-top,.project-links>a,.experience>article,.education-row,.project-index>article,.contact-chapter');
  const extras = all('.skill-line,.experience-timings>div');
  const trace = document.querySelector('.live-trace'), choices=all('.live-trace input');
  const steps = all('[data-phase]');
  let chosen=false, pinned=false;
  trace.addEventListener('click',()=>chosen=true);
  trace.addEventListener('change',()=>chosen=true);
  steps.forEach(button=>{
    const detail=document.getElementById(button.getAttribute('aria-controls'));
    const sync=()=>button.setAttribute('aria-expanded',String(detail.open));
    sync();
    detail.addEventListener('toggle',sync);
    button.addEventListener('click',()=>{
      detail.open=true;
      const heading=detail.querySelector('summary');
      heading.focus({preventScroll:true});
      heading.scrollIntoView({behavior:reduce.matches?'instant':'smooth',block:'center'});
    });
  });
  const clip=document.querySelector('[data-cut]'), slider=document.getElementById('cut-range');
  const clock=slider.previousElementSibling;
  let target=0,loading=false,lastSeek=-1;
  // A local blob also allows accurate seeking on hosts without HTTP ranges.
  async function loadPreview(){
    loading=true;
    const path='assets/films/hunan-lite.mp4';
    try{
      const response=await fetch(path);
      if(!response.ok)throw Error('preview');
      clip.src=URL.createObjectURL(await response.blob());
    }catch{clip.src=path}
  }
  function seek(){
    if(clip.readyState && !clip.seeking && target!==lastSeek && Math.abs(clip.currentTime-target)>.055){
      lastSeek=target;
      clip.currentTime=Math.min(target,clip.duration-.05);
    }
  }
  function preview(time){
    if(!loading)loadPreview();
    target=+time.toFixed(1);
    if(+slider.value!==target)slider.value=target;
    const label='00:'+String(Math.floor(target)).padStart(2,'0');
    if(clock.textContent!==label)clock.textContent=label;
    seek();
  }
  clip.addEventListener('loadedmetadata',seek);
  clip.addEventListener('seeked',seek);
  slider.addEventListener('input',()=>{pinned=true;preview(+slider.value)});
  slider.addEventListener('pointerdown',()=>pinned=true);
  for(const {node} of chapters){
    node.addEventListener('pointermove',e=>{
      if(reduce.matches||e.pointerType!=='mouse')return;
      const rect=node.getBoundingClientRect();
      node.style.setProperty('--px',(e.clientX-rect.left)+'px');
      node.style.setProperty('--py',(e.clientY-rect.top)+'px');
      const shot=e.target.closest('.tech-shots button');
      if(shot){
        const r=shot.getBoundingClientRect();
        shot.style.setProperty('--pan-x',(0.5-(e.clientX-r.left)/r.width)*12+'%');
        shot.style.setProperty('--pan-y',(0.5-(e.clientY-r.top)/r.height)*10+'%');
      }
    },{passive:true});
    for(const b of node.querySelectorAll('.tech-shots button')) b.addEventListener('pointerleave',()=>{
      b.style.removeProperty('--pan-x'); b.style.removeProperty('--pan-y');
    });
  }
  reduce.addEventListener('change',XPScroll.request);
  XPScroll.register('portfolio-reading',({height:h,width:w})=>{
    if(reduce.matches)return;
    const updates=[];
    const set=(node,key,value)=>updates.push(()=>{
      if(node.style.getPropertyValue(key)!==value)node.style.setProperty(key,value);
    });
    function row(el){
      const y=el.getBoundingClientRect().top/h;
      const f=cap((1-y)*1.65);
      set(el,'--read',f.toFixed(3));
      set(el,'--indent',((1-f)*(w<850?10:32))+'px');
    }
    for(const {node,columns,rows,shots} of chapters){
      const r=node.getBoundingClientRect();
      if(r.bottom< -100||r.top>h+100)continue;
      const p=cap((h-r.top)/(h+r.height));
      const offset=Math.sin(Math.PI*(p-.5));
      set(node,'--progress',p.toFixed(4));
      set(node,'--drift',(offset*(w<1050?11:Math.min(w*.04,68))).toFixed(2)+'px');
      set(node,'--headline',(1-.16*Math.abs(offset)).toFixed(4));
      for(const col of columns){
        const hold=w>=1050 && col.offsetHeight < h*.82 && col.offsetHeight+200<r.height;
        updates.push(()=>col.classList.toggle('hold',hold));
      }
      rows.forEach(row);
      for(const btn of shots){
        const box=btn.getBoundingClientRect();
        const t=cap((h-box.top)/(h+box.height));
        set(btn,'--photo',((t-.5)*12).toFixed(2)+'%');
      }
      if(node.id==='bot-stack'){
        const i=Math.floor(cap((p-.26)*2.1)*2.99);
        steps.forEach((el,j)=>updates.push(()=>el.toggleAttribute('data-current',i===j)));
      }
      if(node.id==='digital-human' && !chosen && !trace.matches(':focus-within')){
        const bounds=trace.getBoundingClientRect();
        const phase=w<1050?(h-bounds.top)/(h+bounds.height):(p-.33)*2.9;
        const i=Math.floor(cap(phase)*2.99);
        if(!choices[i].checked)updates.push(()=>choices[i].checked=true);
      }
      if(node.id==='director-stack' && !pinned && slider!==document.activeElement){
        const box=clip.getBoundingClientRect();
        const t=cap((h-box.top)/(h+box.height));
        if(box.top<h+100&&box.bottom>-100)updates.push(()=>preview(.2+19.45*t));
      }
    }
    for(const scene of scenes){
      const box=scene.getBoundingClientRect();
      if(box.top>h+60 || box.bottom < -60)continue;
      const t=cap((h-box.top)/(h+box.height));
      set(scene,'--travel',Math.sin(Math.PI*(t-.5)).toFixed(3));
      if(scene.id==='contact')set(scene,'--remaining',cap((box.bottom-h)/box.height).toFixed(3));
    }
    for(const item of extras){
      const box=item.getBoundingClientRect();
      if(box.top>h+60 || box.bottom< -60)continue;
      const t=cap((h-box.top)/(h+box.height));
      set(item,'--read',t.toFixed(3));
      set(item,'--indent',(Math.pow(2*t-1,2)*(w<850?11:36)).toFixed(2)+'px');
    }
    return ()=>updates.forEach(commit=>commit());
  });
})();



// Metric notes share a native dialog so the trigger regains focus on close.
(()=>{
  const dialog=document.querySelector('#measure-note');
  if(!dialog)return;
  const bot='XP BOT', director='XP Director', live='可交互式电商数字人';
  const entries={
    pilot:[bot,'首批 5 人试用','从采销日常的查数、对表、写日报开始，先让 5 人试用，再对照任务日志复现问题，逐步扩展到更多业务人员和商家。'],
    feedback:[bot,'约 40 条反馈','通过产品内的反馈入口收集建议和问题。遇到采集失败、会话冲突或数据口径不一致时，对照日志和版本记录复现，修复后补入回归用例。'],
    shops:[bot,'400+ 名商家','这是累计使用 XP BOT 的商家数量。商家可以在工作台整理商品资料、处理图片，再完成开店和上品。'],
    use:[bot,'90% 的用户每天使用','截至 2026 年 12 月 12 日，回看过去 30 天，90% 的用户每天都在使用 XP BOT。这个比例反映持续使用情况，累计服务人数另行统计。'],
    listing:[bot,'开店与上品','商家在同一个工作台整理商品资料、处理图片和上品。将 7 小时换算成 420 分钟，就能直接比较前后的耗时。',['原来约 7 小时','现在 30 分钟内',30/420]],
    staff:[bot,'300+ 名业务人员','从首批 5 人试用开始，逐步覆盖质检、发货预警、差评检测、客服与库存检索等日常任务。'],
    ops:[bot,'B 端业务处理','程序负责重复的数据采集、清洗和核验，Agent 调度任务、解释异常。这里比较的是人均处理时间。',['原来人均约 5 小时','现在人均 1 小时内',1/5]],
    cost:[bot,'每人每天不超过 7 元','这项记录按单个用户、单日统计 DeepSeek V4.1 Flash 的模型使用成本。固定步骤由程序执行，模型负责理解目标、调度和分析。'],
    tests:[bot,'100 条黄金测试集','业务人员问卷和资深业务经理的任务各占一半。每条样本记录问题、参考答案和证据片段，分别检查检索、引用和答案。'],
    critical:[bot,'14 条红线用例','这 14 条包含在 100 条黄金测试集中。首测后把红线用例纳入版本回归，检查新版本是否再次出现已发现的问题。'],
    edge:[bot,'20 条边界与长尾用例','黄金测试集里保留了 20 条边界与长尾用例。评测同时覆盖单文档、跨文档、多轮追问和证据不足的场景。'],
    growth:[director,'单月新增 4,200+ 粉丝','这是个人抖音账号的单月增长记录。我用工作台研究选题、拆解脚本、管理分镜，再对照作品表现复盘。'],
    views:[director,'两条作品各有 200 万+ 播放','两条作品各自的播放量都超过 200 万。复盘时，我会拆开比较选题、镜头时长、字幕和剪辑节奏。'],
    likes:[director,'单条作品获赞 12 万+','这是个人抖音账号一条作品的点赞记录。制作时我按分镜检查首尾帧，再把画面、字幕和配乐放回时间线上调整。'],
    adoption:[live,'店铺使用率 74%','商家在开播前关联 SKU、分段讲解脚本和商品原图。开播后，数字人可以根据观众提问切换到相应商品细节。'],
    uv:[live,'独立访客数平均提升 23%','UV 统计独立访客数。直播间支持观众用弹幕提问，数字人可以暂停讲解、翻转商品、展示原图，再接着讲。'],
    conversion:[live,'转化率提升 15%','观众追问规格和价格时，先确认对应的 SKU，再匹配规格资料、实时查询价格和库存。接口超时或数据缺失时转人工。'],
    daily:[bot,'经营日报 · 耗时缩短约 67%','按明确日期采集经营数据，检查缺失与异常，核验后输出日报。每次处理大约节省 40 分钟。',['原来约 60 分钟','现在约 20 分钟',1/3]],
    query:[bot,'搜索词采集 · 耗时缩短约 95%','将重复的榜单采集交给程序，按日期和范围核验结果。每次采集大约节省 38 分钟。',['原来约 40 分钟','现在约 2 分钟',.05]]
  };
  function show(key,origin){
    const [source,title,copy,chart]=entries[key];
    const more=dialog.querySelector('#measure-more'), plot=dialog.querySelector('#measure-chart');
    dialog.querySelector('#measure-source').textContent=source+'　/　数据说明';
    dialog.querySelector('#measure-title').textContent=title;
    dialog.querySelector('#measure-copy').textContent=copy;
    plot.replaceChildren();
    if(chart)for(let i=0;i<2;i++){
      const label=document.createElement('div'),bar=document.createElement('i');
      label.textContent=chart[i];
      bar.style.width=(i?chart[2]*100:100)+'%';
      plot.append(label,bar);
    }
    const evaluation=['tests','critical','edge'].includes(key);
    const docs=source===bot && !['query','daily'].includes(key);
    more.hidden=!!origin.closest('dialog')&&!docs;
    more.textContent=docs?(evaluation?'查看 RAG 评测方法 ↗':'查看 XP BOT 技术文档 ↗'):source===live?'查看直播互动设计 ↘':source===director?'查看分镜与制作流程 ↘':'查看自动化流程 ↘';
    more.href=docs?'docs/xp-bot-technical.html'+(evaluation?'#rag-evaluation':''):source===live?'#digital-human':source===director?'#director-stack':'#bot-stack';
    more.target=docs?'_blank':'_self';
    more.rel='noopener noreferrer';
    more.onclick=()=>dialog.close();
    dialog.showModal();
  }
  function bind(area,key,slot){
    if(!area||!slot||!entries[key])return;
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='measure-open';
    btn.setAttribute('aria-label','查看数据说明，'+entries[key][1]);
    btn.setAttribute('aria-haspopup','dialog');
    btn.setAttribute('aria-controls','measure-note');
    slot.append(btn);
    area.classList.add('measure-area');
    area.addEventListener('click',e=>{
      if(e.target.closest('a,button:not(.measure-open)') || !e.target.closest('.measure-open') && window.getSelection()?.toString())return;
      if(!e.target.closest('.measure-open'))btn.focus({preventScroll:true});
      show(key,area);
    });
  }
  const metrics=Array.from(document.querySelectorAll('.wall-metric'));
  const groups=[['listing','shops','use'],['ops','staff','cost'],['tests','critical','edge'],['growth','views','likes']];
  metrics.forEach((metric,i)=>{
    const [main,...sub]=groups[i];
    const intro=document.createElement('div');
    intro.className='measure-intro';
    metric.prepend(intro);
    intro.append(...metric.querySelectorAll(':scope > p,:scope > h3'));
    bind(intro,main,intro.querySelector('h3'));
    metric.querySelectorAll('dl>div').forEach((el,j)=>bind(el,sub[j],el.querySelector('dd')));
  });
  const series=[
    ['.experience-timings>div',['daily','query'],'dt'],
    ['.result-band>div',groups[3],'span'],
    ['#bot-product-dialog .product-evidence>div',['staff','shops','use','listing','ops','cost'],'strong'],
    ['#director-product-dialog .product-evidence>div',groups[3],'strong'],
    ['.field-stat',['adoption'],'span'],
    ['.field-delta b',['uv','conversion'],null]
  ];
  for(const [selector,keys,slot] of series)document.querySelectorAll(selector).forEach((el,i)=>bind(el,keys[i],slot?el.querySelector(slot):el));
  document.querySelectorAll('.experience article:first-of-type p strong').forEach((mark,i)=>{
    const key=['pilot','staff','shops','use','feedback'][i];
    if(!key)return;
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='inline-note';
    btn.textContent=mark.textContent;
    btn.setAttribute('aria-haspopup','dialog');
    btn.setAttribute('aria-controls','measure-note');
    mark.replaceChildren(btn);
    btn.addEventListener('click',()=>show(key,mark));
  });
  // Let the explanatory copy use the same destination as its existing title.
  for(const [selector,target] of [['.project-index article','.record-title'],['.skill-line','dt a'],['.tech-essay .field-summary','.tech-links :is(button,a)']]){
    document.querySelectorAll(selector).forEach(parent=>{
      const control=parent.querySelector(target);
      if(!control)return;
      parent.querySelectorAll(':scope>div>p,:scope>.lead,:scope>dd,:scope>h3').forEach(text=>{
        text.classList.add('copy-link');
        text.addEventListener('click',e=>{
          if(!e.target.closest('a,button')&&!window.getSelection()?.toString())control.click();
        });
      });
    });
  }
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  XPScroll.register('metric-reading',({height})=>{
    if(reduced.matches)return;
    const visible=[];
    for(const el of metrics){
      const box=el.getBoundingClientRect();
      if(box.bottom<0||box.top>height)continue;
      const progress=(height-box.top)/(height+box.height);
      visible.push([el,(progress*2-1).toFixed(3)]);
    }
    return ()=>visible.forEach(([el,t])=>el.style.setProperty('--sweep',t));
  });
})();
