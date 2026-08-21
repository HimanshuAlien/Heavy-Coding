# 🧠 Multimodal Gemini Flash 2.5 Waste Analyzer & Segregation Audit Engine

A plug-and-play microservice module for AI-driven municipal waste recognition, fill-level estimation, and 4-stream source segregation quality scoring using **Google Gemini Flash 2.5 Vision API**.

---

## 🌟 Key Capabilities
* **Fake Image Filter**: Strictly verifies genuine waste and rejects unrelated images (selfies, animals, vehicles).
* **Multimodal Citizen Fusion**: Cross-audits uploaded pixels with on-site user survey observations.
* **4-Stream Composition**: Computes percentage breakdown for `plastic`, `organic`, `paper`, and `metal`.
* **Segregation Scoring**: Returns a mathematically verified score ($0–100$).

---

## 🚀 Quick Integration

### 1. Installation
```bash
npm install @google/genai dotenv
```

### 2. Environment Variable
Create a `.env` file:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```

### 3. Usage Example
```javascript
const analyzer = require('./index');

const analysis = await analyzer.analyzeBinImage({
    base64Data: 'data:image/jpeg;base64,...',
    mimeType: 'image/jpeg',
    segregationSurvey: {
        plasticPresence: 'high',
        organicPresence: 'none',
        paperPresence: 'none',
        metalPresence: 'none',
        observedItems: ['Plastic Bottles'],
        citizenRemarks: 'Clean source segregation'
    }
});

console.log(analysis);
/* Output:
{
  "isValidWasteImage": true,
  "wasteType": "Plastic",
  "fillPercentage": 45,
  "overflowDetected": "No",
  "wasteCondition": "Normal",
  "description": "Clean plastic bottles in a recycling container.",
  "wasteComposition": { "plastic": 90, "organic": 2, "paper": 5, "metal": 3 },
  "segregationScore": 94,
  "segregationIssue": "High quality source segregation."
}
*/
```

---

## 🧪 Run Demo Test
```bash
npm test
```
