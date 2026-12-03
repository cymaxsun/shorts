import * as T from "three";
import {ctex, rep, planksHD, grassHD, stoneHD, cloudHD, roofHD, CLOUD_GOLD} from "../../../templates/bridge/paint";
import {NOINK} from "../../../templates/bridge/ink";
import {box, group, material, Point, shadow} from "./props";

function tiles() {
  return ctex("dictionary-kitchen-tiles", 768, 768, (g, r) => {
    g.fillStyle = "#6e615c";
    g.fillRect(0, 0, 768, 768);
    for (let i = 0; i < 64; i++) {
      const x = i % 8 * 96;
      const y = Math.floor(i / 8) * 96;
      const cream = (i + Math.floor(i / 8)) % 2 === 0;
      const grad = g.createLinearGradient(x, y, x + 90, y + 90);
      grad.addColorStop(0, cream ? "#f3dac1" : "#779388");
      grad.addColorStop(1, cream ? "#dab796" : "#5c7771");
      g.fillStyle = grad;
      g.fillRect(x + 1, y + 1, 94, 94);
      for (let k = 0; k < 125; k++) {
        g.fillStyle = k % 2 ? "#fff5d425" : "#51384019";
        g.fillRect(x + 2 + r() * 91, y + 2 + r() * 91, 1 + r() * 3, 1 + r() * 3);
      }
    }
  });
}

function wallPaper() {
  return ctex("dictionary-walls", 512, 512, (g, random) => {
    g.fillStyle = "#e8cdb1";
    g.fillRect(0, 0, 512, 512);
    for (let x = 24; x < 512; x += 64) {
      g.fillStyle = "#bd917f24";
      g.fillRect(x, 0, 2, 512);
      g.fillStyle = "#fff1cf47";
      g.fillRect(x + 3, 0, 2, 512);
      for (let y = 30; y < 512; y += 45) {
        g.strokeStyle = "#a7756949";
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(x - 10, y); g.lineTo(x, y - 10); g.lineTo(x + 10, y); g.lineTo(x, y + 10);
        g.closePath(); g.stroke();
      }
    }
    for (let i = 0; i < 6500; i++) {
      g.fillStyle = i % 2 ? "#8d625319" : "#fff6dd1e";
      g.fillRect(random() * 512, random() * 512, .8 + random() * 2, .6 + random() * 3);
    }
  });
}

function cylinder(parent: T.Object3D, color: string, position: Point, top: number, bottom: number, height: number, sides = 20) {
  const piece = new T.Mesh(new T.CylinderGeometry(top, bottom, height, sides), material(color));
  piece.position.set(...position);
  parent.add(piece);
  return piece;
}

function crockery(parent: T.Object3D, position: Point, size: number, color: string) {
  const root = group(parent, position);
  root.scale.setScalar(size);
  const shape = new T.LatheGeometry([
    new T.Vector2(.039,0), new T.Vector2(.10,.014), new T.Vector2(.129,.082), new T.Vector2(.133,.183),
    new T.Vector2(.128,.186), new T.Vector2(.109,.179), new T.Vector2(.114,.080), new T.Vector2(.068,.031),
  ], 20);
  root.add(new T.Mesh(shape, material(color)));
  const handle = new T.Mesh(new T.TorusGeometry(.065, .016, 8, 20, Math.PI * 1.56), material(color));
  handle.position.set(.119,.102,.002);
  handle.rotation.z = -.78 * Math.PI;
  root.add(handle);
  return root;
}

function houseplant(parent: T.Object3D, pos: Point, scale: number) {
  const root = group(parent, pos);
  root.scale.setScalar(scale);
  const clay = cylinder(root, "#a96555", [0,.145,0], .173,.11,.29);
  const lip = new T.Mesh(new T.TorusGeometry(.16,.018,9,21), clay.material);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = .278;
  root.add(lip);
  cylinder(root, "#674943", [0,.271,0], .145,.143,.014);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399;
    const length = .32 + (i % 4) * .093;
    const rootLeaf = group(root, [.03 * Math.sin(a), .28, .025 * Math.cos(a)]);
    rootLeaf.rotation.y = a;
    rootLeaf.rotation.z = -.28 - (i % 4) * .225;
    cylinder(rootLeaf, "#667c50", [0,.091,0], .009,.012,.182,8);
    const leaf = new T.Mesh(new T.SphereGeometry(1,12,9),
      material(["#6c8760","#7c965d","#466f59","#a1a272"][i % 4]));
    leaf.scale.set(.060 + i % 2 * .018, length * .32, .027);
    leaf.rotation.z = -.10;
    leaf.position.set(.012, .16 + length * .24, 0);
    rootLeaf.add(leaf);
  }
  return root;
}

function curtains(frame: T.Object3D) {
  const cloth = material("#d5b396", ctex("dictionary-window-curtain", 256, 256, (g, random) => {
    g.fillStyle = "#ecd2bb";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 16) {
      g.fillStyle = "#bd775c21";
      g.fillRect(i, 0, 1.2, 256);
      g.fillRect(0, i, 256, 1.2);
    }
    for (let i = 0; i < 5500; i++) {
      g.fillStyle = "#78463717";
      g.fillRect(random() * 256, random() * 256, 1, 1);
    }
  }));
  cloth.side = T.DoubleSide;
  for (const sign of [-1, 1]) {
    const shape = new T.PlaneGeometry(.37,.86,18,10);
    const pos = shape.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const width = .63 + .37 * (y / .86 + .5);
      pos.setXYZ(i, x * width - sign * (1 - width) * .14, y + .026 * Math.cos(x * 40),
        .052 * Math.cos(x * 44) * (.83 + .17 * y / .42));
    }
    shape.computeVertexNormals();
    const panel = new T.Mesh(shape, cloth);
    panel.position.set(sign * 1.035, .20, .204);
    frame.add(panel);
    box(frame, material("#a4735f"), [sign * 1.065, .02, .256], [.24,.058,.026]);
  }
  const rail = cylinder(frame, "#856153", [0,.754,.218], .023,.023,2.68,12);
  rail.rotation.z = Math.PI / 2;
}

function rug(parent: T.Object3D) {
  const map = ctex("dictionary-braided-rug", 768, 512, (g, random) => {
    const tones = ["#795168","#ad7778","#b18b81","#664963","#926476"];
    g.translate(384,256);
    for (let ring=125; ring>5; ring--) {
      g.strokeStyle = tones[Math.floor(ring/3 + Math.sin(ring*.21)) % tones.length];
      g.lineWidth = 3.0;
      g.beginPath();
      g.ellipse(0,0,ring*2.98,ring*1.96,0,0,Math.PI*2); g.stroke();
    }
    for (let i=0; i<6500; i++) {
      const x=(random()-.5)*747, y=(random()-.5)*489;
      if ((x/374)**2+(y/246)**2 < 1) {
        g.fillStyle=i%2 ? "#ebad932a" : "#2c244630";
        g.fillRect(x,y,2.3,1.6);
      }
    }
  });
  const surface = new T.Mesh(new T.PlaneGeometry(3.24,2.03),
    new T.MeshLambertMaterial({map,alphaTest:.3,transparent:true,depthWrite:true}));
  surface.position.set(-1.64,.017,2.24);
  surface.rotation.x = -Math.PI / 2;
  surface.layers.set(NOINK);
  parent.add(surface);
}

export function kitchen(parent: T.Object3D) {
  const root = group(parent);
  const floor = new T.Mesh(new T.PlaneGeometry(10, 9), material("#ffffff", rep(tiles(), 2, 2)));
  floor.rotation.x = -Math.PI / 2;
  root.add(floor);
  const nearFloor = new T.Mesh(new T.PlaneGeometry(10, 4.5), material("#ffffff", rep(tiles(), 2, 1)));
  nearFloor.rotation.x = -Math.PI / 2;
  nearFloor.position.z = 6.75;
  root.add(nearFloor);
  const wall = material("#f3ded0", rep(wallPaper(), 3, 1.5));
  const trim = material("#ac795b");
  const paint = material("#70998a");
  const steel = material("#b1afb0");
  const walnut = material("#b9835e", planksHD());
  const counter = material("#ded2b0", stoneHD());
  box(root, wall, [0, 2, -3.15], [10, 4, .16]);
  box(root, wall, [-4.81, 2, -.30], [.18, 4, 5.89]);
  box(root, material("#dfc2a9"), [0, 5.25, -3.15], [10, 2.50, .16]);
  box(root, material("#dfc2a9"), [-4.81, 5.25, -.30], [.18, 2.50, 5.89]);
  box(root, trim, [0, 4, -3.041], [10, .037, .041]);
  box(root, trim, [0, .10, -3.02], [10, .20, .12]);

  const backsplash = ctex("dictionary-backsplash", 512, 256, (g, r) => {
    g.fillStyle = "#aa9f7e";
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 32; i++) {
      const row = Math.floor(i / 8);
      const x = (i % 8) * 64, y = row * 64;
      g.fillStyle = ["#bdc5a4", "#aabf9e", "#c9cbae"][Math.floor(r() * 3)];
      g.fillRect(x + 2, y + 2, 60, 60);
      g.strokeStyle = "#f2e6c154";
      g.strokeRect(x + 4, y + 4, 57, 57);
    }
  });
  const tileWall = new T.Mesh(new T.PlaneGeometry(7.6, .77), material("#ffffff", rep(backsplash, 3, 1)));
  tileWall.position.set(.50, 1.52, -3.055);
  root.add(tileWall);

  for (let x = -3.72; x < 3.4; x += .80) {
    box(root, paint, [x, .51, -2.64], [.775, .94, .79]);
    box(root, material("#83ab95"), [x, .53, -2.226], [.65, .63, .059]);
    box(root, material("#5f8b7c"), [x, .53, -2.190], [.51, .48, .018]);
    box(root, steel, [x, .79, -2.156], [.22, .052, .050]);
  }
  box(root, counter, [-.50, 1.04, -2.59], [7.30, .13, .97]);
  for (const x of [-3.51, -2.79, 2.91, 3.63]) {
    box(root, paint, [x, 2.37, -2.87], [.69, .84, .39]);
    box(root, material("#83ab95"), [x, 2.38, -2.647], [.56, .67, .035]);
    box(root, steel, [x + .19, 2.14, -2.608], [.05, .21, .04]);
  }

  const frame = group(root, [.20, 2.47, -2.99]);
  const sky = ctex("dictionary-window", 512, 384, (g) => {
    const gradient = g.createLinearGradient(0, 0, 0, 384);
    gradient.addColorStop(0, "#8aacc8");
    gradient.addColorStop(.67, "#f6d5a7");
    gradient.addColorStop(1, "#a8b388");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 512, 384);
    g.fillStyle = "#e4cf9a";
    g.beginPath();
    g.arc(376, 234, 37, 0, 2 * Math.PI);
    g.fill();
    g.fillStyle = "#849b7d";
    g.beginPath();
    g.moveTo(0, 349);
    g.quadraticCurveTo(81, 224, 214, 350);
    g.quadraticCurveTo(364, 249, 512, 313);
    g.lineTo(512, 384);
    g.lineTo(0, 384);
    g.fill();
    for (let i = 0; i < 17; i++) {
      const x = 11+i*29, y = 328 + 11*Math.sin(i*.83);
      g.fillStyle = i%4===0 ? "#708c79" : "#88a489";
      g.beginPath();
      g.ellipse(x,y-14-i%3*5,9+i%2*4,17+i%3*7,0,0,Math.PI*2);
      g.fill();
    }
    for (const [x,y,k] of [[55,352,.78],[202,338,.52],[303,353,.73],[447,339,.55]]) {
      g.save(); g.translate(x,y); g.scale(k,k);
      g.fillStyle="#dabc93"; g.fillRect(-27,-24,55,29);
      g.fillStyle="#aa776f"; g.beginPath();
      g.moveTo(-35,-24);g.lineTo(1,-51);g.lineTo(35,-24);g.closePath();g.fill();
      g.fillStyle="#748485";g.fillRect(-18,-17,11,13);g.fillRect(11,-17,9,13);
      g.fillStyle="#a28779";g.fillRect(-2,-14,10,19);
      g.restore();
    }
    g.fillStyle = "#79927b73";
    for (let i = 0; i < 17; i++) g.fillRect(i * 34, 358 + Math.sin(i) * 3, 4, 19);
    g.fillRect(0, 365, 512, 3);
    g.fillStyle = "#fff7e331";
    g.beginPath();
    g.moveTo(31, 0); g.lineTo(112, 0); g.lineTo(512, 370); g.lineTo(436, 370); g.fill();
  });
  box(frame, trim, [0, 0, 0], [2.49, 1.55, .13]);
  const windowLight = new T.MeshBasicMaterial({map:sky});
  box(frame, windowLight, [0, 0, .082], [2.25, 1.30, .026]);
  box(frame, walnut, [0, 0, .109], [.061, 1.35, .063]);
  box(frame, walnut, [0, -.02, .108], [2.31, .063, .062]);
  box(frame, walnut, [0, -.726, .147], [2.59, .10, .34]);
  curtains(frame);

  const sink = group(root, [.56,1.109,-2.62]);
  box(sink, material("#838991"), [0,.018,0],[.83,.042,.47]);
  box(sink, material("#666d72"), [0,.043,.023],[.68,.015,.33]);
  const faucet = new T.Mesh(new T.TorusGeometry(.136,.024,8,25,Math.PI),
    material("#a9a29d"));
  faucet.position.set(.06,.144,-.172);
  faucet.rotation.y = Math.PI * .51;
  sink.add(faucet);
  cylinder(sink,"#a9a29d",[.06,.083,-.294],.025,.04,.15);
  houseplant(root,[-.84,1.108,-2.59],.59);
  houseplant(root,[2.42,1.113,-2.46],.78);
  crockery(root,[1.30,1.104,-2.36],.83,"#c79072");
  crockery(root,[1.13,1.105,-2.55],.75,"#6f8e8d");

  const shelf = group(root, [-1.89,2.24,-2.77]);
  box(shelf, walnut, [0,0,0], [1.02,.055,.37]);
  for (const x of [-.36,.36]) {
    box(shelf, trim, [x,-.16,-.12], [.062,.28,.075]);
    const bracket = box(shelf, trim, [x,-.067,-.01], [.062,.21,.061]);
    bracket.rotation.x = -.65;
  }
  houseplant(root,[-2.19,2.27,-2.73],.71);
  const stacked = group(shelf,[.23,.036,.01]);
  for (let i=0;i<4;i++) cylinder(stacked,i%2 ? "#ad7e6d" : "#c19476",[0,i*.036,0],.162,.147,.028);
  crockery(shelf,[.09,.031,.13],.58,"#729798");
  rug(root);

  const fridge = group(root, [-3.53, 0, -1.37]);
  const fridgeBlue = material("#7d9da1");
  box(fridge, fridgeBlue, [0, 1.05, 0], [1.09, 2.1, .76]);
  box(fridge, fridgeBlue, [0, .65, .42], [1.03, 1.15, .10]);
  box(fridge, fridgeBlue, [0, 1.67, .42], [1.03, .80, .10]);
  box(fridge, steel, [.38, .80, .51], [.071, .43, .049]);
  box(fridge, steel, [.38, 1.59, .51], [.071, .37, .049]);
  const memo = box(fridge, material("#e9ae75"), [-.17, 1.77, .482], [.24, .30, .017]);
  memo.rotation.z = -.14;
  box(fridge, material("#ac5952"), [-.18, 1.90, .50], [.084, .04, .022]);

  for (let i = 0; i < 4; i++) {
    const jar = new T.Mesh(new T.CylinderGeometry(.085 + i * .008, .078, .18 + i * .025, 13),
      material(["#c48756", "#ab9670", "#c9a357", "#955b5b"][i]));
    jar.position.set(1.79 + i * .17, 1.22 + .012 * i, -2.63);
    root.add(jar);
    box(root, material("#70514a"), [jar.position.x, jar.position.y + .10 + .012 * i, -2.63], [.17, .036, .17]);
  }

  const pendant = group(root, [.06, 3.18, .01]);
  box(pendant, material("#684850"), [0, .45, 0], [.024, .88, .024]);
  const lamp = new T.Mesh(new T.CylinderGeometry(.13, .41, .19, 24), material("#bc6951"));
  pendant.add(lamp);
  const light = new T.Mesh(new T.CylinderGeometry(.369, .369, .021, 30),
    new T.MeshBasicMaterial({color: "#fff1c4"}));
  light.position.y = -.103;
  pendant.add(light);

  const chairs = [[-1.48, .08], [1.63, -.52], [.67, -.97]].map(([x, z], i) => {
    const chair = group(root, [x, 0, z]);
    chair.rotation.y = .21 + i * 2.3;
    box(chair, walnut, [0, .56, 0], [.61, .075, .55]);
    for (const sx of [-.25, .25]) {
      for (const sz of [-.21, .21]) box(chair, trim, [sx, .27, sz], [.065, .54, .065]);
      box(chair, walnut, [sx, .91, -.25], [.067, .70, .072]);
    }
    box(chair, paint, [0, 1.17, -.26], [.55, .17, .066]);
    shadow(chair, .9, .8, .34);
    return {chair, x, z};
  });
  return {root, pendant, windowLight, chairs};
}

function roadTexture() {
  return ctex("dictionary-yard-top", 1024, 1024, (g, r) => {
    g.fillStyle = "#ae9390";
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 19000; i++) {
      g.fillStyle = ["#5144521a", "#d4a68d42", "#ead8b22d", "#60485a24"][i % 4];
      g.fillRect(r() * 1024, r() * 1024, .3 + r() * 4.5, .3 + r() * 6);
    }
  });
}

function garageSign() {
  return ctex("dictionary-hollis-sign", 768, 256, (g, random) => {
    g.fillStyle = "#e1c5a1"; g.fillRect(0,0,768,256);
    for (let i=0;i<14000;i++) {
      g.fillStyle = i%2 ? "#8f634824" : "#fff6c236";
      g.fillRect(random()*768,random()*256,1.5+random()*5,.9+random()*2);
    }
    g.strokeStyle="#8b5f57";g.lineWidth=8;g.strokeRect(18,20,732,216);
    g.strokeStyle="#62868b";g.lineWidth=5;g.strokeRect(31,32,706,192);
    g.textAlign="center";
    g.font="800 96px Georgia";g.fillStyle="#4e6b72";g.fillText("HOLLIS AUTO",384,132);
    g.font="bold 34px sans-serif";g.fillStyle="#a56451";g.fillText("TIRES   ·   TOWING",384,190);
  });
}

function serviceTire(parent: T.Object3D, position: Point, horizontal: boolean) {
  const rubber = material("#48434e");
  const outer = new T.Mesh(new T.TorusGeometry(.36,.114,10,27), rubber);
  outer.position.set(...position);
  if (horizontal) outer.rotation.x = Math.PI / 2;
  parent.add(outer);
  for(const add of [-.06,.055]) {
    const band = new T.Mesh(new T.TorusGeometry(.425,.009,6,24),material("#65525a"));
    band.copy(outer);
    band.geometry = new T.TorusGeometry(.421,.008,6,24);
    band.material = material("#695d64");
    band.position.add(horizontal ? new T.Vector3(0,add,0) : new T.Vector3(0,0,add));
    parent.add(band);
  }
}

function safetyCone(parent: T.Object3D, position: Point, scale = 1) {
  const root = group(parent,position);
  root.scale.setScalar(scale);
  box(root,material("#5a4950"),[0,.023,0],[.32,.046,.32]);
  cylinder(root,"#c67d51",[0,.193,0],.026,.128,.32,13);
  cylinder(root,"#e6d0ac",[0,.231,0],.060,.087,.077,13);
  shadow(root,.50,.50,.35);
}

function warehouse(parent: T.Object3D, pos: Point) {
  const root = group(parent, pos);
  const panel = ctex("dictionary-garage-front", 512, 512, (g, r) => {
    g.fillStyle = "#ae8172"; g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 23) {
      g.fillStyle = "#855f5f";
      g.fillRect(x, 0, 2, 512);
      g.fillStyle = "#ca9783";
      g.fillRect(x + 2, 0, 2, 512);
    }
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = i % 2 ? "#edd0a929" : "#59475924";
      g.fillRect(r() * 512, r() * 512, 2, 2 + r() * 7);
    }
  });
  box(root, material("#ffffff", panel), [0, 1.93, 0], [8.8, 3.87, 3.9]);
  box(root, material("#785c65", roofHD("#846870")), [0, 3.98, .04], [9.2, .23, 4.2]);
  box(root, material("#6b585f"), [0, .14, 2.02], [8.8, .29, .20]);
  box(root, material("#5a5159"), [0, 3.81, 2.142], [9.04, .14, .19]);
  const wallStripe = material("#677d83");
  box(root, wallStripe, [0, .60, 1.971], [8.82,.113,.063]);
  const face = new T.MeshBasicMaterial({map:garageSign(),color:"#f1d3b4"});
  box(root, material("#6c5660"),[-.36,3.20,2.036],[3.67,.93,.088]);
  box(root, [wallStripe,wallStripe,wallStripe,wallStripe,face,wallStripe],
    [-.36,3.20,2.104],[3.56,.84,.058]);
  for (const high of [2.11,3.77]) {
    box(root,material("#745b63"),[3.70,high,2.075],[.052,.65,.074]);
  }
  box(root,material("#6a5b60"),[3.70,2.73,2.074],[.057,.31,.078]);
  box(root,material("#796973"),[3.55,1.30,2.134],[.45,.55,.20]);
  box(root,material("#b9a797"),[3.54,1.37,2.242],[.23,.15,.035]);
  const door = material("#627b82");
  for (const x of [-2.12, 1.48]) {
    box(root, material("#604d5c"), [x, 1.29, 2.01], [2.98, 2.62, .18]);
    box(root, door, [x, 1.29, 2.12], [2.79, 2.46, .09]);
    for (let row = 0; row < 10; row++) {
      box(root, material("#506975"), [x, .15 + row * .237, 2.18], [2.76, .021, .026]);
    }
    box(root, material("#bdb88e"), [x, 1.83, 2.185], [2.78, .060, .03]);
    for (const dx of [-1.43,1.43]) box(root, material("#b99f8a"),
      [x+dx,1.32,2.196],[.096,2.62,.13]);
    for (let j=0;j<4;j++) {
      const pane = box(root,material(j%2 ? "#b1a3a0" : "#819698"),
        [x+(j-1.5)*.59,1.94,2.188],[.54,.22,.021]);
      pane.rotation.z = j%2*.012;
    }
    const lamp = group(root, [x,2.73,2.25]);
    box(lamp,material("#575463"),[0,.032,0],[.29,.077,.245]);
    box(lamp,new T.MeshBasicMaterial({color:"#f3cf8d"}),[0,-.014,.028],[.244,.016,.180]);
    shadow(root,3.2,1.05,.27).position.set(x,.013,2.53);
  }
  for (let i=0;i<3;i++) serviceTire(root,[3.11+i*.07,.146+i*.231,2.48+i*.07],true);
  serviceTire(root,[3.92,.41,2.46],false);
  safetyCone(root,[2.7,0,3.1],1.24);
  safetyCone(root,[-3.52,0,3.26],.94);
  const bins = group(root,[-4.25,0,2.7]);
  for (const x of [-.18,.22]) {
    cylinder(bins,"#807c78",[x,.36,0],.20,.172,.72,14);
    cylinder(bins,"#b39d89",[x,.71,0],.207,.199,.047,14);
    cylinder(bins,"#746d76",[x,.45,0],.203,.203,.028,16);
  }
  return root;
}

function yardTree(parent: T.Object3D, pos: Point, size: number, seed: number) {
  const root = group(parent,pos);
  root.scale.setScalar(size);
  const trunk = material("#7c665e");
  const base = new T.Mesh(new T.CylinderGeometry(.077,.133,2.87,11),trunk);
  base.position.y = 1.41;
  base.rotation.z = Math.sin(seed)*.105;
  root.add(base);
  const leaves = ["#73876c","#879672","#9ca17a","#c1a981"];
  for (let i=0;i<14;i++) {
    const angle=i*2.399+seed;
    const reach=.35+.46*(i%4)/3;
    const x=Math.sin(angle)*reach, z=Math.cos(angle)*reach;
    const y=2.12+(i%6)*.248;
    if (i%3===0) {
      const branch = new T.Mesh(new T.CylinderGeometry(.025,.04,.71,8),trunk);
      branch.position.set(x*.48,y-.39,z*.51);
      branch.rotation.z = -x;
      root.add(branch);
    }
    const sphere = new T.Mesh(new T.IcosahedronGeometry(1,1),material(leaves[i%leaves.length]));
    sphere.position.set(x,y,z);
    sphere.rotation.set(angle*.38,angle,angle*.15);
    sphere.scale.set(.54+i%3*.10,.46+i%5*.052,.52+i%4*.057);
    root.add(sphere);
  }
  const contact = shadow(root,3.33,2.2,.31);
  contact.position.x = .62;
}

function shrub(parent: T.Object3D, x: number, z: number, size: number) {
  const root = group(parent, [x, 0, z]);
  const foliage = [material("#677b62"), material("#809365"), material("#a3a373")];
  for (let i = 0; i < 8; i++) {
    const ball = new T.Mesh(new T.IcosahedronGeometry(1, 1), foliage[i % 3]);
    ball.position.set(Math.sin(i * 2.4) * size * .54, size * (.28 + .065 * i), Math.cos(i * 2.4) * size * .39);
    ball.scale.set(size * .51, size * (.36 + i % 3 * .08), size * .51);
    root.add(ball);
  }
  shadow(root, size * 3.2, size * 2, .39);
}

export function yard(parent: T.Object3D) {
  const root = group(parent);
  const dirt = new T.Mesh(new T.PlaneGeometry(180, 155), material("#edd6b4", rep(grassHD(), 68, 58)));
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.y = -.036;
  root.add(dirt);
  const lot = new T.Mesh(new T.PlaneGeometry(32, 18), material("#d6c5be", rep(roadTexture(), 8, 5)));
  lot.rotation.x = -Math.PI / 2;
  root.add(lot);
  const paint = material("#e8be84");
  for (let i = -5; i < 6; i++) {
    box(root, paint, [2.6 * i, .009, -4.45], [1.27, .006, .062]);
  }
  const seam = material("#7c6674");
  for (let i = -2; i <= 2; i++) {
    box(root, seam, [i * 6.8, .008, .18], [.025, .004, 17.4]);
  }
  for (const z of [-7.92, 8.68]) box(root, material("#bf9c89"), [0, .01, z], [31.7, .012, .14]);

  warehouse(root, [-5.4, 0, -10.8]);
  const curb = material("#b9a09a",stoneHD("dictionary-yard-concrete",["#c5b5a6","#aa9998","#d2bdac"]));
  box(root,curb,[-5.69,.067,-8.56],[10.72,.134,1.42]);
  for (let i=0;i<12;i++) box(root,material("#918087"),
    [-10.7+i*.92,.135,-8.55],[.019,.008,1.37]);
  for (const [x,z,scale] of [[-6.8,-5.9,1.38],[-3.1,-6.58,.98],[2.85,-3.60,.91],[5.28,-4.06,1.0],[8.76,4.97,1.38],[-7.1,4.9,1.03]]) {
    safetyCone(root,[x,0,z],scale);
  }
  const parking = material("#cdb88c");
  for (let i=0;i<8;i++) {
    box(root,parking,[-10 + i*2.6,.013,-6.77],[.060,.008,2.05]);
    box(root,curb,[-9.26 + i*2.6,.045,-7.51],[.92,.083,.26]);
  }
  const skid = material("#77656e");
  for (const sign of [-1,1]) for (const side of [-.72,.72]) {
    const mark = box(root,skid,[sign*3.2,.010,side],[1.66,.006,.135]);
    mark.rotation.y = sign*.051;
  }

  const fence = material("#ae8b74");
  for (let x = -17; x < 20; x += 1.35) {
    box(root, fence, [x, .63, -8.68], [.11, 1.26, .12]);
    for (const y of [.38, .80]) box(root, fence, [x + .66, y, -8.72], [1.31, .089, .10]);
  }
  for (const [i, coords] of [[-13, -7], [-11, -9], [-3.5, -8], [2.3, -8.7], [9.3, -6.2], [12, -8.7], [14, 6.8], [-13.8, 7.4]].entries()) {
    shrub(root, coords[0], coords[1], .57 + i % 3 * .39);
  }
  const distantTrees = [
    [-14,-12,1.36],[-10,-18,1.16],[-1.4,-12.2,1.21],[3.3,-15,1.48],
    [8.7,-13,1.45],[11,-11,1.26],[15,-11,1.54],[17,-21,1.72],
  ];
  distantTrees.forEach(([x,z,k],i) => yardTree(root,[x,0,z],k,44+i*13));
  const posts = material("#7c6868");
  for (const [x,z] of [[-16,-10.0],[1.99,-10.8],[15.1,-13.2]]) {
    const pole = cylinder(root,"#8b746c",[x,2.61,z],.049,.079,5.23,10);
    pole.rotation.z = .018;
    box(root,posts,[x,4.75,z],[1.32,.087,.105]);
    for (const side of [-.48,.48]) cylinder(root,"#56545e",[x+side,4.868,z],.045,.056,.17,12);
  }
  for (const side of [-.48,.48]) {
    const points = [
      new T.Vector3(-16+side,4.95,-10), new T.Vector3(-7.0+side,4.28,-10.4),
      new T.Vector3(1.99+side,4.95,-10.8), new T.Vector3(8.0+side,4.40,-11.9),
      new T.Vector3(15.1+side,4.95,-13.2),
    ];
    const wire = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.012,6,false),posts);
    root.add(wire);
  }
  for (let i = 0; i < 10; i++) {
    const peak = new T.Mesh(new T.IcosahedronGeometry(1, 2), material(["#a58c91", "#ad9498", "#8f858e"][i % 3]));
    peak.position.set((i - 4.8) * 9.6, -.65, -25 - (i % 4) * 5);
    peak.scale.set(10 + i % 4 * 2, 4.1 + i % 3 * 2.55, 7.5);
    peak.rotation.z = Math.sin(i * 1.8) * .17;
    root.add(peak);
  }
  const sky = new T.Mesh(new T.SphereGeometry(90, 24, 14), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 vDir; void main(){vec3 n=normalize(vDir);float k=smoothstep(-0.05,.58,n.y);gl_FragColor=vec4(mix(vec3(.87,.66,.56),vec3(.40,.46,.63),k),1.);\n#include <colorspace_fragment>\n}",
  }));
  sky.renderOrder = -100;
  root.add(sky);
  for (let i = 0; i < 5; i++) {
    const cloud = new T.Mesh(new T.PlaneGeometry(24, 12),
      new T.MeshBasicMaterial({map: cloudHD(234 + i, CLOUD_GOLD), transparent:true, depthWrite:false, opacity:.68}));
    cloud.layers.set(NOINK);
    cloud.position.set(-39 + i * 19, 11 + i % 2 * 7, -40 - i % 2 * 8);
    root.add(cloud);
  }
  return root;
}

export function diagramStage(parent: T.Object3D) {
  const root = group(parent);
  const grid = ctex("dictionary-blueprint", 1024, 1024, (g) => {
    const grad = g.createRadialGradient(512, 450, 45, 512, 512, 721);
    grad.addColorStop(0, "#334b63");
    grad.addColorStop(1, "#172637");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i <= 1024; i += 32) {
      g.strokeStyle = i % 128 === 0 ? "#99c7d136" : "#99c7d119";
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i, 1024);
      g.moveTo(0, i); g.lineTo(1024, i);
      g.stroke();
    }
  });
  const material = new T.MeshBasicMaterial({map: grid});
  const back = new T.Mesh(new T.PlaneGeometry(9, 9), material);
  back.position.set(0, 1, -2.2);
  root.add(back);
  const ground = new T.Mesh(new T.PlaneGeometry(9, 9), material);
  ground.position.y = -.48;
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);
  return root;
}

export function backPorch(parent: T.Object3D) {
  const root = group(parent);
  const boards = new T.Mesh(new T.PlaneGeometry(12, 13),
    material("#ddba9a", rep(planksHD(), 3.4, 4.1)));
  boards.rotation.x = -Math.PI / 2;
  root.add(boards);

  const backdrop = ctex("dictionary-porch-sunset", 1024, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, "#7f8eb1");
    sky.addColorStop(.63, "#e4a793");
    sky.addColorStop(1, "#f1c19b");
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = "#ffe1a8";
    g.beginPath(); g.arc(822, 286, 51, 0, Math.PI * 2); g.fill();
    for (const [i, color] of ["#b895a0", "#9c8f99", "#7e8690"].entries()) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, 388 + i * 25);
      for (let x = 0; x < 1024; x += 114) {
        const y = 361 + i * 29 + 40 * Math.sin((x / 155) + i);
        g.quadraticCurveTo(x + 63, y - 28, x + 114, y);
      }
      g.lineTo(1030, 512); g.lineTo(0, 512); g.closePath(); g.fill();
    }
  });
  const sky = new T.Mesh(new T.PlaneGeometry(76, 38), new T.MeshBasicMaterial({map: backdrop}));
  sky.position.set(0, 6.1, -24);
  sky.layers.set(NOINK);
  root.add(sky);
  const lawn = new T.Mesh(new T.PlaneGeometry(52, 31),
    material("#97947f", rep(grassHD(), 16, 11)));
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -.52, -14);
  root.add(lawn);

  const paintedWood = material("#9eaca5");
  const rail = material("#c0b5a0");
  for (const x of [-4.15, 4.15]) {
    box(root, paintedWood, [x, 1.74, -2.32], [.18, 3.56, .19]);
    box(root, rail, [x, 1.01, -2.27], [.25, .12, .27]);
  }
  box(root, rail, [0, 1.05, -2.34], [8.32, .10, .20]);
  box(root, paintedWood, [0, .22, -2.34], [8.32, .084, .10]);
  for (let i = -11; i <= 11; i++) {
    box(root, paintedWood, [i * .35, .62, -2.32], [.055, .77, .070]);
  }
  for (const x of [-4.1, 4.17]) {
    houseplant(root, [x * .73, .016, -1.86], 2.4);
    houseplant(root, [x, .016, .55], 1.35);
  }
  for (const [i, [x, z, size]] of [[-7, -7, 1.7], [-3.6, -7.8, 1.2], [1.7, -10.8, 1.1], [6.6, -7, 1.7]].entries()) {
    yardTree(root, [x, -.47, z], size, 50 + i * 17);
  }

  const lightString = new T.CatmullRomCurve3([
    new T.Vector3(-4.15, 3.39, -2.26), new T.Vector3(-2.4, 3.03, -2.18),
    new T.Vector3(0, 2.89, -2.14), new T.Vector3(2.4, 3.03, -2.18),
    new T.Vector3(4.15, 3.39, -2.26),
  ]);
  root.add(new T.Mesh(new T.TubeGeometry(lightString, 32, .013, 6, false), material("#564c5a")));
  const bulbMaterial = new T.MeshBasicMaterial({color: new T.Color("#ffd696").multiplyScalar(1.36)});
  for (let i = 1; i < 15; i++) {
    const p = lightString.getPoint(i / 15);
    cylinder(root, "#756159", [p.x, p.y - .056, p.z], .026, .023, .075, 9);
    const bulb = new T.Mesh(new T.SphereGeometry(.043, 12, 10), bulbMaterial);
    bulb.position.set(p.x, p.y - .124, p.z);
    bulb.scale.y = 1.36;
    root.add(bulb);
  }
  const gardenLamp = new T.PointLight("#ffcf88", 8.8, 7.5, 2);
  gardenLamp.position.set(.14, 2.68, -1.27);
  root.add(gardenLamp);
  return root;
}
