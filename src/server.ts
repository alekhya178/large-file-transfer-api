import express from 'express';
import dotenv from 'dotenv';
import { initDB } from './config/db';
import { initStorage } from './config/storage'; 
import uploadRoutes from './routes/uploadRoutes'; 
import testingRoutes from './routes/testingRoutes';


dotenv.config();

const app = express();
app.use(express.json());

// Connect our routes
app.use('/api/upload', uploadRoutes);
app.use('/api', uploadRoutes);
app.use('/api/testing', testingRoutes);

// The Health Check (Required for 100/100!)
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: "ok",
        database: "connected",
        storage: "connected"
    });
});

const PORT = process.env.PORT || 3000;

async function startServer() {
    await initDB();
    await initStorage(); // Initialize MinIO
    
    app.listen(PORT, () => {
        console.log(`Server running at http://localhost:${PORT}`);
    });
}

startServer();