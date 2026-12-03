import * as THREE from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {buildSmoothBush, buildSmoothTree, enamelToon, matteToon, placeMesh, rbox, type XYZ} from "../../lib/smooth3d";
import {ComicParticles} from "../../lib/vfx";
import {clamp, ease, group, instances, loft, mix, oval, paint, rod} from "./geometry";

export const WATER_Y = .18;
export const PERCH: XYZ = [-1.13, 1.32, -.31];
export const ENTRY_X = .56;
export const ENTRY_Z = .22;

function featherPaint() {
  return paint("kingfisher_feather", 512, 256, (g, rand) => {
    const value = g.createLinearGradient(0, 0, 0, 256);
    value.addColorStop(0, "#b96d3e");
    value.addColorStop(.22, "#d68d4a");
    value.addColorStop(.36, "#23789a");
    value.addColorStop(.50, "#379dba");
    value.addColorStop(.64, "#23789a");
    value.addColorStop(.78, "#d68d4a");
    value.addColorStop(1, "#b96d3e");
    g.fillStyle = value;
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 470; i++) {
      const x = rand() * 512;
      const y = rand() * 256;
      g.fillStyle = y > 65 && y < 190 ? i % 3 ? "#9bddd643" : "#18557b57" : i % 3 ? "#edbd7557" : "#a55a3751";
      g.beginPath();
      g.ellipse(x, y, 2 + rand() * 10, 1 + rand() * 2, .22 * Math.sign(y - 128), 0, 7);
      g.fill();
    }
  }, 26);
}

function kingfisher(parent: THREE.Group) {
  const root = group(parent, PERCH);
  const plumage = featherPaint();
  const deepBlue = enamelToon("#235478", 35);
  const flash = enamelToon("#377fa7", 54, "#bbe6dc");
  const cream = matteToon("#e8dec1");
  const eye = enamelToon("#202735", 108, "#bdedf5");
  const beak = enamelToon("#3a4050", 48, "#bed2d2");

  placeMesh(root, loft([[-.63, -.055, .004, .008], [-.43, -.012, .123, .12], [-.21, .004, .227, .194],
    [.021, .025, .241, .206], [.20, .072, .184, .144], [.35, .095, .021, .021]], 42, 32), plumage, [0, 0, 0]);
  const crown = paint("kingfisher_crown", 512, 256, (g, rand) => {
    g.fillStyle = "#2d80a9";
    g.fillRect(0, 0, 512, 256);
    const light = g.createLinearGradient(0, 0, 0, 256);
    light.addColorStop(0, "#8e593e");
    light.addColorStop(.25, "#5d9eb7");
    light.addColorStop(.50, "#2a6799");
    light.addColorStop(.75, "#5d9eb7");
    light.addColorStop(1, "#8e593e");
    g.fillStyle = light;
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 310; i++) {
      const x = rand() * 512;
      const y = 56 + rand() * 144;
      g.fillStyle = i % 4 ? "#25496849" : "#7fc3c87d";
      g.beginPath();
      g.ellipse(x, y, 3 + rand() * 8, 1 + rand() * 2.3, -.36, 0, 7);
      g.fill();
    }
  }, 36);
  const head = group(root, [.07, .077, 0]);
  placeMesh(head, loft([[-.155, .065, .018, .022], [-.103, .086, .135, .137],
    [.064, .103, .202, .179], [.223, .071, .169, .143], [.333, .021, .077, .087],
    [.379, .014, .025, .035]], 39, 34), crown, [0, 0, 0]);
  for (const sign of [-1, 1]) {
    const cheek = oval(head, [.021, -.002, sign * .152], [.123, .043, .031], cream);
    cheek.rotation.z = -.24;
    oval(head, [.215, .102, sign * .143], [.052, .054, .026], deepBlue);
    oval(head, [.220, .106, sign * .158], [.039, .045, .022], eye);
    oval(head, [.232, .124, sign * .176], [.013, .012, .006], cremeGlint, false);
  }
  placeMesh(head, loft([[.286, .019, .081, .090], [.34, .014, .072, .077], [.47, -.003, .052, .053],
    [.61, -.018, .027, .033], [.77, -.029, .012, .014], [.834, -.031, .001, .002]], 32, 24), beak, [0, 0, 0]);
  for (const sign of [-1, 1]) {
    rod(head, [.373, .007, sign * .071], [.824, -.032, sign * .005], .004, matteToon("#685947"), false);
  }

  const wings = [-1, 1].map((sign) => {
    const wing = group(root, [.037, .088, sign * .139]);
    const mesh = placeMesh(wing, loft([[-.65, -.068, .007, .016], [-.47, -.042, .034, .079],
      [-.224, -.010, .054, .123], [-.045, .008, .077, .119], [.091, .011, .016, .029]], 30, 25), deepBlue, [0, 0, sign * .052]);
    mesh.rotation.y = sign * -.30;
    for (let i = 0; i < 7; i++) {
      const f = oval(wing, [-.255 - i * .039, -.014 + i * .001, sign * (.129 - i * .011)],
        [.165 - i * .007, .0135, .028], i % 3 ? flash : deepBlue);
      f.rotation.y = -.21 * sign;
      f.rotation.z = -.13;
    }
    return wing;
  });
  const tail = group(root, [-.36, -.057, 0]);
  for (const z of [-.096, -.048, .003, .053, .095]) {
    const f = oval(tail, [-.196 + Math.abs(z) * .26, -.035, z], [.207, .031, .036], deepBlue);
    f.rotation.z = .17;
  }
  const feet = group(root);
  const toe = enamelToon("#a75e3e", 24);
  for (const z of [-.071, .071]) {
    rod(feet, [-.067, -.134, z], [-.10, -.253, z], .021, toe);
    for (const k of [-1, 1]) rod(feet, [-.101, -.251, z], [-.018, -.270, z + k * .031], .012, toe);
    rod(feet, [-.101, -.251, z], [-.154, -.263, z], .014, toe);
  }
  return {root, head, wings, tail, feet};
}

const cremeGlint = new THREE.MeshBasicMaterial({color: "#fff5cc"});

function koi(parent: THREE.Group, variant: number) {
  const root = group(parent);
  const skin = paint(`koi_${variant}`, 512, 256, (g, rand) => {
    g.fillStyle = ["#dec79f", "#df9b56", "#c5c3a5"][variant];
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 4 ? "#c95f38" : "#a34137";
      g.beginPath();
      g.ellipse(38 + rand() * 432, 51 + rand() * 156, 12 + rand() * 48, 7 + rand() * 25, -1 + rand() * 2, 0, 7);
      g.fill();
    }
    g.strokeStyle = "#fff3c141";
    g.lineWidth = 1.2;
    for (let x = 45; x < 455; x += 16) {
      for (let y = 11; y < 251; y += 10) {
        g.beginPath();
        g.arc(x + (y % 3) * 4, y, 7, -.64, .64);
        g.stroke();
      }
    }
  }, 58);
  const finMat = enamelToon(variant === 1 ? "#cb6842" : "#bd936b", 39);
  const eye = enamelToon("#3b3f47", 68);
  placeMesh(root, loft([[-.49, .005, .006, .009], [-.33, 0, .060, .045], [-.13, .004, .106, .090],
    [.13, -.003, .111, .103], [.267, -.017, .067, .077], [.338, -.03, .016, .036]], 31, 26), skin, [0, 0, 0]);
  const tail = group(root, [-.438, 0, 0]);
  for (const side of [-1, 1]) {
    const lobe = oval(tail, [-.091, side * .048, 0], [.126, .036, .017], finMat);
    lobe.rotation.z = side * -.49;
    const fin = oval(root, [.07, -.035, side * .128], [.075, .017, .074], finMat);
    fin.rotation.y = side * .35;
    oval(root, [.237, .027, side * .083], [.019, .020, .012], eye, false);
  }
  oval(root, [-.056, .108, 0], [.151, .038, .017], finMat);
  return {root, tail};
}

function pondEdge(parent: THREE.Group) {
  rbox(parent, [29, .2, 8.0], [0, .05, -6.0], matteToon("#628953"), .08, 2, false);
  const stone = paint("wet_stones", 512, 256, (g, rand) => {
    g.fillStyle = "#718374";
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 510; i++) {
      g.fillStyle = ["#4b685a49", "#99ad7357", "#bac8a550", "#4b645b72"][i % 4];
      g.beginPath();
      g.ellipse(rand() * 512, rand() * 256, 4 + rand() * 30, 2 + rand() * 10, .31, 0, 7);
      g.fill();
    }
  }, 37);
  const bank = [new THREE.Vector3(-6, .19, -1.58), new THREE.Vector3(-2.62, .19, -1.88),
    new THREE.Vector3(.08, .19, -2.43), new THREE.Vector3(3.03, .19, -2.26), new THREE.Vector3(6, .19, -1.28)];
  const edge = new THREE.CatmullRomCurve3(bank);
  const runoff: {at: XYZ; scale: XYZ; yaw: number}[] = [];
  for (let i = 0; i < 48; i++) {
    const point = edge.getPoint(i / 47);
    const width = .17 + .23 * (Math.sin(i * 2.34) + 1) / 2;
    const depth = .18 + .19 * (Math.sin(i * 3.49) + 1) / 2;
    runoff.push({at: [point.x, .19 + .06 * Math.sin(i * 4.79), point.z], scale: [width, .17 + .10 * Math.abs(Math.sin(i)), depth], yaw: i * 1.1});
  }
  instances(parent, new THREE.SphereGeometry(1, 18, 14), stone, runoff, true);
  for (const [x, z, tall, seed] of [[-4.0, -3, 3.5, 19], [-2.36, -3.16, 2.74, 30], [.15, -4.87, 3.18, 25],
    [1.96, -3.6, 3.6, 9], [3.44, -4.5, 3.4, 18], [5.53, -3, 3.96, 22]]) {
    buildSmoothTree(parent, [x, .15, z], tall, seed);
    buildSmoothBush(parent, [x + .45, .17, z + .53], .71, seed);
  }
  for (const [x, y, z, size, color] of [[-6, -.5, -9.3, 6.7, "#678d83"], [0, -.6, -10.6, 7.9, "#6d9e95"],
    [7, -.7, -8.3, 6.2, "#659586"]] as const) {
    oval(parent, [x, y, z], [size, size * .49, 3.3], matteToon(color), false);
  }

  const reeds = ["#748e52", "#899d52", "#adb060", "#638b56"].map((c) => matteToon(c));
  for (const [x, z] of [[-2.32, -1.22], [-1.96, -1.58], [.07, -2.22], [2.33, -1.75], [3.9, -1.52], [-2.32, 1.08]]) {
    for (let i = 0; i < 7; i++) {
      const dx = .12 * Math.sin(i * 2.6);
      const dz = .14 * Math.cos(i * 2.6);
      const high = .35 + .34 * (Math.sin(i * 7.2) + 1);
      const a: XYZ = [x + dx, .11, z + dz];
      const b: XYZ = [x + dx + dx * 1.7, high, z + dz + dz];
      rod(parent, a, b, .009 + (i % 3) * .002, reeds[i % reeds.length], false);
      if (i % 3 === 0) oval(parent, [b[0], b[1] + .025, b[2]], [.023, .064, .023], matteToon("#8f7144"), false);
    }
  }

  const bark = paint("perch_bark", 256, 256, (g, rand) => {
    g.fillStyle = "#725c4a";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = i % 2 ? "#b19b6960" : "#493c3d80";
      g.beginPath();
      g.ellipse(rand() * 256, rand() * 256, 7 + rand() * 31, .7 + rand() * 2.6, .18, 0, 7);
      g.fill();
    }
  }, 8);
  const branch = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.86, .08, -1.59),
    new THREE.Vector3(-2.31, .70, -1.07),
    new THREE.Vector3(-1.78, .97, -.54),
    new THREE.Vector3(-1.22, 1.018, -.33),
    new THREE.Vector3(-.61, 1.17, -.30),
  ]);
  placeMesh(parent, new THREE.TubeGeometry(branch, 48, .048, 12), bark, [0, 0, 0]);
  rod(parent, [-1.81, .96, -.57], [-1.64, 1.19, -.81], .024, bark);
  rod(parent, [-1.48, .995, -.40], [-1.46, .88, -.11], .016, bark);
}

function water(parent: THREE.Group) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {time: {value: 0}, above: {value: 1}},
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }
    `,
    fragmentShader: `
      uniform float time, above;
      varying vec3 world;
      void main() {
        vec2 p = world.xz;
        vec3 ray = normalize(cameraPosition - world);
        float a = sin(4.3*p.y + 2.9*p.x + time*1.78);
        float b = cos(5.1*p.x - 1.74*p.y - time*1.51);
        float c = sin(15.0*p.y + a*1.21 + b*.5 - time*2.7);
        float d = sin(10.0*p.y - b*1.3 + p.x*1.6 + time*1.3);
        float mirrors = pow(1.-abs(ray.y), 2.90) * above;
        float ripple = smoothstep(.44, .96, c) * smoothstep(.24,.98,d);
        vec3 deep = vec3(.032, .219, .247);
        vec3 pale = vec3(.20, .48, .42);
        vec3 reflected = mix(vec3(.07, .19, .16), vec3(.43, .65, .59), .5 + .5*a*b);
        vec3 colour = mix(deep, pale, .49 + .35*a*b);
        colour = mix(colour, reflected, .73*mirrors);
        colour += vec3(.29, .44, .40)*ripple*(.62 + .38*mirrors);
        colour *= mix(.85, 1., above);
        gl_FragColor = vec4(colour, .32 + .54*mirrors + .13*ripple);
      }
    `,
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
  });
  const mesh = placeMesh(parent, new THREE.PlaneGeometry(14, 6.9), mat, [0, WATER_Y, 1.43], false, false);
  mesh.rotation.x = -Math.PI / 2;
  mesh.layers.set(NOINK);
  mesh.renderOrder = 6;
  return mat;
}

function floatingPlants(parent: THREE.Group) {
  const wax = enamelToon("#658c57", 45, "#c8d3ab");
  const bloom = enamelToon("#d18f8f", 37);
  const amber = matteToon("#cea75e");
  const pads = [];
  for (const [i, [x, z, radius]] of [[-1.84, .41, .214], [-2.28, .65, .26], [-2.19, .924, .145],
    [1.32, -.72, .239], [1.83, -.68, .18], [2.31, -.41, .196], [.71, -1.3, .15], [2.56, .66, .221]].entries()) {
    const pad = group(parent, [x, WATER_Y + .014, z]);
    const leaf = placeMesh(pad, new THREE.CylinderGeometry(radius, radius * .89, .021, 37, 1, false, .18, Math.PI * 1.92),
      wax, [0, 0, 0]);
    leaf.rotation.y = i * 1.45;
    for (let j = 0; j < 5; j++) {
      const a = 1 + j * 1.07 + leaf.rotation.y;
      rod(pad, [0, .011, 0], [Math.sin(a) * radius * .84, .012, Math.cos(a) * radius * .84],
        .003, matteToon("#a4b67c"), false);
    }
    if (i === 1 || i === 5) {
      for (let j = 0; j < 7; j++) {
        const a = j * Math.PI * 2 / 7;
        const petal = oval(pad, [.05 * Math.cos(a), .042, .05 * Math.sin(a)], [.072, .024, .027], bloom);
        petal.rotation.y = -a;
        petal.rotation.z = .25;
      }
      oval(pad, [0, .051, 0], [.035, .027, .036], amber);
    }
    pads.push(pad);
  }
  return pads;
}

export class Pond {
  readonly root: THREE.Group;
  private readonly bird;
  private readonly surface;
  private readonly ripple;
  private readonly droplets;
  private readonly fish;
  private readonly pads;

  constructor(parent: THREE.Group) {
    this.root = group(parent);
    const p = this.root;
    const bed = paint("pond_bed", 768, 512, (g, rand) => {
      g.fillStyle = "#468378";
      g.fillRect(0, 0, 768, 512);
      for (let i = 0; i < 1060; i++) {
        g.fillStyle = ["#43776b", "#5e977d", "#618c77", "#4a8179", "#82a899"][i % 5];
        g.beginPath();
        g.ellipse(rand() * 768, rand() * 512, 2 + rand() * 24, 1.2 + rand() * 9, rand() * 6, 0, 7);
        g.fill();
      }
    }, 17);
    rbox(p, [15.6, .29, 7.6], [0, -1.1, 1.14], bed, .07, 2, false);
    rbox(p, [17.0, 1.7, .2], [0, -.779, -2.75], matteToon("#507b67"), .05, 2, false);
    pondEdge(p);
    this.surface = water(p);
    this.pads = floatingPlants(p);
    this.bird = kingfisher(p);
    this.fish = [koi(p, 0), koi(p, 1), koi(p, 2)];
    this.ripple = new THREE.Mesh(new THREE.RingGeometry(.925, 1, 64), new THREE.MeshBasicMaterial({
      color: "#d7efe3", opacity: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.ripple.rotation.x = -Math.PI / 2;
    this.ripple.layers.set(NOINK);
    this.ripple.renderOrder = 7;
    p.add(this.ripple);
    this.droplets = new ComicParticles(p, "splash", 3, .032, 29);
  }

  animate(cam: THREE.PerspectiveCamera, time: number, launch: number, noseEntry: number, close: boolean) {
    this.surface.uniforms.time.value = time;
    this.surface.uniforms.above.value = cam.position.y >= WATER_Y ? 1 : 0;
    const b = this.bird;
    const age = time - noseEntry;
    const poised = ease(time, launch - .52, launch + .12);
    const jump = ease(time, launch, launch + .61);
    const approach = ease(time, launch + .30, noseEntry);
    const submerged = ease(time, noseEntry, noseEntry + 1.29);
    const p = close ? ease(time, noseEntry - .46, noseEntry + 1.33) : submerged;
    b.root.position.set(
      close ? mix(-.07, .89, p) : PERCH[0] + .37 * jump + .78 * approach + .89 * p,
      close ? mix(1.096, -.37, p) : PERCH[1] + .37 * jump - .72 * approach - 1.19 * p - .075 * poised,
      mix(PERCH[2], ENTRY_Z, approach),
    );
    b.root.rotation.z = close ? mix(-.79, -1.21, p) : -.23 * poised + .33 * jump - 1.13 * approach + .22 * p;
    b.root.rotation.y = -.14 + .14 * approach;
    b.head.rotation.z = .07 * Math.sin(time * 4.2) * (1 - jump) - .144 * poised * (1 - jump);
    b.head.rotation.y = .14 * Math.sin(time * 2.9) * (1 - jump);
    b.tail.rotation.z = .10 * Math.sin(time * 5.6) * (1 - approach) - .16 * approach;
    b.feet.scale.setScalar(Math.max(.04, 1 - jump * .96));
    const wingOpen = jump * (1 - ease(time, launch + .43, launch + 1.34));
    b.wings.forEach((wing, i) => {
      const sign = i ? 1 : -1;
      wing.rotation.x = sign * (wingOpen * (1.25 + .72 * Math.sin(time * 25)) + .046 * Math.sin(time * 6));
      wing.rotation.y = sign * (.16 + wingOpen * .76);
      wing.rotation.z = wingOpen * .17;
    });

    for (const [i, fish] of this.fish.entries()) {
      const a = time * (.35 + .026 * i) + i * 2.14;
      fish.root.position.set(.13 + 1.46 * Math.cos(a), -.24 - i * .155 + .051 * Math.sin(a * 2), .45 + .75 * Math.sin(a));
      fish.root.rotation.y = Math.atan2(-.75 * Math.cos(a), -1.46 * Math.sin(a));
      fish.tail.rotation.y = Math.sin(time * 10.9 + i) * .42;
    }
    for (const [i, pad] of this.pads.entries()) {
      pad.position.y = WATER_Y + .016 + .009 * Math.sin(time * 2.3 + i);
      pad.rotation.z = .035 * Math.sin(time * 2.1 - i);
    }
    const spread = clamp(age / 1.02, 0, 1);
    this.ripple.visible = age >= 0 && age <= 1.02;
    this.ripple.position.set(ENTRY_X, WATER_Y + .006, ENTRY_Z);
    this.ripple.scale.setScalar(.06 + .53 * spread ** .67);
    this.ripple.material.opacity = (1 - spread) ** 1.6 * .64;
    this.droplets.update(cam, [ENTRY_X, WATER_Y + .023, ENTRY_Z], age, {life: .24, spread: .26, rise: .37, gravity: 2.2});
  }
}
