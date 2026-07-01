import { useState } from "react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {toast} from "sonner"
import axios from "axios";
import { BACKEND_URL } from "@/lib/config";
import { useNavigate } from "react-router";
export function Form() {
    const[github, setGithub] = useState("");
    const[loading, setLoading] = useState(false);
    const [linkedin, setLinkedin] = useState("");
    const [resume, setResume] = useState<File | null>(null);
    const navigate = useNavigate();
    async function onSubmit(){
        
        
        if(!github){//TODO add linkedlink also herw
          // TODO add a validation here
              console.log("sending request");
            toast("please provide valid github and linked urls")
            return ;
        }
        
        setLoading(true);  
        try{
        const formData = new FormData();

formData.append("github", github);
formData.append("linkedin", linkedin);

if (resume) {
  formData.append("resume", resume);
}

const response = await axios.post(
  `${BACKEND_URL}/api/v1/pre-interview`,
  formData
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
    
    <div className = "h-screen w-screen flex justify-center items-center">
    <div>
      <h2 className="scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0">
      AI interview
    </h2>
      <div className = "p-2">
       <Input
  placeholder="Linkedin URL"
  onChange={(e) => {
    console.log("linkedin typing", e.target.value);
    setLinkedin(e.target.value);
  }}
/>
      </div>
      <div className = "p-2">
     <Input
  placeholder="Github URL"
  onChange={(e) => {
    console.log("github typing", e.target.value);
    setGithub(e.target.value);
  }}
/>
      </div>
      <div className="p-2">
  <label className="cursor-pointer inline-flex items-center justify-center rounded-md bg-black text-white px-4 py-2 hover:bg-gray-800">
    Upload Resume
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
    <p className="mt-2 text-sm text-green-600">
      {resume.name}
    </p>
  )}
</div>
      <div className = "flex justify-center p-4">
    <Button disabled={loading}  onClick={onSubmit}>{loading ? "Starting interview" : "Start interview"}</Button>
    {/* TODO add TRPC aliciaa end to end tyep safety */}
    </div>
    </div>

    </div>
  );
}