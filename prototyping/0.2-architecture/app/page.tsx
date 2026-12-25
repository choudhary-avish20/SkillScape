"use client";
import { Building, styles, type Design } from "./building";
const defaults: Record<number, Design> = {
  0: { style: 2, variant: 0 },
  2: { style: 0, variant: 0 },
  3: { style: 1, variant: 0 },
};
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState, useEffect } from "react";
import {
  RotateCcw,
  RotateCw,
  Plus,
  Minus,
  Scan,
  Dices,
  ArrowRight,
  Layers,
  MapPin,
  X,
} from "lucide-react";
import { terrain } from "../terrain";
import { Vector2, Vector3 } from "three";
const initial = () => ({ angle: 0, zoom: 1, x: 0, y: 0 });
function Camera({ view }: { view: ReturnType<typeof initial> }) {
  const current = useRef(0);
  useFrame(({ camera, size }, dt) => {
    current.current +=
      (view.angle - current.current) * (1 - Math.exp(-10 * dt));
    const a = Math.PI / 4 + (current.current * Math.PI) / 2;
    const zoom =
      Math.min(size.width / 23, (size.height - 180) / 19) * view.zoom;
    camera.zoom = Math.max(zoom, 1);
    camera.position.set(32 * Math.sin(a), 22.627, 32 * Math.cos(a));
    camera.lookAt(0, 0, 0);
    camera.position.add(
      new Vector3(
        -view.x / camera.zoom,
        view.y / camera.zoom,
        0,
      ).applyQuaternion(camera.quaternion),
    );
    camera.position.y -= 0.45;
    camera.updateProjectionMatrix();
  });
  return null;
}
function Island({
  seed,
  selected,
  designs,
  select,
}: {
  seed: string;
  selected: number;
  designs: Record<number, Design>;
  select: (i: number) => void;
}) {
  const { geometry, plots } = useMemo(() => terrain(seed), [seed]);
  const [hover, setHover] = useState(-1);
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading />
      </mesh>
      {plots.map(({ x, z }, i) => {
        const active = i === selected || hover === i;
        return (
          <group
            key={i}
            position={[x, 0.075, z]}
            onPointerOver={() => setHover(i)}
            onPointerOut={() => setHover(-1)}
            onClick={(e) => {
              e.stopPropagation();
              if (e.delta < 6) select(i);
            }}
          >
            <mesh receiveShadow>
              <boxGeometry args={[2.96, 0.11, 2.96]} />
              <meshStandardMaterial color={active ? "#ffb443" : "#dfb579"} />
            </mesh>
            {[0, 1, 2, 3].map((j) => (
              <group key={j} rotation-y={(j * Math.PI) / 2}>
                <mesh position={[0.94, 0.07, 1.34]}>
                  <boxGeometry args={[0.88, 0.04, 0.085]} />
                  <meshBasicMaterial color="#fffbe1" />
                </mesh>
                <mesh position={[1.34, 0.07, 0.94]}>
                  <boxGeometry args={[0.085, 0.04, 0.88]} />
                  <meshBasicMaterial color="#fffbe1" />
                </mesh>
              </group>
            ))}
            {designs[i] ? (
              <Building seed={seed + ":" + i} design={designs[i]} />
            ) : (
              <>
                <mesh position-y={0.11}>
                  <cylinderGeometry args={[0.51, 0.51, 0.095, 32]} />
                  <meshBasicMaterial color={active ? "#16574c" : "#fffbea"} />
                </mesh>
                {[0, 1].map((j) => (
                  <mesh
                    key={j}
                    rotation-y={Math.PI / 4 + (j * Math.PI) / 2}
                    position-y={0.17}
                  >
                    <boxGeometry args={[0.55, 0.025, 0.12]} />
                    <meshBasicMaterial color={active ? "white" : "#845633"} />
                  </mesh>
                ))}
              </>
            )}{" "}
          </group>
        );
      })}
    </>
  );
}
export default function Page() {
  const [seed, setSeed] = useState("Meadow"),
    [draft, setDraft] = useState(seed),
    [plot, select] = useState(3);
  const [designs, set] = useState(defaults);
  const current = designs[plot];
  function choose(style: number, variant = 0) {
    set({ ...designs, [plot]: { style, variant } });
  }
  const view = useRef(initial()).current;
  const pointers = useRef(new Map<number, Vector2>()).current;
  function reset() {
    Object.assign(view, initial());
  }
  function load(value: string) {
    if (!value.trim()) return;
    set(defaults);
    setSeed(value.trim());
    setDraft(value.trim());
    select(-1);
    reset();
  }
  function zoom(f: number) {
    view.zoom = Math.min(3.5, Math.max(0.6, view.zoom * f));
  }
  const controls = [
    ["Rotate left", RotateCcw, () => view.angle--],
    ["Rotate right", RotateCw, () => view.angle++],
    ["Zoom out", Minus, () => zoom(0.8)],
    ["Zoom in", Plus, () => zoom(1.25)],
    ["Reset camera", Scan, reset],
  ] as const;
  useEffect(() => {
    const clear = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
    };
    window.addEventListener("pointerup", clear);
    window.addEventListener("pointercancel", clear);
    return () => {
      window.removeEventListener("pointerup", clear);
      window.removeEventListener("pointercancel", clear);
    };
  }, [pointers]);
  return (
    <main>
      <section
        onWheel={(e) => zoom(Math.exp(-e.deltaY * 0.0015))}
        onPointerDown={(e) => {
          pointers.set(e.pointerId, new Vector2(e.clientX, e.clientY));
        }}
        onPointerMove={(e) => {
          const p = pointers.get(e.pointerId);
          if (!p) return;
          const q = new Vector2(e.clientX, e.clientY),
            other = [...pointers.values()].find((v) => v !== p);
          if (other)
            zoom(q.distanceTo(other) / Math.max(1, p.distanceTo(other)));
          else {
            view.x += q.x - p.x;
            view.y += q.y - p.y;
          }
          p.copy(q);
        }}
      >
        <Canvas
          orthographic
          shadows
          dpr={[1, 1.6]}
          camera={{ near: 0.1, far: 110 }}
          fallback={<p>WebGL is required to preview this island.</p>}
          onPointerMissed={() => select(-1)}
        >
          <Camera view={view} />
          <hemisphereLight args={["#fff6e5", "#efc1b2", 1.65]} />
          <directionalLight
            castShadow
            position={[-8, 16, 7]}
            intensity={2.05}
            color="#fff0ca"
            shadow-mapSize={[1536, 1536]}
            shadow-camera-left={-13}
            shadow-camera-right={13}
            shadow-camera-top={13}
            shadow-camera-bottom={-13}
            shadow-normalBias={0.035}
          />
          <Island
            designs={designs}
            seed={seed}
            selected={plot}
            select={select}
          />
        </Canvas>
      </section>
      <header>
        <b>
          <Layers />
        </b>
        <div>
          SkillScape<small>Architecture · 0.2</small>
        </div>
      </header>
      <nav>
        {controls.map(([name, Icon, action]) => (
          <button key={name} title={name} aria-label={name} onClick={action}>
            <Icon />
          </button>
        ))}
      </nav>
      <footer>
        {plot >= 0 ? (
          <article>
            <div>
              <MapPin size={17} />
              Plot 0{plot + 1}
              <button title="Next plot" onClick={() => select((plot + 1) % 5)}>
                <ArrowRight />
              </button>
              {current && (
                <button
                  className="variant"
                  onClick={() => choose(current.style, current.variant + 1)}
                >
                  <Dices /> Variant {current.variant + 1}
                </button>
              )}
              <button title="Close" onClick={() => select(-1)}>
                <X />
              </button>
            </div>
            <div>
              {styles.map((name, i) => (
                <button
                  key={name}
                  aria-pressed={current?.style === i}
                  onClick={() => choose(i, current?.variant ?? 0)}
                >
                  {name}
                </button>
              ))}
            </div>
          </article>
        ) : (
          <>
            {" "}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                load(draft);
              }}
            >
              <label>
                World seed
                <input
                  maxLength={48}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
              </label>
              <button
                title="Generate island"
                aria-label="Generate island"
                type="submit"
              >
                <ArrowRight />
              </button>
              <button
                type="button"
                title="Random seed"
                aria-label="Random seed"
                onClick={() =>
                  load(String(Math.floor(Math.random() * 900000 + 100000)))
                }
              >
                <Dices />
              </button>
            </form>
            <p>Drag to pan · Scroll or pinch to zoom · Select a plot</p>
          </>
        )}
      </footer>
    </main>
  );
}
