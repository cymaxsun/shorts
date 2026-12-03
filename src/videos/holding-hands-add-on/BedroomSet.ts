import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex, planksHD, rep} from "../../../templates/bridge/paint";
import {bodyFront, Pen} from "../../../templates/bridge/toon";
import {leadOutfit} from "./actors";
import {CUT, ease, EV} from "./story";

const vector = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const coat = (color: string, map?: T.Texture) => new T.MeshLambertMaterial({color, map: map ?? null});
const unlit = (color: string, map?: T.Texture) => new T.MeshBasicMaterial({color, map: map ?? null, toneMapped: false});
const sphere = new T.SphereGeometry(1, 12, 8);
const cylinder = new T.CylinderGeometry(1, 1, 1, 13);
const up = vector(0, 1, 0);

function box(group: T.Group, material: T.Material, x: number, y: number, z: number,
  w: number, h: number, d: number, bevel = 0) {
  const shape = bevel ? new RoundedBoxGeometry(w, h, d, 3, bevel) : new T.BoxGeometry(w, h, d);
  const mesh = new T.Mesh(shape, material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function shade(group: T.Group, material: T.Material, x: number, y: number, z: number,
  top: number, base: number, height: number) {
  const mesh = new T.Mesh(new T.CylinderGeometry(top, base, height, 28), material);
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

const wallpaper = () => ctex("date-room-wallpaper", 576, 496, (g, random) => {
  g.fillStyle = "#525d81";
  g.fillRect(0, 0, 576, 496);
  for (let i = 0; i < 15; i++) {
    g.fillStyle = i % 2 === 0 ? "#8c94aa29" : "#35365f31";
    g.fillRect(i * 38, 0, 1.5, 496);
  }
  for (let i = 0; i < 475; i++) {
    g.fillStyle = i % 5 === 0 ? "#b5b4be32" : "#212e4a24";
    g.fillRect(random() * 576, random() * 496, 1 + random() * 3, 1 + random() * 7);
  }
});

const moonlight = () => ctex("date-room-moon-window", 420, 410, (g, random) => {
  const sky = g.createLinearGradient(0, 0, 0, 410);
  sky.addColorStop(0, "#141c50");
  sky.addColorStop(1, "#575d9d");
  g.fillStyle = sky;
  g.fillRect(0, 0, 420, 410);
  const halo = g.createRadialGradient(260, 113, 16, 260, 113, 101);
  halo.addColorStop(0, "#99bbff95");
  halo.addColorStop(1, "#99bbff00");
  g.fillStyle = halo;
  g.fillRect(0, 0, 420, 410);
  g.fillStyle = "#e2e9ff";
  g.beginPath();
  g.arc(260, 113, 36, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 28; i++) {
    g.fillStyle = i % 3 ? "#bfcffd87" : "#faecdbd4";
    g.fillRect(random() * 420, 15 + random() * 218, i % 3 ? 2 : 3, i % 3 ? 2 : 3);
  }
  g.fillStyle = "#293252";
  for (const [x, y, w] of [[15, 327, 95], [124, 358, 123], [255, 342, 71], [338, 316, 94]]) {
    g.beginPath();
    g.moveTo(x - 9, y);
    g.lineTo(x + w / 2, y - 24);
    g.lineTo(x + w + 6, y);
    g.lineTo(x + w, 410);
    g.lineTo(x, 410);
    g.closePath();
    g.fill();
  }
});

const quiltMap = () => ctex("date-room-quilt", 512, 544, (g, random) => {
  g.fillStyle = "#537f86";
  g.fillRect(0, 0, 512, 544);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = ["#52767f", "#54828a", "#648c90", "#617f88", "#60969a"][(x + y * 3) % 5];
    g.fillRect(x * 64, y * 68, 64, 68);
  }
  g.strokeStyle = "#c2c7bd75";
  g.lineWidth = 1.5;
  g.setLineDash([4, 4]);
  for (let x = 0; x <= 512; x += 64) {
    g.beginPath(); g.moveTo(x + 2, 0); g.lineTo(x + 2, 544); g.stroke();
  }
  for (let y = 0; y <= 544; y += 68) {
    g.beginPath(); g.moveTo(0, y + 2); g.lineTo(512, y + 2); g.stroke();
  }
  for (let i = 0; i < 480; i++) {
    g.fillStyle = i % 4 ? "#d6d4b724" : "#1a363a46";
    g.fillRect(random() * 512, random() * 544, 1, 2 + random() * 5);
  }
});

const screenArt = () => ctex("date-room-phone-booking", 432, 768, (g) => {
  g.fillStyle = "#fff7ec";
  g.fillRect(0, 0, 432, 768);
  g.fillStyle = "#2d2440";
  g.beginPath();
  g.roundRect(151, 13, 130, 24, 12);
  g.fill();
  g.fillStyle = "#a53e60";
  g.font = "bold 31px Georgia";
  g.fillText("✿  Rent-Kano", 29, 89);
  g.fillStyle = "#ebd6d6";
  g.fillRect(0, 108, 432, 2);
  g.fillStyle = "#35273e";
  g.font = "bold 38px Georgia";
  g.fillText("Your spring date", 30, 173);
  const spring = g.createLinearGradient(30, 195, 402, 313);
  spring.addColorStop(0, "#9db1c6");
  spring.addColorStop(.48, "#f4c5d0");
  spring.addColorStop(1, "#e3abbd");
  g.fillStyle = spring;
  g.beginPath();
  g.roundRect(30, 194, 372, 115, 16);
  g.fill();
  g.font = "bold 24px Arial";
  const rows = [["Time together", "2 hours"], ["Companion travel", "Tokyo"], ["Office fee", "Included"]];
  for (const [i, [label, value]] of rows.entries()) {
    const y = 371 + i * 74;
    g.fillStyle = "#3c2c44";
    g.fillText(label, 30, y);
    g.textAlign = "right";
    g.fillText(value, 402, y);
    g.textAlign = "left";
    g.fillStyle = "#ebd6d6";
    g.fillRect(30, y + 22, 372, 2);
  }
  g.fillStyle = "#35273e";
  g.font = "bold 37px Georgia";
  g.fillText("Options", 30, 659);
  g.fillStyle = "#ecd8dd";
  g.beginPath();
  g.roundRect(30, 680, 372, 68, 10);
  g.fill();
});

function makeRoom(root: T.Group) {
  const floor = coat("#97725f", rep(planksHD(), 2, 3));
  const wall = coat("#aeb6dd", wallpaper());
  const walnut = coat("#a8785b");
  const wood = coat("#aa846d", rep(planksHD(), 2, 1));
  const trim = coat("#665f86");
  const blueTrim = coat("#6d829f");
  const mattress = coat("#e8d4db");
  const porcelain = coat("#e7b88b");
  const linen = coat("#f0d5c5");
  box(root, floor, .4, -.065, 1.0, 7.0, .13, 7.8);
  box(root, wall, .05, 2.16, -1.94, 6.38, 4.35, .15);
  box(root, wall, -2.96, 2.16, .64, .18, 4.35, 5.2);
  box(root, trim, .02, .133, -1.826, 6.2, .25, .13, .013);
  box(root, blueTrim, .08, .67, -1.831, 6.1, .033, .06);
  for (let i = 0; i < 8; i++) box(root, trim, -2.64 + i * .7, .40, -1.83, .024, .49, .034);

  const windowX = -.31;
  box(root, blueTrim, windowX, 2.79, -1.798, 1.67, 1.60, .18, .035);
  const sky = new T.Mesh(new T.PlaneGeometry(1.45, 1.32), unlit("#ffffff", moonlight()));
  sky.position.set(windowX, 2.79, -1.689);
  root.add(sky);
  box(root, blueTrim, windowX, 2.79, -1.655, .042, 1.34, .062);
  box(root, blueTrim, windowX, 2.79, -1.655, 1.45, .048, .062);
  box(root, wood, windowX, 2.03, -1.66, 1.80, .085, .28, .021);
  const drape = coat("#ad776d"), drapeShade = coat("#885b70");
  box(root, trim, windowX, 3.59, -1.595, 1.98, .049, .045, .018);
  for (const direction of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const cx = windowX + direction * (.60 + i * .056);
      const strip = box(root, i % 2 ? drapeShade : drape, cx, 2.77, -1.57 + (i % 2) * .042,
        .068, 1.47 - i * .025, .12, .028);
      strip.rotation.z = direction * (.032 + i * .009);
    }
  }

  box(root, wood, 0, .44, .22, 2.13, .43, 3.39, .080);
  box(root, walnut, 0, .82, -1.40, 2.13, 1.29, .16, .11);
  box(root, wood, 0, 1.42, -1.39, 2.20, .13, .225, .045);
  for (const x of [-.99, .99]) {
    for (const z of [-1.25, 1.66]) box(root, walnut, x, .25, z, .12, .47, .14, .023);
  }
  box(root, mattress, 0, .72, .18, 2.01, .34, 3.13, .126);
  const pillow = box(root, linen, -.20, 1.09, -1.075, 1.22, .36, .66, .17);
  pillow.rotation.x = -.49;
  pillow.rotation.z = -.08;

  const blanket = coat("#9db2d4", quiltMap());
  const cover = new T.PlaneGeometry(2.11, 2.04, 54, 45);
  const position = cover.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = 1.01 - position.getY(i);
    const fall = Math.max(0, (Math.abs(x) - .85) / .23) ** 2;
    const crease = Math.sin(x * 11 + z * 2) * Math.cos(z * 2) * .022;
    const mound = Math.exp(-((x + .31) ** 2 * 5.5 + (z - .68) ** 2 * 3.8)) * .16;
    position.setXYZ(i, x, .94 + mound + crease - fall * .26, z - .13);
  }
  cover.computeVertexNormals();
  blanket.side = T.DoubleSide;
  root.add(new T.Mesh(cover, blanket));
  const seam = coat("#9eabb1");
  box(root, seam, 0, .942, -.142, 2.10, .018, .042, .008);

  const x = -1.53, z = -.69;
  box(root, wood, x, .42, z, .73, .82, .64, .035);
  box(root, walnut, x, .85, z, .79, .12, .70, .029);
  box(root, coat("#c38b66"), x, .62, z + .33, .63, .26, .06, .012);
  box(root, trim, x, .65, z + .373, .20, .037, .045, .012);
  shade(root, porcelain, x, .956, z - .13, .12, .15, .065);
  shade(root, porcelain, x, 1.13, z - .13, .031, .043, .31);
  const glowShade = new T.MeshLambertMaterial({color: "#f6c789", emissive: "#cb6a32", emissiveIntensity: .38});
  shade(root, glowShade, x, 1.40, z - .13, .141, .251, .33);
  const lamp = new T.PointLight("#ffc28d", 3.9, 3.45, 2);
  lamp.position.set(x, 1.27, z + .02);
  root.add(lamp);
  const book = box(root, coat("#8e657b"), x + .24, .946, z + .20, .20, .061, .26, .009);
  book.rotation.y = -.17;
  box(root, linen, x + .24, .951, z + .325, .187, .030, .025, .004);
}

function arm(root: T.Group, material: T.Material) {
  const stick = new T.Mesh(cylinder, material);
  const bend = new T.Mesh(cylinder, material);
  const elbowDot = new T.Mesh(sphere, material);
  const hand = new T.Mesh(sphere, material);
  for (const mesh of [stick, bend, elbowDot, hand]) mesh.layers.set(NOINK);
  root.add(stick, bend, elbowDot, hand);
  const delta = new T.Vector3();
  function segment(mesh: T.Mesh, from: T.Vector3, to: T.Vector3) {
    delta.subVectors(to, from);
    mesh.scale.set(.014, delta.length(), .014);
    mesh.position.copy(from).lerp(to, .5);
    mesh.quaternion.setFromUnitVectors(up, delta.normalize());
  }
  return (shoulder: T.Vector3, elbow: T.Vector3, wrist: T.Vector3) => {
    segment(stick, shoulder, elbow);
    segment(bend, elbow, wrist);
    elbowDot.position.copy(elbow);
    elbowDot.scale.setScalar(.014);
    hand.position.copy(wrist);
    hand.scale.setScalar(.024);
  };
}

export class BedroomSet {
  readonly root = new T.Group();
  readonly phone = new T.Group();
  private readonly phoneLight = new T.PointLight("#9dbbff", 1.10, 2.1, 2);
  private readonly canvas = document.createElement("canvas");
  private readonly pen: Pen;
  private readonly texture: T.CanvasTexture;
  private readonly portrait: T.Mesh;
  private readonly grip: ReturnType<typeof arm>;
  private readonly tap: ReturnType<typeof arm>;
  private readonly top = vector(.35, .42, -.82);
  private readonly facePoint = vector(-.24, 1.59, -.59);
  private readonly gripShoulder = vector(-.019, 1.24, -.51);
  private readonly tapShoulder = vector(-.41, 1.24, -.51);
  private readonly rightHand = new T.Vector3();
  private readonly leftHand = new T.Vector3();
  private readonly aim = new T.Vector3();

  constructor() {
    this.root.add(new T.HemisphereLight("#acb8eb", "#696078", 1.55));
    const moon = new T.DirectionalLight("#a7bfff", 1.15);
    moon.position.set(.8, 3.9, -.9);
    this.root.add(moon);
    const fill = new T.DirectionalLight("#bba5e0", .75);
    fill.position.set(1.3, 3, 2.8);
    this.root.add(fill);
    makeRoom(this.root);

    this.canvas.width = 600;
    this.canvas.height = 1000;
    this.pen = new Pen(this.canvas.getContext("2d")!);
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.minFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
    this.portrait = new T.Mesh(new T.PlaneGeometry(1.12, 1.87), new T.MeshLambertMaterial({
      map: this.texture, alphaTest: .12, transparent: true,
    }));
    this.portrait.position.set(-.245, 1.70, -.65);
    this.portrait.rotation.y = .24;
    this.portrait.layers.set(NOINK);
    this.root.add(this.portrait);

    box(this.phone, coat("#686181"), 0, 0, 0, .402, .750, .074, .040);
    box(this.phone, coat("#312a4b"), -.112, .252, -.044, .100, .111, .016, .023);
    for (const y of [.231, .272]) {
      const lens = shade(this.phone, coat("#76627c"), -.118, y, -.055, .024, .024, .009);
      lens.rotation.x = Math.PI / 2;
    }
    const surface = new T.Mesh(new T.PlaneGeometry(.351, .692), unlit("#ffffff", screenArt()));
    surface.position.z = .042;
    surface.layers.set(NOINK);
    this.phone.add(surface);
    this.phone.scale.setScalar(.40);
    this.root.add(this.phone, this.phoneLight);
    const ink = coat("#36243c");
    this.grip = arm(this.root, ink);
    this.tap = arm(this.root, ink);
  }

  pose(time: number, reaction: boolean) {
    const t = time - EV.booking;
    const raise = ease(EV.booking + .65, EV.booking + 1.40, time);
    const scroll = reaction ? ease(CUT.scroll + .33, CUT.scroll + 1.0, time) : 0;
    const tap = reaction
      ? ease(CUT.scroll + .10, CUT.scroll + .55, time) * (1 - ease(CUT.scroll + 1.05, CUT.scroll + 1.42, time))
      : ease(EV.booking + 1.02, EV.booking + 1.43, time) * (1 - ease(EV.booking + 1.54, EV.booking + 1.86, time));
    this.phone.position.set(.222 + .019 * Math.sin(t * 2.4), 1.29 + raise * .115 + Math.sin(t * 2.1) * .009, -.025);
    this.aim.copy(this.phone.position).add(this.top);
    this.phone.lookAt(this.aim);
    this.phone.rotateZ(-.068 + scroll * .08);
    this.phone.updateMatrixWorld();
    this.rightHand.set(-.207, -.18, -.036);
    this.leftHand.set(.08, -.24 + scroll * .29, .076);
    this.phone.localToWorld(this.rightHand);
    this.phone.localToWorld(this.leftHand);
    this.leftHand.lerp(vector(-.54, 1.06, -.27), 1 - tap);
    this.grip(this.gripShoulder, vector(.22, 1.15, -.226), this.rightHand);
    this.tap(this.tapShoulder, vector(-.40, 1.11, -.23), this.leftHand);
    this.phoneLight.position.copy(this.phone.position).lerp(this.facePoint, .50);
    this.phoneLight.intensity = .68 + .22 * raise + .14 * scroll;
    this.pen.g.clearRect(0, 0, 600, 1000);
    bodyFront(this.pen, leadOutfit, {
      mode: "sit", seed: 131, facing: 1, headTilt: 7 + tap * 4, look: .92,
      blink: (t + 1.3) % 2.91 > 2.78,
      light: -1.45, tilt: -4,
      expr: reaction && scroll > .54 ? "nervous" : "smile",
      gesture: {side: 1, pose: ([shoulder]) => [shoulder, [300, 720], [300, 770]]},
    });
    this.texture.needsUpdate = true;
  }
}
