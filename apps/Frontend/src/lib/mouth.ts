import { useEffect, type RefObject } from "react";
import { levelNow, type Speech } from "./speech";

const BARS = [0.35, 0.6, 0.85, 1, 0.85, 0.6, 0.35];

// Moves the bars of a robot's mouth with the loudness of its voice. `y` is the
// middle of the mouth, `rest` the height when silent and `reach` how far it opens.
export function useMouth(
  ref: RefObject<SVGSVGElement | null>,
  speech: Speech | null,
  { y, rest, reach }: { y: number; rest: number; reach: number }
) {
  useEffect(() => {
    const svg = ref.current!;
    const bars = Array.from(svg.querySelectorAll<SVGRectElement>(".mouth rect"));
    let frame = 0;
    let level = 0;

    const draw = (time: number) => {
      const target = speech ? levelNow(speech) : 0;
      level += (target - level) * (target > level ? 0.6 : 0.25);

      bars.forEach((bar, i) => {
        const ripple = 0.75 + 0.25 * Math.sin(time / 70 + i * 1.9);
        const height = rest + reach * level * BARS[i]! * ripple;
        bar.setAttribute("height", String(height));
        bar.setAttribute("y", String(y - height / 2));
      });
      svg.style.setProperty("--level", level.toFixed(3));

      if (speech || level > 0.01) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [speech]);
}
