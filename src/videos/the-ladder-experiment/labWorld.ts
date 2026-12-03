import * as T from "three";
import {Actor, Pool} from "../../../templates/bridge/cast";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex} from "../../../templates/bridge/paint";
import {bodyFront, type FrontOpts, type Outfit, INK, mix, type Pen} from "../../../templates/bridge/toon";
import {buildLab, FIRST_RUNG, LADDER_X, rungZ} from "./labSet";
import type {LabView} from "./previewShots";

const volunteer = (jacket: string, skin: string, hair: string, extra: Partial<Outfit> = {}): Outfit => ({
  jacket, skin, hair, hat: "hair", pants: "#4d5368", boots: "#352a3d", ...extra,
});
const security = (skin: string, build?: Outfit["build"]): Outfit => ({
  jacket: "#35526c", pants: "#383a52", boots: "#302838", cap: "#253952", hat: "cap",
  buttons: "#d0b782", belt: "#343a4a", skin, build,
});

const outfits = {
  climber: volunteer("#d0874c", "#f1c59f", "#3b2935", {boots: "#f0d9b2"}),
  green: volunteer("#709778", "#eab08a", "#352735", {build: "stout"}),
  blue: volunteer("#6594a9", "#b97953", "#33282f", {moustache: "#342532"}),
  rose: volunteer("#b86d77", "#f2ccad", "#8b4e42", {hairClip: "#efd284"}),
  sand: volunteer("#ac8a62", "#e9b290", "#4c3540", {hat: "cap", cap: "#9c785b"}),
  arrival: volunteer("#816caa", "#d89b75", "#332838", {hairClip: "#f0bb70"}),
  fridayTeal: volunteer("#4e9a97", "#ebbf9b", "#3e302c", {hat: "cap", cap: "#c66b55"}),
  fridayRed: volunteer("#b67365", "#b17d61", "#2e252d", {build: "stout"}),
  fridayGold: volunteer("#c49b50", "#edc09f", "#714536", {hairClip: "#799e9e"}),
  fridayBlue: volunteer("#6d86ac", "#d59d7a", "#513239", {moustache: "#704b37"}),
  fridayArrival: volunteer("#7c9c6e", "#f0c29e", "#47303c", {boots: "#e4cba8"}),
  guardNear: security("#ecc5a8", "stout"),
  guardFar: security("#c58a66"),
} satisfies Record<string, Outfit>;

type Role = keyof typeof outfits;
type Pose = FrontOpts & {badge?: boolean};
type Seat = readonly [x: number, z: number, yaw: number];

const seats: readonly Seat[] = [
  [-1.48, .12, .31], [-.75, .41, .12], [.01, .55, -.11], [.75, .36, -.28], [1.49, -.06, -.45],
];
const barricade: readonly Seat[] = [
  [-1.71, -.72, -.10], [-1.04, -.65, .17], [-.37, -.55, -.14], [.30, -.44, .22], [1.61, .29, -.49],
];
const fridayCrowd: readonly (readonly [Role, number, number])[] = [
  ["fridayTeal", -1.43, -1.14], ["fridayRed", -.79, -.44],
  ["fridayGold", -.25, -.86], ["fridayBlue", .45, -.58],
];
const earlyGroup = ["climber", "green", "blue", "rose", "sand"] as const;
const ease = (from: number, to: number, frame: number) => T.MathUtils.smoothstep(frame, from, to);

function seated(p: Pen, outfit: Outfit, pose: FrontOpts) {
  const leg = mix(outfit.pants, INK, .53);
  for (const direction of [-1, 1]) {
    const knee = 300 + direction * 77;
    const foot = knee + direction * 19;
    p.stroke([[300 + direction * 35, 728], [knee, 790], [foot, 960]], 13, leg);
    p.stroke([[foot, 961], [foot + direction * 24, 962]], 18, INK);
    p.stroke([[foot, 961], [foot + direction * 24, 962]], 14, outfit.boots);
  }
  p.g.save();
  p.g.translate(0, -174);
  p.clip([[0, 0], [600, 0], [600, 933], [0, 933]], () => bodyFront(p, outfit, {...pose, mode: "sit"}));
  p.g.restore();
}

function shadowTexture() {
  return ctex("lab actor contact", 128, 128, g => {
    const fade = g.createRadialGradient(64, 64, 4, 64, 64, 63);
    fade.addColorStop(0, "#31283ca0");
    fade.addColorStop(.42, "#31283c65");
    fade.addColorStop(1, "#31283c00");
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
  });
}

export class LabWorld {
  readonly root = new T.Group();
  private readonly set = buildLab(this.root);
  private readonly pool = new Pool();
  private readonly cast = new Map<Role, {actor: Actor; shadow: T.Mesh; seed: number}>();
  private readonly sky = new T.HemisphereLight("#cddaf7", "#a38ca1", 1.21);
  private readonly key = new T.DirectionalLight("#fff0d6", 1.82);
  private readonly bounce = new T.DirectionalLight("#a8c7ff", .32);
  private readonly alarmBounce = new T.PointLight("#ff594b", 0, 4, 2);
  private readonly focus = new T.Vector3();
  private readonly direction = new T.Vector3();

  constructor() {
    this.key.position.set(-3.9, 6.1, 3.6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1536, 1536);
    this.key.shadow.camera.left = this.key.shadow.camera.bottom = -5;
    this.key.shadow.camera.right = this.key.shadow.camera.top = 5;
    this.key.shadow.camera.far = 20;
    this.key.shadow.normalBias = .013;
    this.key.shadow.bias = -.00025;
    this.key.shadow.intensity = .74;
    this.key.shadow.camera.updateProjectionMatrix();
    this.bounce.position.set(4, 2.8, 1.1);
    this.alarmBounce.position.set(.22, 2.10, -1.42);
    this.root.add(this.sky, this.key, this.bounce, this.alarmBounce);

    const shadowMaterial = new T.MeshBasicMaterial({map: shadowTexture(), transparent: true, depthWrite: false});
    const shadowGeometry = new T.PlaneGeometry(.83, .56);
    shadowGeometry.rotateX(-Math.PI / 2);
    (Object.keys(outfits) as Role[]).forEach((role, index) => {
      const actor = new Actor(this.root);
      actor.mesh.castShadow = true;
      const shadow = new T.Mesh(shadowGeometry, shadowMaterial);
      shadow.layers.set(NOINK);
      shadow.visible = false;
      this.root.add(shadow);
      this.cast.set(role, {actor, shadow, seed: index * 11 + 3});
    });
  }

  update(shot: LabView, camera: T.PerspectiveCamera) {
    const {id, local, clock = local, variant = 0} = shot;
    const friday = id === "friday" || id === "grab" || id === "empty" || id === "write" || id === "sign";
    const parkedChairs = id === "setup" || id === "notice";
    const doorway = id === "escort" || id === "replacement" || id === "empty";
    this.sky.color.set(friday ? "#b8c5ee" : "#cddaf7");
    this.key.color.set(friday ? "#e9def2" : "#fff0d6");
    this.key.intensity = friday ? 1.51 : 1.82;
    this.set.door.rotation.y = id === "hook" ? -1.7 * ease(16, 39, local) * (variant === 1 ? 0 : 1) : doorway ? -1.7 : 0;
    const alarm = id === "hook" ? ease(8, 12, local) * (1 - .34 * ease(47, 91, local))
      : id === "escort" ? .62 * (1 - ease(15, 66, local)) : 0;
    this.set.alarmMaterial.emissiveIntensity = alarm * 3.9;
    this.set.alarm.intensity = alarm * 5.7;
    this.alarmBounce.intensity = id === "hook" && variant === 1 ? 3.9 * alarm : 0;
    this.set.sign.visible = id === "sign" || id === "write";
    const writing = id === "write";
    const writingStroke = ease(24, 64, local);
    this.set.sign.position.set(writing ? .75 : LADDER_X, writing ? .91 : .30, writing ? .18 : rungZ(FIRST_RUNG) + .133);
    this.set.sign.rotation.set(writing ? -.22 : 0, writing ? .1 : 0, writing ? -.13 : -.062);
    this.set.signText.visible = !writing || local >= 48;
    this.set.tapeStrips.visible = !writing;
    this.set.marker.visible = writing && local < 71;
    this.set.marker.position.set(-.44 + .83 * writingStroke, .04 + .045 * Math.sin(writingStroke * 11 * Math.PI), .05);
    this.set.marker.rotation.z = .48 + .11 * Math.sin(writingStroke * 11 * Math.PI);
    this.set.corridorLight.intensity = friday ? 8.5 : 16;

    camera.position.set(...shot.position);
    camera.lookAt(...shot.target);
    camera.fov = shot.fov;
    camera.rotateZ(shot.roll);
    camera.layers.enable(NOINK);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    for (const {actor, shadow} of this.cast.values()) {
      actor.mesh.visible = false;
      shadow.visible = false;
    }

    this.set.chairs.forEach((chair, i) => {
      const amount = id === "blockade" ? ease(9 + i * 3, 34 + i * 3, local) : friday || id === "relay" ? 1 : 0;
      const [x, z, yaw] = seats[i];
      const [toX, toZ, toYaw] = barricade[i];
      const pulledChair = (id === "friday" || id === "grab") && i === 3;
      const release = variant === 0 ? ease(34, 58, local) : ease(65, 85, local);
      const tug = pulledChair ? .17 * ease(10, 25, local) * (1 - release) : 0;
      chair.position.set(T.MathUtils.lerp(x, toX, amount) + tug, 0,
        pulledChair ? -.02 + tug : T.MathUtils.lerp(z, toZ, amount));
      chair.rotation.y = pulledChair ? -.49 + tug : T.MathUtils.lerp(yaw, toYaw, amount);
      chair.visible = parkedChairs || id === "blockade" || id === "friday" || id === "grab" || id === "relay"
        || (doorway && id !== "empty" && i === 4) || (writing && i === 3);
    });
    this.set.hands.forEach(({arm, approach}, index) => {
      const reach = ease(19 + index * 2, 29 + index, local);
      arm.visible = id === "grab" && reach > 0;
      arm.position.copy(approach).multiplyScalar(1 - reach);
    });

    switch (id) {
      case "hook": {
        const footLift = .39 + .45 * ease(0, 9, local);
        this.place("climber", LADDER_X - .29, rungZ(FIRST_RUNG) + .115, camera, {
          expr: local < 14 ? "neutral" : "shock", facing: 1, look: local < 14 ? .54 : .95,
          tilt: -4 + 7 * ease(16, 31, local), stance: {spread: .13, crouch: .03, raisedFoot: 1, footLift},
        });
        const enter = ease(23, 63, local);
        if (local >= 23 && variant === 0) {
          this.place("guardNear", 1.47 - .36 * enter, -3.88 + 1.02 * enter, camera, {
            expr: "stern", facing: -1, look: -.66, badge: true, mode: "stroll", phase: enter * 1.2,
          });
          this.place("guardFar", 2.19 - .23 * enter, -4.46 + 1.10 * enter, camera, {
            expr: "stern", facing: -1, look: -.48, badge: true, mode: "stroll", phase: enter * 1.15 + .5,
          });
        }
        break;
      }
      case "setup":
      case "notice": {
        const seating = variant === 0 ? earlyGroup : ["green", "blue", "rose", "sand", "climber"] as const;
        const activeSeat = variant === 0 ? 0 : 4;
        seating.forEach((original, i) => {
          const role = id === "notice" && i === activeSeat ? "arrival" : original;
          const [x, z] = seats[i];
          const seesCash = id === "notice" && i === activeSeat;
          const rises = seesCash && local >= 41;
          this.place(role, x, z + .025, camera, {
            mode: rises ? "stand" : "sit", expr: seesCash && local >= 27 ? "shock" : i === activeSeat ? "smile_closed" : "neutral",
            headTilt: seesCash ? -4 - 10 * ease(18, 33, local) : i < 2 ? -4 : 5,
            facing: i < 2 ? 1 : -1, look: i < 2 ? .42 : -.35, blink: (clock + i * 13) % 73 < 3,
            stance: rises ? {spread: .05, crouch: .27 * (1 - ease(41, 64, local))} : undefined,
          });
        });
        break;
      }
      case "escort": {
        const exit = Math.min(1, local / 82);
        const positions: Array<[Role, number, number]> = [["guardNear", -.43, .43], ["climber", 0, 0], ["guardFar", .43, -.38]];
        positions.forEach(([role, offset, depth], i) => {
          this.place(role, .59 + 1.36 * exit + offset * (1 - .70 * exit), -1.95 - 3.35 * exit + depth, camera, {
            expr: role === "climber" ? "nervous" : "stern", facing: exit < .55 ? 1 : -1,
            badge: role !== "climber", mode: "stroll", phase: exit * 4.1 + i * .17, tilt: -3,
          });
        });
        break;
      }
      case "replacement": {
        const exit = ease(0, 37, local);
        const arrive = ease(23, 79, local);
        if (variant === 0 || local < 38) this.place("guardFar", 2.32, -3.22 - 1.12 * exit, camera, {
          expr: "stern", facing: -1, badge: true, mode: "stroll", phase: exit,
        });
        if (local < 48 && variant === 0) this.place("climber", 1.73, -3.17 - 2.9 * exit, camera, {
          expr: "nervous", facing: 1, look: .64, mode: "stroll", phase: exit * 2.8,
        });
        if (local > 21) this.place("arrival", 1.77 - .33 * arrive, -4.71 + 1.87 * arrive, camera, {
          expr: "neutral", facing: -1, look: -.67, mode: "stroll", phase: arrive * 1.4, headTilt: -4,
        });
        break;
      }
      case "blockade": {
        earlyGroup.slice(1).forEach((role, i) => {
          const chair = this.set.chairs[i];
          const reach: -1 | 1 = i < 3 ? 1 : -1;
          this.place(role, chair.position.x - .11 + (i % 2) * .09, chair.position.z - .52 - (i % 2) * .11, camera, {
            expr: "stern", look: .83, facing: 1,
            tilt: 4 - i + 4 * ease(9, 23, local) * (1 - ease(34, 56, local)), headTilt: i % 2 ? 3 : -4,
            stance: {spread: .14, crouch: i % 2 ? .04 : .08}, blink: (clock + i * 9) % 109 < 3,
            gesture: {side: reach, pose: ([shoulder]) => [shoulder, [300 + 118 * reach, 590], [300 + 92 * reach, 574]]},
          });
        });
        this.place("arrival", 1.14, .38, camera, {
          expr: "shock", facing: -1, look: -.95, headTilt: 6,
          tilt: 2, stance: {spread: .13, crouch: .045},
          gesture: {side: -1, pose: ([shoulder]) => [shoulder, [193, 604], [151, 599]]},
        });
        break;
      }
      case "relay": {
        const returning = variant === 0 ? ["blue", "rose", "sand"] as const : ["fridayRed", "fridayGold", "fridayBlue"] as const;
        returning.forEach((role, i) => {
          const chair = this.set.chairs[i];
          this.place(role, chair.position.x, chair.position.z + .025, camera, {
            mode: "sit", expr: "nervous", facing: 1, look: .48, blink: (clock + i * 17) % 97 < 3,
          });
        });
        const pointing = ease(37, 55, local) * (1 - .72 * ease(73, 95, local));
        this.place("arrival", .08, -.55, camera, {
          expr: local >= 36 ? "stern" : "neutral", facing: 1, look: .65, headTilt: 3 - 8 * pointing,
          gesture: {side: -1, pose: ([shoulder, elbow, hand]) => [shoulder,
            [elbow[0] - 35 * pointing, elbow[1] - 61 * pointing], [hand[0] - 125 * pointing, hand[1] - 130 * pointing]]},
        });
        this.place("fridayTeal", 1.46 - .3 * ease(0, 42, local), .44 - .29 * ease(0, 42, local), camera, {
          expr: local < 45 ? "neutral" : "nervous", facing: -1, look: -.76, headTilt: -5,
          mode: local < 43 ? "stroll" : "stand", phase: ease(0, 42, local) * 1.3,
          blink: clock % 89 < 3,
        });
        break;
      }
      case "friday":
      case "grab": {
        const crowdStep = ease(16, 32, local);
        fridayCrowd.forEach(([role, x, z], i) => {
          const reach: -1 | 1 = i < 3 ? 1 : -1;
          const reachX = [484, 547, 480, 222][i];
          this.place(role, x + .13 * crowdStep * reach, z + .09 * crowdStep, camera, {
            expr: i === 3 ? "stern" : "nervous", look: .61 * reach, facing: reach, headTilt: 5 * reach,
            tilt: (3 + 4 * crowdStep) * reach, stance: {spread: .1, crouch: .07}, blink: (clock + i * 17) % 113 < 3,
            gesture: {side: reach, pose: ([shoulder]) => [shoulder, [(shoulder[0] + reachX) / 2, 571], [reachX, 562 + 10 * i]]},
          });
        });
        this.place("fridayArrival", 1.12 - .12 * ease(0, 23, local), .24, camera, {
          expr: local < 26 ? "neutral" : "nervous", facing: -1, look: -.86, tilt: -3 - 6 * crowdStep, headTilt: -8,
          stance: {spread: .13, crouch: .045}, blink: clock % 91 < 3,
          gesture: {side: -1, pose: ([shoulder]) => [shoulder, [165, 592], [93, 587]]},
        });
        break;
      }
      case "write":
        this.place("fridayArrival", .75, .01, camera, {
          expr: "neutral", headTilt: 10, look: -.13, tilt: 2, stance: {spread: .15, crouch: .36},
          gesture: {side: 1, pose: ([shoulder]) => [shoulder, [430, 597], [131 + 290 * writingStroke, 564]]},
        });
        break;
      case "empty":
      case "sign":
        break;
    }
    this.pool.flush();
    for (const {actor} of this.cast.values()) if (actor.mesh.visible) actor.bind();
    camera.getWorldDirection(this.direction);
    return Math.max(.28, this.focus.set(...shot.target).sub(camera.position).dot(this.direction));
  }

  private place(role: Role, x: number, z: number, camera: T.PerspectiveCamera, pose: Pose) {
    const player = this.cast.get(role)!;
    const {actor, shadow, seed} = player;
    const outfit = outfits[role];
    actor.mesh.position.set(x, .012, z);
    actor.mesh.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z);
    actor.mesh.scale.setScalar(role === "guardFar" ? 1.075 : 1);
    actor.mesh.visible = true;
    shadow.visible = true;
    shadow.position.set(x + .07, .009, z + .01);

    const signature = JSON.stringify(pose);
    actor.r = this.pool.req(`${role}|${signature}`, 600, 1000, 1, p => {
      const drawPose = {...pose, seed, light: -2.18};
      if (pose.mode === "sit") seated(p, outfit, drawPose);
      else bodyFront(p, outfit, {...drawPose, mode: pose.mode ?? "stand"});
      if (pose.badge) {
        p.poly([[318, 489], [352, 486], [351, 509], [319, 517]], "#dcba73", 3.5);
        p.stroke([[325, 498], [344, 495]], 3.6, "#8a704f");
      }
    });
  }
}
