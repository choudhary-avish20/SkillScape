import { achievement, type Topic } from "../journal/plan";
import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { architecture, type Choice } from "./design";
import { construction, type Entry } from "../progress/construction";
import { plot } from "./layout";

type Triple = [number, number, number];
type Look = ReturnType<typeof architecture>;
export function Box({
  at,
  size,
  tint,
}: {
  at: Triple;
  size: Triple;
  tint: string;
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={tint} />
    </mesh>
  );
}

// A keyed mount starts only for a newly inserted entry. The canvas sleeps at rest.
function Arrival({
  play,
  delay = 0,
  flash = false,
  children,
}: {
  play: boolean;
  delay?: number;
  flash?: boolean;
  children: ReactNode;
}) {
  const group = useRef<Group>(null);
  const elapsed = useRef(play ? -delay : 1);
  useFrame(({ invalidate }, dt) => {
    const node = group.current;
    if (!node || elapsed.current >= 1) return;
    const t = Math.max(
      0,
      (elapsed.current = Math.min(
        1,
        elapsed.current + Math.min(dt, 0.05) * 1.55,
      )),
    );
    if (flash) node.scale.setScalar(1 + 0.32 * Math.sin(Math.PI * t));
    else {
      node.visible = t > 0;
      node.position.y =
        t < 0.78
          ? 1.45 * (1 - (t / 0.78) ** 2)
          : 0.095 * Math.sin((Math.PI * (t - 0.78)) / 0.22);
    }
    if (t < 1) invalidate();
  });
  return <group ref={group}>{children}</group>;
}

function Roof({ look: l }: { look: Look }) {
  if (l.timber)
    return (
      <>
        <mesh
          position={[0, 0.32, 0]}
          rotation={[0, Math.PI / 4, 0]}
          scale={[1, 1, 1]}
        >
          <coneGeometry args={[1.56, 0.68, 4]} />
          <meshStandardMaterial color={l.roof} flatShading />
        </mesh>
        <Box at={[0, 0.69, 0]} size={[0.16, 0.15, 0.16]} tint="#ffc452" />
      </>
    );
  return (
    <>
      <Box at={[0, 0.05, 0]} size={[2.14, 0.1, 2.14]} tint={l.trim} />
      <Box at={[0, 0.15, 0]} size={[1.92, 0.12, 1.92]} tint={l.roof} />
      {l.glass ? (
        <>
          <Box at={[0, 0.34, 0]} size={[1.24, 0.27, 1.24]} tint={l.accent} />
          <Box at={[0, 0.8, 0]} size={[0.07, 0.72, 0.07]} tint={l.trim} />
        </>
      ) : (
        <>
          <Box
            at={[-0.62, 0.42, -0.5]}
            size={[0.32, 0.55, 0.36]}
            tint={l.accent}
          />
          <Box
            at={[-0.62, 0.72, -0.5]}
            size={[0.42, 0.08, 0.44]}
            tint={l.trim}
          />
          <Box at={[0.4, 0.26, 0.3]} size={[0.75, 0.16, 0.6]} tint="#91c8ca" />
        </>
      )}
    </>
  );
}

function Room({
  look: l,
  lights,
  flash,
}: {
  look: Look;
  lights: number;
  flash: boolean;
}) {
  return (
    <>
      <Box at={[0, 0.46, 0]} size={[0.985, 0.92, 0.985]} tint={l.accent} />
      <Box at={[0, 0.955, 0]} size={[1, 0.09, 1]} tint={l.trim} />
      {[0, 1, 2, 3].map((side) => (
        <group key={side} rotation={[0, (side * Math.PI) / 2, 0]}>
          <Box
            at={[0, 0.47, 0.5]}
            size={[l.glass ? 0.94 : 0.62, l.glass ? 0.78 : 0.56, 0.026]}
            tint={l.trim}
          />
          <group position={[0, 0.47, 0.525]}>
            <Arrival play={flash} flash>
              <Box
                at={[0, 0, 0]}
                size={[l.glass ? 0.84 : 0.48, l.glass ? 0.69 : 0.42, 0.025]}
                tint={lights ? "#ffcd56" : l.glass ? "#69c8e0" : "#284658"}
              />
            </Arrival>
          </group>
          {(l.timber || l.variant === 1) && (
            <Box
              at={[0, 0.47, 0.55]}
              size={[0.045, 0.7, 0.038]}
              tint={l.trim}
            />
          )}
          {l.timber && (
            <Box
              at={[0.436, 0.46, 0.5]}
              size={[0.09, 0.92, 0.08]}
              tint={l.trim}
            />
          )}
          {(l.variant === 2 || lights > 1) && (
            <Box
              at={[0, 0.16, 0.54]}
              size={[0.72, 0.095, 0.14]}
              tint={lights > 1 ? "#ffc449" : l.roof}
            />
          )}
        </group>
      ))}
    </>
  );
}
export function Building({
  skill,
  entries,
  active,
  pick,
  fresh,
}: {
  skill: Choice & { id: string; plot: number; roadmap?: Topic[] | null };
  entries: Entry[];
  active: boolean;
  pick: (id: string) => void;
  fresh?: string[];
}) {
  const { id } = skill;
  const { x, z } = plot(skill.plot);
  const l = architecture(skill, id);
  const { rooms, floors } = useMemo(
    () => construction(id, entries),
    [id, entries],
  );
  const plan = skill.roadmap ?? [];
  const done = new Set(
    entries
      .filter(
        (e) => e.skill_id === id && e.milestone && e.topic_id && !e.deleted_at,
      )
      .map((e) => e.topic_id!),
  );
  const rewards = achievement(plan, done);
  const decorated = new Set(
    plan.filter((t) => rewards.finished.includes(t.unit)).map((t) => t.room),
  );
  const complete =
    rooms.length > 0 && (rooms.every((r) => r.ids.length) || rewards.complete);
  return (
    <group
      position={[x, 0.12, z]}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta < 5) pick(id);
      }}
    >
      <Box
        at={[0, 0, 0]}
        size={[2.36, 0.18, 2.36]}
        tint={active ? "#ffd270" : "#eee0bf"}
      />
      <group position-y={0.09} scale={[l.width, l.height, l.width]}>
        {rooms.map(({ ids, lights, scaffold }, i) => {
          const last = ids.at(-1);
          const play = !!fresh && !!last && fresh.includes(last);
          return (
            <group
              key={i + ":" + (last ?? "")}
              position={[
                i % 2 ? -0.5 : 0.5,
                Math.floor(i / 4),
                i % 4 < 2 ? 0.5 : -0.5,
              ]}
            >
              {last ? (
                <Arrival play={play && !lights}>
                  {decorated.has(i) && (
                    <Box
                      at={[0, 0.92, 0]}
                      size={[1.09, 0.085, 1.09]}
                      tint="#ffc533"
                    />
                  )}
                  <Room look={l} lights={lights} flash={play && !!lights} />
                </Arrival>
              ) : (
                scaffold && (
                  <>
                    {[-0.4, 0.4].flatMap((a) =>
                      [-0.4, 0.4].map((b) => (
                        <Box
                          key={a + "," + b}
                          at={[a, 0.5, b]}
                          size={[0.09, 1, 0.09]}
                          tint="#95683c"
                        />
                      )),
                    )}
                    <Box at={[0, 0.95, 0]} size={[1, 0.1, 1]} tint="#e6ad52" />
                  </>
                )
              )}
            </group>
          );
        })}
        {complete && (
          <group position-y={floors} key={"roof" + floors}>
            <Arrival
              delay={0.8}
              play={!!fresh && rooms.some((r) => fresh.includes(r.ids[0]))}
            >
              <Roof look={l} />
              {rewards.complete && (
                <>
                  <Box
                    at={[0, 1, 0]}
                    size={[0.065, 1.55, 0.065]}
                    tint="#70492a"
                  />
                  <Box
                    at={[0.36, 1.57, 0]}
                    size={[0.7, 0.4, 0.08]}
                    tint="#ffb51b"
                  />
                </>
              )}
            </Arrival>
          </group>
        )}
      </group>
    </group>
  );
}
