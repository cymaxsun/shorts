import {useEffect, useLayoutEffect, useMemo} from "react";
import {useThree} from "@react-three/fiber";
import {EffectComposer} from "@react-three/postprocessing";
import {ThreeCanvas} from "@remotion/three";
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {
  BloomEffect, BrightnessContrastEffect, HueSaturationEffect,
  ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from "postprocessing";
import * as T from "three";
import {LensBlur} from "../../../templates/bridge/lensblur";
import {CHAR} from "../../../templates/bridge/shade";
import {applyCamera, evaluateCamera} from "../../lib/camera";
import {
  buildEnvMap, createHybridInkPass, markNoInk, NOINK, noInkFallback,
  placePbrModel, stylizeModel, stylizedWoodPlankMat, usePbrAssets, type PbrBundle,
} from "../../lib/pbr3d";
import {useRemotionThreeSync} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {CAMERA_PATH, cameraKeys, SWITCH_FRAME} from "./direction";

const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";
const assetsConfig = {
  models: [{id: "workshop", path: "blender-workbench/workshop.glb"}],
  hdris: [HDRI],
};

function shadow(light: T.DirectionalLight | T.SpotLight) {
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = .017;
  light.shadow.bias = -.0004;
  light.shadow.radius = 3;
}

function buildWorkshop(assets: PbrBundle) {
  const root = new T.Group();
  const set = placePbrModel(root, assets.models, "workshop", {centerXZ: false, ground: false});
  stylizeModel(set, {
    blurAlbedo: 0,
    envMapIntensity: .64,
    matteRoughness: [.52, .94],
    skipNames: ["Frosted Bulb", "Night Through the Window", "Amber Lights Across the Street"],
  });

  const floor = set.getObjectByName("WorkshopFloor");
  if (floor instanceof T.Mesh) {
    floor.material = stylizedWoodPlankMat({
      key: "clockmaker-workshop",
      palette: ["#774e40", "#855846", "#885547", "#765149"],
      seamColor: "#432b34",
      planks: 10,
      repeat: [1.4, 1.2],
    });
    floor.castShadow = false;
    markNoInk(floor);
  }
  set.traverse((object) => {
    if (/Distant_Roof|Far_Painted_Roof|Roof_Gable|Across_the_Street|Far_Night_Star|WindowNight/.test(object.name)) {
      markNoInk(object);
      if (object instanceof T.Mesh) object.castShadow = false;
    }
  });

  const button = set.getObjectByName("SwitchButton");
  const contact = set.getObjectByName("SwitchContact");
  const bulb = set.getObjectByName("LampBulb");
  if (!button || !contact || !(bulb instanceof T.Mesh) || !(bulb.material instanceof T.MeshStandardMaterial)) {
    throw new Error("The workshop GLB must include SwitchButton, SwitchContact, and LampBulb.");
  }
  bulb.castShadow = false;
  bulb.material.emissive.set("#ffc269");

  const actor = new StickActor({
    seed: 924,
    outfit: {style: "overalls", primary: "#ac6145", secondary: "#426e70", accent: "#d5a166"},
    headgear: {hair: "bun", hairColor: "#392b33", hairClip: "#d8a15b", accessories: ["round_glasses"]},
  }, {scale: 1.02});
  root.add(actor.root);
  noInkFallback(root);

  const ambient = new T.HemisphereLight("#b7caff", "#654250", .68);
  const windowKey = new T.DirectionalLight("#91b5ff", 1.49);
  windowKey.position.set(-1.12, 2.77, -.6);
  windowKey.target.position.set(-.24, .92, .48);
  shadow(windowKey);
  Object.assign(windowKey.shadow.camera, {left: -2.8, right: 2.8, top: 2.8, bottom: -2.8, near: .1, far: 8});
  windowKey.shadow.camera.updateProjectionMatrix();

  const fill = new T.DirectionalLight("#aabcea", .72);
  fill.position.set(.8, 1.9, 2.4);
  fill.target.position.set(.1, 1.14, .20);

  const pool = new T.SpotLight("#ffbb69", 0, 3.1, .90, .61, 2);
  pool.position.set(.54, 1.505, .11);
  pool.target.position.set(.40, .96, .29);
  shadow(pool);

  const bounce = new T.PointLight("#ffc486", 0, 2.0, 2);
  bounce.position.set(.22, 1.18, .53);
  const shadeSpill = new T.PointLight("#ffd3a3", 0, 2.4, 2);
  shadeSpill.position.set(.65, 1.63, .21);
  root.add(ambient, windowKey, windowKey.target, fill, fill.target, pool, pool.target, bounce, shadeSpill);

  return {root, actor, button, contact, buttonY: button.position.y, bulb: bulb.material, pool, bounce, shadeSpill};
}

function WorkshopView({assets, frame, fps}: {assets: PbrBundle; frame: number; fps: number}) {
  const {scene, gl, camera} = useThree();
  const cam = camera as T.PerspectiveCamera;
  const world = useMemo(() => buildWorkshop(assets), [assets]);
  const contactPosition = useMemo(() => new T.Vector3(), []);
  const env = useMemo(() => buildEnvMap(gl, assets.hdris[HDRI]), [assets, gl]);
  const effects = useMemo(() => ({
    ink: createHybridInkPass(scene, cam, {
      color: "#211a26", strength: .83, widthNear: 2.85, widthFar: 1.6,
      distNear: 1.5, distFar: 8, creaseScale: .55, concaveGain: .42,
    }),
    lens: new LensBlur({maxCoC: 4.6, nearScale: .60}),
    bloom: new BloomEffect({luminanceThreshold: 1.06, intensity: .23, mipmapBlur: true}),
    tone: new ToneMappingEffect({mode: ToneMappingMode.ACES_FILMIC}),
    saturation: new HueSaturationEffect({saturation: .13}),
    contrast: new BrightnessContrastEffect({brightness: .012, contrast: .075}),
    vignette: new VignetteEffect({offset: .36, darkness: .26}),
  }), [scene, cam]);

  useLayoutEffect(() => {
    scene.environment = env;
    scene.environmentIntensity = .41;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [env, scene]);

  useEffect(() => () => {
    world.actor.dispose();
    effects.ink.dispose();
  }, [effects, world]);

  useLayoutEffect(() => {
    const tint = CHAR.uCharTint.value.clone();
    const away = CHAR.uSideTint.value.clone();
    return () => {
      CHAR.uCharTint.value.copy(tint);
      CHAR.uSideTint.value.copy(away);
    };
  }, []);

  const view = evaluateCamera(frame, cameraKeys, {fps, path: CAMERA_PATH});
  applyCamera(cam, view);
  cam.layers.enable(NOINK);
  effects.lens.focus = view.focusDist;
  effects.lens.cInf = view.cInf;

  const travel = T.MathUtils.smootherstep(frame, SWITCH_FRAME - 5, SWITCH_FRAME)
    - .40 * T.MathUtils.smootherstep(frame, SWITCH_FRAME + 3, SWITCH_FRAME + 12);
  world.button.position.y = world.buttonY - .043 * travel;
  world.contact.getWorldPosition(contactPosition);

  const power = T.MathUtils.smootherstep(frame, SWITCH_FRAME, SWITCH_FRAME + 10);
  world.pool.intensity = power * 6.9;
  world.bounce.intensity = power * 1.32;
  world.shadeSpill.intensity = power * .56;
  world.bulb.emissiveIntensity = .035 + power * 3.6;
  CHAR.uCharTint.value.set(.88 + .12 * power, .94 - .10 * power, 1 - .19 * power);
  CHAR.uSideTint.value.set(.89, .91, .98);

  const reach = T.MathUtils.smootherstep(frame, 40, 73)
    * (1 - T.MathUtils.smootherstep(frame, 88, 112));
  const settle = T.MathUtils.smootherstep(frame, 117, 166);
  const relief = T.MathUtils.smootherstep(frame, 167, 216);
  const handApproach = .115 * (1 - reach);
  world.actor.pose(cam, {
    at: [-.52 + .075 * reach - .023 * relief, 0, .33 + .025 * reach],
    t: frame / fps,
    expr: frame < 84 ? "skeptical" : frame < 103 ? "deadpan" : "smile",
    blink: frame > 82 && frame < 90 ? 1 - Math.abs(frame - 86) / 4 : undefined,
    tilt: -3 + reach * 12 + settle * 8 - relief * 7,
    headTilt: -7 + reach * 10 + settle * 7,
    look: .65,
    lookDown: .20 + .42 * reach + .26 * settle - .27 * relief,
    facing: 1,
    light: -2.35 + 1.39 * power,
    leftArm: "hip",
    rightArm: "rest",
    feetWorld: [
      {ankle: [-.60, .018, .38], toe: [-.55, .018, .424]},
      {ankle: [-.45, .018, .30], toe: [-.39, .018, .336]},
    ],
    reachWorld: {
      side: 1, amount: reach, lockTip: true,
      target: [contactPosition.x - handApproach, contactPosition.y + handApproach * .52, contactPosition.z],
    },
  });

  useRemotionThreeSync(frame, "Workbench scene update");

  return (
    <>
      <primitive object={world.root} dispose={null} />
      <EffectComposer multisampling={2}>
        <primitive object={effects.ink} />
        <primitive object={effects.lens.pre} />
        <primitive object={effects.lens.main} />
        <primitive object={effects.bloom} />
        <primitive object={effects.tone} />
        <primitive object={effects.saturation} />
        <primitive object={effects.contrast} />
        <primitive object={effects.vignette} />
      </EffectComposer>
    </>
  );
}

export function BlenderWorkbench() {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const assets = usePbrAssets(assetsConfig);
  if (!assets) return null;

  return (
    <AbsoluteFill style={{backgroundColor: "#202b46"}}>
      <ThreeCanvas
        width={width}
        height={height}
        gl={{antialias: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "high-performance"}}
        camera={{near: .04, far: 28, fov: 43}}
        shadows="percentage"
      >
        <WorkshopView assets={assets} frame={frame} fps={fps} />
      </ThreeCanvas>
      <Audio src={staticFile("blender-workbench/foley.wav")} />
    </AbsoluteFill>
  );
}
