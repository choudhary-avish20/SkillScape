import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group } from "three";
import { progress } from "../progress";
export const styles = ["Glass tower", "Brick studio", "Timber hall"];
export type Design = { style: number; variant: number };
type V = [number, number, number];
function Box({ p, s, c, tilt = 0 }: { p: V; s: V; c: string; tilt?: number }) {
  return (
    <mesh position={p} rotation-z={tilt} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} />
    </mesh>
  );
}
const trim = "#fff2ce",
  wood = "#653926",
  ink = "#254456";
function Drop({
  children,
  animate,
}: {
  children: React.ReactNode;
  animate: boolean;
}) {
  const ref = useRef<Group>(null),
    elapsed = useRef(animate ? 0 : 1);
  useFrame((_, dt) => {
    if (elapsed.current >= 1) return;
    const t = (elapsed.current = Math.min(1, elapsed.current + dt * 1.65));
    ref.current!.position.y =
      t < 0.78
        ? 1.65 * (1 - (t / 0.78) ** 2)
        : 0.12 * Math.sin(((t - 0.78) * Math.PI) / 0.22);
  });
  return <group ref={ref}>{children}</group>;
}
function Room({
  style,
  count,
  id,
}: {
  style: number;
  count: number;
  id: number;
}) {
  const glass = style === 0;
  const frame = glass ? trim : wood;
  const pane =
    count > 1
      ? ["#ffd242", "#ff9962", "#fdf599"][(count - 2) % 3]
      : glass
        ? "#39afd1"
        : ink;
  return (
    <>
      <Box
        p={[0, 0.49, 0]}
        s={[1.05, 0.96, 1.05]}
        c={["#21788c", "#bd503a", "#e6ad67"][style]}
      />
      <Box p={[0, 0.96, 0]} s={[1.1, 0.09, 1.1]} c={frame} />
      {[0, 1, 2, 3].map((n) => (
        <group key={n} rotation-y={(n * Math.PI) / 2}>
          <Box p={[-0.49, 0.46, 0.49]} s={[0.08, 0.94, 0.08]} c={frame} />
          <Box
            p={[0, 0.47, 0.526]}
            s={[0.78, 0.74, 0.035]}
            c={glass ? ink : trim}
          />
          <Box
            p={[0, 0.47, 0.55]}
            s={[glass ? 0.76 : 0.65, glass ? 0.72 : 0.61, 0.024]}
            c={pane}
          />
          <Box
            p={[0, 0.47, 0.57]}
            s={[0.038, 0.69, 0.025]}
            c={glass ? ink : trim}
          />
          {style === 1 && (
            <Box p={[0, 0.1, 0.57]} s={[0.88, 0.08, 0.19]} c={trim} />
          )}
        </group>
      ))}
      {id === 0 && (
        <>
          <Box p={[0, 0.4, 0.59]} s={[0.5, 0.8, 0.08]} c={wood} />
          <Box
            p={[0, 0.86, 0.68]}
            s={[0.9, 0.08, 0.38]}
            c={style === 1 ? "#ffad44" : trim}
          />
        </>
      )}
    </>
  );
}
function Roof({ style }: { style: number }) {
  if (style === 2)
    return (
      <>
        {[-1, 1].map((s) => (
          <Box
            key={s}
            p={[s * 0.61, 0.35, 0]}
            s={[1.52, 0.14, 2.56]}
            c="#197562"
            tilt={-s * 0.55}
          />
        ))}
        <Box p={[0, 0.76, 0]} s={[0.15, 0.16, 2.65]} c="#ffbe43" />
        {Array.from({ length: 12 }, (_, i) => (
          <Box
            key={i}
            p={[0, i * 0.055, 0]}
            s={[2.1 - i * 0.17, 0.06, 2.1]}
            c={wood}
          />
        ))}
      </>
    );
  return (
    <>
      <Box p={[0, 0.07, 0]} s={[2.33, 0.14, 2.33]} c={trim} />
      <Box p={[0, 0.2, 0]} s={[1.65, 0.2, 1.65]} c={ink} />
      {style === 0 ? (
        <>
          <Box p={[0, 0.4, 0]} s={[1.22, 0.26, 1.22]} c="#5dc9df" />
          <Box p={[0, 0.84, 0]} s={[0.08, 0.8, 0.08]} c={trim} />
        </>
      ) : (
        <Box p={[-0.6, 0.47, 0]} s={[0.43, 0.8, 0.43]} c="#bf4932" />
      )}
    </>
  );
}
export function Building({
  design,
  entries,
  animate,
}: {
  design: Design;
  entries: number[];
  animate: boolean;
}) {
  const cells = progress(entries),
    height = Math.ceil((cells.findLastIndex(Boolean) + 1) / 4);
  return (
    <group position-y={0.06}>
      <Box p={[0, 0.08, 0]} s={[2.38, 0.16, 2.38]} c={ink} />
      <Box p={[0, 0.17, 0]} s={[2.22, 0.04, 2.22]} c="#e4d1aa" />
      {cells.map((count, id) => {
        const floor = Math.floor(id / 4);
        if (floor >= height) return null;
        return (
          <group
            key={id}
            position={[
              id % 2 ? -0.535 : 0.535,
              0.19 + floor,
              id % 4 < 2 ? 0.535 : -0.535,
            ]}
          >
            {count ? (
              <Drop key={count} animate={animate && entries.at(-1) === id}>
                <Room style={design.style} count={count} id={id} />
              </Drop>
            ) : floor < height - 1 ? (
              <>
                {[-0.48, 0.48].map((x) => (
                  <Box
                    key={x}
                    p={[x, 0.5, 0.46]}
                    s={[0.066, 1, 0.066]}
                    c="#cc873a"
                  />
                ))}
                <Box p={[0, 0.96, 0]} s={[1.06, 0.07, 1.06]} c="#eab759" />
              </>
            ) : null}
          </group>
        );
      })}
      {cells.every(Boolean) && (
        <group position-y={3.19}>
          <Drop animate={animate}>
            <Roof style={design.style} />
          </Drop>
        </group>
      )}
    </group>
  );
}
