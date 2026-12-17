const faqs = [
  {
    question: "What is AI Interviewer?",
    answer:
      "AI Interviewer is an AI-powered platform that helps you practice technical and HR interviews with real-time voice interaction and personalized feedback.",
  },
  {
    question: "How do I start an interview?",
    answer:
      "Open the Interview page, paste your GitHub profile link, add your resume as a PDF and press Start interview.",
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
    question: "What is the Broken Code Round?",
    answer:
      "The interviewer copies a piece of code from your public GitHub, changes one line so it has a bug, and shows it on screen. You say which line is wrong and how to fix it. Your real repository is only read, never changed.",
  },
  {
    question: "Is my video recorded?",
    answer:
      "No. Your camera picture is only shown to you on the interview screen. Only your spoken answers are sent, so they can be turned into text.",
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
  return (
    <div className="page">
      <header className="page-head">
        <h1>Questions and answers</h1>
      </header>
      <div className="rows">
        {faqs.map((faq) => (
          <details key={faq.question} className="card faq">
            <summary>{faq.question}</summary>
            <p>{faq.answer}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
