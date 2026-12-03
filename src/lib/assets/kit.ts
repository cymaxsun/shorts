// Unified CC0 GLB Asset Library loader + Rick's Clips Stylized Toon Converter.
// Replaces raw BoxGeometry sets with real modeled CC0 .glb assets under public/assets/models/,
// automatically applying twoTone() shading, castShadow/receiveShadow, Kenney teal recoloring,
// metallic specular glints, and automatic grounding (minY = 0) + metric height/width scaling.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { twoTone } from "../../../templates/bridge/shade";

export type AssetKit = Record<string, THREE.Group>;

const LOADER = new GLTFLoader();
const RAW_CACHE = new Map<string, Promise<THREE.Group>>();

// Kenney nature kit ships a teal palette; remap to warm Rick's Clips greens, bark, and stone.
const NATURE_RECOLOR: Record<string, string> = {
  leafsGreen: "#5fb844",
  leafsDark: "#45943a",
  plant: "#4faa3e",
  grass: "#67b848",
  woodBark: "#8a583a",
  wood: "#b87c4a",
  woodDark: "#7d4f32",
  woodInner: "#ebd0a4",
  dirt: "#9e7a56",
  stone: "#c5bdb2",
  rock: "#b6aea4",
};

const METAL_HINT = /metal|chrome|steel|iron|glass|window|screen|faucet|handle|knob|rim|lamp/i;

function stylizeMaterial(mat: THREE.Material, tint?: THREE.ColorRepresentation, seed = 0): THREE.Material {
  const s = mat as THREE.MeshStandardMaterial;
  const name = mat.name || "";
  const isMetal = METAL_HINT.test(name) || (typeof s.metalness === "number" && s.metalness > 0.35);

  let col: THREE.Color;
  if (tint !== undefined) {
    col = new THREE.Color(tint);
  } else if (name === "leafsGreen") {
    const greens = ["#62bc46", "#54ae40", "#73c44f"];
    col = new THREE.Color(greens[seed % greens.length]);
  } else if (NATURE_RECOLOR[name]) {
    col = new THREE.Color(NATURE_RECOLOR[name]);
  } else if (s.color) {
    col = s.color.clone();
    // Lift overly dark or washed colors slightly so they pop under twoTone + Neutral tone map
    const hsl = { h: 0, s: 0, l: 0 };
    col.getHSL(hsl);
    if (!s.map && hsl.l < 0.12) col.setHSL(hsl.h, Math.min(1, hsl.s + 0.1), 0.16);
  } else {
    col = new THREE.Color("#e8e4dc");
  }

  if (s.map) {
    s.map.colorSpace = THREE.SRGBColorSpace;
    s.map.anisotropy = 8;
  }

  if (isMetal) {
    return twoTone(new THREE.MeshPhongMaterial({
      color: col,
      map: s.map ?? null,
      specular: new THREE.Color("#b8c0cc"),
      shininess: 48,
      side: s.side,
      alphaTest: s.alphaTest,
    }));
  }

  return twoTone(new THREE.MeshLambertMaterial({
    color: col,
    map: s.map ?? null,
    side: s.side,
    alphaTest: s.alphaTest,
  }));
}

function loadRaw(id: string): Promise<THREE.Group> {
  let p = RAW_CACHE.get(id);
  if (!p) {
    const url = staticFile(`assets/models/${id}.glb`);
    p = new Promise<THREE.Group>((resolve, reject) => {
      LOADER.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
    });
    RAW_CACHE.set(id, p);
  }
  return p;
}

/** Preload a list of asset IDs (e.g. ["furniture/toilet", "vehicles/sedan", "nature/tree_oak"]). */
export async function loadAssetKit(ids: readonly string[]): Promise<AssetKit> {
  const uniq = Array.from(new Set(ids));
  const entries = await Promise.all(uniq.map(async (id) => [id, await loadRaw(id)] as const));
  return Object.fromEntries(entries);
}

export type PlaceOpts = {
  at?: [number, number, number];
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  height?: number;           // auto-scale uniformly to exact height (m)
  width?: number;            // or auto-scale uniformly to exact width (m)
  scale?: number;            // or raw uniform scale
  ground?: boolean;          // default true: shifts model so minY sits exactly on at[1]!
  centerXZ?: boolean;        // default true: centers model X/Z bounding box on at[0], at[2]
  tint?: THREE.ColorRepresentation;
  castShadow?: boolean;      // default true
  receiveShadow?: boolean;   // default true
  seed?: number;
};

/** Clone a preloaded GLB model, convert materials to stylized twoTone toon, ground & place it in the scene. */
export function placeAsset(parent: THREE.Object3D, kit: AssetKit, id: string, opts: PlaceOpts = {}): THREE.Group {
  const src = kit[id];
  if (!src) throw new Error(`Asset not preloaded in kit: "${id}"`);

  const wrap = new THREE.Group();
  const clone = src.clone(true);
  const matMap = new Map<string, THREE.Material>();
  const cast = opts.castShadow ?? true;
  const recv = opts.receiveShadow ?? true;

  clone.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = cast;
    m.receiveShadow = recv;
    const convert = (orig: THREE.Material) => {
      const k = `${orig.uuid}|${opts.tint ?? ""}|${opts.seed ?? 0}`;
      let out = matMap.get(k);
      if (!out) {
        out = stylizeMaterial(orig, opts.tint, opts.seed ?? 0);
        matMap.set(k, out);
      }
      return out;
    };
    m.material = Array.isArray(m.material) ? m.material.map(convert) : convert(m.material);
  });

  // Compute native bounding box to normalize grounding & scale cleanly
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let s = opts.scale ?? 1;
  if (opts.height !== undefined && size.y > 1e-4) s = opts.height / size.y;
  else if (opts.width !== undefined && size.x > 1e-4) s = opts.width / size.x;

  clone.scale.multiplyScalar(s);
  if (opts.centerXZ !== false) {
    clone.position.x -= center.x * s;
    clone.position.z -= center.z * s;
  }
  if (opts.ground !== false) {
    clone.position.y -= box.min.y * s;
  }

  wrap.add(clone);
  if (opts.at) wrap.position.set(...opts.at);
  wrap.rotation.set(opts.rotX ?? 0, opts.rotY ?? 0, opts.rotZ ?? 0);
  parent.add(wrap);
  return wrap;
}
