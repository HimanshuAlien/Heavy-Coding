require('dotenv').config();
const analyzer = require('./index');

async function runDemo() {
    console.log('--- TESTING MULTIMODAL GEMINI FLASH WASTE ANALYZER ---');

    const sampleSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#0f172a"/><rect x="80" y="40" width="140" height="130" fill="#334155"/><rect x="90" y="70" width="120" height="90" fill="#10b981"/><text x="150" y="30" fill="#10b981" font-size="12">PLASTIC RECYCLING BIN</text></svg>';
    const sampleBase64 = 'data:image/svg+xml;base64,' + Buffer.from(sampleSvg).toString('base64');

    const result = await analyzer.analyzeBinImage({
        base64Data: sampleBase64,
        mimeType: 'image/jpeg',
        segregationSurvey: {
            plasticPresence: 'high',
            organicPresence: 'none',
            paperPresence: 'none',
            metalPresence: 'none',
            observedItems: ['Plastic Bottles', 'Clean Containers'],
            citizenRemarks: 'Clean source segregation of beverage bottles'
        }
    });

    console.log('✅ Analysis Result Output:');
    console.log(JSON.stringify(result, null, 2));
}

runDemo();
