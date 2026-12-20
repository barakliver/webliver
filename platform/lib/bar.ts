// Bar calculator. Formulas are fixed by the product brief; change them only there.
export type Mix = "מגוון" | "יין ובירה" | "קוקטיילים";
export const MIXES: Mix[] = ["מגוון", "יין ובירה", "קוקטיילים"];

const SPLIT: Record<Mix, [number, number, number]> = {
  "מגוון": [0.36, 0.34, 0.3],
  "יין ובירה": [0.45, 0.42, 0.13],
  "קוקטיילים": [0.22, 0.26, 0.52],
};

export function barOrder(guests: number, hours: number, drinkers: number, mix: Mix) {
  const drinks = Math.round(guests * (drinkers / 100) * (1 + 0.8 * (hours - 1)));
  const [w, b, s] = SPLIT[mix];
  const wine = Math.ceil((drinks * w) / 5); // 5 glasses per bottle
  const beer = Math.ceil(drinks * b); // 330ml, one per drink
  const spirits = Math.ceil((drinks * s) / 16); // 16 shots per 0.7L
  const soft = Math.ceil(guests * 0.55);
  const bottles = wine + Math.ceil(beer / 6) + spirits; // beer counted in six-packs
  const cost = wine * 68 + beer * 11 + spirits * 145 + soft * 7;
  return { drinks, wine, beer, spirits, soft, bottles, cost };
}
