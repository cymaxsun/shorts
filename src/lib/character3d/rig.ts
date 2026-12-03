// Articulated 3D Rick's-Clips Character Rig (pure-white 3D egg head, sculpted 3D bean torso,
// real 3D noodle IK/FK arms & legs, 3D ink-dot hand sockets for holding props, curved animated face,
// sculpted 3D hair/hats/accessories, and clip-space consistent inverted-hull ink outlines).
import * as THREE from "three";
import { NOINK } from "../../../templates/bridge/ink";
import { addInkedMesh, CHAR_INK_HEX, makeToon3D } from "./shader";
import { FaceState, FaceTexturePool } from "./faces";
import { getOutfitTexture, OutfitSpec } from "./outfits";
import { buildAccessories, buildHair, buildHat, HeadgearSpec } from "./headgear";

export type V3 = [number, number, number];

export type CharacterBuild = "adult" | "stout" | "tall" | "kid";

export type CharacterSpec = {
  build?: CharacterBuild;
  headColor?: string;       // Default "#fcfcfc" (Rick's Clips crisp pure white so faces POP!)
  limbColor?: string;       // Default "#1d1626"
  outfit: OutfitSpec;
  headgear?: HeadgearSpec;
  face?: Partial<FaceState>;
};

// Measured Rick's Clips stick-figure proportions: total ~3.5 head heights, slim vertical pill torso (0.58-0.68x head W),
// long slender stick legs (~1.45 HH), big expressive squashed-oval pure-white head!
const BUILDS: Record<CharacterBuild, { headR: number; torsoH: number; torsoR: number; legH: number; scale: number }> = {
  adult: { headR: 0.248, torsoH: 0.50, torsoR: 0.142, legH: 0.68, scale: 1.0 },
  stout: { headR: 0.248, torsoH: 0.52, torsoR: 0.168, legH: 0.64, scale: 1.02 },
  tall:  { headR: 0.240, torsoH: 0.54, torsoR: 0.136, legH: 0.74, scale: 1.04 },
  kid:   { headR: 0.236, torsoH: 0.38, torsoR: 0.126, legH: 0.46, scale: 0.92 },
};

/** Build a sleek vertical stick-figure pill/bean torso (narrower than head, smooth semicircular top & bottom). */
function makeTorsoGeometry(h: number, r: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const capBot = 0.22; // semicircular rounded bottom pill
  const capTop = 0.18; // snug rounded top hidden under chin
  const rBot = r * 1.02;
  const rTop = r * 0.86;

  // 1. Smooth rounded pill bottom
  const botSteps = 10;
  for (let i = 0; i <= botSteps; i++) {
    const a = (i / botSteps) * (Math.PI * 0.5);
    const rad = Math.max(0.001, Math.sin(a) * rBot);
    const y = (1 - Math.cos(a)) * (h * capBot);
    pts.push(new THREE.Vector2(rad, y));
  }
  // 2. Sleek vertical bean middle (very slight low fullness, slim stick-figure silhouette)
  const midSteps = 10;
  for (let i = 1; i < midSteps; i++) {
    const u = i / midSteps;
    const y = h * (capBot + u * (1 - capBot - capTop));
    const rad = rBot + (rTop - rBot) * (u ** 1.15);
    pts.push(new THREE.Vector2(rad, y));
  }
  // 3. Smooth rounded top cap under chin
  const topSteps = 8;
  for (let i = 0; i <= topSteps; i++) {
    const a = (i / topSteps) * (Math.PI * 0.5);
    const rad = Math.max(0.001, Math.cos(a) * rTop);
    const y = h * (1 - capTop) + Math.sin(a) * (h * capTop);
    pts.push(new THREE.Vector2(rad, y));
  }

  // phiStart = -PI puts u=0.5 directly at +Z (front center!)
  const geo = new THREE.LatheGeometry(pts, 36, -Math.PI, Math.PI * 2);
  geo.scale(1.0, 1.0, 0.82);
  geo.computeVertexNormals();
  return geo;
}

/** Smooth 3D noodle limb (quadratic Bezier tube with twist-free parallel transport & zero per-frame allocations). */
class NoodleLimb {
  public mesh: THREE.Mesh;
  public startCap: THREE.Mesh;
  public endCap: THREE.Mesh;
  private geo: THREE.BufferGeometry;
  private segs = 14;
  private radSegs = 10;
  private radius: number;
  private posAttr: THREE.BufferAttribute;
  private nrmAttr: THREE.BufferAttribute;
  private p0 = new THREE.Vector3();
  private p1 = new THREE.Vector3();
  private p2 = new THREE.Vector3();
  private pt = new THREE.Vector3();
  private tan = new THREE.Vector3();
  private prevTan = new THREE.Vector3();
  private nrm = new THREE.Vector3();
  private bin = new THREE.Vector3();
  private rotQ = new THREE.Quaternion();
  private altZ = new THREE.Vector3(0, 0, 1);
  private up = new THREE.Vector3(0, 1, 0);

  constructor(parent: THREE.Object3D, radius: number, endRadius: number, mat: THREE.Material) {
    this.radius = radius;
    const rings = this.segs + 1;
    const vertsPerRing = this.radSegs + 1;
    const vCount = rings * vertsPerRing;
    const positions = new Float32Array(vCount * 3);
    const normals = new Float32Array(vCount * 3);
    const indices: number[] = [];
    for (let i = 0; i < this.segs; i++) {
      for (let j = 0; j < this.radSegs; j++) {
        const a = i * vertsPerRing + j;
        const b = (i + 1) * vertsPerRing + j;
        const c = (i + 1) * vertsPerRing + (j + 1);
        const d = i * vertsPerRing + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
    this.geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.nrmAttr = new THREE.BufferAttribute(normals, 3);
    this.geo.setAttribute("position", this.posAttr);
    this.geo.setAttribute("normal", this.nrmAttr);
    this.geo.setIndex(indices);

    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(NOINK);
    parent.add(this.mesh);

    this.startCap = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), mat);
    this.startCap.castShadow = true;
    this.startCap.layers.set(NOINK);
    parent.add(this.startCap);

    this.endCap = new THREE.Mesh(new THREE.SphereGeometry(endRadius, 14, 10), mat);
    this.endCap.castShadow = true;
    this.endCap.layers.set(NOINK);
    parent.add(this.endCap);
  }

  setCurve(a: V3, mid: V3, b: V3) {
    this.p0.set(...a);
    this.p1.set(...mid);
    this.p2.set(...b);

    const pos = this.posAttr.array as Float32Array;
    const nrm = this.nrmAttr.array as Float32Array;
    let idx = 0;

    for (let i = 0; i <= this.segs; i++) {
      const t = i / this.segs;
      const s = 1 - t;
      this.pt.set(
        s * s * this.p0.x + 2 * s * t * this.p1.x + t * t * this.p2.x,
        s * s * this.p0.y + 2 * s * t * this.p1.y + t * t * this.p2.y,
        s * s * this.p0.z + 2 * s * t * this.p1.z + t * t * this.p2.z,
      );
      this.tan.set(
        2 * s * (this.p1.x - this.p0.x) + 2 * t * (this.p2.x - this.p1.x),
        2 * s * (this.p1.y - this.p0.y) + 2 * t * (this.p2.y - this.p1.y),
        2 * s * (this.p1.z - this.p0.z) + 2 * t * (this.p2.z - this.p1.z),
      );
      if (this.tan.lengthSq() < 1e-8) this.tan.set(0, -1, 0);
      else this.tan.normalize();

      // Parallel-transport frame along the Bezier curve -> zero sudden 90-deg twist artifacts!
      if (i === 0) {
        const ref = Math.abs(this.tan.y) > 0.9 ? this.altZ : this.up;
        this.nrm.crossVectors(ref, this.tan).normalize();
      } else {
        this.rotQ.setFromUnitVectors(this.prevTan, this.tan);
        this.nrm.applyQuaternion(this.rotQ).normalize();
      }
      this.bin.crossVectors(this.tan, this.nrm).normalize();
      this.prevTan.copy(this.tan);

      for (let j = 0; j <= this.radSegs; j++) {
        const ang = (j / this.radSegs) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const nx = this.nrm.x * ca + this.bin.x * sa;
        const ny = this.nrm.y * ca + this.bin.y * sa;
        const nz = this.nrm.z * ca + this.bin.z * sa;
        pos[idx]     = this.pt.x + nx * this.radius;
        pos[idx + 1] = this.pt.y + ny * this.radius;
        pos[idx + 2] = this.pt.z + nz * this.radius;
        nrm[idx]     = nx;
        nrm[idx + 1] = ny;
        nrm[idx + 2] = nz;
        idx += 3;
      }
    }
    this.posAttr.needsUpdate = true;
    this.nrmAttr.needsUpdate = true;
    this.startCap.position.copy(this.p0);
    this.endCap.position.copy(this.p2);
  }
}

export type CharacterPose = {
  bobY?: number;          // vertical pelvis bounce (m)
  torsoLeanX?: number;    // forward (+)/back (-) tilt in rad
  torsoLeanZ?: number;    // side lean in rad
  torsoYaw?: number;      // waist twist in rad
  headYaw?: number;       // turn left (+)/right (-) in rad
  headPitch?: number;     // nod down (+)/up (-) in rad
  headRoll?: number;      // expressive head tilt in rad
  // Hand targets in torso-local space (x: right +, y: height from torso bottom, z: forward +)
  leftHand?: V3;
  leftElbow?: V3;
  rightHand?: V3;
  rightElbow?: V3;
  // Foot targets in root-local space (y=0 is ground!)
  leftFoot?: V3;
  leftKnee?: V3;
  leftFootYaw?: number;
  rightFoot?: V3;
  rightKnee?: V3;
  rightFootYaw?: number;
  // Facial expression override
  face?: Partial<FaceState>;
};

export class Character3D {
  public readonly root = new THREE.Group();
  public readonly pelvis = new THREE.Group();
  public readonly torsoGroup = new THREE.Group();
  public readonly headGroup = new THREE.Group();
  /** Parent any 3D prop directly onto leftHandSocket / rightHandSocket so the character holds it in 3D space! */
  public readonly leftHandSocket = new THREE.Group();
  public readonly rightHandSocket = new THREE.Group();

  private leftArm: NoodleLimb;
  private rightArm: NoodleLimb;
  private leftLeg: NoodleLimb;
  private rightLeg: NoodleLimb;
  private leftFootMesh: THREE.Mesh;
  private rightFootMesh: THREE.Mesh;
  private facePool: FaceTexturePool;
  private baseFace: FaceState;
  private dims: { headR: number; torsoH: number; torsoR: number; legH: number; scale: number };

  constructor(spec: CharacterSpec) {
    const dims = BUILDS[spec.build ?? "adult"];
    this.dims = dims;
    this.root.scale.setScalar(dims.scale);
    this.root.add(this.pelvis);

    this.pelvis.position.set(0, dims.legH, 0);
    this.pelvis.add(this.torsoGroup);

    // 1. Sleek Stick-Figure Pill Torso with bold UV-mapped outfit + thick hand-inked outline
    const torsoGeo = makeTorsoGeometry(dims.torsoH, dims.torsoR);
    const outfitTex = getOutfitTexture(spec.outfit);
    const torsoMat = makeToon3D({ map: outfitTex, specular: 0.0, rim: 0.65 });
    addInkedMesh(this.torsoGroup, torsoGeo, torsoMat, 9.2, true, true);

    // 2. Pure-White Squashed-Oval Stick-Figure Head (sits directly overlapping pill top, ZERO neck!)
    this.headGroup.position.set(0, dims.torsoH + dims.headR * 0.72, 0.01);
    this.torsoGroup.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(dims.headR, 32, 24);
    headGeo.scale(1.0, 0.92, 0.92);
    const headMat = makeToon3D({ color: spec.headColor ?? "#fdfdfd", isHead: true, rim: 0.45 });
    addInkedMesh(this.headGroup, headGeo, headMat, 10.2, true, true);

    // 3. Curved Spherical Front Face Patch (wraps cleanly around the 3D head as it turns!)
    this.facePool = new FaceTexturePool();
    const hasBrim = !!spec.headgear?.hat && ["police_cap", "fedora", "baseball_cap", "hardhat", "bowler"].includes(spec.headgear.hat);
    this.baseFace = { expr: "deadpan", brim: hasBrim, ...(spec.face ?? {}) };
    this.facePool.update(this.baseFace);

    const faceGeo = new THREE.SphereGeometry(
      dims.headR * 1.012,
      28, 20,
      Math.PI * 0.5 - 0.82, 1.64,
      Math.PI * 0.5 - 0.74, 1.48,
    );
    faceGeo.scale(1.0, 0.92, 0.92);
    const faceMat = new THREE.MeshBasicMaterial({
      map: this.facePool.tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.layers.set(NOINK);
    faceMesh.renderOrder = 2;
    this.headGroup.add(faceMesh);

    // 4. Low-Profile Bold-Inked Hair, Hats & Accessories
    if (spec.headgear) {
      buildHair(this.headGroup, spec.headgear.hair ?? "none", spec.headgear.hairColor, spec.headgear.hairClip);
      buildHat(this.headGroup, spec.headgear.hat ?? "none", spec.headgear.hatColor, spec.headgear.hatBand);
      buildAccessories(this.headGroup, this.torsoGroup, spec.headgear.accessories, spec.headgear.bowtieColor);
    }

    // 5. True Stick-Figure Limbs (slender matte plum-black strokes, tiny ink-dot hands, thin bent-line tick feet!)
    const limbMat = new THREE.MeshBasicMaterial({ color: spec.limbColor ?? CHAR_INK_HEX });
    this.leftArm = new NoodleLimb(this.torsoGroup, 0.0155, 0.025, limbMat);
    this.rightArm = new NoodleLimb(this.torsoGroup, 0.0155, 0.025, limbMat);
    this.torsoGroup.add(this.leftHandSocket, this.rightHandSocket);

    this.leftLeg = new NoodleLimb(this.root, 0.0165, 0.0165, limbMat);
    this.rightLeg = new NoodleLimb(this.root, 0.0165, 0.0165, limbMat);

    // Sleek stick-figure foot ticks (thin stroke extending from ankle, ZERO chunky oval boots!)
    const footGeo = new THREE.CapsuleGeometry(0.017, 0.068, 6, 10);
    footGeo.rotateX(Math.PI / 2);
    footGeo.translate(0, 0.017, 0.032);
    this.leftFootMesh = new THREE.Mesh(footGeo, limbMat);
    this.rightFootMesh = new THREE.Mesh(footGeo, limbMat);
    for (const fm of [this.leftFootMesh, this.rightFootMesh]) {
      fm.castShadow = true;
      fm.receiveShadow = false;
      fm.layers.set(NOINK);
      this.root.add(fm);
    }

    // Default natural standing pose
    this.setPose({});
  }

  setPose(p: CharacterPose) {
    const d = this.dims;
    const hipY = d.legH + (p.bobY ?? 0);
    this.pelvis.position.set(0, hipY, 0);
    this.torsoGroup.rotation.set(p.torsoLeanX ?? 0, p.torsoYaw ?? 0, p.torsoLeanZ ?? 0);
    this.headGroup.rotation.set(p.headPitch ?? 0, p.headYaw ?? 0, p.headRoll ?? 0);

    // Shoulders tucked neatly at top corners of the slim stick-figure pill torso (right under chin!)
    const shY = d.torsoH * 0.80;
    const shX = d.torsoR * 0.82;
    const lHand: V3 = p.leftHand ?? [-shX - 0.09, 0.04, 0.03];
    const rHand: V3 = p.rightHand ?? [shX + 0.09, 0.04, 0.03];
    const lElb: V3 = p.leftElbow ?? [-shX - 0.11, shY * 0.52, -0.02];
    const rElb: V3 = p.rightElbow ?? [shX + 0.11, shY * 0.52, -0.02];

    this.leftArm.setCurve([-shX, shY, 0], lElb, lHand);
    this.rightArm.setCurve([shX, shY, 0], rElb, rHand);
    this.leftHandSocket.position.set(...lHand);
    this.rightHandSocket.position.set(...rHand);

    // Slender stick legs in relaxed A-stance, starting slightly up inside the bottom curve of the pill torso
    const hipX = d.torsoR * 0.52;
    const lFoot: V3 = p.leftFoot ?? [-hipX - 0.05, 0, 0.02];
    const rFoot: V3 = p.rightFoot ?? [hipX + 0.05, 0, -0.01];
    const lKnee: V3 = p.leftKnee ?? [(lFoot[0] - hipX) * 0.5 - 0.025, hipY * 0.50, Math.max(lFoot[2], 0.03) + 0.03];
    const rKnee: V3 = p.rightKnee ?? [(rFoot[0] + hipX) * 0.5 + 0.025, hipY * 0.50, Math.max(rFoot[2], 0.03) + 0.03];

    this.leftLeg.setCurve([-hipX, hipY + 0.07, 0], lKnee, [lFoot[0], lFoot[1] + 0.018, lFoot[2]]);
    this.rightLeg.setCurve([hipX, hipY + 0.07, 0], rKnee, [rFoot[0], rFoot[1] + 0.018, rFoot[2]]);

    this.leftFootMesh.position.set(...lFoot);
    this.leftFootMesh.rotation.set(0, p.leftFootYaw ?? -0.45, 0);
    this.rightFootMesh.position.set(...rFoot);
    this.rightFootMesh.rotation.set(0, p.rightFootYaw ?? 0.45, 0);

    if (p.face) {
      this.facePool.update({ ...this.baseFace, ...p.face });
    }
  }

  setFace(patch: Partial<FaceState>) {
    this.facePool.update({ ...this.baseFace, ...patch });
  }

  dispose() {
    this.facePool.dispose();
  }
}
