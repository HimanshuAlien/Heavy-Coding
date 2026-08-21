const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });
const connectDB = require('./config/db');
const Bin = require('./models/Bin');

async function resetAll() {
    await connectDB();
    const res = await Bin.updateMany({}, {
        $set: {
            status: 'Pending',
            assignedCleaner: null
        }
    });
    console.log(`✅ ${res.modifiedCount} Smart Bins successfully reset to 'Pending' (Unassigned).`);
    process.exit(0);
}

resetAll();
