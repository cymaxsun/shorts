import {useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {AbsoluteFill, getInputProps, useDelayRender, useRemotionEnvironment, useVideoConfig} from "remotion";
import * as T from "three";
import {Couple, ParkWitness} from "./actors";
import {GradeEffect, GRADES} from "../../../templates/bridge/grade";
import {InkPass, NOINK} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {Grove, pondWitness, shadowMap, theater} from "./scenery";
import {CUT, ease, EV} from "./story";

type CameraKey = {time: number; x: number; height: number; distance: number; aimX: number; aimY: number; fov: number};
const key = (time: number, x: number, height: number, distance: number, aimX: number, aimY: number, fov = 37) =>
  ({time, x, height, distance, aimX, aimY, fov});

const openingShots = [
  [key(0, -.58, 1.46, 6.15, .035, 1.27, 39), key(CUT.hands, -.52, 1.44, 5.62, .04, 1.20, 39)],
  [key(CUT.hands, .70, 1.03, 3.46, -.015, .95), key(CUT.glance, .36, .96, 2.43, 0, .78, 36)],
  [key(CUT.glance, -.65, 1.79, 3.62, -.055, 1.57), key(CUT.petal, -.40, 1.81, 3.29, -.06, 1.59)],
  [key(CUT.petal, -.49, 1.91, 2.24, -.27, 1.57, 37), key(CUT.brush, -.33, 1.66, 2.20, -.28, 1.27, 37)],
  [key(CUT.brush, -.41, 1.51, 4.04, -.037, 1.40), key(CUT.hesitation, -.20, 1.49, 3.72, .03, 1.38)],
  [
    key(CUT.hesitation, -.02, 1.72, 3.05, -.01, 1.54),
    key(EV.almost - 1.22, -.04, 1.58, 2.90, -.03, 1.43),
    key(EV.almost + .12, -.035, .93, 1.89, -.007, .77, 36),
    key(EV.booking, -.020, .93, 1.82, -.007, .77, 36),
  ],
];
const linkCamera = [
  key(CUT.linkArms, .83, 1.45, 4.65, .08, 1.25, 38),
  key(EV.condition, .54, 1.37, 3.71, .04, 1.11, 37),
];
const reunionCamera = [
  key(EV.returnPark, -.020, .93, 1.82, -.007, .77, 36),
  key(EV.yes - .08, -.14, 1.48, 4.04, .045, 1.36),
  key(EV.walking + .1, -.22, 1.48, 3.55, .023, 1.29),

];
const payoffCamera = [
  key(EV.firstMove - .17, -.14, 1.03, 2.20, -.025, .77, 36),
  key(EV.payment, -.075, 1.08, 1.82, -.012, .75, 36),
];

function setCamera(camera: T.PerspectiveCamera, keys: CameraKey[], time: number, z: number) {
  const next = keys.findIndex((entry) => entry.time > time);
  const a = keys[next < 0 ? keys.length - 1 : Math.max(0, next - 1)];
  const b = keys[next < 0 ? keys.length - 1 : next];
  const blend = a === b ? 0 : ease(a.time, b.time, time);
  const mix = (field: keyof CameraKey) => T.MathUtils.lerp(a[field], b[field], blend);
  camera.position.set(mix("x"), mix("height"), z + mix("distance"));
  camera.lookAt(mix("aimX"), mix("aimY"), z);
  camera.fov = mix("fov");
  camera.updateProjectionMatrix();
}

type Mode = "park" | "movie" | "link";

function liftCard(material: T.MeshLambertMaterial, tint: string, strength: number) {
  material.emissiveMap = material.map;
  material.emissive.set(tint);
  material.emissiveIntensity = strength;
}

function castCardShadow(card: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>) {
  card.castShadow = true;
  card.customDepthMaterial = new T.MeshDepthMaterial({
    map: card.material.map, alphaTest: .31, depthPacking: T.RGBADepthPacking, side: T.DoubleSide,
  });
}

function Scene({time, mode, lookTest, pond}: {time: number; mode: Mode; lookTest: boolean; pond: boolean}) {
  const {camera, gl, advance, scene} = useThree();
  const {isRendering} = useRemotionEnvironment();
  const {delayRender, continueRender} = useDelayRender();
  const stage = useMemo(() => mode === "movie" ? theater(lookTest) : new Grove(lookTest, pond), [mode, lookTest, pond]);
  const couple = useMemo(() => {
    const pair = new Couple();
    if (lookTest) {
      liftCard(pair.mesh.material, mode === "movie" ? "#ffe8dd" : "#ffead5", mode === "movie" ? .32 : .33);
      if (mode !== "movie") castCardShadow(pair.mesh);
    }
    return pair;
  }, [lookTest, mode]);
  const spectator = useMemo(() => {
    if (mode !== "park") return null;
    const actor = new ParkWitness();
    if (pond) actor.mesh.position.set(pondWitness.x, actor.mesh.position.y, pondWitness.z);
    if (lookTest) {
      liftCard(actor.mesh.material, "#ffead5", .22);
      castCardShadow(actor.mesh);
    }
    const shadow = new T.Mesh(new T.PlaneGeometry(.88, .55),
      new T.MeshBasicMaterial({map: shadowMap(), transparent: true, depthWrite: false, opacity: .68}));
    shadow.position.set(actor.mesh.position.x, .014, actor.mesh.position.z);
    shadow.rotation.x = -Math.PI / 2;
    shadow.layers.set(NOINK);
    const group = new T.Group();
    group.add(shadow, actor.mesh);
    return {actor, group};
  }, [mode, lookTest, pond]);
  const fog = useMemo(() => new T.FogExp2(mode !== "movie" ? "#c9b5cb" : "#332743", mode !== "movie" ? .037 : .040), [mode]);
  scene.fog = fog;
  const cam = camera as T.PerspectiveCamera;
  const effects = useMemo(() => ({
    ink: new InkPass(scene, cam, {
      color: "#2d2131", strength: .78, widthNear: 4.0, widthFar: 2.7,
      distNear: 2.1, distFar: 31, concaveGain: .24, depthLo: .018,
    }),
    lens: new LensBlur({maxCoC: 20, nearScale: 1.1}),
    bloom: new BloomEffect({
      blendFunction: BlendFunction.ADD, luminanceThreshold: 1.06, intensity: .23, mipmapBlur: true, levels: 4,
    }),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(mode === "park" ? GRADES.day : GRADES.golden, .28),
    view: new T.Vector3(),
    focus: new T.Vector3(),
    overlook: new T.Vector3(),
    aim: new T.Vector3(),
    spectatorHead: new T.Vector3(),
  }), [scene, cam, mode]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={effects.ink}/>
      <primitive object={effects.lens.pre}/>
      <primitive object={effects.lens.main}/>
      <primitive object={effects.bloom}/>
      <primitive object={effects.tone}/>
      <primitive object={effects.grade}/>
    </EffectComposer>
  ), [effects]);
  useLayoutEffect(() => {
    if (!isRendering) return;
    const handle = delayRender("Drawing the scene");
    let done = false;
    const request = requestAnimationFrame(() => {
      advance(performance.now());
      gl.getContext().finish();
      done = true;
      continueRender(handle);
    });
    return () => {
      cancelAnimationFrame(request);
      if (!done) continueRender(handle);
    };
  }, [time, advance, gl, isRendering, delayRender, continueRender]);

  const farStart = EV.acrossPark - .20;
  const farEnd = EV.firstMove - .17;
  const settleTime = EV.acrossPark + (pond ? 2.03 : 1.12);
  const isOverview = !!spectator && time >= farStart && time < farEnd;
  const attention = isOverview
    ? ease(settleTime + .26, settleTime + 1.10, time) * (1 - .35 * ease(48.1, farEnd, time))
    : 0;
  if (spectator) spectator.group.visible = isOverview;

  if (stage instanceof Grove && mode === "link") {
    const local = time - CUT.linkArms;
    const z = .4 - local * .61;
    stage.update(local + 3, z);
    setCamera(cam, linkCamera, time, z);
    couple.mesh.position.z = z;
    couple.mesh.rotation.y = .12;
    couple.mesh.material.color.set("#fff1dc");
    couple.draw({time: local, walking: 1, reach: 0, clasp: 0, brush: 0, petal: 0,
      toward: .63, look: "over", speaking: -1, nod: 0, seated: false, linked: true});
  } else if (stage instanceof Grove) {
    const returned = time >= EV.returnPark;
    const freeze = EV.almost + .12;
    const resume = EV.returnPark + .24;
    const t = returned ? freeze + Math.max(0, time - resume) : Math.min(time, freeze);
    const z = 2.2 - t * .62;
    const returningWalk = ease(EV.walking - .20, EV.walking + .54, time);
    const slowForBrush = ease(CUT.brush, CUT.brush + .45, t) * (1 - ease(EV.sleeve - .27, EV.sleeve + .55, t));
    const pace = returned ? returningWalk : (1 - .63 * slowForBrush) * (1 - .90 * ease(EV.almost - .90, freeze, t));
    const brush = ease(CUT.brush + .22, CUT.brush + .74, t) * (1 - ease(EV.sleeve - .20, EV.sleeve + .23, t));
    const deposit = t < EV.sleeve + .10 ? ease(CUT.petal - .38, CUT.brush + .49, t) : 0;
    const petalWind = ease(CUT.brush + .75, EV.sleeve + .10, t) * (1 - ease(EV.sleeve + .10, EV.sleeve + .11, t));
    const tease = ease(2.88, 3.71, t) * (1 - ease(4.23, CUT.glance - .14, t));
    const glanceAtHer = ease(CUT.glance, CUT.glance + .57, t) * (1 - ease(6.21, 6.75, t));
    const glanceAtHim = ease(5.73, 6.19, t) * (1 - ease(6.92, CUT.petal + .02, t));
    const reach = returned ? 1 - .56 * ease(EV.returnPark + .36, EV.yes - .18, time)
      : ease(EV.almost - 1.30, freeze, t);
    const clasp = returned ? ease(EV.yes + .22, EV.walking + .16, time) : 0;
    const tilt = returned ? 1 - .58 * returningWalk : ease(EV.sleeve - .45, EV.sleeve + .27, t);
    const nod = returned ? ease(EV.yes - .04, EV.yes + .15, time) * (1 - ease(EV.yes + .16, EV.yes + .40, time)) : 0;
    const asks = returned && time > EV.returnPark + .48 && time < EV.yes - .14;
    const speaks = asks && Math.sin(time * 24) > .10 ? 0 : -1;
    const look = returned ? (returningWalk > .9 ? "ahead" : "over") : (reach > .28 ? "down" : tilt > .4 ? "over" : "ahead");
    stage.update(t, z);
    const nextShot = openingShots.findIndex(([start]) => time < start.time);
    const opening = openingShots[nextShot === -1 ? openingShots.length - 1 : Math.max(0, nextShot - 1)];
    setCamera(cam, returned ? time >= EV.firstMove - .17 ? payoffCamera : reunionCamera : opening, time, z);
    if (isOverview && spectator && pond) {
      const move = T.MathUtils.smootherstep(time, farStart, settleTime);
      const rest = 1 - move;
      const settle = ease(settleTime, farEnd, time);
      // A cubic path keeps the start on the couple's path and the middle above the water.
      effects.overlook.set(-8.55 - .06 * settle, 2.65 + .06 * settle, .65 + .08 * settle);
      cam.position.multiplyScalar(rest ** 3);
      cam.position.addScaledVector(effects.aim.set(-1.9, 1.85, -6.9), 3 * rest ** 2 * move);
      cam.position.addScaledVector(effects.aim.set(-6.0, 2.92, -2.7), 3 * rest * move ** 2);
      cam.position.addScaledVector(effects.overlook, move ** 3);
      effects.aim.set(T.MathUtils.lerp(.023, .46, move), T.MathUtils.lerp(1.29, .99, move),
        T.MathUtils.lerp(z, -10.36, move ** 2));
      cam.lookAt(effects.aim);
      cam.fov = T.MathUtils.lerp(37, 48, move);
      cam.updateProjectionMatrix();
      spectator.actor.pose(time, cam, attention);
    } else if (isOverview && spectator) {
      const move = T.MathUtils.smootherstep(time, farStart, settleTime);
      const pullBack = lookTest ? 1 - (1 - move) ** 2 : ease(farStart, EV.acrossPark + .59, time);
      const slide = lookTest ? move ** 2 : ease(farStart + .30, EV.acrossPark + 1.12, time);
      const settle = ease(settleTime, farEnd, time);
      effects.overlook.set(-4.28 - .12 * settle, 1.79 + .10 * settle, -1.89 + .09 * settle);
      cam.position.set(T.MathUtils.lerp(cam.position.x, effects.overlook.x, slide),
        T.MathUtils.lerp(cam.position.y, effects.overlook.y, pullBack),
        T.MathUtils.lerp(cam.position.z, effects.overlook.z, pullBack));
      effects.aim.set(T.MathUtils.lerp(.023, .91, slide), T.MathUtils.lerp(1.29, 1.16, pullBack),
        T.MathUtils.lerp(z, -9.72, .42 * slide));
      cam.lookAt(effects.aim);
      cam.fov = T.MathUtils.lerp(37, 44, pullBack);
      cam.updateProjectionMatrix();
      spectator.actor.pose(time, cam, attention);
    }
    couple.mesh.position.z = z;
    couple.mesh.rotation.y = Math.atan2(cam.position.x - cam.getWorldDirection(effects.view).x * .12, cam.position.z - z) * .68;
    couple.draw({time: t, walking: pace, reach, clasp, brush, petal: deposit, toward: tilt, look,
      speaking: speaks, nod, seated: false, petalWind: returned ? 0 : petalWind,
      sneak: returned ? 0 : tease * .76, glances: returned ? undefined : [glanceAtHer, glanceAtHim]});
  } else {
    const zoom = ease(EV.movie, EV.consent, time);
    const reached = ease(EV.popcorn - 1.24, EV.popcorn - .32, time) * (1 - ease(EV.popcorn - .18, EV.popcorn + .29, time));
    if (lookTest) setCamera(cam, [
      key(EV.movie, -1.43, 1.59, 5.26, .11, 1.28, 42),
      key(EV.consent, -.90, 1.44, 4.58, .05, 1.29, 39),
    ], time, 0);
    else setCamera(cam, [
      key(EV.movie, -.30, 1.57, 5.35, .03, 1.45, 39),
      key(EV.popcorn, -.11, 1.27, 4.49, .027, 1.19, 37),
      key(EV.consent, -.10, 1.36, 4.48, .025, 1.37, 37),
    ], time, 0);
    couple.mesh.position.set(0, 1.35, .21);
    const material = couple.mesh.material;
    material.color.set(lookTest ? "#f4e6f8" : "#dcbded").lerp(new T.Color("#f3d0e6"), .25 + Math.sin(time * 11) * .09 + zoom * .09);
    couple.draw({time, walking: 0, reach: reached, clasp: 0, brush: 0, petal: 0, toward: .15 + reached * .40,
      look: time > EV.popcorn ? "surprised" : "down", speaking: -1, nod: 0, seated: true});
  }

  cam.getWorldDirection(effects.view);
  effects.focus.set(0, 1.04, couple.mesh.position.z);
  if (isOverview && spectator) {
    effects.spectatorHead.copy(spectator.actor.mesh.position).y = 1.57;
    effects.focus.lerp(effects.spectatorHead, attention * .85);
  }
  effects.focus.sub(cam.position);
  const focusDistance = effects.focus.dot(effects.view);
  effects.lens.focus = focusDistance;
  effects.lens.cInf = isOverview ? (pond ? 2.8 : 5.5) : T.MathUtils.lerp(12, 6, ease(1.8, 6.0, focusDistance));
  return <>
    <primitive object={stage instanceof Grove ? stage.root : stage}/>
    <primitive object={couple.mesh}/>
    {spectator && <primitive object={spectator.group}/>}
    {post}
  </>;
}

export function Park({time, mode = "park"}: {time: number; mode?: Mode}) {
  const {width, height} = useVideoConfig();
  const movie = mode === "movie";
  const opts = getInputProps() as {cinematicLookTest?: boolean; pondLookTest?: boolean};
  const lookTest = !!opts.cinematicLookTest && (movie || (mode === "park" && time >= EV.returnPark));
  const pond = !!opts.pondLookTest && mode === "park";
  return <AbsoluteFill style={{background: movie ? "#392641" : "linear-gradient(175deg,#5390c9 4%,#a9c9e4 39%,#f8d5ce 66%,#e2b5bc)"}}>
    <ThreeCanvas width={width} height={height} shadows={lookTest && !movie} camera={{fov: 37, near: .11, far: 110}}
      gl={{antialias: false, stencil: false, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: true}}>
      <Scene time={time} mode={mode} lookTest={lookTest} pond={pond}/>
    </ThreeCanvas>
    <AbsoluteFill style={{pointerEvents: "none", background: movie
      ? "radial-gradient(ellipse at 52% 47%,transparent 28%,#24152a50 72%,#1c132d94)"
      : "radial-gradient(ellipse at 48% 36%,transparent 43%,#6b406121 83%,#59374f40)"}}/>
  </AbsoluteFill>;
}
