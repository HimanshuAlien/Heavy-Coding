const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Please provide a name'],
            trim: true
        },
        email: {
            type: String,
            required: [true, 'Please provide an email address'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [
                /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
                'Please provide a valid email address'
            ]
        },
        password: {
            type: String,
            required: [true, 'Please provide a password'],
            minlength: [3, 'Password must be at least 3 characters']
        },
        role: {
            type: String,
            enum: ['user', 'cleaner', 'admin'],
            default: 'user'
        },
        // Feature 3: Cleaner Green Points & Gamification
        greenPoints: {
            type: Number,
            default: 100
        },
        reportsCount: {
            type: Number,
            default: 0
        },
        collectionsCount: {
            type: Number,
            default: 5
        },
        emergencyCollectionsCount: {
            type: Number,
            default: 1
        },
        predictedOverflowsPreventedCount: {
            type: Number,
            default: 1
        }
    },
    {
        timestamps: true
    }
);

// Password hashing pre-save hook
userSchema.pre('save', async function () {
    if (!this.isModified('password')) {
        return;
    }
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Compare password helper method
userSchema.methods.matchPassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
