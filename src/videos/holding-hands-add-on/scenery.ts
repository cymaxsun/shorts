import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {overlookCherries, overlookPath, setPathEdge} from "./parkLook";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex, grass, rep, rng, stone} from "../../../templates/bridge/paint";

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const diffuse = (color: string, map?: T.Texture) => new T.MeshLambertMaterial({color, map: map ?? null});
const matte = (color: string) => new T.MeshBasicMaterial({color});
const cube = new T.BoxGeometry();
const unitPlane = new T.PlaneGeometry();
const sphere = new T.IcosahedronGeometry(1, 1);
const roller = new T.CylinderGeometry(1, 1, 1, 7);
const pink = ["#b96e91", "#d086a7", "#e29ab8", "#efa9c1", "#fac0d0", "#ffccd6", "#ffdfdf"];

function block(root: T.Group, x: number, y: number, z: number, w: number, h: number, d: number, material: T.Material) {
  const object = new T.Mesh(cube, material);
  object.position.set(x, y, z);
  object.scale.set(w, h, d);
  root.add(object);
  return object;
}

function floor(root: T.Group, width: number, depth: number, y: number, z: number, material: T.Material) {
  const object = new T.Mesh(unitPlane, material);
  object.scale.set(width, depth, 1);
  object.rotation.x = -Math.PI / 2;
  object.position.set(0, y, z);
  root.add(object);
  return object;
}

function branch(root: T.Group, a: T.Vector3, b: T.Vector3, start: number, end: number, material: T.Material) {
  const direction = b.clone().sub(a);
  const mesh = new T.Mesh(new T.CylinderGeometry(end, start, direction.length() * 1.08, 8), material);
  mesh.position.copy(a).lerp(b, .5);
  mesh.quaternion.setFromUnitVectors(v(0, 1, 0), direction.normalize());
  root.add(mesh);
}

const barkMap = () => ctex("spring-bark", 160, 256, (g, r) => {
  g.fillStyle = "#8f655e";
  g.fillRect(0, 0, 160, 256);
  g.lineCap = "round";
  for (let i = 0; i < 115; i++) {
    const x = r() * 160, y = r() * 256, length = 3 + r() * 21;
    g.strokeStyle = ["#63475c", "#a77769", "#bb8b77", "#705059"][i % 4];
    g.globalAlpha = .48 + r() * .28;
    g.lineWidth = 1.2 + r() * 3.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + length * .5, y - 4, x + length, y + r() * 3);
    g.stroke();
  }
});

const blossomMap = (variant: number) => ctex("spring-canopy-" + "x".repeat(variant + 1), 384, 285, (g, r) => {
  const puffs = Array.from({length: 15}, (_, i) => {
    const angle = i / 15 * Math.PI * 2;
    return [192 + Math.cos(angle) * (64 + r() * 59), 140 + Math.sin(angle) * (45 + r() * 37), 26 + r() * 33];
  });
  puffs.push([181, 145, 69], [220, 147, 53]);
  for (let layer = 0; layer < 3; layer++) {
    for (const [x, y, radius] of puffs) {
      const offset = layer * -10;
      g.beginPath();
      g.ellipse(x + offset * .4, y + offset, radius, radius * .70, -.32, 0, Math.PI * 2);
      g.fillStyle = pink[layer + variant % 2];
      g.fill();
    }
  }
  for (let i = 0; i < 540; i++) {
    const [x, y, radius] = puffs[Math.floor(r() * puffs.length)];
    const angle = r() * Math.PI * 2;
    const distance = Math.sqrt(r()) * radius * .98;
    const dx = x + Math.cos(angle) * distance;
    const dy = y - 12 + Math.sin(angle) * distance * .67;
    const size = 2 + r() * 9;
    g.fillStyle = pink[Math.min(6, Math.floor(r() * 4) + (dy < 124 ? 3 : 1))];
    g.globalAlpha = .36 + r() * .57;
    g.beginPath();
    g.ellipse(dx, dy, size, size * (.4 + r() * .5), angle, 0, Math.PI * 2);
    g.fill();
    if (i < 45) {
      g.globalAlpha = .93;
      for (let j = 0; j < 5; j++) {
        const a = angle + j * Math.PI * .4;
        g.beginPath();
        g.ellipse(dx + Math.cos(a) * size * .71, dy + Math.sin(a) * size * .65, size * .66, size * .45, a, 0, Math.PI * 2);
        g.fill();
      }
      g.beginPath();
      g.fillStyle = "#df9a8d";
      g.arc(dx, dy, size * .30, 0, Math.PI * 2);
      g.fill();
    }
  }
});

function cherry(parent: T.Group, x: number, z: number, size: number, side: number, seed: number, bark: T.Material, lookTest = false) {
  const root = new T.Group();
  root.position.set(x, 0, z);
  root.scale.setScalar(size);
  parent.add(root);
  const random = rng(seed);
  const crown = v(side * .40, 3.1, -.15);
  branch(root, v(0, -.09, 0), v(side * .12, 1.68, .08), .28, .19, bark);
  branch(root, v(side * .12, 1.55, .08), crown, .20, .10, bark);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .87 + side * .36;
    const y = 3.15 + random() * .85 - Math.abs(i - 2) * .2;
    const z = (random() - .5) * 1.85;
    const fork = v(x * .54, y - .66, z * .61);
    branch(root, v(side * .11, 2.05 + random() * .36, .02), fork, .105, .059, bark);
    branch(root, fork, v(x, y, z), .059, .026, bark);
    const cluster = new T.Sprite(new T.SpriteMaterial({
      map: blossomMap((seed + i) % 4),
      color: lookTest ? "#eed0cf" : i < 2 ? "#ffd9da" : "#fff5ee", alphaTest: .045,
    }));
    cluster.position.set(x, y + .48, z);
    cluster.scale.set(2.20 + random() * .85, 1.61 + random() * .65, 1);
    cluster.material.rotation = (random() - .5) * .57;
    cluster.layers.set(NOINK);
    root.add(cluster);
  }
}

const ridge = () => ctex("spring-ridges", 1024, 300, (g, r) => {
  for (let row = 0; row < 3; row++) {
    g.beginPath();
    g.moveTo(0, 300);
    for (let x = 0; x <= 1024; x += 9) {
      const y = 72 + row * 45 + 30 * Math.sin(x / (122 - row * 22) + row * 2) +
        22 * Math.cos(x / 51 + row * 2) + r() * 10;
      g.lineTo(x, y);
    }
    g.lineTo(1024, 300);
    g.fillStyle = ["#a7afb7", "#99b3b6", "#88a9a2"][row];
    g.fill();
  }
});

const gravel = () => ctex("spring-gravel", 512, 512, (g, r) => {
  g.fillStyle = "#d5bca0";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const x = r() * 512, y = r() * 512;
    const color = ["#b89a8c", "#f4d9aa", "#cda995", "#f4cfca", "#e2c4ae"][i % 5];
    g.fillStyle = color;
    g.globalAlpha = i % 13 === 0 ? .64 : .31;
    g.beginPath();
    g.ellipse(x, y, 1 + r() * 6, .6 + r() * 3, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
});

const petalMap = () => ctex("spring-single-petal", 64, 64, (g) => {
  const paint = g.createLinearGradient(12, 55, 54, 6);
  paint.addColorStop(0, "#c975a4");
  paint.addColorStop(.52, "#f49fbc");
  paint.addColorStop(1, "#ffe4e2");
  g.fillStyle = paint;
  g.beginPath();
  g.moveTo(15, 60);
  g.bezierCurveTo(7, 46, 12, 19, 34, 8);
  g.bezierCurveTo(42, 4, 39, 16, 49, 11);
  g.bezierCurveTo(64, 24, 49, 54, 15, 60);
  g.fill();
  g.strokeStyle = "#e989ad";
  g.lineWidth = 1.7;
  g.stroke();
});

export function shadowMap() {
  return ctex("spring-contact", 128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 5, 64, 64, 63);
    grad.addColorStop(0, "#513b57bb");
    grad.addColorStop(.42, "#6c4b60a0");
    grad.addColorStop(1, "#69466000");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
}

const pondBank = {x: -5.65, z: -7.8, width: 3.5, length: 5.05};
export const pondWitness = {x: -5.8, z: -2.03};

function nearPond(x: number, z: number) {
  return ((x - pondBank.x) / (pondBank.width + .35)) ** 2 + ((z - pondBank.z) / (pondBank.length + .32)) ** 2 < 1;
}

function addPond(root: T.Group) {
  const reedBank = diffuse("#76805a");
  const sand = diffuse("#a69577");
  const water = new T.MeshBasicMaterial({map: ctex("park-pond", 512, 768, (g, random) => {
    const paint = g.createLinearGradient(0, 50, 500, 740);
    paint.addColorStop(0, "#7b9cb2");
    paint.addColorStop(.40, "#69969d");
    paint.addColorStop(.70, "#86aab0");
    paint.addColorStop(1, "#b0b7ba");
    g.fillStyle = paint;
    g.fillRect(0, 0, 512, 768);
    for (let i = 0; i < 980; i++) {
      const x = random() * 512, y = random() * 768;
      const length = 4 + random() ** 2 * 64;
      g.fillStyle = ["#e2deca36", "#47788630", "#c4d8d936", "#e7b9c549"][i % 4];
      g.beginPath();
      g.ellipse(x, y, length, .40 + random() * 1.7, -.03, 0, Math.PI * 2);
      g.fill();
    }
  })});
  const outline = new T.CircleGeometry(1, 100);
  const points = outline.getAttribute("position");
  for (let i = 1; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), angle = Math.atan2(y, x);
    const edge = 1 + .037 * Math.sin(angle * 3 + .8) + .024 * Math.cos(angle * 5);
    points.setXY(i, x * edge, y * edge);
  }
  const shore = (height: number, inset: number, material: T.Material) => {
    const mesh = new T.Mesh(outline, material);
    mesh.position.set(pondBank.x, height, pondBank.z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(pondBank.width - inset, pondBank.length - inset, 1);
    mesh.layers.set(NOINK);
    mesh.receiveShadow = true;
    root.add(mesh);
  };
  shore(-.018, -.13, reedBank);
  shore(-.012, .03, sand);
  shore(-.007, .21, water);

  const random = rng(93);
  const rock = diffuse("#8d8d82");
  for (let i = 0; i < 53; i++) {
    const angle = i * 2 * Math.PI / 53 + random() * .10;
    const x = pondBank.x + (3.57 + random() * .18) * Math.cos(angle);
    const z = pondBank.z + (5.13 + random() * .18) * Math.sin(angle);
    const pebble = new T.Mesh(sphere, i % 4 === 0 ? reedBank : rock);
    pebble.position.set(x, .01, z);
    pebble.scale.set(.17 + random() * .22, .07 + random() * .12, .13 + random() * .22);
    pebble.rotation.y = angle;
    root.add(pebble);
  }

  const railing = new T.Group();
  railing.position.set(pondWitness.x, 0, pondWitness.z - .56);
  railing.rotation.y = .12;
  const wood = diffuse("#6f5148");
  for (const x of [-1.55, 0, 1.55]) {
    block(railing, x, .39, 0, .13, .78, .13, wood).castShadow = true;
    block(railing, x, .80, 0, .18, .07, .18, wood);
  }
  for (const y of [.34, .68]) block(railing, 0, y, 0, 3.2, .09, .10, wood).castShadow = true;
  root.add(railing);
}

export class Grove {
  readonly root = new T.Group();
  private readonly petals: {mesh: T.Sprite; x: number; y: number; z: number; speed: number; size: number}[] = [];
  private readonly shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;

  constructor(lookTest = false, pond = false) {
    const random = rng(48);
    const root = this.root;
    root.add(new T.HemisphereLight(lookTest ? "#bfd7ff" : "#fff0d8", lookTest ? "#8b759d" : "#b68caa",
      lookTest ? 1.02 : 2.0));
    const sunlight = new T.DirectionalLight(lookTest ? "#fff0ce" : "#fff1cd", lookTest ? 2.45 : 1.35);
    sunlight.position.set(-6, 8, 5);
    if (lookTest) {
      sunlight.target.position.set(0, 0, -6.75);
      sunlight.position.set(-8.6, 6.2, -4.6);
      const blueBounce = new T.DirectionalLight("#d7e3ff", .48);
      blueBounce.position.set(3, 3, 5);
      root.add(blueBounce);
      sunlight.castShadow = true;
      sunlight.shadow.mapSize.set(2048, 2048);
      Object.assign(sunlight.shadow.camera, {left: -11, right: 11, top: 11, bottom: -11, far: 36});
      sunlight.shadow.camera.updateProjectionMatrix();
      sunlight.shadow.bias = -.00018;
      sunlight.shadow.normalBias = .018;
      sunlight.shadow.radius = 2.6;
      root.add(sunlight.target);
    }
    root.add(sunlight);
    const lawn = floor(root, 65, 110, -.025, -13, diffuse(lookTest ? "#9aa175" : "#abb07e", rep(grass(), 17, 24)));
    const trail = floor(root, 4.15, 75, .001, -13, diffuse(lookTest ? "#eddbca" : "#f5d7be",
      lookTest ? overlookPath() : rep(gravel(), 2, 23)));
    if (pond) addPond(root);
    const sky = new T.Mesh(new T.PlaneGeometry(123, 90), new T.MeshBasicMaterial({
      map: ctex("spring-sky", 32, 256, (g) => {
        const paint = g.createLinearGradient(0, 0, 0, 256);
        paint.addColorStop(0, "#488ac7");
        paint.addColorStop(.48, "#71a8da");
        paint.addColorStop(.82, "#c0d5e5");
        paint.addColorStop(1, "#f5ccbc");
        g.fillStyle = paint;
        g.fillRect(0, 0, 32, 256);
      }), fog: false, toneMapped: false,
    }));
    sky.position.set(0, 27, -54);
    sky.layers.set(NOINK);
    root.add(sky);
    const horizon = new T.Mesh(new T.PlaneGeometry(85, 23), new T.MeshBasicMaterial({
      map: ridge(), transparent: true, depthWrite: false, color: "#fffafb", fog: false,
    }));
    horizon.position.set(0, 4.2, -46);
    horizon.layers.set(NOINK);
    root.add(horizon);
    const bark = diffuse(lookTest ? "#b2a29e" : "#e1bbb3", barkMap());
    const artisticCherry = lookTest ? overlookCherries() : undefined;
    const edge = diffuse("#af9784", rep(stone("spring-border", ["#b9ae9e", "#c9bbac", "#a29991"]), 1, 1));
    const brush = ["#7e8871", "#9ca581", "#b4a988", "#71937f"].map((c) => diffuse(c));
    const shadow = new T.MeshBasicMaterial({map: shadowMap(), transparent: true, depthWrite: false, opacity: .7});
    const dapple = new T.MeshBasicMaterial({
      map: ctex("spring-cast-shadow", 256, 192, (g, r) => {
        g.filter = "blur(7px)";
        g.beginPath();
        g.moveTo(235, 155);
        g.lineTo(146, 106);
        g.lineTo(112, 66);
        g.lineTo(119, 57);
        g.lineTo(159, 89);
        g.lineTo(222, 117);
        g.closePath();
        g.fillStyle = "#684c7399";
        g.fill();
        for (let i = 0; i < 22; i++) {
          const x = 22 + r() * 135, y = 30 + r() * 75;
          g.beginPath();
          g.ellipse(x, y, 12 + r() * 19, 6 + r() * 12, .42, 0, Math.PI * 2);
          g.fill();
        }
      }), transparent: true, depthWrite: false, opacity: .32, polygonOffset: true,
      polygonOffsetFactor: -2, polygonOffsetUnits: -1,
    });
    for (let i = 0; i < 13; i++) {
      const z = 8 - i * 3.55;
      const cast = new T.Mesh(unitPlane, dapple);
      cast.position.set(i % 2 ? .92 : -.92, .009, z - 1);
      cast.rotation.set(-Math.PI / 2, 0, i % 2 ? -.23 : 2.80);
      cast.scale.set(4.95, 3.85, 1);
      cast.layers.set(NOINK);
      if (!lookTest) root.add(cast);
      for (const side of [-1, 1]) {
        const offset = 2.93 + random() * 1.6;
        const treeZ = z - random() * 2.5;
        // Leave a break in the near row so the camera can see the path from the lawn.
        const overlookGap = side === -1 && treeZ > -7 && treeZ < -.4;
        const x = side * (offset + (overlookGap ? 2.37 : 0));
        const scale = .80 + random() * .32;
        const treeX = pond && side === -1 && nearPond(x, treeZ) ? -9.8 : x;
        if (artisticCherry && side === 1 && i >= 5 && i <= 7) {
          artisticCherry(root, x, treeZ, scale, i - 5, bark);
        } else {
          cherry(root, treeX, treeZ, scale, -side, i * 2 + side + 4, bark, lookTest);
        }
        const patch = new T.Mesh(unitPlane, shadow);
        patch.position.set(treeX + .32, .014, treeZ - .2);
        patch.rotation.x = -Math.PI / 2;
        patch.scale.set(3.7, 3.2, 1);
        patch.layers.set(NOINK);
        root.add(patch);
        if (i < 10 && !(lookTest && z < .15 && z > -17)) {
          const curb = block(root, side * 2.08, .035, z - .66, .15, .14, 3.6, edge);
          curb.rotation.y = (random() - .5) * .018;
        }
        for (let j = 0; j < 5; j++) {
          const bush = new T.Mesh(sphere, brush[(i + j) % brush.length]);
          bush.position.set(x + side * random() * 3.9, .12 + random() * .18, treeZ - 2 + random() * 3);
          bush.scale.set(.32 + random() * .81, .23 + random() * .23, .25 + random() * .58);
          bush.rotation.y = random() * Math.PI;
          if (!pond || !nearPond(bush.position.x, bush.position.z)) root.add(bush);
        }
      }
    }
    if (lookTest) setPathEdge(root);
    const benchWood = diffuse("#92685b"), benchLeg = diffuse("#4c5360");
    for (const [x, z] of [[-2.87, -2.5], [2.78, -13.2]]) {
      const bench = new T.Group();
      bench.position.set(x, 0, z);
      bench.rotation.y = x > 0 ? -1.08 : 1.2;
      for (const y of [.73, .89, 1.04]) block(bench, 0, y, -.22, 1.85, .12, .09, benchWood);
      for (const offset of [-.21, -.06, .10, .24]) block(bench, 0, .55, offset, 1.85, .09, .13, benchWood);
      for (const x of [-.66, .66]) {
        block(bench, x, .28, -.18, .09, .56, .10, benchLeg);
        block(bench, x, .27, .20, .09, .54, .10, benchLeg);
        block(bench, x, .77, -.24, .075, .53, .09, benchLeg);
      }
      root.add(bench);
    }
    for (let i = 0; i < 56; i++) {
      const mesh = new T.Sprite(new T.SpriteMaterial({map: petalMap(), depthWrite: false, alphaTest: .08}));
      mesh.layers.set(NOINK);
      root.add(mesh);
      this.petals.push({mesh, x: random() * 11 - 5.5, y: random() * 5, z: random() * 14 - 11,
        speed: .15 + random() * .37, size: .035 + random() * .06});
    }
    this.shadow = new T.Mesh(unitPlane, new T.MeshBasicMaterial({map: shadowMap(), opacity: .66, transparent: true, depthWrite: false}));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.scale.set(1.84, .70, 1);
    this.shadow.layers.set(NOINK);
    root.add(this.shadow);
    if (lookTest) {
      root.traverse((obj) => {
        if (obj instanceof T.Mesh && obj.material instanceof T.MeshLambertMaterial) {
          obj.receiveShadow = !obj.layers.isEnabled(NOINK);
          if (obj !== lawn && obj !== trail && !(obj.geometry instanceof T.CircleGeometry)) obj.castShadow = true;
        }
      });
      this.shadow.material.opacity = .44;
    }
  }

  update(time: number, z: number) {
    this.shadow.position.set(.08, .018, z-.13);
    for (const [i, {mesh, x, y, z: depth, speed, size}] of this.petals.entries()) {
      const drift = time * speed;
      mesh.position.set(x + .35 * Math.sin(drift * 2.8 + i) + drift * .13,
        .08 + (((y - drift * .65) % 5) + 5) % 5, z + depth + .25 * Math.cos(drift * 2 + i));
      mesh.scale.set(size * (.56 + Math.abs(Math.sin(drift * 4 + i)) * .45), size * .82, 1);
      mesh.material.rotation = drift * 2.4 + i;
    }
  }
}

function dressAuditorium(root: T.Group, wineBack: T.Material, wood: T.Material) {
  const put = (material: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
    block(root, x, y, z, w, h, d, material);
  const carpet = diffuse("#b188ad", ctex("auditorium-carpet-runners", 192, 256, (g, r) => {
    g.fillStyle = "#513c5b";
    g.fillRect(0, 0, 192, 256);
    for (let i = 0; i < 1050; i++) {
      g.fillStyle = i % 3 ? "#97648269" : "#271f4667";
      g.fillRect(r() * 192, r() * 256, 1.5 + r() * 4, 1 + r() * 3);
    }
    g.strokeStyle = "#af789577";
    g.lineWidth = 2.5;
    for (const x of [11, 17, 175, 181]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 256);
      g.stroke();
    }
  }));
  const litStep = matte("#ba7966");
  for (const x of [-2.28, 2.28]) for (let row = 0; row < 6; row++) {
    const z = .86 - row * 1.30;
    const y = row * .14;
    put(carpet, x, Math.max(.033, y / 2), z, .98, Math.max(.08, y), 1.29);
    put(litStep, x, Math.max(.04, y - .018), z + .648, .81, .028, .02);
  }

  const foregroundSeat = new RoundedBoxGeometry(.84, .74, .21, 3, .08);
  for (const x of [-1.06, .88]) {
    const foreground = new T.Mesh(foregroundSeat, wineBack);
    foreground.position.set(x, .45, 2.22);
    foreground.rotation.x = -.11;
    root.add(foreground);
    put(wood, x + .39, .24, 2.46, .11, .14, .55);
  }
  put(wood, .05, .59, .56, .41, .07, .56);
  put(wood, .05, .32, .48, .19, .55, .15);

  const soundPanel = diffuse("#b391aa", ctex("auditorium-acoustic-panels", 320, 416, (g, r) => {
    const paint = g.createLinearGradient(0, 0, 320, 416);
    paint.addColorStop(0, "#57445e");
    paint.addColorStop(.57, "#765269");
    paint.addColorStop(1, "#3a2a48");
    g.fillStyle = paint;
    g.fillRect(0, 0, 320, 416);
    for (let i = 0; i < 22; i++) {
      g.fillStyle = "#34283b8d";
      g.fillRect(i * 15 + 3, 0, 4, 416);
      g.fillStyle = "#c391a535";
      g.fillRect(i * 15 + 7, 0, 2, 416);
    }
    for (let i = 0; i < 1650; i++) {
      g.fillStyle = i % 2 ? "#e3aec22f" : "#2b1c3e44";
      g.fillRect(r() * 320, r() * 416, 1 + r() * 3, 1.3 + r() * 2);
    }
  }));
  const panelFrame = diffuse("#69505f"), brass = diffuse("#ae7869");
  const sconce = matte("#ffae78");
  for (let i = -4; i <= 5; i++) {
    const x = .72 + i * 1.53;
    put(panelFrame, x, 2.95, -7.43, 1.43, 2.91, .09);
    put(soundPanel, x, 2.95, -7.365, 1.29, 2.77, .06);
    const lampX = x + .75;
    put(brass, lampX, 2.16, -7.28, .19, .56, .13);
    put(sconce, lampX, 2.18, -7.18, .105, .325, .087);
    if (Math.abs(i) < 4) {
      const spill = new T.PointLight("#ffc193", 3.0, 2.7, 2);
      spill.position.set(lampX, 2.32, -6.95);
      root.add(spill);
    }
  }
  for (const y of [1.48, 4.39]) put(panelFrame, .3, y, -7.29, 13.6, .085, .16);

  const origin = v(1.84, 2.79, -7.07);
  put(panelFrame, origin.x, origin.y, -7.25, 1.19, .74, .15);
  put(matte("#292438"), origin.x, origin.y, -7.146, .99, .57, .085);
  put(diffuse("#675571"), origin.x - .096, origin.y - .058, -7.09, .38, .24, .087);
  const ring = new T.Mesh(new T.TorusGeometry(.089, .021, 9, 28), brass);
  ring.position.copy(origin);
  root.add(ring);
  const glass = new T.Mesh(sphere, matte("#ffcfaa"));
  glass.position.copy(origin);
  glass.scale.set(.065, .065, .022);
  root.add(glass);

  const direction = v(-1.1, 3.62, 5.65).sub(origin);
  const ray = new T.Mesh(new T.CylinderGeometry(1.06, .044, direction.length(), 28, 1, true),
    new T.MeshBasicMaterial({color: "#c2b9ff", opacity: .019, transparent: true,
      side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending}));
  ray.position.copy(origin).addScaledVector(direction, .5);
  ray.quaternion.setFromUnitVectors(v(0, 1, 0), direction.normalize());
  ray.layers.set(NOINK);
  root.add(ray);
}

export function theater(lookTest = false) {
  const root = new T.Group();
  root.add(new T.HemisphereLight("#ead3e9", "#2a263e", lookTest ? .83 : 1.50));
  const spot = new T.DirectionalLight(lookTest ? "#adbbff" : "#ccc9ff", lookTest ? 1.53 : 1.62);
  spot.position.set(-4, 6, 7);
  root.add(spot);
  if (lookTest) {
    const screenBounce = new T.SpotLight("#f0ddff", 53, 19, .44, .86, 2);
    screenBounce.position.set(-1.90, 3.12, 4.6);
    screenBounce.target.position.set(.15, 1.40, .15);
    root.add(screenBounce, screenBounce.target);
  }
  floor(root, 18, 14, -.03, -4, diffuse("#261b36"));
  const wall = matte("#291a34"), panel = matte("#372444");
  block(root, 0, 3, -7.8, 16, 8, .12, wall);
  for (const x of [-6, -4, -2, 0, 2, 4, 6]) block(root, x, 3.3, -7.60, 1.79, 7, .15, panel);
  const fabric = lookTest ? ctex("theater-velvet-stitch", 256, 192, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 256, 192);
    gr.addColorStop(0, "#bf8e98"); gr.addColorStop(.45, "#a15e75"); gr.addColorStop(1, "#634359");
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 192);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 2 ? "#e0abb219" : "#26203930";
      g.fillRect(r() * 256, r() * 192, 1 + r() * 3, 1 + r() * 3);
    }
    g.strokeStyle = "#e8a1a681"; g.setLineDash([5, 4]); g.lineWidth = 2;
    g.beginPath(); g.roundRect(22, 16, 212, 160, 17); g.stroke();
  }) : undefined;
  const wine = diffuse(lookTest ? "#a75e71" : "#74354f", fabric);
  const wineBack = diffuse(lookTest ? "#8c4b69" : "#5d2845", fabric);
  const trim = diffuse("#a3626d"), wood = diffuse("#332b44");
  const seatBack = lookTest ? new RoundedBoxGeometry(1, .70, .18, 2, .065) : cube;
  for (let row = 0; row < 6; row++) {
    const z = .86 - row * 1.30;
    const rise = row * .14;
    for (let col = -4; col <= 4; col++) {
      const x = col * 1.13 + (row % 2) * .22;
      if ((row === 0 && Math.abs(col) < 2) || (lookTest && Math.abs(col) === 2)) continue;
      const back = new T.Mesh(seatBack, row % 2 ? wineBack : wine);
      back.position.set(x, .66 + rise, z);
      if (!lookTest) back.scale.set(1.00, .70, .18);
      back.rotation.x = -.12;
      root.add(back);
      if (lookTest) {
        block(root, x, .402 + rise, z + .18, .93, .13, .48, wineBack);
        block(root, x + .39, .30 + rise, z + .23, .073, .55, .35, wood);
      } else block(root, x, .995 + rise, z, .93, .055, .20, trim);
      block(root, x + .52, .61 + rise, z + .28, .095, .13, .56, wood);
    }
  }
  if (lookTest) {
    dressAuditorium(root, wineBack, wood);
  } else {
    const cone = new T.Mesh(new T.ConeGeometry(1.56, 11, 32, 1, true),
      new T.MeshBasicMaterial({color: "#f5d8fc", opacity: .065, transparent: true, side: T.DoubleSide,
        depthWrite: false, blending: T.AdditiveBlending}));
    cone.position.set(2, 3.10, -1.70);
    cone.rotation.z = Math.PI * .38;
    cone.rotation.x = Math.PI * .32;
    cone.layers.set(NOINK);
    root.add(cone);
    const bulb = new T.Mesh(sphere, matte("#f5cb9b"));
    bulb.position.set(.48, 2.55, -7.42);
    bulb.scale.setScalar(.12);
    root.add(bulb);
  }
  const bucket = new T.Mesh(new T.CylinderGeometry(.235, .17, .38, 10), diffuse("#bf5c59"));
  bucket.position.set(.045, .79, .51);
  root.add(bucket);
  const cream = diffuse("#ffe2ab");
  if (lookTest) {
    const lip = new T.Mesh(new T.TorusGeometry(.230, .012, 8, 34), diffuse("#e4ae9c"));
    lip.position.set(.045, .979, .51);
    lip.rotation.x = Math.PI / 2;
    root.add(lip);
  }
  for (let j = 0; j < 10; j += 2) {
    const stripe = new T.Mesh(roller, cream);
    const angle = j / 10 * Math.PI * 2;
    stripe.position.set(.045 + Math.cos(angle) * .201, .79, .51 + Math.sin(angle) * .201);
    stripe.scale.set(.026, .37, .026);
    stripe.rotation.z = -.15 * Math.cos(angle);
    stripe.rotation.x = .15 * Math.sin(angle);
    root.add(stripe);
  }
  const random = rng(513);
  for (let i = 0; i < 24; i++) {
    const puff = new T.Mesh(sphere, cream);
    const angle = random() * Math.PI * 2, d = Math.sqrt(random()) * .212;
    puff.position.set(.045 + Math.cos(angle) * d, .98 + (.21 - d) * .42 + random() * .055, .51 + Math.sin(angle) * d);
    puff.scale.set(.050, .043, .055);
    root.add(puff);
    if (lookTest && i % 3 !== 0) {
      const lobe = new T.Mesh(sphere, cream);
      lobe.position.copy(puff.position).add(v(Math.cos(angle) * .026, .02, Math.sin(angle) * .028));
      lobe.scale.set(.031, .026, .031);
      root.add(lobe);
    }
  }
  return root;
}
