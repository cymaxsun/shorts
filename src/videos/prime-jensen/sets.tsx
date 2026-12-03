import { useMemo } from "react";
import { Vector3, BufferGeometry, Line, LineBasicMaterial, Group } from "three";

type Vec = [number, number, number];

export function Block({ at, size, color, glow = false, turn = 0 }: {
  at: Vec; size: Vec; color: string; glow?: boolean; turn?: number;
}) {
  return <mesh position={at} rotation={[0, turn, 0]}>
    <boxGeometry args={size}/>
    {glow ? <meshBasicMaterial color={color}/> : <meshStandardMaterial color={color} roughness={0.85}/>}
  </mesh>;
}

export function GroundShadow({ x = 0, z = 0, y = 0.015, width = 0.47 }: {
  x?: number; z?: number; y?: number; width?: number;
}) {
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 0.63, 1]}>
      <circleGeometry args={[width, 28]}/>
      <meshBasicMaterial color="#0a1021" opacity={0.42} transparent depthWrite={false}/>
    </mesh>
  );
}

function Globe({ time, sent }: { time: number; sent: boolean }) {
  const grid = useMemo(() => {
    const globe = new Group();
    const ink = new LineBasicMaterial({ color: "#80df94", transparent: true, opacity: 0.43 });
    const loop = (point: (angle: number) => Vector3) => {
      const vertices = Array.from({length: 61}, (_, i) => point(2 * Math.PI * i / 60));
      globe.add(new Line(new BufferGeometry().setFromPoints(vertices), ink));
    };
    for (const latitude of [-1, -0.67, -0.33, 0, 0.33, 0.67, 1]) {
      loop((a) => new Vector3(Math.cos(latitude) * Math.cos(a), Math.sin(latitude),
        Math.cos(latitude) * Math.sin(a)));
    }
    for (let i = 0; i < 9; i++) {
      const longitude = i * Math.PI / 9;
      loop((a) => new Vector3(Math.cos(longitude) * Math.cos(a), Math.sin(a),
        Math.sin(longitude) * Math.cos(a)));
    }
    return globe;
  }, []);
  return <group position={[0, 2.73, -2.86]} rotation={[0, time * 0.31, -0.22]} scale={1.52}>
    <mesh><sphereGeometry args={[0.991, 30, 24]}/>
      <meshBasicMaterial color={sent ? "#15472a" : "#153241"}/>
    </mesh>
    <primitive object={grid}/>
    {[[0.36, 0.48, 0.8], [-0.68, 0.31, 0.61], [-0.42, -0.38, 0.81],
      [0.27, -0.53, 0.81], [0.76, 0.45, -0.45], [-0.74, 0.61, -0.28]].map((p, i) =>
      <mesh key={i} position={p as Vec} scale={1 + 0.22 * Math.sin(time * 5 + i)}>
        <sphereGeometry args={[0.04, 7, 5]}/>
        <meshBasicMaterial color={sent ? "#d9ff58" : "#8ff4b4"}/>
      </mesh>)}
  </group>;
}

const spots = [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2];

export function Stage({ time, sent, defeat }: { time: number; sent: boolean; defeat: number }) {
  return <>
    <color attach="background" args={["#11192a"]}/>
    <hemisphereLight color="#e8f2ff" groundColor="#4d5365" intensity={1.52}/>
    <directionalLight color="#fff1dc" position={[-3, 5, 5]} intensity={2.35 - 0.86 * defeat}/>
    <directionalLight color={defeat > 0 ? "#839ec9" : "#91fb6a"} position={[-1, 3, -4]}
      intensity={2.0 - 0.70 * defeat}/>
    <directionalLight color="#6896ff" position={[5, 4, 1]} intensity={0.8}/>
    <Block at={[0,-0.2,1]} size={[18,0.35,17]} color="#252c42"/>
    <Block at={[0,3.0,-3.45]} size={[16,6.4,0.36]} color="#1a243b"/>
    <Block at={[0,3.15,-3.22]} size={[8.1,5.6,0.12]} color="#12253a" glow/>
    <Block at={[0,5.87,-3.14]} size={[8.2,0.05,0.09]} color="#567a8e" glow/>
    <Block at={[0,0.49,-3.14]} size={[8.2,0.045,0.09]} color="#54867a" glow/>
    <Globe time={time} sent={sent}/>
    {spots.map((x, i) => <group key={x}>
      <Block at={[x,5.10,-3.05]} size={[0.10,0.14,0.18]} color={i % 2 ? "#a6f6a1" : "#b4dff2"} glow/>
      <Block at={[x,0.06,-2.91]} size={[0.58,0.05,0.1]} color={sent ? "#b9f570" : "#61b3a7"} glow/>
      <Block at={[x,-0.013,1.95]} size={[0.012,0.012,8]} color="#303f53"/>
    </group>)}
    <mesh position={[0,0.055,0]}><cylinderGeometry args={[2.29,2.35,0.16,36]}/>
      <meshStandardMaterial color="#364358" roughness={0.71}/>
    </mesh>
    <mesh position={[0,0.116,0]}><cylinderGeometry args={[2.30,2.30,0.027,36]}/>
      <meshBasicMaterial color={sent ? "#c4ff61" : "#6caea0"}/>
    </mesh>
    <mesh position={[0,0.135,0]}><cylinderGeometry args={[2.28,2.28,0.017,36]}/>
      <meshStandardMaterial color="#3b4759" roughness={0.83}/>
    </mesh>
  </>;
}

const suits = ["#43536b", "#29394d", "#514458", "#435957", "#655857"];
export function Audience({ time, cheering }: { time: number; cheering: boolean }) {
  return <group>
    {[0, 1, 2].map((row) => [-3,-2,-1,1,2,3].map((seat) => {
      const x = (seat > 0 ? seat + 0.15 : seat - 0.15) * 0.37 + row * 0.07;
      const n = row * 7 + seat + 3;
      const bounce = cheering ? 0.072 * Math.sin(time * (15 + n % 3) + n) ** 2 : 0;
      return <group key={n} position={[x, row * 0.09 + bounce, 3.05 + row * 0.48]}>
        <Block at={[0,0.42,0]} size={[0.30,0.47,0.18]} color={suits[n % suits.length]}/>
        <Block at={[0,0.76,-0.03]} size={[0.19,0.25,0.17]} color={n % 3 ? "#b48a6e" : "#895e4f"}/>
        <Block at={[0,0.86,0.02]} size={[0.20,0.10,0.18]} color={n % 4 ? "#242735" : "#76606a"}/>
        <group position={[0.19,0.57,-0.01]} rotation={[cheering ? -0.45 : 0.4, 0, cheering ? -0.7 - 0.28*Math.sin(time*13+n) : -0.15]}>
          <Block at={[0,0.11,0]} size={[0.10,0.26,0.12]} color={suits[n % suits.length]}/>
          <Block at={[0,0.259,0]} size={[0.085,0.085,0.09]} color="#aa7d62"/>
        </group>
      </group>;
    }))}
  </group>;
}

export function Hall({ warm = false }: { warm?: boolean }) {
  return <>
    <color attach="background" args={["#242632"]}/>
    <fog attach="fog" args={["#262a37", 6.5, 16]}/>
    <hemisphereLight color="#e5e9fb" groundColor="#656178" intensity={1.35}/>
    <directionalLight color={warm ? "#ffd0af" : "#ffcba5"} position={[1.4,4,2]} intensity={warm ? 2.8 : 2.2}/>
    {warm && <directionalLight color="#f389aa" position={[-2,1.5,0.9]} intensity={1.15}/>}
    <directionalLight color="#79c9d3" position={[-2.3,2,-4]} intensity={1.5}/>
    <Block at={[0,-0.13,0]} size={[5,0.24,15]} color="#555460"/>
    <Block at={[-2.15,1.64,0]} size={[0.2,3.30,15]} color="#3e414f"/>
    <Block at={[2.15,1.64,0]} size={[0.2,3.30,15]} color="#69606a"/>
    <Block at={[0,3.26,0]} size={[5,0.16,15]} color="#3d3e4b"/>
    <Block at={[0,1.64,-7.42]} size={[4.5,3.31,0.16]} color="#303440"/>
    {[-6, -3.75, -1.5, 0.75, 3, 5.25].map((z) => <group key={z}>
      <Block at={[0,3.15,z]} size={[0.84,0.055,0.35]} color="#fff1da" glow/>
      <Block at={[-2.02,1.42,z]} size={[0.03,2.7,0.07]} color="#4b5465"/>
      <Block at={[2.02,1.42,z]} size={[0.03,2.7,0.07]} color="#817277"/>
      <Block at={[0,0.006,z]} size={[4.05,0.015,0.017]} color="#6b6874"/>
    </group>)}
    <Block at={[-1.54,0.01,0.05]} size={[0.035,0.012,13]} color="#b6a25b" glow/>
    <Block at={[1.54,0.01,0.05]} size={[0.035,0.012,13]} color="#b6a25b" glow/>
    <Block at={[2.02,1.09,2.15]} size={[0.07,2.17,1.32]} color="#2d5052"/>
    <Block at={[1.96,2.33,2.15]} size={[0.10,0.17,0.81]} color="#5af6a4" glow/>
    <Block at={[1.95,1.03,2.53]} size={[0.10,0.06,0.23]} color="#c4baaa"/>
    <Block at={[-1.71,0.34,-2.23]} size={[0.53,0.67,0.84]} color="#252d3a"/>
    <Block at={[-1.71,0.68,-2.23]} size={[0.57,0.08,0.88]} color="#626675"/>
    <Block at={[1.67,0.48,-4.54]} size={[0.69,0.96,0.89]} color="#514a47"/>
  </>;
}

export function Suitcase({ at, yaw, settled }: { at: Vec; yaw: number; settled: boolean }) {
  return <group position={at} rotation={[settled ? 0 : -0.18,yaw,0]}>
    <Block at={[0,0.31,0]} size={[0.42,0.54,0.25]} color="#598078"/>
    <Block at={[0,0.322,0.128]} size={[0.38,0.46,0.022]} color="#709487"/>
    {[-0.15,0.15].map((x) => <group key={x}>
      <Block at={[x,0.35,0.143]} size={[0.031,0.49,0.019]} color="#b4c7b4"/>
      <Block at={[x,0.043,0.026]} size={[0.10,0.096,0.13]} color="#262735"/>
    </group>)}
    <Block at={[0,0.36,0.147]} size={[0.13,0.107,0.011]} color="#cce4a7"/>
    <Block at={[0.06,0.67,0]} size={[0.024,0.23,0.024]} color="#c0c6ba"/>
    <Block at={[-0.06,0.67,0]} size={[0.024,0.23,0.024]} color="#c0c6ba"/>
    <Block at={[0,0.785,0]} size={[0.166,0.048,0.048]} color="#272c36"/>
  </group>;
}
