import * as T from "three";
import {NOINK} from "../../../templates/bridge/ink";
import type {Point} from "./props";
import type {SHOTS} from "./story";

type ShotId=(typeof SHOTS)[number]["id"];
type SceneLight={
  sky: string;
  ground: string;
  ambient: number;
  key: readonly [color: string, intensity: number, position: Point];
  fill: readonly [color: string, intensity: number];
};

export const LIGHTING: Record<ShotId, SceneLight> = {
  cart: {
    sky:"#c9defb", ground:"#838ca8", ambient:1.44,
    key:["#ffeecd",2.85,[-4.8,7.0,5.5]], fill:["#93c1ff",.42],
  },
  desk: {
    sky:"#b0bbef", ground:"#7172ad", ambient:1.22,
    key:["#ffe9d7",.45,[-3.0,3.8,6.0]], fill:["#9bbdff",.55],
  },
  checkout: {
    sky:"#b8cafa", ground:"#666e99", ambient:1.28,
    key:["#ffe6d2",.72,[-4.1,4.8,5.7]], fill:["#9faeff",.35],
  },
  receipt: {
    sky:"#c6d2fa", ground:"#727ba7", ambient:1.20,
    key:["#fff1df",.8,[-4.0,6.7,4.4]], fill:["#9bbaff",.40],
  },
  street: {
    sky:"#c7d7ff", ground:"#979ab0", ambient:1.55,
    key:["#ffeac7",3.20,[-7.4,6.2,5.5]], fill:["#bfd7ff",.44],
  },
  reward: {
    sky:"#b3c1ed", ground:"#7078a4", ambient:1.26,
    key:["#fff1df",.68,[-3.0,4.3,5.3]], fill:["#9cb6fc",.34],
  },
};

export function spotlight(
  parent: T.Object3D, color: string, intensity: number, position: Point, aim: Point,
  angle: number, penumbra: number,
) {
  const light = new T.SpotLight(color,intensity,12,angle,penumbra,2);
  light.position.set(...position);
  light.target.position.set(...aim);
  parent.add(light,light.target);
  return light;
}

export function shadowProps(root: T.Object3D) {
  root.traverse(node=>{
    if (node instanceof T.Mesh && node.material instanceof T.MeshLambertMaterial) {
      node.castShadow=true;
      node.receiveShadow=true;
    }
  });
}

export function streetSky(root: T.Group) {
  const material = new T.ShaderMaterial({
    uniforms:{
      horizon:{value:new T.Color("#b9dcfa")},
      zenith:{value:new T.Color("#528bd8")},
    },
    side:T.BackSide,
    depthWrite:false,
    vertexShader:`
      varying vec3 skyPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        skyPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader:`
      uniform vec3 horizon;
      uniform vec3 zenith;
      varying vec3 skyPosition;
      void main() {
        float height = normalize(skyPosition - cameraPosition).y;
        gl_FragColor = vec4(mix(horizon, zenith, smoothstep(-0.09, 0.36, height)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new T.Mesh(new T.SphereGeometry(32,24,12),material);
  sky.renderOrder=-1;
  sky.layers.set(NOINK);
  root.add(sky);
}
