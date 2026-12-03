import * as T from "three";
import {Reflector} from "three/addons/objects/Reflector.js";
import {NOINK} from "../../../templates/bridge/ink";
import {cobbleHD, ctex, rep, rng, stoneHD} from "../../../templates/bridge/paint";
import {box, enamel, matte, mesh, panel, type XYZ} from "./scenery";
import {buildReservoirTown} from "./reservoir-town";

const WATER_Y = -.67;
const TOP_Y = .76;
const TOP_Z = -4.88;
const TOE_Y = -.94;
const TOE_Z = -3.39;
const BANK_TILT = -Math.atan2(TOE_Z - TOP_Z, TOP_Y - TOE_Y);
const SHORE_Z = T.MathUtils.lerp(TOP_Z, TOE_Z, (TOP_Y - WATER_Y) / (TOP_Y - TOE_Y));
export const GAUGE_X = .62;
export const GAUGE_Z = -3.51;

const surfaceVertex = /* glsl */ `
varying vec3 vWorld;
varying vec4 vReflection;
uniform mat4 textureMatrix;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  vReflection = textureMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const surfaceFragment = /* glsl */ `
varying vec3 vWorld;
varying vec4 vReflection;
uniform sampler2D tDiffuse;
uniform float time;
uniform float shore;

float wave(vec2 p, vec2 d, float f, float speed) {
  return sin(dot(p, d) * f + time * speed);
}

void main() {
  vec2 p = vWorld.xz;
  vec3 eye = normalize(cameraPosition - vWorld);
  float strip = wave(p, vec2(0.72, 0.39), 9.2, 2.0);
  float longWave = wave(p, vec2(0.12, 1.0), 5.2, -1.2);
  float crossWave = wave(p + vec2(strip * 0.08, 0.0), vec2(0.52, -0.76), 14.1, 2.44);
  float smallWave = wave(p, vec2(1.0, 0.61), 31.0, -3.8);
  vec3 normal = normalize(vec3(0.013 * strip + 0.006 * crossWave,
    1.0, 0.023 * longWave - 0.012 * crossWave + 0.005 * smallWave));
  vec3 reflected = reflect(-eye, normal);
  vec2 reflectedUV = vReflection.xy / vReflection.w;
  float shoreDistance = max(0.0, vWorld.z - shore);
  reflectedUV = clamp(reflectedUV + vec2(normal.x * .88, normal.z * .29 + smallWave * .0021), 0.007, 0.993);
  vec2 smear = vec2(0.0034, 0.00045) * (1.0 + min(1.1, shoreDistance * .26));
  vec3 reflectedColor = .5 * texture2D(tDiffuse, reflectedUV).rgb
    + .25 * texture2D(tDiffuse, reflectedUV + smear).rgb
    + .25 * texture2D(tDiffuse, reflectedUV - smear).rgb;
  float shallows = exp(-1.38 * shoreDistance);
  float brokenLight = (0.50 + 0.50 * strip) * (0.50 + 0.50 * crossWave);
  vec3 deep = vec3(0.026, 0.093, 0.124);
  vec3 bankWater = vec3(0.071, 0.175, 0.163);
  vec3 color = mix(deep, bankWater, shallows * 0.87);
  color += vec3(0.026, 0.054, 0.038) * brokenLight * shallows;
  float fresnel = 0.13 + 0.47 * pow(1.0 - max(0.0, dot(eye, normal)), 3.2);
  color = mix(color, reflectedColor, fresnel * (0.56 + 0.44 * (1.0 - shallows)));
  vec3 sun = normalize(vec3(-0.47, 0.69, -0.58));
  float glint = pow(max(0.0, dot(reflected, sun)), 98.0);
  color += glint * vec3(0.90, 0.68, 0.39) * (0.42 + 0.56 * brokenLight);
  color += vec3(0.017, 0.035, 0.036) * smoothstep(0.76, 1.0, crossWave) * (0.22 + 0.60 * abs(longWave));
  // A narrow dark contact where the water meets the stone, followed by a broken reflected edge.
  float edge = exp(-shoreDistance * 26.0);
  color = mix(color, vec3(0.035, 0.059, 0.061), edge * 0.49);
  color += vec3(0.06, 0.11, 0.097) * exp(-abs(shoreDistance - .039) * 40.0) * brokenLight;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

function mapped(map: T.Texture, roughness = .77) {
  return new T.MeshStandardMaterial({map, roughness});
}

function cylinderBetween(parent: T.Object3D, from: XYZ, to: XYZ, radius: number, material: T.Material) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to);
  const direction = b.clone().sub(a);
  const object = mesh(parent, new T.CylinderGeometry(radius, radius, direction.length(), 10), material,
    a.clone().addScaledVector(direction, .5).toArray());
  object.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
  object.castShadow = true;
  return object;
}

function railway(parent: T.Object3D, start: number, end: number, height: number, depth: number) {
  const iron = enamel("#384e52");
  const mount = mapped(stoneHD("reservoir-mounts", ["#a49177", "#ad9b82", "#958872"], "#7e7161"));
  const steps = Math.ceil((end - start) / 1.34);
  const spacing = (end - start) / steps;
  for (let i = 0; i <= steps; i++) {
    const x = start + i * spacing;
    box(parent, [.142, .11, .145], [x, height + .049, depth], mount, .014);
    const post = mesh(parent, new T.CylinderGeometry(.019, .027, .76, 10), iron, [x, height + .410, depth]);
    post.castShadow = true;
    const cap = mesh(parent, new T.SphereGeometry(.028, 10, 8), iron, [x, height + .790, depth]);
    cap.scale.y = .7;
  }
  for (const y of [.42, .767]) {
    cylinderBetween(parent, [start, height + y, depth], [end, height + y, depth], .018, iron);
  }
}

function bankHeight(z: number) {
  return T.MathUtils.lerp(TOP_Y, TOE_Y, T.MathUtils.clamp((z - TOP_Z) / (TOE_Z - TOP_Z), 0, 1));
}

function irregularRock() {
  const geometry = new T.IcosahedronGeometry(1, 1);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const n = 1 + .13 * Math.sin(x * 17 + y * 21 + z * 13) + .07 * Math.cos(z * 11 + x * 4);
    points.setXYZ(i, x * n, y * (1 + .10 * Math.sin(x * 17 + z * 5)), z * n);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function boulders(parent: T.Object3D) {
  const random = rng(3182);
  const colors = ["#86786a", "#a19379", "#746d61", "#80785f", "#94937b"];
  const rock = new T.InstancedMesh(irregularRock(), new T.MeshStandardMaterial({roughness: .98}), 112);
  const pose = new T.Object3D();
  for (let i = 0; i < rock.count; i++) {
    const cluster = Math.floor(i / 8);
    const x = -13.1 + cluster * 1.86 + (random() - .5) * 1.35;
    const z = SHORE_Z - .30 + random() * .42;
    const size = .040 + random() ** 1.88 * .225;
    pose.position.set(x, bankHeight(z) - .05 + size * .15, z);
    pose.scale.set(size, size * (.34 + random() * .31), size * (.75 + random() * .58));
    pose.rotation.set(random() * .55, random() * Math.PI * 2, random() * .25);
    pose.updateMatrix();
    rock.setMatrixAt(i, pose.matrix);
    rock.setColorAt(i, new T.Color(colors[Math.floor(random() * colors.length)]));
  }
  rock.castShadow = true;
  rock.receiveShadow = true;
  parent.add(rock);
}

const bladeGeometry = (() => {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute([
    -.05, 0, 0, .052, 0, 0, -.042, .59, -.07, .050, .57, -.07, .12, 1, -.23,
  ], 3));
  geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  geo.computeVertexNormals();
  return geo;
})();

function reeds(parent: T.Object3D, x: number, y: number, z: number, scale: number, salt: number) {
  const root = new T.Group();
  root.position.set(x, y, z);
  parent.add(root);
  const random = rng(salt);
  const plants = new T.InstancedMesh(bladeGeometry,
    new T.MeshStandardMaterial({roughness: .95, side: T.DoubleSide}), 23);
  const point = new T.Object3D();
  for (let i = 0; i < plants.count; i++) {
    const size = scale * (.33 + random() * .61);
    point.position.set((random() - .5) * scale * .56, 0, (random() - .5) * scale * .35);
    point.rotation.set((random() - .5) * .71, random() * 6.28, (random() - .5) * .9);
    point.scale.set(size * (.6 + random()), size, size);
    point.updateMatrix();
    plants.setMatrixAt(i, point.matrix);
    plants.setColorAt(i, new T.Color(["#626a45", "#94864f", "#767747", "#aa9864"][i % 4]));
  }
  plants.castShadow = true;
  plants.receiveShadow = true;
  root.add(plants);
  return root;
}

function fieldGauge() {
  return ctex("reservoir-enamel-gauge", 256, 1024, (g, random) => {
    const glaze = g.createLinearGradient(0, 0, 256, 40);
    glaze.addColorStop(0, "#a8a395");
    glaze.addColorStop(.15, "#ded8c4");
    glaze.addColorStop(.77, "#ede8d0");
    glaze.addColorStop(1, "#aaa393");
    g.fillStyle = glaze;
    g.fillRect(0, 0, 256, 1024);
    g.strokeStyle = "#353a38af";
    g.lineWidth = 7;
    g.strokeRect(13, 9, 229, 1004);
    for (let i = 0; i <= 24; i++) {
      const y = 33 + i * 40;
      g.fillStyle = i % 4 === 0 ? "#393b35" : "#514c41";
      const width = i % 4 === 0 ? 126 : i % 2 === 0 ? 99 : 62;
      g.fillRect(21, y, width, i % 4 === 0 ? 10 : 6);
      if (i % 4 === 0) {
        g.font = "bold 36px Arial";
        g.fillText((1.2 - i / 20).toFixed(1), 157, y + 13);
      }
    }
    g.fillStyle = "#a64b35";
    g.fillRect(18, 354, 221, 20);
    for (let i = 0; i < 138; i++) {
      g.fillStyle = random() > .7 ? "#554a3c3e" : "#92765322";
      g.fillRect(13 + random() * 231, random() * 1024, 1 + random() * 11, 1 + random() * 4);
    }
  });
}

function shutoffValve(parent: T.Object3D) {
  const root = new T.Group();
  root.position.set(1.58, TOP_Y, -5.48);
  root.rotation.y = -.18;
  parent.add(root);
  const pedestal = mapped(stoneHD("reservoir-valve-stone", ["#9a9586", "#aaa08a", "#aa9e85"], "#797461"));
  const iron = enamel("#506963");
  const red = matte("#a36a53");
  box(root, [.54, .21, .45], [0, .098, 0], pedestal, .028);
  cylinderBetween(root, [0, .18, 0], [0, .62, 0], .068, iron);
  cylinderBetween(root, [-.14, .35, 0], [.16, .35, 0], .061, iron);
  const flange = mesh(root, new T.CylinderGeometry(.096, .096, .041, 18), iron, [0, .244, 0]);
  flange.castShadow = true;
  const wheel = mesh(root, new T.TorusGeometry(.144, .018, 10, 36), red, [0, .60, 0]);
  wheel.rotation.x = Math.PI / 2;
  wheel.castShadow = true;
  for (const angle of [0, 2.094, 4.189]) {
    cylinderBetween(root, [0, .6, 0], [.132 * Math.cos(angle), .6, .132 * Math.sin(angle)], .010, red);
  }
}
export class ReservoirStage {
  readonly root = new T.Group();
  private readonly surface: T.ShaderMaterial;
  private readonly foregroundReeds: T.Group;

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    buildReservoirTown(this.root);
    const pool = new Reflector(new T.PlaneGeometry(39.5, 24.5), {
      textureWidth: 472, textureHeight: 838, clipBias: .001, multisample: 0,
      shader: {
        name: "Reservoir reflection",
        uniforms: {
          tDiffuse: {value: null}, textureMatrix: {value: null}, color: {value: null},
          time: {value: 0}, shore: {value: SHORE_Z},
        },
        vertexShader: surfaceVertex, fragmentShader: surfaceFragment,
      },
    });
    pool.position.set(0, WATER_Y, 7.75);
    pool.rotation.x = -Math.PI / 2;
    pool.layers.set(NOINK);
    pool.camera.layers.enable(NOINK);
    this.surface = pool.material as T.ShaderMaterial;
    this.surface.toneMapped = false;
    this.root.add(pool);

    const stone = mapped(rep(stoneHD("reservoir-hand-set-granite",
      ["#a09684", "#8e8c80", "#a69c8a", "#91978e", "#968d7d"], "#6e6b60"), 11.6, .96));
    const quay = panel(this.root, 32, Math.hypot(TOP_Z - TOE_Z, TOP_Y - TOE_Y),
      [0, (TOP_Y + TOE_Y) / 2, (TOP_Z + TOE_Z) / 2], stone, BANK_TILT);
    quay.receiveShadow = true;
    const street = mapped(rep(cobbleHD(), 4.1, .641), .93);
    const path = panel(this.root, 30, 7.6, [0, TOP_Y - .005, -8.67], street, -Math.PI / 2);
    path.receiveShadow = true;
    box(this.root, [29.6, .13, .36], [0, TOP_Y + .027, TOP_Z - .060], matte("#bdb39b"), .019);

    const silt = ctex("reservoir-weathered-waterline", 1024, 128, (g, random) => {
      const dark = g.createLinearGradient(0, 0, 0, 128);
      dark.addColorStop(0, "#69523300");
      dark.addColorStop(.25, "#69523348");
      dark.addColorStop(.48, "#7469547f");
      dark.addColorStop(.74, "#53746755");
      dark.addColorStop(1, "#364e5c81");
      g.fillStyle = dark;
      g.fillRect(0, 0, 1024, 128);
      for (let i = 0; i < 355; i++) {
        g.fillStyle = i % 3 ? "#5c5a3f35" : "#87997e53";
        g.fillRect(random() * 1024, 12 + random() * 89, .6 + random() * 5, 5 + random() * 24);
      }
    });
    const stained = panel(this.root, 31.9, 1.37, [0, -.37, -3.88],
      new T.MeshLambertMaterial({map: silt, transparent: true, depthWrite: false}), BANK_TILT);
    stained.position.addScaledVector(new T.Vector3(0, -Math.sin(BANK_TILT), Math.cos(BANK_TILT)), .009);
    stained.layers.set(NOINK);
    railway(this.root, -12.8, 13.4, TOP_Y + .025, -5.19);
    shutoffValve(this.root);

    // Step down to the gauge: a thick stone landing, bracket bolts, and an enamel reading plate.
    const block = mapped(stoneHD("reservoir-steps", ["#aca18d", "#9e9583", "#a0937d"], "#817362"));
    for (let step = 0; step < 7; step++) {
      const y = TOP_Y - step * .213;
      const z = -4.59 + step * .211;
      box(this.root, [.71, .26, .29], [GAUGE_X + .33, y - .12, z], block, .028);
    }
    box(this.root, [.334, 1.49, .44], [GAUGE_X, -.056, GAUGE_Z - .225], block, .030);
    const scale = panel(this.root, .234, 1.40, [GAUGE_X, -.05, GAUGE_Z + .008],
      mapped(fieldGauge(), .42));
    scale.castShadow = false;
    const fastener = enamel("#62685f");
    for (const y of [-.675, .583]) {
      const bolt = mesh(this.root, new T.SphereGeometry(.018, 10, 8), fastener, [GAUGE_X, y, GAUGE_Z + .015]);
      bolt.scale.z = .27;
    }

    boulders(this.root);
    for (const [index, x] of [-9.4, -8.2, -5.4, -4.8, -3.6, -1.87, -1.43, 1.81, 2.20, 2.66, 5.4, 7.2, 10.3].entries()) {
      const z = SHORE_Z - .37 - index % 3 * .12;
      reeds(this.root, x, bankHeight(z) - .017, z, .29 + (index % 4) * .10, 579 + index * 61);
    }
    box(this.root, [3.15, 1.10, 3.1], [5.12, -.28, 5.74], stone, .045);
    box(this.root, [3.31, .13, 3.0], [5.13, .32, 5.68], matte("#b5a589"), .026);
    railway(this.root, 3.66, 6.68, .38, 4.48);
    this.foregroundReeds = reeds(this.root, 3.68, .387, 4.43, .86, 1215);
  }

  animate(time: number) {
    this.surface.uniforms.time.value = time;
    this.foregroundReeds.rotation.z = Math.sin(time * 2.1) * .059;
  }
}
