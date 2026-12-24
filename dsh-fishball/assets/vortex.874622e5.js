// Bends one picture of the demo window into a ball and breaks the ball along the tunnel's lanes.
// The picture is painted and uploaded ahead of the gesture; while it moves, only uniforms change.
function makeVortex(stage) {
  const screen = document.createElement("canvas");
  screen.hidden = true;
  screen.className = "vortex";
  stage.append(screen);
  const gl = screen.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) { screen.remove(); return null; }

  // The sheet breaks into cells; each cell is divided finely enough to look smooth on the ball.
  const mesh = Object.freeze({ across: 11, down: 8, fine: 10 });
  const sharpest = 2;
  const vertex = `#version 300 es
    precision highp float;
    const float PI = 3.14159265, GOLDEN = 2.39996323;
    const float LAG = .46;      // the rim starts this much later than the centre
    const float SPIN = 3.4;     // radians a point winds on its way in
    const float CREASE = .03;   // the ball is crumpled, not polished
    const float EYE = 900.;     // distance of the viewer, in page pixels
    const float GROW = 4.2;     // a fragment at the edge, relative to its size when it comes off the ball
    const float PIECE = .3;     // that size, relative to the same piece of the window
    in vec2 spot, cell;
    uniform vec4 sheet;         // left, top, width, height
    uniform vec2 view, core;
    uniform vec3 lane;          // the tunnel's reach: sideways, up, down
    uniform vec3 path;          // the tunnel's projection: near, span, bend
    uniform float reach, fall, ball, turn, burst;
    uniform bool wraps;
    uniform vec2 grid;
    out vec2 at, inside; out vec3 place; out float bent, torn;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }
    mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
    vec3 fold(vec2 p, out float e) {
      vec2 d = p - core;
      float far = min(length(d) / reach, 1.);
      float q = clamp((fall - far * LAG) / (1. - LAG), 0., 1.);
      e = pow(q, 2.6);
      float a = SPIN * pow(q, 1.6) * (1.25 - .5 * far);
      vec2 flat_ = spin(a) * d * (1. - e);
      if (!wraps) return vec3(flat_, -ball * e);
      // The whole sheet wraps once around: its centre faces the viewer, its border meets at the back.
      vec2 low = sheet.xy - core, high = low + sheet.zw;
      vec2 edge = abs(mix(low, high, step(0., d))) / max(abs(d), vec2(1e-3));
      float phi = PI * min(1., 1. / min(edge.x, edge.y));
      vec2 way = length(d) > 0. ? spin(a) * normalize(d) : vec2(0.);
      vec3 n = vec3(sin(phi) * way, cos(phi));
      n *= 1. + CREASE * (sin(n.x * 7. + n.y * 3.) * sin(n.y * 6. - n.z * 4.) + .5 * sin(n.z * 9. + n.x * 5.));
      // Rolls the card tabs round to the front, where they keep the ball recognisable.
      n.xz = spin(.35 * turn * e) * n.xz;
      n.yz = spin(.75 * turn * e) * n.yz;
      return vec3(flat_, 0.) + ball * e * n;
    }
    void main() {
      at = sheet.xy + spot * sheet.zw;
      vec3 p = fold(at, bent);
      torn = 0.; inside = vec2(0.);
      if (burst > 0.) {
        float e;
        vec3 c = fold(sheet.xy + cell * sheet.zw, e);
        // Fragments take the icons' own lanes and projection, a little ahead of the first icon.
        float t = burst * (1.05 + .5 * hash(cell)), a = floor(hash(cell + 7.) * 677.) * GOLDEN;
        vec2 way = vec2(cos(a), sin(a));
        float gone = path.x + path.y * t * (path.z + t * (1. - path.z));
        // Each piece springs flat as it leaves the ball: a scrap of the window, not of the ball.
        float loose = smoothstep(0., .13, t), roll = (hash(cell.yx) - .5) * 3.;
        vec2 scrap = (spot - cell) * sheet.zw * PIECE;
        scrap.y *= mix(1., .72 + .28 * cos(t * 9. + roll * 4.), loose);
        vec3 o = mix(p - c, vec3(spin(roll * (.25 + t)) * scrap, 0.), loose) * (1. + GROW * pow(t, 2.4));
        bent *= 1. - loose;
        torn = loose; inside = abs(spot - cell) * 2. * grid;
        p = vec3(mix(c.xy, way * vec2(lane.x, way.y > 0. ? lane.z : lane.y) * gone, loose), c.z) + o;
      }
      place = p;
      vec2 xy = core + p.xy / (1. - clamp(p.z, -400., 400.) / EYE);
      gl_Position = vec4((xy / view * 2. - 1.) * vec2(1., -1.), clamp(-p.z / 4000., -.9, .9), 1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec2 at, inside; in vec3 place; in float bent, torn;
    uniform sampler2D shot;
    uniform vec2 view;
    uniform vec4 hole;
    uniform vec3 deep, glow;
    uniform float strain, alpha;
    out vec4 color;
    void main() {
      if (at.x > hole.x && at.y > hole.y && at.x < hole.x + hole.z && at.y < hole.y + hole.w) discard;
      color = texture(shot, at / view);
      if (color.a < .01) discard;
      // A hairline keeps pale scraps readable on the pale page.
      vec2 rim_ = (1. - inside) / max(fwidth(inside), vec2(1e-5));
      color.rgb = mix(color.rgb, mix(glow, deep, .35) * color.a, torn * .45 * (1. - smoothstep(.6, 1.6, min(rim_.x, rim_.y))));
      vec3 n = normalize(cross(dFdx(place), dFdy(place)));
      n *= n.z < 0. ? -1. : 1.;
      float light = dot(n, normalize(vec3(-.45, .6, .9)));
      float rim = pow(1. - n.z, 2.);
      float weight = smoothstep(.02, .7, bent);
      float grey = dot(color.rgb, vec3(.3, .59, .11));
      color.rgb = clamp(mix(vec3(grey), color.rgb, 1. + 1.1 * weight), 0., color.a);
      color.rgb = mix(color.rgb, color.rgb * (.72 + .36 * light), weight);
      color.rgb = mix(color.rgb, mix(glow, deep, .72) * color.a, weight * (.07 + .62 * rim));
      color.rgb = mix(color.rgb, glow * color.a, weight * strain * (.12 + .7 * rim));
      color *= alpha;
    }`;

  let program, linked = false, shot, count, ready = false, lost = false, frame;
  const uniforms = {};
  // Compiling takes the driver up to half a second. Where the browser can do it beside the page, warm() waits for the
  // result; asking for it any earlier would block.
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  function compile() {
    if (program || lost) return;
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
  }
  // A generator: it hands back while the program is being compiled.
  function* warm() {
    if (linked || lost) return;
    yield;
    compile();
    yield;
    while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) yield;
    // While this was waiting, the tunnel may have needed the program and finished it. The blank pixel would then replace
    // the picture it has drawn since. For the same reason there is no pause from here on.
    if (linked || lost) return;
    build();
    // The first draw makes the driver finish its pipeline. One blank pixel now saves a stall in the explosion.
    screen.width = screen.height = 1;
    gl.bindTexture(gl.TEXTURE_2D, shot);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 0);
    // Send it now. Left in the queue, the work would wait for the next blocking call, in the middle of the cards scene.
    gl.flush();
  }
  function build() {
    if (linked) return;
    compile();
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) || "vortex shader");
    linked = true;
    gl.useProgram(program);
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i);
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    // Cells do not share corners: they have to come apart.
    const points = [], faces = [], { across, down, fine } = mesh, side = fine + 1;
    for (let cy = 0; cy < down; cy++) for (let cx = 0; cx < across; cx++) {
      const first = points.length / 4;
      for (let y = 0; y <= fine; y++) for (let x = 0; x <= fine; x++) {
        points.push((cx + x / fine) / across, (cy + y / fine) / down, (cx + .5) / across, (cy + .5) / down);
        if (x < fine && y < fine) {
          const a = first + y * side + x;
          faces.push(a, a + 1, a + side, a + 1, a + side + 1, a + side);
        }
      }
    }
    count = faces.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);
    for (const [name, offset] of [["spot", 0], ["cell", 8]]) {
      const place = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(place); gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 16, offset);
    }
    shot = gl.createTexture();
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.LEQUAL);
  }
  screen.addEventListener("webglcontextlost", () => { lost = true; ready = false; screen.hidden = true; });

  const paper = document.createElement("canvas");
  // `next`: view size, window rectangle, core, lanes and colours, all in stage pixels.
  // A generator, so that the caller can spread the work over idle moments or finish it at once.
  function* load(next, paint) {
    if (lost) return;
    ready = false;
    const scale = Math.min(sharpest, devicePixelRatio), { width, height } = next;
    paper.width = Math.round(width * scale);
    paper.height = Math.round(height * scale);
    const brush = paper.getContext("2d");
    brush.scale(scale, scale);
    yield* paint(brush);
    yield "painted";
    build();
    frame = next;
    screen.width = paper.width; screen.height = paper.height;
    gl.viewport(0, 0, screen.width, screen.height);
    gl.bindTexture(gl.TEXTURE_2D, shot);
    yield;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const { core, reach, lane, path, deep, glow } = next;
    gl.uniform2f(uniforms.view, width, height); gl.uniform2f(uniforms.core, ...core);
    gl.uniform1f(uniforms.reach, reach); gl.uniform3f(uniforms.lane, ...lane); gl.uniform3f(uniforms.path, ...path); gl.uniform2f(uniforms.grid, mesh.across, mesh.down);
    gl.uniform3f(uniforms.deep, ...deep); gl.uniform3f(uniforms.glow, ...glow);
    paper.width = paper.height = 0;
    yield;
    ready = true;
    // The first draw uploads for real; do it now, out of sight.
    draw({ fall: 0, ball: 1, turn: 0, burst: 0, strain: 0, alpha: 0 });
    screen.hidden = true;
  }
  function draw(state) {
    screen.hidden = false;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const name of ["fall", "ball", "turn", "burst", "strain", "alpha"]) gl.uniform1f(uniforms[name], state[name]);
    const pass = (wraps, sheet, hole) => {
      gl.uniform1i(uniforms.wraps, wraps); gl.uniform4f(uniforms.sheet, ...sheet); gl.uniform4f(uniforms.hole, ...hole);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    };
    // Text, caption and window shadow share the field but end inside the ball.
    if (state.fall < 1) pass(0, [0, 0, frame.width, frame.height], frame.window);
    pass(1, frame.window, [0, 0, 0, 0]);
  }
  return { warm, load, draw, hide() { screen.hidden = true; }, get ready() { return ready; } };
}
