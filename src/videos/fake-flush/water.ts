import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import {ease} from "./story";

// Radius at each height on the inside of the ceramic. The surface meets the same profile at every level.
const DRAIN_LIP_HEIGHT = .316;
export const BOWL_INTERIOR = [
  [.281, .511], [.255, .449], [.218, .393], [.163, .343], [.083, DRAIN_LIP_HEIGHT], [.001, .315],
] as const;

export type FlushProfile = "standard" | "fast-drain";

function insideRadius(height: number) {
  for (let i = 0; i < BOWL_INTERIOR.length - 1; i++) {
    const [upperRadius, upper] = BOWL_INTERIOR[i];
    const [lowerRadius, lower] = BOWL_INTERIOR[i + 1];
    if (height >= lower) return T.MathUtils.lerp(lowerRadius, upperRadius, (height - lower) / (upper - lower));
  }
  return 0;
}

const vertexShader = /* glsl */ `
  varying vec2 vBowl;
  void main() {
    vBowl = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 water;
  uniform vec3 deep;
  uniform vec3 whiteWater;
  uniform float age;
  uniform float rush;
  uniform float refill;
  varying vec2 vBowl;
  void main() {
    vec2 p = vBowl;
    float r = length(p);
    float motion = max(rush, refill * 0.56);
    float turn = atan(p.y, p.x + 0.0001) - (age * 4.5 - age * age * 0.54);
    float curl = 4.0 * turn + r * 19.0;
    float crests = sin(curl + sin(r * 13.0 + age * 6.0) * 0.67);
    float strands = sin(7.0 * turn + r * 30.0 + sin(curl) * 0.38);
    float edge = smoothstep(0.13, 0.94, r);
    vec3 surface = mix(deep, water, 0.35 + edge * 0.45 + 0.16 * p.y);
    surface = mix(surface, deep, 0.18 * motion * (0.5 - 0.5 * crests));
    float broken = smoothstep(0.08, 0.70, sin(turn * 3.0 - r * 11.0));
    float foam = smoothstep(0.50, 0.96, crests) * (0.37 + 0.63 * broken);
    foam += 0.24 * smoothstep(0.65, 0.98, strands);
    foam *= motion * smoothstep(0.10, 0.33, r) * (1.0 - smoothstep(0.88, 0.99, r));
    float centerRipples = sin(56.0 * r - age * 20.0) * refill * (1.0 - r);
    surface += vec3(0.021, 0.039, 0.050) * centerRipples;

    // Crisp overhead strip reflections stay glass-still when idle and shatter as the real flush moves.
    vec2 reflected = p + motion * vec2(0.052 * sin(p.y * 21.0 + age * 7.5), 0.044 * cos(p.x * 31.0 - age * 6.5));
    float across = reflected.x * 0.42 + reflected.y;
    float light = exp(-pow(abs(across - 0.24) * 25.0, 2.0)) * exp(-pow(abs(reflected.x + 0.19) * 2.25, 4.0));
    light += 0.56 * exp(-pow(abs(across - 0.44) * 38.0, 2.0)) * exp(-pow(abs(reflected.x + 0.23) * 3.20, 4.0));
    float meniscus = smoothstep(0.93, 0.992, r) * (0.40 + 0.42 * p.y);
    float highlight = min(0.84, foam * 0.85 + light * (0.56 - 0.42 * motion) + meniscus * 0.22);
    gl_FragColor = vec4(mix(surface, whiteWater, highlight), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class BowlWater {
  readonly surface: T.Mesh<T.CircleGeometry, T.ShaderMaterial>;

  constructor(vintage: boolean) {
    this.surface = new T.Mesh(new T.CircleGeometry(1, 64), new T.ShaderMaterial({
      uniforms: {
        water: {value: new T.Color(vintage ? "#62a5ab" : "#6ebac8")},
        deep: {value: new T.Color(vintage ? "#387684" : "#408798")},
        whiteWater: {value: new T.Color("#e4fcf7")},
        age: {value: 0}, rush: {value: 0}, refill: {value: 0},
      },
      vertexShader, fragmentShader, toneMapped: false,
    }));
    this.surface.rotation.x = -Math.PI / 2;
    this.surface.layers.set(NOINK);
    this.update(-1);
  }

  update(age: number, profile: FlushProfile = "standard") {
    const time = T.MathUtils.clamp(age, 0, 2.18);
    const fast = profile === "fast-drain";
    const rise = ease(time, .015, fast ? .12 : .28);
    const drawDown = fast ? ease(time, .12, .49) : ease(time, .28, .92);
    const fill = fast ? ease(time, 1.24, 1.96) : ease(time, 1.00, 2.10);
    const drawDepth = fast ? .129 : .099;
    const level = .416 + .028 * rise - drawDepth * drawDown + (drawDepth - .028) * fill;
    // Extend just into the bowl so a ray sees porcelain or water at the join through the entire flush.
    const radius = insideRadius(level) + .002;
    this.surface.visible = level > DRAIN_LIP_HEIGHT;
    this.surface.position.y = level;
    this.surface.scale.set(radius, radius * 1.22, 1);
    const {uniforms} = this.surface.material;
    uniforms.age.value = time;
    uniforms.rush.value = fast ? ease(time, .015, .13) - ease(time, .27, .51)
      : ease(time, .02, .32) - ease(time, .69, 1.42);
    uniforms.refill.value = fast ? ease(time, 1.24, 1.47) - ease(time, 1.66, 1.98)
      : ease(time, .94, 1.25) - ease(time, 1.50, 2.16);
  }
}
