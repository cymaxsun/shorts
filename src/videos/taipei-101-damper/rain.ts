import * as THREE from "three";

const fraction = (n: number) => n - Math.floor(n);
const rand = (seed: number) => fraction(Math.sin(seed * 79.313 + 2.6) * 43758.123);

export function addRain(root: THREE.Group, bounds: [number, number, number, number, number, number], count: number) {
  const [x0, x1, y0, y1, z0, z1] = bounds;
  const positions = new Float32Array(count * 6);
  const colors = new Float32Array(count * 6);
  const drops = Array.from({length: count}, (_, i) => {
    const seed = i * 7;
    const tint = 0.28 + 0.72 * rand(seed + 2);
    colors.set([tint * 0.1, tint * 0.20, tint * 0.28, tint * 0.7, tint * 0.85, tint], i * 6);
    return {x: rand(seed), y: rand(seed + 1), z: rand(seed + 3), speed: 0.75 + rand(seed + 4) * 0.64,
      length: 0.11 + rand(seed + 5) * 0.41};
  });
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", attribute);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.LineBasicMaterial({color: "#d4eaff", vertexColors: true, transparent: true, opacity: 0.4,
    depthWrite: false, fog: true});
  const streaks = new THREE.LineSegments(geometry, material);
  streaks.frustumCulled = false;
  root.add(streaks);
  return (time: number, intensity: number, gust: number) => {
    streaks.visible = intensity > 0.003;
    if (!streaks.visible) return;
    material.opacity = intensity * 0.64;
    drops.forEach((drop, i) => {
      const wind = 7.6 + gust * 6;
      const x = x0 + (x1 - x0) * fraction(drop.x + (time * 7.6 + gust * 2.3) * drop.speed / (x1 - x0));
      const y = y0 + (y1 - y0) * fraction(drop.y - time * 12.5 * drop.speed / (y1 - y0));
      const z = z0 + (z1 - z0) * fraction(drop.z + time * 0.53 / (z1 - z0));
      positions.set([x, y, z, x + drop.length * wind / 12.5, y - drop.length, z], i * 6);
    });
    attribute.needsUpdate = true;
  };
}
