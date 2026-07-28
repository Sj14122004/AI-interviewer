export interface InterviewContext{
     candidateName: string;
    role: string;
     experience: "Fresher" | "Experienced"; 
    stage: string;
    previousQuestion: string;
    previousAnswer: string; 
    history: string[];
    resumeText: string;
}