import {useEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode} from "postprocessing";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import * as THREE from "three";
import {GRADES, GradeEffect} from "../../../templates/bridge/grade";
import {InkPass, NOINK} from "../../../templates/bridge/ink";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {applyCamera, evaluateCamera, flashOpacityAt, type CameraEval} from "../../lib/camera";
import {KineticCaptions} from "../../lib/captions";
import {StylizedRig, useRemotionThreeSync, type SceneMood} from "../../lib/smooth3d";
import {FlashOverlay} from "../../lib/vfx";
import {Countryside, ENTRANCE} from "./countryside";
import {CAMERA, FLASH_FRAMES, KICKS, PUNCHES, shotAt} from "./direction";
import {clamp, ease, mix} from "./geometry";
import {Kitchen, Workshop} from "./interiors";
import {SyringeBench, TunnelSection} from "./physics";
import {Pond} from "./pond";
import {bossVisemeAt, CAPTIONS, CUE, FPS} from "./story";

function trackX(state: CameraEval, x: number) {
  state.pos[0] += x;
  state.look[0] += x;
}

class World {
  readonly root = new THREE.Group();
  private readonly sets = {
    valley: new Countryside(this.root),
    kitchen: new Kitchen(this.root),
    workshop: new Workshop(this.root),
    section: new TunnelSection(this.root),
    syringe: new SyringeBench(this.root),
    pond: new Pond(this.root),
  };
  private readonly lighting = new StylizedRig(this.root, 1024);
  private readonly focus = new THREE.Vector3();
  private readonly backdrop = new THREE.Color();

  constructor() {
    this.lighting.sky.scale.setScalar(.19);
  }

  update(frame: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = frame / FPS;
    const shot = shotAt(frame);
    const {stage, id} = shot;
    const camera = evaluateCamera(frame, CAMERA, {fps: FPS, kicks: KICKS, punches: PUNCHES});
    const trainPass = CUE.rockets + .20;
    const beakX = (t - trainPass) * 7.8;
    const chase = ENTRANCE - 9.15 + (t - CUE.legacy) * 1.57;
    const waveProgress = clamp((t - CUE.section) / (CUE.release - CUE.section), 0, 1.12);
    if (id === "legacy-chase" || id === "valley-reveal") trackX(camera, chase);
    if (id === "quiet-exit") trackX(camera, Math.max(0, beakX) * .47);
    if (id === "500-series" || id === "beak-finale") trackX(camera, beakX - .64);
    if (id === "train-as-piston") trackX(camera, 1.53 * ease(t, CUE.section + .41, CUE.wave - .30));
    if (id === "wave-races") trackX(camera, mix(-4.15, 3.39, waveProgress ** 1.34));
    if (id === "syringe") trackX(camera, mix(-.34, .36, ease(t, CUE.press, CUE.press + 1.14)));

    const focus = applyCamera(cam, camera, this.focus);
    cam.layers.enable(NOINK);
    for (const [name, set] of Object.entries(this.sets)) set.root.visible = name === stage;

    const exterior = stage === "valley" || stage === "pond";
    const testDay = stage === "valley" && t >= CUE.test - .1;
    const analytical = stage === "section" || stage === "syringe";
    const mood: SceneMood = exterior ? "day" : stage === "section" ? "interior_cool" : "interior_warm";
    const warm = testDay || stage === "kitchen" || stage === "workshop" || stage === "syringe";
    this.lighting.apply(mood, cam, focus, scene, {
      showSky: exterior,
      shadowExtent: stage === "valley" ? 10.4 : stage === "pond" ? 6.6 : analytical ? 7.3 : 3.3,
      sunAz: stage === "valley" ? -77 : stage === "pond" ? -100 : analytical ? -62 : -110,
      sunEl: testDay ? 33 : exterior ? 41 : 48,
    });
    this.lighting.sun.intensity = exterior ? 2.31 : analytical ? 2.25 : 1.80;
    this.lighting.sun.shadow.intensity = exterior ? .56 : .51;
    this.lighting.hemi.intensity = exterior ? .89 : analytical ? .79 : .96;
    if (testDay) this.lighting.sun.color.set("#fff0cf");
    this.backdrop.set(stage === "section" ? "#283c49" : exterior ? "#7ab3b5" : "#4f585b");
    scene.background = this.backdrop;

    switch (stage) {
      case "valley": {
        const blast = id === "portal-blast" || id === "blast-hits-house";
        const approach = mix(ENTRANCE - 4.25, ENTRANCE + 1.83, ease(t, CUE.approach - .31, CUE.boom - .31));
        const hoodTrial = mix(ENTRANCE - 3.47, ENTRANCE - .45, ease(t, CUE.secondBoom -.77, CUE.snap -.12));
        const legacyX = id === "legacy-chase" || id === "valley-reveal" ? chase : id === "entrance" ? approach
          : id === "hoods-still-boom" || id === "brake" ? hoodTrial
          : blast ? -7.09 + (t - CUE.boom) * 2.89 : undefined;
        const crowdAge = id === "cover-ears" || id === "quiet-realization" ? t - trainPass - .38 : undefined;
        this.sets.valley.animate(cam, t, {
          legacyX, beakX: testDay ? beakX : undefined,
          boomAge: blast ? t - CUE.boom : undefined, crowdAge,
          baffles: id === "hoods-still-boom" || id === "brake",
        });
        break;
      }
      case "kitchen": {
        const quiet = id === "teacups-stay";
        this.sets.kitchen.animate(
          cam, t, quiet ? CUE.teacup -.22 : CUE.dishes -.09, !quiet, quiet, id === "stare-down", CUE.windows,
        );
        break;
      }
      case "workshop": {
        const opening = t < CUE.legacy;
        this.sets.workshop.animate(cam, t, {
          enter: opening ? -1.62 : CUE.lead + .10,
          reveal: opening ? CUE.drawing - .68 : CUE.sketch,
          laugh: opening ? undefined : CUE.laugh,
          snap: opening ? CUE.fired : CUE.quote,
          modelRun: CUE.hoods,
          final: id === "stretched-nose",
          showTrials: id === "engineering-model",
          talk: bossVisemeAt(t),
        });
        break;
      }
      case "section":
        this.sets.section.animate(cam, t, CUE.section, CUE.release, id === "train-as-piston");
        break;
      case "syringe":
        this.sets.syringe.animate(t, CUE.press + .13);
        break;
      case "pond": {
        const close = id === "beak-slices";
        this.sets.pond.animate(cam, t, CUE.dive + .11, close ? CUE.beak + .13 : CUE.splash, close);
        break;
      }
    }

    return {camera, warm};
  }
}

function Scene() {
  const frame = useCurrentFrame();
  const {scene, camera} = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  useRemotionThreeSync(frame, "Draw Bullet Train Beak");
  const world = useMemo(() => new World(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, {
      color: "#342d3f", strength: .51, widthNear: 2.75, widthFar: 1.45,
      distNear: .75, distFar: 12, creaseScale: .49, concaveGain: .19,
    }),
    lens: new LensBlur({maxCoC: 11, nearScale: .95}),
    bloom: new BloomEffect({
      blendFunction: BlendFunction.ADD, luminanceThreshold: 1.0, luminanceSmoothing: .20,
      intensity: .23, mipmapBlur: true, levels: 4, radius: .55,
    }),
    tone: new ToneMappingEffect({mode: ToneMappingMode.NEUTRAL}),
    grade: new GradeEffect(GRADES.day, .26),
  }), [cam, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);

  const state = world.update(frame, cam, scene);
  fx.lens.focus = state.camera.focusDist;
  fx.lens.cInf = state.camera.cInf;
  fx.grade.set(state.warm ? GRADES.golden : GRADES.day);

  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} />
      <primitive object={fx.lens.pre} />
      <primitive object={fx.lens.main} />
      <primitive object={fx.bloom} />
      <primitive object={fx.tone} />
      <primitive object={fx.grade} />
    </EffectComposer>
  ), [fx]);

  return <><primitive object={world.root} dispose={null} />{post}</>;
}

export function BulletTrainBeak() {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <AbsoluteFill style={{background: "#52766f", isolation: "isolate"}}>
      <ThreeCanvas width={width} height={height} shadows="percentage" camera={{fov: 47, near: .032, far: 218}}
        gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}>
        <Scene />
      </ThreeCanvas>
      <FlashOverlay opacity={flashOpacityAt(frame, FLASH_FRAMES) * .46} color="#fcdfb7" />
      <KineticCaptions chunks={CAPTIONS} topPct={70.3} fontSize={80} />
      <Audio src={staticFile("bullet-train-beak/mix.wav")} />
    </AbsoluteFill>
  );
}
