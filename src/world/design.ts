export const styles = {
  brick: "Brick studio",
  glass: "Glass tower",
  timber: "Timber hall",
};
export const palettes = { clay: "Sunrise", mist: "Coast", moss: "Forest" };
export type Choice = { design: string; palette: string };
export function architecture({ design, palette }: Choice, id: string) {
  const variant = palette === "mist" ? 1 : palette === "moss" ? 2 : 0;
  const glass = design === "glass",
    timber = design === "timber";
  const accent = (
    glass
      ? ["#309bc0", "#3965ad", "#218d88"]
      : timber
        ? ["#efb768", "#edce91", "#cda467"]
        : ["#cf6044", "#c67a65", "#aa5842"]
  )[variant];
  const roof = ["#27665b", "#354d79", "#435238"][variant];
  const hash = Array.from(id).reduce(
    (v, c) => (Math.imul(v, 31) + c.charCodeAt(0)) >>> 0,
    0,
  );
  return {
    glass,
    timber,
    accent,
    roof,
    variant,
    trim: glass ? "#ecfffe" : timber ? "#613b29" : "#ffe2b4",
    width:
      (glass ? 0.81 : timber ? 1.03 : 0.96) +
      (hash % 5) * 0.01 -
      variant * 0.025,
    height: (glass ? 0.82 : timber ? 0.98 : 0.91) + variant * 0.035,
  };
}
