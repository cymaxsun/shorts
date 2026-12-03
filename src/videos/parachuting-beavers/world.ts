import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex} from "../../../templates/bridge/paint";
import {beaver, horse, person} from "./actors";
import {aircraft, cabin, Crate, mesh} from "./props";
import {airfield, landscape, sky, town, truck, wilderness} from "./sets";
import {clamp, ease, EV, kick, mix, phase, shotAt} from "./story";

type P = [number, number, number];
const V = (p: P) => new T.Vector3(...p);

function dust(parent: T.Object3D) {
  const texture = ctex("beaver-impact-dust", 320, 128, (g) => {
    g.lineWidth = 3;
    g.strokeStyle = "#8d725457";
    g.fillStyle = "#d8c199c7";
    for (const [x, y, w, h] of [[48, 79, 33, 15], [84, 69, 36, 26], [128, 82, 39, 16],
      [185, 80, 28, 16], [225, 67, 41, 23], [267, 78, 35, 17]]) {
      g.beginPath();
      g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  });
  const puff = mesh(parent, new T.PlaneGeometry(2.3, .92),
    new T.MeshBasicMaterial({map: texture, transparent: true, depthWrite: false}));
  puff.layers.set(NOINK);
  return puff;
}

function view(camera: T.PerspectiveCamera, pos: P, look: P, fov = 40, roll = 0) {
  camera.position.set(...pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(...look);
  camera.rotateZ(roll);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  return V(look);
}

export class BeaverWorld {
  readonly root = new T.Group();
  private readonly sky = sky(this.root);
  private readonly town = town(this.root);
  private readonly field = airfield(this.root);
  private readonly wild = wilderness(this.root);
  private readonly aerial = landscape(this.root, 50, "#bdc497", 7);
  private readonly cabin = cabin(this.root);
  private readonly vehicle = truck(this.root);
  private readonly plane = aircraft(this.root);
  private readonly secondary = aircraft(this.root);
  private readonly crates = Array.from({length: 4}, () => new Crate(this.root));
  private readonly elmo = person(this.root);
  private readonly assistant = person(this.root, false);
  private readonly geronimo = beaver(this.root);
  private readonly packhorse = horse(this.root);
  private readonly damBeaver = beaver(this.root, .94);
  private readonly puff = dust(this.root);
  private readonly sun = new T.DirectionalLight("#ffe2ba", 2.03);
  private readonly fill = new T.HemisphereLight("#d8e6ff", "#a38cab", 1.01);
  private readonly fog = new T.Fog("#d4dccd", 17, 79);
  private readonly focus = new T.Vector3();

  constructor() {
    this.root.add(this.fill, this.sun);
    this.cabin.position.set(0, 10, 0);
    this.sun.position.set(-5, 8, -8);
  }

  update(t: number, camera: T.PerspectiveCamera, scene: T.Scene) {
    const {id, u, age} = shotAt(t);
    const inside = id === "hook" || id === "load";
    const isTown = id === "mccall" || id === "elmo" || id === "truck" || id === "horse";
    const isWild = id === "fleet" || id === "release" || id === "dam" || id === "branch";
    const isAerial = id === "mountains" || inside || id === "dummy";
    const golden = isWild || id === "collect";
    const dusk = golden ? ease(t, EV.collect, EV.collect + .8) : 0;
    this.root.visible = true;
    this.town.root.visible = isTown;
    this.wild.root.visible = isWild;
    this.field.root.visible = !isTown && !isWild && !isAerial;
    this.aerial.visible = isAerial;
    this.cabin.visible = inside;
    this.vehicle.root.visible = false;
    this.plane.root.visible = false;
    this.secondary.root.visible = false;
    this.elmo.root.visible = false;
    this.assistant.root.visible = false;
    this.geronimo.root.visible = false;
    this.geronimo.mesh.scale.y = 1;
    this.damBeaver.root.visible = false;
    this.packhorse.root.visible = false;
    this.puff.visible = false;
    this.crates.forEach((crate) => crate.hide());
    camera.layers.enable(NOINK);

    this.sky.material.uniforms.top.value.set(golden ? "#e0a284" : "#5592d4");
    this.sky.material.uniforms.horizon.value.set(golden ? "#f4c797" : "#dae8e1");
    this.sky.clouds.rotation.y = t * .003 + (inside ? age * .09 : 0);
    this.fog.color.set(golden ? "#d2afa4" : "#cad9d0");
    this.fog.near = isAerial ? 24 : 15;
    this.fog.far = isAerial ? 110 : 72;
    scene.fog = this.fog;
    this.sun.color.set(golden ? "#ffd29d" : "#ffe7c8");
    this.sun.intensity = inside ? 1.65 : mix(2.05, 1.98, dusk);
    this.fill.intensity = inside ? .93 : golden ? 1.30 : .97;
    this.sun.position.copy(golden ? V([6, 7, -3]) : V([-6, 9, -8]));
    this.fill.color.set(golden ? "#e0daff" : "#dbe9ff");
    this.town.pool.material.map!.offset.set(t * .012, t * .019);
    this.wild.creek.material.map!.offset.set(t * .015, t * -.034);
    this.field.sock.rotation.z = 1.59 + Math.sin(t * 3.4) * .12;
    this.field.sock.rotation.y = Math.sin(t * 2.8) * .16;

    let focus: T.Vector3;
    let blur = 9;
    const crate = this.crates[0];

    switch (id) {
      case "hook": {
        const push = ease(t, EV.hookDrop - .60, EV.hookDrop + .25);
        const fall = phase(t, EV.hookDrop + .15, EV.hookDrop + .53);
        const z = mix(.06, 1.91, push);
        const y = 10.02 - .98 * fall * fall;
        crate.show();
        crate.pose(-.04, y, z, -.125, -.23 * fall, 0, 0, 0, true, false);
        focus = view(camera, [
          -.49 + .35 * u - .21 * fall, 10.92 - .12 * fall,
          -2.43 + 2.05 * push + 1.62 * ease(fall, 0, .82),
        ], [.03, y + .49 + .12 * push, z - .05], 44 + 14 * fall, -.045 + .09 * fall);
        this.assistant.root.visible = true;
        this.assistant.pose(camera, t, .71 + .12 * push, 10, .12, "nervous", false, -1, false);
        break;
      }
      case "mccall": {
        const rise = ease(t, EV.flood - .7, EV.flood + .9);
        focus = view(camera, [-3.2 + u * 1.50, 2.30 - .49 * rise, -4.52 + .50 * u],
          [-1.31 + .65 * rise, 1.86 - .76 * rise, 3.40], 42, -.03);
        this.geronimo.root.visible = t >= EV.flood - .28;
        this.geronimo.pose(camera, t, -.22 - .68 * rise, -.23, 2.03, "neutral", false, 1, false);
        break;
      }
      case "elmo": {
        const walk = ease(t, EV.elmo, EV.elmo + 1.35);
        const x = -.62 + .71 * walk;
        focus = view(camera, [x - 1.23 + .30 * u, 1.39 + .16 * u, -4.6 + .59 * u],
          [x, 1.17, -.52], 41, .035);
        this.elmo.root.visible = true;
        this.elmo.pose(camera, t, x, 0, -.54, "stern", walk < .97);
        this.geronimo.root.visible = true;
        this.geronimo.pose(camera, t, x - 1.16, -.21, 1.35, "neutral", false, -1, false);
        break;
      }
      case "mountains": {
        focus = view(camera, [-4.1 + u * 4.4, 7.9 + 2.8 * u, -12.3 + 8 * u],
          [1.7 + u * 2.3, 5.8 - u * 2.2, 41], 47, -.026);
        blur = 0;
        break;
      }
      case "truck": {
        const x = mix(2.1, -1.62, u);
        this.vehicle.root.visible = true;
        this.vehicle.root.position.set(x, .015 * Math.abs(Math.sin(age * 18)), -3.2);
        this.vehicle.root.rotation.y = -.16;
        this.vehicle.wheels.forEach((wheel) => { wheel.rotation.z = age * 5.3; });
        focus = view(camera, [x - 2.9, 1.95, -8.6 + .56 * u],
          [x - .12, .81, -3.25], 41, .025);
        blur = 4;
        break;
      }
      case "horse": {
        const react = ease(t, EV.horseReact - .14, EV.horseReact + .37);
        const travel = ease(t, EV.horse, EV.horse + 1.3);
        const x = .36 - .7 * travel + .17 * react;
        focus = view(camera, [x + .86 - 1.24 * react, 1.85 + .29 * react, -8.50 + 1.72 * react - .35 * u],
          [x - .14 - .78 * react, 1.34 + .23 * react, -2.0], 47, -.03 + .085 * react);
        this.packhorse.root.visible = true;
        this.packhorse.pose(camera, t, x, 0, -2.02, react > .16 ? "nervous" : "neutral", travel < .95);
        crate.show();
        crate.pose(x + .04, 1.30 + .035 * Math.sin(age * 10), -2.24, .055, -.075 * Math.sin(age * 7), 0, 0, 0, true, false);
        this.elmo.root.visible = true;
        this.elmo.pose(camera, t, x - 1.91, 0, -1.94, "nervous", travel < .95);
        break;
      }
      case "airfield": {
        this.showPlane(-.42, .92, 2.95, .06, age * 5.5);
        const exhibit = ease(t, EV.airfield + .8, EV.dummy - .15);
        crate.show();
        crate.pose(.93, .045, -.25, .30, 0, 0, 0, 0, false);
        focus = view(camera, [-1.5 + 2.66 * exhibit, 2.05 - .60 * exhibit, -5.64 + 2.33 * exhibit],
          [-.32 + .89 * exhibit, 1.38 - .56 * exhibit, .81 - .27 * exhibit], 45, -.035);
        this.elmo.root.visible = true;
        this.elmo.pose(camera, t, -.72, 0, -.16, "grin", false);
        break;
      }
      case "dummy": {
        const h = mix(10.70, 6.10, u * u);
        const x = .46 - .44 * u;
        this.showPlane(x - 1.1 - u * 1.8, 11.1, 1.95, -.07, t * 25);
        crate.show();
        crate.pose(x, h, 1.08, -.39, .31 * u, 0, ease(age, .42, .79), 0, false, false);
        focus = view(camera, [x - 1.74, h + 1.70 + .30 * u, -4.53 + u * .57],
          [x - .25, h + .71, 1.28], 45, .035 + .08 * u);
        break;
      }
      case "load": {
        const push = ease(age, .65, 1.99);
        const crouch = ease(u, .49, .79);
        const x = .16 - .30 * push;
        crate.show();
        crate.pose(x, 10.025, .22, .02, 0, 1 - ease(u, .67, .95), 0, 0, u > .92, false);
        focus = view(camera, [-.34 - .22 * u, 11.31 - .26 * u, -2.37 + .48 * u],
          [x + .04, 10.48, .26], 43, -.025);
        this.elmo.root.visible = true;
        this.elmo.pose(camera, t, .65, 10, .12, "stern", false, 1, false);
        this.geronimo.root.visible = u < .96;
        this.geronimo.mesh.scale.y = 1 - .34 * crouch;
        this.geronimo.pose(camera, t, x - .63 * (1 - push), 10.05 - .15 * crouch, -.22 + .53 * push,
          "neutral", push < .97, -1, false);
        break;
      }
      case "firstDrop": {
        const fall = phase(t, EV.liveDrop, EV.follows);
        const touchdown = phase(t, EV.follows, EV.lands);
        const deployed = ease(t, EV.inflates, EV.inflates + .39);
        const h = 7.87 * (1 - fall ** .83) + 2.05 * (1 - touchdown) ** 1.16 + .027;
        const wobble = Math.sin(age * 7) * .30 * (1 - .72 * deployed) * (1 - touchdown);
        const opening = ease(t, EV.lid, EV.lid + .35);
        const collapse = .28 * ease(t, EV.lands, EV.lands + .25) + .72 * ease(t, EV.slack - .10, EV.slack + .62);
        const walks = ease(t, EV.walk, EV.walk + .94);
        const x = -1.39 * walks;
        const lower = ease(t, EV.follows, EV.lands + .1);
        const zoom = ease(t, EV.lands, EV.lid + .40);

        crate.show();
        crate.pose(.11, h, 0, .20 - .39 * fall, wobble, opening, deployed, collapse, opening < .15);
        if (age < .96) this.showPlane(-1.25 - age * 3, 10.75, 1.45, -.19, t * 30);
        focus = view(camera, [
          mix(-2.13 + 1.5 * fall, -.93 - .54 * walks, lower),
          h + mix(1.5 - .60 * deployed, 1.25, lower),
          -4.3 - .60 * deployed + .75 * zoom + .15 * u,
        ], [
          -.05 + .78 * x, h + mix(.55 + 1.23 * deployed, .68 + 1.05 * (1 - collapse), lower), .03,
        ], 48 - 2 * zoom, -.045 + .064 * fall - .04 * lower
            + kick(t, EV.inflates, .019) + kick(t, EV.lands, .036));
        this.geronimo.root.visible = opening > .21;
        this.geronimo.pose(camera, t, x + .05, .007, -.20 - .21 * walks,
          "neutral", walks > 0 && walks < .99, 1);
        this.impactDust(t, EV.lands, camera);
        blur = 6;
        break;
      }
      case "test":
      case "retrieve":
      case "collect": {
        const arriving = id === "test" ? 0 : ease(age, .02, 1.16);
        const pickup = id === "retrieve" ? ease(t, EV.pickup - .09, EV.pickup + .35) : 0;
        const returning = id === "collect" ? ease(t, EV.climbs, EV.climbs + .85) : 0;
        crate.show();
        crate.pose(.10, .03, .09, -.20, 0, 1, 1, 1, false);
        focus = view(camera, [-2.25 + .38 * u + .7 * returning, 1.21 + .12 * u, -4.14 + .72 * u],
          [-.75 + .74 * returning, .63 - .26 * returning + .25 * pickup, -.13], 43, .03);
        this.geronimo.root.visible = true;
        this.geronimo.pose(camera, t, -1.18 + 1.29 * returning + .30 * pickup,
          .06 * returning + .63 * pickup, -.28 + .18 * returning + .51 * pickup,
          id === "test" ? "dazed" : "neutral", returning > 0 && returning < .99, -1, pickup < .08);
        this.assistant.root.visible = arriving > 0;
        this.assistant.pose(camera, t, 1.68 - (id === "retrieve" ? 2.45 : .91) * arriving,
          0, id === "retrieve" ? .35 : 1.12, "relief", arriving < .97, -1);
        break;
      }
      case "again":
      case "again2": {
        const impact = id === "again" ? EV.repeatA : EV.repeatB;
        const drop = phase(t, impact - .28, impact);
        const settle = ease(t, impact, impact + .42);
        crate.show();
        crate.pose(.04, .024 + .95 * (1 - drop) ** .85, .02, -.17, -.16 * (1 - drop),
          settle, 1, settle, settle < .16);
        focus = view(camera, [-.94, 1.40 - .16 * drop, -4.11 + .21 * u],
          [-.06, 1.23 - .50 * drop, .05], 46, kick(t, impact, .045));
        this.geronimo.root.visible = settle > .18;
        this.geronimo.pose(camera, t, -.10 - settle * .48, .015, -.27, "dazed", settle < .99, 1);
        this.impactDust(t, impact, camera);
        blur = 7;
        break;
      }
      case "fleet": {
        const x = .5 - .94 * u;
        const drop = phase(t, EV.fleetDrop - .36, EV.release);
        this.showPlane(x - 1.3, 9.6, 2.5, -.14, t * 22);
        this.secondary.root.visible = true;
        this.secondary.root.position.set(x + 1.1, 11.8, 8.6);
        this.secondary.root.scale.setScalar(.76);
        this.secondary.root.rotation.y = -.17;
        this.secondary.propeller.rotation.x = t * 24;
        for (let i = 0; i < this.crates.length; i++) {
          const progress = clamp(drop * 1.42 - i * .135);
          const rig = this.crates[i];
          if (progress <= 0) continue;
          rig.show();
          rig.pose(x - 2.15 - (i % 2) * 1.75, .035 + 8.9 * (1 - progress),
            -.64 + i * 2.18, .13 * i - .28, .13 * Math.sin(t * 4 + i),
            ease(progress, .98, 1.025), ease(progress, .05, .23), ease(progress, .92, 1), false);
        }
        focus = view(camera, [-5.08 + 1.7 * u, 10.72 - 3.9 * drop, -13.1 + 2.85 * u],
          [-1.82, 8.65 - 5.53 * drop, 2.12], 49, .028 + .045 * u);
        blur = 0;
        break;
      }
      case "release": {
        const outside = ease(age, .12, 1.70);
        crate.show();
        crate.pose(-2.78, .025, -.24, -.20, 0, 1, 1, 1, false);
        const far = this.crates[1];
        far.show();
        far.pose(-4.43, .025, 2.75, .22, 0, 1, 1, 1, false);
        focus = view(camera, [-4.19 + .52 * u, 1.55, -4.41 + .62 * u],
          [-2.91 + .90 * outside, .58, -.21 + .29 * u], 45, .024);
        this.geronimo.root.visible = true;
        this.geronimo.pose(camera, t, -2.83 + outside, .02, -.50 - .31 * outside,
          "neutral", outside > 0 && outside < .99, -1);
        this.damBeaver.root.visible = true;
        this.damBeaver.pose(camera, t, -4.41 - .67 * outside, .015, 2.37 - .51 * outside,
          "neutral", outside > 0 && outside < .99, 1);
        break;
      }
      case "dam":
      case "branch": {
        const closing = id === "branch";
        const follow = closing ? ease(t, EV.branch, EV.finish) : ease(age, 0, 2.8);
        const placed = closing ? ease(t, EV.finish - .19, EV.finish + .04) : 0;
        const x = mix(-2.35, -1.11, follow);
        this.wild.branch.position.set(x + .30 + placed * .60, .34 - .04 * placed, .27 + placed * .25);
        this.wild.branch.rotation.set(-.065, -.35 + .54 * placed, -.20 + .18 * placed);
        focus = closing
          ? view(camera, [-2.53 + .46 * follow, 1.32 - .19 * follow, -3.47 + .56 * follow],
            [x + .35 + .18 * placed, .47, .35], 42, .044 + kick(t, EV.finish, .021))
          : view(camera, [-4.3 + .69 * u, 2.91 - .80 * u, -7.15 + 1.71 * u],
            [-.12 - .16 * u, .44, .46], 46, -.04);
        this.geronimo.root.visible = true;
        this.geronimo.pose(camera, t, x, .018, .27, "neutral", follow > .02 && follow < .99, -1);
        this.damBeaver.root.visible = true;
        this.damBeaver.pose(camera, t, 2.12 - .43 * u, .13, .89, "neutral", !closing, 1, false);
        blur = closing ? 10 : 4;
        break;
      }
    }
    this.focus.copy(focus);
    return {focus: this.focus, blur, light: golden ? "golden" as const : "day" as const};
  }

  private showPlane(x: number, y: number, z: number, yaw: number, spin: number) {
    this.plane.root.visible = true;
    this.plane.root.position.set(x, y, z);
    this.plane.root.rotation.set(0, yaw, Math.sin(spin * .055) * .046);
    this.plane.propeller.rotation.x = spin;
  }

  private impactDust(t: number, impact: number, camera: T.PerspectiveCamera) {
    const age = t - impact;
    if (age < 0 || age > .44) return;
    this.puff.visible = true;
    this.puff.position.set(.08, .20 + age * .21, -.47);
    this.puff.quaternion.copy(camera.quaternion);
    this.puff.scale.set(.44 + age * 1.9, .48 + age, 1);
    this.puff.material.opacity = .76 * (1 - age / .44);
  }
}
