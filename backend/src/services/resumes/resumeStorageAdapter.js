/**
 * JobPilot AI - Centralized Resume Storage Adapter
 * 
 * Supports:
 * 1. Local disk storage for local development & backward-compatibility
 * 2. Private AWS S3 object storage for production deployment
 * 
 * Security:
 * - Bucket is strictly private (Block All Public Access).
 * - Files are encrypted with AES256 server-side encryption.
 * - Downloads & previews require session authentication and resume ownership verification.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const uploadBaseDir = isServerless ? path.join(os.tmpdir(), 'uploads') : path.resolve(__dirname, '../../../uploads');

try {
  if (!fs.existsSync(uploadBaseDir)) {
    fs.mkdirSync(uploadBaseDir, { recursive: true });
  }
} catch (err) {
  console.warn('[ResumeStorageAdapter] Upload directory notice:', err.message);
}

function getStorageType() {
  return (process.env.RESUME_STORAGE_TYPE || 'local').toLowerCase();
}

/**
 * Upload a resume file to configured storage
 * @param {Object} file - Multer file object
 * @param {string} userId - Authenticated user ID
 * @returns {Promise<{ storageType: string, filePath: string, s3Key: string|null }>}
 */
async function saveResumeFile(file, userId) {
  const storageType = getStorageType();

  if (storageType === 's3') {
    const bucket = process.env.AWS_S3_BUCKET;
    if (!bucket) {
      throw new Error('AWS_S3_BUCKET is required when RESUME_STORAGE_TYPE=s3');
    }

    const ext = path.extname(file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const s3Key = `resumes/${userId}/resume-${uniqueSuffix}${ext}`;

    // Read buffer from disk or memory
    const fileBuffer = file.buffer || (file.path ? fs.readFileSync(file.path) : null);
    if (!fileBuffer) {
      throw new Error('Unable to read resume buffer for cloud upload');
    }

    // Dynamic import of AWS SDK if configured, or use standard HTTPS AWS S3 API
    // To maintain zero extra dependency bloat if AWS SDK is not installed, use standard v3 client if present
    let s3Client;
    try {
      const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
      const region = process.env.AWS_REGION || 'us-east-1';
      s3Client = new S3Client({ region });

      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: s3Key,
        Body: fileBuffer,
        ContentType: file.mimetype,
        ServerSideEncryption: 'AES256',
        Metadata: {
          originalName: encodeURIComponent(file.originalname),
          userId: userId.toString(),
        },
      });

      await s3Client.send(command);

      // Clean up local temp file if multer placed it on disk
      if (file.path && fs.existsSync(file.path)) {
        try { fs.unlinkSync(file.path); } catch (e) {}
      }

      return {
        storageType: 's3',
        filePath: `s3://${bucket}/${s3Key}`,
        s3Key,
      };
    } catch (sdkErr) {
      // If AWS SDK is not installed, throw clean safe configuration message
      throw new Error(`Cloud storage upload failed: ${sdkErr.message}`);
    }
  }

  // Local Storage Mode (Default)
  return {
    storageType: 'local',
    filePath: file.path,
    s3Key: null,
  };
}

/**
 * Retrieve file content as Buffer for parsing
 * @param {Object} resume - Resume mongoose record
 * @returns {Promise<Buffer>}
 */
async function getResumeBuffer(resume) {
  if (resume.storageType === 's3' && resume.s3Key) {
    const bucket = process.env.AWS_S3_BUCKET;
    const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
    const region = process.env.AWS_REGION || 'us-east-1';
    const s3Client = new S3Client({ region });

    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: resume.s3Key,
    });

    const response = await s3Client.send(command);
    const chunks = [];
    for await (const chunk of response.Body) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  // Local filesystem
  const safeFilePath = path.resolve(resume.filePath);
  if (!safeFilePath.startsWith(uploadBaseDir) || !fs.existsSync(safeFilePath)) {
    throw new Error('Resume file not found on local disk');
  }
  return fs.readFileSync(safeFilePath);
}

/**
 * Delete resume file from storage
 * @param {Object} resume - Resume record
 */
async function deleteResumeFile(resume) {
  if (resume.storageType === 's3' && resume.s3Key) {
    try {
      const bucket = process.env.AWS_S3_BUCKET;
      const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
      const region = process.env.AWS_REGION || 'us-east-1';
      const s3Client = new S3Client({ region });

      await s3Client.send(new DeleteObjectCommand({
        Bucket: bucket,
        Key: resume.s3Key,
      }));
    } catch (err) {
      console.warn('[StorageAdapter] Failed to delete S3 object:', err.message);
    }
    return;
  }

  // Local filesystem delete
  if (resume.filePath && fs.existsSync(resume.filePath)) {
    try {
      fs.unlinkSync(resume.filePath);
    } catch (err) {
      console.warn('[StorageAdapter] Failed to unlink local file:', err.message);
    }
  }
}

/**
 * Generate authenticated download/stream result
 * @param {Object} resume - Resume record
 * @param {Object} res - Express response
 * @param {string} disposition - 'attachment' or 'inline'
 */
async function serveResumeFile(resume, res, disposition = 'attachment') {
  const safeFilename = path.basename(resume.originalName || 'resume.pdf').replace(/["\r\n]/g, '_');
  const mimeType = resume.mimeType || (safeFilename.endsWith('.docx') ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf');

  if (resume.storageType === 's3' && resume.s3Key) {
    // Generate secure short-lived presigned URL (valid for 5 minutes)
    try {
      const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
      const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
      const region = process.env.AWS_REGION || 'us-east-1';
      const s3Client = new S3Client({ region });

      const command = new GetObjectCommand({
        Bucket: process.env.AWS_S3_BUCKET,
        Key: resume.s3Key,
        ResponseContentType: mimeType,
        ResponseContentDisposition: `${disposition}; filename="${safeFilename}"`,
      });

      const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
      return res.redirect(signedUrl);
    } catch (err) {
      try {
        // Fallback: stream through server if presigner is unavailable
        const buffer = await getResumeBuffer(resume);
        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Disposition', `${disposition}; filename="${safeFilename}"`);
        return res.send(buffer);
      } catch (streamErr) {
        console.error('[StorageAdapter] Cloud storage retrieval error');
        return res.status(502).json({
          success: false,
          message: 'Unable to retrieve resume file from cloud storage. Please try again later.',
        });
      }
    }
  }

  // Local file serving
  const safeFilePath = path.resolve(resume.filePath);
  if (!safeFilePath.startsWith(uploadBaseDir) || !fs.existsSync(safeFilePath)) {
    return res.status(404).json({ success: false, message: 'Resume file not found on disk' });
  }

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', `${disposition}; filename="${safeFilename}"`);
  return res.sendFile(safeFilePath);
}

module.exports = {
  getStorageType,
  saveResumeFile,
  getResumeBuffer,
  deleteResumeFile,
  serveResumeFile,
  uploadBaseDir,
};
