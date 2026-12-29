"use client";
import type { Topic } from "../journal/plan";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import { useState, useMemo } from "react";
import { Building, Box } from "./Building";
import type { Choice } from "./design";
import { construction, type Entry } from "../progress/construction";
import { TownHall, Garden } from "./Landmark";
import { RotateCcw, RotateCw, Plus, Minus, Scan } from "lucide-react";
import { MOUSE, TOUCH } from "three";
import type { OrbitControls as Orbit } from "three-stdlib";
import { useLayoutEffect, useRef } from "react";
import { plot, grove, citySites, focusFrame } from "./layout";

type Props = {
  seed: string;
  version: number;
  skills: (Choice & { id: string; plot: number; roadmap?: Topic[] | null })[];
  fresh?: string[];
  focus?: number;
  placing?: { plot: number; choose: (i: number) => void };
  sample?: Choice & { id: string; plot: number };
  unavailable: () => void;
  reset: () => void;

  entries: Entry[];
  replay: boolean;
  active: string;
  pick: (id: string) => void;
};
function Scene({
  data,
  radius,
  turn,
  reset,
  controls,
}: {
  data: Props;
  radius: number;
  turn: number;
  reset: number;
  controls: React.RefObject<Orbit | null>;
}) {
  const { width, height } = useThree((s) => s.size);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const { hall, vacant } = citySites(data.skills);
  const angle = (turn * Math.PI) / 2;
  const wasPlaying = useRef(false);
  const focus = data.focus;
  const focusedId = data.skills.find((s) => s.plot === focus)?.id;
  const floors = useMemo(
    () => (focusedId ? construction(focusedId, data.entries).floors : 0),
    [focusedId, data.entries],
  );
  const sites = [{ plot: hall }, ...data.skills];
  const size = Math.min(width / (radius * 2.3), height / (radius * 2.05));
  useLayoutEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const { x, z } = focus === undefined ? { x: 0, z: 0 } : plot(focus);
    const cx = x * Math.cos(angle) + z * Math.sin(angle),
      cz = z * Math.cos(angle) - x * Math.sin(angle);
    const frame = focusFrame(floors, width, height);
    const y = focus === undefined ? 0.48 : frame.targetY;
    const animate =
      (data.replay || wasPlaying.current) &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    wasPlaying.current = data.replay;
    const from = orbit.target.clone(),
      position = camera.position.clone(),
      zoom = camera.zoom;
    const start = performance.now();
    let frameId = 0;
    function move(now: number) {
      if (!orbit) return;
      const t = animate ? Math.min(1, Math.max(0, (now - start) / 750)) : 1;
      const k = t * t * (3 - 2 * t);
      camera.position.set(cx + 18, y + 17, cz + 18).lerp(position, 1 - k);
      camera.zoom = zoom + (Math.max(size, frame.zoom) - zoom) * k;
      if (focus === undefined) camera.zoom = zoom + (size - zoom) * k;
      camera.updateProjectionMatrix();
      orbit.target.set(cx, y, cz).lerp(from, 1 - k);
      orbit.update();
      invalidate();
      if (t < 1) frameId = requestAnimationFrame(move);
    }
    move(start);
    return () => cancelAnimationFrame(frameId);
  }, [
    angle,
    data.replay,
    focus,
    floors,
    size,
    width,
    height,
    reset,
    camera,
    controls,
    invalidate,
  ]);
  const trees = useMemo(
    () => grove(data.seed, data.version),
    [data.seed, data.version],
  );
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
      <OrbitControls
        ref={controls}
        enabled={!data.replay}
        makeDefault
        enableRotate={false}
        enableDamping={false}
        minZoom={size * 0.6}
        maxZoom={Math.max(size * 4, 120)}
        mouseButtons={{
          LEFT: MOUSE.PAN,
          MIDDLE: MOUSE.DOLLY,
          RIGHT: MOUSE.PAN,
        }}
        touches={{ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN }}
      />
      <group rotation={[0, (turn * Math.PI) / 2, 0]}>
        <mesh position={[0, -1.1, 0]}>
          <cylinderGeometry args={[radius, 0.87 * radius, 1.9, 16]} />
          <meshStandardMaterial color="#a57758" flatShading />
        </mesh>
        <mesh receiveShadow position={[0, -0.15, 0]}>
          <cylinderGeometry args={[radius, radius, 0.3, 16]} />
          <meshStandardMaterial color="#a7c967" />
        </mesh>
        {sites.slice(1).map((skill, i) => {
          const a = plot(skill.plot);
          const distance = (b: ReturnType<typeof plot>) =>
            Math.hypot(a.x - b.x, a.z - b.z);
          const b = sites
            .slice(0, i + 1)
            .map((s) => plot(s.plot))
            .reduce((best, p) => (distance(p) < distance(best) ? p : best));
          return (
            <group
              key={"path" + skill.plot}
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
        <TownHall index={hall} />
        {vacant
          .filter((i) => plot(i).ring * 3.6 < radius - 2)
          .map((i) =>
            data.placing ? (
              <group
                key={"site" + i}
                position={[plot(i).x, 0.06, plot(i).z]}
                onClick={(e) => {
                  e.stopPropagation();
                  if (e.delta < 5) data.placing?.choose(i);
                }}
              >
                <Box
                  at={[0, 0, 0]}
                  size={[2.35, 0.08, 2.35]}
                  tint={data.placing.plot === i ? "#ffbe33" : "#fff4ce"}
                />
                <Html center position={[0, 0.28, 0]} zIndexRange={[3, 1]}>
                  <button
                    className="site"
                    aria-pressed={data.placing.plot === i}
                    aria-label={"Select plot " + (i + 1)}
                    onClick={() => data.placing?.choose(i)}
                  >
                    {i + 1}
                  </button>
                </Html>
              </group>
            ) : data.sample?.plot === i ? null : (
              <Garden key={"garden" + i} index={i} />
            ),
          )}
        {data.sample && (
          <Building
            skill={data.sample}
            active
            pick={() => {}}
            entries={Array.from({ length: 4 }, (_, i) => ({
              id: "sample" + i,
              skill_id: data.sample!.id,
              created_at: String(i),
              body: "",
              room: null,
              deleted_at: null,
              milestone: false,
            }))}
          />
        )}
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
        {data.replay && focus !== undefined && (
          <mesh
            rotation-x={-Math.PI / 2}
            position={[plot(focus).x, 0.045, plot(focus).z]}
          >
            <ringGeometry args={[1.68, 1.8, 64]} />
            <meshBasicMaterial color="#ffe59a" transparent opacity={0.9} />
          </mesh>
        )}
        {data.skills.map((s) => (
          <Building
            key={s.id}
            skill={s}
            fresh={data.fresh}
            entries={data.entries}

            active={s.id === data.active}
            pick={data.pick}
          />
        ))}
      </group>
    </>
  );
}
export default function City(data: Props) {
  const [turn, rotate] = useState(0);
  const [reset, home] = useState(0);
  const controls = useRef<Orbit | null>(null);
  const { hall, vacant } = citySites(data.skills);
  const radius =
    3.6 *
      Math.max(
        1,
        ...[
          hall,
          ...data.skills.map((s) => s.plot),
          ...(data.placing ? vacant : []),
          data.sample?.plot ?? 0,
        ].map((i) => plot(i).ring),
      ) +
    2.9;
  function zoom(factor: number) {
    const orbit = controls.current;
    if (!orbit) return;
    const cam = orbit.object;
    cam.zoom = Math.min(
      orbit.maxZoom,
      Math.max(orbit.minZoom, cam.zoom * factor),
    );
    cam.updateProjectionMatrix();
    orbit.dispatchEvent({ type: "change", target: orbit });
  }
  return (
    <div className="island">
      <Canvas
        orthographic
        shadows
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ position: [12, 12, 12], far: 300 }}
        onCreated={({ gl }) =>
          gl.domElement.addEventListener("webglcontextlost", data.unavailable, {
            once: true,
          })
        }
      >
        <Scene
          data={data}
          radius={radius}
          turn={turn}
          reset={reset}
          controls={controls}
        />
      </Canvas>

      <nav aria-label="City camera">
        <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button aria-label="Rotate left" onClick={() => rotate(turn - 1)}>
          <RotateCcw />
        </button>
        <button aria-label="Rotate right" onClick={() => rotate(turn + 1)}>
          <RotateCw />
        </button>
        <button
          aria-label="Show whole island"
          onClick={() => {
            data.reset();
            rotate(0);
            home(reset + 1);
          }}
        >
          <Scan />
        </button>
      </nav>
    </div>
  );
}
