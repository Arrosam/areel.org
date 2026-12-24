// The intact poster and every swimmer use the same source pixels. No second particle layer.
function createShoal(canvas) {
  let screen = canvas.getContext("2d");
  const poster = document.createElement("canvas");
  const ink = poster.getContext("2d");
  if (!screen || !ink) return null;
  const title = document.querySelector("h1");
  const label = document.querySelector(".welcome p");
  const lines = title.innerHTML.split("<br>").map(line => line.trim().replace("</em>", "<em>").split("<em>"));
  const TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const ramp = n => Math.min(1, Math.max(0, n));
  const ease = n => ramp(n) ** 2 * (3 - 2 * ramp(n));
  const density = { narrow: 6, wide: 13, maxPixels: 3000000 };
  const rehearsed = [.08, .2, .34, .6];
  const split = { wave: .19, stagger: .04, fold: .125, launch: .24 };
  // The painting and the fish are made when they are first needed, and again after a change of size or theme.
  let width, height, ratio, paper, black, pink, tone, painted = false, school = null;

  // On a tall page a long line is worth breaking again, at the space nearest its middle, to keep the type large.
  function halve(parts) {
    const text = parts.join(""), middle = text.length / 2;
    const at = [...text.matchAll(/ /g)].map(match => match.index).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
    if (at === undefined) return [parts];
    let from = 0;
    const rows = [[], []];
    for (const part of parts) {
      const cut = Math.min(part.length, Math.max(0, at - from));
      rows[0].push(part.slice(0, cut)); rows[1].push(part.slice(from + cut === at ? cut + 1 : cut));
      from += part.length;
    }
    return rows;
  }

  // The type belongs to the poster: the painting gives it a clear field, and it fills that field.
  function setType(brush, { left, base, wide, tall, phone }) {
    const leading = 1.09, rows = phone ? lines.flatMap(halve) : lines;
    brush.textAlign = "left";
    brush.textBaseline = "alphabetic";
    const font = size => { brush.font = `800 ${size}px system-ui, sans-serif`; brush.letterSpacing = `${-size * .042}px`; };
    font(100);
    const longest = Math.max(...rows.map(parts => brush.measureText(parts.join("")).width)) / 100;
    const caption = Math.max(16, Math.min(width, height) * (phone ? .045 : .026));
    const size = Math.min(wide / longest, (tall - caption * 1.6) / (rows.length * leading));
    font(size);
    rows.forEach((parts, i) => {
      // Optical margin: large glyphs carry their own side bearing.
      let x = left - size * .035;
      parts.forEach((part, j) => {
        brush.fillStyle = j % 2 ? pink : black;
        brush.fillText(part, x, base - (rows.length - 1 - i) * size * leading);
        x += brush.measureText(part).width;
      });
    });
    brush.font = `650 ${caption}px system-ui, sans-serif`;
    brush.letterSpacing = "0px";
    brush.fillStyle = black;
    brush.fillText(label.textContent, left, base - (rows.length - 1) * size * leading - size * .9 - caption * .8);
  }

  function paint(brush) {
    const { shapes, type } = composePainting(width, height, tone);
    for (const { d, fill, stroke, width: line, alpha = 1 } of shapes) {
      const path = new Path2D(d);
      brush.globalAlpha = alpha;
      if (fill) { brush.fillStyle = fill; brush.fill(path); }
      else { brush.strokeStyle = stroke; brush.lineWidth = line; brush.stroke(path); }
    }
    brush.globalAlpha = 1;
    setType(brush, type);
  }

  // A piece becomes a fish in the colour that carries its part of the picture. The colours are read from a thumbnail
  // that never leaves main memory: reading the poster itself back from the graphics card stops the page. It is shrunk from
  // full size, because a pixel of the thumbnail stands for one point of the picture, not for an average.
  function sampler() {
    const shrink = 8;
    const sheet = (w, h) => {
      const page = document.createElement("canvas");
      page.width = w; page.height = h;
      return page.getContext("2d", { willReadFrequently: true });
    };
    const full = sheet(poster.width, poster.height), brush = sheet(Math.ceil(width / shrink), Math.ceil(height / shrink)), thumb = brush.canvas;
    full.scale(ratio, ratio);
    paint(full);
    brush.drawImage(full.canvas, 0, 0, thumb.width, thumb.height);
    const { data } = brush.getImageData(0, 0, thumb.width, thumb.height);
    const quiet = [tone.ground, tone.mist, tone.pool];
    const inks = [...quiet, tone.ink, tone.band, tone.spot, tone.berry, tone.iris, tone.lagoon, tone.coral]
      .map(color => ({ color, rgb: [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) }));
    return (left, top, w, h) => {
      const votes = new Map();
      let total = 0;
      for (let y = Math.floor(top / shrink); y < Math.min(thumb.height, (top + h) / shrink); y++) {
        for (let x = Math.floor(left / shrink); x < Math.min(thumb.width, (left + w) / shrink); x++) {
          const at = (y * thumb.width + x) * 4;
          let best, near = Infinity;
          for (const { color, rgb } of inks) {
            const off = Math.abs(rgb[0] - data[at]) + Math.abs(rgb[1] - data[at + 1]) + Math.abs(rgb[2] - data[at + 2]);
            if (off < near) { near = off; best = color; }
          }
          votes.set(best, (votes.get(best) || 0) + 1); total++;
        }
      }
      const [[color, count] = []] = [...votes].filter(([key]) => !quiet.includes(key)).sort((a, b) => b[1] - a[1]);
      return count > total * .07 ? color === tone.band ? tone.fold : color : tone.shade;
    };
  }

  function rebuild() { painted = false; }
  function makePoster() {
    if (painted) return;
    painted = true;
    school = null;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(devicePixelRatio, 2, Math.sqrt(density.maxPixels / (width * height)));
    canvas.width = poster.width = Math.ceil(width * ratio);
    canvas.height = poster.height = Math.ceil(height * ratio);
    ink.setTransform(ratio, 0, 0, ratio, 0, 0);
    tone = paintingTones[document.documentElement.dataset.theme === "dark" ? "dark" : "light"];
    ({ ground: paper, ink: black, spot: pink } = tone);
    paint(ink);
  }
  function makeSchool() {
    if (school) return;
    const tintAt = sampler();
    const cols = width < 700 ? density.narrow : density.wide;
    const rows = Math.max(3, Math.min(18, Math.round(height / width * cols)));
    // Shared row cuts cover the full poster; varying widths avoid a mechanical grid.
    school = [];
    let seed = 47;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let row = 0; row < rows; row++) {
      let left = 0;
      const count = cols + row % 3 - 1;
      for (let col = 0; col < count; col++) {
        const right = col === count - 1 ? width : width * (col + .74 + rand() * .52) / count;
        const w = right - left, h = height / rows;
        const x = left + w / 2, y = (row + .5) * h;
        // Peel from the perimeter, keeping the title together until the wave reaches it.
        const edge = Math.max(Math.abs(2 * x / width - 1), Math.abs(2 * y / height - 1));
        const delay = Math.max(0, split.wave * (1 - edge) + split.stagger * (rand() - .65));
        const tint = tintAt(left, row * h, w, h);
        school.push({ x, y, w, h, delay, tint, phase: rand() * TAU,
          size: Math.min(w, h) * (.38 + rand() * .47), lift: rand() });
        left = right;
      }
    }
  }

  function swim(f, progress) {
    const morph = ease((progress - f.delay) / split.fold);
    const glide = ramp((progress - split.launch) / (1 - split.launch)) ** 1.37;
    const beat = Math.sin(f.phase + glide * 24 + progress * 9) * morph;
    const sway = Math.sin(f.phase + glide * 9) * morph;
    // Translate the school in expanding lanes. No shared destination at the corner.
    const lane = f.y / height;
    const current = Math.sin(lane * TAU * 1.8 + glide * 6) * morph;
    const lift = Math.sin(f.x / width * TAU + glide * 5) * morph;
    const x = f.x + glide * (width * (1.09 + .18 * lane) + f.x * .24) + f.w * (sway * .17 + current * .55);
    const y = f.y - glide * height * (.78 - .54 * lane) + f.h * (beat * .17 + lift * .34);
    if (x > width + f.w || y < -f.h) return;
    const w = mix(f.w + 1, f.size, morph), h = mix(f.h + 1, f.size, morph);
    screen.save();
    screen.translate(x, y);
    screen.rotate(morph * (.24 + lane * .26 - f.lift * .46) + beat * .13);
    screen.scale(w, h);
    screen.translate(-.5, -.5);
    if (morph) {
      // Vertices on the poster rectangle converge on the six-sided body and hinged tail.
      screen.beginPath();
      screen.moveTo(0, 1);
      screen.lineTo(.3 * morph, mix(.69, .7, morph));
      screen.lineTo(.3 * morph, .27);
      screen.lineTo(.55 * morph, 0);
      screen.lineTo(1, 0);
      screen.lineTo(1, mix(1, .45, morph));
      screen.lineTo(mix(1, .73, morph), 1 - .3 * morph);
      screen.lineTo(mix(.48, .3, morph), 1 - .3 * morph);
      screen.lineTo(.3 + beat * .095, 1);
      screen.closePath();
      if (morph < 1) screen.clip();
    }
    if (morph < 1) {
      screen.drawImage(poster, (f.x - f.w / 2) * ratio, (f.y - f.h / 2) * ratio, f.w * ratio, f.h * ratio, 0, 0, 1, 1);
    }
    if (morph) {
      screen.globalAlpha = ease((morph - .1) / .67);
      screen.fillStyle = f.tint;
      if (morph === 1) screen.fill();
      else screen.fillRect(0, 0, 1, 1);
      screen.globalAlpha = ease((morph - .68) / .32);
      screen.fillStyle = f.tint === black ? pink : paper;
      screen.fillRect(.76, .115, .13, .13);
    }
    screen.restore();
  }

  // Cover the demo with the original paper until every tile has become a fish.
  const folded = split.wave + split.stagger + split.fold;
  function draw(progress, entering = false) {
    makePoster();
    screen.setTransform(ratio, 0, 0, ratio, 0, 0);
    screen.clearRect(0, 0, width, height);
    if (entering || !progress) {
      const offset = entering ? (ease(progress) - 1) * height : 0;
      screen.drawImage(poster, 0, offset, width, height);
      return;
    }
    if (progress >= 1) return;
    makeSchool();
    screen.globalAlpha = 1 - ease((progress - folded) / .26);
    screen.fillStyle = paper;
    screen.fillRect(0, 0, width, height);
    screen.globalAlpha = 1;
    for (const fish of school) swim(fish, progress);
  }
  // One frame of every phase of the break-up, on a second canvas. See rehearsal.js.
  function* rehearse() {
    makePoster();
    const stand = canvas.cloneNode();
    stand.className = "rehearsal";
    stand.hidden = false;
    canvas.after(stand);
    try {
      for (const progress of rehearsed) {
        const shown = screen;
        screen = stand.getContext("2d");
        draw(progress);
        screen = shown;
        yield;
      }
    } finally {
      stand.remove();
    }
  }
  // The graphics process can crash and take both pictures with it.
  for (const sheet of [canvas, poster]) sheet.addEventListener("contextrestored", () => {
    rebuild();
    if (!canvas.hidden) draw(0);
  });
  return { rebuild, draw, rehearse };
}
