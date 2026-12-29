/* 见字如面 · 晴天的信
   九帧照片轮播 / 淡入读信 / 晴天伴读音乐 / 全屏照片灯箱 */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const pad2 = (number) => String(number).padStart(2, '0');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => motionQuery.matches;

  const opening = $('#opening');
  const story = $('#story');
  const openingSlides = $('#openingSlides');
  const photoReel = $('#photoReel');
  const openLetter = $('#openLetter');
  const slideNow = $('#slideNow');
  const audio = $('#bgm');
  const musicToggle = $('#musicToggle');
  const musicState = $('#musicState');
  const progressBar = $('[data-progress]');
  const lightbox = $('#lightbox');
  const lightboxImage = $('#lightboxImage');
  const lightboxCount = $('#lightboxCount');
  const lightboxTitle = $('#lightboxTitle');
  const lightboxNote = $('#lightboxNote');

  // 所有照片都从照片墙读取，单文件版因此不会重复内嵌同一张图。
  const photos = $$('[data-photo]', $('#photoWall')).map((card, index) => {
    const img = $('img', card);
    return {
      index,
      card,
      trigger: $('[data-lightbox-trigger]', card),
      src: img.getAttribute('src'),
      alt: img.getAttribute('alt') || '',
      title: card.dataset.title || '',
      note: $('.photo-card__note', card).textContent.trim(),
      layout: card.dataset.layout === 'framed' ? 'framed' : 'wide',
      focus: card.dataset.focus || '50% 50%'
    };
  });
  const total = photos.length;

  /* ---------- 用照片墙的图片搭建回忆轮播 ---------- */
  const slides = [];
  const reelButtons = [];
  let activeSlide = 0;
  let slideshowTimer = 0;
  let opened = false;

  photos.forEach((photo, index) => {
    const slide = document.createElement('div');
    slide.className = `slide slide--${photo.layout}`;
    slide.style.setProperty('--focus', photo.focus);

    const blur = document.createElement('img');
    blur.className = 'slide__blur';
    blur.src = photo.src;
    blur.alt = '';
    blur.draggable = false;
    blur.decoding = 'async';

    const main = document.createElement('img');
    main.className = 'slide__main';
    main.src = photo.src;
    main.alt = '';
    main.draggable = false;
    main.decoding = 'async';

    slide.append(blur, main);
    openingSlides.appendChild(slide);
    slides.push(slide);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'reel-btn';
    button.setAttribute('aria-label', `切换到背景照片 ${pad2(index + 1)}：${photo.title}`);
    button.setAttribute('aria-pressed', 'false');
    const thumb = document.createElement('img');
    thumb.src = photo.src;
    thumb.alt = '';
    thumb.draggable = false;
    button.appendChild(thumb);
    button.addEventListener('click', () => showSlide(index, true));
    photoReel.appendChild(button);
    reelButtons.push(button);
  });

  function showSlide(index, manual = false) {
    if (!total) return;
    activeSlide = (index + total) % total;
    slides.forEach((slide, i) => slide.classList.toggle('is-active', i === activeSlide));
    reelButtons.forEach((button, i) => {
      const active = i === activeSlide;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (slideNow) slideNow.textContent = pad2(activeSlide + 1);
    if (manual) restartSlideshow();
  }

  function stopSlideshow() {
    window.clearInterval(slideshowTimer);
    slideshowTimer = 0;
  }

  function restartSlideshow() {
    stopSlideshow();
    if (opened || calm()) return;
    slideshowTimer = window.setInterval(() => showSlide(activeSlide + 1), 5200);
  }

  if (total) {
    showSlide(0);
    restartSlideshow();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopSlideshow();
    else restartSlideshow();
  });
  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', restartSlideshow);
  }

  /* ---------- 静态照片位置：序章、随信小卡、尾页 ---------- */
  const imageAt = (index) => photos[Math.max(0, Math.min(index, total - 1))] || null;
  const walkPhoto = imageAt(2);
  const sunPhoto = imageAt(0);
  const handPhoto = imageAt(4);
  const overtureBg = $('#overtureBg');
  if (overtureBg && walkPhoto) overtureBg.style.backgroundImage = `url("${walkPhoto.src}")`;
  const tallSlot = $('#letterPhotoTall');
  const smallSlot = $('#letterPhotoSmall');
  if (tallSlot && sunPhoto) {
    tallSlot.src = sunPhoto.src;
    tallSlot.alt = sunPhoto.alt;
  }
  if (smallSlot && handPhoto) {
    smallSlot.src = handPhoto.src;
    smallSlot.alt = handPhoto.alt;
  }
  const finalePhoto = $('#finalePhoto');
  const finaleBlur = $('#finaleBlur');
  if (finalePhoto && sunPhoto) finalePhoto.src = sunPhoto.src;
  if (finaleBlur && sunPhoto) finaleBlur.src = sunPhoto.src;

  /* ---------- 翻开信笺，让《晴天》随点击响起 ---------- */
  if (story) story.inert = true;
  if (opening) opening.inert = false;

  if (openLetter) {
    openLetter.addEventListener('click', () => {
      if (opened) return;
      opened = true;
      stopSlideshow();
      document.body.classList.add('is-open');
      if (opening) {
        opening.inert = true;
        opening.setAttribute('aria-hidden', 'true');
      }
      if (story) {
        story.inert = false;
        story.setAttribute('aria-hidden', 'false');
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      updateProgress();
      startMusic();
      const heading = $('#overture-title');
      if (heading) window.setTimeout(() => heading.focus({ preventScroll: true }), calm() ? 0 : 650);
    });
  }

  let fadeFrame = 0;
  let audioStarted = false;
  const MUSIC_VOLUME = 0.82;

  function setMusicUi(playing, available = true) {
    document.body.classList.toggle('music-playing', playing);
    if (musicToggle) musicToggle.setAttribute('aria-pressed', String(playing));
    if (musicState) {
      if (playing) musicState.textContent = '正在播放';
      else if (!available) musicState.textContent = '音乐暂不可用';
      else musicState.textContent = audioStarted ? '已暂停 · 轻触继续' : '点击播放';
    }
  }

  function fadeTo(target, duration = 1200) {
    window.cancelAnimationFrame(fadeFrame);
    const from = audio.volume;
    const startedAt = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startedAt) / duration);
      const eased = t * t * (3 - 2 * t);
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * eased));
      if (t < 1) fadeFrame = window.requestAnimationFrame(tick);
    };
    fadeFrame = window.requestAnimationFrame(tick);
  }

  async function startMusic() {
    if (!audio) return;
    window.cancelAnimationFrame(fadeFrame);
    audio.volume = audioStarted ? MUSIC_VOLUME : 0;
    try {
      await audio.play();
      audioStarted = true;
      setMusicUi(true, true);
      if (audio.volume < MUSIC_VOLUME) fadeTo(MUSIC_VOLUME, 1500);
    } catch (error) {
      setMusicUi(false, false);
    }
  }

  function pauseMusic() {
    if (!audio) return;
    window.cancelAnimationFrame(fadeFrame);
    fadeTo(0, 180);
    window.setTimeout(() => {
      if (audio.paused) return;
      audio.pause();
    }, 190);
  }

  if (audio) {
    audio.loop = true;
    audio.addEventListener('play', () => {
      audioStarted = true;
      setMusicUi(true, true);
    });
    audio.addEventListener('pause', () => {
      window.cancelAnimationFrame(fadeFrame);
      setMusicUi(false, true);
    });
    audio.addEventListener('error', () => setMusicUi(false, false));
  }

  if (musicToggle && audio) {
    musicToggle.addEventListener('click', () => {
      if (audio.paused) startMusic();
      else pauseMusic();
    });
  }

  /* ---------- 阅读进度与入场上浮 ---------- */
  let progressFrame = 0;
  function updateProgress() {
    if (!progressBar) return;
    const root = document.documentElement;
    const max = root.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progressBar.style.transform = `scaleX(${ratio})`;
  }
  window.addEventListener('scroll', () => {
    if (progressFrame) return;
    progressFrame = window.requestAnimationFrame(() => {
      progressFrame = 0;
      updateProgress();
    });
  }, { passive: true });
  window.addEventListener('resize', updateProgress);
  updateProgress();

  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !calm()) {
    reveals.forEach((element) => {
      if (element.classList.contains('photo-card')) {
        const index = photos.findIndex((photo) => photo.card === element);
        element.style.setProperty('--delay', `${Math.max(0, index % 3) * 90}ms`);
      }
    });
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    reveals.forEach((element) => observer.observe(element));
  } else {
    reveals.forEach((element) => element.classList.add('is-visible'));
  }

  /* ---------- 照片灯箱：点击放大，左右切换 ---------- */
  let currentPhoto = 0;
  let lastTrigger = null;
  let lightboxSwitch = 0;

  function renderLightbox(index) {
    if (!total) return;
    currentPhoto = (index + total) % total;
    const photo = photos[currentPhoto];
    lightboxImage.classList.add('is-switching');
    window.clearTimeout(lightboxSwitch);
    lightboxSwitch = window.setTimeout(() => {
      lightboxImage.src = photo.src;
      lightboxImage.alt = photo.alt;
      lightboxTitle.textContent = photo.title;
      lightboxNote.textContent = photo.note;
      lightboxCount.textContent = `${pad2(currentPhoto + 1)} / ${pad2(total)}`;
      const preload = new Image();
      preload.onload = preload.onerror = () => lightboxImage.classList.remove('is-switching');
      preload.src = photo.src;
      if (preload.complete) lightboxImage.classList.remove('is-switching');
    }, calm() ? 0 : 140);
  }

  function openLightbox(index, trigger) {
    if (!lightbox || !total) return;
    lastTrigger = trigger || null;
    renderLightbox(index);
    document.body.classList.add('lightbox-open');
    if (typeof lightbox.showModal === 'function') {
      if (!lightbox.open) lightbox.showModal();
    } else {
      lightbox.setAttribute('open', '');
    }
  }

  function restoreAfterLightboxClose() {
    document.body.classList.remove('lightbox-open');
    window.clearTimeout(lightboxSwitch);
    if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus({ preventScroll: true });
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.hasAttribute('open')) return;
    if (typeof lightbox.close === 'function') lightbox.close();
    else {
      lightbox.removeAttribute('open');
      lightbox.dispatchEvent(new Event('close'));
    }
    // 立即恢复页面状态，不让关闭动画或浏览器事件时序影响焦点归还。
    restoreAfterLightboxClose();
  }

  photos.forEach((photo) => {
    photo.trigger.addEventListener('click', () => openLightbox(photo.index, photo.trigger));
  });

  if (lightbox) {
    $('[data-lightbox-close]', lightbox).addEventListener('click', closeLightbox);
    $('[data-lightbox-prev]', lightbox).addEventListener('click', () => renderLightbox(currentPhoto - 1));
    $('[data-lightbox-next]', lightbox).addEventListener('click', () => renderLightbox(currentPhoto + 1));
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) closeLightbox();
    });
    lightbox.addEventListener('close', restoreAfterLightboxClose);
    lightbox.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeLightbox();
    });
    lightbox.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        renderLightbox(currentPhoto - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        renderLightbox(currentPhoto + 1);
      }
    });
    // Esc 由页面主动收口，确保键盘关闭后同步移除遮罩状态并把焦点还给原照片。
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && lightbox.open) {
        event.preventDefault();
        closeLightbox();
      }
    }, true);
  }
})();
