// UV-mapped 512x512 stylized outfit textures wrapped around the 3D bean torso capsule.
// Replaces the repetitive "3 dot buttons" look with distinctive Rick's Clips costumes:
// tweed blazers, jumpsuits with name tags & flag patches, police uniforms, overalls, chef coats, hoodies, lab coats.
import * as THREE from "three";

const INK = "#1e1628";

export type OutfitStyle =
  | "jumpsuit"
  | "tweed_suit"
  | "guard"
  | "office"
  | "prisoner"
  | "overalls"
  | "chef"
  | "hoodie"
  | "sweater"
  | "casual"
  | "dress";

export type OutfitSpec = {
  style: OutfitStyle;
  primary: string;        // main jacket/shirt/jumpsuit color
  secondary?: string;     // undershirt / accent / tie / overalls shirt
  accent?: string;        // badge / buttons / stripe / belt buckle
  label?: string;         // chest name tag text (e.g. "NEW GUY", "4417", "RICK")
  flagPatch?: boolean;    // tiny chest flag patch (Space Flush style)
};

const CACHE = new Map<string, THREE.CanvasTexture>();

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/**
 * LatheGeometry UV mapping for our torso capsule:
 *   u = 0.50 is dead-center FRONT (+Z), u = 0.25/0.75 are sides, u = 0.0/1.0 is BACK (-Z).
 *   v = 0 is bottom of torso (y_min), v = 1 is top of torso under chin (y_max).
 *   In Canvas2D: y = 0 is TOP (v=1, shoulders/collar), y = 512 is BOTTOM (v=0, waist/hem).
 */
export function getOutfitTexture(spec: OutfitSpec): THREE.CanvasTexture {
  const key = JSON.stringify(spec);
  const hit = CACHE.get(key);
  if (hit) return hit;

  const W = 512, H = 512;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;

  const pri = spec.primary;
  const sec = spec.secondary ?? "#f5f4f0";
  const acc = spec.accent ?? "#f0c84b";
  const cx = W * 0.5; // Front center (+Z)

  // Base fill
  g.fillStyle = pri;
  g.fillRect(0, 0, W, H);

  // Subtle fabric weave / hand-painted warmth (very restrained, never noisy)
  g.fillStyle = "rgba(255,255,255,0.04)";
  for (let y = 0; y < H; y += 16) g.fillRect(0, y, W, 3);

  const line = (x0: number, y0: number, x1: number, y1: number, w = 4.5, col = INK) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  };

  switch (spec.style) {
    case "jumpsuit": {
      // Zip line down the front + crisp collar + chest patch + name tag (Space Flush vibe!)
      line(cx, 62, cx, 430, 5, INK);
      // Collar V
      g.fillStyle = sec;
      g.beginPath(); g.moveTo(cx - 46, 56); g.lineTo(cx, 128); g.lineTo(cx + 46, 56); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke();
      // Name tag on viewer-right chest (character's left)
      if (spec.label) {
        rr(g, cx + 12, 134, 86, 36, 6);
        g.fillStyle = "#ffffff"; g.fill();
        g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
        g.fillStyle = INK; g.font = "900 17px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(spec.label.slice(0, 8), cx + 55, 153);
      }
      // Small flag / mission patch on viewer-left chest
      if (spec.flagPatch !== false) {
        rr(g, cx - 72, 136, 44, 28, 4);
        g.fillStyle = "#e03a3e"; g.fill();
        g.fillStyle = "#ffffff"; g.fillRect(cx - 72, 143, 44, 5); g.fillRect(cx - 72, 154, 44, 5);
        g.fillStyle = "#2655a8"; g.fillRect(cx - 72, 136, 20, 15);
        rr(g, cx - 72, 136, 44, 28, 4);
        g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke();
      }
      // Waist belt
      g.fillStyle = "#252130"; g.fillRect(0, 355, W, 38);
      line(0, 355, W, 355, 4); line(0, 393, W, 393, 4);
      rr(g, cx - 22, 351, 44, 46, 7); g.fillStyle = acc; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      break;
    }

    case "tweed_suit": {
      // Plaid tweed blazer (Horse Mirror vibe!): subtle crisp plaid grid + lapels + shirt V + tie + pocket square
      g.strokeStyle = "rgba(35, 22, 18, 0.24)";
      g.lineWidth = 4;
      for (let x = 0; x < W; x += 26) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y < H; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.strokeStyle = "rgba(255, 232, 175, 0.22)";
      g.lineWidth = 2;
      for (let x = 13; x < W; x += 26) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      // Crisp shirt V
      g.fillStyle = sec;
      g.beginPath(); g.moveTo(cx - 56, 45); g.lineTo(cx, 255); g.lineTo(cx + 56, 45); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 5; g.stroke();
      // Necktie
      g.fillStyle = acc;
      g.beginPath(); g.moveTo(cx - 10, 68); g.lineTo(cx + 10, 68); g.lineTo(cx + 18, 222); g.lineTo(cx, 252); g.lineTo(cx - 18, 222); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      // Notched lapels
      for (const s of [-1, 1]) {
        g.fillStyle = pri;
        g.beginPath();
        g.moveTo(cx + s * 56, 48);
        g.lineTo(cx + s * 86, 130);
        g.lineTo(cx + s * 60, 152);
        g.lineTo(cx + s * 74, 175);
        g.lineTo(cx + s * 4, 255);
        g.closePath();
        g.fill();
        g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke();
      }
      // Pocket square
      g.fillStyle = "#e84a5f";
      g.beginPath(); g.moveTo(cx + 42, 228); g.lineTo(cx + 64, 200); g.lineTo(cx + 84, 228); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke();
      line(cx + 36, 228, cx + 92, 228, 5);
      // Blazer front seam + 2 buttons
      line(cx, 255, cx, 470, 5);
      for (const by of [296, 355]) {
        g.fillStyle = "#2b212a"; g.beginPath(); g.arc(cx - 14, by, 8, 0, Math.PI * 2); g.fill();
      }
      break;
    }

    case "guard": {
      // Police / Prison Guard uniform (Bank Tunnel / Pink Prison vibe!)
      line(cx, 70, cx, 350, 4.5);
      // Collar flaps
      g.fillStyle = sec;
      g.beginPath(); g.moveTo(cx - 42, 58); g.lineTo(cx, 118); g.lineTo(cx + 42, 58); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      // Dark tie
      g.fillStyle = "#1d2236";
      g.beginPath(); g.moveTo(cx - 9, 86); g.lineTo(cx + 9, 86); g.lineTo(cx + 15, 278); g.lineTo(cx, 304); g.lineTo(cx - 15, 278); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke();
      // Two buttoned breast pockets
      for (const s of [-1, 1]) {
        const px = cx + s * 64 - 26;
        rr(g, px, 175, 52, 56, 6);
        g.fillStyle = "rgba(0,0,0,0.08)"; g.fill();
        g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
        g.beginPath(); g.moveTo(px, 195); g.lineTo(px + 26, 208); g.lineTo(px + 52, 195); g.stroke();
        g.fillStyle = acc; g.beginPath(); g.arc(px + 26, 197, 5, 0, Math.PI * 2); g.fill();
      }
      // Gold Star Badge above left pocket
      const bx = cx + 62, by = 142;
      g.fillStyle = acc; g.strokeStyle = INK; g.lineWidth = 3.5;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 22 : 10;
        const x = bx + Math.cos(a) * r, y = by + Math.sin(a) * r;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath(); g.fill(); g.stroke();
      // Leather utility belt + gold buckle
      g.fillStyle = "#221c29"; g.fillRect(0, 340, W, 48);
      line(0, 340, W, 340, 4.5); line(0, 388, W, 388, 4.5);
      rr(g, cx - 26, 336, 52, 56, 7); g.fillStyle = acc; g.fill(); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke();
      rr(g, cx - 12, 350, 24, 28, 3); g.fillStyle = "#221c29"; g.fill();
      break;
    }

    case "office": {
      // Scientist / office shirt + striped tie + breast pocket with pens (Pink Prison scientist vibe!)
      // Subtle shirt shadow seams
      line(cx, 72, cx, 470, 3.5, "rgba(30,22,40,0.35)");
      // Collar
      for (const s of [-1, 1]) {
        g.fillStyle = pri;
        g.beginPath(); g.moveTo(cx, 76); g.lineTo(cx + s * 52, 54); g.lineTo(cx + s * 42, 108); g.closePath();
        g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      }
      // Patterned necktie
      g.save();
      g.beginPath();
      g.moveTo(cx - 12, 82); g.lineTo(cx + 12, 82);
      g.lineTo(cx + 22, 318); g.lineTo(cx, 356); g.lineTo(cx - 22, 318); g.closePath();
      g.fillStyle = sec; g.fill();
      g.save(); g.clip();
      g.strokeStyle = acc; g.lineWidth = 10;
      for (let y = 70; y < 370; y += 34) {
        g.beginPath(); g.moveTo(cx - 32, y); g.lineTo(cx + 32, y + 26); g.stroke();
      }
      g.restore();
      g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke();
      g.restore();
      // Pocket + 2 pens
      rr(g, cx + 44, 174, 52, 54, 5);
      g.fillStyle = "rgba(0,0,0,0.04)"; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      line(cx + 58, 172, cx + 55, 142, 7, "#d93b48");
      line(cx + 76, 172, cx + 80, 146, 7, "#2c64c7");
      // Belt
      g.fillStyle = "#2b2128"; g.fillRect(0, 385, W, 38);
      rr(g, cx - 20, 382, 40, 44, 5); g.fillStyle = "#d9d8df"; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      break;
    }

    case "prisoner": {
      // Jumpsuit / inmate top with number tag & collar
      line(cx, 66, cx, 460, 4.5);
      for (const s of [-1, 1]) {
        g.fillStyle = pri;
        g.beginPath(); g.moveTo(cx, 92); g.lineTo(cx + s * 54, 52); g.lineTo(cx + s * 62, 108); g.closePath();
        g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      }
      rr(g, cx + 18, 152, 78, 36, 5);
      g.fillStyle = "#faf8f4"; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      g.fillStyle = INK; g.font = "900 20px monospace"; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(spec.label ?? "4417", cx + 57, 171);
      // Horizontal seam / pocket
      g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, 345, W, 18);
      line(0, 345, W, 345, 4); line(0, 363, W, 363, 4);
      break;
    }

    case "overalls": {
      // Colored shirt under denim overalls (Roller Coaster style!)
      // Denim lower half + front bib
      g.fillStyle = sec;
      g.fillRect(0, 235, W, H - 235);
      rr(g, cx - 68, 118, 136, 130, 8); g.fill();
      // Straps over shoulders
      g.fillRect(cx - 64, 0, 26, 130);
      g.fillRect(cx + 38, 0, 26, 130);
      // Outlines + stitching
      g.strokeStyle = INK; g.lineWidth = 5;
      line(0, 235, cx - 68, 235, 5); line(cx + 68, 235, W, 235, 5);
      line(cx - 68, 118, cx - 68, 235, 5); line(cx + 68, 118, cx + 68, 235, 5);
      line(cx - 68, 118, cx + 68, 118, 5);
      line(cx - 64, 0, cx - 64, 122, 4.5); line(cx - 38, 0, cx - 38, 122, 4.5);
      line(cx + 38, 0, cx + 38, 122, 4.5); line(cx + 64, 0, cx + 64, 122, 4.5);
      // Brass buttons + bib pocket
      for (const bx of [cx - 51, cx + 51]) {
        g.fillStyle = acc; g.beginPath(); g.arc(bx, 132, 10, 0, Math.PI * 2); g.fill();
        g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke();
      }
      rr(g, cx - 38, 162, 76, 56, 6); g.fillStyle = "rgba(0,0,0,0.08)"; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      break;
    }

    case "chef": {
      // Double-breasted white chef coat + crisp black buttons + apron waist (Storm Oil style!)
      g.fillStyle = "#faf9f6"; g.fillRect(0, 0, W, H);
      // Double-breasted flap line
      line(cx + 32, 80, cx + 32, 340, 4.5);
      line(cx - 48, 66, cx + 32, 82, 4.5);
      // 2 columns of 3 crisp chef buttons
      for (const bx of [cx - 24, cx + 14]) {
        for (const by of [135, 200, 265]) {
          g.fillStyle = INK; g.beginPath(); g.arc(bx, by, 7.5, 0, Math.PI * 2); g.fill();
        }
      }
      // Apron tie belt
      g.fillStyle = sec; g.fillRect(0, 326, W, 30);
      line(0, 326, W, 326, 4.5); line(0, 356, W, 356, 4.5);
      break;
    }

    case "hoodie": {
      // Cozy hoodie with neck rim, hanging drawstrings, and front kangaroo pocket
      g.strokeStyle = INK; g.lineWidth = 5;
      g.beginPath(); g.ellipse(cx, 72, 66, 30, 0, 0, Math.PI); g.stroke();
      // Drawstrings
      line(cx - 22, 98, cx - 26, 205, 6.5, sec);
      line(cx + 22, 98, cx + 26, 195, 6.5, sec);
      line(cx - 22, 98, cx - 26, 205, 2.2, INK);
      line(cx + 22, 98, cx + 26, 195, 2.2, INK);
      // Kangaroo pocket
      g.fillStyle = "rgba(0,0,0,0.10)";
      g.beginPath();
      g.moveTo(cx - 66, 295); g.lineTo(cx + 66, 295);
      g.lineTo(cx + 88, 395); g.lineTo(cx - 88, 395); g.closePath();
      g.fill(); g.strokeStyle = INK; g.lineWidth = 4.5; g.stroke();
      // Ribbed hem
      g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, 425, W, 87);
      line(0, 425, W, 425, 4);
      break;
    }

    case "sweater": {
      // Crisp shirt collar peeking out + bold varsity/rugby chest stripe!
      g.fillStyle = sec;
      g.fillRect(0, 175, W, 56);
      line(0, 175, W, 175, 4.5); line(0, 231, W, 231, 4.5);
      if (acc) {
        g.fillStyle = acc;
        g.fillRect(0, 235, W, 20);
        line(0, 255, W, 255, 3.5);
      }
      // White collar peeking under chin
      g.fillStyle = "#ffffff";
      g.beginPath(); g.moveTo(cx - 52, 54); g.lineTo(cx - 18, 98); g.lineTo(cx, 74); g.lineTo(cx + 18, 98); g.lineTo(cx + 52, 54); g.closePath();
      g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      break;
    }

    case "dress": {
      // Clean collar + crisp waist belt + subtle pleat lines
      g.fillStyle = sec;
      g.beginPath(); g.moveTo(cx - 56, 52); g.lineTo(cx - 16, 108); g.lineTo(cx, 80); g.lineTo(cx + 16, 108); g.lineTo(cx + 56, 52); g.closePath();
      g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      g.fillStyle = acc; g.fillRect(0, 290, W, 34);
      line(0, 290, W, 290, 4.5); line(0, 324, W, 324, 4.5);
      for (const ox of [-48, 0, 48]) line(cx + ox, 328, cx + ox * 1.2, 470, 3.5, "rgba(30,22,40,0.4)");
      break;
    }

    case "casual":
    default: {
      // Open jacket over contrasting tee
      g.fillStyle = sec;
      g.fillRect(cx - 46, 50, 92, H - 50);
      line(cx - 46, 50, cx - 46, H, 5);
      line(cx + 46, 50, cx + 46, H, 5);
      // Collar trim + side pockets
      rr(g, cx + 62, 168, 42, 42, 5); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      break;
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  CACHE.set(key, tex);
  return tex;
}
