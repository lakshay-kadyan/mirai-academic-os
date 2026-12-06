
# 🎓 Mirai Academic Course Progression Tracker

An AI-powered academic monitoring and course progression management system developed for **Mirai School of Technology**.

The platform helps monitor classroom teaching progress, track syllabus completion, compare planned academic schedules with actual teaching activities, and identify potential academic delays using AI.

---

## 👨‍💻 Developed By

**Lakshay Kadyan**

B.Tech – Artificial Intelligence & Machine Learning  
Mirai School of Technology, Jaipur

---

## 🚀 Project Overview

The Mirai Academic Course Progression Tracker is designed to bring transparency and efficiency to academic progress monitoring.

Instead of relying entirely on manual updates, the system uses lecture transcription and AI-powered analysis to understand what topics have been taught during classroom sessions.

It compares actual teaching progress against the planned syllabus and academic schedule, helping faculty and administrators identify delays and take corrective action.

### 🎯 Main Objectives

- Monitor real-time academic teaching progress.
- Track subject-wise and topic-wise syllabus completion.
- Automate lecture transcription and topic identification.
- Compare planned teaching schedules with actual progress.
- Identify potential syllabus completion delays.
- Provide academic insights to faculty, students, and administrators.

---

## ✨ Key Features

### 1. Academic Progress Tracking
- Subject-wise syllabus tracking.
- Topic-wise completion monitoring.
- Planned vs. actual teaching progress.
- Academic session management.

### 2. AI-Powered Lecture Analysis
- Lecture audio capture through faculty microphone.
- Speech-to-text transcription.
- AI-based identification of topics discussed.
- Suggested topic completion based on lecture content.
- Faculty verification before updating official progress.

### 3. Academic Monitoring
- Monitor syllabus completion.
- Identify teaching delays.
- Track upcoming academic events.
- Estimate potential syllabus completion timelines.

### 4. Role-Based Access
- **Admin:** Overall academic and system management.
- **Manager:** Campus-level academic monitoring.
- **Faculty:** Manage assigned subjects and verify teaching progress.
- **Student:** View academic progress and relevant course information.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Next.js | Frontend development |
| TypeScript | Type-safe frontend development |
| Python | Backend development |
| FastAPI | Backend API development |
| Supabase | Backend infrastructure |
| PostgreSQL | Relational database |
| Supabase Auth | User authentication |
| Supabase Storage | File and document storage |
| Row Level Security (RLS) | Database access control |
| Claude API | AI-powered lecture and content analysis |
| Speech-to-Text API | Audio transcription |
| Git & GitHub | Version control |

---

## 🧠 AI Integration

AI is used to assist in understanding classroom teaching activities.

### How AI Works

1. Faculty records a classroom lecture using the microphone.
2. Recorded audio is processed through a Speech-to-Text API.
3. The generated transcript is sent for AI analysis.
4. The AI identifies topics and suggests relevant syllabus progress.
5. Faculty reviews and verifies the suggested topics.
6. After approval, the backend updates the academic records.
7. The system calculates actual syllabus progress against the planned schedule.

**Important:** AI suggestions do not directly modify official academic completion records. Faculty verification is required.

---

## 🗄️ Database & Backend

The project uses **Supabase** as its backend infrastructure.

Supabase provides:

- PostgreSQL database.
- User authentication.
- Secure data access through Row Level Security (RLS).
- File and document storage.
- Backend database operations.

### Main Database Tables

- `campuses`
- `batches`
- `faculty`
- `subjects`
- `topics`
- `slots`
- `holidays`
- `sessions`
- `session_topics`
- `notifications`
- `quiz_attempts`
- `notification_reads`
- `profiles`

These tables help organize academic information, users, teaching sessions, syllabus topics, and notifications.

---

## ⚙️ System Workflow

```text
       ACADEMIC PLANNING
              |
              v
     Planned Syllabus & Schedule
              |
              v
       CLASSROOM TEACHING
              |
              v
      Faculty Microphone
              |
              v
       Audio Processing
              |
              v
       Speech-to-Text
              |
              v
        AI ANALYSIS
              |
              v
    Topic Identification
              |
              v
      Faculty Verification
              |
              v
      Database Update
              |
              v
     Progress Calculation
              |
              v
     Academic Monitoring
              |
              v
   Delay Prediction & Insights
```

---

## 🔐 Security

- Supabase Authentication for user management.
- Role-based access control.
- PostgreSQL Row Level Security (RLS).
- Restricted access to academic information.
- Faculty verification before official progress updates.
- Audio files are processed temporarily and deleted after transcription, according to the configured workflow.

---

## 📂 Project Structure

```text
mirai-academic-course-tracker/
│
├── frontend/
│   ├── components/
│   ├── pages/
│   ├── public/
│   └── ...
│
├── backend/
│   ├── main.py
│   ├── routes/
│   ├── services/
│   └── ...
│
├── database/
│   └── schema.sql
│
├── README.md
└── .gitignore
```

*The directory structure above is illustrative; update it to match the actual repository.*

---

## 🔮 Future Enhancements

- Advanced academic performance analytics.
- Improved syllabus completion predictions.
- Automated academic intervention recommendations.
- Student performance insights.
- Question banks and personalized practice recommendations.
- More detailed academic dashboards.

---

## 🎯 Project Vision

The vision is to build a smarter academic ecosystem where teaching progress is measurable, academic delays are identified early, and institutions can make better decisions using real-time data and AI-assisted insights.

---

## 📜 License

This project is developed for academic and educational purposes at Mirai School of Technology.

---

**Built with ❤️ by Lakshay Kadyan**
