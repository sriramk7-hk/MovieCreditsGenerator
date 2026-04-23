const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/movie-credits';

async function check() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to DB');
        
        const collections = await mongoose.connection.db.listCollections().toArray();
        console.log('Collections:', collections.map(c => c.name));
        
        const credits = await mongoose.connection.db.collection('credits').find({}).toArray();
        console.log('Total Credits:', credits.length);
        if (credits.length > 0) {
            console.log('Recent IDs:', credits.slice(0, 5).map(c => ({ id: c._id.toString(), name: c.projectName })));
        }
        
        process.exit(0);
    } catch (e) {
        console.error('Check failed:', e);
        process.exit(1);
    }
}

check();
