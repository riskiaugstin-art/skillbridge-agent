// The entire scene uses a fixed 600 × 320 coordinate system. Feet stay on
// the mat, while the hips, shoulders and wrists have separate motion curves.
type Ctx = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
type Point = [number, number];
export type Action = {
  side: "blue" | "red";
  correct: boolean;
  start: number;
  hand: number;
};
export const CONTACT = 235;
export const DURATION = 820;
const ink = "#10213b",
  white = "#fff",
  gold = "#ffda39";
const palette = {
  blue: {
    base: "#1477f5",
    dark: "#113fb2",
    light: "#7dddff",
    skin: "#ffbb82",
    shade: "#d47953",
    hair: "#182443",
  },
  red: {
    base: "#fa4443",
    dark: "#b41938",
    light: "#ffad93",
    skin: "#e69a68",
    shade: "#a24c39",
    hair: "#382039",
  },
};
const paths = new Map<string, Path2D>();
function path(c: Ctx, d: string, fill?: Paint, stroke: string = ink, w = 4) {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke(p);
  }
}
function oval(
  c: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: Paint,
  stroke = "",
  w = 3,
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke();
  }
}
function line(c: Ctx, a: Point, b: Point, color: string, width: number) {
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function box(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: Paint,
  stroke = "",
  size = 3,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = size;
    c.stroke();
  }
}
function grad(c: Ctx, y: number, end: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, end);
  colors.forEach((t, i) => g.addColorStop(i / (colors.length - 1), t));
  return g;
}
function star(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  n: number,
  fill: string,
  stroke = "",
  twist = 0,
) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n + twist - Math.PI / 2,
      d = i % 2 ? r * 0.54 : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 3;
    c.stroke();
  }
}
// Static drawing rendered once per mount, separate from the fighters.
export function backdrop() {
  const base = document.createElement("canvas");
  base.width = 1200;
  base.height = 640;
  const c = base.getContext("2d")!;
  c.scale(2, 2);
  c.lineCap = c.lineJoin = "round";
  c.fillStyle = grad(c, 0, 235, "#132b69", "#3153b4", "#8acfff");
  c.fillRect(0, 0, 600, 320);
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(600, 0);
      c.scale(-1, 1);
    }
    path(c, "M20 0L142 0L321 220H100Z", "#d9fcff30", "");
    path(c, "M198 0H224L135 215H60Z", "#91e6ff24", "");
    c.save();
    c.translate(8, 9);
    c.rotate(-0.15);
    box(c, -8, 0, 162, 25, 6, "#11275e");
    for (let j = 0; j < 7; j++) {
      oval(c, 5 + 22 * j, 12, 9, 9, "#77d8ff");
      oval(c, 5 + 22 * j, 12, 6, 6, white);
    }
    c.restore();
    c.restore();
  }
  for (let i = 0; i < 44; i++) {
    const x = (i * 137) % 600,
      y = 37 + ((i * 39) % 115);
    oval(c, x, y, 1 + (i % 2), 1 + (i % 2), "#bcf2ffbb");
    if (i % 8 === 0) star(c, x, y, 6, 4, "white");
  }
  for (let row = 0; row < 2; row++) {
    const color = row ? "#1a4087" : "#3866ae";
    for (let j = 0; j < 27; j++) {
      const x = 24 * j - 13 * row,
        y = 145 + row * 34 + Math.sin(j * 41) * 12;
      oval(c, x, y, 9, 10, color);
      box(c, x - 13, y + 10, 26, 45, 9, color);
      if (j % 3 === 0) line(c, [x + 8, y + 15], [x + 18, y - 6], color, 7);
    }
  }
  box(c, 0, 207, 600, 114, 0, "#18307a");
  path(
    c,
    "M55 199H545L622 290H-22Z",
    grad(c, 199, 295, "#4084ec", "#9bdfff", "#51a5ff"),
    ink,
  );
  path(c, "M88 207H512L569 280H31Z", undefined, "#d3f7ff", 3);
  oval(c, 300, 244, 109, 25, "#ffffff30", "#c0edff", 2);
  path(c, "M302 224L333 240L306 240L316 262L268 240L294 240Z", "#fff8", "");
  for (let j = 0; j < 3; j++) {
    const y = 103 + j * 39;
    line(c, [48, y], [552, y], ink, 12);
    line(c, [48, y], [552, y], ["#fa505c", "#fff6db", "#2775fa"][j], 7);
    line(c, [49, y - 2], [551, y - 2], "#ffffff91", 2);
    for (let side = 0; side <= 1; side++) {
      c.save();
      if (side) {
        c.translate(600, 0);
        c.scale(-1, 1);
      }
      line(c, [52, y], [-7, y + 61], ink, 14);
      line(c, [52, y], [-7, y + 61], ["#ff5962", "#fff", "#3485ff"][j], 9);
      c.restore();
    }
  }
  for (const x of [48, 552]) {
    box(c, x - 12, 72, 24, 139, 9, "#253e75", ink);
    box(c, x - 17, 85, 34, 108, 12, x === 48 ? "#107cfa" : "#ff4c58", ink);
    box(c, x - 11, 91, 7, 94, 3, "#ffffff47");
    for (let y = 110; y <= 170; y += 30) star(c, x, y, 9, 5, "#fff8e3");
  }
  box(c, -4, 289, 608, 35, 0, grad(c, 290, 320, "#1752be", "#0c327a"), ink, 4);
  line(c, [0, 295], [600, 295], "#468aff", 3);
  for (let i = -1; i < 2; i++) star(c, 300 + 28 * i, 305, i ? 8 : 11, 5, gold);
  for (const x of [32, 453]) {
    line(c, [x, 305], [x + 112, 305], "#91d5ff", 4);
  }
  return base;
}

type Suit = typeof palette.blue;
function helmet(c: Ctx, s: Suit, blink: boolean, hurt: number) {
  // Ear guard, cheek pads, brow and exposed face.
  path(c, "M-43 13Q-56-44-12-51Q40-63 48-20L50 6L37 36L-22 36Z", s.dark);
  path(
    c,
    "M-23 -24Q31-44 42-15L42-2L48 9Q49 14 42 15Q40 38 14 40Q-8 41-21 17Z",
    s.skin,
  );
  path(c, "M-20 7Q-1 38 38 27Q27 46 0 36Q-12 32-20 7", s.shade, "");
  path(
    c,
    "M-48 5L-49 -9Q-49-51-9-55Q33-61 46-30L49-21Q52-13 41-13L-3-13L-13 10L-7 31L-25 36Q-47 30-48 5Z",
    s.base,
  );
  path(
    c,
    "M-46 4Q-28 24-17-20L47-24L48-18Q47-14 42-14L-4-14L-14 9L-9 30L-24 34Q-45 29-46 4",
    s.dark,
    "",
  );
  path(c, "M-35-28Q-23-47-4-45", undefined, s.light, 7);
  path(c, "M-5-13L10-13L5-2L21-13L39-13L40-9L35-4L11-9L-1 2Z", s.hair, ink, 2);
  box(c, 6, -40, 27, 17, 5, white, ink, 2);
  path(c, "M12-35L20-32L28-35L20-28Z", s.base, s.dark, 1.4);
  oval(c, -26, 1, 16, 20, s.dark, ink, 3);
  oval(c, -26, 1, 10, 14, s.light, ink, 2.5);
  oval(c, -26, 1, 5, 8, s.dark);
  if (blink || hurt > 0.23) {
    path(c, "M7 10L18 7M31 8L38 11", undefined, ink, 3.5);
  } else {
    oval(c, 13, 8, 6.7, 9, white);
    oval(c, 34, 7, 5.4, 8, white);
    oval(c, 15, 8, 4.9, 7.5, ink);
    oval(c, 36, 7, 4.1, 6.6, ink);
    oval(c, 16, 5, 1.8, 1.8, white);
    oval(c, 37, 5, 1.5, 1.5, white);
  }
  path(c, "M4-3L20 2M30 1L39-3", undefined, ink, 4);
  if (hurt > 0.23) oval(c, 25, 25, 5, 4, ink);
  else path(c, "M17 24Q22 20 30 23", undefined, ink, 3);
  line(c, [-1, 17], [6, 16], s.shade, 4);
  path(c, "M-19 20L-7 19L-3 30Q11 39 29 34L26 42Q-6 50-19 30Z", s.base, ink, 3);
}
function glove(c: Ctx, s: Suit, x: number, y: number, rotation: number) {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  box(c, -37, -14, 23, 28, 5, s.dark, ink, 4);
  box(c, -32, -13, 8, 26, 1, white);
  path(c, "M-20-14Q-17-28 5-26Q29-26 28-2Q28 22 6 22Q-10 24-22 12Z", s.base);
  path(c, "M-19 3Q9 23 26-3Q27 22 5 20Q-9 23-20 11Z", s.dark, "");
  path(c, "M-12 3Q1-5 5 5Q6 13-10 17Q-18 18-20 9", s.base, ink, 3);
  path(c, "M-6-17Q10-21 16-11", undefined, s.light, 5);
  c.restore();
}
function limb(
  c: Ctx,
  joints: Point[],
  width: number,
  tone: string,
  shade: string,
) {
  for (const [color, w] of [
    [ink, width + 7],
    [shade, width],
    [tone, width - 5],
  ] as const) {
    c.beginPath();
    joints.forEach(([x, y]) => c.lineTo(x, y - (color === tone ? 2 : 0)));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
}
// Solve the elbow or knee position for a moving wrist or planted ankle.
function joint(a: Point, b: Point, len: number, bend: number): Point {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = Math.max(1, Math.hypot(dx, dy));
  const offset = bend * Math.sqrt(Math.max(0, len * len - (d * d) / 4));
  return [
    (a[0] + b[0]) / 2 - (dy / d) * offset,
    (a[1] + b[1]) / 2 + (dx / d) * offset,
  ];
}
function leg(
  c: Ctx,
  s: Suit,
  hip: Point,
  foot: Point,
  lead: boolean,
  heel: number,
) {
  const knee = joint(hip, foot, 39, lead ? -1 : 0.4);
  limb(c, [hip, knee, foot], 23, s.skin, s.shade);
  c.save();
  c.translate(...foot);
  c.rotate(heel * 0.25);
  path(c, "M-14-18H12L16 2Q34 5 31 18H-19L-18 5Z", s.dark);
  path(c, "M-16-13L13-13M-15-5L13-5", undefined, s.light, 4);
  path(c, "M-17 13H30L31 19H-19Z", white, ink, 3);
  path(c, "M5-1L16 6", undefined, white, 3);
  c.restore();
}
function arm(
  c: Ctx,
  s: Suit,
  shoulder: Point,
  hand: Point,
  extension: number,
  front: boolean,
) {
  const elbow = joint(shoulder, hand, front ? 41 : 47, 1);
  limb(c, [shoulder, elbow, hand], front ? 22 : 19, s.skin, s.shade);
  glove(c, s, ...hand, -0.96 + extension * 0.88 + (front ? -0.1 : 0.15));
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}
function pulse(t: number, a: number, b: number, end: number) {
  return t <= b ? smooth((t - a) / (b - a)) : 1 - smooth((t - b) / (end - b));
}
function fighter(
  c: Ctx,
  side: Action["side"],
  time: number,
  move: Action | undefined,
  ms: number,
  search: boolean,
) {
  const s = palette[side],
    red = side === "red",
    me = side === move?.side;
  c.save();
  if (red) {
    c.translate(600, 0);
    c.scale(-1, 1);
  }
  const t = time + (red ? 2.2 : 0),
    age = ms - CONTACT;
  const attack = me && move?.correct;
  const hit = !me && move?.correct;
  const miss = me && !move?.correct ? pulse(ms, 0, 174, 583) : 0;
  const wind = attack ? pulse(ms, 0, 91, 177) : 0;
  const drive = attack ? pulse(ms, 93, CONTACT + 18, 611) : 0;
  const reach = attack ? pulse(ms, 97, CONTACT, 466) : 0;
  const recoil = hit ? pulse(age, 0, 128, 488) : 0;
  const step = attack ? pulse(ms, 66, 194, 604) : 0;
  const sway = Math.sin(t * 4.7),
    bounce = Math.sin(t * 9.4),
    breath = Math.sin(t * 3.3);
  const hipX = 182 + sway * 4 + drive * 34 - recoil * 20 - wind * 8;
  const hipY = 186 + bounce * 3 + miss * 6 - wind * 5;
  const lean = 5 + drive * 16 - wind * 11 - recoil * 32 + miss * 8;
  const neckX = hipX + lean,
    neckY = hipY - 51 + breath * 1.6 + recoil * 7;
  const headX = neckX + 7 + sway * 3 + drive * 7 - recoil * 7,
    headY = neckY - 54 + miss * 6 + drive * 4;
  const jab = move?.hand !== 1;
  const far = jab ? reach : 0,
    near = jab ? 0 : reach;
  const extend = (from: number, to: number, n: number) =>
    from + (to - from) * n;
  const lead: Point = [
    extend(neckX + 69 + 4 * breath, 335, far),
    extend(neckY - 20 + bounce * 4 + miss * 26, 105, far),
  ];
  const back: Point = [
    extend(neckX + 7 + sway * 3, 335, near),
    extend(neckY - 1 + 4 * breath + miss * 17, 111, near),
  ];
  const shadow = (x: number, y: number, w: number) =>
    oval(c, x, y, w, 10, "#08255c42");
  shadow(hipX, 261, 94);
  if (search) {
    c.globalAlpha = 0.6;
  }
  leg(
    c,
    s,
    [hipX + 12, hipY + 8],
    [226 + step * 28 - recoil * 13, 243 - Math.sin(Math.PI * step) * 13],
    true,
    0,
  );
  leg(
    c,
    s,
    [hipX - 14, hipY + 9],
    [136 + drive * 15 - recoil * 12, 250 - 9 * drive],
    false,
    drive,
  );
  c.save();
  c.translate(hipX, hipY);
  path(c, "M-30-8H33L51 23L18 38L0 19L-9 39L-47 28Z", s.dark);
  path(c, "M-28-7H31L44 18L22 26L-3 9L-20 29L-37 22Z", s.base, "");
  path(c, "M-21-4L-34 29M24-2L39 25", undefined, white, 6);
  c.restore();
  // Pivot the torso around the waistband as the shoulder comes through.
  c.save();
  c.translate(hipX, hipY);
  c.rotate(Math.atan2(lean, 51));
  path(c, "M-29-3Q-27-25-36-46Q-26-66 0-62Q32-65 35-41L29-2Z", s.base);
  path(c, "M-30-42Q-25-64-7-60Q-20-15 30-21L27-5H-26Z", s.dark, "");
  path(c, "M-22-48L-17-6", undefined, s.light, 5);
  path(c, "M-14-63L-11-49Q4-33 20-50L18-65Z", s.skin, ink, 3);
  path(c, "M-12-49Q5-28 23-51", undefined, white, 4);
  box(c, -31, -10, 64, 16, 4, white, ink, 3);
  box(c, 3, -10, 20, 16, 4, gold, ink, 2.5);
  c.restore();
  const farShoulder: Point = [neckX + 21, neckY + 6];
  const nearShoulder: Point = [neckX - 21 + near * 26, neckY + 7];
  if (reach > 0.3) {
    for (let j = 0; j < 3; j++)
      line(
        c,
        [235 - j * 7, 93 + j * 12],
        [238 + reach * (40 + j * 10), 93 + j * 12],
        white,
        3 + j,
      );
  }
  if (!far) arm(c, s, farShoulder, lead, far, false);
  c.save();
  c.translate(headX, headY);
  c.rotate(0.035 * sway + 0.12 * drive - 0.38 * recoil + 0.17 * miss);
  helmet(c, s, t > 0 && t % 3.25 < 0.09, recoil);
  c.restore();
  if (far) arm(c, s, farShoulder, lead, far, false);
  arm(c, s, nearShoulder, back, near, true);
  c.restore();
}
function contact(c: Ctx, who: Action["side"], age: number) {
  if (age < 0 || age > 380) return;
  const t = age / 380;
  c.save();
  if (who === "red") {
    c.translate(600, 0);
    c.scale(-1, 1);
  }
  c.translate(352, 105);
  c.globalAlpha = 1 - smooth((t - 0.28) / 0.72);
  for (let j = 0; j < 11; j++) {
    const a = (2 * Math.PI * j) / 11;
    const d = 22 + 51 * t + (j % 3) * 10;
    line(
      c,
      [Math.cos(a) * d, Math.sin(a) * d],
      [Math.cos(a) * (d + 13), Math.sin(a) * (d + 13)],
      j % 2 ? white : gold,
      5,
    );
  }
  const size = 28 + 24 * Math.sin(Math.PI * clamp(t * 1.8));
  star(c, 0, 0, size, 9, "#ffb029", ink, t);
  star(c, 0, 0, size * 0.76, 9, "#fff690", "", t);
  star(c, 0, 0, size * 0.56, 6, white, "", -t);
  c.restore();
}
export function drawScene(
  c: Ctx,
  base: HTMLCanvasElement,
  time: number,
  move: Action | undefined,
  ms: number,
  search: boolean,
  reduced: boolean,
) {
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.lineCap = c.lineJoin = "round";
  c.drawImage(base, 0, 0, 600, 320);
  const action = reduced ? undefined : move;
  const first = action?.side === "blue" ? "red" : "blue";
  const draw = (side: Action["side"]) =>
    fighter(c, side, reduced ? 1 : time, action, ms, side === "red" && search);
  draw(first);
  draw(first === "red" ? "blue" : "red");
  if (action?.correct) contact(c, action.side, ms - CONTACT);
  if (search) {
    oval(c, 407, 128, 47, 47, "#162f72e8", white, 4);
    c.textAlign = "center";
    c.fillStyle = white;
    c.font = "bold 62px sans-serif";
    c.fillText("?", 407, 149);
    c.beginPath();
    c.arc(407, 128, 54, time * 4, time * 4 + 4.5);
    c.strokeStyle = gold;
    c.lineWidth = 6;
    c.stroke();
  }
}
