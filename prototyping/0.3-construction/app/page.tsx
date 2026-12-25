"use client";
import { Building, styles, type Design } from "./building";
import { next, units, progress } from "../progress";
import { generate } from "../world";
type Journal = { mode: number; logs: [number[], number[]] };
type History = Record<number, Journal>;
const empty: Journal = { mode: 0, logs: [[], []] };
const defaults: Record<number, Design> = {
  1: { style: 0, variant: 0 },
  4: { style: 2, variant: 0 },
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
function Camera({
  view,
  focus,
}: {
  focus?: { x: number; z: number };
  view: ReturnType<typeof initial>;
}) {
  const current = useRef(0);
  const target = useRef(new Vector3());
  useFrame(({ camera, size }, dt) => {
    current.current +=
      (view.angle - current.current) * (1 - Math.exp(-10 * dt));
    const a = Math.PI / 4 + (current.current * Math.PI) / 2;
    const narrow = size.width <= 800;
    const panel = focus && !narrow ? 370 : 0;
    const bottom = focus && narrow ? 310 : 0;
    const zoom =
      (focus
        ? Math.min((size.width - panel) / 8, (size.height - bottom) / 8)
        : Math.min(size.width / 23, (size.height - 180) / 19)) * view.zoom;
    camera.zoom = Math.max(zoom, 1);
    camera.position.set(32 * Math.sin(a), 22.627, 32 * Math.cos(a));
    camera.lookAt(0, 0, 0);
    camera.position.add(
      new Vector3(
        (panel / 2 - view.x) / camera.zoom,
        (view.y - bottom / 2 + (bottom ? 30 : 0)) / camera.zoom,
        0,
      ).applyQuaternion(camera.quaternion),
    );
    target.current.lerp(
      focus ? new Vector3(focus.x, 1.3, focus.z) : new Vector3(0, -0.45, 0),
      1 - Math.exp(-12 * dt),
    );
    camera.position.add(target.current);
    camera.updateProjectionMatrix();
  });
  return null;
}
function Island({
  seed,
  selected,
  history,
  animate,
  designs,
  select,
}: {
  seed: string;
  selected: number;
  history: History;
  animate: boolean;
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
        const record = history[i] ?? empty;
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
              <Building
                entries={record.logs[record.mode]}
                animate={animate && selected === i}
                design={designs[i]}
              />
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
  const seed = "Meadow";
  const [plot, pick] = useState(3);
  const [designs, set] = useState(defaults);
  const [history, save] = useState<History>({});
  const [animate, play] = useState(false);
  const [unit, setUnit] = useState(0);
  const plots = useMemo(() => generate(seed).plots, []);
  const record = history[plot] ?? empty;
  const { mode, logs } = record;
  const entries = logs[mode],
    cells = progress(entries);
  const key = "skillscape-03-v1";
  useEffect(() => {
    const data = localStorage.getItem(key);
    if (data) {
      const state = JSON.parse(data);
      save(state.history);
      set(state.designs);
      pick(state.plot);
    }
  }, []);
  function update(value: Journal, motion = false, looks = designs) {
    const updated = { ...history, [plot]: value };
    localStorage.setItem(
      key,
      JSON.stringify({ history: updated, designs: looks, plot }),
    );
    play(motion);
    save(updated);
    set(looks);
  }
  function change(list: number[], motion = false) {
    const copy: [number[], number[]] = [...logs];
    copy[mode] = list;
    update({ mode, logs: copy }, motion);
  }
  function add(id: number) {
    change([...entries, id], true);
  }
  function select(i: number) {
    pick(i);
    play(false);
    reset();
  }
  const view = useRef(initial()).current;
  const pointers = useRef(new Map<number, Vector2>()).current;
  function reset() {
    Object.assign(view, initial());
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
    <main className={plot >= 0 ? "focused" : ""}>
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
          <Camera focus={plots[plot]} view={view} />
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
            history={history}
            animate={animate}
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
          SkillScape<small>Construction · 0.3</small>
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
        {plot < 0 ? (
          <button className="primary" onClick={() => select(3)}>
            Select a plot to build
          </button>
        ) : (
          <article>
            <div>
              <button title="Next plot" onClick={() => select((plot + 1) % 5)}>
                Plot 0{plot + 1} →
              </button>
              <select
                aria-label="Architecture"
                value={designs[plot].style}
                onChange={(e) =>
                  update(record, false, {
                    ...designs,
                    [plot]: { style: Number(e.target.value), variant: 0 },
                  })
                }
              >
                {styles.map((name, i) => (
                  <option key={i} value={i}>
                    {name}
                  </option>
                ))}
              </select>
              <button title="Island overview" onClick={() => select(-1)}>
                <X />
              </button>
            </div>
            <div>
              {["Freeform", "Curriculum"].map((label, i) => (
                <button
                  key={i}
                  aria-pressed={mode === i}
                  onClick={() => update({ ...record, mode: i })}
                >
                  {label}
                </button>
              ))}
            </div>
            <p aria-live="polite">
              {entries.length} {entries.length === 1 ? "entry" : "entries"} ·{" "}
              {cells.filter(Boolean).length}/12 blocks ·{" "}
              {cells.every(Boolean)
                ? "Roof built"
                : mode
                  ? "Python basics"
                  : "4 blocks per floor"}
            </p>
            {mode ? (
              <>
                <div>
                  {units.map((_, i) => (
                    <button
                      key={i}
                      aria-pressed={unit === i}
                      onClick={() => setUnit(i)}
                    >
                      Unit {i + 1}
                    </button>
                  ))}
                </div>
                <small>Log a practice entry for a topic</small>
                <div className="topics">
                  {units[unit].map((label, j) => {
                    const id = unit * 4 + j;
                    return (
                      <button key={id} onClick={() => add(id)}>
                        {cells[id]
                          ? "✓ " + label + " ×" + cells[id]
                          : "+ " + label}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <button className="primary" onClick={() => add(next(entries))}>
                + Journal entry
              </button>
            )}
            <div>
              <button
                disabled={!entries.length}
                onClick={() => change(entries.slice(0, -1))}
              >
                Undo
              </button>
              <button disabled={!entries.length} onClick={() => change([])}>
                Reset {mode ? "curriculum" : "freeform"}
              </button>
            </div>
          </article>
        )}
      </footer>
    </main>
  );
}
