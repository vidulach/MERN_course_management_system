
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const staffRoutes = require('./routes/staffRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// API 1: Server Health Check
app.get('/test', (req, res) => {
    res.send('Server started successfully');
});

// API 2: Authentication
app.use('/auth', authRoutes);

// API 3: Staff Management
app.use('/staff', staffRoutes);

// Start server
const PORT = process.env.PORT || 4444;

async function startServer() {
    try {
        await db.query('SELECT 1');

        console.log('Database Connected Successfully!');

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.log('Database connection failed:', error.message);
        process.exit(1);
    }
}

startServer();
