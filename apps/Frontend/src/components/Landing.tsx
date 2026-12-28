import { CirclePlay, Hand, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { STAGES } from "@/lib/stages";
import { useWelcome } from "@/lib/welcome";
import screen from "../assets/interview-screen.webp";
import BugTeaser from "./BugTeaser";
import DemoPlayer, { type DemoMode } from "./DemoPlayer";
import HeroRobot from "./HeroRobot";
import Footer from "./Footer";
import Reviews from "./Reviews";
import TopNav from "./TopNav";

const included = [
  "Spoken questions",
  "Camera on",
  "Resume questions",
  "Broken Code Round",
  "Skill scores",
  "Written feedback",
  "Progress graph",
  "Full transcript",
];

export default function Landing() {
  const { hash } = useLocation();
  const [demo, setDemo] = useState<DemoMode>("mini");
  const { scene, speech, waiting, welcoming, greet, finish } = useWelcome(!!hash);
  const [talking, setTalking] = useState(false);
  const [watchRequests, setWatchRequests] = useState(0);

  function watch() {
    finish();
    setDemo("large");
    setWatchRequests((count) => count + 1);
  }

  // Links such as /#how from other pages land on the right section.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="landing">
      <TopNav onWatch={watch} />

      <main>
      <section className="hero">
        <HeroRobot scene={scene} speech={speech} talking={talking && !speech} />
        {speech && (
          <p className="hero-caption">Hi there! Welcome to the AI-powered voice interview platform.</p>
        )}
        <div className="hero-copy">
          <ul className="pills">
            <li>Voice and video</li>
            <li>Resume based</li>
            <li>Scored by AI</li>
          </ul>
          <h1>AI-powered interview practice platform</h1>
          {waiting ? (
            <>
              <p>Your interviewer is busy at its laptop. Say hi, and it will look up and welcome you.</p>
              <div className="hero-actions">
                <button type="button" className="btn btn-light hero-hi">
                  <Hand size={24} aria-hidden />
                  Say hi
                </button>
              </div>
              <p className="hero-sound"><Volume2 size={18} aria-hidden /> It talks, so turn your sound on.</p>
            </>
          ) : (
            <>
              <p>
                Talk through a realistic software engineering interview, then see
                exactly what to work on before the next one.
              </p>
              <div className="hero-actions">
                <button type="button" className="btn btn-light" onClick={watch}>
                  <CirclePlay size={20} aria-hidden />
                  Watch how it works
                </button>
                <button type="button" className="btn btn-outline" onClick={greet} disabled={welcoming}>
                  <Hand size={20} aria-hidden />
                  Say hi to the robot
                </button>
              </div>
              <fieldset className="tech">
                <legend>What you get</legend>
                <ul>
                  {included.map((name) => <li key={name}>{name}</li>)}
                </ul>
              </fieldset>
            </>
          )}
        </div>
      </section>

      <section className="how" id="how">
        <h2>Interview practice built around your own work</h2>
        <div className="how-grid">
          <div className="how-text">
            <p>
              Add your resume and GitHub profile. The interviewer reads both and asks
              about the projects you built, the choices you made and the skills you list.
            </p>
            <p>
              Answer out loud, on camera, in full screen. Your speech becomes text and
              shapes the next question. Your video stays on your device.
            </p>
            <p>
              Every question is checked against the ones you have already had, and your
              next interview gives you practice on what you found hardest last time.
            </p>
          </div>
          <div className="how-screen">
            <img src={screen} alt="The interview screen, with the AI interviewer and the candidate side by side" width={1280} height={720} loading="lazy" decoding="async" />
          </div>
        </div>
      </section>

      <BugTeaser />

      <section className="stages" id="stages">
        <h2>One interview, 17 questions</h2>
        <p>Wider blocks have more questions. Most of your time goes to technical ones.</p>
        <ol>
          {STAGES.map((stage) => (
            <li key={stage.name} style={{ flexGrow: stage.questions }}>
              <strong>{stage.questions}</strong>
              <h3>{stage.name}</h3>
              <span>{stage.about}</span>
            </li>
          ))}
        </ol>
      </section>

      <Reviews />
      </main>
      <Footer />

      <DemoPlayer
        mode={welcoming ? "closed" : demo}
        onMode={setDemo}
        onPlaying={setTalking}
        watchRequests={watchRequests}
        hold={welcoming}
      />
    </div>
  );
}
