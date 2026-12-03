import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry } from "three";
import { Block, GroundShadow } from "./sets";

type Vec = [number, number, number];
type Point = [number, number];
type Ring = [height: number | number[], width: number, front: number, back: number, center?: number];

const rim: Point[] = [[-0.62,1],[0.62,1],[1,0.50],[1,-0.48],
  [0.63,-1],[-0.63,-1],[-1,-0.48],[-1,0.50]];

function faceted(rings: Ring[]) {
  const levels = rings.map(([height, width, front, back, center = 0]) =>
    rim.map(([x, z], side): Vec => [
      center + x * width, typeof height === "number" ? height : height[side], z * (z > 0 ? front : back),
    ]));
  const faces: number[] = [];
  const triangle = (a: Vec, b: Vec, c: Vec) => faces.push(...a, ...b, ...c);
  for (let r = 1; r < levels.length; r++) {
    const low = levels[r - 1], high = levels[r];
    for (let i = 0; i < rim.length; i++) {
      const next = (i + 1) % rim.length;
      triangle(low[i], low[next], high[next]);
      triangle(low[i], high[next], high[i]);
    }
  }
  for (let i = 1; i < rim.length - 1; i++) {
    triangle(levels[0][0], levels[0][i + 1], levels[0][i]);
    triangle(levels.at(-1)![0], levels.at(-1)![i], levels.at(-1)![i + 1]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(faces, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function polygon(points: Point[]) {
  const contour = new Shape();
  contour.moveTo(...points[0]);
  for (const point of points.slice(1)) contour.lineTo(...point);
  contour.closePath();
  return new ShapeGeometry(contour);
}

const skin = "#d99e7e";
const coat = "#823950";
const slacks = "#332735";
const head = faceted([
  [-0.032,0.073,0.096,0.071], [0.003,0.129,0.124,0.107],
  [0.061,0.162,0.147,0.13], [0.128,0.183,0.150,0.14],
  [0.196,0.175,0.144,0.153], [0.258,0.153,0.119,0.145],
  [0.291,0.107,0.075,0.101],
]);
const hair = faceted([
  [[0.211,0.193,0.017,-0.05,-0.075,-0.088,-0.059,-0.015],0.188,0.153,0.166,-0.006],
  [[0.265,0.250,0.208,0.213,0.205,0.209,0.217,0.213],0.194,0.151,0.174,-0.009],
  [0.293,0.174,0.133,0.153,-0.011], [0.326,0.122,0.084,0.108,-0.023],
]);
const fringe = polygon([
  [-0.164,0.214],[-0.163,0.256],[-0.101,0.301],[-0.032,0.298],
  [0.067,0.26],[0.142,0.213],[0.156,0.175],[0.131,0.188],
  [0.059,0.205],[-0.06,0.253],[-0.125,0.239],
]);
const hairAccent = polygon([
  [-0.147,0.263],[-0.094,0.288],[-0.033,0.283],[0.068,0.25],
  [0.115,0.217],[0.043,0.243],[-0.038,0.267],[-0.092,0.272],
]);
const eye = polygon([[-0.052,0.001],[-0.021,0.016],[0.019,0.018],[0.051,0.007],
  [0.022,-0.013],[-0.017,-0.015]]);
const liner = polygon([[-0.052,0.004],[-0.022,0.017],[0.018,0.020],[0.053,0.015],
  [0.050,0.007],[0.019,0.013],[-0.019,0.011]]);
const brow = polygon([[-0.054,-0.002],[-0.021,0.008],[0.014,0.012],
  [0.055,-0.002],[0.013,0.005],[-0.023,0.001],[-0.052,-0.009]]);
const lip = polygon([[-0.051,0.008],[-0.016,0.007],[0,0.013],[0.021,0.008],
  [0.054,0.014],[0.030,-0.007],[0.002,-0.015],[-0.024,-0.009]]);
const smile = polygon([[-0.051,0.007],[-0.025,0.002],[0.002,0.001],
  [0.031,0.005],[0.053,0.013],[0.031,0.002],[0.003,-0.004],[-0.025,-0.002]]);
const jacket = faceted([
  [0.913,0.193,0.101,0.105], [1.008,0.173,0.108,0.109],
  [1.126,0.151,0.118,0.111], [1.236,0.186,0.120,0.113],
  [1.366,0.222,0.088,0.087], [1.419,0.105,0.062,0.072],
]);
const lapel = polygon([[0.036,1.406],[0.111,1.379],[0.135,1.299],[0.103,1.303],
  [0.113,1.258],[0.015,1.176],[0.067,1.319]]);
const shirt = polygon([[-0.059,1.413],[0.059,1.413],[0.076,1.350],[0,1.188],[-0.073,1.350]]);

function Surface({ geometry, color, at = [0,0,0], flipped = false }: {
  geometry: BufferGeometry; color: string; at?: Vec; flipped?: boolean;
}) {
  return <mesh geometry={geometry} position={at} scale={[flipped ? -1 : 1, 1, 1]} dispose={null}>
    <meshStandardMaterial color={color} roughness={0.83}/>
  </mesh>;
}

function SpyFace({ glance, wink, tilt }: { glance: number; wink: number; tilt: number }) {
  return (
    <group position={[0,1.515,0]} rotation={[0.01,glance,-0.023 + tilt]}>
      <Surface geometry={head} color={skin}/>
      <Surface geometry={hair} color="#292633"/>
      <Surface geometry={fringe} color="#353041" at={[0,0,0.156]}/>
      <Surface geometry={hairAccent} color="#4d4152" at={[0,0,0.159]}/>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.172,0.066,0.064]} scale={[0.028,0.050,0.029]}>
            <icosahedronGeometry args={[1, 0]}/><meshStandardMaterial color={skin}/>
          </mesh>
          <mesh position={[side * 0.189,0.033,0.084]} scale={[0.017,0.021,0.016]}>
            <icosahedronGeometry args={[1, 0]}/><meshStandardMaterial color="#edba73" metalness={0.32} roughness={0.37}/>
          </mesh>
          <Surface geometry={brow} color="#412b35" at={[side * 0.074,0.171,0.150]} flipped={side < 0}/>
          <group position={[side * 0.074,0.123,0.1505]} scale={[1,side < 0 ? 1 - 0.92 * wink : 1,1]}
            rotation={[0,side * 0.15,0]}>
            <Surface geometry={eye} color="#fae8da" at={[0,0,0.003]} flipped={side < 0}/>
            <mesh position={[0.007,0.0005,0.006]}>
              <circleGeometry args={[0.014,10]}/><meshStandardMaterial color="#4f3132"/>
            </mesh>
            <mesh position={[0.0108,0.0056,0.007]}>
              <circleGeometry args={[0.0042,6]}/><meshBasicMaterial color="#fff0dd"/>
            </mesh>
            <Surface geometry={liner} color="#3a2531" at={[0,0,0.008]} flipped={side < 0}/>
          </group>
        </group>
      ))}
      <mesh position={[0,0.082,0.149]} scale={[0.026,0.037,0.040]}>
        <icosahedronGeometry args={[1,0]}/><meshStandardMaterial color={skin}/>
      </mesh>
      <Surface geometry={lip} color="#ae5a64" at={[0,0.034,0.137]}/>
      <Surface geometry={smile} color="#60333c" at={[0,0.035,0.139]}/>
    </group>
  );
}

export function Spy({ at, yaw, gait, walking, glance, wink = 0, tilt = 0, reach = 0,
  clicker = false, press = 0 }: {
  at: Vec; yaw: number; gait: number; walking: number; glance: number;
  wink?: number; tilt?: number; reach?: number; clicker?: boolean; press?: number;
}) {
  const stride = Math.sin(gait) * walking;
  return (
    <group position={at} rotation={[0,yaw,0]}>
      <group position={[0,Math.abs(stride) * 0.035,0]}>
        <Surface geometry={jacket} color={coat}/>
        <Block at={[0,1.449,0]} size={[0.11,0.14,0.12]} color={skin}/>
        <Surface geometry={shirt} color="#eed4cb" at={[0,0,0.122]}/>
        {[-1,1].map((side) =>
          <Surface key={side} geometry={lapel} color="#ae5467" at={[0,0,0.125]} flipped={side < 0}/>)}
        <Block at={[0.078,1.113,0.119]} size={[0.028,0.025,0.012]} color="#d1a371"/>
        <Block at={[0.078,1.042,0.113]} size={[0.028,0.025,0.012]} color="#d1a371"/>
        <Block at={[0.144,1.258,0.122]} size={[0.057,0.032,0.012]} color="#e6b7a0"/>
        <SpyFace glance={glance} wink={wink} tilt={tilt}/>
        {[-1,1].map((side) => (
          <group key={side} position={[side * 0.095,0.942,0]} rotation={[side * stride,0,0]}>
            <Block at={[0,-0.398,0]} size={[0.155,0.80,0.171]} color={slacks}/>
            <Block at={[0,-0.856,0.040]} size={[0.154,0.142,0.253]} color="#2b2430"/>
            <Block at={[0,-0.916,0.051]} size={[0.158,0.022,0.260]} color="#60404a"/>
          </group>
        ))}
        {[-1,1].map((side) => (
          <group key={side} position={[side * 0.209,1.337,0]}
            rotation={[-side * stride * 0.78 - (side < 0 ? 0.98 * reach : 0),0,
              side * 0.18 - (side < 0 ? 0.46 * reach : 0)]}>
            <Block at={[0,-0.214,0]} size={[0.104,0.468,0.133]} color={coat}/>
            <Block at={[0,-0.441,0]} size={[0.099,0.064,0.126]} color="#9a495c"/>
            <Block at={[0,-0.499,0.010]} size={[0.086,0.097,0.090]} color={skin}/>
            {side < 0 && clicker && <>
              <Block at={[0,-0.544,0.052]} size={[0.052,0.119,0.042]} color="#292d38"/>
              <Block at={[0,-0.575,0.076-0.007*press]} size={[0.030,0.026,0.011]}
                color={press > 0.5 ? "#e9ff96" : "#a8f75d"} glow/>
              <Block at={[0.010,-0.546-0.017*press,0.076]} size={[0.034,0.047,0.031]} color={skin}/>
            </>}
          </group>
        ))}
      </group>
      <GroundShadow width={0.35}/>
    </group>
  );
}
