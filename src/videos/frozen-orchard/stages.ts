import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {evalEase, type V3} from "../../lib/camera";
import {placePbrModel, type PbrBundle} from "../../lib/pbr3d";
import {addLightShaft, rbox} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";

export const KITCHEN_ORIGIN: V3 = [0, 0, 42];

const ramp = (t: number, a: number, b: number) => evalEase((t - a) / (b - a));
const std = (color: string, roughness = .65, metalness = 0) =>
  new THREE.MeshStandardMaterial({color, roughness, metalness});

function paintedSignTexture(
  w: number, h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function softGlowTex(inner: string, mid: string, outer: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, inner);
  g.addColorStop(.45, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Stage 3 (32.32s - 37.94s): Cozy sunlit farmhouse kitchen looking out over her sparkling icy orchard.
 * Real indoor 3D set giving warm location contrast against the cold outdoor orchard.
 */
export function buildKitchenStage(parent: THREE.Group, pbr: PbrBundle) {
  const group = new THREE.Group();
  group.position.set(...KITCHEN_ORIGIN);
  parent.add(group);

  const wallMat = std("#f6ce7d", .82);
  const wainscot = std("#e89a56", .72);
  const trimMat = std("#fff6e3", .62);
  const counterMat = pbr.materials.fence;
  const floorMat = std("#b36c3e", .76);
  const curtainMat = std("#1e9e9b", .78);
  const curtainStripe = std("#f7efe0", .78);

  // Warm floor & sunlit back wall with a large central window opening
  rbox(group, [6.4, .12, 5.2], [0, -.06, .6], floorMat, .02);
  rbox(group, [6.4, 1.08, .18], [0, .54, -1.35], wainscot, .02);
  rbox(group, [2.05, 3.6, .18], [-2.18, 1.80, -1.35], wallMat, .02);
  rbox(group, [2.05, 3.6, .18], [2.18, 1.80, -1.35], wallMat, .02);
  rbox(group, [2.36, 1.15, .18], [0, 3.28, -1.35], wallMat, .02);
  rbox(group, [.18, 3.8, 5.2], [-3.12, 1.9, .6], wallMat, .02);
  rbox(group, [.18, 3.8, 5.2], [3.12, 1.9, .6], wallMat, .02);
  rbox(group, [6.4, .15, 5.2], [0, 3.82, .6], trimMat, .02);

  // Crisp white window frame, mullions & deep sunlit windowsill
  rbox(group, [2.52, .11, .42], [0, 1.06, -1.24], trimMat, .02);
  rbox(group, [2.52, .11, .24], [0, 2.75, -1.30], trimMat, .02);
  rbox(group, [.11, 1.76, .24], [-1.18, 1.90, -1.30], trimMat, .02);
  rbox(group, [.11, 1.76, .24], [1.18, 1.90, -1.30], trimMat, .02);
  rbox(group, [.045, 1.68, .08], [0, 1.90, -1.32], trimMat, .01);
  rbox(group, [2.30, .045, .08], [0, 1.94, -1.32], trimMat, .01);

  // Bold turquoise-and-cream curtains framing the window
  rbox(group, [2.65, .04, .04], [0, 2.84, -1.14], std("#6e4630", .5, .3), .01);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      rbox(group, [.15, 1.95, .10], [side * (.94 + k * .12), 1.88, -1.14 + (k % 2) * .03],
        k % 2 ? curtainStripe : curtainMat, .04);
    }
  }

  // Kitchen counter along lower back wall
  rbox(group, [5.8, .92, .78], [0, .46, -.88], std("#268a88", .68), .025);
  rbox(group, [5.95, .08, .88], [0, .95, -.86], counterMat, .02);

  // Painted orchard calendar poster on left wall
  const calTex = paintedSignTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = "#fff8eb";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e8543e";
    ctx.fillRect(0, 0, w, 72);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("JULY", w / 2, 50);
    ctx.fillStyle = "#ff8552";
    ctx.beginPath();
    ctx.arc(w / 2, 165, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#48b842";
    ctx.beginPath();
    ctx.ellipse(w / 2 + 24, 114, 24, 11, -.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3a2d28";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("PEACH HARVEST", w / 2, 266);
  });
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(.46, .58),
    new THREE.MeshStandardMaterial({map: calTex, roughness: .75}),
  );
  poster.position.set(-1.38, 2.34, -1.24);
  group.add(poster);
  rbox(group, [.52, .64, .03], [-1.38, 2.34, -1.26], std("#7c4d32", .6), .01);

  // Cached Blender-grade PBR interior props
  if (pbr.models.tea_set_01) {
    placePbrModel(group, pbr.models, "tea_set_01", {at: [.64, .99, -.74], height: .34, rotY: -.55});
  }
  if (pbr.models.potted_plant_01) {
    placePbrModel(group, pbr.models, "potted_plant_01", {at: [-.86, 1.12, -1.22], height: .44, rotY: .4});
  }
  if (pbr.models.wall_clock) {
    placePbrModel(group, pbr.models, "wall_clock", {at: [1.34, 2.46, -1.24], height: .36, rotY: 0, ground: false});
  }
  if (pbr.models.book_encyclopedia_set_01) {
    placePbrModel(group, pbr.models, "book_encyclopedia_set_01", {at: [-1.25, .99, -.82], height: .26, rotY: .18});
  }

  // Sparkling sunrise orchard visible right outside the open window
  const backdrop = new THREE.Group();
  backdrop.position.set(0, 0, -2.5);
  group.add(backdrop);
  const vistaTex = paintedSignTexture(512, 384, (ctx, w, h) => {
    const skyG = ctx.createLinearGradient(0, 0, 0, h * .72);
    skyG.addColorStop(0, "#4e56c8");
    skyG.addColorStop(.45, "#e878a8");
    skyG.addColorStop(1, "#ffae63");
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, w, h);
    const sunG = ctx.createRadialGradient(w * .68, h * .46, 8, w * .68, h * .46, 115);
    sunG.addColorStop(0, "#fff8d6");
    sunG.addColorStop(.35, "rgba(255, 206, 110, 0.85)");
    sunG.addColorStop(1, "rgba(255, 160, 80, 0)");
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#489948";
    ctx.beginPath();
    ctx.moveTo(0, h * .68);
    ctx.quadraticCurveTo(w * .28, h * .55, w * .56, h * .65);
    ctx.quadraticCurveTo(w * .82, h * .72, w, h * .60);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = "#5fc24c";
    ctx.fillRect(0, h * .74, w, h * .26);
    for (const [tx, ty, r] of [[110, 210, 56], [235, 225, 48], [385, 215, 62]]) {
      ctx.fillStyle = "#6e4630";
      ctx.fillRect(tx - 6, ty, 12, 75);
      ctx.fillStyle = "#ff9ac5";
      ctx.beginPath();
      ctx.arc(tx, ty - 10, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(235, 250, 255, 0.55)";
      ctx.beginPath();
      ctx.arc(tx - r * .2, ty - 22, r * .68, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const vista = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 3.8),
    new THREE.MeshBasicMaterial({map: vistaTex, fog: false}),
  );
  vista.position.set(0, 2.05, -.8);
  backdrop.add(vista);

  // Sparkling ice-glint particles dancing outside the window
  const sparkleTex = softGlowTex("rgba(255,255,245,1)", "rgba(255,235,175,0.6)", "rgba(255,200,120,0)");
  const glints = Array.from({length: 12}, (_, i) => {
    const mat = new THREE.SpriteMaterial({map: sparkleTex, transparent: true, opacity: .85, depthWrite: false});
    const sp = new THREE.Sprite(mat);
    sp.layers.set(NOINK);
    sp.position.set(-.88 + (i % 6) * .35, 1.38 + Math.floor(i / 6) * .56 + (i % 3) * .12, -1.65);
    group.add(sp);
    return {sp, mat, phase: i * 1.37};
  });

  // Volumetric golden morning sunbeams streaming through the window
  const beam1 = addLightShaft(group, {
    from: [.55, 2.55, -1.45], to: [-.35, .65, .75],
    rTop: .52, rBot: 1.05, color: "#ffd588", opacity: .16,
  });
  beam1.layers.set(NOINK);
  const beam2 = addLightShaft(group, {
    from: [-.25, 2.45, -1.45], to: [-1.05, .75, .65],
    rTop: .42, rBot: .85, color: "#ffe2a6", opacity: .12,
  });
  beam2.layers.set(NOINK);

  // Dedicated warm kitchen sun lighting
  const sunLight = new THREE.PointLight("#ffd082", 3.8, 11, 1.4);
  sunLight.position.set(.5, 2.6, 1.6);
  const fillLight = new THREE.PointLight("#fff0d4", 2.4, 10, 1.4);
  fillLight.position.set(-1.4, 2.2, 2.2);
  group.add(sunLight, fillLight);

  // Farmer standing warmly inside holding her steaming mug
  const farmer = new StickActor({
    seed: 32,
    outfit: {style: "overalls", primary: "#486a79", secondary: "#d95645"},
    headgear: {hair: "bun", hairColor: "#321e27", hairClip: "#f09248"},
  }, {scale: 1.0});
  group.add(farmer.root);

  // Soft rising coffee/tea steam puffs above her mug
  const steamTex = softGlowTex("rgba(255,255,255,0.92)", "rgba(255,248,240,0.42)", "rgba(255,248,240,0)");
  const steam = Array.from({length: 5}, (_, i) => {
    const mat = new THREE.SpriteMaterial({map: steamTex, transparent: true, opacity: 0, depthWrite: false});
    const sp = new THREE.Sprite(mat);
    sp.layers.set(NOINK);
    group.add(sp);
    return {sp, mat, i};
  });

  return {
    group,
    update(cam: THREE.PerspectiveCamera, visible: boolean, t: number) {
      group.visible = visible;
      if (!visible) return;
      const sip = ramp(t, 33.4, 34.3) * (1 - ramp(t, 34.9, 35.8));
      const smileConfident = t > 35.2;
      farmer.pose(cam, {
        at: [-.32, 0, .05],
        t,
        facing: 1,
        expr: smileConfident ? "happy" : "smile",
        look: .55,
        lookDown: -.08 - sip * .10,
        tilt: -2 + 3 * Math.sin(t * 1.4),
        headTilt: -4 * sip + 2 * Math.sin(t * 1.8),
        leftArm: "hip",
        rightArm: "hold_prop",
        rightProp: "mug",
      });
      glints.forEach(({sp, mat, phase}) => {
        const pulse = .5 + .5 * Math.sin(t * 5.2 + phase);
        sp.scale.setScalar(.09 + .11 * pulse);
        mat.opacity = .25 + .65 * pulse;
      });
      steam.forEach(({sp, mat, i}) => {
        const life = (t * .72 + i * .20) % 1;
        sp.position.set(
          .04 + .08 * Math.sin(life * 5 + i),
          1.08 + life * .46,
          .22,
        );
        sp.scale.setScalar(.09 + .18 * life);
        mat.opacity = Math.sin(Math.PI * life) * .45;
      });
    },
  };
}
