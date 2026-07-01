export interface InterviewContext{
    role: string;
     experience: "Fresher" | "Experienced"; 
    stage: string;
    previousQuestion: string;
    previousAnswer: string; 
    history: string[];
    resumeText: string;
}