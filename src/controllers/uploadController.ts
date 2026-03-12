import { Request, Response } from 'express';
import { initDB } from '../config/db';
import { minioClient } from '../config/storage';
import { FileService } from '../services/fileService';

export const completeUpload = async (req: Request, res: Response) => {
    try {
        const { uploadId } = req.params;
        const db = await initDB();
        
        // 1. Get metadata from the notebook
        const uploadInfo = await db.get('SELECT * FROM uploads WHERE id = ?', [uploadId]);
        const chunks = await db.all('SELECT * FROM chunks WHERE upload_id = ? ORDER BY chunk_index ASC', [uploadId]);

        // 2. Validate all pieces are present
        if (!uploadInfo || chunks.length !== uploadInfo.total_chunks) {
            return res.status(400).json({ error: "Missing chunks! Can't finish yet." });
        }

        // 3. Trigger the heavy lifting (Streaming Assembly)
        await FileService.assembleChunks(uploadId as string, uploadInfo.file_name as string, chunks);

        // 4. Update status to COMPLETED
        const now = new Date().toISOString();
        await db.run(
            'UPDATE uploads SET status = ?, completed_at = ? WHERE id = ?', 
            ['COMPLETED', now, uploadId]
        );

        // 5. Return exactly what the contract asks for
        res.status(200).json({
            fileId: uploadId,
            fileName: uploadInfo.file_name,
            fileSize: uploadInfo.file_size,
            mimeType: "application/octet-stream"
        });
    } catch (error) {
        console.error("Assembly Error:", error);
        res.status(500).json({ error: "Failed to assemble file." });
    }
};

export const cancelUpload = async (req: Request, res: Response) => {
    try {
        const { uploadId } = req.params;
        const db = await initDB();
        const BUCKET_NAME = process.env.STORAGE_BUCKET_NAME || 'large-files';

        // 1. Delete actual files from MinIO
        const chunks = await db.all('SELECT chunk_index FROM chunks WHERE upload_id = ?', [uploadId]);
        for (const chunk of chunks) {
            await minioClient.removeObject(BUCKET_NAME, `chunks/${uploadId}/${chunk.chunk_index}`);
        }

        // 2. Erase database records
        await db.run('DELETE FROM chunks WHERE upload_id = ?', [uploadId]);
        await db.run('DELETE FROM uploads WHERE id = ?', [uploadId]);

        res.status(204).send();
    } catch (error) {
        res.status(500).json({ error: "Failed to cancel upload." });
    }
};