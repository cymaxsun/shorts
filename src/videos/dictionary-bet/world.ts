import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex} from "../../../templates/bridge/paint";
import {Actor} from "./actors";
import {Books, Line, Point, Vehicle, box, coins, coinPouch, fork, group, material, shadow, table} from "./props";
import {backPorch, diagramStage, kitchen, yard} from "./sets";
import {coinPours, cue, ease, impact, mix, pageTurns, phase, shotAt} from "./story";

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const vector = (p: Point) => v(...p);

function arrow(parent: T.Object3D, color: string) {
  const root = group(parent);
  const head = new T.Shape([
    new T.Vector2(0, .102), new T.Vector2(.24, 0), new T.Vector2(0, -.102),
  ]);
  const fill = new T.MeshBasicMaterial({color, side:T.DoubleSide});
  const shaft = box(root, fill, [-.14, 0, 0], [.37, .068, .008]);
  const cap = new T.Mesh(new T.ShapeGeometry(head), fill);
  for (const piece of [shaft, cap]) piece.layers.set(NOINK);
  root.add(cap);
  return root;
}

function tireSmoke(parent: T.Object3D) {
  const map = ctex("dictionary-tire-smoke", 192, 192, (g) => {
    const gradient = g.createRadialGradient(100, 111, 24, 97, 94, 91);
    gradient.addColorStop(0, "#ded2d7");
    gradient.addColorStop(.69, "#e3cbd39e");
    gradient.addColorStop(1, "#f0d9c400");
    g.fillStyle = gradient;
    for (let j = 0; j < 7; j++) {
      const a = j / 7 * Math.PI * 2;
      g.beginPath();
      g.arc(96 + 47 * Math.cos(a), 96 + 43 * Math.sin(a), 40 + 4 * (j % 3), 0, Math.PI * 2);
      g.fill();
    }
  });
  return Array.from({length:16}, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({map, transparent:true, depthWrite:false}));
    sprite.layers.set(NOINK);
    parent.add(sprite);
    return sprite;
  });
}

function impactMark(parent: T.Object3D) {
  const map = ctex("dictionary-shin-impact", 192, 192, (g) => {
    g.translate(96,96);
    g.lineWidth = 9;
    g.lineCap = "round";
    g.strokeStyle = "#ffe2a1";
    for (const angle of [-1.80, -.98, -.26, .56, 1.29]) {
      g.beginPath();
      g.moveTo(Math.cos(angle) * 30, Math.sin(angle) * 30);
      g.lineTo(Math.cos(angle) * 70, Math.sin(angle) * 70);
      g.stroke();
    }
  });
  const sprite = new T.Sprite(new T.SpriteMaterial({map, transparent:true, depthWrite:false}));
  sprite.layers.set(NOINK);
  parent.add(sprite);
  return sprite;
}

export class DictionaryWorld {
  readonly root = new T.Group();
  private readonly kitchen = kitchen(this.root);
  private readonly yard = yard(this.root);
  private readonly porch = backPorch(this.root);
  private readonly lab = diagramStage(this.root);
  private readonly books = new Books(this.root);
  private readonly tableAction = group(this.root);
  private readonly table = table(this.tableAction);
  private readonly shinImpact = impactMark(this.tableAction);
  private readonly tableImpact = impactMark(this.tableAction);
  private readonly tableShadow = shadow(this.tableAction, 2.85, 1.8, .40);
  private readonly gold = coins(this.tableAction);
  private readonly tray = group(this.table, [0, .0625, .424]);
  private readonly pouches = [
    coinPouch(this.tableAction,"#b58963"), coinPouch(this.tableAction,"#a48386"),
  ];
  private readonly fork = fork(this.tableAction);
  private readonly actors = Array.from({length:4}, (_, i) => new Actor(this.root, i));
  private readonly pickups = [
    new Vehicle(this.yard, "#9d494c", "pickup"), new Vehicle(this.yard, "#477989", "pickup"),
  ];
  private readonly tow = new Vehicle(this.yard, "#dda746", "tow");
  private readonly car = new Vehicle(this.yard, "#55a092", "car");
  private readonly straps = Array.from({length:2}, () => new Line(this.yard, "#a66e50", .033));
  private readonly sling = Array.from({length:3}, () => new Line(this.yard, "#454252", .026));
  private readonly smoke = tireSmoke(this.yard);
  private readonly pulls = [arrow(this.lab, "#f6bd65"), arrow(this.lab, "#f6bd65")];
  private readonly squeeze = [arrow(this.lab, "#88d8d5"), arrow(this.lab, "#88d8d5")];
  private readonly sun = new T.DirectionalLight("#fff0d6", 2.06);
  private readonly fill = new T.HemisphereLight("#e5edf3", "#ac8698", 1.16);
  private readonly spot = new T.PointLight("#ffddae", 6.7, 5.4, 2);
  private readonly fog = new T.Fog("#d4aaa6", 18, 74);

  constructor() {
    this.root.add(this.sun, this.fill, this.spot);
    this.spot.position.set(.1, 3.02, .03);
    this.table.position.set(0, 1.12, 0);
    this.fork.rotation.y = 1.27;
    const trayBottom = material("#4f7f78");
    const trayRim = material("#72968a");
    box(this.tray, trayBottom, [0, .009, 0], [1.56, .018, .365]);
    for (const sign of [-1, 1]) {
      box(this.tray, trayRim, [sign * .778, .024, 0], [.024, .048, .369]);
      box(this.tray, trayRim, [0, .024, sign * .182], [1.58, .048, .023]);
    }
  }

  update(t: number, camera: T.PerspectiveCamera, scene: T.Scene) {
    const {shot, camera: view} = shotAt(t);
    const isOutside = shot.set === "outside";
    const isLab = shot.set === "diagram";
    const isPorch = shot.set === "porch";
    this.kitchen.root.visible = shot.set === "inside";
    this.yard.visible = isOutside;
    this.porch.visible = isPorch;
    this.tableAction.visible = !isOutside && !isLab;
    this.tray.visible = isPorch;
    this.lab.visible = isLab;
    this.actors.forEach(a => a.hide());
    this.spot.visible = !isOutside && !isLab && !isPorch;
    this.fork.visible = shot.id === "payoff" && t >= cue.offer - .10;
    scene.fog = isOutside ? this.fog : null;

    const morning = shot.id === "hook" || shot.id === "detail";
    const daylight = morning ? ease(t, .05, cue.wager - .32) : 1;
    this.kitchen.windowLight.color.setRGB(mix(.79,1,daylight),mix(.87,.90,daylight),mix(1,.74,daylight));
    this.spot.intensity = mix(1.8, 6.1, daylight);
    this.sun.position.set(isOutside || isPorch ? -7 : -3, isOutside || isPorch ? 5 : 8, isOutside ? 1.5 : isPorch ? 3.2 : 5);
    this.sun.color.set(isOutside || isPorch ? "#ffd899" : isLab ? "#e3f4ff" : "#fff0d6");
    this.sun.intensity = isOutside || isPorch ? 2.20 : isLab ? 2.20 : mix(2.42,1.70,daylight);
    this.fill.intensity = isOutside ? 1.90 : isPorch ? 1.50 : isLab ? 1.32 : 1.15;
    this.fill.color.set(isOutside || isPorch ? "#eae2f6" : isLab ? "#b9e1fa" : "#d9ecf2");

    const kick = .012 * impact(t, cue.shin) + .051 * impact(t, cue.tableImpact)
      + .026 * impact(t, cue.floor) + .020 * impact(t, cue.smoke);
    camera.layers.enable(NOINK);
    camera.position.set(view.pos[0] + kick, view.pos[1] - kick * .65, view.pos[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(...view.look);
    camera.rotateZ(view.roll + kick * .85);
    if (camera.fov !== view.fov) {
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();

    this.books.root.rotation.set(0, 0, 0);
    this.books.root.scale.setScalar(1);
    this.books.root.visible = true;
    if (isLab) this.explain(t);
    else if (isOutside) this.outside(t, shot.id, camera);
    else this.inside(t, shot.id, camera);

    const focus = ["hook", "detail", "suspended"].includes(shot.id) || isLab
      ? this.books.root.position.clone() : vector(view.look);
    return {focus, blur: shot.blur, light: isOutside || isPorch ? "golden" as const : "day" as const};
  }

  private inside(t: number, shot: string, camera: T.PerspectiveCamera) {
    const isHook = shot === "hook" || shot === "detail";
    const isTip = shot === "tip" || shot === "landing";
    const isEnding = shot === "payoff";
    const betting = shot === "gold" || shot === "laugh";
    const isPull = shot === "pull" || shot === "shin";
    this.kitchen.chairs.forEach(({chair, x, z}, index) => {
      const clear = isPull || isTip;
      chair.position.set(clear ? [-3.45, 3.25, 2.46][index] : x, 0,
        clear ? [-.99, -1.37, -1.97][index] : z);
    });
    const effort = ease(t, cue.yank - .13, cue.yank + .22) *
      (1 - ease(t, cue.shin - .10, cue.shin + .13));
    const initialYank = ease(t, cue.yank + .03, cue.yank + .38);
    const drag = ease(t, cue.drag - .06, cue.shin);
    const pull1 = isPull ? .22 * initialYank + .78 * drag : Number(isTip);
    const pullBack = isPull ? .045 * Math.sin(Math.PI * ease(t, cue.yank - .45, cue.yank)) : 0;
    const oppose = isTip ? ease(t, cue.both - .05, cue.both + .53) * (1 - ease(t, cue.tip + .07, cue.tip + .51)) : 0;
    const contactAngle = -1.4133;
    const tiltAt = (time: number) => {
      const fall = phase(time, cue.tip - .18, cue.tableImpact);
      return contactAngle * fall ** 1.52 +
        (-Math.PI / 2 - contactAngle) * ease(time, cue.tableImpact, cue.tableImpact + .27);
    };
    const angle = isTip ? tiltAt(t) : 0;
    const tip = Math.min(1, angle / contactAngle);
    const release = cue.tip + .44;
    const fall = isTip ? phase(t, release, cue.floor) : 0;
    const collect = isEnding ? ease(t, cue.collect - .11, cue.collect + .46) : 0;
    const offer = isEnding ? ease(t, cue.offer - .035, cue.fork - .34) : 0;

    // Rotate about the feet until the tabletop edge touches down, then finish
    // the turn around the edge so the wood never swings through the tiles.
    const foot = v(.92 + .13 * pull1, .020, -.02 - .28 * pull1);
    const footToTop = v(-.92, 1.10, .02);
    const tiltAxis = v(0, 0, 1);
    const edge = v(1.105, -.0625, 0);
    const edgeContact = footToTop.clone().add(edge).applyAxisAngle(tiltAxis, contactAngle).add(foot);
    edgeContact.z -= .10;
    const tableCenter = (time: number) => {
      const pastAngle = tiltAt(time);
      if (time < cue.tableImpact) {
        const center = foot.clone().add(footToTop.clone().applyAxisAngle(tiltAxis, pastAngle));
        center.z -= .10 * Math.min(1, pastAngle / contactAngle);
        return center;
      }
      const settling = phase(time, cue.tableImpact, cue.tableImpact + .23);
      const hop = .037 * Math.sin(Math.PI * settling) * (1 - settling);
      return edge.clone().negate().applyAxisAngle(tiltAxis, pastAngle).add(edgeContact)
        .add(v(.027 * settling, hop, 0));
    };
    const onTippingTable = (local: T.Vector3, time: number) =>
      local.applyAxisAngle(tiltAxis, tiltAt(time)).add(tableCenter(time));
    this.table.position.copy(isTip ? tableCenter(t) : foot.clone().add(footToTop));
    this.table.position.x -= pullBack;
    this.table.rotation.set(0, isPull ? -.036 * pull1 : 0, angle);

    const slam = phase(t, cue.tableImpact, cue.tableImpact + .22);
    this.tableImpact.visible = isTip && t >= cue.tableImpact && slam < 1;
    this.tableImpact.position.set(edgeContact.x + .045, .095, edgeContact.z + .58);
    this.tableImpact.material.rotation = .24;
    this.tableImpact.material.opacity = .89 * (1 - slam);
    this.tableImpact.scale.setScalar(.27 + .61 * slam);
    const hit = phase(t, cue.shin, cue.shin + .19);
    this.shinImpact.visible = shot === "shin" && t >= cue.shin && hit < 1;
    this.shinImpact.position.set(1.13, .43, -.75);
    this.shinImpact.scale.setScalar(.15 + .26 * hit);
    this.shinImpact.material.rotation = -.22;
    this.shinImpact.material.opacity = .91 * (1 - hit);
    this.table.scale.x = isHook ? 1.28 : 1;
    this.table.updateMatrixWorld(true);
    this.tableShadow.position.x = this.table.position.x;
    const pouchPose = (time: number, i: number) => {
      const side = i === 0 ? -1 : 1;
      const start = cue.gold - .38 + i * .16;
      const raise = ease(time, start, start + .39);
      const withdraw = ease(time, start + .66, start + 1.01);
      return {
        position: v(side * (.84 - .34 * raise + .43 * withdraw), 1.44 + .26 * raise - .28 * withdraw, -.21 + .54 * raise - .15 * withdraw),
        rotation: new T.Euler(.28 + .34 * raise, 0, side * (raise - withdraw) * 1.83),
        visible: time >= start - .08 && time < start + 1.01,
      };
    };
    this.pouches.forEach((bag, i) => {
      const pose = pouchPose(t, i);
      bag.visible = shot === "gold" && pose.visible;
      bag.position.copy(pose.position);
      bag.rotation.copy(pose.rotation);
      bag.updateWorldMatrix(true, false);
    });

    this.gold.root.visible = !isHook && shot !== "call";
    const coinScale = .62;
    const coinRadius = .087 * coinScale;
    const tabletop = .0625;
    const halfThickness = .020 * coinScale;
    const contact = tabletop + halfThickness + .003;
    const trayContact = contact + .018;
    this.gold.pieces.forEach((coin, i) => {
      const angle = i * 2.399;
      const ring = (i % 8) / 8;
      const {side, release: onset, land} = coinPours[i];
      const flight = phase(t, onset, land);
      const settle = phase(t, land, land + .16);
      const column = (i % 13) % 7;
      const row = Math.floor((i % 13) / 7) + (i % 2);
      const gridRow = Math.floor(i / 9);
      const gridColumn = i % 9;
      const jitter = .006 * Math.sin(angle);
      const local = betting
        ? v((gridColumn - 4) * .147 + (gridRow % 2 - .5) * .065 + jitter, trayContact, .424 + (gridRow - 1) * .110 + .004 * Math.cos(angle))
        : v(-.53 + (column - 3) * .123 + jitter, contact + Math.floor(i / 21) * .028,
          .20 + (row % 3) * .119 + .005 * Math.cos(angle));
      if (isEnding) {
        local.x = mix(local.x, -.81, collect);
        local.y += .22 * collect;
        local.z = mix(local.z, .33, collect);
      }
      let position = this.table.localToWorld(local.clone());
      let tumble = 0;
      let normal = 0;
      if (betting && t >= onset && flight < 1) {
        const source = pouchPose(onset, side);
        const mouth = v(0, .326, 0).applyEuler(source.rotation).add(source.position);
        tumble = .69 * Math.sin(Math.PI * flight) * (side ? 1 : -1);
        position = mouth.lerp(position, flight ** 1.74);
        position.y = Math.max(position.y, this.table.position.y + trayContact + coinRadius * Math.abs(Math.sin(tumble)));
      } else if (betting) {
        tumble = .27 * Math.sin(Math.PI * settle);
        position.y += Math.sin(Math.PI * settle) * .031 + coinRadius * Math.abs(Math.sin(tumble));
      }
      if (isTip && t > cue.tip - .02) {
        const start = cue.tip - .02 + (i % 9) * .028;
        const leaves = start + .61 + (i % 4) * .027;
        const slide = phase(t,start,leaves);
        const edge = v(.87 + .27 * Math.cos(angle), contact, .70 + .13 * Math.sin(angle));
        const slideLocal = local.clone().lerp(edge, slide ** 1.65);
        position.copy(onTippingTable(slideLocal,t));
        normal = tiltAt(t);
        if (t > leaves) {
          const departure = onTippingTable(edge,leaves);
          const dropTime = .32 + (i % 6) * .045;
          const drop = phase(t,leaves,leaves + dropTime);
          const scatter = ease(t,leaves + dropTime,leaves + dropTime + .25);
          normal = tiltAt(leaves) * (1 - drop);
          tumble = (1 - scatter) * Math.sin(Math.PI * drop) * (3.6 + i % 4 * .37);
          position.set(departure.x + .28 * drop + Math.sin(angle) * .27 * (drop + .30 * scatter),
            Math.max(halfThickness + .004 + coinRadius * Math.abs(Math.sin(normal + tumble)),
              mix(departure.y, .019 + i % 3 * .003, drop ** 1.54) + Math.sin(Math.PI * drop) * .031),
            departure.z + (.37 + .31 * ring) * (drop + .38 * scatter));
        }
      }
      coin.visible = (isEnding && collect < .95) || (!isEnding && t >= onset);
      coin.position.copy(position);
      coin.scale.setScalar(coinScale);
      coin.rotation.set(0, angle + tumble * .54, normal + tumble);
    });

    const base = v(-.053 + .46 * offer, .066, betting ? -.22 : -.08);
    if (isTip) {
      const travelAt = (time: number) => ease(time, cue.tip + .13, release);
      if (t < release) {
        const slide = travelAt(t);
        base.x += .29 * slide;
        base.z += .665 * slide;
        this.books.root.position.copy(onTippingTable(base,t));
        this.books.root.rotation.z = angle;
      } else {
        const before = tiltAt(release);
        const departure = onTippingTable(base.add(v(.29, 0, .665)),release);
        const landingX = 1.07;
        const airborneAngle = (before - .14 * Math.sin(Math.PI * fall)) * (1 - fall ** 2);
        const safeY = .019 + Math.abs(Math.sin(airborneAngle)) * .60;
        this.books.root.position.set(mix(departure.x, landingX, fall), Math.max(safeY,
          mix(departure.y, .019, fall ** 1.50)) + .049 * Math.sin(Math.PI * fall),
          mix(departure.z, .89, fall));
        this.books.root.rotation.z = airborneAngle + .029 * impact(t, cue.floor);
        if (t >= cue.floor) {
          const skid = ease(t, cue.floor, cue.floor + .45);
          this.books.root.position.x += .13 * skid;
          this.books.root.position.y += .057 * Math.sin(Math.PI * phase(t, cue.floor, cue.floor + .19));
        }
      }
    } else {
      this.books.root.position.copy(this.table.localToWorld(base));
      this.books.root.rotation.y = isHook ? .027 : this.table.rotation.y + .14 * offer;
    }
    const turns = isHook ? pageTurns(t) : null;
    this.books.pose(turns);
    this.books.root.updateWorldMatrix(true, false);
    this.books.root.visible = shot !== "call";

    const host = this.actors[0], dave = this.actors[1], friend = this.actors[2], pal = this.actors[3];
    if (isHook) {
      const grip = this.books.pageGrip();
      const turn = turns ?? 0;
      const fraction = turn % 1;
      const hold = ease(fraction, 0, .19) * (1 - ease(fraction, .81, 1));
      const hand = v(0, 1.42, -.44);
      if (grip) hand.lerp(new T.Vector3(...grip), hold);
      const sway = hand.x * .14;
      host.pose(camera, t, sway, -.82, "stern", Math.max(-.45, Math.min(.45, hand.x * .64)), -sway * .48,
        hand.toArray() as Point, "#fae6d2", 0, .035 * hold, Math.floor(turn) % 2 ? 1 : -1);
      return;
    }
    if (shot === "call") {
      const point = ease(t, cue.call, cue.trucks - .8);
      dave.pose(camera, t, .82, -.57, t < cue.call + .65 ? "dazed" : "stern", -.38, -.08,
        [.62 - .53 * point, 1.45 + .39 * point, -.68]);
      return;
    }
    if (isEnding) {
      const hand = v(-.48 - .31 * collect, 1.28 + .21 * collect, .35);
      const pushPoint = this.books.root.localToWorld(v(-.50, .22, .04));
      hand.lerp(pushPoint, ease(t, cue.offer - .33, cue.offer + .09));
      const resting = v(-.32, 1.35, -.19);
      hand.lerp(resting, ease(t, cue.fork - .42, cue.fork + .09));
      host.pose(camera, t, -.57 + .13 * offer, -.67, "grin", .38, -.12 * offer + .09 * collect,
        hand.toArray() as Point);
      const flinch = ease(t, cue.fork - .1, cue.fork + .30);
      dave.pose(camera, t, .82 + .10 * flinch, -.54, "nervous", -.38 + .25 * flinch, .026 - .15 * flinch,
        undefined, "#f8ded0", 0, .028 * Math.sin(Math.PI * flinch));
      friend.pose(camera, t, 1.33, -.98, "grin", -.23, -.01, undefined, "#ead8df");
      pal.pose(camera, t, -1.33, -1.08, "grin", .35, .026, undefined, "#efdfdc");
      this.fork.position.set(.50 + .28 * ease(t, cue.fork - .30, cue.fork + .12), 1.212, .55);
      return;
    }
    const spine = (sign: number, height: number, depth: number) =>
      this.books.root.localToWorld(v(sign * .594, height, depth));
    const point = (vector: T.Vector3) => vector.toArray() as Point;
    if (isPull) {
      const clasp = ease(t, cue.pull + .02, cue.yank - .30);
      const recoil = ease(t, cue.shin - .015, cue.shin + .14);
      const kickFoot = Math.sin(Math.PI * phase(t, cue.shin, cue.shin + .39));
      const x = .29 + .42 * pull1 + .21 * recoil;
      const left = v(x - .25, 1.21, -.59).lerp(spine(-1, .411, -.12), clasp);
      const right = v(x + .24, 1.23, -.56).lerp(spine(1, .446, -.10), clasp);
      left.lerp(v(x + .10, .59 + .075 * kickFoot, -.75), recoil);
      right.lerp(v(x + .26, .57 + .093 * kickFoot, -.85), recoil);
      dave.pose(camera, t, x, -.76 - .13 * recoil,
        t < cue.yank ? "grin" : t < cue.shin ? "stern" : "shock",
        -.23 - .12 * recoil, -.16 * clasp + .35 * effort - .27 * recoil,
        {left:point(left),right:point(right)}, "#ffe3ce", 0, .032 * kickFoot, undefined,
        {spread:.12 + .15 * effort, crouch:.08 * clasp + .25 * recoil, raisedFoot:1, footLift:.55 * kickFoot});
      if (shot !== "shin") host.pose(camera, t, -.74, -.78, "grin", .38, -.04);
      return;
    }
    if (isTip) {
      const steps = ease(t, cue.help, cue.both - .15);
      const reach = ease(t, cue.help + .53, cue.both - .08);
      const releaseHand = ease(t, release - .12, release + .22);
      const stagger = ease(t, release - .02, release + .40);
      const pulse = .5 + .5 * Math.sin((t - cue.both) * 26);
      const leftX = -1.68 + .35 * steps - .16 * oppose - .15 * stagger;
      const rightX = .92 + .43 * steps + .17 * oppose + .19 * stagger;
      const leftGrip = (z: number) => {
        const palm = v(leftX + .13, 1.26, -.01 + z).lerp(spine(-1, .212 + .16 * (z + .18), z), reach);
        return point(palm.lerp(v(leftX + .15, 1.33, .36 + z), releaseHand));
      };
      const rightGrip = (z: number) => {
        const palm = v(rightX - .20, 1.25, .01 + z).lerp(spine(1, .21 + .16 * (z + .18), z), reach);
        return point(palm.lerp(v(rightX + .04, 1.26, .31 + z), releaseHand));
      };
      const walking = steps > .002 && steps < .998 ? steps * 1.52 : 0;
      friend.pose(camera, t, leftX, -.41 + .36 * steps, t < cue.tip ? "stern" : "shock",
        .42, .11 * reach - (.25 + .075 * pulse) * oppose - .19 * stagger,
        {left:leftGrip(-.24),right:leftGrip(.22)}, "#f3e3dd", walking, 0, undefined,
        {spread:.09 + .23 * oppose, crouch:.10 + .17 * oppose});
      const signaling = t < cue.help + .55;
      const targets = signaling
        ? point(v(.68 - .34 * ease(t, cue.help, cue.help + .34), 1.59, -.45))
        : {left:rightGrip(.22),right:rightGrip(-.24)};
      dave.pose(camera, t, rightX, -.88 + .84 * steps, t < cue.both ? "nervous" : t < cue.tip ? "stern" : "shock",
        -.39, -.11 * reach + (.24 + .067 * pulse) * oppose + .21 * stagger,
        targets, "#ffe3ce", walking, 0, undefined,
        {spread:.09 + .24 * oppose, crouch:.10 + .24 * oppose + .10 * stagger});
      host.pose(camera, t, -.21, -1.53, oppose > .3 || tip > .04 ? "shock" : "grin",
        .10 + .24 * tip, -.16 * tip);
      return;
    }
    const laughing = shot === "laugh";
    const bagHeld = (i: number) => this.pouches[i].visible
      ? this.pouches[i].localToWorld(v(0,.090,.041)).toArray() as Point : undefined;
    host.pose(camera, t, -.56, -.85, "grin", .35, .026, bagHeld(0));
    const boast = laughing ? ease(t,cue.dare-.10,cue.dare+.49) : 0;
    const boastHand: Point | undefined = boast ? [.47 - boast*.22, 1.35 + .34 * boast, -.29 + .24 * boast] : bagHeld(1);
    dave.pose(camera, t, .61, -.78, laughing && t < cue.dare ? "laugh" : "grin", -.40 + .18*boast,
      -.04 - .10*boast, boastHand);
    friend.pose(camera, t, 1.57, -.56, t >= cue.laughs && t < cue.dare ? "laugh" : "grin",
      -.28, .032, undefined, "#e4dde7");
    pal.pose(camera, t, -1.56, -.51, t >= cue.laughs && t < cue.dare ? "laugh" : "grin", .34, .02,
      undefined, "#efdfdc");
  }

  private outside(t: number, shot: string, camera: T.PerspectiveCamera) {
    const pickups = shot === "trucks" || shot === "tires" || shot === "reaction";
    const lowering = shot === "lower";
    this.pickups.forEach(v => { v.root.visible = pickups; });
    this.tow.root.visible = !pickups;
    this.car.root.visible = !pickups;
    if (!pickups) this.straps.forEach(line => line.pose([0, -5, 0], [.005, -5, 0]));
    if (pickups) {
      this.sling.forEach(line => line.pose([0, -5, 0], [.005, -5, 0]));
      const acceleration = ease(t, cue.trucks + .24, cue.smoke - .16);
      const tension = acceleration * (.91 + Math.sin(t * 28) * .09);
      const offset = .18 * tension;
      const spin = Math.max(0, t - cue.trucks - .19) ** 1.25 * 6.3;
      this.pickups[0].pose(-3.33 - offset, 0, Math.PI, spin, 0, -.018 * tension, .017 * Math.sin(t * 25) * tension);
      this.pickups[1].pose(3.33 + offset, 0, 0, -spin, 0, -.020 * tension, .019 * Math.sin(t * 23) * tension);
      this.books.root.position.set(.021 * Math.sin(t * 23) * tension, .31 + tension * .047, 0);
      this.books.root.rotation.z = Math.sin(t * 32) * .030 * tension;
      this.books.pose(null, false, .10 * tension);
      this.straps[0].pose([-(1.24 + offset), .57, 0], [-.59, .49, 0]);
      this.straps[1].pose([1.24 + offset, .57, 0], [.59, .49, 0]);
      this.smoke.forEach((sprite, i) => {
        const sign = i < 8 ? -1 : 1;
        const age = t - cue.smoke - i % 8 * .069 + .044;
        const progress = Math.max(0, age * (.79 + .09 * (i % 3))) % 1;
        sprite.visible = age > 0;
        sprite.position.set(sign * (2.26 - .73 * progress) + .14 * Math.sin(i * 2.11),
          .18 + 1.42 * progress, (i % 3 === 0 ? -.75 : 1.0) + .26 * progress + .19 * (i % 2));
        const scale = .40 + 1.54 * progress;
        sprite.scale.set(scale * 1.22, scale, 1);
        sprite.material.opacity = .59 * Math.sin(Math.PI * progress) ** 1.30;
        sprite.material.rotation = .36 * i + .45 * progress;
      });
      if (shot === "reaction") {
        this.actors[1].pose(camera, t, 1.24, 1.88, "dazed", -.35, -.045, undefined, "#f1dac9");
        this.actors[2].pose(camera, t, .52, 1.65, "shock", -.4, .02, undefined, "#dbcbd8");
      }
      return;
    }

    this.smoke.forEach(sprite => { sprite.visible = false; });
    const tension = ease(t, cue.tow + .19, cue.lift - .68);
    const lift = lowering ? 1 - ease(t, cue.lower - .03, cue.collect - .23)
      : ease(t, cue.lift - .83, cue.lift + .37);
    const bob = lift * Math.sin((t - cue.lift) * 5) * .024;
    const pitch = -.073 * lift + bob - .038 * tension * (1 - lift);
    this.tow.pose(3.66, 0, 0, 0);
    this.car.pose(.08 + lift * .035, 0, 0, .08 * tension, lift * 1.02 + .032 * tension, pitch);
    this.books.root.rotation.z = -Math.PI / 2 + bob * 1.35;
    this.books.root.position.set(-.098 + bob, 2.35 + lift * .73, 0);
    this.books.root.scale.setScalar(.88);
    this.books.pose();
    this.books.root.updateMatrixWorld(true);
    this.car.root.updateMatrixWorld(true);
    const bookTop = this.books.root.localToWorld(new T.Vector3(-.61, .14, 0)).toArray() as Point;
    const bookBase = this.books.root.localToWorld(new T.Vector3(.60, .14, 0)).toArray() as Point;
    const hitch = this.car.body.localToWorld(new T.Vector3(1.50, .68, 0)).toArray() as Point;
    const back = this.car.body.localToWorld(new T.Vector3(-1.51, .67, 0)).toArray() as Point;
    this.sling[0].pose([.01, 4.50, 0], bookTop);
    this.sling[1].pose(bookBase, hitch);
    this.sling[2].pose(bookBase, back);
    if (shot === "tow") {
      this.actors[0].pose(camera, t, -1.84, .28, lift > .56 ? "shock" : "grin", .40, 0, undefined, "#f6dfd0");
      this.actors[1].pose(camera, t, -2.38, -.03, "shock", .40, -.02, undefined, "#f1d6d1");
    }
  }

  private explain(t: number) {
    const fan = ease(t, cue.fan - .13, cue.press - .09);
    const pressure = .42 * ease(t, cue.press - .12, cue.press + .78) +
      .55 * ease(t, cue.harder - .12, cue.harder + .73);
    const count = ease(t, cue.hundreds - .26, cue.hundreds + .67);
    this.books.root.position.set(0, -.06, .13);
    this.books.root.scale.set(1 + .04 * count, 1 + .15 * count, 1);
    this.books.pose(null, true, pressure);
    this.pulls.forEach((item, i) => {
      const sign = i ? -1 : 1;
      item.visible = t >= cue.press - .15;
      item.position.set(sign * (.64 + .20 * pressure), .45 + .05 * count, .605);
      item.rotation.z = i ? Math.PI : 0;
      item.scale.setScalar(.49 + pressure * .37);
    });
    this.squeeze.forEach((item, i) => {
      item.visible = t >= cue.press + .37;
      item.position.set(.05 * (i ? -1 : 1), i ? -.18 + .09 * pressure : .58 - .12 * pressure, .625);
      item.rotation.z = i ? Math.PI / 2 : -Math.PI / 2;
      item.scale.setScalar(.39 + .47 * pressure);
    });
    this.books.root.rotation.y = .14 * (1 - fan) - .12 * count;
    this.books.root.rotation.z = .022 * (1 - fan);
  }
}
