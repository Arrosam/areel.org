// The first time a page draws something of a new kind, the browser builds small programs for the graphics card. Until they
// are ready nothing on the page moves: a tenth of a second for some, more than a second for others. So the next step is
// drawn once in advance, too faint to see, while the visitor looks at a still page. Only the next one: a key pressed in the
// meantime has to wait for the program being built, and preparing more would cost more of that than it saves.
// `parts`: { at, play }. `at` is the step it leads to. play() is a generator that puts up one picture after another and
// takes everything down again at the end, or when it is cut short.
function makeRehearsal(parts) {
  const rule = Object.freeze({
    restMs: 150,    // stillness before the first part
    leastMs: 50,    // a picture stays at least this long, since drawing starts a frame or two later
    calmFrames: 4,  // and until this many frames in a row come on time
    onTimeMs: 40,
    patienceMs: 4000, patienceFrames: 30  // a page that never draws freely in this time is too slow for any of this
  });
  let timer, frame, playing = null, current;
  function pause() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    if (playing) {
      playing.return();
      // Cut short: another time, if the visitor passes here again.
      parts.push(current);
    }
    playing = null;
  }
  // Run `then` once the page draws freely again.
  function settled(then) {
    const start = performance.now();
    let last = start, calm = 0, frames = 0;
    function tick(now) {
      calm = now - last < rule.onTimeMs ? calm + 1 : 0;
      last = now;
      // A long pause while programs are built is a single frame.
      if (++frames > rule.patienceFrames && now - start > rule.patienceMs) { pause(); parts.length = 0; return; }
      if (calm >= rule.calmFrames && now - start >= rule.leastMs) then();
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }
  function start(part) {
    parts.splice(parts.indexOf(part), 1);
    current = part;
    playing = part.play();
    turn();
  }
  function turn() {
    let over = true;
    try { over = playing.next().done; } catch (error) {
      // The page works without any of this.
      parts.length = 0;
      console.error(error);
    }
    if (over) playing = null;
    else settled(turn);
  }
  function resume(step) {
    pause();
    const part = parts.find(({ at }) => at === step + 1);
    if (part) timer = setTimeout(settled, rule.restMs, () => start(part));
  }
  return { pause, resume };
}
