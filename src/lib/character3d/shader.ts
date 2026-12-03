// Stylized 3D toon shading + clip-space consistent inverted-hull ink outline for rigged 3D characters.
// Keeps white heads crisp and bright (V ~0.95 lit, soft lavender crescent in shade), clothes richly shaded,
// optional specular glints on glossy hats/glasses/badges, and variable-weight bottom-heavy dark plum ink outlines.
import * as THREE from "three";
import { LFB } from "../../../templates/bridge/shade";
import { NOINK } from "../../../templates/bridge/ink";

export const CHAR_INK_HEX = "#201528";

export const CHAR3D_UNIFORMS = {
  uLitCol: { value: new THREE.Vector3(1.14, 1.12, 1.09) },
  uShadeCol: { value: new THREE.Vector3(0.62, 0.62, 0.74) },
  uHeadLit: { value: new THREE.Vector3(1.10, 1.10, 1.10) },
  uHeadShade: { value: new THREE.Vector3(0.87, 0.85, 0.93) },
  uRimCol: { value: new THREE.Vector3(1.0, 0.97, 0.92) },
  uRimStrength: { value: 0.16 },
  uOutlineRes: { value: new THREE.Vector2(1080, 1920) },
};

export type Toon3DOpts = {
  color?: THREE.ColorRepresentation;
  map?: THREE.Texture | null;
  isHead?: boolean;
  specular?: number;      // 0 = matte cloth/skin, 0.3..0.8 = glossy hat/metal/glasses
  shininess?: number;     // specular sharpness (default 28)
  rim?: number;           // multiplier on scene rim light (default 1.0)
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
};

const TOON3D_DECL = /* glsl */ `
#include <common>
uniform vec3 uLitCol;
uniform vec3 uShadeCol;
uniform vec3 uHeadLit;
uniform vec3 uHeadShade;
uniform vec3 uRimCol;
uniform float uRimStrength;
uniform float uIsHead;
uniform float uSpecAmt;
uniform float uSpecPow;
uniform float uRimAmt;
`;

const TOON3D_LIGHT = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{
  vec3 sunV = normalize( directionalLights[ 0 ].direction );
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  vec3 N = normalize( geometryNormal );
  vec3 V = normalize( geometryViewDir );

  float ndl = dot( N, sunV );
  // Soft stylized crescent terminator (head flat-white across front with soft crescent on far edge, matching Rick's Clips)
  float termLo = mix( -0.18, -0.42, uIsHead );
  float termHi = mix( 0.42, 0.16, uIsHead );
  float formTerm = smoothstep( termLo, termHi, ndl );
  // Receive real 3D cast shadows (head shadow on torso, hat brim shadow on forehead)
  float shadowFloor = mix( 0.28, 0.64, uIsHead );
  float sunTerm = formTerm * mix( shadowFloor, 1.0, sunVis );

  // Subtle top-down sky bounce so top of head/shoulders reads bright
  float skyFill = mix( 0.90, 1.04, 0.5 + 0.5 * dot( N, upV ) );
  vec3 litC = mix( uLitCol, uHeadLit, uIsHead );
  vec3 shdC = mix( uShadeCol, uHeadShade, uIsHead );

  vec3 shade = mix( shdC, litC, sunTerm ) * skyFill;
  // Soft inner rim highlight on grazing silhouette edges facing light or sky
  float fresnel = pow( clamp( 1.0 - max( dot( N, V ), 0.0 ), 0.0, 1.0 ), 2.6 );
  float rimMask = smoothstep( -0.2, 0.5, ndl + 0.35 ) * mix( 0.35, 1.0, sunVis );
  vec3 rimAdd = uRimCol * ( fresnel * uRimStrength * uRimAmt * rimMask );

  // Clean stylized specular highlight for glossy hats, glasses, badges
  vec3 specAdd = vec3( 0.0 );
  if ( uSpecAmt > 0.001 ) {
    vec3 H = normalize( sunV + V );
    float sp = pow( max( dot( N, H ), 0.0 ), uSpecPow );
    float spStep = smoothstep( 0.18, 0.55, sp ) * sunVis;
    specAdd = uRimCol * ( spStep * uSpecAmt * 0.55 );
  }

  // Keep any point/spot practical lights (e.g. desk lamps, glowing monitors) adding gently
  vec3 extraLights = max( reflectedLight.directDiffuse - diffuseColor.rgb * max( ndl, 0.0 ) * directionalLights[ 0 ].color * sunVis * 0.3183, vec3( 0.0 ) );
  reflectedLight.directDiffuse = diffuseColor.rgb * shade + extraLights * 0.65 + rimAdd + specAdd;
  reflectedLight.indirectDiffuse = vec3( 0.0 );
}
#endif
`;

export function makeToon3D(opts: Toon3DOpts = {}): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    color: opts.color ?? "#ffffff",
    map: opts.map ?? null,
    side: opts.side ?? THREE.FrontSide,
    emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
  });
  const isHead = opts.isHead ? 1 : 0;
  const specAmt = opts.specular ?? 0;
  const specPow = opts.shininess ?? 28;
  const rimAmt = opts.rim ?? 1;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, CHAR3D_UNIFORMS, {
      uIsHead: { value: isHead },
      uSpecAmt: { value: specAmt },
      uSpecPow: { value: specPow },
      uRimAmt: { value: rimAmt },
    });
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", TOON3D_DECL)
      .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + TOON3D_LIGHT);
  };
  mat.customProgramCacheKey = () => `charToon3D_${isHead}_${specAmt.toFixed(2)}_${specPow}_${rimAmt.toFixed(2)}`;
  return mat;
}

const HULL_VERT = /* glsl */ `
uniform vec2 uOutlineRes;
uniform float uOutlinePx;
uniform float uBottomWeight;
void main() {
  vec4 mvPos = modelViewMatrix * vec4( position, 1.0 );
  vec3 viewN = normalize( normalMatrix * normal );
  vec4 clipPos = projectionMatrix * mvPos;
  vec4 clipPosN = projectionMatrix * vec4( mvPos.xyz + viewN * 0.01, 1.0 );
  vec2 screenDir = clipPosN.xy / max( clipPosN.w, 1e-4 ) - clipPos.xy / max( clipPos.w, 1e-4 );
  float len = length( screenDir );
  vec2 dir = len > 1e-6 ? screenDir / len : vec2( 0.0 );
  // Bottom-right weighted thick-thin contour (2.5-3x heavier at bottom/chin than crown, matching Rick's Clips!)
  float weight = 1.0 + uBottomWeight * clamp( -viewN.y * 0.82 + viewN.x * 0.34, -0.45, 0.68 );
  // Scale outline smoothly relative to 1080x1920 reference height
  float scaleY = uOutlineRes.y / 1920.0;
  vec2 offsetNdc = dir * ( uOutlinePx * weight * scaleY ) * 2.0 / max( uOutlineRes, vec2( 1.0 ) );
  clipPos.xy += offsetNdc * clipPos.w;
  // Tiny depth push away from camera to prevent z-fighting on tight curves
  clipPos.z += 0.00018 * clipPos.w;
  gl_Position = clipPos;
}
`;

const HULL_FRAG = /* glsl */ `
uniform vec3 uInkColor;
void main() {
  gl_FragColor = vec4( uInkColor, 1.0 );
}
`;

/** Clip-space consistent BackSide inverted-hull ink material for bold hand-inked stick-figure 3D meshes. */
export function makeInkHull(pxAt1080 = 9.4, color: THREE.ColorRepresentation = CHAR_INK_HEX, bottomWeight = 0.54): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uOutlineRes: CHAR3D_UNIFORMS.uOutlineRes,
      uOutlinePx: { value: pxAt1080 },
      uBottomWeight: { value: bottomWeight },
      uInkColor: { value: new THREE.Color(color) },
    },
    vertexShader: HULL_VERT,
    fragmentShader: HULL_FRAG,
    side: THREE.BackSide,
    depthWrite: true,
    depthTest: true,
  });
  return m;
}

/** Attach a matching inverted-hull ink mesh to any smooth 3D geometry and assign both to NOINK layer. */
export function addInkedMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  outlinePx = 5.2,
  castShadow = true,
  receiveShadow = true,
): { mesh: THREE.Mesh; hull: THREE.Mesh } {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.layers.set(NOINK);
  parent.add(mesh);

  const hull = new THREE.Mesh(geo, makeInkHull(outlinePx));
  hull.castShadow = false;
  hull.receiveShadow = false;
  hull.layers.set(NOINK);
  hull.onBeforeRender = (renderer) => {
    const rt = renderer.getRenderTarget();
    const w = rt ? rt.width : renderer.domElement.width;
    const h = rt ? rt.height : renderer.domElement.height;
    CHAR3D_UNIFORMS.uOutlineRes.value.set(w, h);
  };
  parent.add(hull);
  return { mesh, hull };
}

/** Sync character 3D lighting mood with the active scene preset. */
export function setChar3DLight(preset: "day" | "golden" | "interior_warm" | "interior_cool" | "night") {
  const U = CHAR3D_UNIFORMS;
  if (preset === "day") {
    U.uLitCol.value.set(1.18, 1.15, 1.10);
    U.uShadeCol.value.set(0.58, 0.58, 0.72);
    U.uHeadLit.value.set(1.12, 1.11, 1.10);
    U.uHeadShade.value.set(0.84, 0.83, 0.92);
    U.uRimCol.value.set(1.0, 0.98, 0.94);
    U.uRimStrength.value = 0.18;
  } else if (preset === "golden") {
    U.uLitCol.value.set(1.26, 1.00, 0.78);
    U.uShadeCol.value.set(0.46, 0.44, 0.70);
    U.uHeadLit.value.set(1.16, 1.06, 0.94);
    U.uHeadShade.value.set(0.76, 0.73, 0.90);
    U.uRimCol.value.set(1.4, 0.95, 0.55);
    U.uRimStrength.value = 0.42;
  } else if (preset === "interior_warm") {
    U.uLitCol.value.set(1.18, 1.10, 0.98);
    U.uShadeCol.value.set(0.54, 0.52, 0.66);
    U.uHeadLit.value.set(1.12, 1.09, 1.04);
    U.uHeadShade.value.set(0.82, 0.80, 0.88);
    U.uRimCol.value.set(1.15, 0.98, 0.78);
    U.uRimStrength.value = 0.24;
  } else if (preset === "interior_cool") {
    U.uLitCol.value.set(1.10, 1.14, 1.20);
    U.uShadeCol.value.set(0.52, 0.56, 0.72);
    U.uHeadLit.value.set(1.08, 1.11, 1.14);
    U.uHeadShade.value.set(0.80, 0.83, 0.92);
    U.uRimCol.value.set(0.92, 0.98, 1.15);
    U.uRimStrength.value = 0.24;
  } else {
    // night
    U.uLitCol.value.set(0.88, 0.92, 1.15);
    U.uShadeCol.value.set(0.38, 0.40, 0.66);
    U.uHeadLit.value.set(0.98, 1.00, 1.12);
    U.uHeadShade.value.set(0.68, 0.70, 0.90);
    U.uRimCol.value.set(0.75, 0.85, 1.35);
    U.uRimStrength.value = 0.36;
  }
}
