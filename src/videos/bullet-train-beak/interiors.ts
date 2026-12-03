import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {
  addLightShaft, buildSmoothChair, buildSmoothPottedPlant, buildSmoothTable, enamelToon,
  matteToon, placeMesh, rbox, tileSurface, woodPlankMat, type XYZ,
} from "../../lib/smooth3d";
import {StickActor, type StickCharacterSpec, type TalkViseme} from "../../lib/stick2d";
import {ComicParticles} from "../../lib/vfx";
import {ease, framePicture, glaze, group, mix, oval, paint, picture, rod, slats} from "./geometry";
import {buildTrack, buildTrain} from "./train";

const ink = "#403a43";
const cream = "#e5d4ab";
const bronze = "#ab804c";

function vista() {
  const art = paint("hills_in_window", 1024, 704, (g, rand) => {
    const sky = g.createLinearGradient(0, 0, 0, 704);
    sky.addColorStop(0, "#6aabc9");
    sky.addColorStop(.6, "#c4ded5");
    sky.addColorStop(1, "#ecddb0");
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 704);
    for (let i = 0; i < 13; i++) {
      g.fillStyle = "#edf3db80";
      g.beginPath();
      g.ellipse(130 + i * 71, 94 + Math.sin(i * 1.51) * 23, 97, 21, -.12, 0, 7);
      g.fill();
    }
    for (let layer = 0; layer < 4; layer++) {
      g.fillStyle = ["#89afad", "#608c89", "#52836a", "#427450"][layer];
      g.beginPath();
      g.moveTo(0, 704);
      for (let x = 0; x <= 1024; x += 8) {
        const y = 321 + layer * 55 + Math.sin(x / (61 + layer * 39) + layer) * (32 + layer * 8) +
          Math.cos(x / 111 + layer * 2.4) * 39;
        g.lineTo(x, y);
      }
      g.lineTo(1024, 704);
      g.fill();
    }
    for (let i = 0; i < 350; i++) {
      g.fillStyle = i % 3 ? "#b5b7596d" : "#d4bc546c";
      g.beginPath();
      g.ellipse(rand() * 1024, 545 + rand() * 180, 4 + rand() * 12, 1 + rand() * 4, -.53, 0, 7);
      g.fill();
    }
  });
  return new THREE.MeshBasicMaterial({map: art.map, color: "#e0e8d6"});
}

function windowFrame(parent: THREE.Group, at: XYZ, w: number, h: number, wood: THREE.Material) {
  const root = group(parent, at);
  const scene = picture(root, [w, h], [0, 0, 0], vista());
  scene.layers.set(NOINK);
  const glass = group(root, [0, 0, .023]);
  const frame = .068;
  for (const side of [-1, 1]) {
    rbox(root, [w + frame * 2, frame, .089], [0, side * (h + frame) / 2, .033], wood, .018);
    rbox(root, [frame, h, .088], [side * (w + frame) / 2, 0, .033], wood, .018);
  }
  rbox(root, [w + .24, .070, .192], [0, -h / 2 - .055, .078], wood, .029);
  slats(glass, [.031, h, .042], [-w / 4, 0, w / 4].map((x) => [x, 0, .031]), wood, .009);
  rbox(glass, [w, .028, .045], [0, -.038, .031], wood, .009);
  const reflection = new THREE.MeshBasicMaterial({
    color: "#fbf7d3", transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide,
  });
  for (const x of [-w / 4, w / 4]) {
    const sheen = picture(glass, [w * .44, .022], [x, h * .22, .053], reflection);
    sheen.rotation.z = .29;
    sheen.layers.set(NOINK);
  }
  return glass;
}

function poster(key: string, kind: "wave" | "train" | "calendar") {
  return paint(key, 640, 440, (g, rand) => {
    g.fillStyle = kind === "calendar" ? "#e5d8b3" : "#bcd2cb";
    g.fillRect(0, 0, 640, 440);
    g.strokeStyle = "#3d716e45";
    g.lineWidth = 1;
    for (let x = 21; x < 640; x += 23) {
      g.beginPath();
      g.moveTo(x, 20);
      g.lineTo(x, 415);
      g.stroke();
    }
    for (let y = 20; y < 440; y += 23) {
      g.beginPath();
      g.moveTo(21, y);
      g.lineTo(617, y);
      g.stroke();
    }
    g.fillStyle = "#335750";
    g.font = "bold 28px sans-serif";
    g.fillText(kind === "wave" ? "圧力波 計測" : kind === "train" ? "車両前頭部" : "三月   1997", 39, 65);
    if (kind === "wave") {
      for (let j = 0; j < 2; j++) {
        g.lineWidth = 5;
        g.strokeStyle = j === 0 ? "#9d402c" : "#466378";
        g.beginPath();
        g.moveTo(57, 324 - j * 23);
        g.bezierCurveTo(177, 320, 214, 319, 245 + j * 21, 296);
        g.bezierCurveTo(280 + j * 61, 253, 291 + j * 61, 113 + j * 66, 313 + j * 57, 137 + j * 24);
        g.bezierCurveTo(352, 138, 358 + j * 68, 264, 423 + j * 37, 292);
        g.lineTo(584, 311);
        g.stroke();
      }
    } else if (kind === "train") {
      g.lineWidth = 6;
      g.strokeStyle = "#3f6261";
      g.beginPath();
      g.moveTo(63, 286);
      g.lineTo(63, 172);
      g.lineTo(391, 172);
      g.quadraticCurveTo(528, 173, 573, 275);
      g.lineTo(564, 286);
      g.closePath();
      g.stroke();
      for (const x of [89, 170, 251, 332, 413]) g.strokeRect(x, 200, 49, 27);
      g.strokeStyle = "#a56250";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(62, 334);
      g.lineTo(575, 334);
      g.stroke();
    } else {
      g.font = "25px sans-serif";
      for (let i = 0; i < 31; i++) g.fillText(String(i + 1), 60 + i % 7 * 78, 121 + Math.floor(i / 7) * 55);
    }
    for (let i = 0; i < 180; i++) {
      g.fillStyle = i % 2 ? "#60492214" : "#fffffa32";
      g.fillRect(rand() * 640, rand() * 440, 1 + rand() * 8, 1 + rand() * 3);
    }
  });
}

function sketch() {
  return paint("kingfisher_field_sketch", 960, 720, (g, rand) => {
    g.fillStyle = "#ebdab0";
    g.fillRect(0, 0, 960, 720);
    for (let i = 0; i < 1000; i++) {
      g.fillStyle = i % 2 ? "#65381910" : "#f8edd136";
      g.fillRect(rand() * 960, rand() * 720, 1 + rand() * 7, 1 + rand() * 3);
    }
    g.strokeStyle = "#62798547";
    g.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      g.beginPath();
      g.moveTo(29, i * 31 + 22);
      g.lineTo(927, i * 31 + 22);
      g.stroke();
    }
    g.save();
    g.translate(30, 44);
    g.rotate(-.045);
    const stroke = (color: string, path: () => void) => {
      g.beginPath();
      path();
      g.closePath();
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = "#343f51";
      g.lineWidth = 7;
      g.lineJoin = "round";
      g.stroke();
    };
    stroke("#2e6783", () => {
      g.moveTo(369, 369);
      g.quadraticCurveTo(262, 402, 153, 562);
      g.quadraticCurveTo(322, 519, 465, 469);
    });
    stroke("#c67742", () => {
      g.moveTo(288, 353);
      g.bezierCurveTo(343, 191, 531, 177, 606, 263);
      g.bezierCurveTo(685, 382, 521, 520, 418, 490);
      g.bezierCurveTo(339, 481, 271, 434, 288, 353);
    });
    stroke("#397e9b", () => {
      g.moveTo(289, 391);
      g.quadraticCurveTo(265, 262, 448, 239);
      g.quadraticCurveTo(512, 309, 444, 403);
      g.quadraticCurveTo(377, 470, 239, 466);
    });
    stroke("#367eaa", () => {
      g.moveTo(425, 204);
      g.bezierCurveTo(439, 118, 599, 107, 641, 174);
      g.bezierCurveTo(679, 260, 609, 303, 548, 296);
      g.quadraticCurveTo(412, 282, 425, 204);
    });
    stroke("#48576a", () => {
      g.moveTo(634, 196);
      g.quadraticCurveTo(710, 204, 857, 224);
      g.quadraticCurveTo(730, 246, 627, 244);
    });
    g.fillStyle = "#efe8c9";
    g.beginPath();
    g.ellipse(570, 258, 57, 17, .16, 0, 7);
    g.fill();
    g.fillStyle = "#242b3b";
    g.beginPath();
    g.arc(595, 201, 17, 0, 7);
    g.fill();
    g.fillStyle = "#fff7d9";
    g.beginPath();
    g.arc(600, 196, 6, 0, 7);
    g.fill();
    for (let j = 0; j < 45; j++) {
      g.strokeStyle = j % 2 ? "#96c8c366" : "#244c6b65";
      g.lineWidth = 3;
      const x = j < 22 ? 479 + (j % 7) * 18 : 312 + (j % 7) * 17;
      const y = j < 22 ? 151 + Math.floor(j / 7) * 17 : 278 + Math.floor((j - 22) / 7) * 21;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 12, y - 8);
      g.stroke();
    }
    g.strokeStyle = "#784b3a";
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(513, 459);
    g.lineTo(502, 507);
    g.lineTo(530, 522);
    g.moveTo(487, 470);
    g.lineTo(473, 505);
    g.lineTo(496, 520);
    g.stroke();
    g.strokeStyle = "#75665a";
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(292, 564);
    g.quadraticCurveTo(468, 510, 682, 523);
    g.stroke();
    g.restore();
    g.font = "30px sans-serif";
    g.fillStyle = "#4a514f";
    g.fillText("カワセミ", 50, 662);
    g.fillStyle = "#a359497c";
    g.strokeStyle = "#a359498c";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(879, 307);
    g.lineTo(828, 342);
    g.lineTo(747, 342);
    g.stroke();
  }, 9);
}

export const bossSpec: StickCharacterSpec = {
  seed: 54, build: "stout", outfit: {style: "office", primary: "#744858", secondary: "#e59758"},
  headgear: {hair: "parted", hairColor: "#453746"}, mustache: "bushy",
};
const lead: StickCharacterSpec = {
  seed: 168, outfit: {style: "office", primary: "#326b8b", secondary: "#c6ad69", accent: "#e5d3a4"},
  headgear: {hair: "parted", hairColor: "#313646", accessories: ["round_glasses"]},
};
const drafter: StickCharacterSpec = {
  seed: 91, outfit: {style: "office", primary: "#637b61", secondary: "#ddbd7e"},
  headgear: {hair: "bob", hairColor: "#523a44", hairClip: "#e09257"},
};

export class Workshop {
  readonly root: THREE.Group;
  private readonly sketchCard;
  private readonly lead;
  private readonly skeptic;
  private readonly drafter;
  private readonly trials;
  private readonly finalModel;
  private readonly model;
  private readonly clockHand;

  constructor(parent: THREE.Group) {
    this.root = group(parent);
    const p = this.root;
    const wall = matteToon("#698783");
    const dark = matteToon("#3c575a");
    const molding = matteToon("#89988b");
    const walnut = woodPlankMat("rail_workshop", ["#916149", "#9e6b4d", "#8d624b", "#ba8057"], 3, 3);
    rbox(p, [7.5, .19, 7.2], [0, -.107, .45], walnut, .045, 2, false);
    rbox(p, [7.5, 4.6, .16], [0, 2.30, -1.69], wall, .034, 2, false);
    rbox(p, [.15, 4.6, 4.6], [-3.66, 2.30, .58], dark, .034, 2, false);
    rbox(p, [7.5, .95, .12], [0, .46, -1.59], molding, .029, 2, false);
    rbox(p, [7.5, .082, .11], [0, .941, -1.506], dark, .026);
    rbox(p, [7.5, .12, .12], [0, .063, -1.52], dark, .025);
    windowFrame(p, [-1.95, 1.85, -1.56], 1.90, 1.38, dark);
    addLightShaft(p, {from: [-2.1, 2.34, -1.53], to: [-.92, .25, 1.05], rTop: .36, rBot: .88, opacity: .105});

    framePicture(p, [1.08, .73], [-.26, 1.92, -1.525], poster("wave_chart", "wave"), dark);
    framePicture(p, [.92, .62], [.91, 1.82, -1.527], poster("train_plan", "train"), dark);
    const door = group(p, [2.34, 1.04, -1.54]);
    rbox(door, [1.03, 2.08, .14], [0, 0, 0], dark, .036);
    rbox(door, [.86, 1.99, .07], [0, -.022, .085], walnut, .024);
    rbox(door, [.62, .77, .035], [0, .395, .136], dark, .025);
    rbox(door, [.54, .69, .025], [0, .395, .154], enamelToon("#81a7ad", 48), .019);
    rbox(door, [.18, .049, .055], [-.27, -.09, .160], enamelToon(bronze), .016);

    const clock = group(p, [1.15, 2.61, -1.54]);
    for (const [radius, color, z] of [[.186, "#635446", .01], [.163, "#e9d7ac", .034]] as const) {
      const clockPart = placeMesh(clock, new THREE.CylinderGeometry(radius, radius, .043, 34), matteToon(color), [0, 0, z]);
      clockPart.rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const marker = rbox(clock, [.011, .028, .011], [Math.sin(a) * .132, Math.cos(a) * .132, .062], dark, .004);
      marker.rotation.z = -a;
    }
    rod(clock, [0, 0, .07], [-.07, .035, .07], .008, dark);
    this.clockHand = group(clock, [0, 0, .077]);
    rod(this.clockHand, [0, 0, 0], [.013, .117, 0], .005, matteToon("#a85d4a"));
    rbox(p, [1.23, .76, .54], [-2.78, .38, -.97], dark, .051);
    for (const y of [.16, .38, .60]) {
      rbox(p, [1.12, .18, .04], [-2.78, y, -.687], molding, .021);
      rbox(p, [.18, .039, .046], [-2.78, y, -.659], enamelToon(bronze), .014);
    }
    buildSmoothPottedPlant(p, [-2.87, .76, -.97], .94);

    buildSmoothTable(p, [0, 0, .22], 2.93, 1.25, .77);
    buildSmoothChair(p, [-1.04, 0, -.55], -.16, "#4c626a");
    buildSmoothChair(p, [-.20, 0, -.63], .06, "#7c635a");
    const lamp = group(p, [-2.55, .76, -.96]);
    const brass = enamelToon(bronze, 54);
    oval(lamp, [0, .024, 0], [.106, .024, .105], brass);
    rod(lamp, [0, .04, 0], [.02, .31, 0], .013, brass);
    rod(lamp, [.02, .31, 0], [.13, .45, .015], .013, brass);
    const shade = placeMesh(lamp, new THREE.LatheGeometry([
      new THREE.Vector2(.13, 0), new THREE.Vector2(.121, .023), new THREE.Vector2(.065, .105),
      new THREE.Vector2(.034, .12),
    ], 30), enamelToon("#65846e", 43), [.13, .39, .015]);
    shade.rotation.z = -.20;
    placeMesh(lamp, new THREE.SphereGeometry(.035, 16, 12), new THREE.MeshBasicMaterial({color: "#ffcf84"}), [.128, .39, .017], false);
    const light = new THREE.PointLight("#ffcb8b", 2.7, 2.1);
    light.position.set(.132, .36, .035);
    lamp.add(light);

    const top = matteToon("#c4ad89");
    const paper = matteToon(cream);
    const red = matteToon("#9c5145");
    const teal = matteToon("#446571");
    for (let i = 0; i < 5; i++) {
      const sheet = rbox(p, [.36, .004, .28], [-.49 + i * .011, .774 + i * .005, .31 + i * .009], i === 0 ? red : paper, .0015);
      sheet.rotation.y = -.16 + i * .083;
    }
    const pencil = rod(p, [-.64, .805, .40], [-.22, .805, .55], .012, matteToon("#ad6a39"));
    pencil.castShadow = false;
    for (const [x, z, color] of [[-1.07, -.24, "#cb8453"], [.37, -.21, "#438076"], [1.28, .32, "#bc7364"]] as const) {
      glaze(p, [x, .77, z], color, .059, "cup");
      let handle = placeMesh(p, new THREE.TorusGeometry(.029, .007, 8, 20), enamelToon(color), [x + .061, .807, z]);
      handle.scale.x = .8;
    }
    rbox(p, [.32, .018, .19], [1.20, .786, .51], teal, .013);
    rbox(p, [.291, .025, .165], [1.212, .798, .509], paper, .005);
    rbox(p, [.32, .018, .19], [1.20, .812, .51], red, .013);

    this.trials = group(p, [.39, .775, .24]);
    rbox(this.trials, [1.48, .055, .56], [0, .027, 0], top, .023);
    buildTrack(this.trials, -.72, .73, 0, .049);
    // The miniature uses a lighter track bed and a visibly open baffle frame.
    this.trials.children.slice(1).forEach((item) => { item.scale.z *= .23; item.scale.y *= .24; item.position.z *= .23; });
    const trialMetal = matteToon("#738689");
    const arch = placeMesh(this.trials, new THREE.TorusGeometry(.16, .058, 12, 31, Math.PI), trialMetal, [.07, .201, 0]);
    arch.rotation.y = Math.PI / 2;
    for (const z of [-.16, .16]) rbox(this.trials, [.127, .15, .108], [.07, .128, z], trialMetal, .02);
    for (const x of [.26, .366, .47]) {
      rbox(this.trials, [.037, .05, .32], [x, .309, 0], trialMetal, .013);
      for (const z of [-.146, .146]) rbox(this.trials, [.036, .253, .038], [x, .174, z], trialMetal, .009);
    }
    this.model = buildTrain(this.trials, false, 1);
    this.model.scale.setScalar(.085);

    this.finalModel = group(p, [.26, .77, .24]);
    rbox(this.finalModel, [1.83, .058, .45], [0, .029, 0], walnut, .022);
    const base = group(this.finalModel, [0, .060, 0]);
    buildTrack(base, -.86, .86, 0);
    base.scale.set(1, .24, .23);
    const prototype = buildTrain(this.finalModel, true, 1);
    prototype.position.set(.67, .071, 0);
    prototype.scale.setScalar(.148);
    const ruler = group(this.finalModel, [.235, .081, .193]);
    const rulerMat = paint("drafting_ruler", 644, 78, (g) => {
      g.fillStyle = "#dcb876";
      g.fillRect(0, 0, 644, 78);
      g.fillStyle = "#60432c";
      g.font = "bold 24px sans-serif";
      for (let i = 0; i < 51; i++) {
        const x = 18 + i * 12;
        g.fillRect(x, 1, i % 10 === 0 ? 3 : 2, i % 10 === 0 ? 28 : i % 5 === 0 ? 20 : 12);
        if (i % 10 === 0) g.fillText(String(i), x - 8, 59);
      }
    });
    rbox(ruler, [.88, .017, .105], [0, 0, 0], matteToon("#c29959"), .005);
    picture(ruler, [.862, .10], [0, .010, 0], rulerMat).rotateX(-Math.PI / 2);

    this.sketchCard = group(p);
    const sketchBacking = rbox(this.sketchCard, [.60, .45, .015], [0, 0, -.008], paper, .005);
    sketchBacking.castShadow = true;
    picture(this.sketchCard, [.592, .444], [0, 0, .001], sketch());
    this.lead = new StickActor(lead, {scale: .98});
    this.skeptic = new StickActor(bossSpec, {scale: 1.04});
    this.drafter = new StickActor(drafter, {scale: .96});
    p.add(this.lead.root, this.skeptic.root, this.drafter.root);
  }

  animate(cam: THREE.PerspectiveCamera, time: number, opt: {
    enter: number; reveal: number; laugh?: number; modelRun: number; snap?: number;
    final: boolean; showTrials: boolean; talk?: TalkViseme;
  }) {
    const walk = ease(time, opt.enter, opt.enter + 1.43);
    const reveal = ease(time, opt.reveal - .52, opt.reveal + .21);
    const laughAge = time - (opt.laugh ?? Infinity);
    const laugh = ease(laughAge, -.06, .20) * (1 - ease(laughAge, 1.28, 1.84));
    this.clockHand.rotation.z = -time * .18;
    this.finalModel.visible = opt.final;
    this.trials.visible = opt.showTrials;
    this.model.position.set(mix(-.13, .50, ease(time, opt.modelRun - .30, opt.modelRun + 1.25)), .058, 0);
    this.lead.root.visible = opt.final || walk > 0;
    this.sketchCard.visible = this.lead.root.visible && !opt.final;
    const x = mix(2.28, .60, walk);
    const showPos: XYZ = [x + mix(.33, .54, reveal), mix(.87, 1.008, reveal), mix(-.39, -.25, reveal)];
    this.sketchCard.position.set(...showPos);
    this.sketchCard.rotation.set(mix(-.34, -.22, reveal), mix(1.44, .10, reveal) + .067 * Math.sin(time * 2.5),
      -.08 + .024 * Math.sin(time * 3.1));
    const sketchCorner = new THREE.Vector3(-.287, -.165, .01).applyEuler(this.sketchCard.rotation)
      .add(this.sketchCard.position).toArray();
    this.lead.pose(cam, {
      mode: walk > 0 && walk < .98 ? "walk" : "stand", phase: time * 2.2, t: time,
      at: [x, .003, -.54], facing: -1, look: opt.final ? -.08 : -.70,
      expr: opt.final || reveal > .2 ? "smile" : "deadpan",
      headTilt: mix(-3, 2, reveal) - 4 * laugh, lookDown: opt.final ? .7 : .12 * reveal,
      rightArm: opt.final ? "hip" : "rest",
      reachWorld: {side: 1, target: sketchCorner, amount: opt.final ? 0 : mix(.72, 1, reveal)},
    });

    const snapAge = time - (opt.snap ?? Infinity);
    const upset = ease(snapAge, -.21, .06) * (1 - ease(snapAge, .74, 1.41));
    const mock = laughAge >= 0;
    const seesBird = time > opt.reveal - .14;
    const measures = !mock && !seesBird && time > opt.modelRun - .57;
    this.skeptic.pose(cam, {
      t: time + .12, mode: "sit", showContact: false, at: [-.92, .124 + laugh * .023 * Math.sin(time * 26), -.49],
      facing: 1, look: seesBird ? .83 : measures ? .45 : -.26,
      expr: opt.final ? "teeth_grin" : upset > .35 ? "angry" : laugh > .27 ? "laugh" : mock ? "smirk" : "skeptical",
      talk: opt.talk,
      headTilt: -8 + 12 * laugh - 8 * upset, tilt: -6 + 14 * laugh - 10 * upset, lookDown: measures ? .63 : .05,
      leftArm: seesBird ? "cross" : "table", rightArm: laugh > .36 || upset > .42 ? "point" : "table",
    });
    this.drafter.pose(cam, {
      t: time + .56, mode: "sit", showContact: false, at: [-.19, .128, -.64],
      facing: seesBird ? 1 : -1, look: seesBird ? .90 : -.56,
      expr: opt.final ? "happy" : laugh > .38 ? "grin" : seesBird ? "shock" : "deadpan",
      headTilt: 3 - 5 * reveal, lookDown: seesBird ? .24 : .53,
      leftArm: seesBird ? "rest" : "table", rightArm: "table",
    });
  }
}

export class Kitchen {
  readonly root: THREE.Group;
  private readonly glass;
  private readonly dishes;
  private readonly observer;
  private readonly napkin;
  private readonly steamRoot;
  private readonly steam;

  constructor(parent: THREE.Group) {
    this.root = group(parent);
    const p = this.root;
    const oak = woodPlankMat("house_oak", ["#a06b50", "#b47d56", "#a57554", "#b68a68"], 3, 3);
    const frame = matteToon("#77574a");
    const plaster = matteToon("#bfad90");
    const blue = matteToon("#55797a");
    rbox(p, [5.8, .16, 5.3], [0, -.094, .46], oak, .035, 2, false);
    rbox(p, [5.8, 3.14, .15], [0, 1.57, -1.32], plaster, .025, 2, false);
    rbox(p, [.15, 3.14, 4.2], [-2.82, 1.57, .51], matteToon("#af946f"), .025, 2, false);
    rbox(p, [5.8, .66, .065], [0, .33, -1.214], blue, .02, 2, false);
    rbox(p, [5.8, .058, .08], [0, .655, -1.167], frame, .018);
    this.glass = windowFrame(p, [-.88, 1.49, -1.216], 1.54, 1.24, frame);
    addLightShaft(p, {from: [-1.18, 1.97, -1.2], to: [-.11, .21, .95], rTop: .29, rBot: .74, opacity: .11});
    const splashback = tileSurface("kitchen_splash", ["#7caaaa", "#8eafad", "#75a4aa"], "#b5ac8e", 3, 1, true);
    picture(p, [2.43, .82], [1.09, .98, -1.223], splashback);

    rbox(p, [1.79, .10, .48], [.40, 1.154, -.953], oak, .029);
    rbox(p, [1.79, .06, .065], [.40, 1.226, -1.16], frame, .019);
    for (const x of [-.306, 1.08]) {
      rbox(p, [.08, .32, .25], [x, .991, -1.055], frame, .034);
    }
    rbox(p, [1.93, .76, .53], [.74, .38, -.937], blue, .04);
    rbox(p, [2.00, .078, .589], [.74, .793, -.926], matteToon("#ccaf88"), .036);
    for (const x of [.107, .715, 1.32]) {
      rbox(p, [.558, .56, .039], [x, .369, -.649], matteToon("#789691"), .027);
      rbox(p, [.12, .045, .047], [x, .56, -.612], enamelToon(bronze), .015);
    }
    framePicture(p, [.37, .282], [.16, 1.94, -1.22], poster("wall_calendar", "calendar"), frame);
    const lid = glaze(p, [.973, .832, -.99], "#976943", .115, "cup");
    oval(p, [.973, .991, -.99], [.119, .022, .115], enamelToon("#91653e"));
    oval(p, [.973, 1.014, -.99], [.025, .026, .025], enamelToon("#a0774f"));
    lid.rotation.y = .72;
    buildSmoothPottedPlant(p, [-1.46, .831, -1.04], .83);
    const stand = rbox(p, [.28, .027, .27], [-1.46, .815, -1.04], frame, .021);
    stand.castShadow = false;
    for (const x of [-.08, .12, .93]) glaze(p, [x, 1.205, -1.047], x > .8 ? "#bb8155" : "#5d8e99", .076, "cup");
    const teacup = glaze(p, [.637, 1.205, -.93], "#8aabb0", .090, "cup");
    const handle = placeMesh(p, new THREE.TorusGeometry(.037, .009, 8, 24),
      teacup.material, [.732, 1.267, -.93]);
    handle.scale.x = .76;
    this.steamRoot = group(p);
    this.steam = new ComicParticles(this.steamRoot, "steam", 3, .068, 42);

    this.dishes = Array.from({length: 4}, (_, i) => {
      const plate = group(p);
      const porcelain = i % 2 === 0 ? "#e9dec1" : "#88aeb6";
      glaze(plate, [0, 0, 0], porcelain, .157 - i * .005, "plate");
      const edge = placeMesh(plate, new THREE.TorusGeometry(.147 - i * .005, .0038, 9, 38), enamelToon("#3b6e83", 58), [0, .043 - i * .001, 0]);
      edge.rotation.x = Math.PI / 2;
      return plate;
    });
    this.napkin = rbox(p, [.20, .034, .30], [.75, .857, -.71], matteToon("#ba7653"), .012);
    this.observer = new StickActor({
      seed: 48, outfit: {style: "sweater", primary: "#dc8a48", secondary: "#7e5937"},
      headgear: {hair: "bun", hairColor: "#3a2b42", hairClip: "#e0aa6d"},
    }, {scale: .92});
    p.add(this.observer.root);
  }

  animate(
    cam: THREE.PerspectiveCamera, time: number, strike: number, fall: boolean,
    quiet: boolean, protest = false, windowStrike = strike,
  ) {
    const age = time - strike;
    const glassAge = time - windowStrike;
    const jolt = !quiet && glassAge >= 0 ? Math.sin(glassAge * 109) * Math.exp(-glassAge * 5.4) : 0;
    this.glass.position.x = jolt * .024;
    this.glass.rotation.y = jolt * .036;
    this.steamRoot.visible = quiet;
    if (quiet) {
      this.steam.update(cam, [.637, 1.335, -.93], time, {life: 1.25, spread: .027, rise: .21});
    }
    for (const [i, plate] of this.dishes.entries()) {
      const drop = age - .12 - i * .095;
      const airborne = fall && drop > 0;
      const travel = Math.min(Math.max(0, drop), .64 + .015 * i);
      const rest = airborne && drop > travel;
      const wobble = age > -.20 && !quiet ? Math.sin(age * 35 + i * .71) * Math.exp(-Math.max(0, age) * 4) : 0;
      plate.position.set(
        .382 + .018 * i + (airborne ? travel * (.34 + i * .134) : .017 * wobble),
        airborne ? Math.max(.03 + i * .015, 1.201 + i * .031 + travel * .21 - 3.62 * travel ** 2) : 1.205 + i * .032 + .008 * wobble,
        -.842 + (airborne ? travel * (1.18 + .16 * i) : .017 * wobble),
      );
      plate.rotation.set(airborne && !rest ? travel * (4.6 + i * 2.4) : .083 * wobble, i * .18, airborne && !rest ? travel * -3.2 : 0);
    }
    this.napkin.rotation.y = .21 + (quiet ? .036 : .14) * Math.sin(time * 2.5);
    const brace = quiet ? 1 - ease(age, .14, .70) : ease(glassAge, -.055, .18);
    const watchPlates = quiet ? 1 : ease(age, -.25, .18);
    this.observer.pose(cam, {
      t: time, at: [quiet ? -.226 : -.31, .011, -.46], facing: 1,
      expr: protest ? "angry" : quiet ? brace > .48 ? "shock" : "smile" : glassAge < -.035 ? "deadpan" : "shock",
      tilt: mix(2, -7, brace), headTilt: mix(5, -9, brace), look: mix(-.69, .61, watchPlates),
      lookDown: quiet ? .28 * brace : fall ? ease(age, .11, .72) : .12,
      leftArm: protest ? "raise" : quiet ? brace > .55 ? "cross" : "rest" : brace > .6 ? "shrug" : "rest",
      rightArm: protest ? "hip" : quiet ? brace > .52 ? "cross" : "hip" : brace > .6 ? "shrug" : "rest",
    });
  }
}
