import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {ctex, jit, rep} from "../../../templates/bridge/paint";

type Point = readonly [number, number, number];
type Finish = string | T.Material;

const box = (parent: T.Object3D, size: Point, at: Point, finish: Finish) => {
  const material = typeof finish === "string" ? new T.MeshLambertMaterial({color: finish}) : finish;
  const mesh = new T.Mesh(new T.BoxGeometry(...size), material);
  mesh.position.set(...at);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

function painted(key: string, color: string, stroke: string) {
  return new T.MeshLambertMaterial({map: ctex(key, 512, 512, (g, random) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 420; i++) {
      g.globalAlpha = .025 + random() * .1;
      g.fillStyle = i % 4 ? stroke : "#fff3cc";
      g.beginPath();
      g.ellipse(random() * 512, random() * 512, 4 + random() * 75, .5 + random() * 8, -.10, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  })});
}

function floorFinish() {
  const texture = ctex("lab vinyl squares", 1024, 1024, (g, random) => {
    const colors = ["#8697a7", "#768b9e", "#869da9", "#92a2ac", "#7d91a0"];
    g.fillStyle = "#536776";
    g.fillRect(0, 0, 1024, 1024);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
      const x = col * 256;
      const y = row * 256;
      g.fillStyle = jit(random, colors[(col * 3 + row * 2) % colors.length], .055, 2, .07);
      g.fillRect(x + 2, y + 2, 253, 253);
      g.fillStyle = "#d7d5cc40";
      g.fillRect(x + 3, y + 3, 249, 2);
      for (let i = 0; i < 640; i++) {
        g.fillStyle = i % 3 ? "#23384f1d" : "#f7dfb42c";
        g.fillRect(x + 5 + random() * 241, y + 5 + random() * 241, 1 + random() * 4, 1 + random() * 3);
      }
    }
  });
  return new T.MeshLambertMaterial({map: rep(texture, 3.5, 5)});
}

function label(parent: T.Object3D, key: string, size: readonly [number, number], at: Point,
  draw: (g: CanvasRenderingContext2D, random: () => number) => void) {
  const material = new T.MeshBasicMaterial({map: ctex(key, 640, 256, draw), transparent: true, alphaTest: .35});
  const mesh = new T.Mesh(new T.PlaneGeometry(...size), material);
  mesh.position.set(...at);
  mesh.layers.set(NOINK);
  parent.add(mesh);
  return mesh;
}

function chair() {
  const result = new T.Group();
  const metal = "#495263";
  for (const x of [-.24, .24]) {
    box(result, [.047, .53, .045], [x, .267, .20], metal);
    box(result, [.047, .97, .045], [x, .489, -.21], metal);
    box(result, [.039, .039, .42], [x, .19, 0], metal);
    for (const z of [-.21, .20]) box(result, [.059, .045, .065], [x, .028, z], "#30313f");
  }
  const vinyl = painted("lab chair vinyl", "#ac6657", "#873e31");
  const back = box(result, [.56, .32, .075], [0, .79, -.22], vinyl);
  back.rotation.x = -.09;
  box(result, [.56, .085, .53], [0, .49, .01], vinyl);
  box(result, [.53, .028, .017], [0, .475, .281], "#814f4a");
  return result;
}

function chairHands(seat: T.Group) {
  const grips = [
    {p: [-.23, .93, -.20], from: [-.94, .99, -.30], ink: "#49675f"},
    {p: [-.07, .88, -.15], from: [-.55, .82, .26], ink: "#794c53"},
    {p: [.15, .95, -.21], from: [.46, 1.21, -.77], ink: "#81613b"},
    {p: [.25, .81, -.12], from: [.94, 1.00, -.12], ink: "#4f5c7b"},
  ] as const;
  return grips.map(({p, from, ink}) => {
    const arm = new T.Group();
    const hand = new T.Vector3(...p);
    const shoulder = new T.Vector3(...from);
    const bend = shoulder.clone().lerp(hand, .6).add(new T.Vector3(0, -.04, .055));
    const path = new T.CatmullRomCurve3([shoulder, bend, hand]);
    arm.add(new T.Mesh(new T.TubeGeometry(path, 13, .028, 7), new T.MeshLambertMaterial({color: ink})));
    const palm = new T.Mesh(new T.SphereGeometry(.046, 12, 8), new T.MeshLambertMaterial({color: "#322437"}));
    palm.position.copy(hand);
    palm.scale.set(1, .83, .84);
    arm.add(palm);
    arm.visible = false;
    seat.add(arm);
    return {arm, approach: shoulder.sub(hand).multiplyScalar(.63)};
  });
}

function addCash(parent: T.Object3D, at: Point) {
  const fan = new T.Group();
  fan.position.set(...at);
  fan.rotation.x = -.42;
  parent.add(fan);

  for (let i = 0; i < 5; i++) {
    const note = new T.Group();
    const angle = (i - 2) * .112;
    note.position.set((i - 2) * .088, .009 + Math.abs(angle) * .30, i * .026);
    note.rotation.z = angle;
    fan.add(note);

    label(note, "lab hundred dollar bill", [.64, .268], [0, .134, 0], g => {
      g.beginPath();
      g.roundRect(4, 4, 632, 248, 13);
      g.fillStyle = "#d3ddb1";
      g.fill();
      g.strokeStyle = "#3d5d49";
      g.lineWidth = 8;
      g.stroke();

      g.lineWidth = 2;
      g.strokeRect(16, 16, 608, 224);
      g.strokeRect(22, 22, 596, 212);
      g.fillStyle = "#b8c795";
      g.fillRect(39, 50, 548, 157);
      g.strokeStyle = "#829c77";
      for (let y = 57; y < 205; y += 8) {
        g.beginPath(); g.moveTo(43, y); g.lineTo(582, y); g.stroke();
      }

      g.beginPath();
      g.ellipse(281, 129, 60, 80, 0, 0, 2 * Math.PI);
      g.fillStyle = "#e3e5bb";
      g.fill();
      g.strokeStyle = "#547659";
      g.lineWidth = 5;
      g.stroke();
      g.fillStyle = "#547659";
      g.beginPath(); g.ellipse(279, 114, 26, 34, -.16, 0, 2 * Math.PI); g.fill();
      g.beginPath(); g.ellipse(281, 171, 42, 26, 0, 0, 2 * Math.PI); g.fill();

      g.fillStyle = "#679c94";
      g.fillRect(380, 22, 25, 212);
      g.fillStyle = "#a2ba9f";
      for (const y of [45, 85, 125, 165, 205]) g.fillRect(387, y, 11, 19);
      g.fillStyle = "#285341";
      g.font = "900 81px Georgia";
      g.textBaseline = "middle";
      g.fillText("100", 33, 174, 149);
      g.fillText("100", 451, 89, 151);
      g.fillStyle = "#597c5f";
      g.font = "700 18px Georgia";
      g.textAlign = "center";
      g.fillText("ONE HUNDRED DOLLARS", 512, 179, 198);
    });
  }
}

export const LADDER_X = -.93;
export const FIRST_RUNG = .37;
const bottomZ = -1.62;
const railRise = 3.42;
const railRun = 1.57;
export const rungZ = (y: number) => bottomZ - y / railRise * railRun;

export function buildLab(root: T.Group) {
  box(root, [8.6, .19, 14.8], [0, -.1, -.7], floorFinish());
  const plaster = painted("lab blue plaster", "#8697aa", "#647c91");
  const wainscot = painted("lab painted lower wall", "#47778a", "#3c6273");
  const trim = "#30485d";

  for (const [x, width] of [[-1.52, 5.42], [3.46, 1.53]]) {
    box(root, [width, 4.78, .15], [x, 2.39, -3.75], plaster);
    box(root, [width, 1.21, .09], [x, .605, -3.651], wainscot);
    box(root, [width, .043, .092], [x, 1.23, -3.638], "#a0a8a0");
    box(root, [width, .115, .10], [x, .058, -3.64], trim);
  }
  box(root, [1.44, 2.26, .15], [1.91, 3.65, -3.75], plaster);
  for (const side of [-1, 1]) {
    const x = side * 4.19;
    box(root, [.16, 4.8, 5.8], [x, 2.4, -.78], plaster);
    box(root, [.08, 1.21, 5.8], [x - side * .10, .605, -.78], wainscot);
    box(root, [.08, .06, 5.8], [x - side * .12, 1.23, -.78], "#9caaa9");
    box(root, [.10, .11, 5.8], [x - side * .13, .055, -.78], trim);
  }
  box(root, [8.4, .15, 5.8], [0, 4.78, -.78], "#6c7489");

  // The observation window remains dark even while the room is lit.
  box(root, [1.65, 1.03, .14], [-2.82, 2.54, -3.59], trim);
  const glass = painted("lab observation glass", "#455b77", "#667f99");
  box(root, [1.49, .86, .025], [-2.82, 2.56, -3.506], glass);
  box(root, [1.66, .06, .23], [-2.82, 2.02, -3.57], "#688794");
  const reflection = box(root, [.065, .61, .007], [-3.03, 2.63, -3.485], "#718da4");
  reflection.rotation.z = -.44;
  const reflectionEdge = box(root, [.027, .31, .007], [-2.87, 2.66, -3.483], "#607d95");
  reflectionEdge.rotation.z = -.44;

  const doorX = 1.96;
  for (const x of [1.19, 2.69]) box(root, [.13, 2.59, .24], [x, 1.295, -3.67], trim);
  box(root, [1.62, .16, .24], [1.94, 2.56, -3.67], trim);
  box(root, [1.42, .025, .34], [1.95, .014, -3.69], "#8e938e");
  box(root, [.11, 2.68, 3.11], [1.18, 1.34, -5.24], "#615675");
  box(root, [.12, 2.68, 3.11], [2.72, 1.34, -5.24], "#786a83");
  box(root, [1.54, .12, 3.12], [1.95, 2.66, -5.24], "#706781");
  box(root, [1.54, 2.66, .13], [doorX, 1.33, -6.77], "#5e556f");
  box(root, [1.35, .12, .28], [doorX, 2.48, -5.35], new T.MeshBasicMaterial({color: "#ffdfb4"}));
  box(root, [.67, .075, .54], [2.28, .83, -6.19], "#9a7e75");
  box(root, [.54, .68, .41], [2.36, .42, -6.28], "#5e566e");
  box(root, [.40, .175, .035], [2.33, .66, -6.051], "#7d697b");
  box(root, [.12, .027, .043], [2.33, .67, -6.026], "#b09383");
  const cup = new T.Mesh(new T.CylinderGeometry(.055, .042, .12, 18), new T.MeshLambertMaterial({color: "#dfc5ab"}));
  cup.position.set(2.21, .93, -6.09);
  root.add(cup);
  box(root, [.05, .09, .035], [2.268, .937, -6.092], "#b69b94");
  box(root, [.45, .061, .42], [1.65, .49, -5.81], "#827284");
  for (const x of [1.48, 1.82]) for (const z of [-5.97, -5.65]) {
    box(root, [.042, .46, .042], [x, .23, z], "#4c465e");
  }
  const corridorLight = new T.PointLight("#ffb87e", 16, 9, 2);
  corridorLight.position.set(1.98, 2.32, -5.39);
  root.add(corridorLight);

  const door = new T.Group();
  root.add(door);
  door.position.set(2.61, 0, -3.67);
  box(door, [1.34, 2.45, .087], [-.67, 1.225, 0], painted("lab door", "#606583", "#3d4968"));
  box(door, [.37, .58, .03], [-.65, 1.83, .058], trim);
  box(door, [.29, .49, .017], [-.65, 1.83, .081], "#454e6b");
  box(door, [.1, .29, .02], [-1.17, .97, .057], "#a4a6a0");
  box(door, [.16, .05, .087], [-1.17, .97, .083], "#b6b7ad");
  box(root, [.14, .24, .09], [2.91, 1.39, -3.62], "#394251");
  box(root, [.075, .042, .009], [2.91, 1.47, -3.569], "#7cbb9c");

  const alarmMaterial = new T.MeshStandardMaterial({color: "#963a35", emissive: "#ff4834", emissiveIntensity: 0});
  box(root, [.28, .23, .14], [1.94, 2.89, -3.62], "#3f4355");
  box(root, [.19, .15, .12], [1.94, 2.9, -3.53], alarmMaterial);
  const alarm = new T.PointLight("#ff543b", 0, 3.4, 2);
  alarm.position.set(1.94, 2.87, -3.16);
  root.add(alarm);

  box(root, [2.1, .11, .49], [-.86, 4.58, -1.22], "#4d5465");
  box(root, [1.93, .038, .38], [-.86, 4.51, -1.22], new T.MeshBasicMaterial({color: "#fff0ca"}));
  box(root, [.66, 1.0, .39], [3.76, .55, -2.95], "#6b8491");
  for (const y of [.34, .63, .91]) {
    box(root, [.56, .24, .025], [3.76, y, -2.74], "#7895a0");
    box(root, [.18, .032, .029], [3.76, y + .03, -2.716], "#354c5c");
  }

  const shelfY = 3.39;
  box(root, [1.26, .14, .54], [LADDER_X, shelfY, -3.38], "#354d61");
  box(root, [1.29, .035, .57], [LADDER_X, shelfY + .08, -3.38], "#6b8593");
  for (const x of [LADDER_X - .44, LADDER_X + .44]) {
    const bracket = box(root, [.066, .36, .055], [x, 3.23, -3.49], "#4c6576");
    bracket.rotation.x = -.64;
  }

  const yellow = painted("lab amber ladder", "#d89a43", "#a75e24");
  const brightStep = painted("lab golden rung", "#edb956", "#b6752d");
  for (const x of [LADDER_X - .41, LADDER_X + .41]) {
    const rail = box(root, [.107, Math.hypot(railRise, railRun), .141], [x, railRise / 2, rungZ(railRise / 2)], yellow);
    rail.rotation.x = -Math.atan2(railRun, railRise);
    rail.castShadow = true;
    box(root, [.143, .105, .171], [x, .068, rungZ(.067)], "#4f475a");
  }
  for (let i = 0; i < 8; i++) {
    const y = FIRST_RUNG + i * .395;
    const step = box(root, [.8, .061, .17], [LADDER_X, y, rungZ(y)], brightStep);
    step.castShadow = true;
    for (const dz of [.02, .045, .07]) box(root, [.7, .008, .012], [LADDER_X, y + .034, rungZ(y) + dz], "#a76c32");
  }

  addCash(root, [LADDER_X, shelfY + .0975, -3.45]);

  const sign = new T.Group();
  sign.position.set(LADDER_X, .30, rungZ(FIRST_RUNG) + .133);
  sign.rotation.z = -.062;
  root.add(sign);
  box(sign, [1.04, .375, .022], [0, 0, 0], "#9d754f");
  label(sign, "lab handwritten keep off", [1.04, .375], [0, 0, .014], (g, random) => {
    g.fillStyle = "#ce9d68";
    g.fillRect(0, 0, 640, 256);
    for (let i = 0; i < 280; i++) {
      g.fillStyle = i % 2 ? "#854d3e27" : "#f8e8ad33";
      g.fillRect(random() * 640, random() * 256, 5 + random() * 33, 1 + random() * 2);
    }
    g.strokeStyle = "#8f593c";
    g.lineWidth = 9;
    g.strokeRect(7, 7, 626, 242);
  });
  const signText = label(sign, "lab handwritten sign text", [1.04, .375], [0, 0, .017], g => {
    g.textAlign = "center";
    g.font = "900 115px Arial";
    g.fillStyle = "#392735";
    g.fillText("KEEP OFF", 320, 165, 568);
  });
  const tapeStrips = new T.Group();
  sign.add(tapeStrips);
  for (const x of [-.31, .32]) {
    const tape = box(tapeStrips, [.091, .14, .034], [x, .189, .019], "#e4cca3");
    tape.rotation.z = x * .39;
  }
  const marker = new T.Group();
  box(marker, [.195, .041, .041], [.12, 0, .01], "#394456");
  box(marker, [.045, .028, .028], [.016, 0, .01], "#312638");
  box(marker, [.12, .029, .043], [.126, 0, .01], "#e6d0a0");
  sign.add(marker);

  const chairs = Array.from({length: 5}, chair);
  const hands = chairHands(chairs[3]);
  root.add(...chairs);
  return {chairs, hands, door, alarm, alarmMaterial, sign, signText, tapeStrips, marker, corridorLight};
}
