const mongoose = require('mongoose');

const connectDB = async () => {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
        console.error('[Database Error] MONGODB_URI is not defined in .env');
        return null;
    }

    try {
        const conn = await mongoose.connect(uri, {
            serverSelectionTimeoutMS: 5000 // 5 seconds timeout for quick feedback
        });
        console.log(`[Database] ✅ MongoDB Connected: ${conn.connection.host}`);
        return conn;
    } catch (error) {
        console.error(`\n[Database Error] ❌ ${error.message}`);
        if (error.message.includes('whitelist') || error.message.includes('querySrv ENOTFOUND') || error.message.includes('bad auth')) {
            console.error('\n👉 To fix MongoDB Atlas connection:');
            console.error('1. Network Access: In MongoDB Atlas, go to "Network Access" -> "+ Add IP Address" -> click "Allow Access From Anywhere (0.0.0.0/0)" -> Confirm');
            console.error('2. Database User: In "Database Access", ensure your user password matches the one in .env');
            console.error('3. Check .env MONGODB_URI format: mongodb+srv://<username>:<password>@cluster0.k1jjud3.mongodb.net/hackathon_db?retryWrites=true&w=majority\n');
        }
        return null;
    }
};

module.exports = connectDB;
