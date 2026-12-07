import * as THREE from "three";
import type {PbrBundle} from "../../lib/pbr3d";
import {ATRIUM_DAY_KEY, buildAtrium} from "./atrium";
import {buildHydraulics} from "./hydraulics";
import {addRain} from "./rain";
import {damperMotion, ramp} from "./storyDirection";
import {makeVisitor, poseVisitor} from "./visitors";

export function buildStormAtrium(assets: PbrBundle) {
  const atrium = buildAtrium(assets, true);
  const {root, room, city, shadeCity, ball, setLift, sun, fill, ambient, goldBounce, shafts} = atrium;
  const hydraulics = buildHydraulics(room);
  const rain = addRain(city, [-22, 22, -8, 12, -22.5, -7.02], 4300);
  const glassRain = addRain(city, [-8.5, 8.1, -4, 8.3, -7.09, -6.91], 1450);
  const cast = [0, 1, 2].map((i) => makeVisitor(root, i, [1.02, 0.96, 0.89][i]));
  const sunDay = sun.color.clone();
  const sunStorm = new THREE.Color("#7193d7");
  const fillDay = fill.color.clone();
  const fillStorm = new THREE.Color("#83b0ef");
  const rescueRim = new THREE.PointLight("#b2dbff", 4, 7.4, 2);
  rescueRim.position.set(0.17, 2.66, 1.99);
  root.add(rescueRim);

  return {root, pose(cam: THREE.PerspectiveCamera, time: number) {
    const {side, forward, swayX, swayZ, storm} = damperMotion(time);
    const gust = 0.38 + 0.47 * ramp(time, 35.45, 37.29) + 0.11 * Math.sin(time * 1.6);
    const lightning = Math.exp(-(((time - 32.36) / 0.105) ** 2));
    const settle = ramp(time, 29.28, 30.76);
    const leanIn = ramp(time, 35.32, 37.56);
    const step = ramp(time, 37.90, 38.56);
    const yank = ramp(time, 38.22, 38.65);
    const stumble = ramp(time, 38.47, 39.10);
    const recover = ramp(time, 39.48, 40.21);
    const glance = ramp(time, 42.79, 43.75);
    const alarm = ramp(time, 36.04, 37.25) * (1 - ramp(time, 42.14, 43.65));

    // The friend leans over first. The woman plants and pulls; the friend steps back a beat later.
    const friendX = -2.04 + 0.29 * settle + 0.18 * yank - 0.10 * stumble + swayX;
    const friendZ = 2.55 - 0.40 * settle - 0.40 * leanIn + 0.91 * yank + 0.25 * stumble + swayZ;
    const womanX = -0.60 - 0.26 * step + 0.34 * stumble + swayX;
    const womanZ = 2.85 - 0.38 * settle + 0.12 * step + 0.29 * stumble + swayZ;
    const grip: [number, number, number] = [friendX + 0.24, 0.91 + 0.10 * yank, friendZ + 0.09];
    const gripping = ramp(time, 37.83, 38.20) * (1 - ramp(time, 39.62, 40.01));
    const friendStepping = stumble > 0.005 && stumble < 0.995;
    const womanStepping = step > 0.004 && step < 0.995;

    room.position.set(swayX, 0, swayZ);
    shadeCity(storm);
    sun.intensity = THREE.MathUtils.lerp(ATRIUM_DAY_KEY.intensity, 0.73, storm) + lightning * 1.10;
    sun.color.copy(sunDay).lerp(sunStorm, storm);
    fill.intensity = 0.45 - storm * 0.08 + lightning * 0.24;
    fill.color.copy(fillDay).lerp(fillStorm, storm);
    ambient.intensity = 0.54 - storm * 0.12;
    goldBounce.intensity = 14 + storm * 6;
    rescueRim.intensity = 3 + 11 * ramp(time, 38.75, 40.36) * (1 - ramp(time, 42.44, 43.34));
    for (const shaft of shafts) {
      (shaft.material as THREE.ShaderMaterial).uniforms.uOp.value = ATRIUM_DAY_KEY.shaftOpacity * (1 - 0.94 * storm);
    }
    setLift(1, side, forward);
    hydraulics(ball.position, time);
    rain(time, storm * (0.87 + gust * 0.40), gust);
    glassRain(time + 0.32, storm * (0.94 + lightning * 0.21), gust * 0.75);

    poseVisitor(cast[0], cam, time, {
      at: [womanX, 0.007 - 0.08 * gripping, womanZ], look: -0.93 + glance * 1.72,
      facing: glance > 0.54 ? 1 : -1,
      expr: alarm > 0.18 ? "shock" : storm > 0.55 ? "nervous" : "smile",
      mode: womanStepping ? "walk" : "stand", phase: step * 4.8,
      tilt: -15 * (step - yank) + 27 * (yank - recover), headTilt: 11 * (yank - recover),
      reachWorld: gripping > 0.001 ? {side: -1, target: grip, amount: gripping, lockTip: true} : undefined,
      rightArm: alarm > 0.3 && time > 39.1 ? "raise" : "rest",
    });
    poseVisitor(cast[1], cam, time + 0.51, {
      at: [friendX, 0.007 - 0.12 * (stumble - recover), friendZ], look: -0.86 + glance * 1.34,
      facing: glance > 0.55 ? 1 : -1, expr: alarm > 0.24 ? "shock" : storm > 0.4 ? "nervous" : "smile",
      mode: friendStepping ? "walk" : "stand", phase: stumble * 9.2 + 1.3,
      tilt: -16 * (leanIn - yank) + 19 * (yank - recover), headTilt: -8 * (leanIn - recover),
      leftArm: alarm > 0.42 ? "raise" : "rest",
      reachWorld: gripping > 0.001 ? {side: 1, target: grip, amount: gripping, lockTip: true} : undefined,
    });
    const recoil = ramp(time, 36.73, 38.07);
    poseVisitor(cast[2], cam, time + 0.85, {
      at: [-4.19 - 0.67 * recoil + swayX, 0.007, 2.38 + 0.38 * recoil + swayZ],
      expr: alarm > 0.23 ? "shock" : storm > 0.5 ? "nervous" : "smile",
      facing: 1, look: 0.84, tilt: -8 * alarm, leftArm: alarm > 0.34 ? "raise" : "rest",
      mode: recoil > 0.005 && recoil < 0.995 ? "walk" : "stand", phase: recoil * 7.4,
    });
  }};
}
