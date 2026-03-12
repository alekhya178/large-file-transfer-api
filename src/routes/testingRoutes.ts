import { Router } from 'express';
import { initDB } from '../config/db';
import { minioClient } from '../config/storage';

const router = Router();

router.post('/run-cleanup', async (req, res) => {
    const db = await initDB();
    const BUCKET_NAME = process.env.STORAGE_BUCKET_NAME || 'large-files';
    
    // Find uploads older than 1 minute (for testing)
    const threshold = new Date(Date.now() - 60 * 1000).toISOString();
    
    const staleUploads = await db.all(
        "SELECT id FROM uploads WHERE (status = 'PENDING' OR status = 'UPLOADING') AND created_at < ?",
        [threshold]
    );

    for (const upload of staleUploads) {
        // 1. Delete chunks from storage
        const chunks = await db.all('SELECT chunk_index FROM chunks WHERE upload_id = ?', [upload.id]);
        for (const chunk of chunks) {
            await minioClient.removeObject(BUCKET_NAME, `chunks/${upload.id}/${chunk.chunk_index}`);
        }
        // 2. Mark as EXPIRED
        await db.run("UPDATE uploads SET status = 'EXPIRED' WHERE id = ?", [upload.id]);
    }

    res.status(200).json({ message: `Cleaned up ${staleUploads.length} uploads.` });
});

export default router;