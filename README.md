# YapLab 🎓🎙️
**An interactive practice classroom of AI students reacting live to your presentations & debates.**

🔗 **Live Deployment:** [https://yaplab-ivory.vercel.app/](https://yaplab-ivory.vercel.app/)  
🏆 **Built by:** **Team High Five**

---

## 📖 Overview
Practicing a presentation or debate alone in front of a mirror fails to prepare speakers for the hardest part of any live session: **unpredictable audience reactions, interruptions, and Q&A**.

**YapLab** transforms solo rehearsal into a dynamic, real-time classroom simulation. Users can upload their slides or practice with randomized real-world debate motions while four distinct AI personas listen to their spoken delivery and react in real time.

---

## ✨ Key Features
- **Real-Time Classroom Simulation:** Speak naturally into your microphone while AI listeners track your pacing, clarity, and slide transitions.
- **Randomized Debate Motions:** Practice impromptu speaking with curated motions that have been debated in real competitions.
- **Four Distinct AI Audience Personas:**
  1. **Confused First-Year:** Flags unexplained jargon and overly complex terminology immediately.
  2. **Skeptical Professor:** Challenges your core assumptions, evidence, and methodology.
  3. **Experienced Debaters:** Tests argument structure, logical flow, and pacing clarity.
  4. **Domain Expert:** Probes deep technical edge cases and tough follow-up questions.
- **Post-Session Readiness Feedback:** Review slide-by-slide clarity, jargon reduction, and Q&A readiness after each practice run.

---

## 🛠️ Tech Stack
- **Frontend Framework:** Next.js (App Router), React, TypeScript
- **Styling & UI:** Tailwind CSS, Lucide / Font Awesome Icons
- **Audio & AI Pipeline:** Real-time browser speech-to-text transcription & multi-agent LLM persona orchestration
- **Deployment & Hosting:** Vercel Edge Network ([yaplab-ivory.vercel.app](https://yaplab-ivory.vercel.app/))

---

## 🚀 Getting Started Locally

### Prerequisites
- Node.js `v18+` installed
- npm, yarn, or pnpm
- Valid API key(s) for your LLM / Speech-to-Text provider

### Installation
1. **Clone the repository:**
   
```bash
   git clone [https://github.com/](https://github.com/)<your-username>/yaplab.git
   cd yaplab
