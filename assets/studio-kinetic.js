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

  const syncWave = () => window.XPWave?.sync();

  // A reversible scroll sequence, separate from the entrance animations below it.
  const openingSequence = $('[data-opening-scroll]'), opening = $('.opening', openingSequence);
  const openingHeader = $('.kinetic-header'), motto = $('.display-line--motto', opening);
  let introTravel = 1, headerHeight = 0, introBaseHeight = 1, introGrowth = 0, lastIntro = -1, lastOffset = -1;
  function sizeOpening() {
    headerHeight = openingHeader.offsetHeight;
    const compact = innerWidth <= 700, gutters = compact ? 17 : 33;
    introBaseHeight = Math.max(compact ? 550 : 480, innerHeight - headerHeight - gutters);
    const fullHeight = Math.max(introBaseHeight, innerHeight - (compact ? 9 : 17));
    introGrowth = fullHeight - introBaseHeight;
    introTravel = Math.round(Math.min(780, innerHeight * (compact ? .62 : .86)));
    openingSequence.style.setProperty('--intro-height', fullHeight + 'px');
    openingSequence.style.setProperty('--intro-offset', introGrowth + 'px');
    openingSequence.style.setProperty('--intro-full-height', fullHeight + 'px');
    openingSequence.style.setProperty('--intro-travel', introTravel + 'px');
    lastIntro = -1; lastOffset = -1; window.XPScroll.request();
  }
  new ResizeObserver(sizeOpening).observe(openingHeader);
  addEventListener('resize', sizeOpening, { passive: true });
  reduced.addEventListener('change', () => { sizeOpening(); window.XPWave?.sync(); });
  sizeOpening();
  window.XPScroll.register('opening-transition', context => {
    const bounds = openingSequence.getBoundingClientRect();
    const start = bounds.top + context.y - headerHeight - (context.width <= 700 ? 9 : 17);
    const distance = Math.max(0, context.y - start);
    const progress = reduced.matches ? 0 : clamp(distance / (introTravel + introGrowth));
    const offset = reduced.matches ? 0 : Math.max(0, introGrowth - distance);
    if (Math.abs(progress - lastIntro) < .0001 && offset === lastOffset) return;
    const width = bounds.width;
    return () => {
      lastIntro = progress;
      if (offset !== lastOffset) {
        openingSequence.style.setProperty('--intro-offset', offset.toFixed(2) + 'px'); lastOffset = offset;
      }
      opening.style.setProperty('--intro-progress', progress.toFixed(4));
      opening.style.setProperty('--wave-y', (-progress * 34).toFixed(2) + 'px');
      opening.style.setProperty('--wave-scale', (1 + progress * .18).toFixed(4));
      opening.style.setProperty('--wave-opacity', (1 - progress * .15).toFixed(4));
      opening.style.setProperty('--motto-x', (progress * width * .025).toFixed(2) + 'px');
      opening.style.setProperty('--motto-y', (-progress * 12).toFixed(2) + 'px');
      opening.style.setProperty('--motto-turn', (progress * .75).toFixed(3) + 'deg');
      opening.style.setProperty('--motto-scale', (1 - progress * .1).toFixed(4));
      opening.style.setProperty('--motto-opacity', (1 - smooth((progress - .6) / .4) * .25).toFixed(4));
      $('.display-star', motto).style.setProperty('--star-angle', (progress * 300).toFixed(2) + 'deg');
      window.XPWave?.setProgress(progress);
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
    syncWave(); scheduleConsole(); syncRecordings(); gallerySync.forEach(sync => sync()); window.XPScroll.request();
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
  addEventListener('xp-qualitychange', () => { syncWave(); window.XPScroll.request(); });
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

// Follow the existing scroll scheduler. Only the new case studies need extra planes.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = Array.from(document.querySelectorAll('.tech-essay, .field-cases>article'), el => ({
    el, summary:el.querySelector('.field-summary'), body:el.querySelector('.field-body')
  }));
  const clamp = v => Math.min(1,Math.max(0,v));
  window.XPScroll.register('case-depth', ({width,height}) => {
    const state = panels.map(({el,summary,body}) => {
      const {top,bottom} = el.getBoundingClientRect();
      if (top > height + 160 || bottom < -160) return null;
      const compact = width <= 800;
      const progress = reduce.matches ? 1 : clamp((height - top) / (height * .74));
      const t = (1-progress)**2;
      const parallax = reduce.matches || compact ? 0 : clamp((height*.3-top)/height)*Math.min(height*.09,74);
      return {el,summary,body,dy:t*(compact?32:84),offset:parallax,t};
    });
    return () => {
      for (const row of state) {
        if (!row) continue;
        const {el,summary,body,dy,offset,t}=row;
        summary.style.setProperty('--summary-y', (offset-dy*.32).toFixed(1)+'px');
        body.style.setProperty('--details-y', dy.toFixed(1)+'px');
        el.style.setProperty('--case-reveal', (1-t).toFixed(3));
      }
    };
  });
  reduce.addEventListener('change',()=>window.XPScroll.request());
  window.XPScroll.request();
})();
