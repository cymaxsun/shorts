import {useEffect, useState} from "react";
import {continueRender, delayRender, staticFile} from "remotion";
import * as THREE from "three";
import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
import {RGBELoader} from "three/examples/jsm/loaders/RGBELoader.js";
import {clone as cloneModel} from "three/examples/jsm/utils/SkeletonUtils.js";

const GLTF = new GLTFLoader();
const TEX = new THREE.TextureLoader();
const HDR = new RGBELoader();

const MODEL_CACHE = new Map<string, Promise<THREE.Group>>();
const TEX_CACHE = new Map<string, Promise<THREE.Texture>>();
const HDRI_CACHE = new Map<string, Promise<THREE.DataTexture>>();

export type PbrTextureSpec = {
  id: string;
  key?: string;
  repeat?: [number, number];
  tint?: THREE.ColorRepresentation;
  roughness?: number;
  metalness?: number;
  normalScale?: number;
  envMapIntensity?: number;
  side?: THREE.Side;
};

export type PbrBundle = {
  hdris: Record<string, THREE.DataTexture>;
  materials: Record<string, THREE.MeshStandardMaterial>;
  models: Record<string, THREE.Group>;
};

type PbrAssetConfig = {
  hdris?: readonly string[];
  textures?: readonly PbrTextureSpec[];
  models?: readonly (string | {id: string; path: string})[];
};

function loadTexCached(relPath: string, isColor: boolean): Promise<THREE.Texture> {
  const k = `${relPath}|${isColor ? "srgb" : "lin"}`;
  let p = TEX_CACHE.get(k);
  if (!p) {
    p = new Promise<THREE.Texture>((resolve, reject) => {
      TEX.load(
        staticFile(relPath),
        (t) => {
          t.wrapS = THREE.RepeatWrapping;
          t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 8;
          t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.needsUpdate = true;
          resolve(t);
        },
        undefined,
        reject,
      );
    });
    TEX_CACHE.set(k, p);
  }
  return p;
}

function loadHdriCached(relPath: string): Promise<THREE.DataTexture> {
  let p = HDRI_CACHE.get(relPath);
  if (!p) {
    p = new Promise<THREE.DataTexture>((resolve, reject) => {
      HDR.load(
        staticFile(relPath),
        (tex) => {
          tex.mapping = THREE.EquirectangularReflectionMapping;
          resolve(tex);
        },
        undefined,
        reject,
      );
    });
    HDRI_CACHE.set(relPath, p);
  }
  return p;
}

function loadModelCached(path: string): Promise<THREE.Group> {
  let p = MODEL_CACHE.get(path);
  if (!p) {
    p = new Promise<THREE.Group>((resolve, reject) => {
      GLTF.load(staticFile(path), (gltf) => {
        gltf.scene.animations = gltf.animations;
        resolve(gltf.scene);
      }, undefined, reject);
    });
    MODEL_CACHE.set(path, p);
  }
  return p;
}

function cloneWithRepeat(src: THREE.Texture, repeat: [number, number]): THREE.Texture {
  const t = src.clone();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export async function loadPbrBundle(config: PbrAssetConfig): Promise<PbrBundle> {
  const hdris: Record<string, THREE.DataTexture> = {};
  const materials: Record<string, THREE.MeshStandardMaterial> = {};
  const models: Record<string, THREE.Group> = {};

  await Promise.all([
    ...(config.hdris ?? []).map(async (rel) => {
      hdris[rel] = await loadHdriCached(rel);
    }),
    ...(config.textures ?? []).map(async (spec) => {
      const base = `assets/pbr/textures/${spec.id}`;
      const [diff, nor, rough] = await Promise.all([
        loadTexCached(`${base}/diff.jpg`, true),
        loadTexCached(`${base}/nor_gl.jpg`, false),
        loadTexCached(`${base}/rough.jpg`, false),
      ]);
      const rep = spec.repeat ?? [1, 1];
      const ns = spec.normalScale ?? 1.0;
      const mat = new THREE.MeshStandardMaterial({
        map: cloneWithRepeat(diff, rep),
        normalMap: cloneWithRepeat(nor, rep),
        normalScale: new THREE.Vector2(ns, ns),
        roughnessMap: cloneWithRepeat(rough, rep),
        roughness: spec.roughness ?? 1.0,
        metalness: spec.metalness ?? 0.0,
        color: spec.tint !== undefined ? new THREE.Color(spec.tint) : new THREE.Color("#ffffff"),
        envMapIntensity: spec.envMapIntensity ?? 0.9,
        side: spec.side ?? THREE.FrontSide,
      });
      materials[spec.key ?? spec.id] = mat;
    }),
    ...(config.models ?? []).map(async (model) => {
      const id = typeof model === "string" ? model : model.id;
      const path = typeof model === "string" ? `assets/pbr/models/${id}/${id}.gltf` : model.path;
      models[id] = await loadModelCached(path);
    }),
  ]);

  return {hdris, materials, models};
}

export function buildEnvMap(gl: THREE.WebGLRenderer, hdri: THREE.DataTexture): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(gl);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(hdri);
  pmrem.dispose();
  return rt.texture;
}

export type PlacePbrOpts = {
  at?: [number, number, number];
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  height?: number;
  width?: number;
  scale?: number;
  ground?: boolean;
  centerXZ?: boolean;
  tint?: THREE.ColorRepresentation;
  envMapIntensity?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  layer?: number;
};

/** Place a real PBR glTF model while preserving its diffuse/normal/roughness/alpha maps. */
export function placePbrModel(
  parent: THREE.Object3D,
  models: Record<string, THREE.Group>,
  id: string,
  opts: PlacePbrOpts = {},
): THREE.Group {
  const src = models[id];
  if (!src) throw new Error(`PBR model not preloaded: ${id}`);
  const wrap = new THREE.Group();
  const clone = cloneModel(src);
  const cast = opts.castShadow ?? true;
  const recv = opts.receiveShadow ?? true;
  const envInt = opts.envMapIntensity ?? 0.95;

  clone.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = cast;
    m.receiveShadow = recv;
    if (opts.layer !== undefined) m.layers.set(opts.layer);
    const fixMat = (orig: THREE.Material) => {
      const cloned = orig.clone() as THREE.MeshStandardMaterial;
      if ("envMapIntensity" in cloned) cloned.envMapIntensity = envInt;
      if (opts.tint !== undefined && "color" in cloned) {
        cloned.color.multiply(new THREE.Color(opts.tint));
      }
      // Keep foliage leaf cards crisp in shadows & depth buffer
      if (cloned.transparent || (cloned.alphaMap && cloned.alphaTest === 0)) {
        cloned.alphaTest = Math.max(cloned.alphaTest, 0.38);
        cloned.side = THREE.DoubleSide;
      }
      cloned.needsUpdate = true;
      return cloned;
    };
    m.material = Array.isArray(m.material) ? m.material.map(fixMat) : fixMat(m.material);
  });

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

export function usePbrAssets(config: PbrAssetConfig): PbrBundle | null {
  const [bundle, setBundle] = useState<PbrBundle | null>(null);
  useEffect(() => {
    const handle = delayRender("Load PBR assets");
    let alive = true;
    loadPbrBundle(config)
      .then((res) => {
        if (alive) setBundle(res);
        continueRender(handle);
      })
      .catch((err) => {
        console.error("Failed loading PBR assets:", err);
        continueRender(handle);
      });
    return () => {
      alive = false;
    };
  }, []);
  return bundle;
}
