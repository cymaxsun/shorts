import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex, planks} from "../../../templates/bridge/paint";
import {box, contact, enamel, matte, mesh, panel, placard, Speaker, tileMaterial, type XYZ} from "./scenery";

function flat(color: string) {
  return new T.MeshBasicMaterial({color});
}

const floorRotation = -Math.PI / 2;

function windowPane(parent: T.Object3D, x: number, y = 2.03, z = -2.18) {
  const frame = matte("#697a77");
  box(parent, [1.45, 1.34, .12], [x, y, z], frame, .025);
  const glass = ctex("fake-flush-office-window", 256, 256, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, "#7ec4dc");
    sky.addColorStop(1, "#f6f2c4");
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 256);
    for (const [i, bx] of [0, 49, 95, 157, 213].entries()) {
      const h = [103, 60, 125, 89, 116][i];
      g.fillStyle = ["#7a9aa4", "#c9ae92", "#adb198"][i % 3];
      g.fillRect(bx, 256 - h, 42, h);
      g.fillStyle = "#eaf0c8";
      for (let py = 267 - h; py < 250; py += 15) g.fillRect(bx + 8, py, 23, 5);
    }
  });
  panel(parent, 1.34, 1.22, [x, y, z + .067], new T.MeshBasicMaterial({map: glass}));
  box(parent, [.041, 1.29, .045], [x, y, z + .097], frame, .006);
  box(parent, [1.39, .039, .043], [x, y - .11, z + .098], frame, .006);
}

export class PeriodOffice {
  readonly root = new T.Group();
  readonly door = new T.Group();

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    const floor = tileMaterial("fake-flush-office-linoleum",
      ["#9b938f", "#a69e90", "#bfa98f", "#7f8c92"], "#7d726a", 5, 5);
    const plaster = matte("#f2d6a8");
    const wainscot = matte("#748a8a");
    const iron = matte("#535c61");
    const wood = new T.MeshLambertMaterial({map: planks()});
    const casework = enamel("#d9c8ac");
    panel(this.root, 11, 12, [0, 0, 2.6], floor, floorRotation);
    const doorX = 1.72;
    for (const [left, right] of [[-5.35, 1.02], [2.42, 5.35]]) {
      const middle = (left + right) / 2;
      box(this.root, [right - left, 3.35, .14], [middle, 1.65, -2.27], plaster);
      box(this.root, [right - left, .95, .10], [middle, .46, -2.18], wainscot);
      box(this.root, [right - left, .062, .12], [middle, .95, -2.09], iron, .01);
    }
    box(this.root, [1.49, .88, .17], [doorX, 2.91, -2.26], plaster);
    box(this.root, [.13, 3.3, 8.1], [3.52, 1.64, 1.71], plaster);
    box(this.root, [.14, .95, 8.1], [3.47, .47, 1.71], wainscot);
    windowPane(this.root, -3.52);
    windowPane(this.root, -1.83);
    windowPane(this.root, -.16);

    // Warm sunlight pools on the floor from the windows (Rick-style light separation).
    const sunPatch = new T.MeshBasicMaterial({color: "#ffe7aa", transparent: true, opacity: .16, depthWrite: false});
    for (const wx of [-3.35, -1.65, .02]) {
      const patch = panel(this.root, 1.4, 2.2, [wx, .014, -.4], sunPatch, floorRotation);
      patch.rotation.z = -.18;
      patch.layers.set(NOINK);
    }

    // Wall clock & pinned noticeboard add office life.
    const clockFace = mesh(this.root, new T.CylinderGeometry(.22, .22, .04, 28), enamel("#fff6de"), [.76, 2.42, -2.14]);
    clockFace.rotation.x = Math.PI / 2;
    const clockRim = mesh(this.root, new T.TorusGeometry(.22, .022, 8, 28), iron, [.76, 2.42, -2.12]);
    box(this.root, [.022, .12, .012], [.76, 2.47, -2.11], iron);
    box(this.root, [.095, .018, .012], [.80, 2.42, -2.11], matte("#c45547"));
    void clockRim;
    // Wall poster / water-saving calendar cleanly on the plaster wall below the clock
    box(this.root, [.50, .64, .024], [.78, 1.66, -2.16], matte("#6b4f3d"), .01);
    panel(this.root, .42, .54, [.78, 1.66, -2.14], placard("節水", "#fff6d8", "#3d7a82", 92));

    for (const jamb of [-.75, .75]) box(this.root, [.13, 2.56, .20], [doorX + jamb, 1.28, -2.08], iron, .022);
    box(this.root, [1.63, .15, .20], [doorX, 2.48, -2.08], iron, .021);
    box(this.root, [1.73, 2.51, .092], [doorX, 1.25, -3.26], matte("#8a7564"));
    panel(this.root, 1.65, 2.42, [doorX, 1.21, -3.20], tileMaterial("fake-flush-inner-doorway",
      ["#caa17d", "#aa7f69", "#bf9572"], "#876966", 2, 3));
    this.door.position.set(doorX + .69, 0, -1.996);
    this.root.add(this.door);
    box(this.door, [1.38, 2.39, .092], [-.69, 1.25, 0], matte("#747266"), .034);
    box(this.door, [1.17, 2.12, .032], [-.69, 1.26, .06], matte("#8f8a74"), .024);
    box(this.door, [.135, .074, .091], [-1.16, 1.00, .113], enamel("#c4a26b"), .019);
    panel(this.root, .61, .15, [doorX, 2.65, -2.158], placard("お手洗い", "#f5eac7", "#335d64", 69));

    const mugColors = ["#d96a53", "#4f9b8c", "#e6b85c", "#5d7eb5"];
    for (const [idx, [x, z]] of ([[-2.24, -.80], [-.46, -.70], [-2.15, 1.30], [-.65, 2.03]] as const).entries()) {
      box(this.root, [1.54, .11, .78], [x, .772, z], wood, .025);
      for (const leg of [-.63, .63]) {
        box(this.root, [.065, .76, .61], [x + leg, .38, z], iron, .01);
      }
      box(this.root, [.36, .42, .47], [x - .36, .54, z], casework, .020);
      box(this.root, [.43, .35, .30], [x + .28, 1.00, z + .01], casework, .039);
      box(this.root, [.352, .268, .036], [x + .28, 1.016, z + .17], iron, .02);
      box(this.root, [.28, .197, .015], [x + .28, 1.018, z + .196], flat("#46756d"), .015);
      for (let i = 0; i < 4; i++) {
        box(this.root, [.16 - i * .014, .007, .003], [x + .245, 1.064 - .029 * i, z + .206], flat("#a9e39e"));
      }
      box(this.root, [.38, .041, .15], [x + .26, .848, z + .265], casework, .012);
      // Desk clutter: stacked folders, colorful coffee mug, pen cup, small desk lamp
      const stack = box(this.root, [.267, .053, .20], [x - .34, .852, z + .15], matte("#f3ebd0"), .009);
      stack.rotation.y = .11 + x * .037;
      box(this.root, [.24, .022, .18], [x - .33, .890, z + .14], matte(idx % 2 ? "#c96c5b" : "#5c8c85"), .006).rotation.y = -.09;
      mesh(this.root, new T.CylinderGeometry(.044, .040, .10, 16), enamel(mugColors[idx]), [x - .58, .878, z + .06]);
      mesh(this.root, new T.CylinderGeometry(.032, .032, .11, 12), matte("#465963"), [x - .08, .882, z - .16]);
      box(this.root, [.014, .08, .014], [x - .09, .955, z - .16], matte("#e07c55")).rotation.z = .22;
      box(this.root, [.014, .09, .014], [x - .06, .960, z - .15], matte("#e6c45a")).rotation.z = -.18;
      if (idx === 1 || idx === 3) {
        // Small warm desk lamp
        mesh(this.root, new T.CylinderGeometry(.08, .09, .025, 16), iron, [x + .58, .84, z - .20]);
        box(this.root, [.024, .28, .024], [x + .58, .98, z - .20], iron);
        const shade = mesh(this.root, new T.ConeGeometry(.11, .12, 18), enamel("#4b7f78"), [x + .54, 1.12, z - .16]);
        shade.rotation.z = .25;
      }
      box(this.root, [.43, .10, .49], [x - .16, .46, z - .61], matte("#834e50"), .041);
      box(this.root, [.43, .42, .069], [x - .16, .67, z - .82], matte("#a16460"), .037);
      box(this.root, [.086, .39, .086], [x - .16, .24, z - .61], iron);
    }
    // Potted corner office plant for depth & color contrast
    const pot = mesh(this.root, new T.CylinderGeometry(.19, .14, .34, 18), matte("#b86b4b"), [2.85, .17, -1.65]);
    void pot;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = mesh(this.root, new T.SphereGeometry(.16, 12, 10), matte(i % 2 ? "#4a8c62" : "#5da66e"),
        [2.85 + Math.cos(a) * .14, .50 + (i % 2) * .14, -1.65 + Math.sin(a) * .14]);
      leaf.scale.set(1.1, .75, .9);
    }
    for (const z of [-1.15, 1.24, 3.6]) {
      box(this.root, [1.52, .057, .39], [1.48, 3.02, z], casework, .027);
      box(this.root, [1.41, .032, .29], [1.48, 2.984, z], flat("#fff6d4"), .012);
    }
    box(this.root, [.11, 3.22, 1.34], [2.58, 1.60, 4.96], wainscot, .018);
  }
}

function measuringVessel(parent: T.Object3D, x: number) {
  const rim = enamel("#b0d6cb");
  const base: XYZ = [x, 1.027, .47];
  const gel = enamel("#63c5d1");
  const glass = new T.MeshLambertMaterial({
    color: "#cce8df", transparent: true, opacity: .20, depthWrite: false,
  });
  const shell = mesh(parent, new T.CylinderGeometry(.168, .151, .54, 40, 1, true), glass, [x, 1.27, .47]);
  shell.layers.set(NOINK);
  for (const [y, radius] of [[1.532, .168], [1.0, .151]]) {
    const torus = mesh(parent, new T.TorusGeometry(radius, .009, 8, 36), rim, [x, y, .47]);
    torus.rotation.x = floorRotation;
  }
  const highlight = new T.MeshBasicMaterial({color: "#dcf6ee", transparent: true, opacity: .60, depthWrite: false});
  for (const [dx, depth, width] of [[-.106, .587, .010], [-.120, .576, .004], [.116, .583, .007]]) {
    const edge = box(parent, [width, .508, .005], [x + dx, 1.271, depth], highlight, .0025);
    edge.layers.set(NOINK);
  }
  for (let i = 0; i < 6; i++) {
    box(parent, [i % 2 === 0 ? .077 : .051, .008, .009],
      [x + .042, 1.064 + .075 * i, .629 + i * .001], matte("#53716d"), .003);
  }
  const column = new T.CylinderGeometry(.147, .143, 1, 38);
  column.translate(0, .5, 0);
  return mesh(parent, column, gel, base);
}

export class WorkshopStage {
  readonly root = new T.Group();
  readonly speaker: Speaker;
  private readonly water: T.Mesh;
  private readonly stream: T.Mesh;
  private readonly splashRings: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>[];
  private readonly sparkles: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[];

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    const dark = matte("#4d646d");
    const bronze = enamel("#cfa16c", .22, .24);
    const wood = new T.MeshLambertMaterial({map: planks()});
    const steel = enamel("#7b9c99");
    // Brighter, cleaner Rick-style lab tiles so the workshop reads crisp instead of muddy.
    const wall = tileMaterial("fake-flush-workshop-brick", ["#86aeb6", "#95b9b6", "#9fc0b2"], "#678991", 4, 2);
    panel(this.root, 8, 4.5, [0, 1.66, -1.27], wall);
    panel(this.root, 8, 7, [0, 0, 0], matte("#667a8a"), floorRotation);

    // Bright sunlit workshop window + diagonal warm sunbeam shaft (like Rick's Pink Cell lab).
    windowPane(this.root, -1.85, 2.08, -1.25);
    const beamMat = new T.MeshBasicMaterial({color: "#fff0be", transparent: true, opacity: .13, depthWrite: false, side: T.DoubleSide});
    const beam = panel(this.root, 1.55, 2.45, [-1.20, 1.56, -.35], beamMat);
    beam.rotation.z = -.32;
    beam.rotation.y = .22;
    beam.layers.set(NOINK);

    box(this.root, [4.96, .15, 1.44], [0, .92, .10], wood, .036);
    box(this.root, [4.86, .36, .16], [0, .68, .766], dark, .03);
    for (const x of [-2.34, 2.34]) box(this.root, [.14, .96, 1.25], [x, .46, .10], dark, .023);
    box(this.root, [4.65, .085, .28], [.45, 2.22, -1.11], wood, .018);
    const jarColors = ["#d9b98c", "#c87d63", "#6fa69d", "#d8b45c", "#7492b5", "#c89678"];
    for (let i = 0; i < 6; i++) {
      box(this.root, [.36, .24 + (i % 3) * .045, .24],
        [-.65 + i * .58, 2.38 + (i % 3) * .022, -1.06], matte(jarColors[i % jarColors.length]), .012);
    }
    const tools = new T.Group();
    tools.position.set(.42, 1.72, -1.18);
    this.root.add(tools);
    box(tools, [.99, .60, .04], [0, 0, 0], matte("#b49a7c"), .012);
    for (const x of [-.36, -.18, 0, .18, .36]) for (const y of [-.21, -.08, .05, .18]) {
      box(tools, [.015, .014, .009], [x, y, .025], dark, .004);
    }
    for (const [x, w, y, handle] of [[-.31, .10, .05, "#c96c52"], [-.08, .09, .12, "#6fa39c"], [.20, .075, .04, "#dfb060"]] as const) {
      const pick = new T.Group();
      tools.add(pick);
      pick.position.set(x, y, .057);
      pick.rotation.z = .28;
      box(pick, [.031, .19, .026], [0, -.038, 0], steel, .006);
      box(pick, [w, .126, .045], [0, .087, 0], matte(handle), .025);
    }
    // Blueprint / schematic sheet pinned beside the Otohime prototype
    panel(this.root, .62, .44, [1.56, 1.74, -1.21], placard("1988 TOTO", "#fff7dc", "#3a6978", 74));

    const notes = box(this.root, [.36, .016, .26], [.34, 1.01, .62], matte("#f3e6be"), .007);
    notes.rotation.y = -.39;
    for (let i = 0; i < 4; i++) box(notes, [.21 - i * .023, .003, .007], [.016, .010, -.064 + i * .031], matte("#6b7f76"));
    box(this.root, [1.24, .057, .72], [1.08, 1.03, .27], bronze, .035);
    this.speaker = new Speaker(this.root, [1.07, 1.318, .18], true);
    this.speaker.root.scale.setScalar(1.95);
    panel(this.root, .52, .135, [1.08, .93, .829], placard("OTOHIME", "#fff6d8", "#3d6b64"));

    // 4-point cartoon reveal sparkles around the Otohime prototype (burst on "Otohime" reveal!)
    const starTex = ctex("fake-flush-sparkle", 128, 128, (g) => {
      g.fillStyle = "#fff199";
      g.beginPath();
      g.moveTo(64, 6); g.quadraticCurveTo(64, 64, 122, 64);
      g.quadraticCurveTo(64, 64, 64, 122); g.quadraticCurveTo(64, 64, 6, 64);
      g.quadraticCurveTo(64, 64, 64, 6); g.closePath(); g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath(); g.arc(64, 64, 14, 0, Math.PI * 2); g.fill();
    });
    const starCoords: XYZ[] = [[.62, 1.66, .34], [1.52, 1.62, .34], [.72, 1.08, .44], [1.46, 1.18, .42]];
    this.sparkles = starCoords.map((pos) => {
      const sp = mesh(this.root, new T.PlaneGeometry(.24, .24),
        new T.MeshBasicMaterial({map: starTex, transparent: true, opacity: 0, depthWrite: false}), pos);
      sp.layers.set(NOINK);
      return sp;
    });

    box(this.root, [.81, .046, .57], [-.75, 1.023, .34], steel, .019);
    measuringVessel(this.root, -.96).scale.y = .412;
    this.water = measuringVessel(this.root, -.49);
    this.stream = mesh(this.root, new T.CylinderGeometry(.012, .022, .17, 12), flat("#a8f2f5"), [-.47, 1.085, .674]);
    this.stream.layers.set(NOINK);
    // Drain basin + splash rings where the wasted water drains out
    const tray = mesh(this.root, new T.CircleGeometry(.14, 32), enamel("#3c676c"), [-.46, 1.049, .687]);
    tray.rotation.x = floorRotation;
    const drainRim = mesh(this.root, new T.TorusGeometry(.14, .012, 8, 28), steel, [-.46, 1.054, .687]);
    drainRim.rotation.x = floorRotation;
    this.splashRings = Array.from({length: 2}, () => {
      const ring = mesh(this.root, new T.TorusGeometry(.05, .007, 6, 24),
        new T.MeshBasicMaterial({color: "#d4fbf8", transparent: true, opacity: 0, depthWrite: false}), [-.46, 1.062, .687]);
      ring.rotation.x = floorRotation;
      ring.layers.set(NOINK);
      return ring;
    });

    for (const x of [-2.08, 1.98]) {
      box(this.root, [.39, .34, .37], [x, 1.145, -.26], dark, .037);
      box(this.root, [.28, .23, .031], [x, 1.17, -.067], enamel("#d4c59e"), .016);
      mesh(this.root, new T.SphereGeometry(.036, 16, 10), flat("#dfaa62"), [x + .073, 1.158, -.042]);
    }
    // Warm brass task lamp illuminating the Otohime prototype
    const shade = mesh(this.root, new T.CylinderGeometry(.16, .33, .27, 32), bronze, [1.96, 2.13, .46]);
    shade.rotation.z = -.19;
    const glow = mesh(this.root, new T.CircleGeometry(.26, 28), flat("#fff4c4"), [1.94, 1.995, .465]);
    glow.rotation.x = Math.PI / 2;
    box(this.root, [.066, 1.26, .066], [2.22, 1.61, .34], steel, .014);
    contact(this.root, 4.3, 1.6, [0, .017, .16]);
  }

  measure(drain: number, age = 0) {
    this.water.scale.y = .412 - .378 * drain;
    const flowing = drain > .016 && drain < .975;
    this.stream.visible = flowing;
    this.stream.scale.y = .28 + .72 * Math.sin(Math.PI * drain);
    this.splashRings.forEach((ring, i) => {
      const p = ((age * 2.6 + i * .5) % 1 + 1) % 1;
      ring.visible = flowing;
      ring.scale.setScalar(.5 + p * 1.9);
      ring.material.opacity = flowing ? Math.sin(Math.PI * p) * .85 : 0;
    });
  }

  revealSparkle(age: number) {
    // Shimmering 4-point cartoon sparkles around the Otohime prototype during "In 1988, the company released the Otohime."
    this.sparkles.forEach((sp, i) => {
      const local = age - i * .16;
      const active = local >= 0 && local < 1.35;
      sp.visible = active;
      if (!active) return;
      const p = local / 1.35;
      const pulse = Math.sin(Math.PI * p);
      sp.scale.setScalar(.45 + .85 * Math.sin(Math.PI * Math.min(1, p * 1.3)));
      sp.rotation.z = local * 1.1 + i * .7;
      sp.material.opacity = pulse * .92;
    });
  }
}

export class WaterSound {
  readonly root = new T.Group();
  private readonly lines: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>[];

  constructor(parent: T.Object3D) {
    parent.add(this.root);
    this.lines = Array.from({length: 3}, () => {
      const arc = mesh(this.root, new T.TorusGeometry(1, .042, 7, 28, 1.35),
        new T.MeshBasicMaterial({color: "#ffe394", transparent: true, depthWrite: false}), [0, 0, 0]);
      arc.geometry.rotateZ(-.68);
      arc.layers.set(NOINK);
      return arc;
    });
  }

  update(time: number, intensity: number) {
    this.lines.forEach((line, i) => {
      const phase = (time * 1.45 - .22 * i + 40) % 1;
      line.scale.setScalar(.10 + .34 * phase);
      line.position.x = .078 * phase;
      line.material.opacity = intensity * Math.sin(phase * Math.PI) * .86;
    });
  }
}
