import { useMemo } from "react";
import { BoxGeometry, Color, Float32BufferAttribute } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { random } from "../world";
export const styles = ["Glass tower", "Brick studio", "Timber hall"];
export type Design = { style: number; variant: number };
function build(seed: string, { style, variant }: Design) {
  const r = random(seed + ":" + style + ":" + variant);
  const glass = style === 0,
    hall = style === 2;
  const parts: BoxGeometry[] = [];
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    tilt = 0,
  ) {
    const g = new BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z);
    const c = new Color(color);
    g.setAttribute(
      "color",
      new Float32BufferAttribute(
        Array(g.attributes.position.count).fill(c.toArray()).flat(),
        3,
      ),
    );
    parts.push(g);
  }
  const wood = "#643833",
    ivory = "#fff1cc",
    dark = "#254455";
  const w = (glass ? 1.48 : 1.96) + r() * 0.32,
    d = w + 0.12;
  const floors = glass ? 4 + Math.floor(r() * 3) : hall ? 1 : 2;
  const h = hall ? 1.52 : glass ? 0.77 : 1.08;
  const top = floors * h + 0.14;
  const wall = glass
    ? r() < 0.5
      ? "#38adca"
      : "#388bc0"
    : hall
      ? "#edb773"
      : r() < 0.5
        ? "#c35236"
        : "#aa453b";
  block(0, 0.07, 0, w + 0.24, 0.14, d + 0.24, dark);
  for (let i = 0; i < floors; i++) {
    const y = 0.14 + h * i;
    block(0, y + h / 2, 0, w, h, d, wall);
    block(0, y + h, 0, w + 0.16, 0.1, d + 0.16, glass ? ivory : wood);
    for (const sign of [-1, 1]) {
      for (const j of [-1, 0, 1]) {
        const x = j * w * 0.32;
        if (glass) {
          block(x, y + h * 0.5, (sign * d) / 2, 0.045, h, 0.05, dark);
          block(
            (sign * w) / 2,
            y + h * 0.5,
            j * d * 0.32,
            0.05,
            h,
            0.045,
            dark,
          );
        } else {
          const pane = r() < 0.4 ? "#ffe792" : dark;
          block(x, y + h * 0.55, (sign * d) / 2, 0.39, 0.6, 0.08, ivory);
          block(x, y + h * 0.55, sign * (d / 2 + 0.04), 0.3, 0.49, 0.05, pane);
          block(
            (sign * w) / 2,
            y + h * 0.55,
            j * d * 0.32,
            0.09,
            0.57,
            0.4,
            ivory,
          );
          block(
            sign * (w / 2 + 0.05),
            y + h * 0.55,
            j * d * 0.32,
            0.05,
            0.46,
            0.31,
            pane,
          );
        }
      }
      for (const side of [-1, 1])
        block(
          (sign * w) / 2,
          y + h / 2,
          (side * d) / 2,
          0.13,
          h,
          0.13,
          glass ? ivory : wood,
        );
    }
  }
  block(0, 0.54, d / 2 + 0.1, 0.47, 0.84, 0.12, wood);
  block(0, 1, d / 2 + 0.19, 0.78, 0.1, 0.46, glass ? ivory : dark);
  if (hall) {
    const pitch = 0.58 + r() * 0.2;
    for (const s of [-1, 1]) {
      block(
        s * w * 0.29,
        top + 0.29 * w * Math.tan(pitch),
        0,
        (w * 0.62) / Math.cos(pitch),
        0.17,
        d + 0.49,
        "#1c7167",
        -s * pitch,
      );
      for (let j = -2; j <= 2; j++)
        block(
          s * w * 0.29,
          top + 0.29 * w * Math.tan(pitch) + 0.09,
          j * d * 0.26,
          (w * 0.62) / Math.cos(pitch),
          0.065,
          0.06,
          "#419687",
          -s * pitch,
        );
    }
    for (let i = 0; i < 18; i++)
      block(
        0,
        top + ((i + 0.5) * w * 0.58 * Math.tan(pitch)) / 18,
        0,
        w * (1 - i / 18),
        0.1,
        d,
        wood,
      );
    block(
      0,
      top + 0.58 * w * Math.tan(pitch),
      0,
      0.17,
      0.19,
      d + 0.62,
      "#f0b34c",
    );
  } else if (glass) {
    block(0, top + 0.22, 0, w * 0.68, 0.41, d * 0.66, wall);
    block(0, top + 0.44, 0, w * 0.77, 0.09, d * 0.75, ivory);
    block(0.3, top + 0.82, 0, 0.055, 0.82, 0.055, dark);
    block(0.3, top + 1.24, 0, 0.13, 0.13, 0.13, "#ff6040");
  } else {
    block(0, top + 0.11, 0, w + 0.25, 0.16, d + 0.25, ivory);
    block(0, top + 0.2, 0, w, 0.07, d, dark);
    block(-0.65, top + 0.53, -0.62, 0.4, 0.75, 0.4, wall);
    block(-0.65, top + 0.92, -0.62, 0.48, 0.11, 0.48, ivory);
    for (let i = -3; i <= 3; i++)
      block(
        i * 0.28,
        1.13,
        d / 2 + 0.21,
        0.28,
        0.09,
        0.53,
        i % 2 ? ivory : "#ec6235",
      );
    for (let j = -1; j <= 1; j++)
      block(0.44, top + 0.29, j * 0.42, 0.78, 0.1, 0.36, "#7ed8dc");
  }
  return mergeGeometries(parts);
}
export function Building({ seed, design }: { seed: string; design: Design }) {
  const geometry = useMemo(() => build(seed, design), [seed, design]);
  return (
    <mesh position-y={0.06} geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors />
    </mesh>
  );
}
