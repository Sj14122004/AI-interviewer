import "../../styles/Home.css";
import { useNavigate } from "react-router-dom";

export default function Home() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  return (
    <main className="home-page-shell">
      <div className="home-content">

        {/* Account Actions */}
        <div className="account-actions">
          <button onClick={handleLogout}>
            Logout
          </button>
        </div>

        {/* ================= HERO ================= */}

        <section className="ai-hero">

          {/* Hero Header */}
          <div className="ai-hero-header">

            <div className="brand-area">
              <div className="brand-icon-svg">
                <svg
                  width="42"
                  height="42"
                  viewBox="0 0 48 48"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect
                    x="6"
                    y="7"
                    width="36"
                    height="31"
                    rx="10"
                    fill="url(#brandGradient)"
                  />

                  <circle cx="17" cy="21" r="3" fill="white" />
                  <circle cx="31" cy="21" r="3" fill="white" />

                  <path
                    d="M16 29C18.5 32 29.5 32 32 29"
                    stroke="white"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  <path
                    d="M24 7V3"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  <circle cx="24" cy="3" r="2" fill="#38BDF8" />

                  <path
                    d="M6 20H2"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />

                  <path
                    d="M42 20H46"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />

                  <defs>
                    <linearGradient
                      id="brandGradient"
                      x1="6"
                      y1="7"
                      x2="42"
                      y2="38"
                      gradientUnits="userSpaceOnUse"
                    >
                      <stop stopColor="#3B82F6" />
                      <stop offset="1" stopColor="#7C3AED" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>

              <div>
                <h2>
                  <span>AI</span> Interviewer
                </h2>

                <p>
                  Practice. Improve. Succeed.
                </p>
              </div>
            </div>

            <div className="future-text">
              YOUR
              <br />
              FUTURE
              <br />
              STARTS
              <br />
              HERE
            </div>

          </div>


          {/* ================= INTERVIEW SCENE ================= */}

          <div className="interview-scene">

            {/* ================= CANDIDATE ================= */}

            <div className="candidate">

              <svg
                className="candidate-svg"
                viewBox="0 0 220 330"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >

                {/* Head */}
                <ellipse
                  cx="110"
                  cy="90"
                  rx="53"
                  ry="62"
                  fill="#B87952"
                />

                {/* Hair */}
                <path
                  d="
                    M60 88
                    C55 45 76 25 111 25
                    C150 25 168 48 161 91
                    C145 73 123 66 94 68
                    C80 70 68 77 60 88Z
                  "
                  fill="#111827"
                />

                {/* Eyes */}
                <circle
                  cx="91"
                  cy="91"
                  r="5"
                  fill="#172033"
                />

                <circle
                  cx="130"
                  cy="91"
                  r="5"
                  fill="#172033"
                />

                {/* Nose */}
                <path
                  d="M109 94L105 108L112 109"
                  stroke="#8B5E3C"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Neck */}
                <rect
                  x="92"
                  y="143"
                  width="36"
                  height="35"
                  rx="12"
                  fill="#A96F4B"
                />

                {/* Shirt */}
                <path
                  d="
                    M92 164
                    C62 169 37 190 32 224
                    L25 310
                    H195
                    L188 224
                    C183 190 158 169 128 164
                    L110 184
                    L92 164Z
                  "
                  fill="#16263A"
                />

                {/* Shirt lines */}
                <path
                  d="M72 203V285"
                  stroke="#26384D"
                  strokeWidth="3"
                />

                <path
                  d="M148 203V285"
                  stroke="#26384D"
                  strokeWidth="3"
                />

                {/* Collar */}
                <path
                  d="M92 164L110 185L128 164"
                  stroke="#2F4055"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />

              </svg>

            </div>


            {/* ================= INTERVIEW PANEL ================= */}

            <div className="interview-panel">

              <div className="live-status">
                <span></span>
                Interview in Progress
              </div>


              <div className="ai-question-label">

                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="#38BDF8"
                    strokeWidth="2"
                  />

                  <circle
                    cx="9"
                    cy="10"
                    r="1.5"
                    fill="#38BDF8"
                  />

                  <circle
                    cx="15"
                    cy="10"
                    r="1.5"
                    fill="#38BDF8"
                  />

                  <path
                    d="M8 15C10 17 14 17 16 15"
                    stroke="#38BDF8"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>

                AI Interviewer

              </div>


              <div className="question-box">
                Can you introduce
                <br />
                yourself?
              </div>


              {/* SVG WAVEFORM */}

              <div className="waveform">

                <svg
                  viewBox="0 0 180 50"
                  width="180"
                  height="50"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >

                  <path
                    d="M5 25H12"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M20 18V32"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M35 10V40"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M50 20V30"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M65 5V45"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M80 15V35"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M95 8V42"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M110 18V32"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M125 5V45"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M140 15V35"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M155 10V40"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                  <path
                    d="M170 20V30"
                    stroke="#38BDF8"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />

                </svg>

              </div>

            </div>


            {/* ================= AI ROBOT ================= */}

            <div className="ai-robot">

              <svg
                className="robot-svg"
                viewBox="0 0 280 330"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >

                {/* Left Ear */}
                <rect
                  x="25"
                  y="86"
                  width="25"
                  height="55"
                  rx="12"
                  fill="#7DD3FC"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />

                {/* Right Ear */}
                <rect
                  x="230"
                  y="86"
                  width="25"
                  height="55"
                  rx="12"
                  fill="#7DD3FC"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />


                {/* Robot Head */}
                <rect
                  x="50"
                  y="30"
                  width="180"
                  height="150"
                  rx="65"
                  fill="#DCEEFF"
                  stroke="#38BDF8"
                  strokeWidth="3"
                />


                {/* Head Highlight */}
                <ellipse
                  cx="105"
                  cy="65"
                  rx="38"
                  ry="18"
                  fill="white"
                  opacity="0.35"
                />


                {/* Eyes */}
                <circle
                  cx="105"
                  cy="102"
                  r="13"
                  fill="#38BDF8"
                />

                <circle
                  cx="175"
                  cy="102"
                  r="13"
                  fill="#38BDF8"
                />


                {/* Eye Glow */}
                <circle
                  cx="105"
                  cy="102"
                  r="20"
                  stroke="#38BDF8"
                  strokeOpacity="0.18"
                  strokeWidth="5"
                />

                <circle
                  cx="175"
                  cy="102"
                  r="20"
                  stroke="#38BDF8"
                  strokeOpacity="0.18"
                  strokeWidth="5"
                />


                {/* Mouth */}
                <rect
                  x="108"
                  y="133"
                  width="64"
                  height="7"
                  rx="3.5"
                  fill="#38BDF8"
                />


                {/* Neck */}
                <rect
                  x="117"
                  y="178"
                  width="46"
                  height="28"
                  rx="8"
                  fill="#94A3B8"
                />


                {/* Body */}
                <rect
                  x="65"
                  y="195"
                  width="150"
                  height="110"
                  rx="32"
                  fill="#DCEEFF"
                  stroke="#38BDF8"
                  strokeWidth="3"
                />


                {/* Body Highlight */}
                <path
                  d="M88 220C95 207 110 202 125 202"
                  stroke="white"
                  strokeOpacity="0.35"
                  strokeWidth="7"
                  strokeLinecap="round"
                />


                {/* AI Display */}
                <rect
                  x="105"
                  y="225"
                  width="70"
                  height="55"
                  rx="12"
                  fill="#082F49"
                />

                <text
                  x="140"
                  y="260"
                  textAnchor="middle"
                  fill="#38BDF8"
                  fontSize="23"
                  fontWeight="700"
                  fontFamily="Arial, sans-serif"
                >
                  AI
                </text>


                {/* Left Arm */}
                <line
                  x1="70"
                  y1="220"
                  x2="22"
                  y2="185"
                  stroke="#BAE6FD"
                  strokeWidth="22"
                  strokeLinecap="round"
                />


                {/* Right Arm */}
                <line
                  x1="210"
                  y1="220"
                  x2="258"
                  y2="185"
                  stroke="#BAE6FD"
                  strokeWidth="22"
                  strokeLinecap="round"
                />


                {/* Arm highlights */}
                <line
                  x1="70"
                  y1="218"
                  x2="27"
                  y2="187"
                  stroke="#E0F2FE"
                  strokeWidth="7"
                  strokeLinecap="round"
                  opacity="0.5"
                />

                <line
                  x1="210"
                  y1="218"
                  x2="253"
                  y2="187"
                  stroke="#E0F2FE"
                  strokeWidth="7"
                  strokeLinecap="round"
                  opacity="0.5"
                />

              </svg>

            </div>

          </div>


          {/* ================= MAIN CTA ================= */}

          <div className="hero-title">

            <h1>
              Ace Every Interview{" "}
              <span>with AI</span>
            </h1>

            <p>
              Realistic AI Mock Interviews
              <b> • </b>
              Personalized Feedback
              <b> • </b>
              Track Your Progress
            </p>

          </div>


          {/* ================= FEATURES ================= */}

          <div className="hero-features">


            {/* Upload Resume */}

            <div className="hero-feature">

              <div className="feature-icon blue">

                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M6 3H14L19 8V21H6V3Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />

                  <path
                    d="M14 3V8H19"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />

                  <path
                    d="M9 13H16"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <path
                    d="M9 17H14"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>

              </div>

              <div>
                <h4>Upload Resume</h4>

                <p>
                  Get AI ready with
                  <br />
                  your background
                </p>
              </div>

            </div>


            {/* Voice Interview */}

            <div className="hero-feature">

              <div className="feature-icon cyan">

                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <rect
                    x="8"
                    y="3"
                    width="8"
                    height="12"
                    rx="4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  />

                  <path
                    d="M5 11C5 14.866 8.134 18 12 18C15.866 18 19 14.866 19 11"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <path
                    d="M12 18V22"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <path
                    d="M9 22H15"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>

              </div>

              <div>
                <h4>Voice Interview</h4>

                <p>
                  Speak naturally,
                  <br />
                  we transcribe
                </p>
              </div>

            </div>


            {/* AI Questions */}

            <div className="hero-feature">

              <div className="feature-icon purple">

                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M9 18C7.2 17 6 15.2 6 13C6 10.2 8.2 8 11 8C13.8 8 16 10.2 16 13C16 15.2 14.8 17 13 18"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <path
                    d="M9 21H13"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <path
                    d="M10 5C10 3.9 10.9 3 12 3C13.1 3 14 3.9 14 5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <circle
                    cx="9"
                    cy="12"
                    r="1"
                    fill="currentColor"
                  />

                  <circle
                    cx="14"
                    cy="12"
                    r="1"
                    fill="currentColor"
                  />
                </svg>

              </div>

              <div>
                <h4>AI Questions</h4>

                <p>
                  Smart questions
                  <br />
                  based on your profile
                </p>
              </div>

            </div>


            {/* AI Feedback */}

            <div className="hero-feature">

              <div className="feature-icon orange">

                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M5 5H19V16H8L5 19V5Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />

                  <path
                    d="M8 9H16"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />

                  <path
                    d="M8 13H13"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>

              </div>

              <div>
                <h4>AI Feedback</h4>

                <p>
                  Detailed feedback
                  <br />
                  to improve
                </p>
              </div>

            </div>


            {/* Track Progress */}

            <div className="hero-feature">

              <div className="feature-icon green">

                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="M5 19V11"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />

                  <path
                    d="M12 19V5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />

                  <path
                    d="M19 19V8"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />

                  <path
                    d="M4 19H20"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>

              </div>

              <div>
                <h4>Track Progress</h4>

                <p>
                  Analyze performance
                  <br />
                  & improve every time
                </p>
              </div>

            </div>

          </div>


          {/* ================= BOTTOM MESSAGE ================= */}

          <div className="hero-bottom">

            <span></span>

            <p>
              Practice Today.
              <strong> Perform Tomorrow.</strong>
            </p>

            <span></span>

          </div>

        </section>


        {/* ================= RECENT ================= */}

        <section className="recent">

          <h2>Recent Interviews</h2>

          <ul>
            <li>Google SDE Interview</li>
            <li>Amazon Internship</li>
            <li>Microsoft Backend</li>
          </ul>

        </section>

      </div>

    </main>
  );
}