// The plugin tunnel, and the way in and out of it. One clock moves every icon: the explosion is that clock running
// fast and easing down to cruising speed, so there is no second layer and no moment where one motion replaces another.
// The static HTML is also the no-script/reduced-motion version; moving labels never enter the live region.
function makeTunnel(story, lens, icons, pose) {
  const sea = story.querySelector(".ecosystem");
  const hub = sea.querySelector(".hub");
  const copy = story.querySelector("#plugins");
  const cards = story.querySelector("[data-step=cards]");
  const caption = story.querySelector("figcaption");
  const button = copy.querySelector("button");
  const pause = button.textContent;
  const screen = document.createElement("canvas");
  sea.append(screen);
  const ctx = screen.getContext("2d");
  // Made when first needed. While the page is starting, the graphics card is busy and creating it would wait for that.
  let vortex;
  const bender = () => vortex === undefined ? vortex = makeVortex(sea.parentElement) : vortex;
  // Bending the window is decoration. Whatever goes wrong with it, go on as if the browser had no WebGL.
  function unbend(error) {
    console.warn(error);
    vortex?.hide();
    vortex = shot = null;
    story.classList.remove("bent");
  }
  const timing = Object.freeze({
    travel: 12500,                          // vanishing point to edge for one icon at cruising speed
    collapse: 940, hold: 120, burst: 1100,  // cards to plugins; scrolling is free again after the burst
    appear: 220,                            // the ball fading in when no window leads into it
    gather: 640, knot: 60, unroll: 660,     // plugins to cards
    copyWait: 380, copyFade: 420, maxDelta: 50, capture: 60
  });
  // Journeys per millisecond, and the time constant of the slow-down. kick × fade is just over one full journey,
  // so the first icon has left the frame, and the tunnel is full, by the time scrolling is released.
  const drive = Object.freeze({ cruise: 1 / timing.travel, kick: 1 / 340, fade: 370, pull: 2.4 });
  const sizes = Object.freeze({ phone: 106, desktop: 246, wide: 318, ahead: 12, rings: 9, stock: 2.3, first: .5 });
  // Packs at a time; tries for each, the pause before the second one doubling from then on; silence that ends a try.
  const supply = Object.freeze({ together: 2, tries: 4, retryMs: 2000, silenceMs: 15000 });
  // The projection, shared with the fragments in vortex.js: distance = near + span * t * (bend + t * (1 - bend)).
  const path = Object.freeze({ near: .09, span: 1.34, bend: .36 });
  const turn = Math.PI * 2, golden = Math.PI * (3 - Math.sqrt(5));
  const clamp = n => Math.min(1, Math.max(0, n));
  const images = [], labels = [];
  let w, h, ox, oy, count, phone, quiet, lane, core, paper, ink, accent, clock = 0;
  // `origin`: the clock when the first icon left the ball. Older icons do not exist.
  let origin = -Infinity, boost = 0, speed = drive.cruise, event = null, shot = null, shotKey, capturing;
  let active = false, paused = false, onscreen = false, frame = null, last = 0, changed = false;

  // The white tile is baked once, rather than clipping a path per sprite per frame. Without an icon it holds its place.
  function bake(draw) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 104;
    const brush = tile.getContext("2d");
    brush.fillStyle = "white"; brush.beginPath(); brush.roundRect(1, 1, 102, 102, 28); brush.fill();
    draw(brush);
    return tile;
  }
  const makeBlank = () => bake(brush => { brush.fillStyle = "#f6e3eb"; brush.beginPath(); brush.roundRect(24, 24, 56, 56, 16); brush.fill(); });
  let blank = makeBlank();
  // The graphics process can crash and take every tile with it.
  screen.addEventListener("contextrestored", () => {
    blank = makeBlank();
    images.length = packs.length = tries.length = 0;
    if (active) { prepare(); render(); }
  });
  async function unpack(id, bytes) {
    const picture = await createImageBitmap(new Blob([bytes], { type: "image/webp" }));
    images[id] = bake(brush => brush.drawImage(picture, 10, 10, 84, 84));
    picture.close();
    if (!changed && active && frame === null) {
      changed = true; setTimeout(() => { changed = false; if (active) render(); }, 90);
    }
  }
  // Icons appear one by one while their pack is still arriving.
  async function fetchPack(number) {
    const cancel = new AbortController();
    let watch;
    const alive = () => { clearTimeout(watch); watch = setTimeout(() => cancel.abort(), supply.silenceMs); };
    alive();
    try { await readPack(number, cancel.signal, alive); } finally { clearTimeout(watch); }
  }
  async function readPack(number, signal, alive) {
    const response = await fetch(iconPacks.files[number], { priority: "low", signal });
    if (!response.ok) throw Error(`icons ${number}: ${response.status}`);
    const reader = response.body.getReader(), end = Math.min(icons.length, (number + 1) * iconPacks.size);
    let id = number * iconPacks.size, rest = new Uint8Array(0);
    while (id < end) {
      const { done, value } = await reader.read();
      if (done) throw Error(`icons ${number}: incomplete`);
      alive();
      const joined = new Uint8Array(rest.length + value.length);
      joined.set(rest); joined.set(value, rest.length); rest = joined;
      for (; id < end && rest.length >= icons[id][0]; id++) {
        unpack(id, rest.slice(0, icons[id][0])).catch(console.error);
        rest = rest.subarray(icons[id][0]);
      }
    }
  }
  const packs = [], waiting = [], tries = [];
  let loading = 0, practising = false;
  function load() {
    while (loading < supply.together && waiting.length) {
      const number = waiting.shift();
      loading++;
      fetchPack(number).catch(() => {
        // After the last try the plain tiles stay.
        const failed = tries[number] = (tries[number] ?? 0) + 1;
        if (failed < supply.tries) setTimeout(() => { packs[number] = false; }, supply.retryMs * 2 ** (failed - 1));
      }).finally(() => { loading--; load(); });
    }
  }
  // The tile of an icon, or nothing until it has arrived. Asking for it is what fetches its pack.
  function image(index) {
    const id = (index % icons.length + icons.length) % icons.length, number = Math.floor(id / iconPacks.size);
    if (!images[id] && !packs[number] && !practising) { packs[number] = true; waiting.push(number); load(); }
    return images[id];
  }
  function prepare() {
    w = sea.clientWidth; h = sea.clientHeight; phone = w <= 900;
    const next = phone ? sizes.phone : w >= 1680 ? sizes.wide : sizes.desktop;
    if (count && next !== count) clock *= count / next;
    count = next;
    const scale = Math.min(1.5, devicePixelRatio);
    if (screen.width !== Math.round(w * scale) || screen.height !== Math.round(h * scale)) {
      screen.width = Math.round(w * scale); screen.height = Math.round(h * scale);
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ox = w / 2; oy = parseFloat(getComputedStyle(hub).top);
    // The ball has the size of Fishball's disc, so it can break open to reveal it.
    core = hub.clientWidth / 2 * .97;
    lane = [w * .54, h * .55, phone ? h * .72 : h * .55];
    const style = getComputedStyle(sea);
    paper = style.getPropertyValue("--page").trim(); ink = style.color; accent = style.getPropertyValue("--spot").trim();
    const rect = copy.getBoundingClientRect(), top = sea.getBoundingClientRect().top;
    quiet = { left: rect.left, right: rect.right, top: rect.top - top, bottom: rect.bottom - top };
  }
  // The explosion draws on more than one tunnelful of icons, so have them decoded before it starts. It begins with the
  // icons deepest in the tunnel; those nearer the viewer are only on screen once the tunnel is full.
  function stock(share = sizes.stock) {
    const start = Math.floor(clock * count);
    for (let i = start + (active ? 0 : count - 1); i < start + count * share; i++) image(i);
  }
  // While the visitor is still on the way here: the first icons early, the rest from halfway.
  function supplyFor(near) {
    if (navigator.connection?.saveData) return;
    prepare(); stock(near ? sizes.stock : 1 + sizes.first);
  }
  // Paint and upload the cards window while nothing moves, a few milliseconds at a time. It stays valid until the
  // size or theme changes.
  const idle = window.requestIdleCallback ? work => requestIdleCallback(work, { timeout: 400 }) : work => setTimeout(work, 20);
  const slice = 4;
  function capture(now) {
    clearTimeout(capturing);
    const key = [innerWidth, innerHeight, devicePixelRatio, document.documentElement.dataset.theme].join();
    if (key === shotKey && vortex?.ready) return;
    try { if (!bender()) return; } catch (error) { return unbend(error); }
    // A half-painted picture belongs to a page that has moved on; start over.
    const work = shot = photograph();
    const step = () => {
      if (shot !== work) return;
      const start = performance.now();
      let done;
      try {
        do done = work.next().done; while (!done && (now || performance.now() - start < slice));
      } catch (error) { return unbend(error); }
      if (!done) return void idle(step);
      shotKey = vortex.ready ? key : null; shot = null;
    };
    step();
  }
  function* photograph() {
    // Behind the tunnel the window is hidden and laid out differently. Show it for as long as it is being painted, and
    // paint it in one go then.
    const hidden = getComputedStyle(lens).visibility !== "visible", crossing = story.classList.contains("crossing");
    if (hidden) { story.classList.add("crossing"); lens.classList.add("closing"); }
    let work;
    try {
      work = frameWindow();
      // Nothing is ever painted once the WebGL context is lost. Then it is simply done.
      if (hidden) for (let part; !part?.done && part?.value !== "painted";) part = work.next();
    } finally {
      if (hidden) { lens.classList.remove("closing"); if (!crossing) story.classList.remove("crossing"); }
    }
    yield* work;
  }
  function frameWindow() {
    pose(); prepare();
    const base = sea.getBoundingClientRect();
    const bounds = [lens, cards].map(node => node.getBoundingClientRect());
    const reach = Math.max(...bounds.flatMap(box => [box.left, box.right].flatMap(x =>
      [box.top, box.bottom].map(y => Math.hypot(x - base.left - ox, y - base.top - oy)))));
    const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const [box] = bounds;
    return vortex.load({ width: w, height: h, core: [ox, oy], reach, lane, path: [path.near, path.span, path.bend],
      window: [box.left - base.left, box.top - base.top, box.width, box.height],
      deep: rgb(getComputedStyle(sea).getPropertyValue("--deep").trim()), glow: rgb(accent) },
      brush => paintPage(brush, base, [lens, cards, caption]));
  }

  function project(t) { return path.near + path.span * t * (path.bend + t * (1 - path.bend)); }
  function circle(p, alpha, weight) {
    const radius = project(p);
    ctx.globalAlpha = alpha; ctx.strokeStyle = accent; ctx.lineWidth = weight;
    ctx.beginPath(); ctx.ellipse(ox, oy, radius * w * .52, radius * h * .53, 0, 0, turn); ctx.stroke();
  }
  function clearance(x, y, r) {
    const edge = Math.max(quiet.left - x, x - quiet.right, quiet.top - y, y - quiet.bottom);
    return clamp((edge - r) / 30) * edgeFade(y);
  }
  const edgeFade = y => .12 + .88 * clamp((Math.min(y, h - y) - 58) / 65);
  // An icon whose lane runs behind the text comes into view once, on the far side. Fading it near the text instead
  // would make it vanish and return.
  function veil(x, y, r) {
    const dx = x - ox, dy = y - oy, room = phone ? 14 : 26;
    const [ax, bx] = [(quiet.left - room - ox) / dx, (quiet.right + room - ox) / dx].sort((a, b) => a - b);
    const [ay, by] = [(quiet.top - room - oy) / dy, (quiet.bottom + room - oy) / dy].sort((a, b) => a - b);
    const enter = Math.max(ax, ay), leave = Math.min(bx, by);
    if (enter > leave || leave < 0) return edgeFade(y);
    return clamp(((1 - leave) * Math.hypot(dx, dy) - r + room) / 40) * edgeFade(y);
  }
  function render() {
    const age = clock - origin, rush = clamp((Math.abs(speed) - drive.cruise) / drive.kick);
    const calm = clamp(1.15 - rush * 4.5) * (event?.hush ?? 1);
    const cursor = clock * count, start = Math.floor(cursor);
    const unit = phone ? Math.min(92, w * .24) : Math.min(206, w * .14);
    const textSize = phone ? 11 : 14;
    ctx.clearRect(0, 0, w, h);
    labels.length = 0;
    ctx.font = `600 ${textSize}px system-ui`; ctx.textAlign = "center";
    // Space falls in with the window: the same rings, running towards the centre.
    if (event && event.fall < 1) {
      for (let i = 1; i <= 5; i++) {
        const p = i / 5 - 1.25 * event.fall ** 2.2;
        if (p > 0) circle(p, .3 * clamp(p * 6) * clamp(event.fall * 4), 1 + p);
      }
    }
    for (let i = 0; i < sizes.rings; i++) {
      const p = ((i / sizes.rings + clock) % 1 + 1) % 1;
      if (p <= age) circle(p, (.13 + .13 * p) * (1 + 1.6 * rush), 1 + p + 1.5 * rush);
    }
    // Consecutive catalogue ids emerge one slot apart. Draw the nearest last.
    image(start + count + sizes.ahead);
    for (let id = start + count - 1; id >= start; id--) {
      const t = (cursor + count - 1 - id) / count;
      // The first icon sits exactly on this limit; rounding must not make it flicker.
      if (t > age + 1e-9) break;
      const a = id * golden;
      const distance = project(t);
      const x = ox + Math.cos(a) * distance * lane[0];
      // Continue beneath the phone copy to the bottom edge.
      const y = oy + Math.sin(a) * distance * lane[Math.sin(a) > 0 ? 2 : 1];
      const size = 13 + unit * t ** 2.4;
      const r = size / 2;
      if (x < -r || x > w + r || y < -r || y > h + r) continue;
      // Icons at the front of the explosion pass before the text exists; later ones keep clear of it for life.
      const hush = clamp((age - t) / .35) * (event?.hush ?? 1);
      const alpha = clamp(t * 9) * clamp(.32 + t * 1.08) * (1 - hush * (1 - veil(x, y, r)));
      const tile = image(id) ?? blank;
      if (alpha < .02) continue;
      // The faint wake of a cruising icon stretches with speed.
      const wake = clamp((t - .33) * 12) + rush * clamp(t * 14);
      if (wake > 0) {
        const tail = .82 - .5 * rush;
        ctx.globalAlpha = alpha * Math.min(.5, wake * (.16 + .2 * rush)); ctx.strokeStyle = accent; ctx.lineWidth = 1 + 1.5 * rush;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ox + (x - ox) * tail, oy + (y - oy) * tail); ctx.stroke();
      }
      ctx.globalAlpha = alpha; ctx.drawImage(tile, x - r, y - r, size, size);
      if (!calm || t < .5 || alpha < .78 || (!phone && id % 3 === 0)) continue;
      const name = icons[(id % icons.length + icons.length) % icons.length][1], width = ctx.measureText(name).width + 14;
      const top = y + r + 4, left = x - width / 2;
      if (left < 12 || left + width > w - 12 || top > h - 113 || y - r < 80 ||
          clearance(x, top, width / 2) < .94) continue;
      if (labels.some(item => Math.abs(item.top - top) < textSize + 11 &&
          left < item.left + item.width && item.left < left + width)) continue;
      labels.push({ name, left, top, width, alpha: clamp((t - .5) * 12) * calm });
    }
    for (const { name, left, top, width, alpha } of labels) {
      ctx.globalAlpha = alpha; ctx.fillStyle = paper; ctx.beginPath();
      ctx.roundRect(left, top, width, textSize + 8, 8); ctx.fill();
      ctx.fillStyle = ink; ctx.fillText(name, left + width / 2, top + textSize + 2);
    }
    if (event) dress(age);
  }

  // Everything around the canvas follows the event's own time, so a slow frame never separates the parts.
  function dress(age) {
    const { fall, strain, shown, free, out } = event;
    sea.style.opacity = Math.min(shown, clamp(fall * 2.1));
    copy.style.opacity = event.text;
    const open = out ? free < 0 : free > 0;
    const pop = out ? 1 - .2 * clamp(1 + free / 200) : 1 - .22 * Math.exp(-free / 110) * Math.cos(free / 75);
    hub.style.opacity = open ? 1 : 0; hub.style.scale = open ? pop : 1;
    if (!vortex?.ready) {
      // Without WebGL the window simply shrinks away before the same explosion.
      lens.style.opacity = cards.style.opacity = caption.style.opacity = event.ball ? 0 : 1 - clamp(fall * 1.5);
      lens.style.scale = 1 - .5 * fall ** 2;
      return;
    }
    if (age >= 1) { vortex.hide(); return; }
    const squeeze = strain * strain * (3 - 2 * strain);
    try {
      vortex.draw({ fall, burst: Math.max(0, age), alpha: shown, strain: strain * (1 - clamp(age * 5)),
        turn: 1.25 * fall + .35 * squeeze,
        ball: core * (1 + 1.2 * (1 - fall)) * (1 - .15 * squeeze + .012 * strain * Math.sin(event.time * .11)) });
    } catch (error) { unbend(error); }
  }

  // The clock only ever moves through these two functions; both are continuous in position and speed.
  function coast(dt) {
    const kept = Math.exp(-dt / drive.fade), before = clock;
    clock += (paused ? 0 : drive.cruise) * dt + boost * drive.fade * (1 - kept);
    boost = boost * kept < drive.cruise * 1e-3 ? 0 : boost * kept;
    if (dt) speed = (clock - before) / dt;
  }
  function outward(dt) {
    const { collapse, hold, appear, burst, copyWait, copyFade } = timing;
    event.fall = event.ball ? 1 : clamp(event.time / collapse);
    event.shown = event.ball ? clamp((event.time - collapse + appear) / appear) : 1;
    event.strain = clamp((event.time - collapse) / hold);
    event.free = event.time - collapse - hold;
    if (event.free > 0) {
      if (!boost) boost = drive.kick;
      coast(Math.min(dt, event.free));
    }
    event.text = clamp((event.free - copyWait) / copyFade);
    event.done = event.free >= burst;
  }
  function inward(dt) {
    const { gather, knot, unroll } = timing, before = clock;
    const t = Math.min(event.time, gather);
    // Starts at the tunnel's present speed, turns, and falls in ever faster until the last icon is inside.
    clock = event.from + event.speed * t - (1 + event.speed * gather) * (t / gather) ** drive.pull;
    if (dt) speed = (clock - before) / dt;
    event.free = event.time - gather;
    event.fall = 1 - clamp((event.free - knot) / unroll);
    event.strain = 1 - clamp(event.free / (knot * 2));
    event.hush = 1 - clamp(event.time / 300);
    event.text = 1 - clamp(event.time / 180);
    event.done = event.free >= knot + unroll;
  }
  function step(dt) {
    if (!event) coast(dt);
    else if (!event.done) { event.time += dt; (event.out ? inward : outward)(dt); }
  }
  function tick(now) {
    step(Math.min(Math.max(0, now - last), timing.maxDelta));
    last = now; render();
    frame = running() ? requestAnimationFrame(tick) : null;
  }
  function running() { return !!event || (active && onscreen && !document.hidden && (!paused || boost > 0)); }
  function sync() {
    if (running() === (frame !== null)) return;
    if (frame !== null) { cancelAnimationFrame(frame); frame = null; return; }
    // Handing over from cruise to an event within a frame must not cost the motion a beat.
    const now = performance.now();
    if (now - last > timing.maxDelta) last = now;
    frame = requestAnimationFrame(tick);
  }
  button.onclick = () => {
    paused = !paused; button.textContent = paused ? button.dataset.play : pause;
    if (paused) boost = 0;
    sync();
  };
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([entry]) => { onscreen = entry.isIntersecting; sync(); }).observe(sea);

  function show(view, settled) {
    active = view === "plugins";
    sea.classList.toggle("show", active); button.hidden = !active;
    clearTimeout(capturing); shot = null;
    if (settled && (active || view === "cards")) {
      prepare(); stock();
      capturing = setTimeout(capture, timing.capture);
    }
    if (active) render();
    sync();
  }
  // The tunnel at full speed and at rest with its text and header, and the program that bends the window. See rehearsal.js.
  function* rehearse() {
    const header = document.querySelector("header"), bar = header.cloneNode(true);
    bar.classList.add("rehearsal", "veiled");
    bar.inert = true;
    for (const node of bar.querySelectorAll("[id]")) node.removeAttribute("id");
    try {
      practising = true;
      // First, while the graphics card has nothing else to do: creating a WebGL context waits for it.
      try { for (const _ of bender()?.warm() ?? []) yield; } catch (error) { unbend(error); }
      header.after(bar);
      copy.classList.add("rehearsal");
      sea.classList.add("rehearsal");
      prepare();
      for (const pace of [drive.kick, drive.cruise]) { speed = pace; render(); yield; }
    } finally {
      practising = false;
      speed = drive.cruise;
      ctx.clearRect(0, 0, w, h);
      for (const node of [copy, sea]) node.classList.remove("rehearsal");
      bar.remove();
    }
  }
  // The picture of the cards window, once for practice, a few elements at a time.
  function* practise(root) {
    const sheet = document.createElement("canvas"), box = root.parentElement.getBoundingClientRect();
    sheet.width = Math.ceil(box.width); sheet.height = Math.ceil(box.height);
    sheet.className = "rehearsal";
    root.after(sheet);
    try {
      let painted = 0;
      for (const _ of paintPage(sheet.getContext("2d"), box, [root])) if (++painted % 30 === 0) yield;
      yield;
    } finally { sheet.remove(); }
  }
  // `out`: back to the cards. `ball`: start from the finished ball, with no window to collapse.
  function cross({ out = false, ball = false } = {}) {
    story.classList.add("crossing"); sea.classList.add("show"); button.hidden = false; active = false;
    capture(true); prepare(); stock();
    story.classList.toggle("bent", !!vortex?.ready);
    lens.classList.add("closing");
    const start = ball ? timing.collapse - timing.appear : 0;
    event = { out, ball, time: start, fall: out ? 1 : 0, strain: out ? 1 : 0, shown: 1, hush: 1, text: out ? 1 : 0, free: -Infinity,
      from: clock, speed: (paused ? 0 : drive.cruise) + boost, done: false };
    origin = out ? clock - 1 : clock;
    boost = 0;
    (out ? inward : outward)(0);
    render(); sync();
    const { collapse, hold, burst, gather, knot, unroll } = timing;
    return out ? gather + knot + unroll : collapse - start + hold + burst;
  }
  // Also the way out of an interrupted event: whatever follows starts from a full tunnel or from none.
  function clear() {
    if (event && !event.done) { origin = -Infinity; boost = 0; speed = drive.cruise; }
    event = null;
    vortex?.hide();
    lens.classList.remove("closing");
    story.classList.remove("crossing", "bent");
    for (const node of [sea, copy, hub, lens, cards, caption]) node.style.opacity = node.style.scale = "";
  }
  return { show, cross, clear, rehearse, practise, supply: supplyFor, get done() { return !event || event.done; } };
}
