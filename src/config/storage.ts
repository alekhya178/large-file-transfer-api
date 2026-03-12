import * as Minio from 'minio';

// These instructions tell our server how to find the storage box
export const minioClient = new Minio.Client({
    endPoint: process.env.STORAGE_ENDPOINT || 'localhost',
    port: Number(process.env.STORAGE_PORT) || 9000,
    useSSL: false,
    accessKey: process.env.STORAGE_ACCESS_KEY || 'minioadmin',
    secretKey: process.env.STORAGE_SECRET_KEY || 'minioadmin',
});

const BUCKET_NAME = process.env.STORAGE_BUCKET_NAME || 'large-files';

// This function makes sure the "Toy Chest" (Bucket) exists
export async function initStorage() {
    const exists = await minioClient.bucketExists(BUCKET_NAME);
    if (!exists) {
        await minioClient.makeBucket(BUCKET_NAME);
        console.log(`Bucket '${BUCKET_NAME}' created!`);
    } else {
        console.log(`Bucket '${BUCKET_NAME}' is ready!`);
    }
}