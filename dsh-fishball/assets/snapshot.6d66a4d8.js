// Redraws laid-out page elements on a canvas, so the live window can be bent as one picture.
// The usual SVG foreignObject route taints the canvas in Safari. Reading the browser's own layout avoids that
// and keeps every glyph in place.
// It covers what the demo window uses: flat colours, borders, rings, soft shadows, text, line icons and images.
// A generator: it pauses between elements, so that an idle page can do it in slices too short to notice.
function* paintPage(brush, origin, roots) {
  const px = value => parseFloat(value) || 0;
  const clear = color => color === "transparent" || /[,/] ?0\)$/.test(color);
  const sides = ["Top", "Right", "Bottom", "Left"];
  const corners = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"];
  const blend = { multiply: "multiply", screen: "screen" };

  function shape(box, radii, grow = 0) {
    brush.beginPath();
    brush.roundRect(box.x - grow, box.y - grow, Math.max(0, box.w + 2 * grow), Math.max(0, box.h + 2 * grow), radii.map(r => r && Math.max(0, r + grow)));
  }

  function shadows(box, style, radii, zoom, inset) {
    // Computed form: "color x y blur spread [inset], …". Commas also occur inside colours.
    for (const item of style.boxShadow.split(/,(?![^(]*\))/)) {
      if (item === "none" || item.includes("inset") !== inset) continue;
      const color = item.match(/[a-z]+\([^)]*\)/)[0];
      const [x, y, blur, spread] = item.replace(color, "").match(/-?[\d.]+px/g).map(value => px(value) * zoom);
      if (clear(color)) continue;
      brush.save();
      if (inset) {
        shape(box, radii, -spread / 2);
        brush.strokeStyle = color; brush.lineWidth = spread; brush.stroke();
      } else {
        // CSS never paints an outer shadow beneath its own box.
        brush.beginPath(); brush.rect(box.x - 2e3, box.y - 2e3, box.w + 4e3, box.h + 4e3);
        brush.roundRect(box.x, box.y, box.w, box.h, radii); brush.clip("evenodd");
        const away = 9e3, ratio = brush.getTransform().a;
        shape({ ...box, x: box.x - away }, radii, spread);
        brush.shadowColor = color; brush.shadowBlur = blur * ratio;
        brush.shadowOffsetX = (x + away) * ratio; brush.shadowOffsetY = y * ratio;
        brush.fillStyle = "black"; brush.fill();
      }
      brush.restore();
    }
  }

  function frame(box, style, radii, zoom) {
    const [top, right, bottom, left] = sides.map(side => style["border" + side + "Style"] === "none" ? 0 : px(style["border" + side + "Width"]) * zoom);
    if (!(top + right + bottom + left)) return;
    // The deck's cards pair a strong top rule with quiet sides, so each side is filled in its own colour.
    const inner = { x: box.x + left, y: box.y + top, w: box.w - left - right, h: box.h - top - bottom };
    const edges = [[top, "Top"], [right, "Right"], [bottom, "Bottom"], [left, "Left"]].filter(([width]) => width);
    const same = new Set(edges.map(([, side]) => style["border" + side + "Color"])).size === 1;
    for (const [width, side] of same ? edges.slice(0, 1) : edges) {
      const color = style["border" + side + "Color"];
      if (clear(color)) continue;
      brush.save();
      if (!same) {
        brush.beginPath();
        if (side === "Top") brush.rect(box.x, box.y, box.w, width);
        else if (side === "Bottom") brush.rect(box.x, box.y + box.h - width, box.w, width);
        else brush.rect(side === "Left" ? box.x : box.x + box.w / 2, box.y + top, box.w / 2, box.h - top);
        brush.clip();
      }
      shape(box, radii);
      brush.roundRect(inner.x, inner.y, Math.max(0, inner.w), Math.max(0, inner.h),
        [Math.max(0, radii[0] - Math.max(top, left)), Math.max(0, radii[1] - Math.max(top, right)),
          Math.max(0, radii[2] - Math.max(bottom, right)), Math.max(0, radii[3] - Math.max(bottom, left))]);
      brush.fillStyle = color; brush.fill("evenodd");
      brush.restore();
    }
  }

  const { a: density } = brush.getTransform();
  const snap = value => Math.round(value * density) / density;
  const range = document.createRange();
  function write(node, style, zoom) {
    const text = node.data;
    if (!text.trim()) return;
    brush.font = `${style.fontStyle} ${style.fontWeight} ${px(style.fontSize) * zoom}px ${style.fontFamily}`;
    if ("letterSpacing" in brush) brush.letterSpacing = px(style.letterSpacing) * zoom + "px";
    brush.fillStyle = style.color;
    // Layout rounds a font's ascent to whole pixels before any zoom.
    const ascent = Math.round(brush.measureText("x").fontBoundingBoxAscent / zoom) * zoom;
    const spot = index => { range.setStart(node, index); range.setEnd(node, index + 1); return range.getBoundingClientRect(); };
    // A clipped title ends in an ellipsis that only the browser knows about.
    const cut = style.textOverflow === "ellipsis" ? node.parentElement.getBoundingClientRect().right - origin.left : Infinity;
    const tabular = style.fontVariantNumeric.includes("tabular");
    let line = "", start = null;
    const flush = () => {
      let shown = (style.textTransform === "uppercase" ? line.toUpperCase() : line).trimEnd();
      if (!shown) return;
      const x = start.left - origin.left;
      if (x + brush.measureText(shown).width > cut + 1) {
        while (shown && x + brush.measureText(shown + "…").width > cut) shown = shown.slice(0, -1);
        shown += "…";
      }
      // The page sets text on whole device pixels; so does this, or the first frame would shimmer.
      brush.fillText(shown, x, zoom === 1 ? snap(start.top - origin.top + ascent) : start.top - origin.top + ascent);
    };
    for (let i = 0; i < text.length; i++) {
      const blank = /[ \t\r\n]/.test(text[i]);
      if (blank && (!line || line.endsWith(" "))) continue;
      const box = spot(i);
      if (!box.width && !blank) continue;
      if (start && box.width && box.top - start.top > start.height / 2) { flush(); line = ""; start = null; if (blank) continue; }
      // Canvas has no tabular figures: place those one by one.
      if (tabular && line) { flush(); line = ""; start = null; }
      start ??= box;
      line += blank ? " " : text[i];
    }
    flush();
  }

  function picture(svg, outer, pad) {
    const view = svg.viewBox.baseVal;
    const box = { x: outer.x + pad, y: outer.y + pad, w: outer.w - 2 * pad, h: outer.h - 2 * pad };
    const zoom = Math.min(box.w / view.width, box.h / view.height);
    brush.save();
    brush.translate(box.x + (box.w - view.width * zoom) / 2, box.y + (box.h - view.height * zoom) / 2);
    brush.scale(zoom, zoom); brush.translate(-view.x, -view.y);
    for (const part of svg.querySelectorAll("path")) {
      const style = getComputedStyle(part), path = new Path2D(part.getAttribute("d"));
      if (style.fill !== "none") { brush.fillStyle = style.fill; brush.fill(path); }
      if (style.stroke !== "none") {
        brush.strokeStyle = style.stroke; brush.lineWidth = px(style.strokeWidth);
        brush.lineCap = style.strokeLinecap; brush.lineJoin = style.strokeLinejoin; brush.stroke(path);
      }
    }
    brush.restore();
  }

  function* walk(node, zoom) {
    // Most of the workspace is hidden or outside the picture; skip it before asking for its styles.
    const rect = node.getBoundingClientRect();
    if (!node.getClientRects().length || rect.right < edge.left || rect.left > edge.right || rect.bottom < edge.top || rect.top > edge.bottom) return;
    yield;
    const style = getComputedStyle(node);
    if (style.transform !== "none") zoom *= new DOMMatrix(style.transform).a;
    const box = { x: rect.left - origin.left, y: rect.top - origin.top, w: rect.width, h: rect.height };
    brush.save();
    brush.globalAlpha *= Number(style.opacity);
    if (style.visibility === "visible") {
      if (node instanceof SVGSVGElement) {
        shape(box, corners.map(corner => px(style["border" + corner + "Radius"]) / 100 * box.w));
        if (!clear(style.backgroundColor)) { brush.fillStyle = style.backgroundColor; brush.fill(); }
        picture(node, box, px(style.paddingLeft) * zoom);
      }
      else if (node instanceof HTMLImageElement) {
        if (blend[style.mixBlendMode]) brush.globalCompositeOperation = blend[style.mixBlendMode];
        if (style.filter !== "none") brush.filter = style.filter;
        brush.drawImage(node, box.x, box.y, box.w, box.h);
      } else {
        const radii = corners.map(corner => {
          const value = style["border" + corner + "Radius"];
          return value.endsWith("%") ? px(value) / 100 * box.w : px(value) * zoom;
        });
        shadows(box, style, radii, zoom, false);
        shape(box, radii);
        if (!clear(style.backgroundColor)) { brush.fillStyle = style.backgroundColor; brush.fill(); }
        // The pane header is one hard-stop gradient: a coloured band above the panel colour.
        const band = style.backgroundImage.match(/^linear-gradient\((.+\)) ([\d.]+)px, (.+\)) \2px\)$/);
        if (band) {
          brush.fillStyle = band[3]; brush.fill();
          brush.save(); brush.clip(); brush.fillStyle = band[1]; brush.fillRect(box.x, box.y, box.w, px(band[2]) * zoom); brush.restore();
        }
        shadows(box, style, radii, zoom, true);
        frame(box, style, radii, zoom);
        if (style.overflowX !== "visible") { shape(box, radii, -px(style.borderTopWidth) * zoom); brush.clip(); }
      }
    }
    if (!(node instanceof SVGElement)) {
      const layer = child => child.nodeType === Node.ELEMENT_NODE ? px(getComputedStyle(child).zIndex) : 0;
      for (const child of [...node.childNodes].sort((a, b) => layer(a) - layer(b))) {
        if (child.nodeType === Node.ELEMENT_NODE) yield* walk(child, zoom);
        else if (child.nodeType === Node.TEXT_NODE && style.visibility === "visible") write(child, style, zoom);
      }
    }
    brush.restore();
  }
  let edge;
  for (const root of roots) { edge = root.getBoundingClientRect(); yield* walk(root, 1); }
}
