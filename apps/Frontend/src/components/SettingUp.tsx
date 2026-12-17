import { Check, LoaderCircle, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import type { Speech } from "@/lib/speech";
import HeroRobot from "./HeroRobot";

export type Step = {
  label: string;
  state: "working" | "done" | "problem";
  // What went wrong and how to fix it.
  help?: string;
};

type SettingUpProps = {
  title: string;
  steps: Step[];
  ready?: boolean;
  speech?: Speech | null;
  children?: ReactNode;
};

const ICONS = { working: LoaderCircle, done: Check, problem: TriangleAlert };

// Fills the screen while the robot gets the interview ready on its laptop.
export default function SettingUp({ title, steps, ready = false, speech = null, children }: SettingUpProps) {
  return (
    <div className="setting-up">
      <HeroRobot scene={ready ? "greeting" : speech ? "noticing" : "working"} speech={speech} talking={false} />
      <div className="setting-up-copy">
        <h1>{title}</h1>
        <ul aria-live="polite">
          {steps.map(({ label, state, help }) => {
            const Icon = ICONS[state];
            return (
              <li key={label} className={`step-${state}`}>
                <span className="step-icon"><Icon size={20} aria-hidden /></span>
                <div>
                  <strong>{label}</strong>
                  {help && <p>{help}</p>}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="setting-up-actions">{children}</div>
      </div>
    </div>
  );
}
