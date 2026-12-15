(() => {
  const root = document.documentElement;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  const STORAGE_KEY = 'bep-home-motion-paused';

  const prefersReducedMotion = () => reducedMotionQuery.matches;

  let userPaused = false;
  try {
    userPaused = window.sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    userPaused = false;
  }

  const isPaused = () => prefersReducedMotion() || userPaused;

  // Populate donut arc CSS variables required by @keyframes ring-draw
  document.querySelectorAll('.donut-segment').forEach((segment) => {
    const raw = (segment.getAttribute('stroke-dasharray') || '').trim().split(/\s+/);
    const arcLength = raw[0] || '0';
    const arcGap = raw[1] || '100';
    segment.style.setProperty('--arc-length', arcLength);
    segment.style.setProperty('--arc-gap', arcGap);
  });

  // Scroll progress bar
  const progressBar = document.createElement('div');
  progressBar.className = 'page-scroll-progress';
  progressBar.setAttribute('aria-hidden', 'true');
  document.body.append(progressBar);

  // Parallax elements
  const parallaxTargets = [...document.querySelectorAll('.hero-food, .day-meal > img')];

  // Scroll reveal elements (keep hero-food & hero-copy painted immediately for fast LCP)
  const revealTargets = [
    ...document.querySelectorAll(
      '.home-section-heading, .onb-showcase, .day-meal, .home-budget, .home-pantry, .habit-card, .ring-card, .charts-summary-bar, .home-assistant-band, .story-card, .home-final',
    ),
  ];

  // Ambient floating indicators
  const ambientTargets = [...document.querySelectorAll('.hero-plan, .hero-reuse, .onb-demo-mascot')];
  ambientTargets.forEach((el) => el.classList.add('ambient-motion'));

  // Pointer tilt cards
  const tiltTargets = [
    ...document.querySelectorAll('.hero-scene, .onb-spotlight-frame, .day-meal, .preview-card-light, .story-card'),
  ];

  // Scroll reveal observer
  const revealIfVisibleOrPassed = () => {
    const cutoff = window.innerHeight * 0.96;
    revealTargets.forEach((el) => {
      if (el.classList.contains('is-revealed')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < cutoff) {
        el.classList.add('is-revealed');
      }
    });
  };

  if ('IntersectionObserver' in window && !isPaused()) {
    revealTargets.forEach((el, index) => {
      el.classList.add('scroll-reveal');
      const delayMs = (index % 3) * 55;
      if (delayMs > 0) el.style.setProperty('--reveal-delay', `${delayMs}ms`);
    });
    revealIfVisibleOrPassed();

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.02, rootMargin: '0px 0px -10px 0px' },
    );

    revealTargets.forEach((el) => {
      if (!el.classList.contains('is-revealed')) revealObserver.observe(el);
    });
  } else {
    revealTargets.forEach((el) => el.classList.add('is-revealed'));
  }

  // Ambient viewport observer (only run keyframe animations while visible)
  if ('IntersectionObserver' in window) {
    const ambientObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('is-in-view', entry.isIntersecting);
        });
      },
      { threshold: 0.05 },
    );
    ambientTargets.forEach((el) => ambientObserver.observe(el));
  } else {
    ambientTargets.forEach((el) => el.classList.add('is-in-view'));
  }

  // Subtle pointer tilt for fine pointers
  const clearTilt = (el) => {
    el.style.removeProperty('--tilt-x');
    el.style.removeProperty('--tilt-y');
  };

  if (finePointerQuery.matches) {
    tiltTargets.forEach((el) => {
      el.classList.add('pointer-tilt');
      let tiltRaf = 0;

      el.addEventListener('pointermove', (event) => {
        if (isPaused() || !finePointerQuery.matches) return;
        const clientX = event.clientX;
        const clientY = event.clientY;
        if (tiltRaf) window.cancelAnimationFrame(tiltRaf);
        tiltRaf = window.requestAnimationFrame(() => {
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
          const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));
          el.style.setProperty('--tilt-x', `${(-ny * 3).toFixed(2)}deg`);
          el.style.setProperty('--tilt-y', `${(nx * 3).toFixed(2)}deg`);
        });
      });

      el.addEventListener('pointerleave', () => {
        if (tiltRaf) {
          window.cancelAnimationFrame(tiltRaf);
          tiltRaf = 0;
        }
        clearTilt(el);
      });
    });
  }

  // Scroll progress & lightweight clamped parallax
  let scrollRaf = 0;
  const updateScrollEffects = () => {
    scrollRaf = 0;
    revealIfVisibleOrPassed();
    const maxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
    const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    root.style.setProperty('--scroll-progress', ratio.toFixed(4));

    if (isPaused()) {
      parallaxTargets.forEach((img) => img.style.setProperty('--scroll-parallax', '0px'));
      return;
    }

    const viewportMid = window.innerHeight / 2;
    parallaxTargets.forEach((img) => {
      const rect = img.getBoundingClientRect();
      if (rect.bottom < -60 || rect.top > window.innerHeight + 60) return;
      const centerOffset = rect.top + rect.height / 2 - viewportMid;
      const shift = Math.max(-16, Math.min(16, -centerOffset * 0.035));
      img.style.setProperty('--scroll-parallax', `${shift.toFixed(1)}px`);
    });
  };

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollRaf) scrollRaf = window.requestAnimationFrame(updateScrollEffects);
    },
    { passive: true },
  );

  // Motion toggle control (do not combine changing Pause/Play text with aria-pressed)
  const motionBtn = document.createElement('button');
  motionBtn.type = 'button';
  motionBtn.className = 'motion-toggle';
  document.body.append(motionBtn);

  const applyMotionState = () => {
    const paused = isPaused();
    root.classList.toggle('motion-paused', paused);

    if (paused) {
      revealTargets.forEach((el) => el.classList.add('is-revealed'));
      tiltTargets.forEach(clearTilt);
    }

    if (prefersReducedMotion()) {
      motionBtn.disabled = true;
      motionBtn.textContent = 'Chuyển động đã giảm';
    } else {
      motionBtn.disabled = false;
      motionBtn.textContent = userPaused ? 'Bật hiệu ứng' : 'Tạm dừng hiệu ứng';
    }

    updateScrollEffects();
    document.dispatchEvent(new CustomEvent('bep:motion-change', { detail: { paused } }));
  };

  motionBtn.addEventListener('click', () => {
    if (prefersReducedMotion()) return;
    userPaused = !userPaused;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, userPaused ? '1' : '0');
    } catch {
      // Ignore storage failures in private browsing contexts
    }
    applyMotionState();
  });

  document.addEventListener('visibilitychange', () => {
    root.classList.toggle('motion-hidden', document.hidden);
  });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', applyMotionState);
  }

  applyMotionState();
})();
