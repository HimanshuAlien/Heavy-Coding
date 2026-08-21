const engine = require('./index');

function runDemo() {
    console.log('--- TESTING PREDICTIVE OVERFLOW VELOCITY & EXPLAINABLE AI SCORER ---');

    const now = Date.now();
    const sampleHistory = [
        { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 48 },
        { timestamp: new Date(now - 2 * 3600 * 1000), fillPercentage: 56 },
        { timestamp: new Date(now - 1 * 3600 * 1000), fillPercentage: 64 },
        { timestamp: new Date(now), fillPercentage: 72 }
    ];

    const currentBin = {
        binId: 'B103',
        fillPercentage: 72,
        overflowDetected: 'No',
        wasteCondition: 'Needs Collection'
    };

    console.log('[1] Running Velocity Analysis (ΔFill/Δt)...');
    const prediction = engine.calculatePrediction(sampleHistory, currentBin.fillPercentage);
    console.log(`✅ Calculated Fill Rate: +${prediction.hourlyFillRate}%/hour`);
    console.log(`⚠️ Hours to Critical: ~${prediction.hoursToCritical} hours`);
    console.log('📊 4-Hour Proactive Forecast:');
    console.table(prediction.hourlyForecast);

    console.log('\n[2] Computing Explainable AI Priority Score (0-100)...');
    const priority = engine.calculateExplainablePriority(currentBin, prediction);
    console.log(`✅ Priority Score: ${priority.priorityScore}/100 (${priority.priorityLevel})`);
    console.log(`💡 Rationale: "${priority.explanation}"`);
}

runDemo();
