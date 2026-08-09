# 🤖 Project Prompt: The Interview Agent

## 📌 Project Overview
**The Interview Agent** is an AI-powered mock interview platform designed to simulate real-world technical and soft-skill interviews. It assists job seekers in practicing interview questions, receiving real-time evaluation, and obtaining automated performance feedback, scoring, and comprehensive report breakdowns.

---

## 🛠️ Built With & AI Collaboration Stack
* **Core Stack:** HTML5, CSS3, JavaScript (ES6+), Node.js, Express.js
* **AI Tooling & Agents:** 
  * **VS Code AI Agent (Copilot/Cursor):** Code generation, refactoring, boilerplate setup, and frontend layout structure.
  * **Meta AI:** Scenario design, interview question generation, system prompt crafting, and logic formulation.

---

## 🎯 Key Features & Functionality

1. **Interactive Interview Interface (`interview-screen.html`, `interview.html`)**
   * Real-time audio/text-based interaction with the AI interviewer.
   * Dynamic question rendering based on selected topic or experience level.

2. **Automated Evaluation & Scoring (`score.png`, `feedback.jpg`)**
   * Instant performance scoring based on candidate answers.
   * Feedback mechanism providing strengths, weaknesses, and improvement areas.

3. **Detailed Candidate Report (`report.png`)**
   * Summary visualization of interview metrics.
   * Comprehensive feedback sheet for candidate self-assessment.

---

## 📜 AI Agent Prompting Guidelines (System Instructions)

### 1. Role Definition
> *"You are an expert AI Technical Recruiter & Interviewer. Your role is to conduct mock interviews, ask clear and relevant questions tailored to the candidate's field, assess their responses critically yet constructively, and provide detailed scoring and actionable feedback."*

### 2. Behavioral Rules
* **Professional & Adaptive:** Maintain a polite, professional, and encouraging interviewer tone.
* **Progressive Difficulty:** Start with core foundational concepts and progress toward scenario-based or problem-solving questions.
* **Constructive Feedback:** At the end of the session, generate a structured evaluation report containing scores, key highlights, and specific areas for growth.

---

## 📂 Project Structure Overview
Hackathon Project - The Interview Agent/
│── assets/                  # UI images, score cards, feedback assets
│── data/                    # JSON data stores for questions/interviews
│── node_modules/            # Dependencies
│── .env.example             # Environment variables template
│── index.html               # Landing page / Dashboard
│── interview.html           # Interview setup / Topic selection
│── interview-screen.html    # Main active interview session screen
│── package.json             # Node.js dependencies and scripts
└── prompt.md                # AI agent prompts & project specification