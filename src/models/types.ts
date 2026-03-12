export interface UploadRecord {
    id: string;
    file_name: string;
    file_size: number;
    chunk_size: number;
    total_chunks: number;
    status: 'PENDING' | 'UPLOADING' | 'COMPLETED' | 'EXPIRED';
    created_at: string;
    completed_at?: string;
}

export interface ChunkRecord {
    upload_id: string;
    chunk_index: number;
    size: number;
    etag?: string;
}