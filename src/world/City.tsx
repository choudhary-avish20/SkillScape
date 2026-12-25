"use client";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useState, useMemo, Component, type ReactNode } from "react";
import { construction, type Entry } from "../progress/construction";
import { plot, grove } from "./layout";

type Props = {
  seed: string;
  version: number;
  skills: { id: string; plot: number }[];
  entries: Entry[];
  active: string;
  pick: (id: string) => void;
};
type Triple = [number, number, number];
function Box({ at, size, tint }: { at: Triple; size: Triple; tint: string }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={tint} />
    </mesh>
  );
}
function Building({
  id,
  index,
  entries,
  active,
  pick,
}: {
  id: string;
  index: number;
  entries: Entry[];
  active: boolean;
  pick: Props["pick"];
}) {
  const { x, z } = plot(index);
  const { rooms } = useMemo(() => construction(id, entries), [id, entries]);
  return (
    <group
      position={[x, 0.12, z]}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta < 5) pick(id);
      }}
    >
      <Box
        at={[0, 0, 0]}
        size={[2.36, 0.18, 2.36]}
        tint={active ? "#ffd270" : "#eee0bf"}
      />
      {rooms.map(({ ids, lights, scaffold }, i) => {
        const y = Math.floor(i / 4) * 0.94;
        return (
          <group
            key={i}
            position={[i % 2 ? -0.5 : 0.5, y + 0.09, i % 4 < 2 ? 0.5 : -0.5]}
          >
            {ids.length > 0 ? (
              <>
                <Box
                  at={[0, 0.44, 0]}
                  size={[0.98, 0.88, 0.98]}
                  tint="#d87552"
                />
                <Box
                  at={[0, 0.91, 0]}
                  size={[1.02, 0.06, 1.02]}
                  tint="#614940"
                />
                {[0, 1, 2, 3].map((side) => (
                  <group key={side} rotation={[0, (side * Math.PI) / 2, 0]}>
                    <Box
                      at={[0, 0.48, 0.5]}
                      size={[0.54, 0.46, 0.04]}
                      tint="#fff1d1"
                    />
                    <Box
                      at={[0, 0.48, 0.53]}
                      size={[0.41, 0.34, 0.03]}
                      tint={lights ? "#ffca48" : "#315168"}
                    />
                  </group>
                ))}
              </>
            ) : (
              scaffold && (
                <>
                  {[-0.4, 0.4].flatMap((a) =>
                    [-0.4, 0.4].map((b) => (
                      <Box
                        key={a + "," + b}
                        at={[a, 0.47, b]}
                        size={[0.09, 0.94, 0.09]}
                        tint="#95683c"
                      />
                    )),
                  )}
                  <Box at={[0, 0.9, 0]} size={[1, 0.06, 1]} tint="#b2946a" />
                </>
              )
            )}
          </group>
        );
      })}
    </group>
  );
}
function View({ radius, zoom }: { radius: number; zoom: number }) {
  const { width, height } = useThree((s) => s.size);
  return (
    <OrbitControls
      makeDefault
      enableRotate={false}
      enableZoom={false}
      enableDamping={false}
      target={[0, 0.15, 0]}
      key={zoom + ":" + width + ":" + height + ":" + radius}
    />
  );
}
function Scene({
  data,
  radius,
  turn,
  zoom,
}: {
  data: Props;
  radius: number;
  turn: number;
  zoom: number;
}) {
  const { width, height } = useThree((s) => s.size);
  const camera = useThree((s) => s.camera);
  const trees = useMemo(
    () => grove(data.seed, data.version),
    [data.seed, data.version],
  );
  camera.zoom =
    Math.min(width / (radius * 2.25), height / (radius * 2.12)) * zoom;
  camera.updateProjectionMatrix();
  return (
    <>
      <hemisphereLight args={["#fff6dc", "#daccbb", 1.8]} />
      <directionalLight
        position={[5, 10, 3]}
        intensity={2.1}
        castShadow
        shadow-camera-left={-radius}
        shadow-camera-right={radius}
        shadow-camera-top={radius}
        shadow-camera-bottom={-radius}
        shadow-bias={-0.0004}
      />
      <View radius={radius} zoom={zoom} />
      <group rotation={[0, (turn * Math.PI) / 2, 0]}>
        <mesh position={[0, -1.1, 0]}>
          <cylinderGeometry args={[radius, 0.87 * radius, 1.9, 16]} />
          <meshStandardMaterial color="#a57758" flatShading />
        </mesh>
        <mesh receiveShadow position={[0, -0.15, 0]}>
          <cylinderGeometry args={[radius, radius, 0.3, 16]} />
          <meshStandardMaterial color="#a7c967" />
        </mesh>
        {data.skills.slice(1).map((skill, i) => {
          const a = plot(skill.plot);
          const distance = (b: ReturnType<typeof plot>) =>
            Math.hypot(a.x - b.x, a.z - b.z);
          const b = data.skills
            .slice(0, i + 1)
            .map((s) => plot(s.plot))
            .reduce((best, p) => (distance(p) < distance(best) ? p : best));
          return (
            <group
              key={skill.id}
              position={[(a.x + b.x) / 2, 0.008, (a.z + b.z) / 2]}
              rotation={[0, Math.atan2(a.x - b.x, a.z - b.z), 0]}
            >
              <Box
                at={[0, 0, 0]}
                size={[0.55, 0.01, distance(b)]}
                tint="#efcf91"
              />
            </group>
          );
        })}
        {trees.map(({ angle, size, color, stone }, i) => (
          <group
            key={i}
            position={[
              (radius - 0.65) * Math.cos(angle),
              0,
              (radius - 0.65) * Math.sin(angle),
            ]}
            scale={size}
          >
            {stone ? (
              <mesh>
                <dodecahedronGeometry args={[0.42, 0]} />
                <meshStandardMaterial color="#989d8e" flatShading />
              </mesh>
            ) : (
              <>
                <Box at={[0, 0.3, 0]} size={[0.14, 0.6, 0.14]} tint="#7d533a" />
                <mesh castShadow position={[0, 1, 0]}>
                  <coneGeometry args={[0.48, 1.36, 7]} />
                  <meshStandardMaterial color={color} flatShading />
                </mesh>
              </>
            )}
          </group>
        ))}
        {data.skills.map((s) => (
          <Building
            key={s.id}
            id={s.id}
            entries={data.entries}
            index={s.plot}
            active={s.id === data.active}
            pick={data.pick}
          />
        ))}
      </group>
    </>
  );
}
class Guard extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p>City view unavailable. Your journal is ready below.</p>
    ) : (
      this.props.children
    );
  }
}
export default function City(data: Props) {
  const [turn, rotate] = useState(0);
  const [zoom, scale] = useState(1);
  const radius =
    3.6 * Math.max(1, ...data.skills.map((s) => plot(s.plot).ring)) + 2.9;
  return (
    <div className="island">
      <Guard>
        <Canvas
          orthographic
          shadows
          frameloop="demand"
          dpr={[1, 1.5]}
          camera={{ position: [12, 12, 12], far: 300 }}
          fallback={<p>3D unavailable</p>}
        >
          <Scene data={data} radius={radius} turn={turn} zoom={zoom} />
        </Canvas>
      </Guard>
      <nav aria-label="City camera">
        <button aria-label="Rotate left" onClick={() => rotate(turn - 1)}>
          ↶
        </button>
        <button
          aria-label="Zoom out"
          onClick={() => scale(Math.max(0.6, zoom - 0.25))}
        >
          −
        </button>
        <button
          aria-label="Zoom in"
          onClick={() => scale(Math.min(3, zoom + 0.25))}
        >
          +
        </button>
        <button aria-label="Rotate right" onClick={() => rotate(turn + 1)}>
          ↷
        </button>
      </nav>
    </div>
  );
}
