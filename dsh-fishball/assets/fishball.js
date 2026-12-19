/* DSH-Fishball site: the scroll-driven tour and the copy buttons.
   Language-free on purpose: every word lives in the page (en/ or zh/), so one script serves both. */
(() => {
  'use strict';

  const TOUR = Object.freeze({
    root: '[data-tour]',
    stage: '.stage',
    chapter: '[data-chapter]',
    copy: '.copy',
    cue: '[data-at]',
    rail: '[data-rail]',
    fitBox: '.window-fit',
    window: '.window',
    activeClass: 'is-active',
    pastClass: 'is-past',
    onClass: 'is-on',
    cpVar: '--cp',
    fitVar: '--fit',
    countVar: '--chapter-count',
    // A rail jump lands near the end of its chapter, so the reader sees the demo fully played
    // rather than an empty frame waiting for the first scroll.
    jumpProgress: 0.9,
    // The demo window may grow a little past its design size on large screens, but not so far that it blurs.
    maxFitScale: 1.2,
    cpDigits: 4,
  });

  const COPY = Object.freeze({
    button: '[data-copy]',
    stateAttr: 'state',
    doneLabel: '.copy-done',
    status: '[data-copy-status]',
    doneState: 'done',
    resetMs: 1600,
  });

  const clamp01 = (n) => Math.min(1, Math.max(0, n));

  /** Splits overall tour progress p (0..1) into the active chapter and that chapter's own progress (0..1). */
  function locate(p, count) {
    const scaled = p * count;
    const index = Math.min(Math.floor(scaled), count - 1);
    return { index, local: clamp01(scaled - index) };
  }

  /** A chapter before the active one is fully played (1), one after it not started (0). */
  function chapterProgress(chapter, at) {
    if (chapter < at.index) return 1;
    if (chapter > at.index) return 0;
    return at.local;
  }

  /** A cue outside any chapter has no progress to follow, so it is left alone (null) rather than breaking the tour. */
  function readCue(el) {
    const chapterEl = el.closest(TOUR.chapter);
    if (!chapterEl) return null;
    return {
      el,
      chapter: Number(chapterEl.dataset.chapter),
      at: Number(el.dataset.at),
      until: el.dataset.until === undefined ? Infinity : Number(el.dataset.until),
    };
  }

  function setupTour(root) {
    const stage = root.querySelector(TOUR.stage);
    const fitBox = root.querySelector(TOUR.fitBox);
    const win = root.querySelector(TOUR.window);
    const chapters = [...root.querySelectorAll(TOUR.chapter)];
    // Cues are matched to the chapter element that contains them; chapter elements themselves are not cues.
    const cues = [...root.querySelectorAll(TOUR.cue)].map(readCue).filter(Boolean);
    const count = root.querySelectorAll(TOUR.copy + TOUR.chapter).length;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    root.style.setProperty(TOUR.countVar, String(count));

    // Measured against the pinned stage rather than innerHeight: on mobile the URL bar changes
    // innerHeight while the stage keeps its svh height.
    const scrollRange = () => Math.max(0, root.offsetHeight - stage.offsetHeight);

    function render() {
      const range = scrollRange();
      const p = range > 0 ? clamp01(-root.getBoundingClientRect().top / range) : 0;
      const at = locate(p, count);
      for (const el of chapters) {
        const i = Number(el.dataset.chapter);
        el.style.setProperty(TOUR.cpVar, chapterProgress(i, at).toFixed(TOUR.cpDigits));
        el.classList.toggle(TOUR.activeClass, i === at.index);
        el.classList.toggle(TOUR.pastClass, i < at.index);
        if (el.matches(TOUR.rail + ' *')) el.setAttribute('aria-current', i === at.index ? 'step' : 'false');
      }
      for (const cue of cues) {
        const cp = chapterProgress(cue.chapter, at);
        cue.el.classList.toggle(TOUR.onClass, cp >= cue.at && cp < cue.until);
      }
    }

    // The window keeps one design size (CSS --win-w/--win-h) and is scaled to its box, so the mock
    // keeps its proportions on every screen. offsetWidth ignores transforms, so it reads the design size.
    function fit() {
      const box = fitBox.getBoundingClientRect();
      const scale = Math.min(box.width / win.offsetWidth, box.height / win.offsetHeight, TOUR.maxFitScale);
      root.style.setProperty(TOUR.fitVar, String(Math.max(0, scale)));
    }

    let queued = false;
    function schedule() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; render(); });
    }

    function jumpTo(chapter) {
      const top = root.getBoundingClientRect().top + window.scrollY;
      const target = top + ((chapter + TOUR.jumpProgress) / count) * scrollRange();
      window.scrollTo({ top: target, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    root.querySelector(TOUR.rail).addEventListener('click', (event) => {
      const button = event.target.closest(TOUR.chapter);
      if (button) jumpTo(Number(button.dataset.chapter));
    });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // The window's box also changes without a resize event (web font arriving, breakpoints), so watch the box itself.
    new ResizeObserver(fit).observe(fitBox);
    fit();
    render();
  }

  function setupCopy(button) {
    const source = document.getElementById(button.dataset.copy);
    // The visible "Copied" swap is opacity only, which screen readers do not notice; this live region announces it.
    const status = button.querySelector(COPY.status);
    const doneText = button.querySelector(COPY.doneLabel).textContent;
    let timer = 0;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(source.textContent.trim());
      } catch {
        // Clipboard access can be refused (no secure context, no permission): select the text so a
        // manual copy is one keystroke away instead of failing silently.
        window.getSelection().selectAllChildren(source);
        return;
      }
      button.dataset[COPY.stateAttr] = COPY.doneState;
      status.textContent = doneText;
      clearTimeout(timer);
      timer = setTimeout(() => { delete button.dataset[COPY.stateAttr]; status.textContent = ''; }, COPY.resetMs);
    });
  }

  document.querySelectorAll(TOUR.root).forEach(setupTour);
  document.querySelectorAll(COPY.button).forEach(setupCopy);
})();
