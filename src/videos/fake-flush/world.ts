import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {Visitor} from "./actors";
import {Bathroom, DOOR_Z, MAIN_SPEAKER, SPACING, type XYZ} from "./scenery";
import {PeriodOffice, WaterSound, WorkshopStage} from "./sets";
import {GAUGE_X, GAUGE_Z, ReservoirStage} from "./reservoir";
import {ease, EV, FAKE_RUSH_LENGTH, FPS, GLIDES, HOOK_RUSH_LENGTH, lerp, rickEase, shotAt} from "./story";

const modernBackdrop = new T.Color("#5a8c89");
const pastBackdrop = new T.Color("#b5766e");
const dayBackdrop = new T.Color("#85afbb");
const reservoirHaze = new T.Fog("#afc8d4", 19, 66);
const workshopBackdrop = new T.Color("#6b909a");
const modernLight = new T.Color("#ffe4b5");
const pastLight = new T.Color("#ffe0ad");

const LEAD = 2 / FPS; // Rick's Clips reaction lead: expressions/gazes land ~2 frames before the word.
const HOOK_SENSOR_TIME = EV.fake - .42; // 1.10s: sensor chimes and speaker rush starts right on "the toilets"

type CamShot = {pos: XYZ; target: XYZ; fov: number; roll: number; blur: number};

/** Gentle Rick-style hold push-in (~0.11-0.16 %/f) softly capped so long holds NEVER over-zoom into a subject. */
function pushK(time: number, from: number, ratePerFrame: number, maxFraction = .07) {
  const frames = Math.max(0, (time - from) * FPS);
  return 1 - maxFraction * (1 - Math.exp(-(ratePerFrame * frames) / Math.max(maxFraction, 1e-4)));
}

function dolly(pos: XYZ, target: XYZ, k: number, fov: number, roll = 0, blur = 0): CamShot {
  return {
    pos: [
      target[0] + (pos[0] - target[0]) * k,
      target[1] + (pos[1] - target[1]) * k,
      target[2] + (pos[2] - target[2]) * k,
    ],
    target,
    fov,
    roll,
    blur,
  };
}

function mixShot(a: CamShot, b: CamShot, p: number): CamShot {
  return {
    pos: [lerp(a.pos[0], b.pos[0], p), lerp(a.pos[1], b.pos[1], p), lerp(a.pos[2], b.pos[2], p)],
    target: [lerp(a.target[0], b.target[0], p), lerp(a.target[1], b.target[1], p), lerp(a.target[2], b.target[2], p)],
    fov: lerp(a.fov, b.fov, p),
    roll: lerp(a.roll, b.roll, p),
    blur: lerp(a.blur, b.blur, p),
  };
}

function kickAt(time: number, hits: [number, number][]) {
  let amp = 0;
  for (const [when, strength] of hits) {
    const n = Math.round((time - when) * FPS);
    if (n >= 0 && n < 7) amp += strength * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return amp;
}

function applyKick(shot: CamShot, kick: number): CamShot {
  if (!kick) return shot;
  const dx = shot.target[0] - shot.pos[0];
  const dy = shot.target[1] - shot.pos[1];
  const dz = shot.target[2] - shot.pos[2];
  const dist = Math.hypot(dx, dy, dz);
  const horiz = Math.hypot(dx, dz) || 1;
  const shift = (3 / 640) * Math.tan((shot.fov * Math.PI) / 360) * dist * kick;
  return {
    ...shot,
    target: [
      shot.target[0] - (dz / horiz) * shift,
      shot.target[1] + 0.6 * shift,
      shot.target[2] + (dx / horiz) * shift,
    ],
    roll: shot.roll + kick * 0.004,
  };
}

function cameraPose(camera: T.PerspectiveCamera, shot: CamShot) {
  camera.position.set(...shot.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(...shot.target);
  camera.rotateZ(shot.roll);
  camera.fov = shot.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

function gesture(time: number, when: number, hold = .09) {
  return ease(time, when - .29, when + .015) * (1 - ease(time, when + hold, when + hold + .52));
}

const IMPACT_KICKS: [number, number][] = [
  [EV.latch, 1.05],
  [EV.early, .42],
  [EV.again, .42],
  [EV.stalls + .08, .38],
  [EV.stalls + .33, .42],
  [EV.stalls + .58, .46],
  [EV.real, .52],
];

export class FlushWorld {
  readonly root = new T.Group();
  private readonly modern = new Bathroom(this.root);
  private readonly past = new Bathroom(this.root, true);
  private readonly office = new PeriodOffice(this.root);
  private readonly reservoir: ReservoirStage;
  private readonly workshop = new WorkshopStage(this.root);
  private readonly officeVisitor = new Visitor(this.office.root, true);
  private readonly clerks = [
    new Visitor(this.office.root, true, {jacket: "#547c74", hat: "hair", hair: "#3d2c2e", skin: "#edc6a3", build: "stout"}),
    new Visitor(this.office.root, true, {jacket: "#ba674d", hat: "bob", hair: "#63453a", hairClip: "#f2c16a", skin: "#e7b788"}),
  ];
  private readonly coworker = new Visitor(this.past.root, true, {
    jacket: "#487c74", hat: "hair", hair: "#583d30", moustache: "#4b3328", skin: "#edc397",
  });
  private readonly engineer = new Visitor(this.workshop.root, true, {
    jacket: "#efe4c4", buttons: "#587579", skin: "#f0c19d", hat: "hair", moustache: "#644845",
  });
  private readonly waterSound = new WaterSound(this.past.root);
  private readonly stallWaves: WaterSound[];
  private readonly visitor = new Visitor(this.modern.root);
  private readonly earlier = new Visitor(this.past.root, true);
  private readonly key = new T.DirectionalLight(modernLight, 2.33);
  private readonly fill = new T.HemisphereLight("#c6e5f2", "#af7b8e", 1.29);
  private readonly bounce = new T.DirectionalLight("#b5d5fa", .55);
  private readonly ceilingLight = new T.SpotLight("#fff1ce", 16, 12, .92, .78, 1.8);
  private readonly practical = new T.PointLight("#ecc39a", 3, 5.5, 1.8);
  private readonly focus = new T.Vector3();

  constructor() {
    this.reservoir = new ReservoirStage(this.root);
    this.stallWaves = [-1, 0, 1].map((idx) => {
      const wave = new WaterSound(this.past.root);
      wave.root.position.set(idx * SPACING + .56, 1.28, DOOR_Z + .22);
      wave.root.visible = false;
      return wave;
    });
    this.key.position.set(-2.6, 4, 2.45);
    this.bounce.position.set(3, 2.1, -.9);
    this.ceilingLight.castShadow = true;
    this.ceilingLight.shadow.mapSize.set(1024, 1024);
    this.ceilingLight.shadow.camera.near = .19;
    this.ceilingLight.shadow.camera.far = 12;
    this.ceilingLight.shadow.bias = -.00018;
    this.ceilingLight.shadow.normalBias = .012;
    this.ceilingLight.shadow.intensity = .66;
    this.ceilingLight.shadow.radius = 3.0;
    this.key.shadow.mapSize.set(1024, 1024);
    const sunCamera = this.key.shadow.camera;
    sunCamera.left = sunCamera.bottom = -17;
    sunCamera.right = sunCamera.top = 17;
    sunCamera.far = 38;
    sunCamera.updateProjectionMatrix();
    this.key.shadow.normalBias = .021;
    this.key.shadow.intensity = .62;
    this.root.add(this.key, this.fill, this.bounce, this.ceilingLight, this.ceilingLight.target, this.practical);
  }

  update(time: number, camera: T.PerspectiveCamera, scene: T.Scene) {
    const {id, u, age} = shotAt(time);
    const isPast = ["flashback", "latch", "early", "cover", "again", "stalls"].includes(id);
    const isOffice = id === "approach" || id === "office";
    const isReservoir = id === "shortage";
    const isWorkshop = ["measure", "release", "playback"].includes(id);

    this.modern.root.visible = !isPast && !isOffice && !isReservoir && !isWorkshop;
    this.past.root.visible = isPast;
    this.office.root.visible = isOffice;
    this.reservoir.root.visible = isReservoir;
    this.workshop.root.visible = isWorkshop;
    this.office.door.rotation.y = id === "approach" ? -.92 * ease(u, .49, .96) : 0;
    this.visitor.root.visible = false;
    this.earlier.root.visible = false;
    this.coworker.root.visible = id === "cover";
    this.waterSound.root.visible = id === "cover";
    for (const w of this.stallWaves) w.root.visible = id === "stalls";
    this.engineer.root.visible = isWorkshop;
    camera.layers.enable(NOINK);
    camera.far = isReservoir ? 72 : 22;

    // Brighter, punchier Rick-style lighting across office, aisle, and workshop (eliminates muddy dark shots).
    const aisle = id === "cover" || id === "stalls" || id === "latch";
    this.key.position.set(isReservoir ? -5.5 : isWorkshop ? -3.4 : -2.6, isReservoir ? 7.6 : 4.2, isReservoir ? 5.8 : isWorkshop ? 2.6 : 2.65);
    this.key.color.copy(isWorkshop ? new T.Color("#fff0c4") : isPast || isOffice ? pastLight : modernLight);
    this.key.intensity = isReservoir ? 2.12 : isWorkshop ? 1.78 : isOffice ? 1.56 : aisle ? 1.38 : .86;
    this.key.castShadow = isReservoir;
    this.fill.intensity = isReservoir ? 1.04 : isWorkshop ? 1.32 : isOffice ? 1.28 : aisle ? 1.22 : 1.02;
    this.fill.color.set(isWorkshop ? "#d4edf5" : isOffice ? "#d6e4f7" : isPast ? "#e2d8f0" : "#bee0f2");
    this.fill.groundColor.set(isWorkshop ? "#9e8fa6" : "#9685a1");
    this.bounce.intensity = isReservoir ? .38 : isWorkshop ? .78 : .56;
    this.ceilingLight.visible = !isReservoir;
    const lightX = isWorkshop ? .15 : isOffice ? .40 : id === "latch" ? 2.35 : id === "stalls" ? -.30 : aisle ? 1.35 : -.30;
    this.ceilingLight.position.set(lightX, isWorkshop ? 2.86 : 3.12, isWorkshop ? 1.65 : aisle ? 3.45 : 1.73);
    this.ceilingLight.target.position.set(isWorkshop ? .10 : lightX + .16, 1.02, aisle ? 1.55 : .12);
    this.ceilingLight.color.set(isPast ? "#ffe2b8" : isOffice ? "#fff4dc" : "#fff0d2");
    this.ceilingLight.intensity = isWorkshop ? 21.5 : isOffice ? 22.0 : aisle ? 22.5 : 16.8;
    this.practical.visible = !isReservoir;
    this.practical.color.set(isWorkshop ? "#ffe0a4" : isPast || isOffice ? "#ffe3bd" : "#b8e8ee");
    this.practical.position.set(isWorkshop ? 1.82 : id === "stalls" ? .20 : aisle ? 3.40 : .43, isWorkshop ? 1.98 : 2.58, aisle ? 2.40 : .15);
    this.practical.intensity = isWorkshop ? 9.5 : aisle ? 8.2 : 2.2;
    scene.background = isPast || isOffice ? pastBackdrop
      : isReservoir ? dayBackdrop : isWorkshop ? workshopBackdrop : modernBackdrop;
    scene.fog = isReservoir ? reservoirHaze : null;

    const B = this.modern;
    const A = this.past;
    B.toilet.flush(time - EV.real);
    A.toilet.flush(time - (id === "again" ? EV.again : EV.early));
    const hookActivation = time >= EV.wave - .04 ? time - EV.wave : time - HOOK_SENSOR_TIME;
    const playing = id === "privacy" || id === "real" ? time - EV.privacy - .39 : hookActivation;
    B.speakers[0].sound(playing, id === "hook" && time < EV.wave - .04 ? HOOK_RUSH_LENGTH : FAKE_RUSH_LENGTH);
    A.setFaucet(id === "cover" && u > .62, time);

    // Neighboring stall door swings INWARD (+rad) so it closes cleanly flush to the jamb without ever blocking the lens!
    A.doors[0].rotation.y = 0;
    A.doors[1].rotation.y = 0;
    A.doors[2].rotation.y = id === "latch" ? .36 * (1 - ease(time, EV.latch - .32, EV.latch - .10)) : 0;
    // Animate the metallic sliding latch bolt and green->red occupancy indicator cleanly on EV.latch!
    const latchLock = ease(time, EV.latch - .14, EV.latch - .02);
    if (A.latches[2]) A.latches[2].position.x = id === "latch" ? lerp(1.32, 1.46, latchLock) : 1.40;
    for (const [index, flag] of A.occupancy.entries()) {
      if (id === "latch") {
        flag.color.set(index === 2 && latchLock > .45 ? "#ff5c47" : "#8dd4a6");
      } else if (id === "stalls") {
        const lit = ease(time, EV.stalls + index * .24, EV.stalls + index * .24 + .14);
        flag.color.set(lit > .45 ? "#ff5c47" : "#8dd4a6");
        // Subtle door rattle + bright flush sound waves bursting from each stall in sequence!
        const wAge = time - (EV.stalls + index * .24);
        const active = wAge > .02;
        this.stallWaves[index].update(Math.max(0, wAge), active ? 1.0 : 0);
        if (active && wAge < .25) {
          A.doors[index].rotation.y = Math.sin(wAge * 75) * .014 * (1 - wAge / .25);
        }
      } else {
        flag.color.set("#8dd4a6");
      }
    }
    B.doors[1].rotation.y = id === "hook" || id === "question" || id === "privacy" || id === "real" ? -1.49 : 0;

    let shot: CamShot;
    switch (id) {
      case "hook": {
        // Calm, purposeful Rick rhythm: only 3 clean glides across the 13s opening, with gentle capped push-ins
        // (~6-8% max) so every subject keeps comfortable breathing room instead of crowding the lens.
        const openA = dolly([.31, 1.46, 2.40], [.22, 1.11, .32], pushK(time, 0, .0014, .06), 56, -.022, 5);
        const openB = dolly([.06, 1.32, 1.72], [-.19, .50, .64], pushK(time, GLIDES.hookToBowl.end - .18, .0016, .06), 51, .018, 5);
        const stallC = dolly([.40, 1.48, 2.54], [.26, 1.18, .32], pushK(time, GLIDES.hookBackUp.end - .18, .0012, .08), 55, -.016, 4);
        const bowlD = dolly([-.05, 1.42, 1.48], [-.19, .48, .64], pushK(time, GLIDES.hookLookDown.end - .18, .0016, .07), 49, .024, 4);

        shot = openA;
        if (time >= GLIDES.hookToBowl.start) {
          shot = mixShot(shot, openB, rickEase(time, GLIDES.hookToBowl.start, GLIDES.hookToBowl.end));
        }
        if (time >= GLIDES.hookBackUp.start) {
          shot = mixShot(shot, stallC, rickEase(time, GLIDES.hookBackUp.start, GLIDES.hookBackUp.end));
        }
        if (time >= GLIDES.hookLookDown.start) {
          shot = mixShot(shot, bowlD, rickEase(time, GLIDES.hookLookDown.start, GLIDES.hookLookDown.end));
        }

        this.visitor.root.visible = true;
        cameraPose(camera, shot);

        const earlyReach = (.20 + .80 * ease(time, .08, HOOK_SENSOR_TIME - .04))
          * (1 - .82 * ease(time, EV.fake + .20, EV.fake + .78));
        const waveReach = gesture(time, EV.wave, .22);
        const reach = time < 3.4 ? earlyReach : waveReach;

        // Multi-beat expressive acting: no frozen 2-second O-mouth!
        const reactShock = time >= HOOK_SENSOR_TIME + .06 - LEAD && time < EV.fake + .22;
        const reactSkeptic = time >= EV.fake + .22 && time < 3.55;
        const listenCurious = time >= 7.25 - LEAD && time < EV.rush - LEAD;
        const rushSurprise = time >= EV.rush - LEAD && time < EV.lookDown + .35;
        const expression = reactShock ? "shock"
          : reactSkeptic ? "nervous"
          : listenCurious ? "neutral"
          : rushSurprise ? "shock"
          : "smile";

        const glanceDown1 = ease(time, HOOK_SENSOR_TIME + .06, EV.fake - .06) * (1 - ease(time, 3.40, 3.95));
        const lean1 = ease(time, EV.fake - .18, EV.fake + .30) * (1 - ease(time, 3.40, 4.00));
        const listenTilt = ease(time, 7.15, 7.75) * (1 - ease(time, EV.lookDown - .20, EV.lookDown + .04));
        const glanceDown2 = ease(time, EV.lookDown - .16, EV.lookDown + .05);

        const gaze = time < 3.95
          ? lerp(.10, -.95, glanceDown1)
          : lerp(-.25, -.88, listenTilt) * (1 - glanceDown2) - .95 * glanceDown2;
        const head = time < 3.95
          ? -.04 + .28 * lean1
          : -.03 - .14 * listenTilt + .26 * glanceDown2;
        const blinkAt = time < 1.55 ? HOOK_SENSOR_TIME + .04
          : time < 3.50 ? EV.fake + .20
          : time < 7.20 ? EV.wave + .40
          : time < 8.50 ? 7.25 - LEAD
          : time < 9.80 ? EV.rush - LEAD
          : EV.lookDown - LEAD;

        this.visitor.pose(camera, time, [.62 - .030 * lean1, .008, .31], expression, -1, false, .30 * lean1, {
          side: -1,
          tip: [MAIN_SPEAKER[0] - .025, 1.270 + .022 * waveReach, .248],
          amount: reach,
          crouch: .18 * lean1,
        }, {head, gaze, blinkAt});
        break;
      }
      case "question": {
        const roll = lerp(-.034, .020, rickEase(u, .20, .78));
        shot = dolly([-.46, 1.60, 1.78], [.17, 1.40, .66], pushK(time, EV.question, .0014, .07), 50, roll, 8);
        this.visitor.root.visible = true;
        cameraPose(camera, shot);
        this.visitor.pose(camera, time, [.17, .008, .66], u < .54 ? "nervous" : "neutral", -1, false,
          .27 + .39 * Math.sin(u * Math.PI), undefined, {
            head: -.23 + .32 * rickEase(u, .26, .80),
            gaze: -.83 + 1.52 * rickEase(u, .14, .58),
            blinkAt: EV.question + .54 * (EV.past - EV.question) - LEAD,
          });
        break;
      }
      case "approach": {
        const go = rickEase(u, 0, 1);
        shot = {
          pos: [2.49 - .16 * go, 1.52 + .13 * go, 4.54 - 2.20 * go],
          target: [1.46 + .14 * go, 1.22 + .22 * go, 1.45 - 2.48 * go],
          fov: 47 - 3 * go,
          roll: .030 * (1 - go),
          blur: 0,
        };
        cameraPose(camera, shot);
        const approach = ease(u, -.09, .97);
        this.officeVisitor.pose(camera, time, [.76 + .86 * approach, .008, 1.73 - 2.79 * approach],
          "smile", 1, approach < .996, 0, undefined, {walkDistance: approach * 2.91});
        this.clerks[0].pose(camera, time, [-.65, .008, -1.24], "stern", 0);
        this.clerks[1].pose(camera, time, [-2.25, .008, -1.25], "neutral", 1);
        break;
      }
      case "flashback": {
        // Raised target.y so her entire head & hair clip stay cleanly inside frame (no top crop!).
        shot = dolly([.42, 1.50, 1.60], [.14, 1.22, .50], pushK(time, EV.oldStall, .0014, .06), 64, .018, 0);
        this.earlier.root.visible = true;
        cameraPose(camera, shot);
        this.earlier.pose(camera, time, [.30 - .054 * u, .008, .82 - .15 * u], u > .64 ? "nervous" : "smile", -1, u < .81,
          .19, undefined, {head: -.085 + .22 * rickEase(u, .46, .90), gaze: -.73 + .95 * u, blinkAt: EV.oldStall + .64 * (EV.latch - .37 - EV.oldStall) - LEAD});
        break;
      }
      case "latch": {
        // Fixed 3/4 aisle framing: clearly shows the neighbor door closing flush, the chrome latch sliding,
        // and the occupancy indicator flipping from green to bright red right on EV.latch!
        shot = dolly([2.96, 1.26, 3.16], [2.36, 1.12, DOOR_Z + .08],
          pushK(time, EV.latch - .37, .0018, .05), 40, lerp(.028, -.008, u), 5);
        break;
      }
      case "early":
      case "again": {
        const first = id === "early";
        const onset = first ? EV.early : EV.again;
        const g = first ? GLIDES.earlyFlush : GLIDES.againFlush;
        const startA = first
          ? dolly([.38, 1.48, 1.60], [-.34, 1.08, .42], pushK(time, EV.early - .42, .0012, .05), 60, .020, 5)
          : dolly([.04, 1.54, 1.58], [-.32, 1.18, .44], pushK(time, EV.again - .30, .0012, .05), 60, .020, 5);
        const endB = first
          ? dolly([.02, 1.76, 1.48], [-.19, .50, .65], pushK(time, g.end - .15, .0015, .06), 53, -.014, 5)
          : dolly([.16, 1.76, 1.44], [-.19, .50, .65], pushK(time, g.end - .15, .0015, .06), 49, -.014, 5);
        shot = mixShot(startA, endB, rickEase(time, g.start, g.end));
        const press = gesture(time, onset, .08);
        this.earlier.root.visible = true;
        cameraPose(camera, shot);
        const follow = rickEase(time, g.start, g.end);
        this.earlier.pose(camera, time, [-.56, .008, .416], first ? "nervous" : "relief", 1, false, 0, {
          side: 1, tip: [-.317, .719 - .013 * press, .429], amount: press, crouch: .26,
        }, {head: .08 + .15 * follow - .13 * press, blinkAt: onset - LEAD});
        break;
      }
      case "cover": {
        const stallStart = dolly([-.36, 1.61, 4.02], [.19, 1.35, 1.72], pushK(time, EV.cover, .0012, .05), 53, -.016, 0);
        const basinEnd = dolly([2.92, 1.72, 3.74], [3.46, 1.36, 1.16], pushK(time, GLIDES.coverPan.end - .15, .0012, .07), 50, .014, 0);
        const slide = rickEase(time, GLIDES.coverPan.start, GLIDES.coverPan.end);
        shot = mixShot(stallStart, basinEnd, slide);
        const loud = 1 - .96 * ease(time, GLIDES.coverPan.start, GLIDES.coverPan.end + .45);
        this.waterSound.root.position.set(.38 + 2.50 * slide, 1.50 + .28 * slide, 1.90 - .52 * slide);
        this.waterSound.update(age, loud);
        cameraPose(camera, shot);
        const wash = ease(time, GLIDES.coverPan.end + .35, GLIDES.coverPan.end + 1.05);
        this.coworker.pose(camera, time, [3.34, .008, 1.19], time < GLIDES.coverPan.end + .55 ? "neutral" : "smile", 1, false, 0, {
          side: 1, tip: [3.67, .91 + .037 * Math.sin(age * 7.8), .71], amount: wash,
        }, {head: -.13 + .219 * wash, gaze: -1 + 1.52 * wash, blinkAt: GLIDES.coverPan.end + .50});
        break;
      }
      case "shortage": {
        const start = dolly([3.56, 4.07, 7.85], [-.47, 2.24, GAUGE_Z - 1.10], pushK(time, EV.shortage, .0010, .05), 54, .020, 0);
        const end = dolly([1.22, 1.58, 1.18], [GAUGE_X, -.24, GAUGE_Z], pushK(time, EV.shortage + 2.30, .0012, .06), 44, 0, 0);
        shot = mixShot(start, end, rickEase(u, .02, .76));
        this.reservoir.animate(age);
        break;
      }
      case "office": {
        const drift = rickEase(u, 0, 1);
        shot = {
          pos: [1.15 - .50 * drift, 1.99 - .36 * drift, 4.74 - 1.10 * drift],
          target: [-.86 - .65 * drift, 1.20, .72 - .29 * drift],
          fov: 52 + 4 * drift,
          roll: -.029 * (1 - drift),
          blur: 0,
        };
        cameraPose(camera, shot);
        this.officeVisitor.pose(camera, time, [-.97 + 2.58 * drift, .008, 2.91 - 1.06 * drift],
          "smile", 1, true, 0, undefined, {walkDistance: drift * 2.79});
        const keys = Math.sin(age * 19) * .11;
        const glance = ease(u, .22, .68);
        this.clerks[0].pose(camera, time, [-.62, .008, -1.25], u > .45 ? "neutral" : "stern", 1, false, .18 + keys,
          undefined, {head: -.06 + .16 * glance, gaze: lerp(-.4, .85, glance)});
        this.clerks[1].pose(camera, time, [-2.20, .008, .63], u > .35 ? "shock" : "smile", 1, false, .16 - keys,
          undefined, {head: .05 - .14 * glance, gaze: lerp(.1, .9, glance)});
        break;
      }
      case "stalls": {
        const left = dolly([-2.65, 1.48, 4.48], [-.42, 1.18, DOOR_Z], pushK(time, EV.stalls, .0012, .05), 57, -.020, 0);
        const right = dolly([-.32, 1.60, 4.18], [.88, 1.18, DOOR_Z], pushK(time, EV.stalls + 1.05, .0014, .05), 56, .014, 0);
        shot = mixShot(left, right, rickEase(u, .06, .78));
        break;
      }
      case "measure":
      case "release":
      case "playback": {
        // Balanced workshop framing: engineer + cylinders, full Otohime reveal, and clean hero speaker close-up
        // with comfortable breathing room (no over-zooming into the bezel!).
        const bench = dolly([-1.44, 1.72, 2.86], [-.76, 1.44, .36], pushK(time, EV.measure, .0011, .06), 51, -.026, 4);
        const revealMid = dolly([.84, 1.72, 3.16], [.86, 1.44, .18], pushK(time, GLIDES.benchToBox.end - .18, .0011, .07), 54, .018, 5);
        const boxTight = dolly([1.09, 1.50, 2.08], [1.07, 1.33, .22], pushK(time, GLIDES.boxClose.end - .15, .0013, .06), 46, 0, 6);
        shot = bench;
        if (time >= GLIDES.benchToBox.start) {
          shot = mixShot(shot, revealMid, rickEase(time, GLIDES.benchToBox.start, GLIDES.benchToBox.end));
        }
        if (time >= GLIDES.boxClose.start) {
          shot = mixShot(shot, boxTight, rickEase(time, GLIDES.boxClose.start, GLIDES.boxClose.end));
        }
        const drain = ease(time, EV.drain, EV.drain + 1.40);
        this.workshop.measure(drain, time - EV.drain);
        const demoStart = EV.playback - .35;
        this.workshop.speaker.sound(time - demoStart, FAKE_RUSH_LENGTH);
        this.workshop.revealSparkle(time - (EV.device - .18));
        cameraPose(camera, shot);

        const moveAcross = rickEase(time, GLIDES.benchToBox.start, GLIDES.benchToBox.end);
        const notice = ease(time, EV.drain - .22, EV.drain + .25) - ease(time, EV.drain + 1.15, EV.drain + 1.64);
        const present = ease(time, EV.device - .30, EV.device + .18) * (1 - ease(time, demoStart - .35, demoStart + .05));
        const testReach = ease(time, demoStart - .48, demoStart - .02) * (1 - ease(time, EV.playback + .35, EV.playback + .95));

        const engX = lerp(-.88, .28, moveAcross);
        const engY = .24;
        const engZ = lerp(-.36, -.24, moveAcross);
        const engExpr = time < GLIDES.benchToBox.start
          ? (notice > .45 ? "shock" : "stern")
          : time < EV.device - LEAD ? "smile"
          : time < demoStart - .20 ? "relief"
          : "smile";
        const engBlink = time < EV.drain + .5 ? EV.drain - LEAD
          : time < EV.device + .4 ? EV.device - LEAD
          : demoStart - .25;

        this.engineer.pose(camera, time, [engX, engY, engZ], engExpr, 1, false,
          time < GLIDES.benchToBox.start ? .16 + .28 * notice : .20 + .46 * present,
          testReach > .02 ? {
            side: 1,
            tip: [1.02, 1.30, .28],
            amount: testReach,
          } : undefined, {
            head: time < GLIDES.benchToBox.start ? .12 - .22 * notice : -.08 + .16 * present,
            gaze: time < GLIDES.benchToBox.start ? -.35 + .95 * notice : lerp(.35, .85, present),
            blinkAt: engBlink,
          });
        break;
      }
      case "privacy": {
        // Comfortable joyful medium CU on the visitor waving at the Otohime box.
        shot = dolly([.38, 1.45, 2.06], [.42, 1.26, .28], pushK(time, EV.privacy, .0013, .06), 52, -.018, 5);
        const reach = gesture(time, EV.privacy + .39, .18);
        this.visitor.root.visible = true;
        cameraPose(camera, shot);
        this.visitor.pose(camera, time, [.62, .008, .31], reach > .33 ? "smile" : "relief", -1, false, 0, {
          side: -1, tip: [MAIN_SPEAKER[0] - .025, 1.270, .248], amount: reach,
        }, {head: -.06 + .08 * u});
        break;
      }
      case "real": {
        const leverA = dolly([.04, 1.38, 1.98], [-.28, .92, .46], pushK(time, EV.real - .61, .0012, .05), 56, -.018, 5);
        const swirlB = dolly([.06, 1.32, 1.72], [-.19, .50, .64], pushK(time, GLIDES.realFlush.end - .18, .0016, .07), 51, .018, 5);
        shot = mixShot(leverA, swirlB, rickEase(time, GLIDES.realFlush.start, GLIDES.realFlush.end));
        const press = gesture(time, EV.real, .08);
        this.visitor.root.visible = true;
        cameraPose(camera, shot);
        this.visitor.pose(camera, time, [-.56, .008, .416], time < EV.real ? "smile" : "relief", 1, false, 0, {
          side: 1, tip: [-.317, .719 - .013 * press, .429], amount: press, crouch: .26,
        }, {head: .04 + .12 * rickEase(time, GLIDES.realFlush.start, GLIDES.realFlush.end), blinkAt: EV.real - LEAD});
        break;
      }
    }

    const finalShot = applyKick(shot, kickAt(time, IMPACT_KICKS));
    cameraPose(camera, finalShot);
    return {focus: this.focus.set(...finalShot.target), blur: finalShot.blur, warm: isPast || isOffice || isWorkshop};
  }
}
