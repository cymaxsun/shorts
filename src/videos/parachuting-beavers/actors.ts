import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {bodyFront, type Expr, type Outfit, Pen, INK} from "../../../templates/bridge/toon";
import {ctex} from "../../../templates/bridge/paint";

const elmo: Outfit = {
  jacket: "#467b79", pants: "#535164", boots: "#493444", hat: "cap",
  cap: "#d2a161", skin: "#f3c49c", moustache: "#634138", build: "stout",
};
const crew: Outfit = {
  jacket: "#9f654b", pants: "#444b66", boots: "#493444", hat: "cap",
  cap: "#a45f43", skin: "#da9b72", build: "adult",
};

export const contact = (w: number, d: number, opacity = .45) => {
  const mask = ctex("beaver-contact", 64, 64, (g) => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    gradient.addColorStop(0, "#302039");
    gradient.addColorStop(.42, "#302039b8");
    gradient.addColorStop(1, "#30203900");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({
    map: mask, transparent: true, opacity, depthWrite: false,
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = .014;
  m.layers.set(NOINK);
  return m;
};

type Draw = (pen: Pen, phase: number, blink: boolean, expr: Expr, walking: boolean) => void;

export class Card {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.MeshLambertMaterial>;
  readonly root = new T.Group();
  private readonly canvas = document.createElement("canvas");
  private readonly texture: T.CanvasTexture;
  private readonly pen: Pen;
  private readonly shadow: T.Mesh;

  constructor(
    parent: T.Object3D, private readonly width: number, private readonly height: number,
    pixels: [number, number], private readonly draw: Draw,
  ) {
    [this.canvas.width, this.canvas.height] = pixels;
    this.pen = new Pen(this.canvas.getContext("2d")!);
    this.texture = new T.CanvasTexture(this.canvas);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.minFilter = T.LinearFilter;
    this.texture.generateMipmaps = false;
    this.mesh = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshLambertMaterial({
      map: this.texture, transparent: true, alphaTest: .12, side: T.DoubleSide,
    }));
    this.mesh.layers.set(NOINK);
    this.mesh.position.y = height / 2;
    this.shadow = contact(width * .77, width * .55);
    this.root.add(this.shadow, this.mesh);
    parent.add(this.root);
  }

  pose(camera: T.PerspectiveCamera, t: number, x: number, y: number, z: number, expr: Expr = "neutral",
    walking = false, direction = 1, ground = true) {
    this.root.position.set(x, y, z);
    this.mesh.quaternion.copy(camera.quaternion);
    this.mesh.scale.x = direction;
    this.mesh.position.y = this.height / 2 + (walking ? -.012 * Math.cos(t * 25) : 0);
    this.shadow.visible = ground;
    const phase = (t * 1.72) % 1;
    const blink = (t + this.width) % 2.23 < .115;
    this.pen.g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.draw(this.pen, phase, blink, expr, walking);
    this.texture.needsUpdate = true;
  }
}

export function person(parent: T.Object3D, lead = true) {
  return new Card(parent, 1.21, 2.02, [600, 1000], (p, phase, blink, expr, walking) => {
    bodyFront(p, lead ? elmo : crew, {
      phase, blink, expr, mode: walking ? "stroll" : "stand", facing: 1,
      headTilt: expr === "nervous" ? -.1 : .04, light: -2.15, seed: lead ? 109 : 501,
    });
  });
}

export function beaver(parent: T.Object3D, size = 1) {
  return new Card(parent, 1.28 * size, .88 * size, [560, 385], (p, phase, blink, expr, walking) => {
    p.ol = 8;
    p.ell(108, 309, 91, 34, "#654857", 8, 0, 360, -19);
    for (let i = 0; i < 5; i++) {
      p.stroke([[52 + i * 20, 316 - i * 5], [74 + i * 20, 329 - i * 5]], 3, "#956657");
      p.stroke([[52 + i * 19, 320 - i * 6], [72 + i * 19, 299 - i * 6]], 3, "#4b3748");
    }
    const stride = walking ? Math.sin(phase * Math.PI * 2) * 19 : 0;
    p.ell(224 + stride, 348, 37, 16, "#624050");
    p.ell(363 - stride, 350, 39, 15, "#624050");
    p.ell(262, 262, 128, 87, "#9b5d4a");
    p.ell(262, 290, 84, 49, "#c28861", 0);
    p.ell(310, 117, 37, 38, "#9a5846");
    p.ell(306, 119, 17, 19, "#df9e82", 0);
    p.ell(443, 110, 31, 34, "#a5644b");
    p.ell(445, 111, 13, 16, "#df9e82", 0);
    p.ell(382, 192, 115, 107, "#b87858", 9, 0, 360, -10);
    p.arc(364, 176, 82, 76, 198, 273, 5, "#d39c71");
    p.ell(434, 231, 60, 44, "#dda577", 6);
    p.ell(464, 217, 35, 37, "#e2af84", 0);
    for (const x of [365, 419]) {
      p.stroke([[x - 13, 158], [x, 154], [x + 13, 158]], 6);
      if (blink) p.stroke([[x - 10, 181], [x + 10, 182]], 6);
      else {
        p.ell(x, 183, 15, expr === "shock" ? 21 : 14, "#ffe6ce", 5);
        p.dot(x + 4, 185, 6.5);
      }
    }
    p.ell(467, 208, 21, 14, INK, 0);
    p.poly([[427, 247], [457, 246], [455, 276], [428, 277]], "#fff0c4", 5);
    p.stroke([[443, 248], [442, 275]], 3);
    p.arc(433, 240, 23, 11, 10, 154, 5);
    p.ell(368 + stride * .6, 303, 35, 18, "#ac7053", 7, 0, 360, -27);
  });
}

export function horse(parent: T.Object3D) {
  return new Card(parent, 3.2, 2.46, [660, 515], (p, phase, blink, expr, walking) => {
    p.ol = 8;
    const stride = walking ? Math.sin(phase * Math.PI * 2) * 21 : 0;
    p.line([[166, 283], [145 + stride, 385], [151 + stride, 469]], "#815248", 26);
    p.line([[420, 281], [437 - stride, 385], [429 - stride, 468]], "#815248", 24);
    p.line([[132, 219], [83, 248], [62, 316], [84, 357]], "#584253", 31);
    p.ell(285, 240, 172, 79, "#b1754e");
    p.ell(284, 266, 127, 42, "#cb8c5a", 0);
    p.poly([[354, 224], [402, 112], [432, 67], [488, 87], [506, 156], [471, 268]], "#b87a54");
    p.poly([[401, 164], [408, 92], [436, 61], [468, 80], [445, 107]], "#594052");
    p.poly([[442, 87], [435, 31], [465, 54], [472, 87]], "#ae6e56");
    p.poly([[470, 90], [480, 33], [501, 65], [497, 101]], "#ae6e56");
    p.ell(487, 123, 47, 58, "#bb8058", 8, 0, 360, -30);
    const muzzle = expr === "nervous" ? 519 : 532;
    p.ell(muzzle, 161, 60, 36, "#dba578", 8, 0, 360, 13);
    p.ell(muzzle + 35, 158, 10, 7, "#674253", 0);
    if (blink) p.stroke([[474, 121], [496, 122]], 6);
    else { p.ell(485, 120, 13, expr === "nervous" ? 19 : 13, "#fff2d8", 5); p.dot(481, 122, 5); }
    p.band([[234, 191], [233, 278], [257, 307], [286, 302], [318, 272], [319, 192]], "#76434a", 12, 3);
    p.ell(153 + stride, 480, 26, 14, "#473844");
    p.ell(428 - stride, 479, 24, 14, "#473844");
  });
}
