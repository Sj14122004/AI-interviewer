import { useState } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {toast} from "sonner"
import axios from "axios";
import { BACKEND_URL } from "@/lib/config";
import { useNavigate } from "react-router-dom";
import "../../styles/Form.css";
export function Form() {
    const[github, setGithub] = useState("");
    const[loading, setLoading] = useState(false);
    const [resume, setResume] = useState<File | null>(null);
    const navigate = useNavigate();
    async function onSubmit(){
        
        
        if(!github){
          // TODO add a validation here
              console.log("sending request");
            toast("please provide valid github urls")
            return ;
        }
        
        setLoading(true);  
        try{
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
navigate(`/interview/${response.data.id}`)
console.log(response.data);
toast("Interview started!");
       
   }catch(err){
    console.error(err);
    toast("something went wrong");
   }
   }
  return (
  <div className="app">

  

    

    <div className="content">

      <div className="home-page">

        <div className="hero">
          <h1> AI Interviewer</h1>

          <p>
            Practice AI-powered interviews with resume analysis,
            GitHub review and realistic voice conversations.
          </p>
        </div>

        <div className="home-container">

          {/* LEFT */}

          <div className="interview-card">

            <h2 className = "head-ing">Interview Setup</h2>

            

            <div className="form-group">
              <label>GitHub Profile</label>

              <Input
                placeholder="https://github.com/username"
                onChange={(e) => setGithub(e.target.value)}
              />
            </div>

            <div className="form-group">

              <label>Resume (PDF)</label>

              <label className="upload-box">

                <div className="upload-icon">
                  📄
                </div>

                <h3>Upload Resume</h3>

                <p>Click to browse</p>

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
                  ✅ {resume.name}
                </div>
              )}

            </div>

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

          {/* RIGHT */}

          

        </div>

      </div>

    </div>

  </div>
);
}