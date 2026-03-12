import sqlite3 from 'sqlite3';
import { open } from 'sqlite';

export async function initDB() {
    const db = await open({
        filename: process.env.DATABASE_PATH || './data/uploads.db',
        driver: sqlite3.Database
    });

    // Table 1: The Uploads (The Big Picture)
    await db.exec(`
        CREATE TABLE IF NOT EXISTS uploads (
            id TEXT PRIMARY KEY NOT NULL,
            file_name TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            chunk_size INTEGER NOT NULL,
            total_chunks INTEGER NOT NULL,
            status TEXT NOT NULL,
            created_at TEXT NOT NULL,
            completed_at TEXT
        )
    `);

    // Table 2: The Chunks (The Tiny Pieces)
    await db.exec(`
        CREATE TABLE IF NOT EXISTS chunks (
            upload_id TEXT NOT NULL,
            chunk_index INTEGER NOT NULL,
            size INTEGER NOT NULL,
            etag TEXT,
            PRIMARY KEY (upload_id, chunk_index),
            FOREIGN KEY (upload_id) REFERENCES uploads(id) ON DELETE CASCADE
        )
    `);

    return db;
}