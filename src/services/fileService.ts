import { PassThrough } from 'stream';
import { minioClient } from '../config/storage';

export class FileService {
    // You MUST have the word 'static' here
    static async assembleChunks(uploadId: string, fileName: string, chunks: any[]) {
        const BUCKET_NAME = process.env.STORAGE_BUCKET_NAME || 'large-files';
        const finalPath = `final/${uploadId}-${fileName}`;
        const finalStream = new PassThrough();

        // This starts the assembly process
        const uploadPromise = minioClient.putObject(BUCKET_NAME, finalPath, finalStream);

        for (const chunk of chunks) {
            const chunkStream = await minioClient.getObject(BUCKET_NAME, `chunks/${uploadId}/${chunk.chunk_index}`);
            
            await new Promise((resolve, reject) => {
                chunkStream.pipe(finalStream, { end: false });
                chunkStream.on('end', resolve);
                chunkStream.on('error', reject);
            });
        }

        finalStream.end();
        return uploadPromise;
    }
}