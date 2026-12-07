import * as T from "three";
import {addInstancedBallastStones, addInstancedGrass, placePbrModel, usePbrAssets, type PbrBundle} from "../../lib/pbr3d";
import {addLightShaft, rbox} from "../../lib/smooth3d";
import {StickActor} from "../../lib/stick2d";
import {type StickCharacterSpec} from "../../lib/stick2d/types";
import {MIRROR_REVEAL, PATCH_REVEAL, SUN_BREAK, type Location} from "./direction";
import {mountHeliostat} from "./heliostat";
import {addPaintedTreeline,placeMountainLayer} from "./mountains";
import {addTownWeather, streetSunlight, winterProgress} from "./town-weather";
import {makeCostBags} from "./gold-cargo";
import {applyHybridStyle} from "./styleTransform";

const DIR = "rjukan-sun-mirrors";
export const HDRI = "assets/pbr/hdri/citrus_orchard_puresky_1k.hdr";

export const ASSETS = {
  hdris: [HDRI],
  models: [
    "boulder_01", "shrub_01", "desk_lamp_arm_01", "tea_set_01", "binder_notebook",
    ...["pine_tree_01","tree_small_02"].map(id=>({id,path:`${DIR}/models/${id}-lod.gltf`})),
    ...["terrain", "heliostat", "house", "hall", "gondola", "helicopter", "pram"].map(id => ({
      id, path: `${DIR}/models/${id}.glb`,
    })),
  ],
  textures: [
    {id: "grass_ground", key: "ridge", repeat: [5.2, 4.1], tint: "#e3edeb", normalScale: 0.12},
    {id: "grass_ground", key: "valley", repeat: [36, 36], normalScale: 0.15},
    {id: "rock_boulder_cracked", key: "mountainRock", normalScale: 0.22},
    {id: "snow_field_aerial", key: "snow", repeat: [10, 12], tint: "#e5ecf6", normalScale: 0.14},
    {id: "bicolour_gravel", key: "gravel", repeat: [7, 9], tint: "#a6abb3", normalScale: 0.51},
    {id: "cobblestone_floor_03", key: "pavers", repeat: [21.7, 16.3], tint: "#d6e0e9", normalScale: 0.13},
    {id: "asphalt_04", key: "road", repeat: [10, 2.4], tint: "#b0b6c5", normalScale: 0.31},
    {id: "oak_wood_planks", key: "oak", repeat: [1.9, 1.9], tint: "#ba9b80", roughness: 0.91, normalScale: 0.17},
    {id: "clay_plaster", key: "plaster", repeat: [3.1, 1.5], tint: "#e0d3bb", roughness: .91, normalScale: .21},
    {id: "metal_plate", key: "steel", repeat: [1.4, 1.4], tint: "#c0cedb", metalness: 0.6, roughness: 0.53, normalScale: 0.17},
    {id: "metal_plate", key: "gold", repeat: [1, 1], tint: "#dca553", metalness: .72, roughness: .40, normalScale: .025},
  ],
} satisfies Parameters<typeof usePbrAssets>[0];

const actorSpecs = {
  artist: {seed: 33, outfit: {style: "sweater", primary: "#245878", secondary: "#d9a65f"},
    headgear: {hair: "tuft", hairColor: "#583323"}},
  worker: {seed: 33, outfit: {style: "overalls", primary: "#325674", secondary: "#d9a65f"},
    headgear: {hair: "tuft", hairColor: "#583323", hat: "hardhat", hatColor: "#e7aa34"}},
  rigging: {seed: 45, outfit: {style: "jumpsuit", primary: "#a34f36", secondary: "#e7ba67"},
    headgear: {hat: "hardhat", hatColor: "#e4b452"}},
  neighbor: {seed: 21, build: "stout", outfit: {style: "sweater", primary: "#873d42", secondary: "#ead0a0"},
    headgear: {hair: "parted", hairColor: "#483947", hat: "beanie", hatColor: "#794448"}, mustache: "bushy"},
  child: {seed: 13, build: "kid", outfit: {style: "hoodie", primary: "#c98629", secondary: "#ffe0a3"},
    headgear: {hair: "bob", hairColor: "#674329", hat: "beanie", hatColor: "#db9939", accessories: ["aviators"]}},
} satisfies Record<string, StickCharacterSpec>;

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
function fade(t: number, a: number, b: number) { return T.MathUtils.smoothstep(t, a, b); }

/** Keep each planted foot stationary as the walk advances along a straight path. */
function walkFeet(x: number, y: number, z: number, distance: number, ax: number, az: number, stride = .91) {
  return [-1, 1].map(side => {
    const phase = (distance / stride + (side === 1 ? .5 : 0)) % 1;
    const lift = phase <= .62 ? 0 : Math.sin(Math.PI * (phase - .62) / .38) * .15;
    const rel = phase <= .62 ? (.31 - phase)*stride : T.MathUtils.lerp(-.31,.31,fade(phase,.62,1))*stride;
    const ankle: [number,number,number] = [x + ax*rel - az*side*.13,y+.045+lift,z + az*rel + ax*side*.13];
    const toe: [number,number,number] = [ankle[0]+ax*.135,ankle[1]-.028,ankle[2]+az*.135];
    return {ankle,toe};
  });
}

function addMesh(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function plane(parent: T.Object3D, material: T.Material, w: number, d: number, x = 0, y = 0, z = 0) {
  const m = addMesh(parent, new T.PlaneGeometry(w, d), material, x, y, z);
  m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
  return m;
}

function tiled(material: T.MeshStandardMaterial, x: number, y: number) {
  const copy = material.clone();
  for (const slot of ["map", "normalMap", "roughnessMap"] as const) {
    const tex = copy[slot]?.clone();
    if (!tex) continue;
    tex.repeat.set(x, y);
    tex.needsUpdate = true;
    copy[slot] = tex;
  }
  return copy;
}

const paintedMaterials = new WeakMap<PbrBundle, PbrBundle>();

function paintedSurfaces(assets: PbrBundle): PbrBundle {
  const cached = paintedMaterials.get(assets);
  if (cached) return cached;
  const materials = {...assets.materials};
  const surfaces = [
    {key: "ridge", color: "#879b69", opacity: .48, blur: 2.2},
    {key: "snow", color: "#d7e8f1", opacity: .67, blur: 2.7},
    {key: "pavers", color: "#7e8b9e", opacity: .55, blur: 1.5},
    {key: "oak", color: "#b28b6d", opacity: .29, blur: 1.3},
    {key: "gold", color: "#ded8c8", opacity: .94, blur: 2.2},
  ];
  for (const {key, color, opacity, blur} of surfaces) {
    const mat = materials[key].clone();
    const map = mat.map;
    if (!map || !(map.image instanceof HTMLImageElement)) continue;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const ctx = canvas.getContext("2d")!;
    ctx.filter = `blur(${blur}px) saturate(65%)`;
    ctx.drawImage(map.image, -4, -4, canvas.width + 8, canvas.height + 8);
    ctx.filter = "none";
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const painted = map.clone();
    painted.source = new T.Source(canvas);
    painted.needsUpdate = true;
    mat.map = painted;
    materials[key] = mat;
  }
  const bundle = {...assets, materials};
  paintedMaterials.set(assets, bundle);
  return bundle;
}

function rod(parent: T.Object3D, a: T.Vector3, b: T.Vector3, radius: number, material: T.Material) {
  const d = b.clone().sub(a);
  const p = a.clone().lerp(b, .5);
  const m = addMesh(parent, new T.CylinderGeometry(radius, radius, d.length(), 12), material, p.x, p.y, p.z);
  m.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
  return m;
}

function cableMesh(parent: T.Object3D, material: T.Material) {
  return addMesh(parent, new T.CylinderGeometry(.015, .015, 1, 10), material);
}

function pullCable(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
  const d = b.clone().sub(a);
  mesh.position.copy(a).lerp(b, .5);
  mesh.scale.y = d.length();
  mesh.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
}

function tint(seed: number) {
  return ["#dfdcce", "#c8cbc2", "#c8abad", "#a4b5cb", "#c0c9c8", "#d2c7b7"][seed % 6];
}

function spruce(assets: PbrBundle, root: T.Group, x: number, y: number, z: number, height: number, seed: number) {
  placePbrModel(root, assets.models, "pine_tree_01", {at: [x, y, z], height, rotY: seed * 1.72, castShadow: false,
    tint: ["#d0d9a4", "#9dbd8e", "#7faaa5"][seed % 3]});
}

function rock(assets: PbrBundle, root: T.Group, x: number, y: number, z: number, height: number, seed: number) {
  placePbrModel(root, assets.models, "boulder_01", {at: [x, y, z], height, rotY: seed * 1.4, rotX: (seed % 3) * 0.14,
    tint: ["#758195", "#92897a", "#9ba8b4"][seed % 3]});
}

/** The view back across the valley, captured from the mirror farm into a reflection map. */
export function buildReflectionLandscape(bundle: PbrBundle) {
  const assets = paintedSurfaces(bundle);
  const root = new T.Group();
  placeMountainLayer(assets,root,{at:[36,-32,82],yaw:.28,size:[.69,.72,.69],slopeStart:37,snowline:60,distanceTint:"#c5d7ca"});
  placeMountainLayer(assets,root,{at:[-45,-51,172],yaw:-.3,size:[.92,.98,.92],slopeStart:81,snowline:55,distanceTint:"#b5cce3"});
  plane(root, assets.materials.ridge, 55, 58, 0, -.15, 8);
  for (const [i,x,z,height] of [[0,-4.6,8.7,6.2],[1,-2.9,13.2,7.8],[2,3.0,9.8,6.1],
    [3,4.7,13.7,8.5],[4,7.7,17.9,6.4],[5,-9.65,20.8,8.3],[6,1.06,24.2,6.05]]) {
    spruce(assets, root, x, -.15, z, height, i);
  }
  for (let i = 0; i < 26; i++) {
    const x = (i * 5.16) % 46 - 23;
    spruce(assets, root, x, -.20, 18 + (i % 5) * 3.1, 3.45 + (i % 6) * .64, i);
  }
  rock(assets, root, -2.72, -.14, 6.1, 1.3, 1);
  rock(assets, root, 5.12, -.14, 10.87, 1.72, 0);
  const fill = new T.HemisphereLight("#c2dcf4", "#778962", .92);
  const key = new T.DirectionalLight("#ffdaa9", 2.6);
  key.position.set(15, 12, -11);
  root.add(fill, key);
  return root;
}

function ridgeHeight(x:number,z:number) {
  const edge=Math.max(0,Math.abs(x)-11)*.88+Math.max(0,-z-5)*1.30+Math.max(0,z-12)*.65;
  const shoulder=fade(Math.abs(x),2.2,7.4)*fade(z,1.3,6.5);
  const bank=shoulder*(.72+.52*Math.sin(x*.43+z*.20));
  return -.02+bank-edge+Math.sin(x*1.46+z*1.22)*.05;
}

function animateHelicopterRotor(helicopter:T.Group) {
  const hull=helicopter.getObjectByName("Mesh");
  if(!(hull instanceof T.Mesh) || !hull.geometry.index) return null;
  const geometry=hull.geometry as T.BufferGeometry;
  const positions=geometry.attributes.position;
  const index=geometry.index!;
  const fuselage:number[]=[];
  const blades:number[]=[];
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i), b=index.getX(i+1), c=index.getX(i+2);
    // The Mint helicopter has a single mesh. The main rotor sits above the top of the mast.
    const upper=Math.min(positions.getY(a),positions.getY(b),positions.getY(c))>.456;
    (upper?blades:fuselage).push(a,b,c);
  }
  hull.geometry=geometry.clone().setIndex(fuselage);
  const pivot=.163;
  const bladeGeometry=geometry.clone().setIndex(blades);
  bladeGeometry.translate(0,0,-pivot);
  const rotor=new T.Mesh(bladeGeometry,hull.material);
  rotor.position.z=pivot;
  hull.add(rotor);
  return rotor;
}

function makeRidge(assets: PbrBundle, root: T.Group, reflection?: T.Texture, winterReflection?: T.Texture) {
  placeMountainLayer(assets,root,{at:[93,-53,-94],yaw:Math.PI+.08,size:[.73,.80,.73],slopeStart:41,forest:1850,
    snowline:64,distanceTint:"#bdccad"});
  placeMountainLayer(assets,root,{at:[-73,-57,-192],yaw:2.74,size:[.90,1.13,.90],slopeStart:89,
    snowline:54,distanceTint:"#aac4dd"});
  const site = new T.PlaneGeometry(54, 42, 55, 44);
  site.rotateX(-Math.PI / 2);
  const pos = site.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const stone = new T.Color("#8b9667");
  const frost = new T.Color("#e1e7dc");
  const tintColor = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const edge = Math.max(0, Math.abs(x) - 11) * .88 + Math.max(0, -z - 5) * 1.30 + Math.max(0,z-12)*.65;
    pos.setY(i,ridgeHeight(x,z));
    const drift = Math.sin(x * .28 + Math.cos(z * .32)) + Math.sin(z * .45 - x * .18) * .52;
    const dusting = fade(drift + Math.min(edge * .09, .38), -.56, .74);
    tintColor.copy(stone).lerp(frost, dusting).toArray(colors, i * 3);
  }
  site.computeVertexNormals();
  site.setAttribute("color", new T.BufferAttribute(colors, 3));
  const ridge = assets.materials.ridge.clone();
  ridge.vertexColors = true;
  addMesh(root, site, ridge);
  addInstancedGrass(root, {count:135, xRange:[-10,10], zRange:[-4.5,3], yAt:()=>.02,
    exclude:(x,z) => Math.abs(x)<3.5 && z>-.85, scaleRange:[.37,.83],seed:455});
  addInstancedBallastStones(root,{count:46,xRange:[-9,9],zHalfWidth:3.2,yBase:.028,seed:23});

  const mirrors = [
    mountHeliostat(assets, root, -5.10, -1.8, .07, reflection, winterReflection),
    mountHeliostat(assets, root, .25, 0, .04, reflection, winterReflection),
    mountHeliostat(assets, root, 5.39, -1.46, .015, reflection, winterReflection),
  ];
  for (const [i, x, y, z, height] of [[0,-4.1,.14,5.4,1.22],[1,3.33,ridgeHeight(3.33,6.4),6.4,.87],
    [2,-7.9,.35,7.2,1.65],[3,9.3,ridgeHeight(9.3,6.1),6.1,1.45],[4,-6.9,.1,2.1,.72],[5,9.1,.08,2.8,.89]]) {
    rock(assets, root, x, y, z, height, i);
    placePbrModel(root, assets.models, "shrub_01", {at: [x + .58, y, z - .53], height: .48 + .1 * (i % 3),
      rotY: i * 1.47, tint: i % 2 ? "#b8c58c" : "#a6bea0"});
  }

  for (let i = 0; i < 24; i++) {
    const x = Math.sin(i * 5.41) * 19, z = -3.35 - (i % 5) * 1.1;
    if (Math.abs(x) > 10 || z < -5.3) rock(assets, root, x, Math.min(0, -z * -.15 + .6), z, .27 + (i % 5) * .25, i);
  }
  for (let i = 0; i < 29; i++) {
    const x = (i * 2.93) % 40 - 20;
    const z = -7.1 - (i % 6) * 1.77;
    const y = -Math.max(0, Math.abs(x) - 11) * .88 - Math.max(0, -z - 5) * 1.30;
    spruce(assets, root, x, y, z, 2.6 + (i % 5) * 1.03, i);
  }
  spruce(assets, root, -9.6, -.06, -3.6, 6.8, 37);
  spruce(assets, root, -10.32, -.08, -4.1, 5.0, 39);
  spruce(assets, root, 9.8, -.03, -3.8, 6.1, 42);
  const flight=(t:number,out:T.Vector3)=>out.set(16.9-6.15*t,10.72+.24*t,-2.1+.32*t);
  const helicopter=placePbrModel(root,assets.models,"helicopter",{
    width:6.35,ground:false,rotY:Math.atan2(-6.15,.32),castShadow:false,
  });
  const rotor=animateHelicopterRotor(helicopter);
  // Subtle translucent spinning main-rotor motion blur disc so the chopper reads cleanly at 30fps
  if (rotor) {
    const disc = new T.Mesh(
      new T.RingGeometry(0.18, 1.38, 28),
      new T.MeshBasicMaterial({color: "#2a333d", transparent: true, opacity: 0.18, side: T.DoubleSide, depthWrite: false}),
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.56;
    disc.layers.set(3);
    rotor.add(disc);
  }
  const cargoLines=[0,1,2,3].map(()=>cableMesh(root,assets.materials.steel));
  // Detailed bolted steel-and-timber heliostat rigging crate instead of a plain black bar
  const cargo = new T.Group();
  const crateWood = assets.materials.oak.clone();
  crateWood.color.set("#b5814b");
  const crateSteel = assets.materials.steel.clone();
  crateSteel.color.set("#4e5f6e");
  const crateGold = assets.materials.gold.clone();
  crateGold.color.set("#e8b64c");
  rbox(cargo, [1.85, .26, .96], [0, 0, 0], crateWood, .035);
  rbox(cargo, [1.92, .10, 1.02], [0, -.12, 0], crateSteel, .02);
  rbox(cargo, [1.92, .10, 1.02], [0, .12, 0], crateSteel, .02);
  for (const cx of [-.78, 0, .78]) rbox(cargo, [.11, .34, 1.04], [cx, 0, 0], crateSteel, .015);
  rbox(cargo, [1.45, .14, .68], [0, .20, 0], crateGold, .025);
  root.add(cargo);
  const artist = new StickActor(actorSpecs.worker, {scale: 1.14});
  const crew = new StickActor(actorSpecs.rigging, {scale: 1.07});
  root.add(artist.root, crew.root);

  return (cam: T.PerspectiveCamera, t: number) => {
    const seating = fade(t, .06, 1.68);
    const returnToRidge = t > 25;
    const lowering = returnToRidge ? 0 : 1 - seating;
    mirrors.forEach(({tilt, reflection, shaderState}, i) => {
      tilt.rotation.x = -.10 + .02 * i + (i === 1 ? .13 * lowering : 0)
        + fade(t, MIRROR_REVEAL, 46.12) * .08;
      const peak = 45.78 + i * .16;
      const catchStart = MIRROR_REVEAL + .08 + i * .15;
      const sunCatch = returnToRidge ? fade(t, catchStart, catchStart + .55) : 0;
      const sweep = returnToRidge ? T.MathUtils.lerp(.20, 1.32, fade(t, catchStart, catchStart + .88)) : -1;
      shaderState.winterMix.value = returnToRidge ? 1 : 0;
      shaderState.sunCatch.value = sunCatch;
      shaderState.sunSweep.value = sweep;
      reflection.emissiveIntensity = returnToRidge
        ? 1.45 * sunCatch + 2.8 * Math.exp(-Math.pow((t - peak) / .22, 2))
        : 0;
    });
    helicopter.visible=cargo.visible=!returnToRidge;
    if(!returnToRidge) {
      flight(t,helicopter.position);
      helicopter.rotation.z=-.043+.017*Math.sin(t*3.7);
      if(rotor) rotor.rotation.y=-28*t;
      cargo.position.copy(helicopter.position).add(v(.45,-3.16,.12));
      cargo.rotation.z=.037*Math.sin(t*3.3);
    }
    const slingCorners: [number, number][] = [[-.82,-.42],[.82,-.42],[-.82,.42],[.82,.42]];
    cargoLines.forEach((line,i)=>{
      line.visible=!returnToRidge;
      if(line.visible) {
        const [cx, cz] = slingCorners[i];
        pullCable(line,helicopter.position.clone().add(v(0,-1.52,0)),
          cargo.position.clone().add(v(cx,.18,cz)));
      }
    });
    artist.root.visible = crew.root.visible = !returnToRidge;
    const rim = mirrors[1].tilt.localToWorld(v(-1.255, -1.72, .229));
    artist.pose(cam, {at: [-1.63, .03, 2.12], t, facing: 1, expr: "determined", leftArm: "hip",
      reachWorld: {side: 1, target: rim.toArray(), amount: .96, lockTip: true}});
    crew.pose(cam, {at: [2.0, .03, 2.11], t, facing: -1, expr: "determined", rightArm: "rest",
      reachWorld: {side: -1, target: [1.71, 1.02, 1.48], amount: .93}});
  };
}

function makeCabin(assets: PbrBundle, root: T.Group) {
  const hanger = new T.Group();
  const cabin = placePbrModel(hanger, assets.models, "gondola", {
    at: [0,-4.3,0], height: 4.3, rotY: Math.PI/2, castShadow: false,
  });
  cabin.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materials) if (mat.name === "glass_tint") {
      mat.alphaTest = 0;
      mat.depthWrite = false;
    }
  });
  root.add(hanger);
  return hanger;
}

function hillsideHeight(x:number,z:number) {
  const rise=fade(-x,64,126);
  const shoulders=.80+.18*Math.sin(z*.045+x*.03)+.13*Math.cos(z*.091-x*.047);
  const folds=.74*Math.sin(x*.199+z*.138)+.29*Math.cos(x*.40-z*.28);
  const crown=15*fade(-x,76,104)*(1-fade(-x,131,164))*(1-fade(z,-12,2))*fade(z,-50,-32);
  return -.60+rise*(48*shoulders+folds*3.5)+crown;
}

function makeHillside(assets:PbrBundle,root:T.Group) {
  const slope=new T.PlaneGeometry(148,178,66,66);
  slope.rotateX(-Math.PI/2);
  slope.translate(-130,0,-24);
  const terrain=slope.attributes.position;
  const colors=new Float32Array(terrain.count*3);
  const meadow=new T.Color("#9ea96d"), woodland=new T.Color("#607a53");
  const wash=new T.Color();
  const treeline:number[]=[];
  for(let i=0;i<terrain.count;i++) {
    const x=terrain.getX(i), z=terrain.getZ(i);
    terrain.setY(i,hillsideHeight(x,z));
    const grove=Math.sin(x*.14+Math.cos(z*.15))*.56+Math.cos(z*.17-x*.096)*.44;
    wash.copy(meadow).lerp(woodland,fade(grove,-.62,.76)).toArray(colors,i*3);
    if(x<-70 && x>-160 && z<-14 && grove>-.17) treeline.push(i);
  }
  slope.computeVertexNormals();
  slope.setAttribute("color",new T.BufferAttribute(colors,3));
  const ground=tiled(assets.materials.valley,22,29);
  ground.vertexColors=true;
  const hill=addMesh(root,slope,ground);
  hill.castShadow=false;
  addPaintedTreeline(hill,treeline,1600);
  for(let i=0;i<48;i++) {
    const x=-73-(i*7.17)%70, z=-12.5-(i*4.29)%53;
    spruce(assets,root,x,hillsideHeight(x,z),z,3.8+(i*1.71)%5.4,i);
  }
  for (const [x,z,height] of [[-102,7.8,9.8],[-96,5.0,7.2],[-91.5,9.2,8.2],[-84.4,6.0,7.2],
    [-77.5,15.8,6.5],[-67.6,15.2,5.8],[-59.7,17.8,6.0]]) {
    spruce(assets,root,x,hillsideHeight(x,z),z,height,Math.round(-x));
  }
}

function makeValleyFloor(root:T.Group, yard:T.MeshStandardMaterial) {
  const geometry=new T.PlaneGeometry(420,258,100,64);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(-9,0,-26);
  const points=geometry.attributes.position;
  const colors=new Float32Array(points.count*3);
  const grass=new T.Color("#d5dbaf"), trees=new T.Color("#78967b"), shade=new T.Color();
  const treeline:number[]=[];
  for (let i=0;i<points.count;i++) {
    const x=points.getX(i), z=points.getZ(i);
    const north=fade(-z,43,110);
    const east=fade(x,49,137);
    const bank=Math.max(north,east);
    const fold=.55+.30*Math.sin(x*.059-z*.087)+.15*Math.cos(z*.16+x*.074);
    points.setY(i,-.019+bank*(7.2+fold*20.6));
    shade.copy(grass).lerp(trees,bank*(.54+.46*fold)).toArray(colors,i*3);
    if(x>-67 && x<141 && z>-125 && z<46 && bank>.21 && fold>.30) treeline.push(i);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute("color",new T.BufferAttribute(colors,3));
  yard.vertexColors=true;
  const floor=addMesh(root,geometry,yard);
  floor.castShadow=false;
  addPaintedTreeline(floor,treeline,1130);
}

function cableHeight(x:number) {
  const distance=Math.max(0,9-x);
  const climb=.20*Math.max(0,-x-55)*fade(-x,55,69);
  const approach=1.72*fade(-x,45,54)*(1-fade(-x,55,69));
  return 4.19 + .068*distance + .00148*distance*distance + climb - approach;
}

function cableDepth(x:number) {
  return .23+2.3*fade(9-x,0,58);
}

function makeUphillCar(assets:PbrBundle,root:T.Group) {
  const curve=new T.CatmullRomCurve3(Array.from({length:33},(_,i)=>{
    const x=-151+i*5;
    return v(x,cableHeight(x),cableDepth(x));
  }));
  const cable=assets.materials.steel.clone();
  cable.color.set("#536068");
  cable.roughness=.78;
  cable.metalness=.25;
  for (const offset of [-.085,.085]) {
    const wire=addMesh(root,new T.TubeGeometry(curve,96,.029,7,false),cable);
    wire.position.z=offset;
    wire.castShadow=false;
  }
  const cabin=makeCabin(assets,root);
  cabin.rotation.y=Math.PI;
  const rider=new StickActor(actorSpecs.artist,{scale:.86});
  const companion=new StickActor({seed:31,outfit:{style:"hoodie",primary:"#985166",secondary:"#e2bf88"},
    headgear:{hair:"bob",hat:"beanie",hatColor:"#586878"}},{scale:.79});
  root.add(rider.root,companion.root);
  return (cam:T.PerspectiveCamera,t:number)=>{
    cabin.visible=rider.root.visible=companion.root.visible=t<19.28;
    if(!cabin.visible) return;
    const x=-55-(t-2.88)*5.55, y=cableHeight(x), z=cableDepth(x);
    cabin.position.set(x,y,z);
    cabin.rotation.x=Math.sin(t*2.7)*.026;
    rider.pose(cam,{t,at:[x-.53,y-3.87,z+.22],mode:"sit",facing:1,expr:t>3.74?"smile":"deadpan",look:.72});
    companion.pose(cam,{t,at:[x+.45,y-3.87,z+.13],mode:"sit",facing:-1,expr:t>3.74?"happy":"deadpan",look:.84});
  };
}

function shopSign(root: T.Group, assets: PbrBundle, text: string, x: number, y: number, z: number, color: string, width = 2.85) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = "#ecd2a0";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 492, 92);
  ctx.fillStyle = "#fff1cc";
  ctx.font = "bold 55px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 58, 470);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const h = width * 112 / 512;
  rbox(root, [width + .10, h + .09, .12], [x,y,z], assets.materials.oak, .025);
  addMesh(root, new T.PlaneGeometry(width,h), new T.MeshStandardMaterial({map, roughness:.82}), x,y,z+.065);
}

function bakeryAwning(root:T.Group,assets:PbrBundle) {
  const geometry=new T.PlaneGeometry(2.50,1,44,14);
  const positions=geometry.attributes.position;
  const colors=new Float32Array(positions.count*3);
  const red=new T.Color("#972e37"), cream=new T.Color("#f3d6a9");
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i);
    const u=x/2.50+.5, depth=.5-positions.getY(i);
    const valance=fade(depth,.84,1)*(.17+.040*Math.cos(u*Math.PI*10));
    positions.setXYZ(i,x,-.35*depth+.10*Math.sin(depth*Math.PI)-valance,.91*Math.min(depth/.84,1));
    (Math.floor(u*10)%2===0?red:cream).toArray(colors,i*3);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute("color",new T.BufferAttribute(colors,3));
  const fabric=assets.materials.plaster.clone();
  fabric.color.set("#ffffff");
  fabric.vertexColors=true;
  fabric.side=T.DoubleSide;
  fabric.normalScale.set(.09,.09);
  addMesh(root,geometry,fabric,-30.4,2.53,3.46);
}

function makeTown(assets: PbrBundle, root: T.Group, streetDetail = false) {
  placeMountainLayer(assets,root,{at:[-6,-8,-29],yaw:.09,size:[1.05,.75,1.02],slopeStart:50,forest:streetDetail?4800:1000,
    snowline:65,distanceTint:"#bad3bf"});
  placeMountainLayer(assets,root,{at:[146,-56,-163],yaw:3.08,size:[.87,1.49,.81],slopeStart:102,snowline:60,distanceTint:"#b6cde4"});
  const yard=streetDetail?tiled(assets.materials.ridge,49,26):assets.materials.snow;
  if(streetDetail) makeValleyFloor(root,yard);
  else plane(root,yard,148,87,-13,-.013,-6);
  plane(root, assets.materials.pavers, 35, 27, 0, .014, -2.35);
  plane(root,tiled(assets.materials.road,streetDetail?21:20,1),streetDetail?126:115,5.0,0,.015,-18.2);
  const hall=placePbrModel(root, assets.models, "hall", {at: [0,0,-25.5], height: 14.8, tint:"#d5d0c5"});
  if(streetDetail) hall.traverse(part=>{
    if (!(part instanceof T.Mesh)) return;
    for (const mat of Array.isArray(part.material)?part.material:[part.material]) {
      if (mat instanceof T.MeshStandardMaterial && mat.name==="clock_face") mat.emissiveIntensity=.06;
    }
  });
  const finishes = ["#cf9a90", "#9dcec5", "#b2a9bf", "#d3b387", "#aacaaf", "#c6a7a0"];
  for (const [i, x, z, angle] of [[0,-21.5,-13,.12],[1,17.5,-14,-.17],[2,-23,-5,.25],[3,22.5,-7,-1.17],
    [4,-35,-16,.1],[5,29,-18,-.23],[6,-14.5,-32,.24],[7,14,-30,-.31],[8,-36,-27,.36],[9,35,-28,.04]]) {
    const house = placePbrModel(root, assets.models, "house", {at:[x,0,z], height: 8.2 + (i * 1.13) % 2.8,
      tint: finishes[i % finishes.length], rotY: angle});
    house.scale.x *= [1.12, .90, 1.0, 1.19][i % 4];
  }
  for (const [i, x, z] of [[0,-10.5,-13.4],[1,11.8,-11.9],[2,-13.0,3.15],[3,23.0,6.5],[4,24.8,-5.2],
    [5,-17.6,-10.8],[6,-27.1,-28],[7,20.1,-22]]) spruce(assets, root, x, 0, z, 3.6 + (i % 4) * .71, i);
  for (let i = 0; i < 16; ++i) spruce(assets, root, (i - 8) * 5.1, 0, -37 - (i % 4) * 1.5, 3.5 + (i % 4) * .7, i);
  if (!streetDetail) return yard;
  makeHillside(assets,root);
  plane(root,tiled(assets.materials.road,1.1,6.4),4.6,34,-61.6,.016,-4);
  plane(root,tiled(assets.materials.road,1.1,6.4),4.1,22,-42.8,.016,-5.1);
  for (const [i,x,z] of [[0,-70,-13],[1,-66,-23],[2,-52,-13],[3,-49,-23],[4,-36,-9],
    [5,-64,19],[6,-52,18],[7,-43,21],[8,-69,-33],[9,-57,-34]]) {
    placePbrModel(root,assets.models,"house",{at:[x,Math.max(0,hillsideHeight(x,z)),z],
      height:4.7+(i*1.31)%2.6,rotY:(i%4-1.4)*.16,tint:tint(i),castShadow:false});
  }
  for(let i=0;i<34;i++) {
    const x=-73+(i*12.781)%58,z=-40+(i*7.823)%60;
    if((z>3&&z<14)||Math.abs(z+18)<3.2||Math.abs(z+.7)<4.4) continue;
    spruce(assets,root,x,Math.max(0,hillsideHeight(x,z)),z,2.7+(i*.83)%3.2,i);
  }

  for (const [i,x,z,height] of [[0,-49,-36,6.4],[1,-40,-38,7.1],[2,-22,-44,5.9],[3,-13.5,-46,6.2],
    [4,10.4,-47,6.6],[5,19.7,-42,5.6],[6,31.8,-38,7.2],[7,45,-36,6.2]]) {
    placePbrModel(root,assets.models,"house",{at:[x,.04,z],height,rotY:(i%3-1)*.22,tint:tint(i),castShadow:false});
  }

  // One street grid carries the stroller move, the station arrival, and the crowd's return to the same square.
  plane(root, tiled(assets.materials.road, 12, 1.15), 55.6, 6.9, -45.25, .013, 8.70);
  plane(root, tiled(assets.materials.pavers, 27, 1.28), 55.5, 2.45, -45.25, .023, 4.74);
  plane(root, tiled(assets.materials.pavers, 27, 1.30), 55.5, 2.6, -45.25, .023, 13.45);
  plane(root, tiled(assets.materials.road, 1.6, 14), 6.0, 42.0, 6.5, .013, 32.15);
  plane(root, tiled(assets.materials.pavers, 1.25, 12), 2.2, 42.0, 10.63, .018, 32.15);
  plane(root, tiled(assets.materials.pavers, 1.25, 12), 2.2, 42.0, 2.35, .018, 32.15);
  plane(root, tiled(assets.materials.road, 8, 1.1), 28.5, 6.6, 31.7, .012, 7.8);

  const houses = [
    [-59,-.25,6.1,.04,"#d1b2a3"],[-49.8,-.8,7.2,-.08,"#d5a99d"],[-39.3,-.45,7.6,.05,"#adc7bd"],
    [-30.4,-.1,7.6,0,"#e4ac8b"],[-21.7,-.85,6.0,0,"#90bfc2"],[-37.2,19.8,6.8,Math.PI,"#d2c5b4"],
    [-26.6,20.0,7.9,Math.PI,"#bcaa9b"],[-16.93,20.3,8.0,Math.PI,"#b6c6da"],
    [-7.4,21.0,6.2,Math.PI,"#dfc1a3"],[.6,21.4,6.3,1.74,"#a9bca9"],
    [14.5,22.6,7.7,-1.57,"#d0ada5"],[24.3,17.8,8.8,-1.84,"#b4c6d4"],
    [32.5,14.2,6.4,Math.PI,"#d6b58f"],[40,16.2,7.6,Math.PI,"#dec8b3"],
  ] as const;
  for (const [x,z,height,rotY,color] of houses) {
    placePbrModel(root, assets.models, "house", {at:[x,0,z], height, tint:color, rotY});
  }
  shopSign(root, assets, "BAKERI", -30.4, 2.78, 3.51, "#54342e");
  bakeryAwning(root,assets);
  shopSign(root, assets, "POST", -21.7, 2.54, 1.99, "#334f5c", 2.08);
  shopSign(root, assets, "STASJON", 21.4, 3.10, -.44, "#284b44", 2.48);

  const iron = assets.materials.steel.clone();
  iron.color.set("#405159");
  const amber = new T.MeshStandardMaterial({color:"#ffdfac", emissive:"#ffb968", emissiveIntensity:.8, roughness:.28});
  for (const [i,x,z] of [[0,-33,5.75],[1,-24.4,14.4],[2,-17.95,4.1],[3,-14.1,13.3],
    [4,-10.55,-10.1],[5,8.7,-9.9],[6,9.8,10.8],[7,17.0,8.4],[8,4.98,18.3],[9,25.2,11.0]]) {
    rod(root, v(x,.028,z),v(x,2.98,z),.061,iron);
    rod(root, v(x,.02,z),v(x,.25,z),.131,iron);
    rbox(root,[.24,.34,.24],[x,3.08,z],amber,.021);
    rbox(root,[.33,.085,.33],[x,3.30,z],iron,.016);
    rbox(root,[.29,.067,.29],[x,2.90,z],iron,.016);
    for (const dx of [-.119,.119]) for (const dz of [-.119,.119]) {
      rod(root,v(x+dx,2.93,z+dz),v(x+dx,3.275,z+dz),.018,iron);
    }
    if (i === 1 || i === 6) {
      const pool = new T.PointLight("#ffbc78", 8, 5.4, 2);
      pool.position.set(x,2.98,z);
      root.add(pool);
    }
  }
  const benchWood = assets.materials.oak.clone();
  benchWood.color.set("#aa7955");
  for (const [x,z] of [[-26.5,4.8],[-12.7,-8.7],[3.0,9.9],[14.85,-4.9],[10.15,13.9],[24.05,7.55]]) {
    for (const dx of [-.64,.64]) rbox(root,[.09,.46,.37],[x+dx,.238,z],iron,.012);
    for (const dz of [-.13,0,.13]) rbox(root,[1.61,.068,.104],[x,.47,z+dz],benchWood,.013);
    for (const y of [.68,.83]) rbox(root,[1.61,.092,.065],[x,y,z-.16],benchWood,.014);
  }
  for (const [i,x,z] of [[0,-34,3.5],[1,-26.8,3.95],[2,-18.8,5.1],[3,-15.4,11.4],
    [4,-9.8,-9.3],[5,9.2,-8.5],[6,17.4,6.1],[7,23.6,9.1],[8,11.95,13.8]]) {
    const curb = assets.materials.plaster;
    rbox(root,[.8,.44,.8],[x,.22,z],curb,.071);
    placePbrModel(root,assets.models,"shrub_01",{at:[x,.36,z],height:.48+(i%3)*.11,rotY:i*.74,
      tint:i%2 ? "#9dac84" : "#bdcab2",castShadow:false});
  }
  for (const [i,x,z,height] of [[0,-33.4,5.0,3.9],[1,-19,16.3,3.8],[2,-10.9,16.0,4.7],[3,14.10,13.6,5.2],
    [4,15.8,-5.4,4.4],[5,28.6,7.5,5.0]]) {
    placePbrModel(root,assets.models,"tree_small_02",{at:[x,0,z],height,rotY:i*.82,tint:i%2?"#c4a47c":"#d9a775",castShadow:false});
  }
  return yard;
}

function clockTexture(minute: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#e6dfc4";
  ctx.beginPath();ctx.arc(128,128,125,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle = "#584c3c";ctx.lineWidth = 4;ctx.stroke();
  ctx.strokeStyle = "#303135";
  for(let i=0;i<12;i++) {
    const a = Math.PI*2*i/12;
    ctx.lineWidth = i%3===0?6:3;
    ctx.beginPath();ctx.moveTo(128+Math.sin(a)*99,128-Math.cos(a)*99);
    ctx.lineTo(128+Math.sin(a)*111,128-Math.cos(a)*111);ctx.stroke();
  }
  ctx.lineCap="round";
  for(const [angle,length,width] of [[minute/60,90,6],[minute/720,68,10]]) {
    const a = Math.PI*2*angle;
    ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(128+Math.sin(a)*length,128-Math.cos(a)*length);ctx.stroke();
  }
  ctx.fillStyle="#303135";ctx.beginPath();ctx.arc(128,128,9,0,Math.PI*2);ctx.fill();
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function stageStreetAndStation(assets: PbrBundle, root: T.Group) {
  const pram = placePbrModel(root, assets.models, "pram", {height: .96,
    tint: "#e3bdad"});
  pram.traverse(part => { if (part.name === "old-pram_web" || part.name === "old-pram_hood") part.visible = false; });
  // Smooth stylized cream-pink pram canopy replacing the torn vintage hood mesh
  const canopy = new T.Mesh(
    new T.SphereGeometry(0.28, 16, 12, 0, Math.PI, 0, Math.PI * 0.52),
    new T.MeshStandardMaterial({color: "#f4d2c6", roughness: 0.84, side: T.DoubleSide}),
  );
  canopy.position.set(-0.22, 0.72, 0);
  canopy.rotation.y = Math.PI / 2;
  canopy.scale.set(1.02, 1.05, 1.15);
  canopy.castShadow = true;
  pram.add(canopy);
  const dad = new StickActor(actorSpecs.artist);
  root.add(dad.root);
  const returning = new StickActor({seed: 64, outfit: {style: "sweater", primary: "#486b51", secondary: "#dad0a1"},
    headgear: {hat: "beanie", hatColor:"#b68743", hair:"curly"}});
  const passenger = new StickActor({seed: 48, outfit: {style: "hoodie", primary: "#6e637f", secondary: "#dad8aa"},
    headgear: {hat: "beanie", hatColor:"#654a77", hair:"bob"}}, {scale: .89});
  root.add(returning.root, passenger.root);
  const station=new T.Group();root.add(station);
  station.position.set(12.7,0,.23);
  const parked=makeCabin(assets,station);
  parked.rotation.y=Math.PI;
  const door=parked.getObjectByName("door_front");
  const otherDoor=parked.getObjectByName("door_rear");
  const trackY=(x:number)=>4.55+.098*x;
  const rail=assets.materials.steel.clone();rail.color.set("#3c515b");
  for (const z of [-.12,.12]) rod(station,v(-3.9,trackY(-3.9),z),v(17,trackY(17),z),.039,rail);
  rod(station,v(-3.9,trackY(-3.9),0),v(-3.9,trackY(-3.9)-.42,-2.12),.071,rail);
  rod(station,v(-3.9,.2,-2.12),v(-3.9,trackY(-3.9)+.17,-2.12),.083,rail);
  rod(station,v(-3.9,3.12,-2.12),v(-3.9,trackY(-3.9),-.22),.055,rail);
  rbox(station,[7.8,.24,2.95],[.34,.12,1.55],assets.materials.oak,.045);
  rbox(station,[6.7,.11,.49],[.31,.058,3.18],assets.materials.oak,.025);
  for (const x of [-3.29,3.98]) {
    rod(station,v(x,.18,1.24),v(x,1.35,1.24),.048,rail);
    rod(station,v(x,.18,2.95),v(x,1.35,2.95),.048,rail);
    rod(station,v(x,1.17,1.24),v(x,1.17,2.95),.034,rail);
  }
  shopSign(station,assets,"STASJON",2.98,1.58,1.36,"#284b44",1.6);
  const uphill=makeUphillCar(assets,root);
  return (cam: T.PerspectiveCamera,t:number) => {
    uphill(cam,t);
    const elapsed=Math.max(0,t-6.91);
    const braking=T.MathUtils.clamp(elapsed-3.22,0,1.22);
    const distance=2.04*(Math.min(elapsed,4.44)-braking*braking/2.44);
    const x=-25.5+distance;
    const walking=elapsed<4.44;
    dad.root.visible=pram.visible=t<19.28;
    if (t<19.28) {
      const z=8.05;
      pram.position.set(x+.98,.025,z+.05);
      dad.pose(cam,{at:[x,.024,z],t,mode:walking?"walk":"stand",phase:elapsed*1.7,facing:1,sideView:true,
        feetWorld:walking?walkFeet(x,.024,z,distance,1,0):undefined,
        expr:"deadpan",look:1,lookDown:.6*fade(t,11.28,11.82),
        reachWorld:{side:1,target:[x+.51,.91,z+.23],amount:.97,lockTip:true}});
    }
    const alighting = t>=16.96 && t<19.28;
    returning.root.visible = passenger.root.visible = alighting;
    parked.visible=t<19.28;
    const carX = T.MathUtils.lerp(7.3,.56,fade(t,15.04,16.93));
    parked.position.set(carX,trackY(carX),0);
    parked.rotation.x = .018 * Math.sin(t * 3.5) * (1-fade(t,16.48,17.0));
    const open = .88*fade(t,16.65,17.12);
    if (door) door.rotation.y=-open;
    if (otherDoor) otherDoor.rotation.y=open;
    if (alighting) {
      const distance = Math.max(0,(t - 16.92)*1.32);
      const step = Math.max(0,(t - 17.34)*1.12);
      const xx=12.92-distance*.28, zz=1.32+distance*.96;
      const px=13.78+step*.26, pz=1.18+step*.96;
      const y=.024+.218*(1-fade(zz,3.12,3.48));
      const py=.024+.218*(1-fade(pz,3.12,3.48));
      returning.pose(cam,{at:[xx,y,zz],t,mode:"walk",phase:t*1.1,feetWorld:walkFeet(xx,y,zz,distance,-.28,.96),
        facing:-1,expr:"deadpan",look:-.5});
      passenger.root.visible = t >= 17.34 && t < 19.28;
      if (passenger.root.visible) {
        passenger.pose(cam,{at:[px,py,pz],t,mode:"walk",phase:t*1.15,feetWorld:walkFeet(px,py,pz,step,.26,.96),
          facing:-1,expr:"dazed",look:-.6});
      }
    }
  };
}

function paperTexture(petition:boolean) {
  const c=document.createElement("canvas");
  c.width=512; c.height=384;
  const ctx=c.getContext("2d")!;
  ctx.fillStyle=petition?"#eae0c9":"#ccd8e0"; ctx.fillRect(0,0,512,384);
  ctx.strokeStyle=petition?"#786950":"#63869b";ctx.lineWidth=2;
  if (petition) {
    ctx.font="bold 29px system-ui";ctx.fillStyle="#392e25";ctx.fillText("PETITION",42,49);
    for (let i=0;i<9;i++) {
      const y=87+i*28;
      ctx.beginPath();ctx.moveTo(40,y+10);ctx.lineTo(472,y+10);ctx.stroke();
      ctx.strokeStyle=i%2?"#515868":"#1d394f";
      ctx.beginPath();ctx.moveTo(59,y);ctx.bezierCurveTo(76,y-20,78,y+13,105,y-3);
      ctx.bezierCurveTo(118,y-20,131,y+11,178+(i*43)%209,y-2);ctx.stroke();
      ctx.strokeStyle="#786950";
    }
  } else {
    ctx.strokeRect(31,27,450,326);
    for (let i=0;i<3;i++) {
      const x=101+i*120;
      ctx.beginPath();ctx.moveTo(x,230);ctx.lineTo(x,142);ctx.lineTo(x+36,127);ctx.lineTo(x+36,207);
      ctx.closePath();ctx.stroke();
      ctx.beginPath();ctx.moveTo(x+18,223);ctx.lineTo(x+18,282);ctx.lineTo(x-10,289);ctx.lineTo(x+45,289);ctx.stroke();
    }
    ctx.beginPath();ctx.moveTo(57,307);ctx.lineTo(453,307);ctx.stroke();
    ctx.font="bold 24px system-ui";ctx.fillStyle="#426277";ctx.fillText("MIRROR ASSEMBLY",57,70);
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function meetingRoom(assets:PbrBundle,root:T.Group) {
  makeTown(assets,root,false);
  const floor=tiled(assets.materials.oak,7,8);
  const plaster=assets.materials.plaster.clone();
  const trim=assets.materials.oak.clone();trim.color.set("#607680");
  const wood=assets.materials.oak.clone();wood.color.set("#a58259");
  plane(root,floor,11.7,12.3,0,.018,.15);
  const wall=(w:number,h:number,x:number,y:number,z:number,ry=0)=>{
    const m=addMesh(root,new T.PlaneGeometry(w,h),plaster,x,y,z);m.rotation.y=ry;m.castShadow=false;
  };
  const back=-5.41;
  wall(11.75,1.46,0,.73,back);
  wall(11.75,.88,0,3.92,back);
  wall(2.04,2.01,-4.86,2.46,back);
  wall(2.04,2.01,4.86,2.46,back);
  wall(.47,2.01,0,2.46,back);
  wall(11.6,4.35,-5.88,2.185,-.05,Math.PI/2);
  wall(11.6,4.35,5.88,2.185,-.05,-Math.PI/2);
  rbox(root,[11.67,.13,.15],[0,1.42,-5.31],trim,.016);
  rbox(root,[11.67,.09,.085],[0,.13,-5.28],trim,.013);
  rbox(root,[11.67,.085,.085],[0,3.51,-5.31],trim,.013);
  for(const x of [-3.83,-2.03,-.25,.25,2.03,3.83]) rbox(root,[.093,2.04,.14],[x,2.48,-5.31],trim,.016);
  for(const x of [-2.03,2.03]) rbox(root,[3.64,.071,.13],[x,2.52,-5.31],trim,.013);
  const cabinet=rbox(root,[2.27,.91,.47],[-3.79,.465,-4.92],wood,.034);
  cabinet.castShadow=false;
  for(const dx of [-.61,.07,.74]) rbox(root,[.57,.55,.06],[-3.79+dx,.52,-4.657],trim,.018);
  placePbrModel(root,assets.models,"tea_set_01",{at:[-3.79,.93,-4.82],width:.71,rotY:.28});
  const glass=new T.MeshPhysicalMaterial({color:"#b4d7e1",transparent:true,opacity:.12,depthWrite:false,roughness:.24,metalness:.28,side:T.DoubleSide});
  for(const x of [-2.03,2.03]) addMesh(root,new T.PlaneGeometry(3.56,1.95),glass,x,2.48,-5.38).castShadow=false;
  // Place desk lamp far left on sideboard, clear of money bags & protagonist silhouette
  const lamp=placePbrModel(root,assets.models,"desk_lamp_arm_01",{at:[-4.45,.93,-4.82],height:.56,rotY:.58});
  lamp.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false;});
  const warm = new T.PointLight("#ffbb73",43,11,1.6);
  warm.position.set(-1.2,1.85,1.4);warm.layers.enable(3);root.add(warm);
  const cold=new T.DirectionalLight("#b0d7ff",.76);
  cold.position.set(-3.8,4.15,-6.8);cold.layers.enable(3);root.add(cold);
  addLightShaft(root,{from:[-2.45,3.43,-5.24],to:[-.72,.13,.25],rTop:.45,rBot:1.25,
    color:"#a1cbfb",opacity:.042});
}

function makeTableScene(assets: PbrBundle, root: T.Group, petition: boolean) {
  meetingRoom(assets,root);
  const costBags=petition?null:makeCostBags(root,assets);
  rbox(root,[2.42,.13,1.25],[0,.86,0],assets.materials.oak,.04);
  for (const x of [-1.02,1.02]) for (const z of [-.46,.46]) {
    rbox(root,[.12,.78,.12],[x,.43,z],assets.materials.oak,.018);
  }
  const paper = plane(root, new T.MeshStandardMaterial({map:paperTexture(petition),roughness:.9}),1.11,.83,
    petition?.34:-.12,.933, .03);
  paper.rotation.z = petition?.072:-.13;
  const sheets = plane(root,new T.MeshStandardMaterial({map:paperTexture(petition),roughness:.9,color:"#ded5ca"}),.69,.48,
    petition?-.65:.78,.931,-.18);
  sheets.rotation.z = petition?-.16:.21;
  const paperEdge = assets.materials.plaster.clone();paperEdge.color.set("#e1d6bf");
  if(petition)for(const [x,z,h] of [[-.79,.38,.068],[-.54,-.45,.078],[.83,-.48,.083]]) {
    const stack=rbox(root,[.42,h,.38],[x,.927+h*.5,z],paperEdge,.009);
    stack.rotation.y=x*.19;
    const page=plane(root,new T.MeshStandardMaterial({map:paperTexture(true),color:"#e5d6b9",roughness:.9}),.396,.359,x,.93+h,z);
    page.rotation.z=-x*.19;
  }
  const pen = new T.Group();
  const ink = assets.materials.steel.clone();ink.color.set("#1c2c3b");
  rod(pen,v(0,-.11,0),v(0,.115,0),.015,ink);
  rod(pen,v(0,-.133,0),v(0,-.11,0),.007,assets.materials.steel);
  const clip=rbox(pen,[.014,.092,.008],[0,.023,.016],assets.materials.steel,.003);
  clip.castShadow=false;
  pen.visible=petition;
  root.add(pen);
  const devotee = new StickActor(actorSpecs.artist, {scale:.99});
  const neighbor = new StickActor(actorSpecs.neighbor);
  root.add(devotee.root,neighbor.root);
  const bystanders = [0,1,2].map(i => {
    const person = new StickActor({seed: 80+i, outfit:{style:"sweater",primary:["#567254","#777ca0","#bb8b4a"][i],secondary:"#cab888"},
      headgear:{hat:"beanie",hatColor:["#3d5940","#656484","#7e5836"][i]}}, {scale:.97});
    person.root.visible=petition;
    root.add(person.root);
    return person;
  });

  return (cam: T.PerspectiveCamera,t:number) => {
    costBags?.(t);
    const talking=t>23.4 && t<26.67;
    devotee.pose(cam,{at:[-.89,.023,-.83],t,facing:1,look:1,expr:talking?"awkward":"determined",
      rightArm:"table",reachWorld:{side:1,target:[-.60,.925,-.16],amount:.82}});
    const flow=fade(t,27.23,28.82);
    const signX=petition ? T.MathUtils.lerp(.12,.55,flow) : .61;
    const signZ=petition ? .27+.02*Math.sin(flow*36.6) : .38;
    const inkActive=petition && t<28.95;
    pen.position.set(signX, .934+.118*Math.cos(.58), signZ);
    pen.rotation.z=-.58;
    pen.visible=inkActive;
    const speakerArm = talking ? (Math.sin(t*3.8)>.3 ? "shrug" : "point") : petition && !inkActive ? "hip" : "table";
    neighbor.pose(cam,{at:[1.075,.023,.80],t,facing:-1,look:petition?-1:-.91,lookDown:inkActive?.66:0,
      tilt:inkActive?-6:talking?-1.3:1.3,expr:talking?"stern":"skeptical",
      talk:talking?(Math.sin(t*22)>.15?"wide":"mid"):"none",leftArm:speakerArm,
      reachWorld:inkActive?{side:-1,target:[signX+.04,.99,signZ],amount:.95,lockTip:true}:undefined});
    bystanders.forEach((person,i)=>person.pose(cam,{at:[1.55+i*.63,.023,-1.6-i*.47],t,facing:-1,expr:"skeptical",look:-.92}));
  };
}

function createPatch(root:T.Group,size:readonly [number,number]=[12.7,9.5]) {
  const patch=new T.Mesh(new T.PlaneGeometry(...size),new T.ShaderMaterial({
    uniforms:{uAmount:{value:0},uColor:{value:new T.Color("#ffd791")}},
    vertexShader:`varying vec2 vUv;
    void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform float uAmount;uniform vec3 uColor;varying vec2 vUv;
    void main(){float d=length((vUv-.5)*2.0);
    float w=(1.0-smoothstep(.76,.98,d))*uAmount;
    gl_FragColor=vec4(uColor*w,w);
    #include <colorspace_fragment>
    }`,
    transparent:true, blending:T.AdditiveBlending, depthWrite:false, polygonOffset:true,polygonOffsetFactor:-4,
  }));
  patch.rotation.x=-Math.PI/2;
  patch.rotation.z=.14;
  patch.position.set(.21,.024,-1.45);
  patch.renderOrder=1;
  patch.visible=false;
  root.add(patch);
  return patch;
}

function makeTownScene(assets:PbrBundle,root:T.Group) {
  const yard=makeTown(assets,root,true);
  const street = stageStreetAndStation(assets,root);
  const noon=clockTexture(0), unveilingClock=clockTexture(27);
  const dialMaterial=new T.MeshBasicMaterial({map:noon,transparent:true,alphaTest:.48,color:"#bbb8ab"});
  const dial=addMesh(root,new T.PlaneGeometry(1.52,1.52),dialMaterial,0,9.244,-26.201);
  dial.castShadow=false;
  const patch=createPatch(root);
  const spot=new T.SpotLight("#ffc282",0,60,.182,.31,1.15);
  spot.position.set(-12,19,-11);
  spot.target.position.set(.21,.3,-1.45);
  spot.castShadow=true;
  spot.shadow.mapSize.set(1024,1024);
  spot.shadow.bias=-.0007;
  spot.shadow.normalBias=.018;
  spot.shadow.camera.near=2;
  spot.shadow.camera.far=55;
  spot.shadow.camera.layers.enable(3);
  spot.layers.enable(3);
  root.add(spot,spot.target);
  const beam = addLightShaft(root,{from:[-12,19,-11],to:[.21,.1,-1.45],rTop:.55,rBot:4.6,
    color:"#ffd2a0",opacity:0});
  const beamMaterial = beam.material as T.ShaderMaterial;

  const neighbor=new StickActor(actorSpecs.neighbor,{scale:1.05});
  const dad=new StickActor(actorSpecs.artist,{scale:1.03});
  const childSpec:StickCharacterSpec={...actorSpecs.child,headgear:{...actorSpecs.child.headgear,accessories:["aviators"]}};
  const child=new StickActor(childSpec,{scale:.94});
  root.add(neighbor.root,dad.root,child.root);
  const watch=new T.Group();
  const band=assets.materials.steel.clone();band.color.set("#35363c");
  rbox(watch,[.123,.238,.047],[0,0,0],band,.015);
  const caseBody=addMesh(watch,new T.CylinderGeometry(.085,.084,.042,27),assets.materials.steel,0,0,.039);
  caseBody.rotation.x=Math.PI/2;
  const face=addMesh(watch,new T.PlaneGeometry(.15,.15),new T.MeshBasicMaterial({map:unveilingClock,transparent:true,alphaTest:.4}),0,0,.068);
  face.castShadow=false;
  watch.scale.setScalar(0.56);
  watch.visible=false;
  root.add(watch);

  const extras = [
    [-3.45,-2.45],[-2.1,-4.25],[-1.18,-5.17],[.04,-5.4],[1.59,-5.05],[2.68,-4.06],[3.6,-3.41],
    [1.88,-2.7],[3.34,-5.83],[-4.79,-4.71],[-5.56,-6.53],[-3.01,-7.27],[.7,-7.45],[2.3,-7.95],[4.35,-7.33],
  ].map(([x,z],i)=>{
    const person=new StickActor({
      seed:123+i*13,build: i%4===1?"kid":"adult",
      outfit:{style:i%4===1?"hoodie":"sweater",primary:["#638c8d","#995242","#546a86","#89628a","#5c7460","#ad763d"][i%6],secondary:"#c8ad86"},
      headgear:{hat:"beanie",hatColor:["#345663","#773d3c","#5c5341","#514963"][i%4],hair:i%3===0?"tuft":"bob",
        accessories:i%4===1?["aviators"]:undefined},
    },{scale: .88+.15*(i%5)/4});
    root.add(person.root);
    return {person,x,z};
  });

  const tv=new T.Group();
  const steel=assets.materials.steel.clone();steel.color.set("#45515a");
  const dark=steel.clone();dark.color.set("#283643");
  tv.position.set(-5.32,.02,-2.55);
  tv.rotation.y=-1.29;
  rbox(tv,[.33,.31,.52],[0,1.42,0],dark,.045);
  const lens=addMesh(tv,new T.CylinderGeometry(.117,.132,.29,16),steel,0,1.43,.24);lens.rotation.x=Math.PI/2;
  rod(tv,v(0,.48,0),v(0,1.3,0),.031,steel);
  for (const angle of [0,2.09,4.18]) rod(tv,v(0,1.16,0),v(Math.sin(angle)*.49,.0,Math.cos(angle)*.49),.021,steel);
  root.add(tv);

  const townWalkers = [
    [-17.6,2.5,.52,-.22],[-8.1,-3.6,.62,-.29],[4.6,-6.8,-.54,.18],
    [4.9,3.1,-.27,-.45],[17.3,6.6,-.38,.20],[-9.2,-12.3,.43,.40],
  ];

  const style = applyHybridStyle(root, assets, "town");
  const weather=addTownWeather(root, style.yard ?? yard);
  return (cam:T.PerspectiveCamera,t:number) => {
    weather(t);
    style.tick?.(t);
    street(cam,t);
    const lit=fade(t,PATCH_REVEAL-.18,PATCH_REVEAL+.39);
    patch.material.uniforms.uAmount.value = .125*lit;
    patch.visible=lit>0;
    spot.intensity=560*lit;
    beam.visible=lit>0;
    beamMaterial.uniforms.uOp.value=.19*lit;
    const crowd=t>=31.65;
    if(dialMaterial.map!==(crowd?unveilingClock:noon)) {
      dialMaterial.map=crowd?unveilingClock:noon;
      dialMaterial.needsUpdate=true;
    }
    tv.visible=neighbor.root.visible=dad.root.visible=child.root.visible=crowd;
    if (!crowd) {
      const elapsed = Math.max(0,t-7.0);
      extras.forEach(({person},i) => {
        const path = townWalkers[i];
        person.root.visible = Boolean(path);
        if (!path) return;
        const [x,z,dx,dz] = path;
        const speed = Math.hypot(dx,dz);
        const px=x+elapsed*dx, pz=z+elapsed*dz;
        person.pose(cam,{at:[px,.025,pz],t,mode:"walk",phase:t*1.15+i*.63,facing:dx>0?1:-1,
          feetWorld:walkFeet(px,.025,pz,elapsed*speed,dx/speed,dz/speed,.69),expr:"deadpan",look:dx>0?.56:-.56});
      });
      return;
    }
    const onWatch=t>=36.56 && t<38.65;
    const walkOut=fade(t,40.08,43.25);
    const walkIn=fade(t,48.65,50.61);
    const nx=T.MathUtils.lerp(-1.12,-3.48,walkOut)+3.04*walkIn;
    const nz=T.MathUtils.lerp(-.73,-2.18,walkOut)+.51*walkIn;
    const turning=(walkOut>0 && walkOut<1) || (walkIn>0 && walkIn<1);
    const rear=t>=42.27 && t<48.18;
    const line=t>=40.16 && t<42.28;
    const feet=walkOut>0&&walkOut<1 ? walkFeet(nx,.023,nz,walkOut*2.77,-.852,-.523)
      : walkIn>0&&walkIn<1 ? walkFeet(nx,.023,nz,walkIn*3.08,.986,.165) : undefined;
    const wrist: [number,number,number]=[nx-.24,1.02,nz+.18];
    watch.visible=onWatch&&crowd;
    if(watch.visible){watch.position.set(...wrist);watch.lookAt(cam.position);watch.rotateZ(-.22);}
    neighbor.pose(cam,{t,at:[nx,.023,nz],mode:turning?"walk":"stand",phase:t*1.38,
      rearView:rear,feetWorld:feet,tilt:turning?(walkIn>0?4:-5):0,facing:t<48.18?-1:1,
      look:t>PATCH_REVEAL?.8:-.3,expr:line?"angry":walkIn>.61?"smile":lit>.4?"shock":"skeptical",
      lookDown:onWatch?.84:0,leftArm:line?"shrug":"rest",
      reachWorld:onWatch?{side:-1,target:wrist,amount:.95,lockTip:true}:undefined,
      talk:line?(Math.sin(t*24)>.06?"wide":"mid"):"none"});
    dad.pose(cam,{t,at:[-1.68,.023,-2.9],expr:lit>.6?"smile":"nervous",facing:1,look:.83,leftArm:"hip"});
    const childCross=fade(t,47.45,48.63);
    const childX=1.49-1.37*childCross, childZ=-1.21-.5*childCross;
    const glassesUp=t>=36.8&&t<47.56;
    childSpec.headgear!.accessories=glassesUp?[]:["aviators"];
    child.pose(cam,{t,at:[childX,.023,childZ],facing:-1,
      mode:childCross>0&&childCross<1?"walk":"stand",phase:t*1.63,expr:lit>.5?"teeth_grin":"dazed",look:-.7,
      feetWorld:childCross>0&&childCross<1?walkFeet(childX,.023,childZ,1.46*childCross,-.94,-.34,.64):undefined,
      leftArm:lit>.7?"wave":"rest",
      reachWorld:t>35.27&&t<36.81?{side:-1,target:[childX-.18,1.22,childZ+.14],amount:.88}:undefined});
    extras.forEach(({person,x,z},i)=>{
      person.root.visible=crowd;
      const reaction=fade(t,PATCH_REVEAL+.13+(i%4)*.11,PATCH_REVEAL+.78+(i%4)*.11);
      const stride=fade(t,48.12+(i%7)*.24,49.69+(i%7)*.24);
      person.pose(cam,{t,at:[x*(1-stride*.16),.023,z+stride*(.45+(i%3)*.15)],facing:x>0?-1:1,
        look:x>0?-.88:.88,expr:reaction>.7?(i%3?"smile":"shock"):"deadpan",
        mode:stride>0&&stride<1?"walk":"stand",phase:t*1.53+i*.19,
        rightArm:reaction>.7&&i%5===0?"raise":"rest"});
    });
  };
}

type PoseWorld = (cam: T.PerspectiveCamera, t: number) => void;

export function buildWorld(
  assets: PbrBundle,
  location: Location,
  ridgeReflection?: T.Texture,
  winterReflection?: T.Texture,
) {
  const root = new T.Group();
  assets = paintedSurfaces(assets);
  const ridge = location === "ridge";
  const town = location === "town";
  const inside=location==="plans"||location==="petition";
  const hemi = new T.HemisphereLight(ridge?"#b3d8fb":inside?"#c2bac0":"#dceafb",
    ridge?"#546874":inside?"#565e82":"#96a2b5",ridge?.66:inside?.54:.76);
  hemi.layers.enable(3);
  const sun = new T.DirectionalLight(ridge?"#ffd3a0":inside?"#ffd6af":"#beceea",ridge?3.12:inside?.27:.60);
  if (ridge) sun.position.set(-24,13,6);
  else sun.position.set(-15,22,8);
  sun.layers.enable(3);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.bias=-.00055;
  sun.shadow.normalBias=.013;
  sun.shadow.radius=3;
  sun.shadow.camera.left=-18;
  sun.shadow.camera.right=18;
  sun.shadow.camera.top=17;
  sun.shadow.camera.bottom=-17;
  sun.shadow.camera.far=70;
  sun.shadow.camera.layers.enable(3);
  const fill = new T.DirectionalLight(inside?"#a8c4ed":ridge?"#81b7e7":"#b7d6f0",ridge?.52:inside?.26:.65);
  fill.position.set(9,7,-12);
  fill.layers.enable(3);
  root.add(hemi,sun,sun.target,fill);
  let pose: PoseWorld;
  switch(location) {
    case "ridge": pose=makeRidge(assets,root,ridgeReflection,winterReflection); break;
    case "town": pose=makeTownScene(assets,root); break;
    case "plans": pose=makeTableScene(assets,root,false); break;
    case "petition": pose=makeTableScene(assets,root,true); break;
  }
  const extraStyle = location !== "town" ? applyHybridStyle(root, assets, location) : null;
  const cards: {material: T.MeshLambertMaterial; actor: T.Object3D}[] = [];
  root.traverse(part => {
    if (!(part instanceof T.Mesh)) return;
    if (part.material instanceof T.MeshLambertMaterial && part.parent) {
      cards.push({material: part.material, actor: part.parent});
    }
  });
  const shade = new T.Color(ridge ? "#f8eee2" : inside ? "#fff0dc" : "#d8e7fc");
  const warmSun = new T.Color("#ffedd0");
  const tick:PoseWorld=(cam,t) => {
    if(ridge && t>30){
      const u=fade(t,SUN_BREAK,46.10);
      sun.intensity=.22+3.03*u;
    } else if(town) {
      const overcast=t>30?1:winterProgress(t);
      sun.intensity=.56-.18*overcast;
      hemi.intensity=.54+.03*overcast;
    }
    pose(cam,t);
    extraStyle?.tick?.(t);
    for (const {material, actor} of cards) {
      const {x,y,z} = actor.position;
      const radius = Math.hypot((x - .21) / 6.35, (z + 1.45) / 4.75);
      const warm = town ? Math.max(streetSunlight(t,x,y+.8,z),
        fade(t,PATCH_REVEAL-.18,PATCH_REVEAL+.39)*(1-fade(radius,.72,.99))) : 0;
      material.color.copy(shade).lerp(warmSun, warm);
    }
  };
  return {root,tick};
}
