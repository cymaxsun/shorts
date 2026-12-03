import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {beamHD, ctex, jit, rep, rng, stoneHD} from "../../../templates/bridge/paint";
import {box, matte, mesh, type XYZ} from "./scenery";

const plaster = ["#dbcca9", "#b8a88e", "#b6bfad"];
const tile = ["#525b65", "#5b666b", "#776762"];
const earth = new T.MeshStandardMaterial({vertexColors: true, roughness: .98});
const foliage = new T.MeshStandardMaterial({roughness: .95, flatShading: true});
const leaf = new T.IcosahedronGeometry(1, 1);
const cedarForm = new T.LatheGeometry([
  [.00, -.96], [.48, -.90], [.69, -.68], [.46, -.53], [.63, -.29], [.42, -.13],
  [.55, .10], [.35, .26], [.44, .44], [.25, .54], [.23, .78], [.00, 1.10],
].map(([x, y]) => new T.Vector2(x, y)), 9);
const timber = matte("#463832");
const bronze = matte("#68574d");
const mortar = matte("#9d9c8b");
const gableTime = [0, .18, .38, .58, .76, .90, 1];

function finish(color: string, wood = false) {
  const map = ctex((wood ? "cedar-" : "shikkui-") + color, 512, 512, (g, random) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 512; row += 64) {
      if (wood) {
        g.fillStyle = jit(random, color, .14, 4, .1);
        g.fillRect(0, row + 2, 512, 62);
        g.fillStyle = "#261e2580";
        g.fillRect(0, row, 512, 5);
        g.fillStyle = "#e8d5af65";
        g.fillRect(0, row + 6, 512, 2);
      }
      for (let i = 0; i < 106; i++) {
        g.fillStyle = random() > .49 ? "#f7e0b838" : "#4b40362c";
        g.fillRect(random() * 512, row + random() * 62, 1 + random() * (wood ? 112 : 11), 1 + random() * 2);
      }
    }
    const patina = g.createLinearGradient(0, 0, 0, 512);
    patina.addColorStop(0, "#312c3635");
    patina.addColorStop(.25, "#ffffff00");
    patina.addColorStop(.70, "#ffffff00");
    patina.addColorStop(1, "#716b4355");
    g.fillStyle = patina;
    g.fillRect(0, 0, 512, 512);
  });
  return new T.MeshStandardMaterial({map, roughness: .89});
}

function ceramic(color: string) {
  const map = ctex("kawara-" + color, 512, 512, (g, random) => {
    for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) {
      const shade = g.createLinearGradient(x, y, x + 64, y);
      shade.addColorStop(0, jit(random, color, .13));
      shade.addColorStop(.42, jit(random, color, .067));
      shade.addColorStop(.71, jit(random, color, .19));
      shade.addColorStop(.83, "#67737b");
      shade.addColorStop(.97, "#333b40");
      shade.addColorStop(1, color);
      g.fillStyle = shade;
      g.fillRect(x, y, 64, 64);
      g.fillStyle = "#d7dfd640";
      g.fillRect(x, y + 2, 64, 2);
      g.fillStyle = "#1c202675";
      g.fillRect(x, y + 60, 64, 4);
      for (let dot = 0; dot < 12; dot++) {
        g.fillStyle = "#d2c5a84d";
        g.fillRect(x + random() * 62, y + random() * 61, 1 + random() * 4, 1);
      }
    }
  });
  const cells = rep(map, 2.1, 1.45);
  return new T.MeshStandardMaterial({map: cells, roughness: .62, side: T.DoubleSide});
}

function timberLine(parent: T.Object3D, start: XYZ, end: XYZ, radius: number, material: T.Material) {
  const a = new T.Vector3(...start);
  const direction = new T.Vector3(...end).sub(a);
  const length = direction.length();
  const part = mesh(parent, new T.CylinderGeometry(radius * .87, radius, length, 7), material,
    a.addScaledVector(direction, .5).toArray());
  part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.divideScalar(length));
  return part;
}

function roof(parent: T.Object3D, w: number, d: number, y: number, rise: number, color: string, wall: T.Material, detail: boolean) {
  const roofTile = ceramic(color);
  const cap = matte(color);
  const heightAt = (t: number) => y + rise * (1 - t) ** 1.38;
  const points: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (const side of [-1, 1]) {
    const offset = points.length / 3;
    for (const t of gableTime) {
      points.push(-w / 2, heightAt(t), side * d * t / 2, w / 2, heightAt(t), side * d * t / 2);
      uv.push(0, 1 - t, 1, 1 - t);
    }
    for (let i = 0; i < gableTime.length - 1; i++) {
      const p = offset + i * 2;
      if (side > 0) indices.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
      else indices.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const surface = mesh(parent, geometry, roofTile, [0, 0, 0]);
  surface.castShadow = detail;
  const profile = new T.Shape();
  profile.moveTo(-d / 2 + .06, y - .13);
  profile.lineTo(d / 2 - .06, y - .13);
  const silhouette = [...gableTime].reverse().concat(gableTime.slice(1).map(t => -t));
  for (const t of silhouette) profile.lineTo(t * (d / 2 - .06), heightAt(Math.abs(t)) - .032);
  profile.closePath();
  const soffit = new T.ExtrudeGeometry(profile, {depth: w - .11, bevelEnabled: false, curveSegments: 1});
  soffit.rotateY(-Math.PI / 2);
  mesh(parent, soffit, wall, [w / 2 - .055, 0, 0]);
  timberLine(parent, [-w / 2 - .07, y + rise + .046, 0], [w / 2 + .07, y + rise + .046, 0], .081, cap);
  for (const z of [-d / 2, d / 2]) {
    box(parent, [w + .09, .123, .076], [0, y - .024, z], timber);
    if (!detail) continue;
    timberLine(parent, [-w / 2 - .015, y - .029, z * 1.018], [w / 2 + .015, y - .058, z * 1.018], .043, bronze);
    for (let x = -w / 2 + .14; x < w / 2; x += .31) {
      box(parent, [.065, .075, .37], [x, y - .095, z * .96], timber);
    }
  }
  if (detail) for (const x of [-w / 2, w / 2]) for (const side of [-1, 1]) {
    for (let i = 1; i < gableTime.length; i++) {
      const t = gableTime[i], last = gableTime[i - 1];
      timberLine(parent, [x, heightAt(last), side * d * last / 2],
        [x, heightAt(t), side * d * t / 2], .039, cap);
    }
  }
}

function windowUnit(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, curtains: boolean) {
  const glass = new T.MeshStandardMaterial({color: curtains ? "#819593" : "#516777", roughness: .36, metalness: .08});
  box(parent, [w + .115, h + .08, .043], [x, y, z], timber);
  box(parent, [w, h - .034, .042], [x, y + .011, z + .026], glass);
  const trim = matte(curtains ? "#777062" : "#92806b");
  for (const offset of [-.5, 0, .5]) box(parent, [.039, h + .04, .029], [x + w * offset, y, z + .056], trim);
  box(parent, [w + .045, .037, .027], [x, y - h * .22, z + .058], trim);
  box(parent, [w + .155, .063, .113], [x, y - h / 2 - .021, z + .029], trim);
  for (const side of [-1, 1]) {
    const curtain = matte(curtains ? "#adb4a0" : "#87969e");
    box(parent, [w * .165, h * .64, .008], [x + side * w * .35, y + h * .044, z + .05], curtain);
  }
}

type House = {
  x: number; y: number; z: number; w: number; d: number; height: number; angle: number; wall: string; tiles: string;
  detail?: "slats" | "balcony" | "gable";
};

function house(parent: T.Object3D, spec: House) {
  const {x, y, z, w, d, height: h, angle, tiles, detail} = spec;
  const home = new T.Group();
  home.position.set(x, y, z);
  home.rotation.y = angle;
  parent.add(home);
  const wall = finish(spec.wall, detail === "slats");
  const cedar = finish("#796454", true);
  const f = d / 2;
  box(home, [w + .09, .28, d + .07], [0, .10, 0], mortar);
  box(home, [w, h, d], [0, h / 2 + .10, 0], wall);
  if (!detail) {
    roof(home, w + .42, d + .41, h + .08, h * .25, tiles, wall, false);
    box(home, [w * .42, h * .27, .04], [0, h * .66, f + .035], matte("#596568"));
    return;
  }
  box(home, [w, .71, .04], [0, .58, f + .024], cedar);
  const facingRoof = new T.Group();
  if (detail === "gable") facingRoof.rotation.y = Math.PI / 2;
  home.add(facingRoof);
  roof(facingRoof, (detail === "gable" ? d : w) + .55, (detail === "gable" ? w : d) + .53,
    h + .095, .85, tiles, wall, true);
  for (const side of [-1, 1]) {
    box(home, [.10, h, .055], [side * (w / 2 - .125), h / 2 + .10, f + .042], timber);
    windowUnit(home, side * w * .257, h * .79, f + .033, w * .29, .92, detail !== "slats");
  }
  box(home, [w + .055, .106, .10], [0, h * .51, f + .047], timber);
  windowUnit(home, -w * .24, h * .30, f + .037, w * .35, .83, true);
  windowUnit(home, w * .16, .82, f + .036, .67, 1.43, false);
  box(home, [.86, .112, .37], [w * .16, .057, f + .16], mortar);
  box(home, [.043, .048, .037], [w * .16 - .12, .77, f + .092], bronze);
  const pipeX = w / 2 - .21;
  timberLine(home, [pipeX, h + .09, f + .23], [pipeX, h - .24, f + .101], .034, bronze);
  timberLine(home, [pipeX, h - .20, f + .101], [pipeX, .17, f + .101], .032, bronze);
  for (const bracket of [.55, h * .59, h - .34]) box(home, [.125, .048, .10], [pipeX, bracket, f + .07], timber);
  const ledge = h * .585;
  if (detail === "balcony") {
    const front = f + .54;
    box(home, [w * .88, .14, .66], [-.07, ledge, front - .23], cedar);
    for (const level of [.08, .61]) box(home, [w * .88, .044, .043], [-.07, ledge + level, front], bronze);
    for (let i = 0; i <= 19; i++) box(home, [.034, .565, .041],
      [-w * .43 - .065 + i * w * .86 / 19, ledge + .329, front], bronze);
    for (let i = 0; i < 3; i++) {
      const sheet = box(home, [.31, .38 - i * .045, .026],
        [-w * .32 + i * .36, ledge + .43, front + .031], matte(["#eee3c8", "#b9c7bb", "#a98573"][i]));
      sheet.rotation.z = (i - 1) * .047;
    }
  } else {
    const awning = box(home, [w * .86, .065, .66], [0, ledge - .17, f + .23], ceramic(tiles));
    awning.rotation.x = .19;
  }
  if (detail !== "gable") {
    const aerial = [w * .23, h + .57, f * -.40] satisfies XYZ;
    timberLine(home, aerial, [aerial[0], aerial[1] + 1.19, aerial[2]], .015, bronze);
    for (let i = 0; i < 4; i++) {
      const reach = .22 + i * .055;
      timberLine(home, [aerial[0] - reach, aerial[1] + 1.09 - i * .15, aerial[2]],
        [aerial[0] + reach, aerial[1] + 1.09 - i * .15, aerial[2] + .11], .012, bronze);
    }
  }
}

function hillHeight(x: number, z: number) {
  const incline = T.MathUtils.smoothstep(-z, 14, 40);
  const contours = 2.1 * Math.cos(x * .119 + z * .14) + 1.23 * Math.sin(x * .22 - z * .19);
  const plateau = 5 * Math.exp(-((x - 8) ** 2 + (z + 35) ** 2) / 196);
  return .73 + incline * (5.4 + contours + plateau);
}

function hills(parent: T.Object3D) {
  const ground = new T.PlaneGeometry(84, 52, 52, 35);
  ground.rotateX(-Math.PI / 2);
  ground.translate(0, 0, -40.3);
  const random = rng(6567);
  const colors = [];
  const pos = ground.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, hillHeight(pos.getX(i), pos.getZ(i)));
    const tint = new T.Color("#687d54").lerp(new T.Color("#3e655c"), random() * .88);
    colors.push(tint.r, tint.g, tint.b);
  }
  ground.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  const hillside = mesh(parent, ground, earth, [0, 0, 0]);
  hillside.layers.set(NOINK);
}

function trees(parent: T.Object3D) {
  const canopies: {at: XYZ; size: XYZ; hue: string}[] = [];
  const cedars: typeof canopies = [];
  const random = rng(2295);
  const green = ["#4e694b", "#566c4b", "#6e8551", "#3b604f", "#779158", "#39584a", "#899764"];
  const groves: [number, number, number, number][] = [
    [-9.0, -10.9, 1.6, 4], [-3.0, -12.8, 1.9, 2.7], [2.0, -11.5, 1.85, 4.1],
    [6.3, -12.1, 2.3, 3.5], [-.9, -18.7, 2.3, 4.6], [-6.1, -17.0, 2.8, 5.4],
    [-11.6, -19.1, 2.5, 5.2], [7.9, -17.9, 2.8, 5.7],
  ];
  for (const [x, z, spread, height] of groves) {
    const y = hillHeight(x, z);
    timberLine(parent, [x, y, z], [x + .15, y + height * .86, z - .17], height * .043, timber);
    for (let i = 0; i < 19; i++) {
      const s = .41 + random() * .56;
      const angle = i * 2.39996;
      const rise = .39 + i / 29;
      const drift = (1.16 - rise) * spread * (random() * .59 + .41);
      canopies.push({at: [x + Math.cos(angle) * drift, y + height * rise, z + Math.sin(angle) * drift],
        size: [s * spread * .57, s * height * .23, s * spread * .56], hue: green[i % green.length]});
    }
  }
  for (let i = 0; i < 520; i++) {
    const z = -21 - random() * 34, x = (random() - .53) * 68;
    const s = .30 + random() ** .69 * 1.71;
    const cedar = i % 3 !== 0;
    (cedar ? cedars : canopies).push({at: [x, hillHeight(x, z) + s * .84, z],
      size: cedar ? [s * .74, s * 1.08, s * .74] : [s * .59, s * .64, s * .67], hue: green[i % green.length]});
  }
  for (const [geometry, plants] of [[leaf, canopies], [cedarForm, cedars]] as const) {
    const grove = new T.InstancedMesh(geometry, foliage, plants.length);
    const pose = new T.Object3D();
    for (const [i, {at, size, hue}] of plants.entries()) {
      pose.position.set(...at);
      pose.rotation.set(random() * .16, random() * 6.28, random() * .14);
      pose.scale.set(...size);
      pose.updateMatrix();
      grove.setMatrixAt(i, pose.matrix);
      grove.setColorAt(i, new T.Color(hue));
    }
    grove.receiveShadow = true;
    grove.layers.set(NOINK);
    parent.add(grove);
  }
}

function gardens(parent: T.Object3D) {
  const shrubs = new T.InstancedMesh(leaf, foliage, 126);
  const random = rng(1684);
  const pose = new T.Object3D();
  const plants: [number, number, number][] = [
    [-8.85, -8.91, .65], [-4.38, -9.65, .87], [.51, -8.70, .91],
    [4.81, -9.1, 1.17], [8.06, -8.86, .55], [10.35, -9.12, .65],
  ];
  let j = 0;
  for (const [x, z, spread] of plants) {
    box(parent, [spread * 1.42, .18, .44], [x, 1.03, z], mortar, .019);
    for (let i = 0; i < 21; i++) {
      const height = .11 + random() * .21;
      pose.position.set(x + (random() - .5) * spread * 1.23, 1.12 + .72 * height, z + (random() - .5) * .31);
      pose.scale.set(.115 + random() * .09, height, .13 + random() * .07);
      pose.rotation.set(random() * .4, random() * 6.28, (random() - .5) * .45);
      pose.updateMatrix();
      shrubs.setMatrixAt(j, pose.matrix);
      shrubs.setColorAt(j, new T.Color(i % 5 === 0 ? "#b88b82" : ["#718859", "#5f784b", "#8c955d"][i % 3]));
      j++;
    }
  }
  shrubs.layers.set(NOINK);
  parent.add(shrubs);
}

function utilityLine(parent: T.Object3D) {
  const pole = new T.MeshStandardMaterial({map: beamHD(), color: "#998875", roughness: .79});
  const cable = matte("#41464b");
  const z = -8.77;
  for (const x of [-5.15, 6.58]) {
    timberLine(parent, [x, .76, z], [x, 6.98, z], .093, pole);
    box(parent, [1.05, .073, .082], [x, 6.68, z], bronze);
    for (const d of [-.43, 0, .43]) {
      mesh(parent, new T.CylinderGeometry(.052, .048, .078, 10), matte("#8b9a97"), [x + d, 6.76, z]);
    }
  }
  for (const offset of [-.43, 0, .43]) {
    const curve = new T.QuadraticBezierCurve3(new T.Vector3(-5.15 + offset, 6.81, z),
      new T.Vector3(.72 + offset, 5.98, z - .045), new T.Vector3(6.58 + offset, 6.81, z));
    mesh(parent, new T.TubeGeometry(curve, 18, .011, 5, false), cable, [0, 0, 0]);
  }
}

function sky(parent: T.Object3D) {
  const atmosphere = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, toneMapped: false,
    uniforms: {zenith: {value: new T.Color("#6a9ec6")}, haze: {value: new T.Color("#dae4df")}},
    vertexShader: "varying vec3 ray; void main() {ray = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);}",
    fragmentShader: [
      "varying vec3 ray; uniform vec3 zenith; uniform vec3 haze;",
      "float h(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }",
      "float n(vec2 p) { vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);",
      "return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }",
      "void main() { vec3 d=normalize(ray); vec3 c=mix(haze,zenith,smoothstep(-.01,.55,d.y));",
      "vec2 p=d.xz/(max(d.y,.05)+.24)*2.55+vec2(4.3,11.8); float q=.55*n(p)+.25*n(p*2.15)+.125*n(p*4.19)+.07*n(p*8.21);",
      "float cloud=smoothstep(.45,.66,q)*smoothstep(.015,.19,d.y);",
      "c=mix(c,mix(vec3(.54,.60,.69),vec3(1.0,.95,.86),smoothstep(.47,.71,q)),cloud*.89);",
      "gl_FragColor=vec4(c,1.);",
      "#include <colorspace_fragment>",
      "}",
    ].join("\n"),
  });
  const dome = mesh(parent, new T.SphereGeometry(62, 32, 18), atmosphere, [0, 1, -4]);
  dome.layers.set(NOINK);
  dome.renderOrder = -5;
}

export function buildReservoirTown(parent: T.Object3D) {
  sky(parent);
  hills(parent);
  const foundation = new T.MeshStandardMaterial({map: rep(stoneHD("reservoir-town-plinth",
    ["#968f7f", "#a59a87", "#8a8f83"], "#625f55"), 4, 1), roughness: .93});
  box(parent, [28, .42, 6.2], [0, .78, -11.35], foundation);
  trees(parent);
  const near: House[] = [
    {x: -10.7, y: 1, z: -12.0, w: 3.45, d: 3.52, height: 2.91, angle: -.035, wall: plaster[2], tiles: tile[0], detail: "gable"},
    {x: -6.46, y: 1, z: -10.76, w: 4.27, d: 3.64, height: 3.23, angle: -.14, wall: "#826b55", tiles: tile[2], detail: "slats"},
    {x: -1.68, y: 1, z: -11.75, w: 4.07, d: 3.63, height: 3.66, angle: .17, wall: plaster[0], tiles: tile[0], detail: "balcony"},
    {x: 3.1, y: 1, z: -10.69, w: 3.56, d: 3.54, height: 2.98, angle: -.23, wall: plaster[1], tiles: tile[1], detail: "gable"},
    {x: 7.7, y: 1, z: -11.02, w: 4.46, d: 3.48, height: 3.40, angle: .13, wall: plaster[2], tiles: tile[2], detail: "balcony"},
  ];
  for (const home of near) house(parent, home);
  gardens(parent);
  const random = rng(1988);
  for (let i = 0; i < 15; i++) {
    const x = -19 + (i % 8) * 5.13 + random() * 1.2, z = -17.3 - Math.floor(i / 8) * 7 - random() * 3;
    house(parent, {x, z, y: hillHeight(x, z) - .12, w: 1.9 + random() * 1.33, d: 2.3,
      height: 1.4 + random() * .9, angle: random() * .65 - .325, wall: plaster[i % 3], tiles: tile[(i + 1) % 3]});
  }
  utilityLine(parent);
}
