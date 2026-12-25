// Ground, ink and pink are the page's own tokens; the rest are its accents, quieter in the dark.
// `shade` stands in for the bare ground when a piece of it has to be seen as a fish.
const paintingTones = Object.freeze({
  light: { ground: "#f9d8e4", pool: "#fffafb", mist: "#f3c2d5", shade: "#e592b4", band: "#382037", fold: "#382037", ink: "#101010",
    spot: "#ec0a6e", berry: "#a43067", iris: "#7653ac", lagoon: "#147c84", coral: "#cc504c" },
  dark: { ground: "#382037", pool: "#1b131c", mist: "#4b2b49", shade: "#7d5077", band: "#160c17", fold: "#e3c3d3", ink: "#fff6fa",
    spot: "#ec0a6e", berry: "#b23a74", iris: "#8f6fca", lagoon: "#3f9b9f", coral: "#e0685f" }
});

// The welcome painting, described once as plain paths. shoal.js draws it on the canvas and breaks it into fish;
// _tools/painting.mjs writes the same shapes as still SVG files for reduced motion and pages without scripts.
// Composed for the given size, not scaled to it: phone, desktop and wide screens each have their own arrangement.
// `room` is the height in pixels of the download buttons between the title and the foot, the same as --room in tour.css.
// A phone gives it from the whole picture, wider screens from the type alone.
function composePainting(w, full, tone) {
  const room = w > 900 && full <= 560 ? 78 : 124, kind = w < 700 || w < full * .8 ? "phone" : w > full * 1.8 ? "wide" : "desk";
  const phone = kind === "phone", h = phone ? full - room : full;
  const layouts = Object.freeze({
    phone: { x: .57, y: .3, r: Math.min(w * .385, h * .19), tilt: -36, type: { left: .058, base: .862, wide: .885, tall: .27 }, slips: 11 },
    desk: { x: .706, y: .475, r: Math.min(w * .245, h * .365), tilt: -29, type: { left: .083, base: .85, wide: .435, tall: .41 }, slips: 15 },
    wide: { x: .7, y: .475, r: Math.min(w * .22, h * .375), tilt: -23, type: { left: .083, base: .85, wide: .44, tall: .43 }, slips: 19 }
  });
  const { x, y, r, tilt, type, slips } = layouts[kind];
  const cx = w * x, cy = h * y, angle = tilt * Math.PI / 180, far = Math.hypot(w, h);
  const shapes = [];
  const n = value => Math.round(value * 10) / 10;
  const add = (d, fill, more) => shapes.push({ d, fill, ...more });
  const trace = (d, stroke, width, more) => shapes.push({ d, stroke, width, ...more });
  const poly = (points, fill, more) => add("M" + points.map(([a, b]) => `${n(a)} ${n(b)}`).join("L") + "Z", fill, more);
  const round = (a, b, q) => `M${n(a - q)} ${n(b)}a${n(q)} ${n(q)} 0 1 1 ${n(2 * q)} 0a${n(q)} ${n(q)} 0 1 1 ${n(-2 * q)} 0Z`;
  const arc = (a, b, q, from, to) => {
    const at = turn => `${n(a + q * Math.cos(turn * Math.PI / 180))} ${n(b + q * Math.sin(turn * Math.PI / 180))}`;
    return `M${at(from)}A${n(q)} ${n(q)} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)}`;
  };
  // A point measured along (s) and across (t) the main diagonal, from the centre of the pool, in radii.
  const on = (s, t) => [cx + r * (s * Math.cos(angle) - t * Math.sin(angle)), cy + r * (s * Math.sin(angle) + t * Math.cos(angle))];
  const beam = (from, to, middle, thick, fill, more) => {
    const a = middle - thick / 2, b = middle + thick / 2;
    poly([on(from, a), on(to, a), on(to, b), on(from, b)], fill, more);
  };
  const edge = far / r;

  poly([[0, 0], [w, 0], [w, full], [0, full]], tone.ground);
  // The current: the same flowing lines as in the shoal and the plugin tunnel.
  for (let i = 0; i < 22; i++) {
    const drop = i * h * .0125;
    trace(`M${-4} ${n(h * .54 + drop)}C${n(w * .26)} ${n(h * (phone ? .3 : .02) + drop * 1.5)} ${n(w * .5)} ${n(h * 1.12 - drop * .4)} ${w + 4} ${n(h * .3 + drop * 1.3)}`,
      i % 6 ? tone.spot : tone.berry, 1.1, { alpha: .13 + i * .009 });
  }
  beam(-.2, edge, -.62, .74, tone.mist);
  beam(-1.05, edge, -1.23, .16, tone.lagoon);
  beam(phone ? -1.42 : -1.72, edge, -1.42, .022, tone.ink);

  // Two discs answer the pool from the corner.
  const [ox, oy] = phone ? [w * .98, h * .53] : [w * .985, h * .96];
  add(round(ox, oy, r * .66), tone.iris);
  for (let i = 1; i < 6; i++) trace(round(ox, oy, r * (.66 - i * .1)), tone.ground, 1.6, { alpha: .75 });
  trace(arc(ox, oy, r * .8, 150, 292), tone.coral, r * .11);

  beam(-1.16, edge, .74, .5, tone.band);
  beam(phone ? -1 : -1.42, edge, 1.075, .085, tone.spot);
  for (let i = 0; i < 15; i++) {
    const s = 1.12 + i * .058;
    trace(`M${on(s, .58).map(n).join(" ")}L${on(s + .13, .9).map(n).join(" ")}`, tone.ground, 2, { alpha: .8 });
  }

  add(round(cx, cy, r), tone.pool);
  for (let i = 0; i < 7; i++) trace(arc(cx, cy, r * (.94 - i * .055), 118, 236 - i * 9), tone.berry, 1.3, { alpha: .5 });
  trace(arc(cx, cy, r * 1.1, -158, 62), tone.ink, r * .026);

  // The wedge drives in from the edge of the page and stops at the fish.
  const tip = [cx - r * .34, cy - r * .16], [high, low] = phone ? [h * .115, h * .265] : [h * .125, h * .375];
  poly([[0, high], tip, [0, low]], tone.spot);
  poly([[0, low], tip, [0, (high + 2 * low) / 3]], tone.berry);
  if (phone) add(round(w * .13, h * .47, r * .1), tone.coral);

  // Loose slips tumble in along the top, find their distance and end up evenly spaced on one orbit.
  const inks = [tone.ink, tone.coral, tone.iris, tone.lagoon, tone.berry, tone.spot];
  let seed = 11;
  const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
  const settled = slips - 6;
  for (let i = 0; i < slips; i++) {
    const loose = Math.max(0, 1 - i / 6), turn = -150 + (i < 6 ? 0 : (i - 6) * 205 / (settled - 1));
    const orbit = 1.24;
    const start = phone ? [cx - r * (.98 + loose * .42), cy - r * (.98 + loose * .5)] : [cx - r * (1.07 + loose * 1.72), cy - r * (.62 + loose * .3)];
    const spread = loose * (phone ? .5 : 1);
    const [px, py] = i < 6 ? [start[0] + chance() * r * .3 * spread, start[1] + chance() * r * .5 * spread]
      : [cx + r * orbit * Math.cos(turn * Math.PI / 180), cy + r * orbit * Math.sin(turn * Math.PI / 180)];
    const lean = i < 6 ? chance() * 5 * loose - .5 : turn * Math.PI / 180;
    const side = r * (i < 6 ? .062 + loose * .03 : .052), long = i % 3 ? 1 : 1.7;
    const corner = (a, b) => [px + a * Math.cos(lean) - b * Math.sin(lean), py + a * Math.sin(lean) + b * Math.cos(lean)];
    poly([corner(-side * long, -side), corner(side * long, -side), corner(side * long, side), corner(-side * long, side)], inks[i % inks.length]);
  }

  // The brand fish, cut from a few flat planes.
  const size = r * 1.24 / 158, lean = -7 * Math.PI / 180;
  const fish = points => points.map(([a, b]) => {
    const p = (a - 84) * size, q = (b - 74) * size;
    return [cx + r * .05 + p * Math.cos(lean) - q * Math.sin(lean), cy + r * .02 + p * Math.sin(lean) + q * Math.cos(lean)];
  });
  poly(fish([[48, 110], [48, 43], [87, 0], [158, 0], [158, 71], [115, 110]]), tone.ink);
  poly(fish([[48, 43], [87, 0], [87, 43]]), tone.iris);
  poly(fish([[48, 43], [115, 110], [48, 110]]), tone.fold);
  poly(fish([[48, 110], [0, 158], [48, 158]]), tone.ink);
  poly(fish([[120, 18], [140, 18], [140, 38], [120, 38]]), tone.spot);
  return { shapes, type: { left: w * type.left, base: h * type.base - (phone ? 0 : room), wide: w * type.wide, tall: h * type.tall - (phone ? 0 : room), phone } };
}
