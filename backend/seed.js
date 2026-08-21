const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('./models/User');
const Bin = require('./models/Bin');
const connectDB = require('./config/db');
const predictionService = require('./services/predictionService');

const initialUsers = [
    {
        name: 'Standard Citizen',
        email: 'user@gmail.com',
        password: 'user',
        role: 'user',
        greenPoints: 100,
        reportsCount: 10
    },
    {
        name: 'Ananya Patnaik (Eco Advocate)',
        email: 'user2@gmail.com',
        password: 'user2',
        role: 'user',
        greenPoints: 40,
        reportsCount: 4
    },
    {
        name: 'Rohit Das (Campus Volunteer)',
        email: 'user3@gmail.com',
        password: 'user3',
        role: 'user',
        greenPoints: 30,
        reportsCount: 3
    },
    {
        name: 'Sneha Mishra (Green Club)',
        email: 'user4@gmail.com',
        password: 'user4',
        role: 'user',
        greenPoints: 20,
        reportsCount: 2
    },
    {
        name: 'System Administrator',
        email: 'admin@gmail.com',
        password: 'admin',
        role: 'admin'
    },
    {
        name: 'Rahul Sharma (Lead Cleaner)',
        email: 'cleaner@gmail.com',
        password: 'cleaner',
        role: 'cleaner',
        greenPoints: 350,
        collectionsCount: 12,
        emergencyCollectionsCount: 3,
        predictedOverflowsPreventedCount: 2
    },
    {
        name: 'Amit Verma (East Zone Cleaner)',
        email: 'cleaner2@gmail.com',
        password: 'cleaner',
        role: 'cleaner',
        greenPoints: 220,
        collectionsCount: 8,
        emergencyCollectionsCount: 1,
        predictedOverflowsPreventedCount: 1
    },
    {
        name: 'Priya Sharma (North Zone Cleaner)',
        email: 'cleaner3@gmail.com',
        password: 'cleaner',
        role: 'cleaner',
        greenPoints: 180,
        collectionsCount: 6,
        emergencyCollectionsCount: 1,
        predictedOverflowsPreventedCount: 1
    }
];

const makeSvgImage = (type, fill, color, text) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260">
        <rect width="400" height="260" fill="#0f172a"/>
        <rect x="100" y="40" width="200" height="180" fill="#1e293b" rx="8" stroke="#334155" stroke-width="2"/>
        <rect x="115" y="80" width="170" height="130" fill="${color}" rx="4" opacity="0.9"/>
        <text x="200" y="30" fill="#f8fafc" font-size="14" font-weight="bold" text-anchor="middle" font-family="sans-serif">${text}</text>
        <text x="200" y="150" fill="#ffffff" font-size="28" font-weight="900" text-anchor="middle" font-family="sans-serif">${fill}% FULL</text>
        <text x="200" y="180" fill="#ffffff" font-size="13" font-weight="bold" text-anchor="middle" font-family="sans-serif">${type.toUpperCase()} DUSTBIN</text>
    </svg>`;
    return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
};

const now = Date.now();

// 10 Smart Bins spread across far geographic zones with distinct categories
const initialBins = [
    // 1. PLASTIC - Central Campus Tech Hub (480m from Depot - Fast Fill Predicted Critical)
    {
        binId: 'B101',
        wasteType: 'Plastic',
        fillPercentage: 76,
        overflowDetected: 'No',
        wasteCondition: 'Needs Collection',
        description: 'Dedicated plastic bottle and recyclable packaging container with rapid afternoon accumulation.',
        wasteComposition: { plastic: 90, organic: 2, paper: 5, metal: 3 },
        segregationScore: 94,
        segregationIssue: 'Excellent clean plastic stream with PET beverage bottles.',
        location: { latitude: 20.3545, longitude: 85.8162, address: 'Campus 6 Innovation Wing & Technology Gate', zone: 'Central Zone' },
        imageUrl: makeSvgImage('Plastic', 76, '#eab308', 'PLASTIC RECYCLING (76%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 51, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 63, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 76, wasteCondition: 'Needs Collection', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 2. ORGANIC / LIQUID - Campus Cafeteria (450m from Depot - Critical Overflow)
    {
        binId: 'B102',
        wasteType: 'Organic',
        fillPercentage: 88,
        overflowDetected: 'Yes',
        wasteCondition: 'Critical',
        description: 'Dedicated wet food waste overflowing after campus lunch peak.',
        wasteComposition: { plastic: 4, organic: 88, paper: 5, metal: 3 },
        segregationScore: 91,
        segregationIssue: 'High purity organic stream with wet cafeteria leftovers.',
        location: { latitude: 20.3529, longitude: 85.8180, address: 'Campus 3 Central Cafeteria & Food Court', zone: 'Central Zone' },
        imageUrl: makeSvgImage('Organic', 88, '#ef4444', 'ORGANIC OVERFLOW (88%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 60, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 74, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 88, wasteCondition: 'Critical', overflowDetected: 'Yes' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 3. PAPER & CARDBOARD - Central Library & Admin (800m from Depot - Fast Fill Predicted Critical)
    {
        binId: 'B103',
        wasteType: 'Paper',
        fillPercentage: 74,
        overflowDetected: 'No',
        wasteCondition: 'Needs Collection',
        description: 'Dedicated dry paper printouts, corrugated boxes, and packaging accumulating rapidly.',
        wasteComposition: { plastic: 3, organic: 2, paper: 92, metal: 3 },
        segregationScore: 95,
        segregationIssue: 'High quality dry paper and clean packaging recycling stream.',
        location: { latitude: 20.3585, longitude: 85.8140, address: 'Campus 1 Central Library & Admin Block', zone: 'North Zone' },
        imageUrl: makeSvgImage('Paper', 74, '#eab308', 'PAPER & CARDBOARD (74%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 50, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 62, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 74, wasteCondition: 'Needs Collection', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 4. METAL / SOLID - Mechanical Labs (280m from Depot - High Critical Fill)
    {
        binId: 'B104',
        wasteType: 'Metal',
        fillPercentage: 82,
        overflowDetected: 'No',
        wasteCondition: 'Critical',
        description: 'Aluminum beverage cans, workshop scrap, and solid hardware near capacity.',
        wasteComposition: { plastic: 8, organic: 2, paper: 5, metal: 85 },
        segregationScore: 88,
        segregationIssue: 'Clean metals and drink cans without food mixing.',
        location: { latitude: 20.3490, longitude: 85.8120, address: 'Campus 7 Mechanical Workshops & Labs', zone: 'West Zone' },
        imageUrl: makeSvgImage('Metal', 82, '#ef4444', 'METAL & SOLID (82%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 58, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 70, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 82, wasteCondition: 'Critical', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 5. PLASTIC - Infocity Tech Park (Far North-West ~2.2 km)
    {
        binId: 'B105',
        wasteType: 'Plastic',
        fillPercentage: 72,
        overflowDetected: 'No',
        wasteCondition: 'Needs Collection',
        description: 'Beverage bottles, bubble wrap packaging, and plastic containers.',
        wasteComposition: { plastic: 86, organic: 4, paper: 7, metal: 3 },
        segregationScore: 89,
        segregationIssue: 'Commercial IT sector plastic recycling.',
        location: { latitude: 20.3650, longitude: 85.8050, address: 'Infocity Silicon Corridor & Tech Square', zone: 'Infocity Zone' },
        imageUrl: makeSvgImage('Plastic', 72, '#eab308', 'INFOCITY PLASTIC (72%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 46, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 60, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 72, wasteCondition: 'Needs Collection', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 6. ORGANIC / LIQUID - Sculpture Garden & Park (Far South-East ~1.8 km)
    {
        binId: 'B106',
        wasteType: 'Organic',
        fillPercentage: 60,
        overflowDetected: 'No',
        wasteCondition: 'Normal',
        description: 'Botanical garden leaves, lawn trimmings, fruit remains.',
        wasteComposition: { plastic: 3, organic: 92, paper: 3, metal: 2 },
        segregationScore: 96,
        segregationIssue: 'High purity botanical compost stream.',
        location: { latitude: 20.3440, longitude: 85.8230, address: 'Campus 13 Sculpture Garden & Botanical Park', zone: 'South-East Zone' },
        imageUrl: makeSvgImage('Organic', 60, '#10b981', 'GARDEN COMPOST (60%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 38, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 49, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 60, wasteCondition: 'Normal', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 7. PAPER & CARDBOARD - Logistics & Management Wing (Far South ~2.1 km)
    {
        binId: 'B107',
        wasteType: 'Paper',
        fillPercentage: 64,
        overflowDetected: 'No',
        wasteCondition: 'Needs Collection',
        description: 'Heavy volume of shipment cartons, folders, and cardboard boxes.',
        wasteComposition: { plastic: 5, organic: 3, paper: 88, metal: 4 },
        segregationScore: 90,
        segregationIssue: 'Cardboard packaging recycling from management logistics.',
        location: { latitude: 20.3410, longitude: 85.8150, address: 'Campus 15 School of Management Logistics Wing', zone: 'South Zone' },
        imageUrl: makeSvgImage('Paper', 64, '#eab308', 'LOGISTICS CARDBOARD (64%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 40, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 52, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 64, wasteCondition: 'Needs Collection', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 8. METAL / SOLID - Sports Stadium Complex (Far East ~1.9 km)
    {
        binId: 'B108',
        wasteType: 'Metal',
        fillPercentage: 52,
        overflowDetected: 'No',
        wasteCondition: 'Normal',
        description: 'Sports drink cans, protein tins, and metal canisters.',
        wasteComposition: { plastic: 10, organic: 2, paper: 6, metal: 82 },
        segregationScore: 87,
        segregationIssue: 'Clean aluminum cans from athlete sports complex.',
        location: { latitude: 20.3475, longitude: 85.8270, address: 'Campus 5 Kalinga Sports Stadium & Gymnasium', zone: 'East Zone' },
        imageUrl: makeSvgImage('Metal', 52, '#10b981', 'SPORTS CANS (52%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 28, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 40, wasteCondition: 'Normal', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 52, wasteCondition: 'Normal', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 9. MIXED - Railway Station Road (Far North-East ~2.4 km)
    {
        binId: 'B109',
        wasteType: 'Mixed',
        fillPercentage: 82,
        overflowDetected: 'No',
        wasteCondition: 'Critical',
        description: 'Commuter transit garbage, wrappers, beverage cups, paper bags.',
        wasteComposition: { plastic: 45, organic: 35, paper: 14, metal: 6 },
        segregationScore: 45,
        segregationIssue: 'Commuter mixed refuse requiring sorting.',
        location: { latitude: 20.3680, longitude: 85.8220, address: 'Patia Railway Station Road & Transit Hub', zone: 'North-East Zone' },
        imageUrl: makeSvgImage('Mixed', 82, '#ef4444', 'STATION MIXED (82%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 55, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 68, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 82, wasteCondition: 'Critical', overflowDetected: 'No' }
        ],
        status: 'Pending',
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    },

    // 10. MIXED - Hospital Emergency Gate (North-East ~1.6 km)
    {
        binId: 'B110',
        wasteType: 'Mixed',
        fillPercentage: 89,
        overflowDetected: 'No',
        wasteCondition: 'Critical',
        description: 'Hospital reception and visitor packaging, paper cups, food wraps.',
        wasteComposition: { plastic: 40, organic: 32, paper: 24, metal: 4 },
        segregationScore: 52,
        segregationIssue: 'Hospital gate non-hazardous municipal mixed waste.',
        location: { latitude: 20.3605, longitude: 85.8250, address: 'KIMS Medical Hospital Square & Emergency Gate', zone: 'Medical Zone' },
        imageUrl: makeSvgImage('Mixed', 89, '#ef4444', 'HOSPITAL GATE (89%)'),
        fillHistory: [
            { timestamp: new Date(now - 3 * 3600 * 1000), fillPercentage: 62, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now - 1.5 * 3600 * 1000), fillPercentage: 75, wasteCondition: 'Needs Collection', overflowDetected: 'No' },
            { timestamp: new Date(now), fillPercentage: 89, wasteCondition: 'Critical', overflowDetected: 'No' }
        ],
        status: 'Assigned',
        assignedTo: {
            name: 'Rahul Sharma (Lead Cleaner)',
            email: 'cleaner@gmail.com',
            assignedAt: new Date()
        },
        reportedBy: { name: 'Standard Citizen', email: 'user@gmail.com' }
    }
];

const seedDatabase = async () => {
    try {
        await connectDB();

        console.log('[Seed] 🧹 Clearing existing bins...');
        await Bin.deleteMany({});

        console.log('[Seed] 👤 Checking default users...');
        for (const user of initialUsers) {
            const exists = await User.findOne({ email: user.email });
            if (!exists) {
                await User.create(user);
            }
        }

        console.log(`[Seed] 🗑️ Provisioning 10 spread-out smart dustbins across zones...`);
        for (const binData of initialBins) {
            const newBin = await Bin.create(binData);
            const prediction = predictionService.calculateBinPrediction(newBin);
            newBin.prediction = prediction;
            await newBin.save();
        }

        console.log('[Seed] ✅ Database successfully seeded with 10 Spread-Out Smart Bins!');
        console.log('   - 🧴 PLASTIC Bins: B101 (Campus 6), B105 (Infocity 2.2km NW)');
        console.log('   - 📦 PAPER/CARDBOARD Bins: B103 (Campus 1 Library), B107 (Campus 15 Logistics 2.1km S)');
        console.log('   - 🥗 ORGANIC/LIQUID Bins: B102 (Campus 3 Food Court), B106 (Sculpture Garden 1.8km SE)');
        console.log('   - 🥫 METAL/SOLID Bins: B104 (Campus 7 Labs), B108 (Stadium Complex 1.9km E)');
        console.log('   - 🗑️ MIXED Bins: B109 (Railway Station 2.4km NE), B110 (Hospital Gate 1.6km NE)');

        process.exit(0);
    } catch (error) {
        console.error('[Seed Error] ❌ Seeding failed:', error);
        process.exit(1);
    }
};

seedDatabase();
