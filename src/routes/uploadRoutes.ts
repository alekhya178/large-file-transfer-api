import { Router } from 'express';
import { randomUUID } from 'crypto';
import multer from 'multer';
import { initDB } from '../config/db';
import { minioClient } from '../config/storage';
import { completeUpload, cancelUpload } from '../controllers/uploadController';

const router = Router();
const upload = multer();

// --- 1. INITIALIZE (req-init-upload) ---
router.post('/init', async (req, res) => {
    try {
        const { fileName, fileSize } = req.body;
        if (!fileName || !fileSize) return res.status(400).json({ error: "Missing fileName or fileSize" });

        const uploadId = randomUUID();
        const chunkSize = 5242880; // 5MB as per standard
        const totalChunks = Math.ceil(fileSize / chunkSize);
        const db = await initDB();

        await db.run(
            `INSERT INTO uploads (id, file_name, file_size, chunk_size, total_chunks, status, created_at) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [uploadId, fileName, fileSize, chunkSize, totalChunks, 'PENDING', new Date().toISOString()]
        );

        res.status(201).json({ uploadId, chunkSize });
    } catch (error) {
        res.status(500).json({ error: "Init failed" });
    }
});

// --- 2. UPLOAD CHUNK (req-upload-chunk - IDEMPOTENT) ---
router.put('/:uploadId/chunk/:chunkIndex', upload.single('chunk'), async (req, res) => {
    try {
        const { uploadId, chunkIndex } = req.params;
        const chunkData = req.file?.buffer;
        if (!chunkData) return res.status(400).send();

        const db = await initDB();
        
        // Idempotency check
        const existing = await db.get('SELECT * FROM chunks WHERE upload_id = ? AND chunk_index = ?', [uploadId, chunkIndex]);
        if (existing) return res.status(204).send();

        // Save to MinIO
        await minioClient.putObject(
            process.env.STORAGE_BUCKET_NAME || 'large-files', 
            `chunks/${uploadId}/${chunkIndex}`, 
            chunkData
        );

        // Record in database
        const indexNumber = parseInt(chunkIndex as string, 10);
        await db.run(
            'INSERT INTO chunks (upload_id, chunk_index, size) VALUES (?, ?, ?)', 
            [uploadId, indexNumber, chunkData.length]
        );

        res.status(204).send();
    } catch (error) {
        res.status(500).send();
    }
});

// --- 3. GET STATUS (req-get-status) ---
router.get('/:uploadId/status', async (req, res) => {
    const db = await initDB();
    const chunks = await db.all('SELECT chunk_index FROM chunks WHERE upload_id = ?', [req.params.uploadId]);
    res.status(200).json({ uploadedChunks: chunks.map(c => c.chunk_index) });
});

// --- 4. DOWNLOAD (req-download-file - STREAMED) ---
router.get('/download/:fileId', async (req, res) => {
    try {
        const db = await initDB();
        const upload = await db.get('SELECT * FROM uploads WHERE id = ? AND status = "COMPLETED"', [req.params.fileId]);
        if (!upload) return res.status(404).send();

        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${upload.file_name}"`);
        res.setHeader('Content-Length', upload.file_size);

        const stream = await minioClient.getObject(
            process.env.STORAGE_BUCKET_NAME || 'large-files', 
            `final/${upload.id}-${upload.file_name}`
        );
        stream.pipe(res);
    } catch (error) {
        res.status(500).send();
    }
});

// --- 5. COMPLETE & CANCEL ---
router.post('/:uploadId/complete', completeUpload);
router.delete('/:uploadId', cancelUpload);

export default router;