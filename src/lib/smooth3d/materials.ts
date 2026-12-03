// Rich painted & stylized materials for Smooth Curved 3D Sets (Rick's Clips Blender-like illustrated look).
// Zero noisy PBR realism, zero flat untextured plastic — every surface has warm subtle brush/tile variation + twoTone shading.
import * as THREE from "three";
import { twoTone } from "../../../templates/bridge/shade";
import { ctex, jit, rep } from "../../../templates/bridge/paint";

export function matteToon(color: string, liftK = 1) {
  return twoTone(new THREE.MeshLambertMaterial({ color }), liftK);
}

/** Glossy porcelain / chrome / painted car enamel with crisp specular glint under twoTone shading. */
export function enamelToon(color: string, shininess = 46, specular = "#d8e0ec", liftK = 1) {
  return twoTone(new THREE.MeshPhongMaterial({
    color,
    specular: new THREE.Color(specular),
    shininess,
  }), liftK);
}

export function tileSurface(
  key: string,
  palette: string[],
  grout: string,
  rx = 4,
  ry = 4,
  subway = false,
) {
  const tex = ctex(`s3d_tile_${key}`, 512, 512, (g, r) => {
    g.fillStyle = grout;
    g.fillRect(0, 0, 512, 512);
    const rows = subway ? 8 : 4;
    const cols = 4;
    const cw = 512 / cols, rh = 512 / rows;
    for (let j = 0; j < rows; j++) {
      const off = subway && j % 2 ? cw * 0.5 : 0;
      for (let i = -1; i <= cols; i++) {
        const x = i * cw + off, y = j * rh;
        const base = jit(r, palette[(Math.abs(i) + j * 3) % palette.length], 0.04, 2, 0.05);
        g.fillStyle = base;
        g.fillRect(x + 2.5, y + 2.5, cw - 5, rh - 5);
        // Subtle painted ceramic sheen across tile
        const gr = g.createLinearGradient(x, y, x + cw * 0.85, y + rh);
        gr.addColorStop(0, "rgba(255, 250, 232, 0.24)");
        gr.addColorStop(0.55, "rgba(255, 255, 255, 0.0)");
        gr.addColorStop(1, "rgba(30, 32, 56, 0.16)");
        g.fillStyle = gr;
        g.fillRect(x + 2.5, y + 2.5, cw - 5, rh - 5);
        // Subtle crisp top highlight bevel
        g.fillStyle = "rgba(255, 255, 255, 0.34)";
        g.fillRect(x + 3.5, y + 3.5, cw - 7, 3);
      }
    }
  });
  return twoTone(new THREE.MeshPhongMaterial({
    map: rep(tex, rx, ry),
    specular: new THREE.Color("#b8c8d8"),
    shininess: 32,
  }));
}

export function checkerFloorMat(c1 = "#fafbfd", c2 = "#202432", cells = 6, rx = 3, ry = 3) {
  const tex = ctex(`s3d_chk_${c1}_${c2}_${cells}`, 512, 512, (g, r) => {
    const s = 512 / cells;
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const col = (i + j) % 2 ? c2 : c1;
        g.fillStyle = jit(r, col, 0.02, 2, 0.02);
        g.fillRect(i * s, j * s, s, s);
        g.fillStyle = "rgba(255,255,255,0.06)";
        g.fillRect(i * s + 2, j * s + 2, s - 4, 3);
      }
    }
    g.strokeStyle = "rgba(24, 20, 36, 0.22)";
    g.lineWidth = 2.2;
    for (let i = 0; i <= cells; i++) {
      g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i * s); g.lineTo(512, i * s); g.stroke();
    }
  });
  return twoTone(new THREE.MeshPhongMaterial({
    map: rep(tex, rx, ry),
    specular: new THREE.Color("#cfd8e6"),
    shininess: 38,
  }));
}

export function woodPlankMat(key = "warm", fills = ["#d99e60", "#cf9152", "#dfa669", "#c8894c"], rx = 4, ry = 4) {
  const tex = ctex(`s3d_wood_${key}`, 512, 512, (g, r) => {
    const bh = 64;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = jit(r, fills[i % fills.length], 0.03, 2, 0.04);
      g.fillRect(0, i * bh, 512, bh);
      // Soft wood grain streaks
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? "rgba(92,46,18,0.08)" : "rgba(255,236,196,0.12)";
        g.fillRect(0, i * bh + 8 + k * 11, 512, 3);
      }
      g.fillStyle = "rgba(255,238,200,0.24)";
      g.fillRect(0, i * bh + 2, 512, 3);
      g.fillStyle = "#5c2e12";
      g.fillRect(0, i * bh, 512, 2.5);
      const jx = ((i * 173 + 90) % 420) + 40;
      g.fillRect(jx, i * bh, 2.5, bh);
    }
  });
  return twoTone(new THREE.MeshLambertMaterial({ map: rep(tex, rx, ry) }));
}

export function brickWallMat(key: string, palette: string[], mortar = "#b8afa2", rx = 3, ry = 3) {
  const tex = ctex(`s3d_brick_${key}`, 512, 512, (g, r) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, 512, 512);
    const rows = 10, cols = 5;
    const cw = 512 / cols, rh = 512 / rows;
    for (let j = 0; j < rows; j++) {
      const off = (j % 2) * (cw * 0.5);
      for (let i = -1; i <= cols; i++) {
        const x = i * cw + off, y = j * rh;
        g.fillStyle = jit(r, palette[(Math.abs(i) * 3 + j) % palette.length], 0.04, 3, 0.05);
        g.fillRect(x + 3, y + 3, cw - 6, rh - 6);
        g.fillStyle = "rgba(255,248,228,0.16)";
        g.fillRect(x + 4, y + 4, cw - 8, 3);
      }
    }
  });
  return twoTone(new THREE.MeshLambertMaterial({ map: rep(tex, rx, ry) }));
}

export function asphaltRoadMat(rx = 1, ry = 14) {
  const tex = ctex("s3d_asphalt", 512, 512, (g, r) => {
    g.fillStyle = "#505769";
    g.fillRect(0, 0, 512, 512);
    // Subtle road speckle texture
    for (let i = 0; i < 600; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.045)" : "rgba(20,22,32,0.06)";
      g.fillRect(r() * 512, r() * 512, 4, 4);
    }
    // Crisp painted yellow center dashes + white edge lines
    g.fillStyle = "#f2cd55";
    g.fillRect(245, 22, 22, 182);
    g.fillRect(245, 278, 22, 182);
    g.fillStyle = "#e4e9f2";
    g.fillRect(14, 0, 12, 512);
    g.fillRect(486, 0, 12, 512);
  });
  return twoTone(new THREE.MeshLambertMaterial({ map: rep(tex, rx, ry) }));
}

/** Painted sunny exterior vista for interior windows (blue sky, clouds, rolling green hills & warm rooftops — Horse Mirror vibe!). */
export function windowVistaMat(key = "town", warm = true) {
  const tex = ctex(`s3d_vista_${key}_${warm}`, 512, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 320);
    if (warm) {
      sky.addColorStop(0, "#4ea3f2");
      sky.addColorStop(0.65, "#9bd5ff");
      sky.addColorStop(1, "#fff1c9");
    } else {
      sky.addColorStop(0, "#3b92eb");
      sky.addColorStop(0.7, "#8fcdfc");
      sky.addColorStop(1, "#dcf1ff");
    }
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, 512);

    // Soft puffy cartoon clouds (separate beginPath per puff so zero connecting wedge notches!)
    g.fillStyle = "rgba(255, 255, 255, 0.94)";
    for (const [cx, cy, s] of [[126, 114, 1.05], [372, 96, 1.15], [248, 152, 0.72]]) {
      for (const [dx, dy, r] of [[0, 0, 34], [-30, 8, 24], [30, 8, 26], [-12, -10, 22], [14, -8, 22]]) {
        g.beginPath();
        g.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Soft atmospheric sunlit distant hills (painterly layers)
    g.fillStyle = "#8bc88a";
    g.beginPath(); g.arc(260, 465, 295, Math.PI, 0); g.fill();
    g.fillStyle = "#6cc058";
    g.beginPath(); g.arc(125, 475, 235, Math.PI, 0); g.fill();
    g.fillStyle = "#56ae4a";
    g.beginPath(); g.arc(405, 488, 225, Math.PI, 0); g.fill();

    // Soft rounded trees & distant storybook rooftops
    for (const [tx, ty, tr, col] of [[92, 318, 36, "#4c9e42"], [135, 326, 28, "#5fb34d"], [388, 310, 42, "#4a9940"], [438, 324, 30, "#62b54f"]] as const) {
      g.fillStyle = "#7a4e32";
      g.fillRect(tx - 6, ty + 16, 12, 44);
      g.fillStyle = col;
      g.beginPath(); g.arc(tx, ty, tr, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(tx - tr * 0.55, ty + 10, tr * 0.72, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(tx + tr * 0.55, ty + 10, tr * 0.72, 0, Math.PI * 2); g.fill();
    }
    // Warm sunlit bloom haze overlay so outdoor vista feels softly backlit through glass
    const haze = g.createLinearGradient(0, 0, 0, 512);
    haze.addColorStop(0, warm ? "rgba(255, 244, 210, 0.14)" : "rgba(220, 242, 255, 0.12)");
    haze.addColorStop(1, warm ? "rgba(255, 236, 185, 0.38)" : "rgba(215, 240, 255, 0.28)");
    g.fillStyle = haze;
    g.fillRect(0, 0, 512, 512);
  });
  return new THREE.MeshBasicMaterial({ map: tex });
}

export function paintedSignMat(text: string, bg = "#f6e7c1", fg = "#2a2330", border = "#6b4c32", font = 64) {
  const tex = ctex(`s3d_sign_${text}_${bg}`, 512, 160, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(7, 7, 498, 146);
    g.fillStyle = fg;
    g.font = `900 ${font}px Arial, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 256, 84, 460);
  });
  return twoTone(new THREE.MeshLambertMaterial({ map: tex }));
}
