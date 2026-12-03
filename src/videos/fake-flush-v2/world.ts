import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {applyCamera, evaluateCamera} from "../../lib/camera";
import {StylizedRig, type XYZ} from "../../lib/smooth3d";
import {StickActor, type StickActorPose, type StickCharacterSpec} from "../../lib/stick2d";
import {ComicParticles, ComicPop} from "../../lib/vfx";
import {ReservoirStage} from "../fake-flush/reservoir";
import {ease, EV, FPS, lerp} from "../fake-flush/story";
import {CAMERA_KEYS, CAMERA_KICKS, CUES, shotAtFrame} from "./direction";
import {PeriodOffice, PlaybackCutaway, Workshop} from "./interiors";
import {ModernRestroom, PeriodRestroom, SENSOR} from "./restrooms";

const visitor: StickCharacterSpec = {
  seed: 37,
  outfit: {style: "sweater", primary: "#cf6046", secondary: "#ffe09c", accent: "#ffe2a6"},
  headgear: {hair: "bob", hairColor: "#583848", hairClip: "#f5c368"},
};

const worker: StickCharacterSpec = {
  ...visitor,
  outfit: {style: "office", primary: "#544989", secondary: "#ebb486", accent: "#fff1c4"},
};

const coworker: StickCharacterSpec = {
  seed: 61,
  build: "stout",
  outfit: {style: "office", primary: "#337670", secondary: "#f3bb7d", accent: "#ffe1a0"},
  headgear: {hair: "parted", hairColor: "#493235"},
  mustache: "bushy",
};

const engineer: StickCharacterSpec = {
  seed: 78,
  outfit: {style: "overalls", primary: "#edc991", secondary: "#356e7d", accent: "#e59145"},
  headgear: {hair: "tuft", hairColor: "#4b303a", accessories: ["round_glasses"]},
};

const lever: XYZ = [-.279, .718, .430];

function addActor(parent: THREE.Group, spec: StickCharacterSpec, scale: number) {
  const actor = new StickActor(spec, {scale});
  parent.add(actor.root);
  return actor;
}

function reach(age: number, hold = .12, lead = .47) {
  return ease(age, -lead, -.035) * (1 - ease(age, hold, hold + .29));
}

export class FakeFlushWorld {
  readonly root = new THREE.Group();
  private readonly modern = new ModernRestroom(this.root);
  private readonly past = new PeriodRestroom(this.root);
  private readonly office = new PeriodOffice(this.root);
  private readonly workshop = new Workshop(this.root);
  private readonly cutaway = new PlaybackCutaway(this.root);
  private readonly reservoir = new ReservoirStage(this.root);
  private readonly rig = new StylizedRig(this.root, 1024);
  private readonly practical = new THREE.PointLight("#fff1cb", 2.2, 4, 2);
  private readonly modernVisitor = addActor(this.modern.root, visitor, .87);
  private readonly periodVisitor = addActor(this.past.root, worker, .84);
  private readonly officeVisitor = addActor(this.office.root, worker, .84);
  private readonly listener = addActor(this.past.root, coworker, .85);
  private readonly clerk = addActor(this.office.root, coworker, .83);
  private readonly secondClerk = addActor(this.office.root, {
    seed: 19, outfit: {style: "office", primary: "#a6584d", secondary: "#f7dec3"},
    headgear: {hair: "bun", hairColor: "#5c3741"},
  }, .82);
  private readonly rearClerk = addActor(this.office.root, {
    seed: 55, outfit: {style: "office", primary: "#496d96", secondary: "#f5d6a0"},
    headgear: {hair: "curly", hairColor: "#5c3741", accessories: ["round_glasses"]},
  }, .86);
  private readonly benchEngineer = addActor(this.workshop.root, engineer, .9);
  private readonly prototypeSparkle = new ComicPop(this.workshop.root, "sparkle", .19);
  private readonly modernSplash = new ComicParticles(this.modern.root, "splash", 4, .038, 24);
  private readonly olderSplash = new ComicParticles(this.past.root, "splash", 3, .033, 15);
  private readonly focus = new THREE.Vector3();
  private readonly sets = {
    modern: this.modern.root,
    past: this.past.root,
    office: this.office.root,
    reservoir: this.reservoir.root,
    workshop: this.workshop.root,
    cutaway: this.cutaway.root,
  };

  constructor() {
    this.root.add(this.practical);
  }

  update(frame: number, camera: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const time = frame / FPS;
    const shot = shotAtFrame(frame);
    const cameraState = evaluateCamera(frame, CAMERA_KEYS, {fps: FPS, kicks: CAMERA_KICKS});
    const focus = applyCamera(camera, cameraState, this.focus);
    camera.layers.enable(NOINK);

    for (const [name, root] of Object.entries(this.sets)) root.visible = name === shot.set;
    const exterior = shot.set === "reservoir";
    const cutaway = shot.set === "cutaway";
    const warm = shot.set !== "modern" && !exterior && !cutaway;
    const bench = shot.set === "workshop";
    const aisle = ["latch", "coworker", "stall-exit", "stalls"].includes(shot.id);
    this.rig.apply(exterior ? "day" : warm ? "interior_warm" : "interior_cool", camera, focus, scene, {
      showSky: false, shadowExtent: exterior ? 17 : aisle ? 4.6 : 3.5,
      sunAz: exterior ? -132 : cutaway ? 136 : -143, sunEl: exterior ? 45 : 54,
    });
    this.rig.sun.intensity = exterior ? 2.15 : cutaway ? 2.1 : warm ? 1.61 : 1.73;
    this.rig.sun.shadow.intensity = exterior ? .58 : .54;
    this.rig.hemi.intensity = exterior ? 1.02 : 1.16;
    this.practical.visible = !exterior;
    this.practical.color.set(bench || cutaway ? "#ffce91" : warm ? "#ffddbc" : "#e8eaff");
    this.practical.position.set(bench ? 1.78 : cutaway ? -.61 : focus.x - .25, bench ? 1.88 : 2.59, bench ? .36 : focus.z + .62);
    this.practical.intensity = cutaway ? 7.6 : bench ? 7.4 : 3.4;

    switch (shot.set) {
      case "modern": this.poseModern(shot.id, time, camera); break;
      case "past": this.posePast(shot.id, time, camera); break;
      case "office": this.poseOffice(shot.id, time, camera); break;
      case "reservoir": this.reservoir.animate(time - EV.shortage); break;
      case "workshop": this.poseWorkshop(shot.id, time, camera); break;
      case "cutaway": this.playback(time); break;
    }
    return {cameraState, warm};
  }

  private poseModern(id: string, time: number, cam: THREE.PerspectiveCamera) {
    const opening = id === "opening";
    const playAt = opening ? (time < CUES.replaySensor - .44 ? CUES.hookSensor : CUES.replaySensor) : CUES.lastSensor;
    const playAge = time - playAt;
    this.modern.speaker.sound(playAge, opening ? (playAt === CUES.hookSensor ? 2.11 : 5.50) : 1.86);
    const flushAge = time - EV.real;
    this.modern.toilet.flush(flushAge);
    this.modernSplash.update(cam, [-.18, .47, .63], flushAge, {life: .33, spread: .72, rise: .92, gravity: 4.2});

    const handleShot = id === "last-handle" || id === "last-flush";
    const pressing = reach(flushAge, .07, .38);
    const wave = reach(playAge, .18, playAt === CUES.hookSensor ? 1.03 : .44);
    const glance = opening ? ease(time, CUES.glanceDown, CUES.glanceDown + .40)
      * (1 - ease(time, EV.question - .58, EV.question + .14)) : 0;
    const hookGlance = playAt === CUES.hookSensor ? ease(playAge, .05, .42) * (1 - ease(time, 2.77, 4.1)) : 0;
    const reaction = opening ? ease(time, EV.question - .52, EV.question + .30) : 0;
    const toCamera = opening ? ease(time, EV.question + .40, EV.question + 1.21) : 0;
    const skeptical = opening && time >= CUES.replaySensor + .64;
    const hearing = playAge >= 0 && playAge < .54;
    const doubleTake = opening && time >= CUES.glanceDown + .22 && time < EV.question - .35;
    const shrugShake = reaction > .25 ? Math.sin((time - EV.question) * 6.5) * 3.5 * reaction : 0;
    this.modernVisitor.root.visible = id !== "last-flush";
    const openingExpr = hearing ? "shock"
      : doubleTake ? "shock"
      : skeptical ? (time < EV.question + 1.56 ? "skeptical" : "smirk")
      : hookGlance > .35 ? "skeptical"
      : time < 1.1 ? "grin" : "happy";
    const pose: StickActorPose = handleShot ? {
      at: [-.62, .008, .44], facing: 1, expr: "grin", tilt: 2 * pressing, headTilt: 7,
      reachWorld: {side: 1, target: [lever[0], lever[1] - .030 * pressing, lever[2]], amount: pressing},
    } : {
      at: [.62, .008, .34], facing: -1,
      look: opening
        ? lerp(-.76 + .32 * wave - .25 * glance + (skeptical && !glance ? Math.sin(time * 3.2) * .24 : 0), .52, toCamera)
        : -.45 + .55 * ease(playAge, .35, 1.1),
      expr: opening ? openingExpr : (playAge > .25 ? "grin" : "happy"),
      tilt: -4.5 * wave - 4 * glance + (hearing ? 4.5 : 0),
      headTilt: -5 * wave + 12 * hookGlance - 15 * glance - 11 * reaction + shrugShake,
      lookDown: glance,
      leftArm: reaction > .36 && wave < .1 ? "shrug" : undefined,
      rightArm: reaction > .36 ? "shrug" : (skeptical && !glance ? "raise" : "hip"),
      reachWorld: {side: -1, target: SENSOR, amount: wave},
    };
    if (this.modernVisitor.root.visible) this.modernVisitor.pose(cam, {...pose, t: time});
  }

  private posePast(id: string, time: number, cam: THREE.PerspectiveCamera) {
    const nextDoorAge = time - CUES.neighborDoor;
    const locked = ease(nextDoorAge, -.18, .06);
    const overhead = id === "stalls";
    const exiting = id === "stall-exit";
    const exitAge = time - EV.again;
    const unlock = ease(exitAge, .37, .55);
    const open = ease(exitAge, .60, 1.15);
    this.past.ceiling.visible = !overhead;
    for (const [index, door] of this.past.doors.entries()) {
      const flushAge = time - EV.stalls - index * .24;
      const active = overhead && flushAge > 0;
      const exitDoor = exiting && index === 1;
      door.rotation.y = id === "latch" && index === 2 ? .44 * (1 - locked)
        : exitDoor ? -1.19 * open
        : active ? Math.sin(flushAge * 65) * .019 * (1 - ease(flushAge, 0, .28)) : 0;
      const occupied = (id === "latch" && index === 2 && locked > .84) || (exitDoor && unlock < .7) || active;
      this.past.occupancy[index].color.set(occupied ? "#ed594c" : "#9ec9ad");
      if (overhead) this.past.toilets[index].flush(flushAge, "fast-drain");
      else if (index !== 1) this.past.toilets[index].flush(-1);
    }
    this.past.latches[1].position.x = exiting ? lerp(1.44, 1.31, unlock) : 1.40;
    this.past.latches[2].position.x = id === "latch" ? lerp(1.31, 1.45, locked) : 1.40;

    const onset = id === "second-flush" || exiting ? EV.again : EV.early;
    const flushAge = time - onset;
    const pressing = reach(flushAge, .10, .40);
    if (!overhead) this.past.toilet.flush(flushAge);
    this.olderSplash.update(cam, [-.18, .47, .63], id === "first-flush" ? flushAge : -1,
      {life: .32, spread: .66, rise: .88, gravity: 4.3});
    this.periodVisitor.root.visible = exiting || id === "vintage" || id === "first-handle" || id === "second-flush";
    if (exiting) {
      const walk = ease(exitAge, .92, 1.78);
      this.periodVisitor.pose(cam, {
        at: [lerp(.35, .55, walk), .008, lerp(1.29, 2.36, walk)], t: time,
        mode: walk > .015 && walk < .98 ? "walk" : "stand", phase: walk * 2.65,
        facing: 1, look: .60 + .25 * walk, headTilt: -4 + 4 * walk, tilt: 4 * walk, expr: "teeth_grin",
      });
    } else if (this.periodVisitor.root.visible) {
      const inside = id === "vintage";
      const entry = ease(time, EV.oldStall, EV.oldStall + .70);
      const startled = inside && time >= CUES.neighborDoor - .36;
      this.periodVisitor.pose(cam, {
        at: inside ? [.34, .008, lerp(1.12, .75, entry)] : [-.61, .008, .43],
        t: time, facing: inside ? -1 : 1, look: inside ? (startled ? .95 : .78) : .82,
        expr: id === "second-flush" ? "grin" : startled ? "shock" : id === "first-handle" ? "pained" : "nervous",
        sweat: id === "first-handle" || inside,
        mode: inside && entry < .98 ? "walk" : startled ? "drama_shock" : "stand", phase: entry * 4.5,
        tilt: inside ? -3 : 3 * pressing, headTilt: inside ? (startled ? -10 : -6) : 8,
        reachWorld: inside ? undefined : {side: 1, target: [lever[0], lever[1] - .030 * pressing, lever[2]], amount: pressing},
      });
    }

    this.listener.root.visible = id === "coworker";
    if (this.listener.root.visible) {
      const age = time - CUES.outsideStall;
      const glance = ease(age, .20, .55) * (1 - ease(age, 1.38, 1.80));
      const tighten = ease(age, 1.55, 1.98);
      const smoothTie = ease(age, 2.15, 3.15);
      const settle = 1 - ease(age, 3.30, 3.85);
      const startled = age >= .28 && age < .85;
      const awkwardPhase = age >= 1.55 && age < 3.55;
      this.listener.pose(cam, {
        at: [3.36, .008, 1.16], t: time, facing: glance > .55 ? -1 : 0,
        look: awkwardPhase ? .72 : lerp(.35, -.98, glance),
        expr: startled ? "shock" : glance > .45 ? "skeptical" : awkwardPhase ? "awkward" : (age < .28 ? "happy" : "teeth_grin"),
        sweat: awkwardPhase,
        tilt: -4.5 * glance + (awkwardPhase ? 2.5 : 0),
        headTilt: 4 - 15 * glance - 5 * tighten * settle + 4 * (1 - settle),
        rightArm: startled ? "raise" : awkwardPhase ? "hip" : "rest",
        reach: {side: -1, tip: [301 - 15 * glance, 499 - 52 * tighten + 118 * smoothTie], amount: settle * (.96 - .12 * glance)},
      });
    }
  }

  private poseOffice(id: string, time: number, cam: THREE.PerspectiveCamera) {
    const hall = id === "hall";
    const walk = ease(time, hall ? EV.past - .16 : EV.multiply - .16, hall ? EV.oldStall + .08 : EV.stalls + .15);
    this.office.door.rotation.y = hall ? -.97 * ease(walk, .42, .87) : 0;
    this.officeVisitor.pose(cam, {
      at: hall ? [lerp(.89, 1.66, walk), .008, lerp(1.50, -1.18, walk)] : [lerp(-.94, 1.38, walk), .008, lerp(2.57, 1.60, walk)],
      t: time, mode: "walk", phase: walk * 18, facing: 1, look: .87,
      expr: hall ? "nervous" : "determined", sweat: hall, tilt: 8,
      reachWorld: hall ? {side: 1, target: [1.31, 1.03, -1.83], amount: ease(walk, .36, .82)} : undefined,
    });
    this.clerk.pose(cam, {
      at: [-.63, .28, -1.30], mode: "sit", expr: walk > .45 ? "skeptical" : "deadpan", t: time, facing: 1,
      look: lerp(.1, .85, ease(walk, .35, .75)),
      leftArm: "table", rightArm: "table", tilt: 2 + 2.5 * Math.sin(time * 14),
    });
    this.secondClerk.pose(cam, {
      at: [-2.28, .28, .65], mode: "sit", expr: walk > .28 ? "shock" : "skeptical", t: time, facing: 1,
      leftArm: "table", rightArm: walk > .35 ? "raise" : "table", look: .92 * walk, headTilt: -7 * walk,
    });
    this.rearClerk.pose(cam, {
      at: [-2.32, .32, -1.45], mode: "sit", expr: "teeth_grin", t: time, facing: -1,
      rightArm: "table", leftArm: "hold_prop", leftProp: "mug", look: -.62 + .4 * walk,
    });
  }

  private poseWorkshop(id: string, time: number, cam: THREE.PerspectiveCamera) {
    const drain = ease(time, EV.drain, EV.drain + 1.42);
    this.workshop.measure(drain, time - EV.drain);
    this.prototypeSparkle.update(cam, [1.41, 1.59, .40], time - EV.device + .025, .78, false);
    const hero = id === "release" || id === "prototype";
    this.benchEngineer.root.visible = id !== "drain";
    if (!this.benchEngineer.root.visible) return;
    this.benchEngineer.pose(cam, {
      at: [hero ? .36 : -1.11, hero ? .30 : .40, -.23], t: time, facing: 1, look: .83,
      expr: hero ? "teeth_grin" : drain > .10 ? "shock" : "stern",
      headTilt: hero ? 6 + Math.sin(time * 5) * 2.5 : -6,
      tilt: hero ? 3 : -2,
      leftArm: hero ? "hip" : "hold_prop", leftProp: hero ? undefined : "clipboard",
      rightArm: hero ? "point" : (drain > .10 ? "raise" : "table"),
    });
  }

  private playback(time: number) {
    const age = time - CUES.workshopSensor;
    const expanding = ease(time, 43.10, 43.92);
    const amount = expanding * (1 - ease(time, 45.43, 45.96));
    const vibration = age >= 0 ? Math.sin(age * 46) * .018 + Math.sin(age * 19) * .007 : 0;
    this.cutaway.device.root.rotation.set(-.05 * expanding, lerp(-.08, -.26, expanding), .035 * expanding);
    this.cutaway.device.explode(amount, vibration);
    this.cutaway.device.sound(age, 1.90);
  }
}
