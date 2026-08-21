# 🗑️ Smart Waste AI & Operations Platform — Comprehensive System Documentation

A next-generation, AI-driven municipal and campus waste management platform combining **Google Gemini Flash multimodal vision**, **MongoDB Atlas time-series tracking**, **OSRM (OpenStreetMap) road-snapped routing**, **Predictive Overflow Forecasting**, **Explainable Priority Dispatch**, **360° Proximity Radar with No-Wait Auto-Claiming**, **Live GPS Trail Simulation**, and **Gamified Cleaner Green Rewards**.

---

## 🏛️ End-to-End System Architecture & Roles

```mermaid
graph TD
    A["👤 Citizen Reporter / IoT Sensor"] -->|"1. Uploads Bin Photo & GPS"| B["🤖 Gemini Flash AI Engine"]
    B -->|"2. Multimodal Vision Analysis (Type, Fill %, Composition %, Segregation Score)"| C[("🗄️ MongoDB Atlas Database Time-Series Fill Logs")]
    C -->|"3. Historical Observations"| D["🔮 Predictive Intelligence Engine (+8%/hr Rate & Forward Forecast)"]
    D -->|"4. Mathematical 0-100 Score + Explainability"| E["👨‍💼 Admin Priority & Dispatch Console"]
    E -->|"5. Dispatches Task to Cleaner"| F["🧹 Cleaner Route Console"]
    F -->|"6. OSRM Road-Snapping & Live GPS Trail"| G["🗺️ Real Road Polylines & Live Radar"]
    G -->|"7. Auto-Claims Nearby Bins (No Admin Wait!)"| F
    F -->|"8. Accepts Emergency Detours (+50 Green Pts)"| H["🏅 Gamified Cleaner Green Rewards"]
```

---

## 🌟 Complete Feature Suite & Advanced Intelligence Modules

### 1. 🔮 Predictive Overflow Intelligence
- **The Problem It Solves**: Rather than reacting only after a bin is already overflowing, the system forecasts *when* a bin will reach critical capacity.
- **How It Works**:
  - The MongoDB backend maintains historical observations in `fillHistory` (Bin ID, Fill %, Timestamp, Condition).
  - The Node.js `predictionService` calculates the time-series fill rate:
    $$\text{Hourly Fill Rate} = \frac{\text{Current Fill} - \text{Past Fill}}{\Delta t\text{ (hours)}}$$
  - Computes multi-hour projections (+1h, +2h, +3h) and tags bins forecasted to reach $\ge 85\%$ within 4 hours as **`🟡 PREDICTED CRITICAL`**.
  - Provides administrators with early warning notices before physical street spillage.

---

### 2. 🗺️ Predictive Geographic Map Layer
- **Live Visual Distinction**:
  - 🟢 **Normal** ($<50\%$): Routine monitoring.
  - 🟠 **Needs Collection** ($50\% - 79\%$): Scheduled for daily pickup.
  - 🟡 **Predicted Critical** ($<4\text{ hours}$): Highlighted with an amber pulse, indicating impending overflow.
  - 🔴 **Critical Emergency** ($\ge 80\%$ or active overflow): Flashing danger alarm.
  - 🔵 **Assigned**: Active cleaner route in progress.
- **Rich Leaflet Popups**:
  - Real photo thumbnail of the bin.
  - Real-time Fill % and Condition.
  - **Predictive Forecast Pills**: $+1\text{h}$, $+2\text{h}$, $+3\text{h}$ projected fill levels.
  - **Waste Composition Bar**: Single-click breakdown of Plastic, Organic, Paper, and Metal %.
  - One-click Cleaner Assignment.

---

### 3. 🚛 Live GPS Breadcrumb Trail, Proximity Radar & Auto-Claiming (No Admin Wait!)
- **Live GPS Drive Simulation**:
  - Cleaner truck icon (`🚚 TRUCK`) navigates smoothly along the OSRM road coordinates with an animated blue breadcrumb trail behind it.
  - Controls: `[▶ Start Live GPS Drive]`, `[⏸ Pause]`, `[🔄 Reset to Depot]`, and Speed multiplier (`1x`, `2x`, `4x`).
- **360° Proximity Radar Scanner**:
  - Pulsing radar circle ($\text{Radius: } 850\text{m} - 1.5\text{km}$) actively scans for nearby bins as the cleaner moves.
  - **Proximity Rule**: If an unassigned critical/predicted bin is within $\le 1.5\text{ km}$ of the cleaner's path, a Radar HUD alert pops up immediately.
- **No-Wait Auto-Claiming**:
  - The cleaner does **not** need to wait for an admin to assign the bin!
  - 1-click **`[⚡ Pick Up On-The-Way (+50 Pts)]`** auto-claims the bin in MongoDB (`POST /api/bins/:id/auto-claim`), dynamically weaves it into the road route, OSRM recalculates the road path, and awards $+50$ Green Points.
- **Arrival Detection ($<50\text{ meters}$)**:
  - When the cleaner arrives at a bin, a green alert triggers: `📍 In Range: Arrived at Bin — Ready for pickup!`.
  - 1-click **`[Mark Collected (+20 pts)]`** updates the database and empties the bin.

---

### 4. 🧠 AI Explainable Priority Engine
- **Transparent Mathematical Scoring (0–100 Points)**:
  - $\text{Fill Score} = +40\text{ pts } (\ge 90\%), +25\text{ pts } (70\text{–}89\%), +15\text{ pts } (50\text{–}69\%)$
  - $\text{Active Overflow Score} = +30\text{ pts}$
  - $\text{Uncollected Waiting Time} = +12\text{ pts } (>2\text{h}), +6\text{ pts } (>1\text{h})$
  - $\text{Critical Condition} = +10\text{ pts}$
  - $\text{Predicted Critical in } \le 3\text{h} = +15\text{ pts}$
- **Natural Language Decision Explainability**:
  > *"Scored 92/100 (Critical) based on: high fill level of 95% (+40 pts), active waste spillage detected (+30 pts), waiting uncollected for 2.4 hrs (+12 pts), and condition classified as critical (+10 pts)."*
- **Filtered Tabs**: 1-click filtering for *All*, *Pending*, *Critical Now*, *🟡 Pred. Critical*, and *Assigned*.

---

### 5. ♻️ AI Waste Segregation Intelligence & Campus Dashboard
- **Multimodal Visual Segregation**:
  - Gemini Flash visual model classifies waste into exact category proportions:
    $$\text{Plastic } \% + \text{Organic } \% + \text{Paper } \% + \text{Metal } \% \approx 100\%$$
- **Source Segregation Scoring (0–100)**:
  - Detects contamination (e.g. wet food scraps mixed into plastic packaging &rarr; Score: $43/100$, Flagged as *Severe Mixing*).
- **Campus-Wide & Zone Analytics Panel**:
  - Aggregates zone compliance (e.g. *Academic Block: 91%*, *Central Hostel: 86%*, *Food Court: 43% ⚠️ ALERT*).

---

## 👥 Demo User Accounts & Roles

| Role | Account Name | Email | Password | Starting State / Points |
| :--- | :--- | :--- | :--- | :--- |
| **Citizen** | Standard Citizen | `user@gmail.com` | `user` | Reports bins, captures GPS, tracks status |
| **Admin** | System Administrator | `admin@gmail.com` | `admin` | Full priority engine, explainability & cleaner dispatch |
| **Cleaner 1** | Rahul Sharma (Lead) | `cleaner@gmail.com` | `cleaner` | **🏅 450 Green Points** • Live GPS Trail & Radar |
| **Cleaner 2** | Amit Verma (East Zone) | `cleaner2@gmail.com` | `cleaner` | **🏅 220 Green Points** |
| **Cleaner 3** | Priya Sharma (North Zone) | `cleaner3@gmail.com` | `cleaner` | **🏅 180 Green Points** |
