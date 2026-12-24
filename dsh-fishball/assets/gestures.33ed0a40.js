// Turns a stream of wheel events into single swipes. Browsers do not say where the fingers left the trackpad, and
// macOS keeps sending momentum for a second or more, so silence alone cannot separate two swipes. Momentum only ever
// fades: a stream that has clearly faded and then clearly rises again, or that turns round, is a new swipe.
function makeSwipes() {
  const rule = Object.freeze({
    thresholdPx: 12,   // travel that counts as deliberate
    leakPx: .02,       // per ms; drift slower than this (resting fingers) never adds up
    gapMs: 120,        // silence that ends a swipe and its momentum
    windowMs: 90,      // speed is the travel within this window; an event's travel is spread over the time since the last
    mergedMs: 110,     // one, up to this long, so that merged or late events do not look like a push
    stallMs: 30,       // touching the trackpad stops momentum dead: a hole in the stream followed by a much slower event
    fadedTo: .5,       // of the peak, before a rise can count
    riseBy: 1.6, risePx: 8
  });
  const recent = [];
  let last = -Infinity, sign = 0, travel = 0, against = 0, spent = false, peak = 0, low = 0;
  function restart(way, distance) { sign = way; travel = distance; against = 0; spent = false; peak = low = 0; }
  function spend() { spent = true; travel = against = 0; }
  // Returns the direction of a swipe that has just become deliberate, otherwise 0.
  function feed({ delta, time, notch = false, busy = false }) {
    const way = Math.sign(delta), size = Math.abs(delta), gap = time - last;
    last = time;
    if (gap > rule.gapMs) { recent.length = 0; if (spent || way !== sign) restart(way, 0); }
    while (recent.length && time - recent[0].time >= rule.windowMs) recent.shift();
    if (way !== sign) {
      // Lifting fingers can wobble backwards by a pixel or two; momentum itself never turns.
      against += size;
      if (spent && against < rule.thresholdPx) return 0;
      recent.length = 0;
      restart(way, spent ? against - size : 0);
    }
    against = 0;
    const span = Math.max(1, Math.min(gap, rule.mergedMs));
    if (gap > rule.stallMs && size / span * rule.windowMs < low * rule.fadedTo) recent.length = 0;
    recent.push({ time, size, span });
    let covered = 0, sum = 0;
    for (const item of recent) {
      const part = Math.min(1, (item.time - time + rule.windowMs) / item.span);
      covered += item.span * part; sum += item.size * part;
    }
    const speed = sum / covered * rule.windowMs;
    if (spent) {
      const faded = low < peak * rule.fadedTo;
      if (!notch && faded && speed > low * rule.riseBy + rule.risePx) restart(way, 0);
      else { if (speed >= peak) peak = low = speed; else low = Math.min(low, speed); return 0; }
    }
    travel = Math.max(0, travel - Math.min(gap, rule.gapMs * 9) * rule.leakPx) + size;
    // Nothing queues: a swipe that becomes deliberate during a transition is used up by it.
    if (!notch && travel < rule.thresholdPx) return 0;
    spend(); peak = low = speed;
    return busy ? 0 : way;
  }
  return { feed, spend, rule };
}

// Bind once. The tour owns the index and scroll position, including on jumps and layout changes.
function bindGestures(api) {
  const gesture = Object.freeze({ thresholdPx: 36, quietMs: 180, linePx: 16, notch: 120, roundingPx: 1, zoomed: 1.01, looking: 1.15 });
  const swipes = makeSwipes();
  const keys = Object.freeze({ ArrowDown: 1, PageDown: 1, End: 1, ArrowUp: -1, PageUp: -1, Home: -1 });
  const space = " ";
  const controls = "button, summary";
  const fields = "input, textarea, select";
  const inTour = () => api.enabled() && api.index() <= api.last;
  let touch, quietUntil = 0;
  // From the second finger until all have lifted. The page can still move after the zoom is back at 1.
  let pinching = false;
  // Zoomed in with two fingers, moving is for looking around. A slight zoom often happens by accident: swipes still count.
  const zoomed = (by = gesture.zoomed) => visualViewport?.scale > by;

  function reset() {
    touch = null;
    // The browser's own jump to a link target can arrive after the tour has settled on it. It is not a gesture.
    quietUntil = performance.now() + gesture.quietMs;
    release();
  }

  // Native scrolling that got past the lock (a fling from below, a browser shortcut) has no direction to classify:
  // it stays used up until it has been quiet.
  function settling() {
    const now = performance.now(), waiting = now < quietUntil;
    if (waiting || api.busy()) quietUntil = now + gesture.quietMs;
    return waiting || api.busy();
  }

  function play(to) {
    touch = null;
    swipes.spend();
    quietUntil = performance.now() + gesture.quietMs;
    api.play(to);
  }

  // Return false only when the browser should carry this input into the page below.
  function step(delta) {
    const to = api.index() + Math.sign(delta);
    if (to > api.last) {
      api.leave();
      return false;
    }
    if (to >= 0) play(to);
    return true;
  }

  function wheel(event) {
    if (event.ctrlKey || !event.deltaY || zoomed(gesture.looking)) return;
    const { deltaMode, wheelDeltaY = 0, timeStamp } = event;
    const unit = deltaMode === WheelEvent.DOM_DELTA_PAGE ? innerHeight
      : deltaMode === WheelEvent.DOM_DELTA_LINE ? gesture.linePx : 1;
    // A wheel click reports whole notches; a trackpad reports three times its pixel distance.
    const notch = deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
      (wheelDeltaY !== 0 && wheelDeltaY % gesture.notch === 0 && Math.abs(wheelDeltaY) !== Math.abs(event.deltaY) * 3);
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    // Follow the stream outside the demo as well: its momentum may carry over the edge.
    const way = sideways ? 0 : swipes.feed({ delta: event.deltaY * unit, time: timeStamp, notch, busy: inTour() && api.busy() });
    if (!inTour() || (way && !step(way))) return;
    if (event.cancelable) event.preventDefault();
  }

  function keydown(event) {
    if (!inTour() || event.defaultPrevented || event.isComposing || event.altKey) return;
    const { key, target } = event;
    if (target.isContentEditable || target.closest?.(fields)) return;
    if (key === space && target.closest?.(controls)) return;
    const direction = key === space ? (event.shiftKey ? -1 : 1) : keys[key];
    if (!direction) return;
    if (event.repeat || api.busy() || step(direction)) event.preventDefault();
  }

  function touchstart(event) {
    if (event.touches.length > 1) pinching = true;
    touch = event.target !== track && inTour() && !api.busy() && event.touches.length === 1 ? event.touches[0] : null;
  }

  function touchend(event) {
    if (!pinching || event.touches.length) return;
    pinching = false;
    quietUntil = performance.now() + gesture.quietMs;
  }

  function touchmove(event) {
    if (!inTour() || event.touches.length !== 1) return;
    if (zoomed(gesture.looking)) { touch = null; return; }
    if (api.busy()) touch = null;
    if (touch) {
      const delta = touch.clientY - event.touches[0].clientY;
      // Pulling down on the first screen belongs to the browser: it reloads the page.
      if (!api.index() && delta < 0) return;
      // Native panning must be allowed on the very first move. Once cancelled,
      // a browser may not resume scrolling until the next touchstart.
      if (api.index() === api.last && Math.abs(delta) < gesture.thresholdPx) return;
      const exit = api.index() === api.last && delta > 0;
      if ((exit || Math.abs(delta) >= gesture.thresholdPx) && !step(delta)) return;
    }
    if (event.cancelable) event.preventDefault();
  }

  let loading = true;
  const loaded = () => { loading = false; };
  window.addEventListener("load", () => requestAnimationFrame(() => requestAnimationFrame(loaded)));
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.addEventListener(type, loaded, { once: true, passive: true });
  let before = 0;
  function scroll() {
    const up = scrollY < before;
    before = scrollY;
    if (!api.enabled()) return;
    const index = api.index();
    if (index > api.last) {
      // Lock on arrival, not on the first move past it: a key that ends exactly on the edge must count.
      if (up && scrollY <= api.position(api.last) + gesture.roundingPx) play(api.last);
      return;
    }
    // Safari scrolls the page itself while a zoomed-in visitor looks around.
    if (zoomed()) {
      if (visualViewport.pageTop - visualViewport.offsetTop > api.position(api.last) + gesture.thresholdPx) api.depart();
      return;
    }
    // Scroll events are not cancellable. Ignore our own rounded writes, but
    // restore the anchor whenever a drag or native fling gets past the lock.
    const anchor = api.position(index);
    const delta = scrollY - anchor;
    if (Math.abs(delta) <= gesture.roundingPx) return;
    if (pinching) return void scrollTo(scrollX, anchor);
    // The browser goes to the stop in the address by itself, too: while the page loads, or just after the address changed.
    // The tour is there already.
    const waiting = settling();
    if ((loading || waiting) && api.addressed()) return void scrollTo(scrollX, anchor);
    // Past the end of the tour the browser is taking the visitor to something: a word found on the page, a link to a
    // passage, a script. Gestures cannot get there.
    if (scrollY > api.position(api.last) + gesture.thresholdPx) return void api.depart();
    if (waiting || Math.abs(delta) < gesture.thresholdPx || (index === 0 && delta < 0)) scrollTo(scrollX, anchor);
    else step(delta);
  }

  // Browser chrome reports scroll deltas, not mouseup. Capture our own thumb
  // so pauses and reversals in a single press cannot re-arm the tour.
  const track = document.createElement("div");
  track.className = "page-track";
  track.setAttribute("aria-hidden", "true");
  document.body.append(track);
  let drag;
  function paintThumb() {
    const height = document.documentElement.scrollHeight;
    const ratio = innerHeight / height;
    track.style.setProperty("--thumb", `${innerHeight * ratio}px`);
    track.style.setProperty("--pos", `${scrollY * ratio}px`);
    return ratio;
  }
  function move(event) {
    if (event.pointerId !== drag?.id || drag.done || !api.enabled()) return;
    const y = drag.start + (event.clientY - drag.y) / drag.ratio;
    const delta = y - drag.start;
    const edge = api.position(api.last);
    if (api.busy()) drag.done = true;
    else if (drag.start >= edge && y > edge) {
      api.leave();
      scrollTo(0, y);
    } else if (drag.start > edge || api.index() > api.last) {
      drag.done = true;
      play(api.last);
    } else if (Math.abs(delta) >= gesture.thresholdPx) {
      drag.done = true;
      step(delta);
    }
  }
  track.addEventListener("pointerdown", event => {
    if (event.button || drag || !api.enabled()) return;
    event.preventDefault();
    if (event.isTrusted) track.setPointerCapture(event.pointerId);
    const ratio = paintThumb();
    const offset = event.clientY - scrollY * ratio;
    const onThumb = offset >= 0 && offset <= innerHeight * ratio;
    drag = { id: event.pointerId, done: api.busy(), start: scrollY, ratio,
      y: onThumb ? event.clientY : (scrollY + innerHeight / 2) * ratio };
    move(event);
  });
  track.addEventListener("pointermove", move);
  function release() { drag = null; }
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) track.addEventListener(type, release);
  window.addEventListener("blur", release);
  window.addEventListener("scroll", paintThumb, { passive: true });
  new ResizeObserver(paintThumb).observe(document.body);

  reset();
  window.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("keydown", keydown);
  window.addEventListener("touchstart", touchstart, { passive: true });
  window.addEventListener("touchmove", touchmove, { passive: false });
  for (const type of ["touchend", "touchcancel"]) window.addEventListener(type, touchend, { passive: true });
  window.addEventListener("scroll", scroll, { passive: true });
  // Zoomed out again: back to the stop.
  let looking = false;
  visualViewport?.addEventListener("resize", () => {
    if (zoomed()) looking = true;
    else if (looking) {
      looking = false;
      if (inTour() && !api.busy()) scrollTo(scrollX, api.position(api.index()));
    }
  });
  return { reset };
}
