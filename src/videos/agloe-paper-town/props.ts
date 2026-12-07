import * as THREE from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {markNoInk, NOINK, stylizedWoodPlankMat} from "../../lib/pbr3d";

const rbox = (w: number, h: number, d: number, r = 0.02) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * 0.45, h * 0.45, d * 0.45));

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makePaperNoiseTexture(seed: number, w = 256, h = 256): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#c8c8c8";
  ctx.fillRect(0, 0, w, h);
  const rand = seededRand(seed);
  for (let i = 0; i < 1800; i++) {
    const v = 175 + Math.floor(rand() * 55);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 1 + rand() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export type RoadMapController = {
  group: THREE.Group;
  canvas: HTMLCanvasElement;
  width: number;
  depth: number;
  /**
   * inkProgress: 0..1 red dot + "AGLOE" writing
   * initialsProgress: 0..1 "INITIALS: O.G.L. -> AGLOE" callout box
   * circleProgress: 0..1 crimson discovery circle around AGLOE
   * colorSwap: 0..1 live left-to-right paint-roller color swap (Esso -> Rand McNally)
   */
  setProgress: (inkProgress: number, initialsProgress?: number, circleProgress?: number, colorSwap?: number) => void;
};

function drawMapEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isEsso: boolean,
  inkProg: number,
  initProg: number,
  circProg: number,
) {
  ctx.fillStyle = isEsso ? "#f4ead2" : "#e3f2ed";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = isEsso ? "#8a4232" : "#1a526e";
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  const patches: [number, number, number, number][] = [
    [210, 290, 170, 120],
    [740, 220, 190, 130],
    [680, 560, 210, 115],
    [260, 610, 180, 95],
    [510, 390, 150, 105],
  ];
  for (const [px, py, rx, ry] of patches) {
    const g = ctx.createRadialGradient(px, py, 10, px, py, rx);
    g.addColorStop(0, isEsso ? "rgba(138, 176, 118, 0.34)" : "rgba(86, 174, 152, 0.38)");
    g.addColorStop(1, "rgba(138, 176, 118, 0)");
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.strokeStyle = isEsso ? "#6ca4bf" : "#3a96cc";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(45, 590);
  ctx.bezierCurveTo(230, 520, 360, 640, 560, 580);
  ctx.bezierCurveTo(720, 535, 840, 610, 980, 505);
  ctx.stroke();

  ctx.strokeStyle = "rgba(120, 98, 72, 0.22)";
  ctx.lineWidth = 2;
  for (const [cx, cy, r] of [
    [260, 240, 62],
    [260, 240, 92],
    [780, 250, 74],
    [780, 250, 108],
    [740, 560, 66],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.62, 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = isEsso ? "#c23d2b" : "#1b6c94";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(52, 412);
  ctx.bezierCurveTo(240, 398, 410, 405, 520, 392);
  ctx.bezierCurveTo(680, 374, 830, 330, 976, 290);
  ctx.stroke();

  ctx.strokeStyle = isEsso ? "#466885" : "#d95b2b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(476, 56);
  ctx.bezierCurveTo(498, 195, 515, 298, 520, 392);
  ctx.bezierCurveTo(526, 488, 558, 592, 608, 720);
  ctx.stroke();

  ctx.strokeStyle = "rgba(92, 76, 60, 0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(150, 140);
  ctx.lineTo(315, 396);
  ctx.moveTo(790, 355);
  ctx.lineTo(860, 680);
  ctx.stroke();

  const towns: [string, number, number][] = [
    ["ROSCOE", 248, 456],
    ["DOWNSVILLE", 315, 215],
    ["COLCHESTER", 695, 268],
    ["LIVINGSTON", 785, 488],
    ["BEAVERKILL", 240, 628],
  ];
  ctx.fillStyle = "#241f1a";
  ctx.font = "700 22px Georgia, serif";
  ctx.textAlign = "center";
  for (const [name, tx, ty] of towns) {
    ctx.beginPath();
    ctx.arc(tx, ty - 22, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(name, tx, ty + 4);
  }

  const badge = (label: string, bx: number, by: number) => {
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = "#2b2520";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(bx - 30, by - 16, 60, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#221e1b";
    ctx.font = "800 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, bx, by + 6);
  };
  badge("206", 358, 404);
  badge("NY 17", 756, 336);

  ctx.fillStyle = isEsso ? "#b82d24" : "#155478";
  ctx.beginPath();
  ctx.roundRect(54, 52, 345, 92, 10);
  ctx.fill();
  ctx.strokeStyle = "#f9f3e3";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#fff9eb";
  ctx.textAlign = "left";
  ctx.font = "900 34px Georgia, serif";
  ctx.fillText(isEsso ? "ESSO ROAD MAP" : "RAND McNALLY", 74, 96);
  ctx.font = "700 19px sans-serif";
  ctx.fillStyle = isEsso ? "#ffdca8" : "#a8e8f5";
  ctx.fillText(isEsso ? "NEW YORK • CATSKILLS (1930s)" : "NEW YORK HIGHWAY ATLAS", 74, 126);

  ctx.save();
  ctx.translate(905, 118);
  ctx.strokeStyle = "#3a3228";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = isEsso ? "#b82d24" : "#155478";
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, -7);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2b2520";
  ctx.font = "900 18px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("N", 0, -40);
  ctx.restore();

  if (inkProg > 0.01) {
    const dotR = 13 * Math.min(1, inkProg * 3.5);
    ctx.fillStyle = isEsso ? "#c21b17" : "#151922";
    ctx.beginPath();
    ctx.arc(520, 392, dotR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fffaf0";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    const word = "AGLOE";
    const chars = isEsso ? Math.max(0, Math.min(word.length, Math.floor((inkProg - 0.15) * 6.4))) : word.length;
    if (chars > 0) {
      const shown = word.slice(0, chars);
      ctx.save();
      ctx.font = "900 56px Georgia, serif";
      ctx.textAlign = "left";
      ctx.lineJoin = "round";
      ctx.lineWidth = 11;
      ctx.strokeStyle = isEsso ? "rgba(244, 234, 210, 0.94)" : "rgba(227, 242, 237, 0.96)";
      ctx.strokeText(shown, 542, 412);
      ctx.fillStyle = isEsso ? "#a81915" : "#151922";
      ctx.fillText(shown, 542, 412);
      ctx.restore();
    }
  }

  if (circProg > 0.02) {
    ctx.save();
    ctx.strokeStyle = "#d9221c";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    const endAngle = -Math.PI * 0.6 + Math.min(1, circProg) * Math.PI * 2.12;
    ctx.ellipse(620, 394, 134, 58, -0.05, -Math.PI * 0.6, endAngle);
    ctx.stroke();
    ctx.restore();
  }

  for (const fx of [W * 0.25, W * 0.5, W * 0.75]) {
    const fg = ctx.createLinearGradient(fx - 10, 0, fx + 10, 0);
    fg.addColorStop(0, "rgba(40,30,20,0)");
    fg.addColorStop(0.5, "rgba(40,30,20,0.12)");
    fg.addColorStop(1, "rgba(255,255,255,0.14)");
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 10, 0, 20, H);
  }
  const hg = ctx.createLinearGradient(0, H * 0.5 - 10, 0, H * 0.5 + 10);
  hg.addColorStop(0, "rgba(40,30,20,0)");
  hg.addColorStop(0.5, "rgba(40,30,20,0.11)");
  hg.addColorStop(1, "rgba(255,255,255,0.13)");
  ctx.fillStyle = hg;
  ctx.fillRect(0, H * 0.5 - 10, W, 20);
}

/**
 * Illustrated Road Map with live ink writing, initials callout, red circle, and live paint-roller color swap!
 */
export function createRoadMapProp(kind: "esso" | "rand", width = 0.72, depth = 0.52): RoadMapController {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext("2d")!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const bump = makePaperNoiseTexture(kind === "esso" ? 101 : 202);
  let lastKey = "";

  const redraw = (inkProg: number, initProg: number, circProg: number, swapProg: number) => {
    const key = `${Math.round(inkProg * 40)}|${Math.round(initProg * 20)}|${Math.round(circProg * 20)}|${Math.round(swapProg * 30)}`;
    if (key === lastKey) return;
    lastKey = key;

    const W = canvas.width;
    const H = canvas.height;
    const isEsso = kind === "esso";

    if (swapProg <= 0.01) {
      drawMapEdition(ctx, W, H, isEsso, inkProg, initProg, circProg);
    } else if (swapProg >= 0.99) {
      drawMapEdition(ctx, W, H, !isEsso, inkProg, 0, circProg);
    } else {
      // Base Esso on right, freshly painted Rand McNally sweeping in from left!
      drawMapEdition(ctx, W, H, isEsso, inkProg, 0, circProg);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W * swapProg, H);
      ctx.clip();
      drawMapEdition(ctx, W, H, !isEsso, inkProg, 0, circProg);
      ctx.restore();
      // Wet paint edge highlight right under roller
      ctx.fillStyle = "rgba(38, 156, 178, 0.35)";
      ctx.fillRect(W * swapProg - 12, 26, 16, H - 52);
    }

    tex.needsUpdate = true;
  };

  redraw(kind === "rand" ? 1 : 0, 0, 0, 0);

  const geo = new THREE.PlaneGeometry(width, depth, 16, 10);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (width * 0.5);
    const nz = z / (depth * 0.5);
    const foldWave = Math.sin((nx + 1) * Math.PI * 2) * 0.0045 + Math.cos(nz * Math.PI) * 0.0025;
    pos.setY(i, 0.012 + foldWave);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    bumpMap: bump,
    bumpScale: 0.003,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.28,
    side: THREE.DoubleSide,
  });

  const group = new THREE.Group();
  const sheet = new THREE.Mesh(geo, mat);
  sheet.castShadow = true;
  sheet.receiveShadow = true;
  group.add(sheet);

  const backMat = new THREE.MeshStandardMaterial({color: "#dfd4bc", roughness: 0.9, metalness: 0});
  const backing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.996, 0.004, depth * 0.996), backMat);
  backing.position.y = 0.002;
  backing.receiveShadow = true;
  group.add(backing);

  return {
    group,
    canvas,
    width,
    depth,
    setProgress: (ink, init = 0, circ = 0, swap = 0) => redraw(ink, init, circ, swap),
  };
}

/** Sleek 1930s burgundy-lacquer & gold fountain pen. Origin is at nib tip. */
export function createFountainPen(): THREE.Group {
  const g = new THREE.Group();
  const lacquer = new THREE.MeshStandardMaterial({color: "#9a2a24", roughness: 0.24, metalness: 0.14, envMapIntensity: 0.9});
  const brass = new THREE.MeshStandardMaterial({color: "#e2b254", roughness: 0.24, metalness: 0.88, envMapIntensity: 1.2});

  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0075, 0.032, 10), brass);
  nib.rotation.x = Math.PI;
  nib.position.y = 0.016;
  g.add(nib);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0075, 0.038, 12), lacquer);
  grip.position.y = 0.05;
  g.add(grip);

  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.009, 12), brass);
  ring.position.y = 0.072;
  g.add(ring);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.011, 0.13, 12), lacquer);
  barrel.position.y = 0.14;
  barrel.castShadow = true;
  g.add(barrel);

  const capEnd = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 8), brass);
  capEnd.position.y = 0.205;
  g.add(capEnd);

  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.058, 0.005), brass);
  clip.position.set(0.012, 0.172, 0);
  g.add(clip);

  return g;
}

/** Paint roller for the Rival's "swaps the colors" heist beat! Origin is center of roller cylinder. */
export function createPaintRoller(): THREE.Group {
  const g = new THREE.Group();
  const tealPaint = new THREE.MeshStandardMaterial({color: "#2292ad", roughness: 0.55, metalness: 0.05});
  const chrome = new THREE.MeshStandardMaterial({color: "#cdd4dc", roughness: 0.24, metalness: 0.88});
  const woodHandle = new THREE.MeshStandardMaterial({color: "#a86c3b", roughness: 0.62, metalness: 0.04});

  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 18), tealPaint);
  roller.rotation.x = Math.PI / 2;
  roller.castShadow = true;
  g.add(roller);

  // Continuous curved chrome roller wire frame connecting cyan cylinder directly into wooden handle!
  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.026, 0.135),
    new THREE.Vector3(0.095, 0.026, 0.135),
    new THREE.Vector3(0.135, 0.060, 0.070),
    new THREE.Vector3(0.178, 0.104, 0.012),
    new THREE.Vector3(0.215, 0.130, -0.018),
  ]);
  const wireFrame = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 16, 0.007, 8, false), chrome);
  wireFrame.castShadow = true;
  g.add(wireFrame);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.17, 12), woodHandle);
  handle.rotation.set(0, 0, Math.PI / 2 - 0.52);
  handle.position.set(0.225, 0.135, -0.02);
  handle.castShadow = true;
  g.add(handle);

  // Dark-ink hand-grip clasp around the wooden handle (matches StickActor ink weight!)
  const grip = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 12, 10),
    new THREE.MeshBasicMaterial({color: "#21192b"}),
  );
  grip.position.set(0.235, 0.142, -0.02);
  grip.layers.set(NOINK);
  g.add(grip);

  return g;
}

/** Crisp stack of green cash bills with currency strap (for Rival buying & selling maps!). */
export function createCashStack(): THREE.Group {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#5b9e56";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#295427";
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 112);
  ctx.fillStyle = "#d9efd2";
  ctx.beginPath();
  ctx.ellipse(128, 64, 34, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1e4a1c";
  ctx.font = "900 48px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", 128, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const g = new THREE.Group();
  const billMat = new THREE.MeshStandardMaterial({map: tex, roughness: 0.82, metalness: 0});
  const sideMat = new THREE.MeshStandardMaterial({color: "#cde0c2", roughness: 0.88, metalness: 0});
  const stack = new THREE.Mesh(rbox(0.18, 0.045, 0.09, 0.005), [sideMat, sideMat, billMat, billMat, sideMat, sideMat]);
  stack.castShadow = true;
  stack.receiveShadow = true;
  g.add(stack);

  const band = new THREE.Mesh(
    rbox(0.036, 0.048, 0.094, 0.003),
    new THREE.MeshStandardMaterial({color: "#e6c36c", roughness: 0.78}),
  );
  g.add(band);
  return g;
}

/** Wooden corner-shop map display rack stocked with folded road maps. */
export function createMapShopRack(): THREE.Group {
  const g = new THREE.Group();
  const wood = stylizedWoodPlankMat({
    key: "rack_oak",
    palette: ["#8c5b36", "#7e502f", "#96633d"],
    seamColor: "#3c2313",
    repeat: [2, 2],
    roughness: 0.78,
  });

  // Slanted wooden stand
  const body = new THREE.Mesh(rbox(1.18, 1.38, 0.42, 0.02), wood);
  body.position.set(0, 0.69, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Header sign ("ROAD MAPS • 25¢")
  const hc = document.createElement("canvas");
  hc.width = 512;
  hc.height = 128;
  const hctx = hc.getContext("2d")!;
  hctx.fillStyle = "#c03227";
  hctx.fillRect(0, 0, 512, 128);
  hctx.strokeStyle = "#f9edd4";
  hctx.lineWidth = 10;
  hctx.strokeRect(10, 10, 492, 108);
  hctx.fillStyle = "#fff7e6";
  hctx.font = "900 50px Georgia, serif";
  hctx.textAlign = "center";
  hctx.textBaseline = "middle";
  hctx.fillText("ROAD MAPS • 25¢", 256, 66);
  const hTex = new THREE.CanvasTexture(hc);
  hTex.colorSpace = THREE.SRGBColorSpace;

  const header = new THREE.Mesh(
    rbox(1.22, 0.28, 0.06, 0.01),
    new THREE.MeshStandardMaterial({map: hTex, roughness: 0.65}),
  );
  header.position.set(0, 1.50, 0.14);
  header.castShadow = true;
  g.add(header);

  // Folded colorful Esso road map brochures slotted in 2 rows
  const coverColors = ["#d64636", "#e8b44c", "#d64636", "#e8b44c"];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const m = new THREE.Mesh(
        rbox(0.20, 0.28, 0.025, 0.004),
        new THREE.MeshStandardMaterial({color: coverColors[(row + col) % 4], roughness: 0.72}),
      );
      m.position.set(-0.36 + col * 0.24, 0.68 + row * 0.42, 0.22);
      m.rotation.x = -0.14;
      m.castShadow = true;
      g.add(m);
    }
  }
  return g;
}

/** Clean speckled terrazzo floor for Rival's sleek corporate skyscraper office (distinct from timber loft!). */
export function createTerrazzoFloorMat(repeat: [number, number] = [4, 4]): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#dce3e8";
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = "rgba(86, 108, 126, 0.22)";
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const rand = seededRand(8821);
  const flecks = ["#3d647a", "#b87a42", "#28394a", "#7899ab", "#c9b382"];
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = flecks[i % flecks.length];
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 512, 2 + rand() * 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({map: tex, roughness: 0.42, metalness: 0.06, envMapIntensity: 0.55});
}

/** Sleek modern Manhattan skyscraper panoramic window for Rival's corporate office. */
export function createCitySkylineWindow(width = 3.8, height = 2.35): THREE.Group {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 640;
  const ctx = c.getContext("2d")!;

  // Crisp daylight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, "#3a85d4");
  sky.addColorStop(0.58, "#88c4ee");
  sky.addColorStop(1, "#d5eaf7");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 640);

  // Soft painterly clouds
  ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
  for (const [cx, cy, rx, ry] of [
    [220, 130, 120, 38],
    [290, 118, 95, 34],
    [760, 165, 130, 42],
    [830, 152, 95, 34],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far misty skyline layer
  ctx.fillStyle = "#779ec0";
  for (const [bx, bw, bh] of [
    [40, 95, 310],
    [170, 110, 370],
    [340, 88, 430],
    [470, 120, 340],
    [640, 95, 450],
    [780, 110, 380],
    [910, 95, 320],
  ]) {
    ctx.fillRect(bx, 640 - bh, bw, bh);
  }

  // Midground Art-Deco Manhattan towers with sunlit highlights & lit window grids
  const towers: [number, number, number, string][] = [
    [15, 115, 250, "#4c6884"],
    [145, 105, 325, "#597592"],
    [280, 130, 290, "#435d78"],
    [430, 110, 395, "#53708d"],
    [565, 140, 265, "#46627e"],
    [735, 115, 355, "#597490"],
    [880, 135, 285, "#45607b"],
  ];
  for (const [bx, bw, bh, col] of towers) {
    ctx.fillStyle = col;
    ctx.fillRect(bx, 640 - bh, bw, bh);
    // Warm sunlit left bevel edge
    ctx.fillStyle = "rgba(255, 245, 224, 0.22)";
    ctx.fillRect(bx, 640 - bh, 14, bh);
    // Window rows
    ctx.fillStyle = "rgba(225, 244, 255, 0.55)";
    for (let wy = 640 - bh + 22; wy < 625; wy += 24) {
      for (let wx = bx + 18; wx < bx + bw - 16; wx += 22) {
        ctx.fillRect(wx, wy, 12, 14);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const g = new THREE.Group();
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({map: tex}),
  );
  pane.layers.set(NOINK);
  g.add(pane);

  // Dark bronze-steel architectural window mullions
  const steel = new THREE.MeshStandardMaterial({color: "#232a36", roughness: 0.35, metalness: 0.72});
  const top = new THREE.Mesh(rbox(width + 0.16, 0.10, 0.12, 0.015), steel);
  top.position.set(0, height / 2 + 0.04, 0.03);
  const bot = new THREE.Mesh(rbox(width + 0.16, 0.10, 0.14, 0.015), steel);
  bot.position.set(0, -height / 2 - 0.04, 0.03);
  g.add(top, bot);
  for (const mx of [-width / 2, -width / 6, width / 6, width / 2]) {
    const mullion = new THREE.Mesh(rbox(0.07, height + 0.08, 0.09, 0.01), steel);
    mullion.position.set(mx, 0, 0.03);
    g.add(mullion);
  }
  return g;
}

/** Warm sunlit workshop window for the Mapmaker's 1930s timber drafting loft. */
export function createLoftSunWindow(width = 1.65, height = 1.45): THREE.Group {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 448;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 448);
  grad.addColorStop(0, "#5ba2e6");
  grad.addColorStop(0.6, "#b8def5");
  grad.addColorStop(1, "#ffefd0");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 448);
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.ellipse(180, 150, 95, 36, 0, 0, Math.PI * 2);
  ctx.ellipse(340, 210, 80, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  // Distant warm rooftop silhouette
  ctx.fillStyle = "#8a5a44";
  ctx.fillRect(0, 355, 512, 93);
  ctx.fillStyle = "#6c4232";
  ctx.beginPath();
  ctx.moveTo(0, 355);
  ctx.lineTo(140, 315);
  ctx.lineTo(290, 355);
  ctx.lineTo(410, 322);
  ctx.lineTo(512, 355);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({map: tex}));
  glass.layers.set(NOINK);
  g.add(glass);

  const wood = stylizedWoodPlankMat({
    key: "loft_win_wood",
    palette: ["#6e492e", "#613f27"],
    seamColor: "#331e11",
    repeat: [2, 2],
    roughness: 0.72,
  });
  for (const [w, h, x, y] of [
    [width + 0.14, 0.10, 0, height / 2 + 0.04],
    [width + 0.18, 0.12, 0, -height / 2 - 0.04],
    [0.10, height + 0.08, -width / 2 - 0.03, 0],
    [0.10, height + 0.08, width / 2 + 0.03, 0],
    [0.05, height, 0, 0],
    [width, 0.05, 0, 0],
  ] as const) {
    const m = new THREE.Mesh(rbox(w, h, 0.09, 0.012), wood);
    m.position.set(x, y, 0.03);
    g.add(m);
  }
  return g;
}

export type MagnifyingGlassController = {
  group: THREE.Group;
  /**
   * Real-time optical magnification: samples the exact pixels underneath (u, v) on sourceCanvas
   * at `zoom` magnification (rotRad compensates for lens Y-rotation so magnified text aligns 1:1 with the map!).
   */
  updateLens: (
    sourceCanvas: HTMLCanvasElement,
    u: number,
    v: number,
    mapWorldW: number,
    mapWorldH: number,
    zoom?: number,
    rotRad?: number,
  ) => void;
};

function createOpticalLensRenderer(lensDiameterWorld: number) {
  const lc = document.createElement("canvas");
  lc.width = 512;
  lc.height = 512;
  const ctx = lc.getContext("2d")!;
  const tex = new THREE.CanvasTexture(lc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const update = (
    sourceCanvas: HTMLCanvasElement,
    u: number,
    v: number,
    mapWorldW: number,
    mapWorldH: number,
    zoom = 2.4,
    rotRad = 0,
  ) => {
    ctx.clearRect(0, 0, 512, 512);
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 246, 0, Math.PI * 2);
    ctx.clip();

    // Base parchment fill in case lens edges overhang slightly past map edge
    ctx.fillStyle = "#e8dfc7";
    ctx.fillRect(0, 0, 512, 512);

    // Real optical crop from the exact underlying sourceCanvas pixels!
    const srcW = (lensDiameterWorld / mapWorldW) * sourceCanvas.width / zoom;
    const srcH = (lensDiameterWorld / mapWorldH) * sourceCanvas.height / zoom;
    const sx = u * sourceCanvas.width - srcW * 0.5;
    const sy = v * sourceCanvas.height - srcH * 0.5;

    ctx.save();
    if (rotRad !== 0) {
      ctx.translate(256, 256);
      ctx.rotate(rotRad);
      ctx.translate(-256, -256);
    }
    ctx.drawImage(sourceCanvas, sx, sy, srcW, srcH, 0, 0, 512, 512);
    ctx.restore();

    // Subtle glass crescent sheen + optical bezel shadow
    const sheen = ctx.createLinearGradient(70, 60, 320, 320);
    sheen.addColorStop(0, "rgba(255, 255, 255, 0.44)");
    sheen.addColorStop(0.35, "rgba(225, 245, 255, 0.10)");
    sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.ellipse(175, 145, 130, 72, -0.58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(38, 28, 18, 0.28)";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(256, 256, 244, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    tex.needsUpdate = true;
  };

  return {tex, update};
}

/**
 * Vintage brass & turned-walnut desk magnifying glass with real-time optical map magnification
 * and a dark-ink handle grip clasp so StickActor holds it solidly (ZERO floating glass!).
 */
export function createMagnifyingGlass(): MagnifyingGlassController {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({color: "#dfb052", roughness: 0.24, metalness: 0.88, envMapIntensity: 1.25});
  const wood = new THREE.MeshStandardMaterial({color: "#5b3520", roughness: 0.56, metalness: 0.05});

  const lensRadius = 0.076;
  const optical = createOpticalLensRenderer(lensRadius * 2);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(lensRadius, 0.010, 14, 32), brass);
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  g.add(rim);

  const lensMesh = new THREE.Mesh(
    new THREE.CircleGeometry(lensRadius * 0.96, 32),
    new THREE.MeshStandardMaterial({map: optical.tex, roughness: 0.36, metalness: 0.0, transparent: true}),
  );
  lensMesh.rotation.x = -Math.PI / 2;
  lensMesh.position.y = 0.002;
  lensMesh.layers.set(NOINK);
  g.add(lensMesh);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.030, 12), brass);
  ferrule.rotation.z = Math.PI / 2;
  ferrule.position.set(lensRadius + 0.016, 0, 0);
  g.add(ferrule);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.017, 0.16, 12), wood);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(lensRadius + 0.105, 0, 0);
  handle.castShadow = true;
  g.add(handle);

  // Dark-ink hand-grip clasp around walnut handle (connects solidly to Mapmaker's reaching arm!)
  const grip = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 10),
    new THREE.MeshBasicMaterial({color: "#21192b"}),
  );
  grip.position.set(lensRadius + 0.125, 0.004, 0);
  grip.layers.set(NOINK);
  g.add(grip);

  return {group: g, updateLens: optical.update};
}

/**
 * Upright brass magnifying glass with real-time optical magnification of whatever is behind it on the wall map!
 */
export function createWallMagnifyingGlass(): MagnifyingGlassController {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({color: "#dfb052", roughness: 0.24, metalness: 0.88, envMapIntensity: 1.25});
  const wood = new THREE.MeshStandardMaterial({color: "#5b3520", roughness: 0.56, metalness: 0.05});

  const lensRadius = 0.105;
  const optical = createOpticalLensRenderer(lensRadius * 2);

  const lensMesh = new THREE.Mesh(
    new THREE.CircleGeometry(lensRadius * 0.96, 36),
    new THREE.MeshStandardMaterial({map: optical.tex, roughness: 0.42, metalness: 0.0, transparent: true}),
  );
  lensMesh.layers.set(NOINK);
  g.add(lensMesh);

  // Brass bezel ring facing +Z
  const rim = new THREE.Mesh(new THREE.TorusGeometry(lensRadius, 0.013, 14, 36), brass);
  rim.castShadow = true;
  g.add(rim);

  // Handle angled steeply down-right (-1.10 rad) -> stays completely clear of Assistant's hair/face and meets his reaching hand!
  const handleGroup = new THREE.Group();
  handleGroup.rotation.z = -1.10;
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.036, 12), brass);
  ferrule.rotation.z = Math.PI / 2;
  ferrule.position.set(lensRadius + 0.022, 0, 0);
  handleGroup.add(ferrule);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.020, 0.19, 12), wood);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(lensRadius + 0.13, 0, 0);
  handle.castShadow = true;
  handleGroup.add(handle);

  const grip = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 12, 10),
    new THREE.MeshBasicMaterial({color: "#21192b"}),
  );
  grip.position.set(lensRadius + 0.145, 0, 0.012);
  grip.layers.set(NOINK);
  handleGroup.add(grip);

  g.add(handleGroup);
  return {group: g, updateLens: optical.update};
}

/**
 * 1950s Corner Shop / Esso Service-Station Counter Props (Rick's Clips 18_VKsamN3Fk4U & 16_DEe0iKH4KIw style):
 * - Smooth sage-green upper wall + warm honey-oak vertical wainscoting + cream trim
 * - Speckled gray Formica counter + vintage 3D "25¢" cash register + printed mini-map stand
 * - Sunlit glass shop door & storefront window + hanging white globe pendant lamps + framed "ROAD MAPS" plaque
 */
export function createShopWainscotWallMat(repeatX = 3): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  // Smooth calm matte 1950s mint-sage upper wall (subtle sunlit vertical gradient, ZERO busy wallpaper!)
  const upper = ctx.createLinearGradient(0, 0, 0, 290);
  upper.addColorStop(0, "#7ea96e");
  upper.addColorStop(1, "#90ba7c");
  ctx.fillStyle = upper;
  ctx.fillRect(0, 0, 512, 295);

  // Crisp cream chair rail trim
  ctx.fillStyle = "#f2ebd9";
  ctx.fillRect(0, 286, 512, 16);
  ctx.fillStyle = "rgba(45, 32, 20, 0.25)";
  ctx.fillRect(0, 302, 512, 4);

  // Warm honey-oak vertical beadboard wainscoting lower half (exact 18_VKsamN3Fk4U_t16s.jpg charm!)
  const lower = ctx.createLinearGradient(0, 306, 0, 512);
  lower.addColorStop(0, "#e2a24a");
  lower.addColorStop(1, "#c88332");
  ctx.fillStyle = lower;
  ctx.fillRect(0, 306, 512, 206);
  ctx.strokeStyle = "rgba(92, 50, 16, 0.28)";
  ctx.lineWidth = 3;
  for (let x = 0; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 306);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  // Baseboard
  ctx.fillStyle = "#7a4c22";
  ctx.fillRect(0, 486, 512, 26);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map: tex, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.16});
}

export function createShopFormicaMat(): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#d5dade";
  ctx.fillRect(0, 0, 512, 512);
  // Subtle mid-century boomerang/arc speckles (matching 18_VKsamN3Fk4U_t16s.jpg counter!)
  const rand = seededRand(1955);
  ctx.strokeStyle = "rgba(110, 122, 134, 0.36)";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const a = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x, y, 8 + rand() * 8, a, a + 1.35);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map: tex, roughness: 0.44, metalness: 0.05, envMapIntensity: 0.42});
}

export function createShopCheckerFloorMat(): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const sz = 128;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? "#ebe6d8" : "#c7ccb8";
      ctx.fillRect(col * sz, r * sz, sz, sz);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({map: tex, roughness: 0.56, metalness: 0.04, envMapIntensity: 0.35});
}

/** 3D Vintage 1950s service-station cash register with crisp "25¢" pop-up price flag! */
export function createVintageCashRegister(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({color: "#3f7d6e", roughness: 0.38, metalness: 0.25, envMapIntensity: 0.7});
  const chrome = new THREE.MeshStandardMaterial({color: "#dce3ea", roughness: 0.22, metalness: 0.85, envMapIntensity: 1.1});
  const darkKey = new THREE.MeshStandardMaterial({color: "#232933", roughness: 0.5});

  // Lower cash drawer
  const drawer = new THREE.Mesh(rbox(0.36, 0.10, 0.32, 0.014), bodyMat);
  drawer.position.set(0, 0.05, 0);
  drawer.castShadow = true;
  drawer.receiveShadow = true;
  g.add(drawer);

  const handle = new THREE.Mesh(rbox(0.10, 0.022, 0.028, 0.006), chrome);
  handle.position.set(0, 0.05, 0.17);
  g.add(handle);

  // Upper sloped register housing
  const upper = new THREE.Mesh(rbox(0.32, 0.19, 0.26, 0.022), bodyMat);
  upper.position.set(0, 0.18, -0.02);
  upper.castShadow = true;
  g.add(upper);

  // Slanted dark keypad face + chrome key dots
  const keypad = new THREE.Mesh(rbox(0.24, 0.11, 0.03, 0.008), darkKey);
  keypad.position.set(0, 0.16, 0.11);
  keypad.rotation.x = -0.45;
  g.add(keypad);

  // Pop-up display hood with crisp "25¢" window facing customer!
  const hood = new THREE.Mesh(rbox(0.24, 0.095, 0.075, 0.012), chrome);
  hood.position.set(0, 0.315, -0.04);
  hood.castShadow = true;
  g.add(hood);

  const dc = document.createElement("canvas");
  dc.width = 256;
  dc.height = 96;
  const dctx = dc.getContext("2d")!;
  dctx.fillStyle = "#182422";
  dctx.fillRect(0, 0, 256, 96);
  dctx.fillStyle = "#fff5d6";
  dctx.font = "900 56px Georgia, serif";
  dctx.textAlign = "center";
  dctx.textBaseline = "middle";
  dctx.fillText("25¢", 128, 52);
  const dTex = new THREE.CanvasTexture(dc);
  dTex.colorSpace = THREE.SRGBColorSpace;
  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.072),
    new THREE.MeshBasicMaterial({map: dTex}),
  );
  display.position.set(0, 0.315, -0.001);
  display.layers.set(NOINK);
  g.add(display);

  return g;
}

/** Compact 3D countertop wire/wood "ROAD MAPS" stand holding 3 real printed folded road map brochures! */
export function createCounterMapHolder(): THREE.Group {
  const g = new THREE.Group();
  const wood = stylizedWoodPlankMat({key: "mini_rack", palette: ["#7d4c2a", "#6e4224"], seamColor: "#331d0f", repeat: [1, 1]});
  const base = new THREE.Mesh(rbox(0.36, 0.04, 0.22, 0.008), wood);
  base.position.set(0, 0.02, 0);
  base.castShadow = true;
  g.add(base);

  const back = new THREE.Mesh(rbox(0.36, 0.28, 0.03, 0.008), wood);
  back.position.set(0, 0.16, -0.08);
  back.rotation.x = -0.18;
  back.castShadow = true;
  g.add(back);

  // Small red-and-cream "MAPS • 25¢" mini header strip
  const hc = document.createElement("canvas");
  hc.width = 256;
  hc.height = 64;
  const hctx = hc.getContext("2d")!;
  hctx.fillStyle = "#c83228";
  hctx.fillRect(0, 0, 256, 64);
  hctx.fillStyle = "#fff6e0";
  hctx.font = "900 32px Georgia, serif";
  hctx.textAlign = "center";
  hctx.textBaseline = "middle";
  hctx.fillText("MAPS • 25¢", 128, 34);
  const hTex = new THREE.CanvasTexture(hc);
  hTex.colorSpace = THREE.SRGBColorSpace;
  const header = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.075), new THREE.MeshStandardMaterial({map: hTex, roughness: 0.65}));
  header.position.set(0, 0.275, -0.085);
  header.rotation.x = -0.18;
  header.layers.set(NOINK);
  g.add(header);

  // 3 distinct printed folded road-map covers slotted neatly inside
  const covers: [string, string, string][] = [
    ["#d64636", "ESSO", "NEW YORK"],
    ["#2f6b96", "CATSKILL", "HIGHWAYS"],
    ["#c98a32", "ROUTE 206", "TOURING"],
  ];
  covers.forEach(([accent, topTxt, subTxt], i) => {
    const mc = document.createElement("canvas");
    mc.width = 160;
    mc.height = 224;
    const mctx = mc.getContext("2d")!;
    mctx.fillStyle = "#faf3e0";
    mctx.fillRect(0, 0, 160, 224);
    mctx.fillStyle = accent;
    mctx.fillRect(0, 0, 160, 68);
    mctx.fillStyle = "#ffffff";
    mctx.font = "900 24px Georgia, serif";
    mctx.textAlign = "center";
    mctx.fillText(topTxt, 80, 34);
    mctx.font = "700 14px sans-serif";
    mctx.fillText(subTxt, 80, 56);
    // Tiny mini road lines on cover
    mctx.strokeStyle = accent;
    mctx.lineWidth = 4;
    mctx.beginPath();
    mctx.moveTo(20, 110);
    mctx.quadraticCurveTo(80, 145, 142, 105);
    mctx.moveTo(78, 82);
    mctx.lineTo(86, 204);
    mctx.stroke();

    const mTex = new THREE.CanvasTexture(mc);
    mTex.colorSpace = THREE.SRGBColorSpace;
    const coverMat = new THREE.MeshStandardMaterial({map: mTex, roughness: 0.74});
    const sideMat = new THREE.MeshStandardMaterial({color: "#efe6cf", roughness: 0.85});
    const card = new THREE.Mesh(
      rbox(0.095, 0.165, 0.016, 0.003),
      [sideMat, sideMat, sideMat, sideMat, coverMat, sideMat],
    );
    card.position.set(-0.105 + i * 0.105, 0.125, -0.02);
    card.rotation.x = -0.22;
    card.castShadow = true;
    g.add(card);
  });

  return g;
}

/** Sunlit 1950s storefront glass window + entrance door + hanging globe pendant lamps + framed "ROAD MAPS" sign! */
export function createShopStorefrontBackDetails(): THREE.Group {
  const g = new THREE.Group();
  const frameWhite = new THREE.MeshStandardMaterial({color: "#f2efe6", roughness: 0.45, metalness: 0.12});
  const metalTrim = new THREE.MeshStandardMaterial({color: "#9aa5ad", roughness: 0.32, metalness: 0.65});

  // Bright outdoor sunlit sky & treeline visible softly through storefront glass!
  const wc = document.createElement("canvas");
  wc.width = 512;
  wc.height = 512;
  const wctx = wc.getContext("2d")!;
  const sky = wctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#7abdf2");
  sky.addColorStop(0.55, "#c9e7fa");
  sky.addColorStop(0.76, "#e8f2dc");
  sky.addColorStop(1, "#c8baa4");
  wctx.fillStyle = sky;
  wctx.fillRect(0, 0, 512, 512);
  // Soft sunlit trees & distant shop silhouette outside the glass
  wctx.fillStyle = "#8cb888";
  wctx.beginPath();
  wctx.arc(110, 350, 95, 0, Math.PI * 2);
  wctx.arc(240, 368, 82, 0, Math.PI * 2);
  wctx.arc(420, 355, 92, 0, Math.PI * 2);
  wctx.fill();
  // Soft diagonal daylight window reflection streaks (signature Rick's Clips window polish!)
  wctx.fillStyle = "rgba(255, 255, 255, 0.36)";
  wctx.beginPath();
  wctx.moveTo(75, 0);
  wctx.lineTo(155, 0);
  wctx.lineTo(55, 512);
  wctx.lineTo(-25, 512);
  wctx.closePath();
  wctx.fill();
  wctx.beginPath();
  wctx.moveTo(210, 0);
  wctx.lineTo(255, 0);
  wctx.lineTo(155, 512);
  wctx.lineTo(110, 512);
  wctx.closePath();
  wctx.fill();

  const winTex = new THREE.CanvasTexture(wc);
  winTex.colorSpace = THREE.SRGBColorSpace;
  const glassMat = new THREE.MeshBasicMaterial({map: winTex});

  // 1. Wide sunlit storefront picture window on left-back wall
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.38), glassMat);
  winPane.position.set(-1.35, 1.88, -2.52);
  winPane.layers.set(NOINK);
  g.add(winPane);
  for (const [w, h, x, y] of [
    [1.84, 0.08, -1.35, 2.58],
    [1.86, 0.10, -1.35, 1.18],
    [0.08, 1.46, -2.23, 1.88],
    [0.08, 1.46, -0.47, 1.88],
    [0.05, 1.40, -1.35, 1.88],
  ] as const) {
    const m = new THREE.Mesh(rbox(w, h, 0.09, 0.01), frameWhite);
    m.position.set(x, y, -2.50);
    g.add(m);
  }

  // 2. Classic 1950s glass-pane shop entrance door on right-back wall (like 18_VKsamN3Fk4U_t09s.jpg!)
  const doorPane = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.98), glassMat);
  doorPane.position.set(1.52, 1.08, -2.52);
  doorPane.layers.set(NOINK);
  g.add(doorPane);
  for (const [w, h, x, y] of [
    [1.06, 0.09, 1.52, 2.12],
    [0.09, 2.16, 1.02, 1.08],
    [0.09, 2.16, 2.02, 1.08],
    [0.98, 0.07, 1.52, 1.02],
  ] as const) {
    const m = new THREE.Mesh(rbox(w, h, 0.09, 0.01), frameWhite);
    m.position.set(x, y, -2.50);
    g.add(m);
  }
  const pushBar = new THREE.Mesh(rbox(0.76, 0.045, 0.06, 0.01), metalTrim);
  pushBar.position.set(1.52, 1.02, -2.44);
  g.add(pushBar);

  // Small crisp red "OPEN" plaque hanging inside the window
  const oc = document.createElement("canvas");
  oc.width = 192;
  oc.height = 96;
  const octx = oc.getContext("2d")!;
  octx.fillStyle = "#c83228";
  octx.fillRect(0, 0, 192, 96);
  octx.strokeStyle = "#ffffff";
  octx.lineWidth = 7;
  octx.strokeRect(8, 8, 176, 80);
  octx.fillStyle = "#ffffff";
  octx.font = "900 44px sans-serif";
  octx.textAlign = "center";
  octx.textBaseline = "middle";
  octx.fillText("OPEN", 96, 50);
  const oTex = new THREE.CanvasTexture(oc);
  oTex.colorSpace = THREE.SRGBColorSpace;
  const openSign = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.02), new THREE.MeshStandardMaterial({map: oTex, roughness: 0.6}));
  openSign.position.set(-0.92, 1.72, -2.46);
  g.add(openSign);

  // 3. Clean framed vintage service-station plaque centered calmly between window & door!
  const pc = document.createElement("canvas");
  pc.width = 512;
  pc.height = 320;
  const pctx = pc.getContext("2d")!;
  pctx.fillStyle = "#faf3e0";
  pctx.fillRect(0, 0, 512, 320);
  pctx.strokeStyle = "#c83228";
  pctx.lineWidth = 14;
  pctx.strokeRect(18, 18, 476, 284);
  pctx.fillStyle = "#c83228";
  pctx.font = "900 68px Georgia, serif";
  pctx.textAlign = "center";
  pctx.fillText("ROAD MAPS", 256, 128);
  pctx.fillStyle = "#224466";
  pctx.font = "900 40px Georgia, serif";
  pctx.fillText("OFFICIAL • 25¢", 256, 206);
  pctx.fillStyle = "#5c685e";
  pctx.font = "700 22px sans-serif";
  pctx.fillText("NEW YORK & CATSKILLS", 256, 260);
  const pTex = new THREE.CanvasTexture(pc);
  pTex.colorSpace = THREE.SRGBColorSpace;
  const plaqueFrame = new THREE.Mesh(
    rbox(1.02, 0.66, 0.045, 0.01),
    stylizedWoodPlankMat({key: "shop_plaque_frame", palette: ["#6b4326", "#5c3920"], seamColor: "#301d10", repeat: [1, 1]}),
  );
  plaqueFrame.position.set(0.26, 2.02, -2.52);
  const plaqueArt = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.58), new THREE.MeshStandardMaterial({map: pTex, roughness: 0.78}));
  plaqueArt.position.set(0.26, 2.02, -2.494);
  plaqueArt.layers.set(NOINK);
  g.add(plaqueFrame, plaqueArt);

  // 4. Two signature Rick's Clips hanging white glass globe pendant lamps (from 18_VKsamN3Fk4U_t37s.jpg!)
  const stemMat = new THREE.MeshStandardMaterial({color: "#3d2e24", roughness: 0.5, metalness: 0.4});
  const globeMat = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    emissive: "#fff4d8",
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  for (const gx of [-0.72, 0.88]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.96, 8), stemMat);
    stem.position.set(gx, 2.94, -0.55);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), globeMat);
    globe.position.set(gx, 2.40, -0.55);
    g.add(stem, globe);
  }

  return g;
}

/**
 * Lived-in 1950s convenience-store back-counter credenza & shelf props (behind the clerk):
 * glass gumball jar, glass soda bottles, chrome coffee carafe & cups, and labeled vintage tins/boxes!
 */
export function createConvenienceBackCounter(): THREE.Group {
  const g = new THREE.Group();
  const cabWood = stylizedWoodPlankMat({
    key: "conv_cab_wood",
    palette: ["#8f5c34", "#80502c", "#9b663b"],
    seamColor: "#422714",
    repeat: [2, 1],
    roughness: 0.78,
  });
  const topMat = new THREE.MeshStandardMaterial({color: "#e8e3d4", roughness: 0.48, metalness: 0.05});
  const chrome = new THREE.MeshStandardMaterial({color: "#dce3ea", roughness: 0.22, metalness: 0.85});
  const redMetal = new THREE.MeshStandardMaterial({color: "#c8382c", roughness: 0.38, metalness: 0.22});

  // Waist-high oak back-counter cabinet + floating upper display ledge
  const cab = new THREE.Mesh(rbox(1.42, 0.92, 0.44, 0.018), cabWood);
  cab.position.set(0, 0.46, 0);
  cab.castShadow = true;
  cab.receiveShadow = true;
  g.add(cab);

  const cabTop = new THREE.Mesh(rbox(1.48, 0.045, 0.48, 0.01), topMat);
  cabTop.position.set(0, 0.94, 0);
  cabTop.receiveShadow = true;
  g.add(cabTop);

  // Floating mid-wall shelf tucked cleanly under the "ROAD MAPS" framed plaque (y = 1.44)
  const midShelf = new THREE.Mesh(rbox(1.32, 0.042, 0.24, 0.008), cabWood);
  midShelf.position.set(0, 1.42, -0.10);
  midShelf.castShadow = true;
  midShelf.receiveShadow = true;
  g.add(midShelf);

  // 1. Retro glass gumball dispenser on left side of back counter (crimson base + clear dome + colorful gumballs!)
  const gumBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.14, 14), redMetal);
  gumBase.position.set(-0.50, 1.03, 0.04);
  const gumDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 14, 12),
    new THREE.MeshPhysicalMaterial({color: "#eef8ff", roughness: 0.1, transparent: true, opacity: 0.36, depthWrite: false}),
  );
  gumDome.position.set(-0.50, 1.18, 0.04);
  const gumCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.024, 12), chrome);
  gumCap.position.set(-0.50, 1.28, 0.04);
  g.add(gumBase, gumDome, gumCap);
  const gumCols = ["#e8483c", "#f5c842", "#47a86b", "#4c8ee0", "#f285a0"];
  for (let i = 0; i < 12; i++) {
    const a = i * 2.1;
    const r = (i % 3) * 0.025 + 0.015;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.020, 8, 6),
      new THREE.MeshStandardMaterial({color: gumCols[i % gumCols.length], roughness: 0.35}),
    );
    ball.position.set(-0.50 + Math.cos(a) * r, 1.13 + Math.floor(i / 4) * 0.032, 0.04 + Math.sin(a) * r);
    ball.layers.set(NOINK);
    g.add(ball);
  }

  // 2. Vintage chrome coffee warmer + glass carafe + neat stack of diner mugs on right side of back counter
  const warmer = new THREE.Mesh(rbox(0.22, 0.045, 0.22, 0.008), new THREE.MeshStandardMaterial({color: "#2b2f36", roughness: 0.5}));
  warmer.position.set(0.46, 0.985, 0.02);
  const coffee = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.082, 0.14, 14),
    new THREE.MeshStandardMaterial({color: "#3d2214", roughness: 0.25, metalness: 0.1}),
  );
  coffee.position.set(0.46, 1.08, 0.02);
  const carafeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.05, 14), chrome);
  carafeTop.position.set(0.46, 1.175, 0.02);
  g.add(warmer, coffee, carafeTop);
  const mugMat = new THREE.MeshStandardMaterial({color: "#faf5e6", roughness: 0.45});
  for (let m = 0; m < 2; m++) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.035, 0.075, 12), mugMat);
    mug.position.set(0.24, 1.00 + m * 0.076, 0.06);
    g.add(mug);
  }

  // 3. Glass soda bottles (emerald & amber glass with red/cream neck labels) on the mid-wall shelf!
  const bottleColors = ["#2e7d47", "#2e7d47", "#9e5322", "#9e5322", "#2e7d47"];
  bottleColors.forEach((col, i) => {
    const bx = -0.52 + i * 0.085;
    const bMat = new THREE.MeshStandardMaterial({color: col, roughness: 0.22, metalness: 0.12});
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.14, 10), bMat);
    body.position.set(bx, 1.51, -0.08);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 0.075, 10), bMat);
    neck.position.set(bx, 1.615, -0.08);
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0305, 0.0305, 0.048, 10),
      new THREE.MeshStandardMaterial({color: i % 2 === 0 ? "#d93c2e" : "#f7ecd2", roughness: 0.65}),
    );
    label.position.set(bx, 1.515, -0.08);
    label.layers.set(NOINK);
    g.add(body, neck, label);
  });

  // 4. Labeled vintage service-station tins & snack boxes ("OIL", "MINTS", "SODA", "CHIPS") on right half of mid-shelf!
  const makeLabelTex = (bg: string, stripe: string, text: string, txtCol = "#ffffff") => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = stripe;
    ctx.fillRect(0, 38, 128, 52);
    ctx.fillStyle = txtCol;
    ctx.font = "900 30px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 64, 65);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // Classic cylindrical vintage snack/coffee tins
  const tinSpecs: [number, string, string, string, string][] = [
    [0.06, "#c9382b", "#faf2dc", "SODA", "#241d1a"],
    [0.21, "#2a5d8a", "#f2c84b", "OIL", "#1f242c"],
    [0.36, "#3a7d56", "#faf2dc", "TEA", "#1d3828"],
  ];
  for (const [tx, bg, st, txt, tc] of tinSpecs) {
    const tin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.16, 14),
      new THREE.MeshStandardMaterial({map: makeLabelTex(bg, st, txt, tc), roughness: 0.42, metalness: 0.25}),
    );
    tin.position.set(tx, 1.52, -0.08);
    tin.rotation.y = -Math.PI / 2;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.015, 14), chrome);
    lid.position.set(tx, 1.605, -0.08);
    g.add(tin, lid);
  }

  // Crisp snack box on far right of shelf
  const boxTex = makeLabelTex("#e6a235", "#c83228", "SNACKS", "#fff8e8");
  const snackBox = new THREE.Mesh(
    rbox(0.14, 0.20, 0.09, 0.006),
    new THREE.MeshStandardMaterial({map: boxTex, roughness: 0.72}),
  );
  snackBox.position.set(0.54, 1.54, -0.08);
  snackBox.rotation.y = -0.15;
  g.add(snackBox);

  // Small neat wooden gum/mint box on center of back counter
  const gumBox = new THREE.Mesh(
    rbox(0.24, 0.09, 0.16, 0.008),
    new THREE.MeshStandardMaterial({map: makeLabelTex("#367367", "#f5e8cc", "GUM 5¢", "#1f3d36"), roughness: 0.68}),
  );
  gumBox.position.set(-0.12, 1.01, 0.04);
  gumBox.rotation.y = 0.08;
  g.add(gumBox);

  return g;
}

/**
 * Layered 2D illustrated streetscape backdrop planes (NOINK) placed at staggered Z-depths
 * behind the corner newsstand so push-in camera moves produce crisp Rick's Clips parallax!
 */
export function createLayered2DCityBackdrop(): THREE.Group {
  const g = new THREE.Group();

  // --- LAYER 1 (z = -5.4): Midground illustrated 1930s brick storefronts flanking left & right ---
  const c1 = document.createElement("canvas");
  c1.width = 1600;
  c1.height = 900;
  const ctx1 = c1.getContext("2d")!;
  ctx1.clearRect(0, 0, 1600, 900);

  const drawTownBuilding = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    wallCol: string,
    roofCol: string,
    shutterCol: string,
  ) => {
    // Wall + dark hand-drawn outline
    ctx.fillStyle = wallCol;
    ctx.strokeStyle = "#2d2220";
    ctx.lineWidth = 7;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    // Subtle stone base
    ctx.fillStyle = "#9aa0a6";
    ctx.fillRect(x, y + h - 46, w, 46);
    ctx.strokeRect(x, y + h - 46, w, 46);

    // Pitched shingle roof
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 24, y + 6);
    ctx.lineTo(x + 36, y - 135);
    ctx.lineTo(x + w - 36, y - 135);
    ctx.lineTo(x + w + 24, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle roof shingle rows
    ctx.strokeStyle = "rgba(45, 26, 20, 0.25)";
    ctx.lineWidth = 3;
    for (let ry = y - 108; ry < y; ry += 26) {
      ctx.beginPath();
      ctx.moveTo(x + 12, ry);
      ctx.lineTo(x + w - 12, ry);
      ctx.stroke();
    }

    // Crisp illustrated windows with shutters & flower boxes
    ctx.strokeStyle = "#2d2220";
    ctx.lineWidth = 5;
    const cols = Math.max(2, Math.floor(w / 145));
    const padX = (w - cols * 92) / (cols + 1);
    for (let row = 0; row < 2; row++) {
      const wy = y + 58 + row * 170;
      if (wy + 100 > y + h - 55) continue;
      for (let col = 0; col < cols; col++) {
        const wx = x + padX + col * (92 + padX);
        // Shutters
        ctx.fillStyle = shutterCol;
        ctx.fillRect(wx - 22, wy, 22, 92);
        ctx.strokeRect(wx - 22, wy, 22, 92);
        ctx.fillRect(wx + 92, wy, 22, 92);
        ctx.strokeRect(wx + 92, wy, 22, 92);
        // Blue-tinted window glass + cross panes
        const wg = ctx.createLinearGradient(wx, wy, wx + 92, wy + 92);
        wg.addColorStop(0, "#b8e0fa");
        wg.addColorStop(1, "#6b9ec2");
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, 92, 92);
        ctx.strokeRect(wx, wy, 92, 92);
        ctx.beginPath();
        ctx.moveTo(wx + 46, wy);
        ctx.lineTo(wx + 46, wy + 92);
        ctx.moveTo(wx, wy + 46);
        ctx.lineTo(wx + 92, wy + 46);
        ctx.stroke();
        // Flower box on lower windows
        if (row === 1) {
          ctx.fillStyle = "#8a5632";
          ctx.fillRect(wx - 10, wy + 88, 112, 22);
          ctx.strokeRect(wx - 10, wy + 88, 112, 22);
          for (let f = 0; f < 5; f++) {
            ctx.fillStyle = f % 2 === 0 ? "#e85d52" : "#f7d45e";
            ctx.beginPath();
            ctx.arc(wx + 6 + f * 20, wy + 85, 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  };

  // Left cream-and-terracotta town shop + Right warm sandstone storefront (open sky gap in upper center!)
  drawTownBuilding(ctx1, 30, 380, 470, 515, "#f5ead6", "#c26c48", "#2d6e52");
  drawTownBuilding(ctx1, 515, 445, 340, 450, "#e8d8be", "#a8563a", "#385b7c");
  drawTownBuilding(ctx1, 1080, 415, 480, 480, "#f2e5ce", "#b86442", "#2e6b50");

  // Lush peeking green park tree behind the gap between buildings
  ctx1.fillStyle = "#4c8a44";
  ctx1.strokeStyle = "#263822";
  ctx1.lineWidth = 6;
  ctx1.beginPath();
  ctx1.arc(955, 585, 115, 0, Math.PI * 2);
  ctx1.arc(1035, 625, 88, 0, Math.PI * 2);
  ctx1.fill();
  ctx1.stroke();

  const tex1 = new THREE.CanvasTexture(c1);
  tex1.colorSpace = THREE.SRGBColorSpace;
  tex1.anisotropy = 4;
  const layer1 = new THREE.Mesh(
    new THREE.PlaneGeometry(13.5, 7.6),
    new THREE.MeshBasicMaterial({map: tex1, transparent: true, alphaTest: 0.08}),
  );
  layer1.position.set(0, 3.65, -5.4);
  layer1.layers.set(NOINK);
  g.add(layer1);

  // --- LAYER 2 (z = -12.8): Soft distant clocktower spire, atmospheric skyline & puffy white storybook clouds ---
  const c2 = document.createElement("canvas");
  c2.width = 1600;
  c2.height = 900;
  const ctx2 = c2.getContext("2d")!;
  ctx2.clearRect(0, 0, 1600, 900);

  // Puffy white Rick's Clips storybook cloud bank across the upper sky
  ctx2.fillStyle = "rgba(255, 255, 255, 0.94)";
  for (const [cx, cy, r] of [
    [180, 145, 110],
    [320, 120, 130],
    [470, 155, 105],
    [760, 110, 135],
    [930, 135, 125],
    [1120, 115, 140],
    [1310, 145, 115],
    [1460, 130, 110],
  ]) {
    ctx2.beginPath();
    ctx2.arc(cx, cy, r, 0, Math.PI * 2);
    ctx2.fill();
  }

  // Soft distant atmospheric city roofs + charming church/clocktower steeple rising on right!
  ctx2.fillStyle = "#8eb0cc";
  for (const [bx, bw, bh] of [
    [40, 220, 320],
    [290, 190, 380],
    [520, 250, 300],
    [820, 190, 360],
    [1260, 280, 340],
  ]) {
    ctx2.fillRect(bx, 900 - bh, bw, bh);
  }
  // Distant limestone clocktower / town hall steeple
  ctx2.fillStyle = "#d9d4c7";
  ctx2.strokeStyle = "#5f6e7d";
  ctx2.lineWidth = 5;
  ctx2.fillRect(1020, 415, 128, 485);
  ctx2.strokeRect(1020, 415, 128, 485);
  ctx2.fillStyle = "#62778e";
  ctx2.beginPath();
  ctx2.moveTo(1004, 415);
  ctx2.lineTo(1084, 215);
  ctx2.lineTo(1164, 415);
  ctx2.closePath();
  ctx2.fill();
  ctx2.stroke();
  // Clock face on tower
  ctx2.fillStyle = "#fff8e8";
  ctx2.beginPath();
  ctx2.arc(1084, 488, 34, 0, Math.PI * 2);
  ctx2.fill();
  ctx2.stroke();

  const tex2 = new THREE.CanvasTexture(c2);
  tex2.colorSpace = THREE.SRGBColorSpace;
  tex2.anisotropy = 4;
  const layer2 = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 13.5),
    new THREE.MeshBasicMaterial({map: tex2, transparent: true, alphaTest: 0.05}),
  );
  layer2.position.set(0, 6.2, -12.8);
  layer2.layers.set(NOINK);
  g.add(layer2);

  return g;
}

/** Framed vintage New York cartography wall chart. */
export function createWallMapChart(width = 1.65, height = 1.15, title = "NEW YORK STATE", style: "1930s" | "1950s" = "1930s"): THREE.Group {
  // 2x Retina canvas (2048x1360) so optical magnifying-glass zoom stays razor-sharp!
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1360;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  const is30s = style === "1930s";
  ctx.fillStyle = is30s ? "#f1e3c4" : "#e3eef0";
  ctx.fillRect(0, 0, 1024, 680);

  ctx.strokeStyle = is30s ? "rgba(110, 86, 56, 0.18)" : "rgba(42, 86, 112, 0.18)";
  ctx.lineWidth = 2;
  for (let gx = 80; gx < 960; gx += 88) {
    ctx.beginPath();
    ctx.moveTo(gx, 32);
    ctx.lineTo(gx, 648);
    ctx.stroke();
  }
  for (let gy = 80; gy < 620; gy += 84) {
    ctx.beginPath();
    ctx.moveTo(32, gy);
    ctx.lineTo(992, gy);
    ctx.stroke();
  }

  ctx.strokeStyle = is30s ? "#523a25" : "#1f4258";
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 976, 632);
  ctx.lineWidth = 3;
  ctx.strokeRect(38, 38, 948, 604);

  ctx.fillStyle = is30s ? "#d7dfba" : "#d0e6c9";
  ctx.strokeStyle = is30s ? "#4f5e42" : "#2c5a4a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(140, 470);
  ctx.lineTo(185, 335);
  ctx.lineTo(320, 295);
  ctx.lineTo(485, 190);
  ctx.lineTo(685, 132);
  ctx.lineTo(745, 275);
  ctx.lineTo(765, 445);
  ctx.lineTo(860, 540);
  ctx.lineTo(735, 565);
  ctx.lineTo(620, 495);
  ctx.lineTo(265, 495);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = is30s ? "#639ab5" : "#448ec0";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(690, 175);
  ctx.bezierCurveTo(680, 295, 710, 415, 735, 545);
  ctx.moveTo(360, 395);
  ctx.bezierCurveTo(495, 365, 595, 420, 715, 385);
  ctx.stroke();

  ctx.strokeStyle = is30s ? "#b83e2d" : "#c64231";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(210, 425);
  ctx.quadraticCurveTo(465, 355, 720, 475);
  ctx.moveTo(340, 310);
  ctx.lineTo(705, 335);
  ctx.moveTo(580, 175);
  ctx.lineTo(645, 485);
  ctx.moveTo(455, 250);
  ctx.lineTo(540, 465);
  ctx.stroke();

  ctx.strokeStyle = is30s ? "#46657c" : "#1f5b82";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(255, 355);
  ctx.lineTo(695, 255);
  ctx.moveTo(410, 455);
  ctx.lineTo(665, 315);
  ctx.stroke();

  ctx.fillStyle = "#24201c";
  ctx.font = "700 20px Georgia, serif";
  ctx.textAlign = "center";
  for (const [nm, tx, ty] of [
    ["ALBANY", 695, 312],
    ["SYRACUSE", 470, 318],
    ["BUFFALO", 232, 388],
    ["CATSKILLS", 592, 384],
    ["NEW YORK", 752, 535],
  ] as const) {
    ctx.beginPath();
    ctx.arc(tx, ty - 18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText(nm, tx, ty + 4);
  }

  // Tiny crimson fake-town dot ("AGLOE") inked in the blank Catskills gap on the 1930s wall survey map!
  if (is30s) {
    ctx.strokeStyle = "rgba(184, 62, 45, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(548, 424);
    ctx.lineTo(632, 424);
    ctx.moveTo(590, 404);
    ctx.lineTo(590, 444);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(590, 424, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c83222";
    ctx.beginPath();
    ctx.arc(590, 424, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#b82e20";
    ctx.font = "900 16px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("AGLOE", 590, 446);
  }

  ctx.save();
  ctx.translate(902, 130);
  ctx.strokeStyle = is30s ? "#4d3826" : "#1f4258";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = is30s ? "#b83e2d" : "#1f4258";
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, -10);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = is30s ? "#6b3828" : "#1b435c";
  ctx.beginPath();
  ctx.roundRect(232, 52, 560, 88, 10);
  ctx.fill();
  ctx.strokeStyle = "#f7eed8";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#fff8e8";
  ctx.font = "900 34px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(title, 512, 92);
  ctx.font = "700 18px sans-serif";
  ctx.fillStyle = is30s ? "#f6d7a8" : "#bce2f5";
  ctx.fillText(is30s ? "GENERAL DRAFTING SURVEY DIVISION" : "OFFICIAL HIGHWAY ATLAS • 1950s", 512, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const g = new THREE.Group();
  const frameMat = stylizedWoodPlankMat({
    key: "frame_walnut",
    palette: ["#5a3824", "#4f301e", "#66402a"],
    seamColor: "#2d1a10",
    repeat: [2, 2],
    roughness: 0.62,
  });
  const frame = new THREE.Mesh(rbox(width + 0.1, height + 0.1, 0.055, 0.012), frameMat);
  frame.castShadow = true;
  frame.receiveShadow = true;
  g.add(frame);

  const chart = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({map: tex, roughness: 0.82, metalness: 0}),
  );
  chart.position.z = 0.03;
  g.add(chart);
  g.userData.canvas = canvas;
  g.userData.width = width;
  g.userData.height = height;
  return g;
}

/** Weathered timber crossroads signpost for Catskills dirt intersection. */
export function createCrossroadsSignpost(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = stylizedWoodPlankMat({
    key: "post_cedar",
    palette: ["#8a6849", "#7b5c40", "#957251"],
    seamColor: "#3f2b1c",
    repeat: [1, 3],
    roughness: 0.88,
  });

  const post = new THREE.Mesh(rbox(0.14, 2.55, 0.14, 0.02), woodMat);
  post.position.y = 1.275;
  post.castShadow = true;
  post.receiveShadow = true;
  g.add(post);

  const makeBlade = (label: string, rotY: number, y: number, len = 0.92) => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#f2ead6";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#2d2822";
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = "#1c1c20";
    ctx.font = label.length > 10 ? "900 42px sans-serif" : "900 54px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 256, 66);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;

    const blade = new THREE.Group();
    blade.position.y = y;
    blade.rotation.y = rotY;
    const board = new THREE.Mesh(rbox(len, 0.22, 0.036, 0.008), woodMat);
    board.position.x = len * 0.42;
    board.castShadow = true;
    blade.add(board);

    const faceMat = new THREE.MeshStandardMaterial({map: t, roughness: 0.78, metalness: 0});
    const front = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.04, 0.18), faceMat);
    front.position.set(len * 0.42, 0, 0.02);
    blade.add(front);

    const back = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.04, 0.18), faceMat);
    back.rotation.y = Math.PI;
    back.position.set(len * 0.42, 0, -0.02);
    blade.add(back);

    g.add(blade);
  };

  makeBlade("RT. 206", 0.12, 2.26, 0.82);
  makeBlade("MORTON HILL RD", -1.42, 1.98, 1.05);
  return g;
}

/** Showstopper hero signboard & timber porch front for the Agloe General Store. */
export function createAgloeStorePorchAndSign(): {porch: THREE.Group; heroSign: THREE.Group} {
  const porch = new THREE.Group();
  const deckMat = stylizedWoodPlankMat({
    key: "porch_deck",
    palette: ["#a9774d", "#9c6c45", "#b58256", "#91623d"],
    seamColor: "#462c1a",
    repeat: [5, 2],
    roughness: 0.8,
  });
  const beamMat = stylizedWoodPlankMat({
    key: "porch_beam",
    palette: ["#6d472c", "#603d25", "#774e31"],
    seamColor: "#331e11",
    repeat: [2, 3],
    roughness: 0.82,
  });
  const roofMat = stylizedWoodPlankMat({
    key: "porch_roof",
    palette: ["#4d6e58", "#44624e", "#557861"],
    seamColor: "#253b2d",
    repeat: [6, 2],
    roughness: 0.86,
  });

  const deck = new THREE.Mesh(rbox(6.6, 0.28, 2.35, 0.03), deckMat);
  deck.position.set(0, 0.14, 0.95);
  deck.castShadow = true;
  deck.receiveShadow = true;
  porch.add(deck);

  const step = new THREE.Mesh(rbox(2.4, 0.14, 0.46, 0.02), deckMat);
  step.position.set(0, 0.07, 2.32);
  step.castShadow = true;
  step.receiveShadow = true;
  porch.add(step);

  for (const px of [-3.0, -1.15, 1.15, 3.0]) {
    const col = new THREE.Mesh(rbox(0.18, 2.85, 0.18, 0.025), beamMat);
    col.position.set(px, 1.70, 1.98);
    col.castShadow = true;
    col.receiveShadow = true;
    porch.add(col);
  }

  for (const [rx, rw] of [
    [-2.08, 1.82],
    [2.08, 1.82],
  ] as const) {
    const topRail = new THREE.Mesh(rbox(rw, 0.10, 0.12, 0.02), beamMat);
    topRail.position.set(rx, 1.14, 1.98);
    topRail.castShadow = true;
    topRail.receiveShadow = true;
    porch.add(topRail);
    const botRail = new THREE.Mesh(rbox(rw, 0.08, 0.10, 0.015), beamMat);
    botRail.position.set(rx, 0.42, 1.98);
    botRail.castShadow = true;
    botRail.receiveShadow = true;
    porch.add(botRail);
    for (let b = -0.7; b <= 0.71; b += 0.35) {
      const bal = new THREE.Mesh(rbox(0.06, 0.68, 0.06, 0.01), beamMat);
      bal.position.set(rx + b, 0.78, 1.98);
      bal.castShadow = true;
      bal.receiveShadow = true;
      porch.add(bal);
    }
  }

  const header = new THREE.Mesh(rbox(6.7, 0.24, 0.24, 0.025), beamMat);
  header.position.set(0, 3.12, 1.98);
  header.castShadow = true;
  header.receiveShadow = true;
  porch.add(header);

  const roof = new THREE.Mesh(rbox(7.0, 0.16, 2.65, 0.025), roofMat);
  roof.position.set(0, 3.52, 0.92);
  roof.rotation.x = 0.24;
  roof.castShadow = true;
  roof.receiveShadow = true;
  porch.add(roof);

  const heroSign = new THREE.Group();
  heroSign.position.set(0, 4.18, 2.08);
  const signW = 5.35;
  const signH = 1.56;

  const sc = document.createElement("canvas");
  sc.width = 1536;
  sc.height = 448;
  const sctx = sc.getContext("2d")!;

  sctx.fillStyle = "#f7eed6";
  sctx.fillRect(0, 0, sc.width, sc.height);
  for (let py = 0; py < sc.height; py += 90) {
    sctx.fillStyle = "rgba(85, 58, 34, 0.09)";
    sctx.fillRect(0, py, sc.width, 4);
  }
  sctx.strokeStyle = "#1f4736";
  sctx.lineWidth = 24;
  sctx.strokeRect(20, 20, sc.width - 40, sc.height - 40);
  sctx.strokeStyle = "#b87f2e";
  sctx.lineWidth = 6;
  sctx.strokeRect(44, 44, sc.width - 88, sc.height - 88);

  sctx.fillStyle = "#b87f2e";
  for (const [cx, cy] of [
    [92, 92],
    [sc.width - 92, 92],
    [92, sc.height - 92],
    [sc.width - 92, sc.height - 92],
  ]) {
    sctx.beginPath();
    sctx.arc(cx, cy, 12, 0, Math.PI * 2);
    sctx.fill();
  }

  sctx.textAlign = "center";
  sctx.textBaseline = "middle";
  sctx.fillStyle = "#9e1f1c";
  sctx.font = "900 176px Georgia, serif";
  sctx.fillText("AGLOE", sc.width / 2, 168);

  sctx.fillStyle = "#1a3c2f";
  sctx.font = "900 94px Georgia, serif";
  sctx.fillText("GENERAL STORE", sc.width / 2, 322);

  sctx.fillStyle = "#6c4d2e";
  sctx.font = "700 28px sans-serif";
  sctx.fillText("CATSKILL CORNERS  •  DELAWARE COUNTY, N.Y.", sc.width / 2, 388);

  const signTex = new THREE.CanvasTexture(sc);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = 8;

  const signFrameMat = stylizedWoodPlankMat({
    key: "sign_green",
    palette: ["#254d3b", "#1e4131", "#2c5743"],
    seamColor: "#12291f",
    repeat: [3, 1],
    roughness: 0.72,
  });
  const signBack = new THREE.Mesh(rbox(signW + 0.18, signH + 0.18, 0.14, 0.025), signFrameMat);
  signBack.castShadow = true;
  signBack.receiveShadow = true;
  heroSign.add(signBack);

  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(signW, signH),
    new THREE.MeshStandardMaterial({map: signTex, roughness: 0.62, metalness: 0.02, envMapIntensity: 0.35}),
  );
  signFace.position.z = 0.075;
  heroSign.add(signFace);

  const ironMat = new THREE.MeshStandardMaterial({color: "#2b2b33", roughness: 0.45, metalness: 0.75});
  for (const bx of [-1.85, 1.85]) {
    const brace = new THREE.Mesh(rbox(0.08, 0.62, 0.12, 0.01), ironMat);
    brace.position.set(bx, -0.96, -0.04);
    heroSign.add(brace);
  }

  const oc = document.createElement("canvas");
  oc.width = 256;
  oc.height = 128;
  const octx = oc.getContext("2d")!;
  octx.fillStyle = "#b02620";
  octx.fillRect(0, 0, 256, 128);
  octx.strokeStyle = "#f7eed6";
  octx.lineWidth = 10;
  octx.strokeRect(10, 10, 236, 108);
  octx.fillStyle = "#fff8e8";
  octx.font = "900 66px sans-serif";
  octx.textAlign = "center";
  octx.textBaseline = "middle";
  octx.fillText("OPEN", 128, 68);
  const openTex = new THREE.CanvasTexture(oc);
  openTex.colorSpace = THREE.SRGBColorSpace;
  const openPlaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.30, 0.03),
    new THREE.MeshStandardMaterial({map: openTex, roughness: 0.65, metalness: 0}),
  );
  openPlaque.position.set(1.95, 2.52, 1.98);
  openPlaque.castShadow = true;
  porch.add(openPlaque);

  porch.add(heroSign);
  return {porch, heroSign};
}

// =========================================================================
// RICK'S CLIPS OUTDOOR CATSKILLS NATURE KIT V3:
// - Sculpted rolling 3D Catskills hillsides (flat at crossroads/road/store lot)
// - Hand-inked leafy hero trees (branching trunks + alpha-cutout leaf clusters, 31_t03s style!)
// - Wooded hillside treeline clusters crowning the rolling hills (23_t11s style!)
// - Warm continuous golden-ochre dirt road with smooth twin tire ruts (23_t26s style!)
// - Hand-drawn grass-blade tufts, wildflowers & smooth mossy meadow stones (17_t02s style!)
// =========================================================================

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/**
 * Deterministic terrain elevation (local to Catskills group):
 * - Flat y = 0 across the entire crossroads, dirt roads, car drive-up lane, and General Store lot
 * - Smoothly rises into rolling sunlit green Catskills hills behind z < -11 and on both flanks!
 */
export function catskillsTerrainHeight(x: number, z: number): number {
  // Keep both dirt roads cleanly flat so road planes & driving cars never clip!
  const ewRoadDist = Math.abs(z - 2.6);
  const nsRoadDist = Math.abs(x + 4.2);
  const roadClear = smoothstep(3.2, 8.5, ewRoadDist) * smoothstep(3.0, 8.0, nsRoadDist);

  // Keep the crossroads + general store lot flat (x in [-13..+15], z in [-10..+9])
  const lotDx = Math.max(0, Math.abs(x - 1.5) - 13.5);
  const lotDz = Math.max(0, z < 0 ? Math.max(0, -z - 9.8) : Math.max(0, z - 8.5));
  const lotDist = Math.hypot(lotDx, lotDz);
  const lotClear = smoothstep(0.0, 14.0, lotDist);

  // Sweeping background hill rise behind the crossroads (z < -10) + gentle flank hills
  const backRise = smoothstep(-9.5, -42.0, z) * 9.5;
  const sideRise = smoothstep(14.0, 56.0, Math.abs(x - 1.0)) * 5.8;
  const undulation =
    2.4 * Math.sin(x * 0.085 + 0.5) * Math.cos(z * 0.065) +
    1.6 * Math.sin(x * 0.042 - z * 0.055 + 1.2) +
    0.85 * Math.cos(x * 0.14 + z * 0.11);

  return Math.max(0, (backRise + sideRise + undulation + 1.6) * roadClear * lotClear);
}

/** Sculpted rolling sunlit Catskills terrain with painterly meadow grass & vertex elevation shading! */
export function createRollingCatskillsTerrain(): THREE.Mesh {
  const size = 160;
  const segs = 96;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const lowCol = new THREE.Color("#6f9e48");
  const midCol = new THREE.Color("#7cb04f");
  const hillCol = new THREE.Color("#5c8d45");
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = catskillsTerrainHeight(x, z);
    pos.setY(i, y);

    const hT = clamp01(y / 10.0);
    const patch = 0.5 + 0.5 * Math.sin(x * 0.16 + 0.4) * Math.cos(z * 0.14 - 0.3);
    tmpCol.copy(lowCol).lerp(midCol, patch * 0.65).lerp(hillCol, hT * 0.55);
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  // Soft painterly illustrated meadow grass texture (warm sunlit blades, ZERO harsh tiling!)
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 512, 512);

  const rand = seededRand(4419);
  for (let i = 0; i < 160; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 18 + rand() * 38;
    const gr = ctx.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, rand() > 0.45 ? "rgba(255, 252, 224, 0.20)" : "rgba(42, 74, 34, 0.14)");
    gr.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tiny subtle illustrated grass strokes
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 360; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.strokeStyle = rand() > 0.5 ? "rgba(248, 255, 212, 0.24)" : "rgba(38, 72, 30, 0.22)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 6, y - 5 - rand() * 6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0,
    envMapIntensity: 0.18,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  markNoInk(mesh);
  return mesh;
}

const LEAF_CLUSTER_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

/**
 * Hand-inked botanical leaf-cluster Canvas2D sprite (directly modeled after Rick's 31_uRkLhDrKQeU_t03s.jpg!):
 * draws 55+ individual pointed leaves with crisp dark-ink contours, sunlit top highlights & leaf veins.
 */
function makeHandInkedLeafClusterTex(
  key: string,
  baseCol: string,
  sunCol: string,
  shadowCol: string,
  seed: number,
): THREE.CanvasTexture {
  const hit = LEAF_CLUSTER_TEX_CACHE.get(key);
  if (hit) return hit;

  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 512, 512);

  const rand = seededRand(seed);

  // Subtle dark woody branch twigs inside the cluster
  ctx.strokeStyle = "#4d3523";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (let t = 0; t < 4; t++) {
    const a = (t / 4) * Math.PI * 2 + rand() * 0.5;
    ctx.beginPath();
    ctx.moveTo(256, 265);
    ctx.quadraticCurveTo(
      256 + Math.cos(a) * 70,
      256 + Math.sin(a) * 70,
      256 + Math.cos(a) * 145,
      256 + Math.sin(a) * 145,
    );
    ctx.stroke();
  }

  const drawLeaf = (cx: number, cy: number, ang: number, len: number, wid: number, fill: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
    ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = "#1c2b18";
    ctx.stroke();

    // Crisp hand-drawn center vein
    ctx.beginPath();
    ctx.moveTo(len * 0.12, 0);
    ctx.lineTo(len * 0.82, 0);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(28, 43, 24, 0.42)";
    ctx.stroke();
    ctx.restore();
  };

  // Back shadow leaves (fuller outer silhouette)
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const dist = 50 + rand() * 115;
    const lx = 256 + Math.cos(a) * dist;
    const ly = 256 + Math.sin(a) * dist * 0.92;
    drawLeaf(lx, ly, a + (rand() - 0.5) * 0.7, 54 + rand() * 26, 22 + rand() * 9, shadowCol);
  }
  // Mid-tone body leaves
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const dist = 22 + rand() * 118;
    const lx = 256 + Math.cos(a) * dist;
    const ly = 252 + Math.sin(a) * dist * 0.9;
    drawLeaf(lx, ly, a + (rand() - 0.5) * 0.65, 50 + rand() * 24, 20 + rand() * 8, baseCol);
  }
  // Upper sunlit highlight leaves (top-left sunlight bias!)
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const dist = rand() * 110;
    const lx = 244 + Math.cos(a) * dist;
    const ly = 224 + Math.sin(a) * dist * 0.82;
    drawLeaf(lx, ly, a + (rand() - 0.5) * 0.8, 46 + rand() * 22, 18 + rand() * 7, sunCol);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  LEAF_CLUSTER_TEX_CACHE.set(key, tex);
  return tex;
}

const LEAFY_TREE_PALETTES: readonly [string, string, string, string][] = [
  ["maple", "#4e8a3c", "#86c454", "#2e5c27"], // Sunlit Catskills summer maple
  ["oak", "#5c8c38", "#a8cf59", "#365c23"], // Warm sunlit oak
  ["beech", "#3f7a44", "#70b05e", "#244d2a"], // Deep lush woodland beech
  ["birch", "#838838", "#d2be56", "#4f5422"], // Golden-olive Catskills birch
];

/**
 * Rick's Clips hand-inked leafy hero tree (inspired by 31_uRkLhDrKQeU_t03s.jpg):
 * tapered branching trunk with warm bark + layered alpha-cutout hand-drawn botanical leaf clusters
 * casting real dappled leaf shadows! ZERO balloon spheres & ZERO sharp cone triangles!
 */
let VERTICAL_BARK_MAT: THREE.MeshStandardMaterial | null = null;
function makeVerticalBarkMat(): THREE.MeshStandardMaterial {
  if (VERTICAL_BARK_MAT) return VERTICAL_BARK_MAT;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  // Smooth warm sunlit bark gradient (matching Rick's 31_uRkLhDrKQeU_t03s.jpg — ZERO horizontal plank lines!)
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, "#6b4b34");
  grad.addColorStop(0.35, "#9c7554");
  grad.addColorStop(0.68, "#825d42");
  grad.addColorStop(1.0, "#5c3f2b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  const rand = seededRand(3103);
  ctx.lineCap = "round";
  for (let i = 0; i < 42; i++) {
    const x = rand() * 256;
    const y0 = rand() * 440;
    const len = 60 + rand() * 140;
    ctx.strokeStyle = rand() > 0.45 ? "rgba(56, 35, 22, 0.34)" : "rgba(210, 174, 134, 0.22)";
    ctx.lineWidth = 2 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 10, y0 + len * 0.5, x + (rand() - 0.5) * 8, y0 + len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  VERTICAL_BARK_MAT = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.90,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  return VERTICAL_BARK_MAT;
}

export function addHandInkedLeafyTree(
  parent: THREE.Object3D,
  opts: {
    at: [number, number, number];
    height: number;
    seed: number;
    paletteIdx?: number;
    castShadow?: boolean;
  },
): THREE.Group {
  const {at, height, seed, paletteIdx, castShadow = true} = opts;
  const rand = seededRand(seed * 7919 + 41);
  const g = new THREE.Group();
  const baseY = at[1] - 0.24; // Sink root firmly into hillside so trunk never floats!
  g.position.set(at[0], baseY, at[2]);

  const barkMat = makeVerticalBarkMat();

  // Graceful tapered organic main trunk with smooth vertical bark (matching 31_t03s.jpg!)
  const trunkH = height * (0.46 + rand() * 0.08);
  const trunkBotR = height * 0.036;
  const trunkTopR = height * 0.020;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(trunkTopR, trunkBotR, trunkH, 10), barkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
  trunk.castShadow = castShadow;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 3-4 spreading organic limbs reaching up into the leafy crown
  const limbTips: THREE.Vector3[] = [new THREE.Vector3(0, trunkH * 1.18, 0)];
  const limbCount = 3 + (seed % 2);
  for (let b = 0; b < limbCount; b++) {
    const ba = (b / limbCount) * Math.PI * 2 + rand() * 0.65;
    const reach = height * (0.18 + rand() * 0.09);
    const tipY = trunkH * (1.06 + rand() * 0.22);
    const tip = new THREE.Vector3(Math.cos(ba) * reach, tipY, Math.sin(ba) * reach);
    limbTips.push(tip);

    const start = new THREE.Vector3(0, trunkH * (0.76 + rand() * 0.14), 0);
    const mid = start.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, height * 0.03, 0));
    const bCurve = new THREE.CatmullRomCurve3([start, mid, tip]);
    const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 5, height * 0.014, 6, false), barkMat);
    bMesh.castShadow = castShadow;
    g.add(bMesh);
  }

  // Hand-drawn alpha-cutout botanical leaf cluster cards arranged naturally across the limbs
  const pal = LEAFY_TREE_PALETTES[(paletteIdx ?? seed) % LEAFY_TREE_PALETTES.length];
  const leafTex = makeHandInkedLeafClusterTex(pal[0], pal[1], pal[2], pal[3], 800 + (paletteIdx ?? seed % 4) * 31);
  const leafMat = new THREE.MeshLambertMaterial({
    map: leafTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: leafTex,
    alphaTest: 0.45,
  });

  const baseCard = height * (0.34 + rand() * 0.06);
  const clusterCenters: [number, number, number, number][] = [];
  // Crown top & limb clusters
  for (const tip of limbTips) {
    clusterCenters.push([tip.x, tip.y + baseCard * 0.18, tip.z, baseCard * (0.95 + rand() * 0.25)]);
    clusterCenters.push([
      tip.x + (rand() - 0.5) * baseCard * 0.55,
      tip.y + baseCard * (0.36 + rand() * 0.22),
      tip.z + (rand() - 0.5) * baseCard * 0.55,
      baseCard * (0.78 + rand() * 0.25),
    ]);
  }
  // Extra lush apex cluster
  clusterCenters.push([0, trunkH + baseCard * 0.85, 0, baseCard * 1.15]);

  for (const [cx, cy, cz, sz] of clusterCenters) {
    // Crossed pair of gently angled leaf-cluster cards so tree looks lush and full from every 3D angle!
    const yRot = rand() * Math.PI;
    for (let k = 0; k < 2; k++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), leafMat);
      card.position.set(cx, cy, cz);
      card.rotation.set((rand() - 0.5) * 0.38, yRot + k * (Math.PI * 0.48) + (rand() - 0.5) * 0.25, (rand() - 0.5) * 0.3);
      card.layers.set(NOINK);
      if (castShadow) {
        card.castShadow = true;
        card.customDepthMaterial = depthMat;
      }
      card.receiveShadow = true;
      g.add(card);
    }
  }

  parent.add(g);
  return g;
}

/**
 * Illustrated Rick's Clips rolling-hillside woodland tree row (inspired by 23_jpFJ8Z_F-qU_t11s.jpg!):
 * soft hand-inked canopy silhouettes hugging the rolling Catskills hills so there's zero flat empty gap!
 */
export function addHillsideWoodlandBand(
  parent: THREE.Object3D,
  opts: {
    z: number;
    xMin: number;
    xMax: number;
    width: number;
    height: number;
    seed: number;
    palette: [string, string, string];
  },
): THREE.Mesh {
  const {z, xMin, xMax, width, height, seed, palette} = opts;
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 1600, 512);

  const rand = seededRand(seed);
  // Subtle trunks peeking underneath
  ctx.fillStyle = "#5c422c";
  const count = 24;
  const trees: {x: number; y: number; r: number; col: string}[] = [];
  for (let i = 0; i < count; i++) {
    const x = 60 + (i / (count - 1)) * 1480 + (rand() - 0.5) * 45;
    const r = 68 + rand() * 44;
    const y = 390 - r * (0.85 + rand() * 0.55);
    trees.push({x, y, r, col: palette[i % palette.length]});
    ctx.fillRect(x - 10, y + r * 0.4, 20, 140);
  }

  // Lush overlapping hand-inked tree crowns with warm sunlit top gradient
  for (const t of trees) {
    const gr = ctx.createRadialGradient(t.x - t.r * 0.25, t.y - t.r * 0.3, t.r * 0.1, t.x, t.y, t.r * 1.15);
    gr.addColorStop(0, palette[1]);
    gr.addColorStop(0.6, t.col);
    gr.addColorStop(1, palette[2]);
    ctx.fillStyle = gr;
    ctx.strokeStyle = "rgba(26, 44, 24, 0.78)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft leaf-cluster highlights inside crown
    for (let d = 0; d < 7; d++) {
      const a = rand() * Math.PI * 2;
      const dist = rand() * t.r * 0.55;
      ctx.fillStyle = "rgba(218, 242, 142, 0.18)";
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * dist, t.y - t.r * 0.15 + Math.sin(a) * dist * 0.7, 10 + rand() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const segsX = 32;
  const geo = new THREE.PlaneGeometry(width, height, segsX, 1);
  const pos = geo.attributes.position;
  const midX = (xMin + xMax) * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const wx = midX + lx;
    const groundY = catskillsTerrainHeight(wx, z);
    pos.setY(i, groundY + ly + height * 0.44);
  }
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({map: tex, alphaTest: 0.35, side: THREE.DoubleSide}),
  );
  mesh.position.set(midX, 0, z);
  mesh.layers.set(NOINK);
  parent.add(mesh);
  return mesh;
}

/**
 * Hand-drawn grass-blade tufts & wildflowers scattered along road edges, fence line, and signpost
 * (inspired by 17_GM9UKnZ6JFw_t02s.jpg — breaks up the flat green ground instantly!).
 */
export function addMeadowGrassTufts(
  parent: THREE.Object3D,
  spots: readonly [x: number, z: number, scale: number, hasFlowers?: boolean][],
) {
  const makeTuftTex = (withFlowers: boolean) => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, 256, 256);

    const blades: [number, number, number, string][] = [
      [128, 80, -38, "#4b7f36"],
      [128, 62, -18, "#6aa846"],
      [128, 52, 4, "#85c252"],
      [128, 66, 24, "#5c9640"],
      [128, 84, 42, "#467632"],
      [112, 92, -52, "#558c3b"],
      [144, 90, 54, "#5d9841"],
    ];
    for (const [bx, topY, lean, col] of blades) {
      ctx.beginPath();
      ctx.moveTo(bx - 10, 248);
      ctx.quadraticCurveTo(bx + lean * 0.4, (248 + topY) * 0.5, bx + lean, topY);
      ctx.quadraticCurveTo(bx + lean * 0.4 + 12, (248 + topY) * 0.5, bx + 10, 248);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#22361c";
      ctx.stroke();
    }
    if (withFlowers) {
      for (const [fx, fy, col] of [
        [96, 108, "#f7dc68"],
        [154, 102, "#fff5d6"],
        [128, 86, "#f2b84b"],
      ] as const) {
        ctx.fillStyle = col;
        ctx.strokeStyle = "#24301c";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const grassMat = new THREE.MeshLambertMaterial({map: makeTuftTex(false), alphaTest: 0.4, side: THREE.DoubleSide});
  const flowerMat = new THREE.MeshLambertMaterial({map: makeTuftTex(true), alphaTest: 0.4, side: THREE.DoubleSide});

  spots.forEach(([x, z, s, fl], idx) => {
    const gy = catskillsTerrainHeight(x, z);
    const mat = fl ? flowerMat : grassMat;
    const h = 0.46 * s;
    const w = 0.56 * s;
    for (let k = 0; k < 2; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      m.position.set(x, gy + h * 0.44, z);
      m.rotation.y = idx * 0.7 + k * (Math.PI / 2);
      m.layers.set(NOINK);
      parent.add(m);
    }
  });
}

/** Smooth warm mossy meadow stones (replaces harsh faceted gray boulders!). */
export function addMossyMeadowStones(parent: THREE.Object3D, at: [number, number, number], scale = 1.0) {
  const g = new THREE.Group();
  const gy = catskillsTerrainHeight(at[0], at[2]);
  g.position.set(at[0], gy, at[2]);
  const stoneMat = new THREE.MeshStandardMaterial({color: "#9a9486", roughness: 0.90, metalness: 0});
  const mossMat = new THREE.MeshStandardMaterial({color: "#5f8c44", roughness: 0.92, metalness: 0});

  const main = new THREE.Mesh(new THREE.SphereGeometry(0.32 * scale, 14, 10), stoneMat);
  main.scale.set(1.25, 0.72, 0.95);
  main.position.set(0, 0.14 * scale, 0);
  main.castShadow = true;
  main.receiveShadow = true;
  g.add(main);

  const side = new THREE.Mesh(new THREE.SphereGeometry(0.19 * scale, 12, 8), stoneMat);
  side.scale.set(1.15, 0.65, 1.0);
  side.position.set(0.28 * scale, 0.08 * scale, 0.14 * scale);
  side.castShadow = true;
  g.add(side);

  const moss = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 10, 8), mossMat);
  moss.scale.set(1.2, 0.35, 1.0);
  moss.position.set(-0.04 * scale, 0.28 * scale, 0.02 * scale);
  g.add(moss);

  markNoInk(g);
  parent.add(g);
}

/** Realistic rural wooden utility poles + sagging line along RT. 206 for authentic Catskills highway depth! */
export function addRoadsideUtilityPoles(parent: THREE.Object3D, xs: number[], z: number) {
  const poleMat = stylizedWoodPlankMat({
    key: "util_pole",
    palette: ["#6b533e", "#5e4835"],
    seamColor: "#33251a",
    repeat: [1, 4],
    roughness: 0.9,
  });
  const wireMat = new THREE.MeshBasicMaterial({color: "#22202a"});
  const tops: THREE.Vector3[] = [];

  for (const x of xs) {
    const gy = catskillsTerrainHeight(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8), poleMat);
    pole.position.set(x, gy + 3.1, z);
    pole.castShadow = true;
    parent.add(pole);

    const arm = new THREE.Mesh(rbox(1.35, 0.11, 0.11, 0.015), poleMat);
    arm.position.set(x, gy + 5.75, z);
    arm.castShadow = true;
    parent.add(arm);

    tops.push(new THREE.Vector3(x, gy + 5.82, z));
  }

  for (let i = 0; i < tops.length - 1; i++) {
    for (const off of [-0.48, 0.48]) {
      const a = tops[i].clone().add(new THREE.Vector3(0, 0, off));
      const b = tops[i + 1].clone().add(new THREE.Vector3(0, 0, off));
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 0.52;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014, 5, false), wireMat);
      wire.layers.set(NOINK);
      parent.add(wire);
    }
  }
}

/** Warm continuous Rick's Clips golden-ochre dirt road with smooth twin tire ruts & organic feathered grass edges (NO polka dots!). */
export function createDirtRoadMat(repeat: [number, number] = [1, 18]): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  ctx.clearRect(0, 0, 512, 512);
  const baseGrad = ctx.createLinearGradient(0, 0, 512, 0);
  baseGrad.addColorStop(0.00, "rgba(138, 128, 72, 0.0)");
  baseGrad.addColorStop(0.09, "rgba(182, 138, 82, 0.88)");
  baseGrad.addColorStop(0.18, "rgba(210, 162, 98, 1.0)");
  baseGrad.addColorStop(0.31, "rgba(174, 124, 68, 1.0)"); // Smooth warm left tire rut (23_t26s style!)
  baseGrad.addColorStop(0.50, "rgba(218, 174, 110, 1.0)"); // Sunlit golden-ochre center crown
  baseGrad.addColorStop(0.69, "rgba(174, 124, 68, 1.0)"); // Smooth warm right tire rut
  baseGrad.addColorStop(0.82, "rgba(210, 162, 98, 1.0)");
  baseGrad.addColorStop(0.91, "rgba(182, 138, 82, 0.88)");
  baseGrad.addColorStop(1.00, "rgba(138, 128, 72, 0.0)");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle longitudinal dusty brush streaks (smooth painterliness, ZERO coarse polka dots!)
  const rand = seededRand(7741);
  for (let i = 0; i < 95; i++) {
    const x = 58 + rand() * 396;
    const y = rand() * 512;
    const w = 6 + rand() * 14;
    const h = 45 + rand() * 110;
    ctx.fillStyle = rand() > 0.5 ? "rgba(242, 212, 158, 0.12)" : "rgba(134, 88, 44, 0.11)";
    ctx.fillRect(x, y, w, h);
  }
  // Whisper-fine earth grain
  for (let i = 0; i < 240; i++) {
    const x = 54 + rand() * 404;
    const y = rand() * 512;
    const r = 1.0 + rand() * 1.6;
    ctx.fillStyle = rand() > 0.5 ? "rgba(245, 224, 182, 0.18)" : "rgba(110, 74, 42, 0.16)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.94,
    metalness: 0.0,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 0.16,
  });
}

/** Rich painterly forested Catskill mountain ridges melting into sky fog (NO flat monochrome triangles!). */
export function addCatskillRidges(parent: THREE.Object3D, center: [number, number, number]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(...center);

  const makeRidgeTex = (topCol: string, midCol: string, baseCol: string, seed: number) => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, topCol);
    grad.addColorStop(0.55, midCol);
    grad.addColorStop(1, baseCol);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const rand = seededRand(seed);
    for (let i = 0; i < 480; i++) {
      const x = rand() * 512;
      const y = 30 + rand() * 210;
      const r = 6 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? "rgba(255, 255, 230, 0.10)" : "rgba(20, 42, 46, 0.14)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(6, 1);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const layers: {radius: number; height: number; cols: [string, string, string]; yOff: number; freq: number; phase: number}[] = [
    {radius: 74, height: 15.5, cols: ["#5a8e64", "#447353", "#365e46"], yOff: -1.5, freq: 5, phase: 0.4},
    {radius: 108, height: 24.5, cols: ["#6b96a2", "#527e8d", "#416a7c"], yOff: -2.5, freq: 4, phase: 1.8},
    {radius: 148, height: 34.0, cols: ["#85add0", "#6c96bd", "#5c85ae"], yOff: -4.0, freq: 3, phase: 3.1},
  ];

  layers.forEach((L, idx) => {
    const segs = 96;
    const geo = new THREE.CylinderGeometry(L.radius, L.radius * 1.06, L.height, segs, 1, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y > 0) {
        const a = Math.atan2(z, x);
        const ridge =
          0.56 +
          0.22 * Math.sin(a * L.freq + L.phase) +
          0.13 * Math.cos(a * (L.freq * 2 + 1) - L.phase * 1.3) +
          0.06 * Math.sin(a * 13 + L.phase);
        pos.setY(i, L.height * ridge);
      } else {
        pos.setY(i, -L.height * 0.45);
      }
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: makeRidgeTex(L.cols[0], L.cols[1], L.cols[2], 500 + idx * 37),
      roughness: 0.96,
      metalness: 0,
      side: THREE.BackSide,
      envMapIntensity: 0.14,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = L.yOff;
    g.add(mesh);
  });

  markNoInk(g);
  parent.add(g);
  return g;
}

/** Lush puffy storybook 3D clouds drifting softly across the Catskills sky (matches 23_jpFJ8Z_F-qU_t16s.jpg!). */
export function addPainterlyClouds(parent: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({
    color: "#ffffff",
    emissive: "#d9e8fa",
    emissiveIntensity: 0.45,
  });

  const clusters: [number, number, number, number][] = [
    [-26, 22, -48, 1.35],
    [4, 26, -54, 1.55],
    [34, 21, -46, 1.25],
    [-42, 24, -22, 1.2],
    [48, 25, -24, 1.4],
    [-16, 29, -68, 1.8],
    [24, 28, -72, 1.7],
  ];

  clusters.forEach(([cx, cy, cz, s], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const rand = seededRand(idx * 419 + 7);
    const puffs: [number, number, number, number][] = [
      [0, 0.3, 0, 3.2],
      [-2.8, -0.2, 0.4, 2.4],
      [2.9, -0.1, -0.3, 2.5],
      [-1.3, 1.1, -0.5, 2.1],
      [1.4, 0.9, 0.5, 2.2],
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r * s, 12, 10), cloudMat);
      m.position.set(px * s, py * s, pz * s);
      m.scale.set(1.25, 0.72 + rand() * 0.14, 0.85);
      cg.add(m);
    }
    g.add(cg);
  });

  markNoInk(g);
  parent.add(g);
  return g;
}
