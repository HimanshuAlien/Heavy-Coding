# 🌟 SmartCity AI — Autonomous Municipal Waste Intelligence & Optimization Platform

An AI-native municipal waste management system powered by **Google Gemini Flash 2.5 Vision AI**, **MongoDB Atlas**, **OSRM Road Routing Engine**, and **Leaflet.js Dynamic Maps**.

---

## 🚀 Key Features

### 1. 🔮 Predictive Overflow Intelligence ($\Delta \text{Fill}/\Delta t$)
* Tracks hourly historical accumulation rates to compute exact future overflow timestamps.
* Provides proactive early warnings (1h, 2h, 3h, 4h overflow trajectories) *before* bins spill onto city streets.

### 2. 🧠 Transparent Explainable AI Priority Score ($0 - 100$)
* Multi-factor scoring formula:
  $$\text{Priority} = \text{Fill Level} (40\%) + \text{Overflow Risk} (25\%) + \text{Age Waiting} (15\%) + \text{Condition} (10\%) + \text{Predictive Risk} (10\%)$$
* Complete human-readable breakdown explaining every score to dispatchers and municipal admins.

### 3. 🚗 Dynamic Road Navigation & 360° Proximity Radar
* Turn-by-turn road routing via OSRM with distance, duration, and animated GPS truck trails.
* Active proximity radar scans unassigned bins on the cleaner's route for instant 1-click auto-claim (+50 Green Points).

### 4. 🧭 Smart Dustbin Locator by Category
* 1-Click locator for 🧴 **Plastic**, 🥫 **Solid/Metal**, 🥗 **Liquid/Organic**, and 📦 **Paper/Cardboard**.
* Generates turn-by-turn walking road routes to the nearest matching operational bin.

### 5. 📍 300-Meter On-Site Issue Reporting & Cleaning Dispatch
* Citizens can request urgent cleaning or report broken/missing bins when on-site within $\le 300\text{ meters}$.
* Admin Open Maintenance Cases console with 1-click resolve and restore.

### 6. 🪜 3-Layer Multimodal Segregation Wizard & Vision AI Cross-Audit
* **Layer 1**: Photo capture & GPS detection.
* **Layer 2**: 4-question source segregation audit (Plastic, Organic, Paper, Metal).
* **Layer 3**: Specific observed item chips & qualitative citizen remarks.
* **AI Shield**: Gemini Flash fuses image pixels with survey answers to calculate the official segregation score ($0-100$) while rejecting fake/unrelated photos.

### 7. 🏆 Weekly Citizen Green Points Leaderboard
* +10 Green Points awarded per verified dustbin submission.
* Ranked weekly leaderboard with badges and prizes for top eco-contributors.

---

## 📁 Project Structure

```
Hackathon_22/
├── backend/
│   ├── config/db.js                 # MongoDB Atlas connection
│   ├── controllers/                 # authController, binController
│   ├── middlewares/                 # authMiddleware, errorMiddleware
│   ├── models/                      # User.js, Bin.js
│   ├── routes/                      # authRoutes.js, binRoutes.js
│   ├── services/
│   │   ├── geminiService.js         # Multimodal Gemini Flash 2.5 Vision AI
│   │   ├── predictionService.js     # Predictive Overflow & Velocity Engine
│   │   └── routeService.js          # OSRM Turn-by-Turn Road Routing
│   ├── seed.js                      # Complete KIIT Campus network database seeder
│   └── server.js                    # Express Application Entry
│
├── frontend/
│   ├── assets/
│   │   ├── css/ (style.css, components.css, auth.css)
│   │   └── js/ (api.js, main.js, smart-bin.js, admin-priority.js, cleaner-tasks.js, user-dashboard.js)
│   └── pages/
│       ├── login.html               # Authentication portal
│       ├── register.html            # Citizen signup
│       ├── smart-bin.html           # Admin Smart Bin AI Analyzer & Map
│       ├── admin-priority.html      # Admin AI Ranked Dispatch & Maintenance Cases
│       ├── cleaner-tasks.html       # Cleaner GPS Drive, Radar & Task Completion
│       └── user-dashboard.html      # Citizen Portal, 3-Layer Wizard & Leaderboard
│
├── PITCH_DECK_SCRIPT.md             # 5-Minute Hackathon Presentation Script & Q&A
├── package.json
└── README.md
```

---

## 🔐 Default Demo Accounts

| Role | Email | Password | Primary Portal |
| :--- | :--- | :--- | :--- |
| **System Admin** | `admin@gmail.com` | `admin` | `smart-bin.html` & `admin-priority.html` |
| **Lead Cleaner** | `cleaner@gmail.com` | `cleaner` | `cleaner-tasks.html` |
| **Standard Citizen** | `user@gmail.com` | `user` | `user-dashboard.html` |

---

## ⚙️ Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Seed database
node backend/seed.js

# 3. Start server
npm run dev
```

Visit: `http://localhost:5000`
