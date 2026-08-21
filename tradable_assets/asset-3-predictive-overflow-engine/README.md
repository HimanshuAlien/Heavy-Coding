# 🔮 Time-Series Predictive Overflow Velocity Engine & Explainable AI Scorer

A zero-dependency algorithmic forecasting microservice that predicts future container overflow hours before spillage occurs and computes a human-explainable dispatch score ($0-100$).

---

## 🌟 Key Features
* **Rate of Fill Analysis**: Computes velocity $\Delta \text{Fill}/\Delta t$ across historical timestamps.
* **4-Hour Proactive Trajectory**: Generates 1h, 2h, 3h, and 4h forward-looking fill estimates.
* **Explainable AI Formula**:
  $$\text{Priority Score} = \text{Fill Score} (40\%) + \text{Overflow} (25\%) + \text{Wait Time} (10\%) + \text{Condition} (10\%) + \text{Prediction} (15\%)$$
* **Human-Readable Rationale**: Returns natural language explanation strings for human dispatchers.

---

## 🚀 Quick Integration

### 1. Usage Example
```javascript
const engine = require('./index');

// 1. Calculate future overflow prediction
const prediction = engine.calculatePrediction(historicalLogs, currentFill);
console.log(prediction.hourlyFillRate, prediction.hoursToCritical, prediction.hourlyForecast);

// 2. Compute Explainable Priority
const priority = engine.calculateExplainablePriority(binData, prediction);
console.log(priority.priorityScore, priority.explanation);
```

---

## 🧪 Run Demo Test
```bash
npm test
```
