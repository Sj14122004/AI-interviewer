import { useState } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  VolumeX,
  Mic,
  Wifi,
  Lightbulb,
  Info,
  FileText,
} from "lucide-react";
import { toast } from "sonner";
import axios from "axios";
import { BACKEND_URL } from "@/lib/config";
import { useNavigate } from "react-router-dom";
import "../../styles/Form.css";

export function Form() {
  const [github, setGithub] = useState("");
  const [loading, setLoading] = useState(false);
  const [resume, setResume] = useState<File | null>(null);

  const navigate = useNavigate();

  async function onSubmit() {
    if (!github) {
      toast("Please provide a valid GitHub URL");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();

      formData.append("github", github);

      if (resume) {
        formData.append("resume", resume);
      }

      const token = localStorage.getItem("token");

      const response = await axios.post(
        `${BACKEND_URL}/api/v1/pre-interview`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      console.log(response.data);

      navigate(`/interview/${response.data.id}`);

      toast("Interview started!");
    } catch (err) {
      console.error(err);
      toast("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">

      <div className="content">

        <div className="home-page">

          {/* ================= HEADER ================= */}

          <div className="hero">

            <h1>AI Interviewer</h1>

            <p>
              Practice AI-powered interviews with resume analysis,
              GitHub review and realistic voice conversations.
            </p>

          </div>


          {/* ================= INTERVIEW AREA ================= */}

          <div className="interview-setup-container">

            <div className="interview-layout">


              {/* ================= LEFT : FORM ================= */}

              <div className="interview-card">

                <h2 className="head-ing">
                  Interview Setup
                </h2>


                {/* GitHub */}

                <div className="form-group">

                  <label>
                    GitHub Profile
                    <p style={{ fontSize: "13px", fontWeight: 500 }}>
                      Only paste GitHub profile link
                    </p>
                  </label>

                  <Input
                    placeholder="https://github.com/username"
                    value={github}
                    onChange={(e) =>
                      setGithub(e.target.value)
                    }
                  />

                </div>


                {/* Resume */}

                <div className="form-group">

                  <label>
                    Resume (PDF)
                  </label>

                  <label className="upload-box">

                    <div className="upload-icon">
                      <FileText
                        size={44}
                        strokeWidth={1.6}
                      />
                    </div>

                    <h3>
                      Upload Resume
                    </h3>

                    <p>
                      Click to browse
                    </p>

                    <input
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          setResume(e.target.files[0]);
                        }
                      }}
                    />

                  </label>


                  {resume && (
                    <div className="resume-name">
                      <span>✓</span>
                      {resume.name}
                    </div>
                  )}

                </div>


                {/* Start Interview */}

                <Button
                  className="start-btn"
                  disabled={loading}
                  onClick={onSubmit}
                >
                  {loading
                    ? "Preparing Interview..."
                    : "Start AI Interview"}
                </Button>

              </div>


              {/* ================= RIGHT : INSTRUCTIONS ================= */}

              <div className="interview-instructions">

                <h3>
                  Before You Start
                </h3>


                {/* Quiet Environment */}

                <div className="instruction-item">

                  <div className="instruction-icon">
                    <VolumeX
                      size={20}
                      strokeWidth={1.8}
                    />
                  </div>

                  <div className="instruction-content">

                    <strong>
                      Quiet Environment
                    </strong>

                    <p>
                      Make sure you are sitting in a
                      quiet place without background noise.
                    </p>

                  </div>

                </div>


                {/* Microphone */}

                <div className="instruction-item">

                  <div className="instruction-icon">
                    <Mic
                      size={20}
                      strokeWidth={1.8}
                    />
                  </div>

                  <div className="instruction-content">

                    <strong>
                      Check Your Microphone
                    </strong>

                    <p>
                      Make sure your microphone is
                      connected and working properly.
                    </p>

                  </div>

                </div>


                {/* Internet */}

                <div className="instruction-item">

                  <div className="instruction-icon">
                    <Wifi
                      size={20}
                      strokeWidth={1.8}
                    />
                  </div>

                  <div className="instruction-content">

                    <strong>
                      Stable Internet
                    </strong>

                    <p>
                      Use a stable internet connection
                      for a smooth interview.
                    </p>

                  </div>

                </div>


                {/* Speaking */}

                <div className="instruction-item">

                  <div className="instruction-icon">
                    <Lightbulb
                      size={20}
                      strokeWidth={1.8}
                    />
                  </div>

                  <div className="instruction-content">

                    <strong>
                      Be Ready to Speak
                    </strong>

                    <p>
                      Answer clearly and naturally just
                      like a real interview.
                    </p>

                  </div>

                </div>


                {/* Information */}

                <div className="instruction-note">

                  <Info
                    size={18}
                    strokeWidth={1.8}
                  />

                  <p>
                    Your microphone will be used during
                    the interview to capture your answers.
                  </p>

                </div>

              </div>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
}