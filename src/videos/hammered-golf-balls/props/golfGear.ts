// Dedicated reusable golf & Scottish links hero props with multi-part silhouettes and PBR materials:
// - Vintage hickory driver (leather grip, tapered wood shaft, persimmon head + brass soleplate)
// - Vintage stitched leather golf bag filled with clubs
// - Wooden golf tee & tee-box markers
// - Painted wooden "HOLE 18 • TIE" cliffside scoreboard
// - Fluttering red flagstick & green hole cup
import * as THREE from "three";
import {markNoInk, stylizedWoodPlankMat} from "../../../lib/pbr3d";
import {rbox} from "../../../lib/smooth3d";

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Vintage 1850s hickory golf driver with wrapped leather grip, tapered wood shaft, and brass-soled persimmon head. */
export function createHickoryClub(opts: {
  headColor?: string;
  gripColor?: string;
  length?: number;
} = {}): THREE.Group {
  const {headColor = "#4e2a1b", gripColor = "#2c1c14", length = 1.12} = opts;
  const g = new THREE.Group();
  g.name = "hickory_golf_club";

  // Pivot at grip top (y = 0), club extends down along -Y so swinging around shoulder/hands is trivial!
  const gripMat = new THREE.MeshStandardMaterial({color: gripColor, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.35});
  const shaftMat = new THREE.MeshStandardMaterial({color: "#b47c48", roughness: 0.56, metalness: 0.02, envMapIntensity: 0.42});
  const headMat = new THREE.MeshStandardMaterial({color: headColor, roughness: 0.44, metalness: 0.06, envMapIntensity: 0.55});
  const brassMat = new THREE.MeshStandardMaterial({color: "#d4a64a", roughness: 0.32, metalness: 0.85, envMapIntensity: 0.78});
  const whipMat = new THREE.MeshStandardMaterial({color: "#1f1816", roughness: 0.88, metalness: 0.0});

  // Leather grip (top 0.28 m)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.28, 12), gripMat);
  grip.position.y = -0.14;
  grip.castShadow = true;
  g.add(grip);

  // Brass butt cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.017, 0.02, 12), brassMat);
  cap.position.y = 0.005;
  g.add(cap);

  // Tapered hickory shaft
  const shaftLen = length - 0.32;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.0085, shaftLen, 10), shaftMat);
  shaft.position.y = -0.28 - shaftLen / 2;
  shaft.castShadow = true;
  g.add(shaft);

  // Whipping cord collar above hosel
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0115, 0.055, 10), whipMat);
  whip.position.y = -length + 0.075;
  g.add(whip);

  // Sculpted persimmon clubhead (elongated tear-drop bevel + brass face insert & soleplate)
  const headGroup = new THREE.Group();
  headGroup.position.set(0.042, -length + 0.028, 0);
  headGroup.rotation.z = -0.16;

  const headGeo = new THREE.SphereGeometry(0.042, 18, 14);
  headGeo.scale(1.48, 0.76, 0.92);
  const head = new THREE.Mesh(headGeo, headMat);
  head.castShadow = true;
  head.receiveShadow = true;
  headGroup.add(head);

  // Brass soleplate
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.012, 0.056), brassMat);
  sole.position.set(0.004, -0.026, 0);
  headGroup.add(sole);

  // Ivory/brass clubface insert
  const face = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.036, 0.008),
    new THREE.MeshStandardMaterial({color: "#e8dcc4", roughness: 0.42, metalness: 0.08}),
  );
  face.position.set(0.008, 0, 0.036);
  headGroup.add(face);

  g.add(headGroup);
  return g;
}

/** Vintage stitched leather golf bag holding a set of hickory clubs. */
export function createLeatherGolfBag(): THREE.Group {
  const g = new THREE.Group();
  g.name = "leather_golf_bag";

  const leatherTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#8a512b";
    ctx.fillRect(0, 0, w, h);
    // Warm saddle-leather grain + stitched panel bands
    ctx.fillStyle = "#6e3d1e";
    ctx.fillRect(0, 0, w, 28);
    ctx.fillRect(0, h - 34, w, 34);
    ctx.strokeStyle = "#e3c594";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(8, 32, w - 16, h - 70);
    ctx.setLineDash([]);
    // Brass buckle accent strip
    ctx.fillStyle = "#5b3218";
    ctx.fillRect(w * 0.44, 0, w * 0.12, h);
  });

  const leatherMat = new THREE.MeshStandardMaterial({map: leatherTex, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.4});
  const trimMat = new THREE.MeshStandardMaterial({color: "#4a2714", roughness: 0.65, metalness: 0.05});
  const brassMat = new THREE.MeshStandardMaterial({color: "#d4a64a", roughness: 0.34, metalness: 0.85});

  // Main tapered cylinder body
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.86, 16), leatherMat);
  body.position.y = 0.43;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Top & bottom leather collars
  const topCollar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 10, 20), trimMat);
  topCollar.rotation.x = Math.PI / 2;
  topCollar.position.y = 0.85;
  g.add(topCollar);

  const botCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.106, 0.07, 16), trimMat);
  botCollar.position.y = 0.035;
  g.add(botCollar);

  // Side ball pocket + brass clasp
  rbox(g, [0.11, 0.24, 0.075], [0, 0.28, 0.11], trimMat, 0.02);

  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.026, 0.018), brassMat);
  clasp.position.set(0, 0.37, 0.148);
  g.add(clasp);

  // 4 clubs poking out the top
  const offsets: [number, number, number, number][] = [
    [-0.035, 0.02, 0.12, 0.18],
    [0.03, -0.02, -0.1, -0.15],
    [0.01, 0.035, 0.06, 0.24],
    [-0.02, -0.03, -0.14, 0.08],
  ];
  offsets.forEach(([ox, oz, rz, rx]) => {
    const club = createHickoryClub({length: 0.92});
    // Flip upside down so clubhead pokes up out of the bag
    club.rotation.set(Math.PI + rx, 0, rz);
    club.position.set(ox, 0.18, oz);
    g.add(club);
  });

  return g;
}

/** Wooden golf tee standing cleanly in the grass. */
export function createGolfTee(height = 0.065): THREE.Group {
  const g = new THREE.Group();
  g.name = "wooden_golf_tee";
  const mat = new THREE.MeshStandardMaterial({color: "#e6c690", roughness: 0.65, metalness: 0.0});
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.005, height, 10), mat);
  stem.position.y = height / 2;
  stem.castShadow = true;
  g.add(stem);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.008, 0.014, 12), mat);
  cup.position.y = height;
  g.add(cup);
  return g;
}

/** Painted wooden Scottish links scoreboard ("HOLE 18 • MATCH TIED • 200 YDS") mounted on timber posts. */
export function createLinksScoreboard(): THREE.Group {
  const g = new THREE.Group();
  g.name = "links_scoreboard";

  const postMat = stylizedWoodPlankMat({
    key: "score_post",
    palette: ["#6b472d", "#5c3b24", "#765035"],
    seamColor: "#331e11",
    repeat: [1, 2],
  });

  const boardTex = makeCanvasTex(512, 320, (ctx, w, h) => {
    // Deep Scottish pine-green chalkboard inside cream timber border
    ctx.fillStyle = "#1d3a2f";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#e8d6b3";
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.strokeStyle = "#c9a356";
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f2cf78";
    ctx.font = "900 48px Georgia, serif";
    ctx.fillText("HOLE 18", w / 2, 92);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 44px system-ui, sans-serif";
    ctx.fillText("ALL SQUARE", w / 2, 168);

    ctx.strokeStyle = "rgba(242, 207, 120, 0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(76, 198);
    ctx.lineTo(w - 76, 198);
    ctx.stroke();

    ctx.fillStyle = "#d9e7dc";
    ctx.font = "700 32px Georgia, serif";
    ctx.fillText("200 YD CLIFF CARRY", w / 2, 256);
  });

  const boardMat = new THREE.MeshStandardMaterial({map: boardTex, roughness: 0.72, metalness: 0.02, envMapIntensity: 0.25});

  // Two posts
  for (const sx of [-0.72, 0.72]) {
    rbox(g, [0.11, 2.05, 0.11], [sx, 1.02, 0], postMat, 0.015);
  }

  // Timber frame backing
  rbox(g, [1.68, 1.06, 0.09], [0, 1.56, 0], postMat, 0.02);

  // Front painted face
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.94), boardMat);
  face.position.set(0, 1.56, 0.048);
  g.add(face);

  return g;
}

/** Far-green red flagstick with gently waving cloth pennant and dark hole cup. */
export function createGreenFlagstick(): {group: THREE.Group; tick: (time: number) => void} {
  const group = new THREE.Group();
  group.name = "green_flagstick";

  // Dark golf cup recessed into green
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20),
    new THREE.MeshStandardMaterial({color: "#141816", roughness: 0.95}),
  );
  cup.position.y = 0.015;
  group.add(cup);

  const cupRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.014, 8, 24),
    new THREE.MeshStandardMaterial({color: "#eef2ea", roughness: 0.55}),
  );
  cupRim.rotation.x = Math.PI / 2;
  cupRim.position.y = 0.028;
  group.add(cupRim);

  // White & gold-striped wooden pole
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.025, 2.55, 10),
    new THREE.MeshStandardMaterial({color: "#f5efe2", roughness: 0.45, metalness: 0.05}),
  );
  pole.position.y = 1.275;
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 12, 10),
    new THREE.MeshStandardMaterial({color: "#dfb14a", roughness: 0.3, metalness: 0.85}),
  );
  finial.position.y = 2.57;
  group.add(finial);

  // Fluttering crimson pennant (subdivided plane animated along X)
  const flagGeo = new THREE.PlaneGeometry(0.76, 0.44, 12, 4);
  flagGeo.translate(0.38, 0, 0);
  // Taper right tip into pennant shape
  const fPos = flagGeo.attributes.position as THREE.BufferAttribute;
  const baseFlag = new Float32Array(fPos.array.length);
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const y = fPos.getY(i);
    const taper = 1 - (x / 0.76) * 0.75;
    fPos.setY(i, y * taper);
  }
  baseFlag.set(fPos.array as Float32Array);
  flagGeo.computeVertexNormals();

  const flagTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = "#c92d34";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#f7d478";
    ctx.font = "900 68px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("18", w * 0.34, h * 0.52);
  });
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({map: flagTex, roughness: 0.75, side: THREE.DoubleSide}),
  );
  flag.position.set(0.018, 2.31, 0);
  flag.castShadow = true;
  group.add(flag);

  const tick = (time: number) => {
    const arr = fPos.array as Float32Array;
    for (let i = 0; i < fPos.count; i++) {
      const x = baseFlag[i * 3];
      const u = x / 0.76;
      const wave = Math.sin(time * 7.2 - u * 5.2) * 0.085 * u + Math.sin(time * 11.4 - u * 8.5) * 0.025 * u;
      arr[i * 3 + 2] = baseFlag[i * 3 + 2] + wave;
    }
    fPos.needsUpdate = true;
    flagGeo.computeVertexNormals();
  };

  return {group, tick};
}

/** Wooden tray holding pristine gleaming smooth golf balls on the workshop bench. */
export function createSmoothBallTray(): THREE.Group {
  const g = new THREE.Group();
  const wood = stylizedWoodPlankMat({
    key: "tray_wood",
    palette: ["#8a5b36", "#7d4f2c"],
    seamColor: "#3e2412",
    repeat: [1, 1],
  });
  rbox(g, [0.34, 0.028, 0.24], [0, 0.014, 0], wood, 0.008);

  // 4 rim walls
  rbox(g, [0.34, 0.052, 0.018], [0, 0.032, 0.112], wood, 0.004);
  rbox(g, [0.34, 0.052, 0.018], [0, 0.032, -0.112], wood, 0.004);
  rbox(g, [0.018, 0.052, 0.22], [-0.162, 0.032, 0], wood, 0.004);
  rbox(g, [0.018, 0.052, 0.22], [0.162, 0.032, 0], wood, 0.004);

  // 6 gleaming smooth white balls nestled inside
  const ballGeo = new THREE.SphereGeometry(0.036, 20, 16);
  const ballMat = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.0,
  });
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const b = new THREE.Mesh(ballGeo, ballMat);
      b.position.set(-0.088 + col * 0.088, 0.062, -0.044 + row * 0.088);
      b.castShadow = true;
      g.add(b);
    }
  }
  return g;
}

/** Puffy stylized coastal cloud cluster (placed on NOINK). */
export function createCoastalCloud(scale = 1, seed = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: "#fbfcff",
    emissive: "#d8e6f8",
    emissiveIntensity: 0.25,
    roughness: 0.94,
    metalness: 0.0,
  });
  const puffs: [number, number, number, number][] = [
    [0, 0.15, 0, 1.5],
    [-1.4, -0.08, 0.25, 1.12],
    [1.45, -0.05, -0.2, 1.18],
    [0.65, 0.42, 0.15, 1.05],
    [-0.72, 0.34, -0.18, 0.96],
  ];
  puffs.forEach(([x, y, z, r], i) => {
    const geo = new THREE.SphereGeometry(r, 14, 10);
    geo.scale(1.18, 0.72, 0.95);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x + Math.sin(seed + i) * 0.18, y, z);
    g.add(m);
  });
  g.scale.setScalar(scale);
  markNoInk(g);
  return g;
}
