const mongoose = require('mongoose');

const getMongoUri = () => (process.env.MONGO_URI || process.env.MONGODB_URI || '').trim();

const connectDB = async () => {
    const mongoUri = getMongoUri();
    if (!mongoUri) {
        throw new Error('MONGO_URI (or MONGODB_URI) environment variable is not configured');
    }

    try {
        const conn = await mongoose.connect(mongoUri);
        console.log('MongoDB connected:', conn.connection.host);
        return conn;
    } catch (error) {
        console.error('Error connecting to MongoDB:', error.message);
        process.exit(1);
    }
};

module.exports = connectDB;
module.exports.getMongoUri = getMongoUri;