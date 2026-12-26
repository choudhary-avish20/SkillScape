import { Box } from "./Building";
import { plot } from "./layout";

const cream = "#fff1ca",
  red = "#bb5139",
  slate = "#275760",
  gold = "#f9ae31";
function Cap({ y, size, h }: { y: number; size: number; h: number }) {
  return (
    <mesh castShadow position={[0, y, 0]} rotation={[0, Math.PI / 4, 0]}>
      <coneGeometry args={[size * 0.708, h, 4]} />
      <meshStandardMaterial color={slate} flatShading />
    </mesh>
  );
}

export function TownHall({ index }: { index: number }) {
  const { x, z } = plot(index);
  return (
    <group position={[x, 0.02, z]}>
      <Box at={[0, 0.06, 0]} size={[2.65, 0.12, 2.65]} tint="#eed3a0" />
      <Box at={[0, 0.68, 0]} size={[2.05, 1.12, 2.05]} tint="#eda654" />
      <Box at={[0, 1.23, 0]} size={[2.3, 0.14, 2.3]} tint={cream} />
      <Cap size={2.46} h={0.85} y={1.7} />
      <Box at={[0, 2.01, 0]} size={[0.95, 1.14, 0.95]} tint={red} />
      <Box at={[0, 2.54, 0]} size={[1.1, 0.11, 1.1]} tint={cream} />
      <Cap size={1.3} h={0.76} y={2.96} />
      <Box at={[0, 3.55, 0]} size={[0.055, 0.72, 0.055]} tint={gold} />
      <Box at={[0.32, 3.77, 0]} size={[0.6, 0.32, 0.06]} tint="#ee5441" />
      {[0, 1, 2, 3].map((side) => (
        <group key={side} rotation={[0, (side * Math.PI) / 2, 0]}>
          <Box at={[0, 0.55, 1.032]} size={[0.53, 0.85, 0.06]} tint="#733e30" />
          <Box at={[0, 0.97, 1.1]} size={[0.85, 0.1, 0.38]} tint={red} />
          <Box at={[0, 0.19, 1.17]} size={[0.77, 0.14, 0.33]} tint={cream} />
          {[-1, 1].map((s) => (
            <group key={s} position-x={s * 0.66}>
              <Box
                at={[0, 0.73, 1.03]}
                size={[0.41, 0.59, 0.06]}
                tint={cream}
              />
              <Box
                at={[0, 0.73, 1.07]}
                size={[0.29, 0.45, 0.04]}
                tint="#377989"
              />
              <Box
                at={[0, 0.72, 1.096]}
                size={[0.31, 0.05, 0.03]}
                tint={cream}
              />
            </group>
          ))}
          <mesh position={[0, 2.17, 0.48]}>
            <circleGeometry args={[0.31, 20]} />
            <meshBasicMaterial color={cream} />
          </mesh>
          <Box at={[0, 2.255, 0.49]} size={[0.044, 0.2, 0.025]} tint={slate} />
          <Box
            at={[0.068, 2.17, 0.49]}
            size={[0.17, 0.044, 0.025]}
            tint={slate}
          />
        </group>
      ))}
    </group>
  );
}

export function Garden({ index }: { index: number }) {
  const { x, z } = plot(index);
  return (
    <group position={[x, 0.035, z]}>
      {index % 3 === 0 ? (
        <group scale={[1, 0.18, 0.82]}>
          <mesh>
            <cylinderGeometry args={[1.19, 1.23, 0.34, 12]} />
            <meshStandardMaterial color="#ecdaaa" />
          </mesh>
          <mesh position-y={0.2}>
            <cylinderGeometry args={[1.08, 1.08, 0.16, 12]} />
            <meshStandardMaterial color="#45b5c3" />
          </mesh>
          {[-0.54, 0.15, 0.48].map((a, i) => (
            <mesh key={a} position={[a, 0.34, Math.sin(i * 4) * 0.54]}>
              <cylinderGeometry args={[0.16, 0.16, 0.12, 8]} />
              <meshStandardMaterial color="#85bf5b" />
            </mesh>
          ))}
        </group>
      ) : (
        <>
          {[-0.55, 0, 0.55].map((a, i) => (
            <group key={a} position={[a, 0, Math.sin(i * 3.9 + index) * 0.43]}>
              <mesh position-y={0.2} castShadow>
                <dodecahedronGeometry args={[0.38, 0]} />
                <meshStandardMaterial
                  flatShading
                  color={i === 1 ? "#64a34b" : "#458759"}
                />
              </mesh>
              <Box
                at={[0.06, 0.57, 0.04]}
                size={[0.16, 0.16, 0.16]}
                tint={i % 2 ? cream : "#ff9275"}
              />
            </group>
          ))}
          <Box at={[0, 0.28, 0.93]} size={[1.16, 0.12, 0.34]} tint="#ae673c" />
          <Box at={[0, 0.52, 1.08]} size={[1.16, 0.27, 0.08]} tint="#dd9049" />
          {[-0.4, 0.4].map((a) => (
            <Box
              key={a}
              at={[a, 0.15, 0.93]}
              size={[0.1, 0.3, 0.24]}
              tint="#674533"
            />
          ))}
        </>
      )}
    </group>
  );
}
