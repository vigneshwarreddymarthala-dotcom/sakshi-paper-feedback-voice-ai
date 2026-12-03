# Sakshi Voice Feedback — Newspaper Delivery AI Agent

Mobile-first AI voice feedback web application for **Sakshi** newspaper readers and delivery operations, hosted in **India (`asia-south1`, Mumbai)** on Google Cloud Run.

## Features
- **Customer Portal (`/`)**:
  - Choose app & call language: **Telugu (తెలుగు)**, **English**, or **Hindi (हिन्दी)**.
  - Understands mixed **Telugu, English, Hindi, and Urdu** spoken answers.
  - 4-level location hierarchy from village to city: **State → District → Mandal → Village / Area** (with quick search + custom village input).
  - Instant **Ring** voice call (iPhone Safari/Chrome & Android Chrome ready) with natural pacing, **My Feedback History**, and **Log Out**.
- **Private Admin Panel (`/admin/sk-8429`)**:
  - Executive **Delivery Pulse** metrics (Total Calls, Delivered %, Not Received %, Delayed %, Sentiment bar, Top Topics).
  - Filter by **State → District → Mandal → Village**, 1-tap **Live Refresh**, **Export CSV**, and **Share Targeted Link**.
  - **Locations Manager**: Add or delete State / District / Mandal / Village entries (synced live everywhere).
  - **Questions Manager**: Add, edit, reorder, or delete interview questions with automatic Telugu / English / Hindi translation.
