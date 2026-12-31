(() => {
  const theme = document.querySelector("#theme");
  const language = document.querySelector(".lang");
  const colors = document.querySelectorAll('meta[name="theme-color"]');
  const modes = { light: "light", dark: "dark", key: "theme" };
  const query = new URLSearchParams(location.search);

  // A chosen theme travels in the address. Without a choice the other language follows the system as well.
  function updateLanguageLink() {
    language.search = query.has(modes.key) ? new URLSearchParams({ [modes.key]: query.get(modes.key) }) : "";
    language.hash = location.hash;
  }

  function setTheme(mode) {
    const next = mode === modes.dark ? modes.light : modes.dark;
    document.documentElement.dataset.theme = mode;
    const page = getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
    for (const color of colors) color.content = page;
    theme.ariaLabel = theme.title = theme.dataset[next];
    theme.onclick = () => {
      query.set(modes.key, next);
      record(history.state, "?" + query + location.hash);
      setTheme(next);
    };
    updateLanguageLink();
  }

  // The page head has already picked the theme, before the first paint.
  setTheme(document.documentElement.dataset.theme);
  theme.hidden = false;
  window.addEventListener("hashchange", updateLanguageLink);

  const feedback = document.querySelector("#install").dataset;
  const resetMs = 2500;
  let reset;
  let lastStatus;
  function setupCopy(button) {
    const source = document.getElementById(button.dataset.copy);
    const status = button.parentElement.nextElementSibling;
    button.hidden = false;
    button.onclick = async () => {
      clearTimeout(reset);
      if (lastStatus) lastStatus.textContent = "";
      lastStatus = status;
      try {
        await navigator.clipboard.writeText(source.textContent);
        if (lastStatus !== status) return;
        status.textContent = feedback.success;
        reset = setTimeout(() => { status.textContent = ""; }, resetMs);
      } catch {
        if (lastStatus !== status) return;
        window.getSelection().selectAllChildren(source);
        status.textContent = feedback.manual;
      }
    };
  }
  document.querySelectorAll("[data-copy]").forEach(setupCopy);

  const header = document.querySelector("header");
  const story = document.querySelector(".story");
  const canvas = story.querySelector("canvas");
  const cue = story.querySelector(".cue");
  const rail = story.querySelector(".rail");
  const narrative = story.querySelector(".narrative");
  let lens = story.querySelector(".lens");
  let workspace = lens.firstElementChild;
  const figure = lens.parentElement;
  const scenes = [...story.querySelectorAll("article")];
  const last = scenes.length;
  const targets = [document.body, ...scenes];
  // Points of reference outside the locked tour: everything below it, or the whole page in reading order.
  const below = [...document.querySelectorAll("#install, #install :is(h2,h3,h4), #safety, #safety h3, footer")];
  const marks = [...targets, ...below];
  // Browsers without these (Chrome before 104, Safari before 16, Firefox before 112) keep the plain page.
  if (!CSS.supports("translate", "none") || !CanvasRenderingContext2D.prototype.roundRect) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fits = matchMedia("(min-height:480px)");
  const readingLinePx = 64;  // below the header; a heading above this line is being read
  const notePauseMs = 200;
  const rehearsedMs = [480, 160, 700, 960];  // moments of a transition: zoom, press, change of layers, arrival
  const halfway = 4;  // the chapter from which the plugin scene is near
  const duration = { exit: 1480, enter: 500, step: 940, act: 440, grace: 400, session: 1380, archive: 1220, milestones: 1220, work: 1280, tangle: 1900, extend: 1380, fadeOut: 200, fadeIn: 260 };
  const mural = createShoal(canvas);
  if (!mural) return;
  mountWorkspace(workspace, document.documentElement.lang === "en");
  // Keep the live layer intact. Reuse a second, already mounted layer instead of
  // cloning, inserting and discarding hundreds of descendants on every gesture.
  let spare = workspace.cloneNode(true);
  spare.hidden = true;
  lens.append(spare);
  // Behind the plugin tunnel the window keeps showing the cards, so there is always something to fold or unfold.
  const tunnel = makeTunnel(story, lens, pluginIcons, () => {
    workspace.classList.remove("playing");
    if (workspace.dataset.view === "cards" && workspace.dataset.acted === "yes") return;
    workspace.dataset.view = "cards";
    workspace.dataset.acted = "yes";
    camera("cards");
  });
  function swapLayer() {
    previous = workspace;
    previous.classList.add("departing");
    workspace = spare;
    spare = previous;
    workspace.hidden = false;
  }
  const rehearsal = makeRehearsal([
    ...scenes.slice(0, -1).map((_, i) => ({ at: i + 1, play: () => rehearse(i + 1) })),
    { at: last, play: tunnel.rehearse }
  ]);
  let index = 0, enabled = false, busy = false, leaving = false, unit, frame, timer;
  let arriving = null;  // the element that takes the focus once its step is on screen
  // `place`: the mark a freely scrolling visitor is at and its distance from the top of the window. `pending`: a layout
  // waiting for its frame.
  let place = null, pending = 0, width, noting;
  let broken = false;  // after a fault the plain page stays until it is loaded again
  const position = i => Math.round(unit * i);
  const gestures = bindGestures({ enabled: () => enabled && !pending, busy: () => busy, index: () => index, position, last, play, leave,
    addressed: () => index > 0 && location.hash === "#" + targets[index].id,
    depart: () => { leave(); safe(settle); } });

  // Both layers travel on exactly the same camera. Never replace a visible pane mid-zoom.
  const track = { press: 300, wait: 430, zoom: 590, swap: 380, firstRequest: 540, requestGap: 42 };
  const flow = "cubic-bezier(.32,0,.18,1)";
  const effects = [];
  let previous, marker;
  function animate(node, frames, duration, delay = 0) {
    const animation = node.animate(frames, { duration, delay, easing: node === marker ? "linear" : flow, fill: "both" });
    effects.push(animation);
  }
  function clearTrack() {
    for (const effect of effects.splice(0)) effect.cancel();
    tunnel.clear();
    if (previous === spare) {
      spare.hidden = true;
      spare.classList.remove("departing");
    }
    marker?.remove();
    previous = marker = null;
  }
  function point(row, surface, press) {
    const box = row.getBoundingClientRect();
    const x = box.left - surface.left + box.width * .74;
    const y = box.top - surface.top + box.height / 2;
    const touch = matchMedia("(max-width: 900px), (pointer: coarse)").matches;
    marker?.remove();
    marker = document.createElement("div");
    marker.className = touch ? "tap indicator" : "indicator";
    marker.style.cssText = `left:${x}px;top:${y}px`;
    marker.innerHTML = `<svg viewBox="0 0 32 36"><path d="M2 2L28 18L17 20L24 31L17 34L10 22L2 30Z"/></svg>`;
    lens.append(marker);
    const arrive = touch ? "scale(1.6)" : "translate(104px,52px)";
    animate(marker, [{ transform: arrive, opacity: 0 }, { opacity: 1, offset: .25 },
      { transform: "none", opacity: 1, offset: .54 }, { transform: "scale(.73)", offset: .65 },
      { transform: "none", opacity: 1, offset: .83 }, { opacity: 0 }], 490, press - track.press);
    const highlight = { boxShadow: "inset 0 0 0 2px var(--spot)" };
    animate(row, [{ backgroundColor: "var(--wash)" }, { ...highlight, backgroundColor: "var(--pick)" }], 90, press - 35);
  }
  function flurry() {
    workspace.querySelectorAll(".rush").forEach((tile, i) => {
      animate(tile, [{ opacity: 0, transform: "translateY(-80px) scale(.88)" }, { opacity: 1 }], track.swap, track.firstRequest + i * track.requestGap);
    });
  }
  function transition(from, to, start) {
    const session = from === "chat" && to === "session";
    const returning = from === "session" && to === "projects";
    const report = from === "models" && to === "work";
    const archiving = from === "finish" && to === "archive";
    // Fishball gathers whatever is left of the opening pile, from any stop of the first chapter.
    const gathering = to === "overview" && previous.querySelector(`[data-focus=problem]`).offsetWidth > 0;
    const end = lens.getBoundingClientRect();
    const offset = start.top - end.top;
    const delay = session || returning || report || archiving ? track.wait : 0;
    const target = workspace.style.transform;
    const origin = previous.style.transform;
    const row = previous.querySelector(returning ? ".w-open" : ".w-source");
    const reveal = (returning || session) && row.getBoundingClientRect().left < end.left - 1;
    const lead = reveal ? 340 : 0;
    const move = delay + lead;
    if (reveal) {
      const wide = `translate(0px, 0px) scale(${Math.min(lens.clientWidth / row.closest(".dsh-nav").offsetWidth, lens.clientHeight / workspace.offsetHeight)})`;
      previous.style.transform = wide;
      point(row, end, track.press + lead);
      animate(previous, [{ transform: origin }, { transform: wide }], lead);
    }
    // Read target coordinates before starting animations with backwards fill.
    if ((session || returning) && !reveal) point(row, end, track.press);
    if (report) point(previous.querySelector(".w-report"), end, track.press);
    if (archiving) point(previous.querySelector(".w-archive"), end, track.press);
    if (gathering) {
      for (const tile of previous.querySelectorAll(".rush")) {
        const dx = -tile.offsetLeft + tile.parentElement.offsetWidth * .1;
        animate(tile, [{ opacity: getComputedStyle(tile).opacity }, { transform: `translate(${dx}px, ${-tile.offsetTop * .6}px) scale(.6)`, opacity: 0 }], track.zoom);
      }
      if (from !== "problem") animate(previous.querySelector(`[data-focus=${from}]`), [{ opacity: 1 }, { opacity: 0 }], track.swap);
    }
    // The topics take turns ever faster; the tool tries the wall and slides back.
    if (from === "problem" && to === "tangle") {
      workspace.querySelectorAll(".topic").forEach((line, i) => {
        animate(line, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], 220, 330 + 1130 * (1 - (1 - i / 9) ** 1.9));
      });
    }
    if (from === "tangle" && to === "extend") {
      animate(workspace.querySelector(".own-tool"), [{ translate: "var(--away)", opacity: 0 }, { opacity: 1, offset: .2 },
        { translate: "var(--touch)", offset: .5 }, { translate: "calc(var(--touch) * -.35)", offset: .66 },
        { translate: "calc(var(--touch) * .55)", offset: .8 }, { translate: "none" }], 1050, 300);
    }
    const transforms = [{ transform: previous.style.transform }, { transform: target }];
    animate(workspace, transforms, track.zoom, move);
    if (reveal) effects.push(previous.animate(transforms, { duration: track.zoom, delay: move, easing: flow, fill: "forwards" }));
    else animate(previous, transforms, track.zoom, move);
    // Changing the height redraws the whole window, shadow included, on every frame. Only do it when the height differs.
    if (start.height !== end.height) {
      // Freeze the final margin: auto-centering would move the clip twice on zoom-out.
      const { marginTop } = getComputedStyle(lens);
      animate(lens, [{ marginTop, transform: `translateY(${offset}px)`, height: `${start.height}px` },
        { marginTop, transform: "translateY(0)", height: `${end.height}px` }], track.zoom, move);
    } else if (offset) animate(lens, [{ transform: `translateY(${offset}px)` }, { transform: "translateY(0)" }], track.zoom, move);
    animate(previous, [{ opacity: 1 }, { opacity: 0 }], track.swap, gathering ? track.wait : move);
    return lead;
  }

  function camera(view) {
    const inner = workspace.querySelector(".w-inner");
    const focus = workspace.querySelector(`[data-focus="${view}"]`);
    const target = view === "projects" ? inner : view === "milestones" || view === "archive" ? inner.querySelector("[data-focus=projects]") : focus || workspace;
    const child = target.parentElement === inner;
    const left = target.offsetLeft + (child ? inner.offsetLeft : 0);
    const top = target.offsetTop + (child ? inner.offsetTop : 0);
    const includeHost = view === "session" && innerWidth > 700 ? inner.offsetLeft : 0;
    const span = target.offsetWidth + includeHost;
    const margin = target === workspace ? 0 : 24;
    const width = lens.clientWidth, height = lens.clientHeight;
    const scale = Math.min(width / (span + margin), height / (target.offsetHeight + margin), 1.65);
    const axis = (size, center, total) => {
      if (total * scale < size) return (size - total * scale) / 2;
      return Math.min(0, Math.max(size - total * scale, size / 2 - center * scale));
    };
    const x = axis(width, left - includeHost + span / 2, workspace.offsetWidth);
    const y = axis(height, top + target.offsetHeight / 2, workspace.offsetHeight);
    workspace.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }

  // The step leading to scene `to`, stopped at a few moments, on a stand-in for the demo window. See rehearsal.js.
  let standIn;
  function* rehearse(to) {
    const { layer, cast, pointer } = setUp(to), painting = to === 1 ? mural.rehearse() : null;
    try {
      for (const moment of rehearsedMs) {
        for (const effect of cast) {
          effect.pause();
          effect.currentTime = moment;
        }
        painting?.next();
        yield;
      }
      for (const effect of cast.splice(0)) effect.cancel();
      pointer?.remove();
      layer.classList.remove("playing");
      for (const other of standIn.children) other.hidden = other !== layer;
      yield;
      // A change inside a finished picture is drawn differently from a new one.
      layer.dataset.acted = "yes";
      yield;
      if (to === last - 1) yield* tunnel.practise(layer);
    } finally {
      for (const effect of cast) effect.cancel();
      pointer?.remove();
      painting?.return();
      standIn.remove();
    }
  }
  // Borrows the names the real step works with and hands them back at once.
  function setUp(to) {
    const real = [lens, workspace, spare, previous];
    const view = scenes[to - 1].dataset.step, from = scenes[to - 2]?.dataset.step;
    if (!standIn) {
      standIn = lens.cloneNode(true);
      standIn.classList.add("rehearsal");
    }
    figure.append(standIn);
    const pose = (name, acted) => {
      workspace.dataset.view = name;
      workspace.dataset.acted = acted;
      camera(name);
    };
    try {
      lens = standIn;
      [workspace, spare] = lens.children;
      for (const layer of lens.children) {
        layer.hidden = layer === spare;
        layer.classList.remove("departing", "playing");
      }
      if (from) {
        pose(from, "yes");
        swapLayer();
        pose(view, "no");
        transition(from, view, lens.getBoundingClientRect());
      } else {
        pose(view, "yes");
        flurry();
      }
      workspace.classList.add("playing");
      return { layer: workspace, cast: effects.splice(0), pointer: marker };
    } finally {
      [lens, workspace, spare, previous] = real;
      marker = null;
    }
  }

  const chapter = i => Number(scenes[i - 1].dataset.chapter);
  function mark(selected) {
    const current = chapter(selected);
    rail.style.setProperty("--at", current - 1);
    for (const [i, link] of [...rail.children].entries()) {
      if (i + 1 === current) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    }
  }

  function stage(animate) {
    // Text that is about to take the focus is read out by that. Announcing it as well would say it twice.
    narrative.setAttribute("aria-live", arriving ? "off" : "polite");
    const selected = Math.min(last, Math.max(1, index));
    const view = scenes[selected - 1].dataset.step;
    document.documentElement.classList.toggle("below", index > last);
    const opening = !index || leaving;
    header.classList.toggle("opening", opening);
    header.style.setProperty("--control-paper", !index && !busy ? "var(--poster)" : "var(--page)");
    cue.hidden = !!index || busy;
    rail.inert = opening;
    canvas.hidden = !opening;
    story.dataset.scene = index ? view : "welcome";
    for (const [i, scene] of scenes.entries()) {
      const active = i + 1 === selected;
      scene.classList.toggle("selected", active);
      scene.inert = !index || !active;
    }
    mark(selected);
    figure.classList.toggle("catalog", selected === last);
    figure.classList.toggle("animating", animate);
    workspace.classList.toggle("playing", animate);
    if (!animate || view !== "plugins") tunnel.show(view, !animate);
    if (view === "plugins") return;
    workspace.dataset.view = view;
    workspace.dataset.acted = animate ? "no" : "yes";
    camera(view);
    if (!index && !busy) mural.draw(0);
  }

  function stop() {
    clearTrack();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    busy = leaving = false;
    story.removeAttribute("aria-busy");
  }

  // One timed stretch of a transition. Never wait on animationend: hidden tabs and interrupted CSS transitions can drop it.
  function run(length, each, after = settle, done = elapsed => elapsed >= length) {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    timer = setTimeout(() => safe(after), length + duration.grace);
    const start = performance.now();
    function tick(now) {
      safe(() => {
        const elapsed = Math.max(0, now - start);
        if (done(elapsed)) return after();
        each(elapsed);
        frame = requestAnimationFrame(tick);
      });
    }
    tick(start);
  }
  function begin(to) {
    rehearsal.pause();
    index = to;
    busy = true;
    story.setAttribute("aria-busy", "true");
  }

  function linear() {
    rehearsal.pause();
    stop();
    enabled = false;
    tunnel.show(null);
    document.documentElement.classList.remove("pinned");
    cue.hidden = false;
    for (const scene of scenes) scene.inert = false;
    figure.classList.remove("catalog", "animating");
    gestures.reset();
  }

  // When something fails, the page goes on in reading order, at the step the visitor was at or on the way to.
  function safe(action) {
    try { action(); } catch (error) {
      const was = enabled;
      broken = true;
      arriving = null;
      linear();
      if (was && index <= last) {
        targets[index].scrollIntoView();
        save();
      }
      place = reading();
      console.error(error);
    }
  }

  function settle() {
    stop();
    stage(false);
    if (index <= last) scrollTo(0, position(index));
    if (arriving) {
      arriving.tabIndex = -1;
      arriving.focus({ preventScroll: true });
    }
    arriving = null;
    place = free() ? reading() : null;
    // Nothing extra on the first screen: icons start with the first step.
    if (index && index <= last) tunnel.supply(chapter(index) >= halfway);
    // The tunnel never rests, so there is nothing to hide a pause behind.
    if (index < last) rehearsal.resume(index);
    else rehearsal.pause();
  }

  function play(to, { ball = false } = {}) {
    // Coming back up from the page below, the plugin scene is already there: only the lock closes.
    if (index > last) { index = to; save(); return safe(settle); }
    const exit = !index, enter = !to;
    const view = scenes[to - 1]?.dataset.step;
    const from = scenes[index - 1]?.dataset.step;
    const travel = !exit && !enter && index < last && to < last;
    let length = enter ? duration.enter : exit ? duration.exit : duration[view] || duration.step;
    if (from === "session" && view === "projects") length = duration.session;
    // Messages arrive one by one only on the way in.
    if (view === "tangle" && to < index) length = duration.step;
    safe(() => {
      begin(to);
      leaving = exit;
      scrollTo(0, position(index));
      const crossing = !exit && !enter && !travel;
      const bounds = lens.getBoundingClientRect();
      if (travel) swapLayer();
      stage(!exit && !enter);
      if (travel) length += transition(from, view, bounds);
      if (crossing) length = tunnel.cross({ out: view !== "plugins", ball });
      if (exit) flurry();
      save();
      run(length, elapsed => {
        if (enter || exit) mural.draw(elapsed / length, enter);
        else if (!crossing && workspace.dataset.acted !== "yes") {
          // Reveal the result after the sidebar press, including any phone pull-back.
          const followsPress = view === "session" || (from === "session" && view === "projects");
          const act = followsPress || view === "tangle" ? length - duration.act
            : duration.act;
          if (elapsed >= act) workspace.dataset.acted = "yes";
        }
      }, settle, crossing ? () => tunnel.done : undefined);
    });
  }

  // The step bar. The next chapter plays its own transition; anything further away fades, without the stops between.
  function visit(to) {
    if (busy) return;
    const here = Math.min(index, last);
    if (to === index) return;
    arriving = targets[to];
    if (index <= last && chapter(to) === chapter(here) + 1) return play(to);
    if (index > last && to === last) return play(to);
    safe(() => {
      begin(here);
      mark(to);
      const fade = (frames, length) => {
        for (const node of [figure.parentElement, story.querySelector(".ecosystem")]) animate(node, frames, length);
      };
      fade([{ opacity: 1 }, { opacity: 0 }], duration.fadeOut);
      run(duration.fadeOut, () => {}, () => {
        if (to === last) {
          // Everything but the window's collapse: the ball appears, holds and bursts.
          clearTrack();
          return play(to, { ball: true });
        }
        begin(to);
        stage(false);
        scrollTo(0, position(index));
        save();
        fade([{ opacity: 0 }, { opacity: 1 }], duration.fadeIn);
        run(duration.fadeIn, () => {});
      });
    });
  }

  // Safari refuses more than a hundred changes in ten seconds. An outdated address is no reason to stop.
  function record(state, address) {
    try { history.replaceState(state, "", address); } catch (error) { console.warn(error); }
  }
  function save() { record(null, "#" + targets[index].id); }

  const free = () => !enabled || index > last;
  function reading() {
    const line = header.offsetHeight + readingLinePx, among = enabled ? below : marks;
    const node = among.findLast(mark => mark.getBoundingClientRect().top <= line) ?? among[0];
    return { node, top: node.getBoundingClientRect().top };
  }
  function hold({ node, top }) { scrollBy(0, node.getBoundingClientRect().top - top); }
  // The history entry keeps the place, for a reload or for coming back. The stops of the tour are in the address already.
  function note() {
    clearTimeout(noting);
    if (free() && place) record({ at: marks.indexOf(place.node), top: place.top });
  }
  function leave() {
    if (index > last) return;
    index = last + 1;
    document.documentElement.classList.add("below");
    record(null, "#install");
    place = reading();
  }

  function jump(id, focus) {
    if (!enabled) return;
    // An address from an older version of the page may name something that is gone: start at the top.
    const target = document.getElementById(id) ?? document.body;
    const found = targets.indexOf(target);
    index = id === "main" ? 0 : found < 0 ? last + 1 : found;
    gestures.reset();
    arriving = focus && index <= last ? target : null;
    settle();
    if (index <= last) return;
    target.scrollIntoView();
    place = reading();
    if (focus) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }

  function layout() {
    cancelAnimationFrame(pending);
    pending = 0;
    layoutDecks(lens);
    const was = enabled, spot = place;
    // The bars of a phone browser come and go while scrolling and change only the height. Do not interrupt that.
    const reflowed = innerWidth !== width;
    width = innerWidth;
    if (broken || reduced.matches || !fits.matches) {
      linear();
      if (was && index <= last) targets[index].scrollIntoView();
      else if (spot && (was || reflowed)) hold(spot);
    } else {
      enabled = true;
      document.documentElement.classList.add("pinned");
      unit = Math.round(innerHeight * .6);
      if (!CSS.supports("height", "1dvh")) document.documentElement.style.setProperty("--dvh", innerHeight / 100 + "px");
      story.style.setProperty("--run", position(last) + "px");
      mural.rebuild();
      gestures.reset();
      if (!was && !spot) return jump(location.hash.slice(1) || "top");
      if (!was) {
        // The address stood still while the page could be scrolled freely.
        if (targets.includes(spot.node)) { index = targets.indexOf(spot.node); save(); }
        else { index = 0; leave(); }
      }
      settle();
      if (index > last && spot) hold(spot);
    }
    place = free() ? reading() : null;
  }
  // Safari reports a new size before it updates the media queries above. By the next frame both are known.
  function relayout() { pending ||= requestAnimationFrame(() => safe(layout)); }

  document.querySelectorAll("a[href^=\"#\"]").forEach(link => {
    link.addEventListener("click", event => {
      if (!enabled || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (rail.contains(link)) return visit(targets.indexOf(document.querySelector(link.hash)));
      record(null, link.hash);
      safe(() => jump(link.hash.slice(1), true));
    });
  });
  // Keyboard focus below the rail is an intentional escape, not a scrollbar drag.
  document.addEventListener("focusin", event => {
    if (!enabled || !event.target.closest("#install, #safety, footer")) return;
    if (index <= last) {
      gestures.reset();
      leave();
      safe(settle);
    }
  });
  language.addEventListener("click", () => {
    if (!enabled) return;
    language.hash = index <= last ? targets[index].id : "install";
  });
  window.addEventListener("hashchange", () => safe(() => jump(location.hash.slice(1))));
  window.addEventListener("resize", relayout);
  for (const query of [reduced, fits]) query.addEventListener("change", relayout);
  theme.addEventListener("click", () => safe(layout));
  document.addEventListener("visibilitychange", () => { if (busy) safe(settle); });
  window.addEventListener("pagehide", () => { if (busy) safe(settle); note(); });
  window.addEventListener("scroll", () => {
    if (pending || !free()) return;
    place = reading();
    clearTimeout(noting);
    noting = setTimeout(note, notePauseMs);
  }, { passive: true });
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  // On a slow connection the visitor may be reading further down before this script arrives.
  const kept = marks[history.state?.at];
  if (kept) place = { node: kept, top: history.state.top };
  else if (scrollY) place = reading();
  let arrival = place;
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.addEventListener(type, () => { arrival = null; }, { once: true, passive: true });
  safe(layout);
  window.addEventListener("load", () => {
    gestures.reset();
    // From the first screen, a link to a passage may have taken the visitor past the tour already.
    if (enabled && index <= last) { if (!busy && (index || scrollY <= position(last))) scrollTo(0, position(index)); }
    // Browsers go to the anchor in the address by themselves, Safari as late as the first frame after this event.
    else if (arrival) requestAnimationFrame(() => requestAnimationFrame(() => { if (arrival && free()) hold(arrival); }));
  });
})();
