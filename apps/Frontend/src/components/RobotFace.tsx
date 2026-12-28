import { useRef } from "react";
import { useMouth } from "@/lib/mouth";
import type { Speech } from "@/lib/speech";
import interviewer from "../assets/interviewer.webp";

// Positions are in pixels of interviewer.webp (1536 x 864).
const EYES = [653, 883];
const EYE_Y = 349;
const MOUTH = { x: 768, y: 430, gap: 21 };

// The photo with light drawn over it: the eyes blink, and the mouth follows the
// loudness of the interviewer's voice.
export default function RobotFace({ speech }: { speech: Speech | null }) {
  const face = useRef<SVGSVGElement>(null);

  useMouth(face, speech, { y: MOUTH.y, rest: 7, reach: 62 });

  return (
    <svg ref={face} className="robot" viewBox="0 0 1536 864" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The AI interviewer">
      <defs>
        <radialGradient id="eye-light">
          <stop offset="0" stopColor="#6dfcb4" />
          <stop offset="0.75" stopColor="#4fea9b" />
          <stop offset="1" stopColor="#35d585" />
        </radialGradient>
        <filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9" /></filter>
        <filter id="wide" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="34" /></filter>
      </defs>
      <image href={interviewer} width="1536" height="864" />

      {EYES.map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={EYE_Y} rx="66" ry="72" fill="#020505" filter="url(#soft)" />
          <g className="eye">
            <ellipse cx={x} cy={EYE_Y} rx="45" ry="51" fill="#1fbf74" opacity="0.6" filter="url(#soft)" />
            <ellipse cx={x} cy={EYE_Y} rx="41" ry="47" fill="url(#eye-light)" />
          </g>
        </g>
      ))}

      <ellipse className="mouth-glow" cx={MOUTH.x} cy={MOUTH.y} rx="130" ry="60" fill="#1fe08c" filter="url(#wide)" />
      <ellipse className="chin-glow" cx={MOUTH.x} cy="530" rx="170" ry="34" fill="#34e896" filter="url(#wide)" />
      <g className="mouth">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <rect key={i} x={MOUTH.x + (i - 3) * MOUTH.gap - 6} y={MOUTH.y - 3.5} width="12" height="7" rx="3.5" />
        ))}
      </g>
    </svg>
  );
}
