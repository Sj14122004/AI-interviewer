import { useRef } from "react";
import { useMouth } from "@/lib/mouth";
import type { Speech } from "@/lib/speech";
import arm from "../assets/hero-arm.webp";
import body from "../assets/hero-body.webp";
import head from "../assets/hero-head.webp";
import wall from "../assets/hero-wall.webp";

// working: busy at the laptop. noticing: looks up at the visitor.
// greeting: waves. idle: smiles, with a hand back on the laptop.
export type Scene = "working" | "noticing" | "greeting" | "idle";

const SCREEN_LINES = [{ y: 625, width: 86 }, { y: 644, width: 91 }, { y: 662, width: 80 }];
const EYES = [-60, 60];
const MOUTH_Y = 50;

type HeroRobotProps = {
  scene: Scene;
  // The robot's own voice. `talking` is the how-to video's voice.
  speech: Speech | null;
  talking: boolean;
};

// One photo cut into wall, body, head and forearm. The eyes and mouth are drawn
// on the empty visor. Positions are in pixels of the photo (1536 x 864).
export default function HeroRobot({ scene, speech, talking }: HeroRobotProps) {
  const svg = useRef<SVGSVGElement>(null);
  useMouth(svg, speech, { y: MOUTH_Y, rest: 5, reach: 40 });

  return (
    <svg
      ref={svg}
      className={`hero-robot scene-${scene} ${talking ? "talking" : ""}`}
      viewBox="0 0 1536 864"
      preserveAspectRatio="xMaxYMax slice"
      role="img"
      aria-label="A white robot with a laptop, waving hello"
    >
      <defs>
        <filter id="hero-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <image href={wall} width="1536" height="864" />

      <g transform="translate(125 95) scale(0.89)">
        <image href={body} x="744" y="360" width="696" height="504" />
        <g className="hero-typing">
          {SCREEN_LINES.map(({ y, width }) => (
            <rect key={y} x="901" y={y} width={width} height="7" rx="3.5" />
          ))}
        </g>

        <g className="hero-head">
          <image href={head} x="864" y="120" width="372" height="304" />
          <g transform="translate(1047 281) rotate(-8.7)">
            <g className="hero-face">
              <g filter="url(#hero-glow)">
                {EYES.map((x) => (
                  <g key={x} className="hero-eye">
                    <ellipse className="eye-open" cx={x} cy="0" rx="17" ry="25" />
                    <path className="eye-smile" d={`M${x - 28} 12a28 28 0 0 1 56 0`} />
                  </g>
                ))}
              </g>
              <g className="mouth">
                {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                  <rect key={i} x={(i - 3) * 13 - 3.5} y={MOUTH_Y - 2.5} width="7" height="5" rx="2.5" />
                ))}
              </g>
            </g>
          </g>
        </g>

        <g className="hero-arm">
          <g className="hero-hand">
            <image href={arm} x="1316" y="136" width="192" height="408" />
          </g>
        </g>
      </g>
    </svg>
  );
}
