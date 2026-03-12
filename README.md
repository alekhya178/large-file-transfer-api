# High-Performance Large File Transfer Service

A robust, memory-efficient backend service built for handling massive file uploads (1GB+). This system implements industry-standard chunked uploading, concurrent stream processing, and resumable transfers to ensure reliability over unstable networks without overwhelming server memory.

## 🚀 Key Features

* **Chunked & Resumable Uploads:** Large files are split into 5MB chunks client-side. The server tracks progress, allowing paused or interrupted uploads to resume seamlessly.
* **Memory-Efficient Stream Assembly:** Utilizes Node.js Streams (`stream.pipeline`) with automatic backpressure handling. Chunks are piped directly into the final storage destination, keeping memory footprint incredibly low and constant regardless of file size.
* **Idempotent Architecture:** Safe against network retries. If a client sends the same chunk twice, the server gracefully handles the duplicate without data corruption.
* **Automated Background Janitor:** Includes a background worker that routinely scans for and purges stale, abandoned upload sessions to free up storage space.
* **Containerized Infrastructure:** The entire stack (API, SQLite Database, and S3-compatible MinIO storage) is orchestrated via Docker Compose for a seamless one-command setup.

## 🛠️ Tech Stack

* **Runtime:** Node.js (v18+)
* **Language:** TypeScript
* **Web Framework:** Express.js 
* **Database:** SQLite (Metadata & Session state)
* **Object Storage:** MinIO (S3-Compatible local storage)
* **Containerization:** Docker & Docker Compose

## 📦 Setup & Installation

### Prerequisites
* [Docker](https://www.docker.com/) and Docker Compose installed on your machine.

### Quick Start
1.  **Clone the repository** to your local machine.
2.  **Environment Variables:** Copy the example environment file.
    ```bash
    cp .env.example .env
    ```
3.  **Spin up the infrastructure:**
    ```bash
    docker-compose up --build
    ```
4.  The API will be available at `http://localhost:3000`. The MinIO console is available at `http://localhost:9001` (Credentials: `minioadmin` / `minioadmin`).

## 📐 System Architecture

The application follows a clean Controller-Service architecture:
* **Routes & Controllers:** Handle HTTP requests, validation, and direct client communication.
* **File Service:** Manages the heavy lifting—interacting with the MinIO bucket and executing the complex stream piping logic for file assembly.
* **Database:** SQLite handles the state machine. The `uploads` table tracks the overarching file session, while the `chunks` table tracks individual pieces to enforce data integrity before final assembly.

## 🌐 API Reference

### Upload Lifecycle
* `POST /api/upload/init`
    * Initializes a new upload session. Returns an `uploadId` and the expected `chunkSize`.
* `PUT /api/upload/:uploadId/chunk/:chunkIndex`
    * Accepts a raw binary stream (`application/octet-stream` or form-data) for a specific chunk. **Idempotent.**
* `GET /api/upload/:uploadId/status`
    * Returns an array of successfully uploaded chunk indices (e.g., `[0, 1, 2]`) for resumability.
* `POST /api/upload/:uploadId/complete`
    * Triggers the server-side stream assembly. Validates that all expected chunks are present before building the final file.

### File Management & System
* `GET /api/download/:fileId`
    * Streams the fully assembled file back to the client using chunked transfer encoding to maintain low server memory.
* `DELETE /api/upload/:uploadId`
    * Cancels an active upload, wiping database records and purging temporary chunks from MinIO.
* `POST /api/testing/run-cleanup`
    * Manually triggers the background worker to immediately purge incomplete uploads older than the configured threshold.
* `GET /api/health`
    * Verifies connection stability between the Node.js API, SQLite DB, and MinIO storage.