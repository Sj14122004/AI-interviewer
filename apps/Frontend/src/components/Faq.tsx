import { useState } from "react";
import "../../styles/Faq.css"; // Change the path if needed

const faqs = [
  {
    question: "What is AI Interviewer?",
    answer:
      "AI Interviewer is an AI-powered platform that helps you practice technical and HR interviews with real-time voice interaction and personalized feedback.",
  },
  {
    question: "How do I start an interview?",
    answer:
      "Go to the Interview page, upload your resume, enter the required details, and click Start Interview.",
  },
  {
    question: "Is my resume stored securely?",
    answer:
      "Yes. Your resume is securely processed and used only for generating personalized interview questions.",
  },
  {
    question: "What types of interviews are supported?",
    answer:
      "You can practice HR, technical, behavioral, and resume-based interviews for various software engineering roles.",
  },
  {
    question: "Do I need a microphone?",
    answer:
      "Yes. A microphone is required so the AI can hear your responses and continue the conversation naturally.",
  },
  {
    question: "Can I take multiple interviews?",
    answer:
      "Absolutely. You can practice as many interviews as you like to improve your confidence and skills.",
  },
  {
    question: "Will I receive feedback?",
    answer:
      "Yes. After completing the interview, you'll receive AI-generated feedback on your performance.",
  },
  {
    question: "Is AI Interviewer free to use?",
    answer:
      "The basic interview experience is free. Additional premium features may be introduced in future updates.",
  },
];

export default function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="faq-container">
      <h1>Frequently Asked Questions</h1>

      {faqs.map((faq, index) => (
        <div className="faq-card" key={index}>
          <button
            className="faq-question"
            onClick={() =>
              setOpenIndex(openIndex === index ? null : index)
            }
          >
            {faq.question}
            <span>{openIndex === index ? "−" : "+"}</span>
          </button>

          {openIndex === index && (
            <p className="faq-answer">{faq.answer}</p>
          )}
        </div>
      ))}
    </div>
  );
}