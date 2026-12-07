// Dedicated high-res hero golf ball models:
// 1. Gleaming mirror-smooth 1850s gutta-percha ball (pearl clearcoat sheen)
// 2. Hand-hammered cross-hatched gutty ball (real geometric dents + painted shadow creases)
// Supports clean visual transformation from 100% mirror-smooth -> deeply dented (`setDentStrength(0..1)`).
import * as THREE from "three";

function makeHammeredTextures(): {map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughMap: THREE.CanvasTexture} {
  const size = 512;
  const col = document.createElement("canvas");
  col.width = size;
  col.height = size;
  const cg = col.getContext("2d")!;

  const bmp = document.createElement("canvas");
  bmp.width = size;
  bmp.height = size;
  const bg = bmp.getContext("2d")!;

  const rgh = document.createElement("canvas");
  rgh.width = size;
  rgh.height = size;
  const rg = rgh.getContext("2d")!;

  // Warm ivory gutta-percha base
  cg.fillStyle = "#efe8da";
  cg.fillRect(0, 0, size, size);
  bg.fillStyle = "#d8d8d8";
  bg.fillRect(0, 0, size, size);
  rg.fillStyle = "#989898";
  rg.fillRect(0, 0, size, size);

  let s = 1337;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 36;
    const g = cg.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, "rgba(148, 130, 108, 0.18)");
    g.addColorStop(1, "rgba(148, 130, 108, 0)");
    cg.fillStyle = g;
    cg.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Deeply readable cross-pein hammer notches & recessed dents
  const rows = 9;
  const cols = 16;
  for (let r = 0; r < rows; r++) {
    const cy = ((r + 0.5) / rows) * size;
    for (let c = 0; c < cols; c++) {
      const cx = ((c + (r % 2) * 0.5) / cols) * size;
      const jx = (rand() - 0.5) * 9;
      const jy = (rand() - 0.5) * 8;
      const angle = ((r * 3 + c * 5) % 4) * (Math.PI / 4) + (rand() - 0.5) * 0.35;
      const len = 15 + rand() * 8;
      const wid = 6.5 + rand() * 3.5;

      cg.save();
      cg.translate(cx + jx, cy + jy);
      cg.rotate(angle);
      const dg = cg.createRadialGradient(0, 0, 1, 0, 0, len * 0.72);
      dg.addColorStop(0, "rgba(62, 50, 42, 0.68)");
      dg.addColorStop(0.55, "rgba(104, 88, 76, 0.36)");
      dg.addColorStop(1, "rgba(239, 232, 218, 0)");
      cg.fillStyle = dg;
      cg.beginPath();
      cg.ellipse(0, 0, len * 0.66, wid * 0.64, 0, 0, Math.PI * 2);
      cg.fill();
      cg.strokeStyle = "rgba(44, 34, 28, 0.65)";
      cg.lineWidth = 2.4;
      cg.beginPath();
      cg.moveTo(-len * 0.38, 0);
      cg.lineTo(len * 0.38, 0);
      cg.stroke();
      cg.strokeStyle = "rgba(255, 252, 245, 0.6)";
      cg.lineWidth = 1.6;
      cg.beginPath();
      cg.moveTo(-len * 0.36, -wid * 0.44);
      cg.lineTo(len * 0.36, -wid * 0.44);
      cg.stroke();
      cg.restore();

      bg.save();
      bg.translate(cx + jx, cy + jy);
      bg.rotate(angle);
      const bgrad = bg.createRadialGradient(0, 0, 1, 0, 0, len * 0.68);
      bgrad.addColorStop(0, "#141414");
      bgrad.addColorStop(0.6, "#747474");
      bgrad.addColorStop(1, "#d8d8d8");
      bg.fillStyle = bgrad;
      bg.beginPath();
      bg.ellipse(0, 0, len * 0.66, wid * 0.62, 0, 0, Math.PI * 2);
      bg.fill();
      bg.restore();

      rg.save();
      rg.translate(cx + jx, cy + jy);
      rg.rotate(angle);
      rg.fillStyle = "#e6e6e6";
      rg.beginPath();
      rg.ellipse(0, 0, len * 0.58, wid * 0.54, 0, 0, Math.PI * 2);
      rg.fill();
      rg.restore();
    }
  }

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bmp);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = 4;

  const roughMap = new THREE.CanvasTexture(rgh);
  roughMap.wrapS = THREE.RepeatWrapping;
  roughMap.wrapT = THREE.ClampToEdgeWrapping;

  return {map, bumpMap, roughMap};
}

let CACHED_HAMMERED_TEX: ReturnType<typeof makeHammeredTextures> | null = null;
function getHammeredTextures() {
  if (!CACHED_HAMMERED_TEX) CACHED_HAMMERED_TEX = makeHammeredTextures();
  return CACHED_HAMMERED_TEX;
}

/** Smooth gleaming 1850s smooth gutta-percha golf ball (high-gloss pearl porcelain sheen). */
export function createSmoothGolfBall(radius = 0.045): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 36, 28);
  const mat = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.15,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "smooth_golf_ball";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Hand-hammered dented golf ball with real displaced geometric craters/notches.
 * When `setDentStrength(0)` is called, it renders as a 100% spotless gleaming smooth ball;
 * as strikes land (`0 -> 0.4 -> 0.75 -> 1.0`), both geometry dents AND dark hammered crease texture appear!
 */
export function createHammeredGolfBall(radius = 0.045, dentDepth = 0.11): {
  mesh: THREE.Mesh;
  setDentStrength: (t: number) => void;
} {
  const geo = new THREE.SphereGeometry(radius, 48, 36);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const basePos = new Float32Array(pos.array.length);
  basePos.set(pos.array as Float32Array);

  const centers: THREE.Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const count = 68;
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    centers.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r));
  }

  const dentFactor = new Float32Array(pos.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(basePos[i * 3], basePos[i * 3 + 1], basePos[i * 3 + 2]).normalize();
    let best = 0;
    for (let c = 0; c < centers.length; c++) {
      const dot = v.dot(centers[c]);
      if (dot > 0.94) {
        const u = (dot - 0.94) / (1 - 0.94);
        const d = u * u * (3 - 2 * u);
        if (d > best) best = d;
      }
    }
    dentFactor[i] = best;
  }

  const tex = getHammeredTextures();
  const smoothMat = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.15,
  });
  const dentedMat = new THREE.MeshStandardMaterial({
    map: tex.map,
    bumpMap: tex.bumpMap,
    bumpScale: radius * 0.18,
    roughnessMap: tex.roughMap,
    roughness: 0.72,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });

  const mesh = new THREE.Mesh(geo, dentedMat);
  mesh.name = "hammered_golf_ball";
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  let lastT = -1;
  const setDentStrength = (t: number) => {
    const clamped = THREE.MathUtils.clamp(t, 0, 1);
    if (Math.abs(clamped - lastT) < 0.005) return;
    lastT = clamped;

    // 100% spotless mirror-smooth BEFORE the first hammer blow!
    if (clamped <= 0.02) {
      mesh.material = smoothMat;
    } else {
      mesh.material = dentedMat;
      dentedMat.bumpScale = radius * 0.18 * clamped;
      dentedMat.roughness = THREE.MathUtils.lerp(0.26, 0.74, clamped);
    }

    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const scale = 1 - dentFactor[i] * dentDepth * clamped;
      arr[i * 3] = basePos[i * 3] * scale;
      arr[i * 3 + 1] = basePos[i * 3 + 1] * scale;
      arr[i * 3 + 2] = basePos[i * 3 + 2] * scale;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };

  setDentStrength(1);
  return {mesh, setDentStrength};
}
