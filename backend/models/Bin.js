const mongoose = require('mongoose');

const binSchema = new mongoose.Schema(
    {
        binId: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },
        wasteType: {
            type: String,
            required: true,
            enum: ['Plastic', 'Paper', 'Organic', 'Metal', 'Mixed', 'E-Waste', 'Hazardous'],
            default: 'Mixed'
        },
        fillPercentage: {
            type: Number,
            required: true,
            min: 0,
            max: 100
        },
        overflowDetected: {
            type: String,
            enum: ['Yes', 'No'],
            default: 'No'
        },
        wasteCondition: {
            type: String,
            enum: ['Normal', 'Needs Collection', 'Critical'],
            default: 'Needs Collection'
        },
        description: {
            type: String,
            default: 'No description provided'
        },
        // Feature 5: AI Waste Segregation Intelligence
        wasteComposition: {
            plastic: { type: Number, default: 0 },
            organic: { type: Number, default: 0 },
            paper: { type: Number, default: 0 },
            metal: { type: Number, default: 0 }
        },
        segregationScore: {
            type: Number,
            default: 70,
            min: 0,
            max: 100
        },
        segregationIssue: {
            type: String,
            default: 'No critical segregation issue detected'
        },
        // 3-Layer Citizen Survey & Segregation Audit
        citizenSurvey: {
            plasticPresence: { type: String, enum: ['none', 'some', 'high'], default: 'some' },
            organicPresence: { type: String, enum: ['none', 'some', 'high'], default: 'none' },
            paperPresence: { type: String, enum: ['none', 'some', 'high'], default: 'none' },
            metalPresence: { type: String, enum: ['none', 'some', 'high'], default: 'none' },
            observedItems: [{ type: String }],
            citizenRemarks: { type: String, default: '' }
        },
        // Maintenance & Issue Reporting (Broken / Missing / Cleaning Requests)
        maintenanceStatus: {
            type: String,
            enum: ['Operational', 'Needs Repair', 'Broken', 'Missing'],
            default: 'Operational'
        },
        cleaningRequested: {
            isRequested: { type: Boolean, default: false },
            requestedAt: { type: Date },
            requestedBy: { type: String, default: '' },
            count: { type: Number, default: 0 }
        },
        damageReports: [
            {
                issueType: { type: String, enum: ['Broken', 'Missing', 'Vandalized', 'Lid Jammed'], default: 'Broken' },
                description: { type: String, default: '' },
                reportedBy: { type: String, default: 'Citizen' },
                reportedAt: { type: Date, default: Date.now },
                status: { type: String, enum: ['Open', 'Resolved'], default: 'Open' }
            }
        ],
        // Waste Categories for Smart Dustbin Locator (plastic, solid, liquid, paper, mixed)
        acceptedCategories: [
            {
                type: String,
                enum: ['plastic', 'solid', 'liquid', 'paper', 'mixed', 'hazardous']
            }
        ],
        location: {
            latitude: {
                type: Number,
                required: true
            },
            longitude: {
                type: Number,
                required: true
            },
            address: {
                type: String,
                default: 'Smart Bin Location'
            },
            zone: {
                type: String,
                default: 'Central Campus'
            }
        },
        imageUrl: {
            type: String,
            default: ''
        },
        // Feature 1: Historical Observations for Predictive Intelligence
        fillHistory: [
            {
                timestamp: { type: Date, default: Date.now },
                fillPercentage: { type: Number, required: true },
                wasteCondition: { type: String, default: 'Normal' },
                overflowDetected: { type: String, default: 'No' }
            }
        ],
        // Feature 1 & 2: Cached Predictive Metrics
        prediction: {
            hourlyFillRate: { type: Number, default: 0 }, // e.g. +7.5% per hour
            predictedCriticalHours: { type: Number, default: 0 }, // hours until >= 90%
            isPredictedCritical: { type: Boolean, default: false }, // true if will become critical in <= 4h
            forecast: [
                {
                    hour: { type: Number },
                    fillPercentage: { type: Number },
                    risk: { type: String }
                }
            ],
            recommendation: { type: String, default: '' },
            lastCalculatedAt: { type: Date }
        },
        reportedBy: {
            userId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            },
            name: {
                type: String,
                default: 'Anonymous User'
            },
            email: {
                type: String,
                default: ''
            }
        },
        status: {
            type: String,
            enum: ['Pending', 'Assigned', 'In Progress', 'Collected'],
            default: 'Pending'
        },
        assignedCleaner: {
            cleanerId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User'
            },
            name: {
                type: String,
                default: ''
            },
            email: {
                type: String,
                default: ''
            },
            assignedAt: {
                type: Date
            },
            autoClaimed: {
                type: Boolean,
                default: false
            }
        }
    },
    {
        timestamps: true
    }
);

// Pre-save hook to ensure acceptedCategories are populated based on wasteType
binSchema.pre('save', function () {
    if (!this.acceptedCategories || this.acceptedCategories.length === 0) {
        const type = (this.wasteType || 'Mixed').toLowerCase();
        if (type === 'plastic') {
            this.acceptedCategories = ['plastic', 'solid'];
        } else if (type === 'metal') {
            this.acceptedCategories = ['solid', 'mixed'];
        } else if (type === 'organic') {
            this.acceptedCategories = ['liquid', 'organic'];
        } else if (type === 'paper') {
            this.acceptedCategories = ['paper', 'solid'];
        } else {
            this.acceptedCategories = ['mixed', 'solid', 'plastic', 'liquid', 'paper'];
        }
    }
});

module.exports = mongoose.model('Bin', binSchema);
