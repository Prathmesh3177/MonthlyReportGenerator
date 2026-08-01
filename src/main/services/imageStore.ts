import path from 'path';
import fs from 'fs';
import { app } from 'electron';
import crypto from 'crypto';

export function getImagesDir(): string {
  if (!app || typeof app.getPath !== 'function') {
    throw new Error('Electron app.getPath("userData") is unavailable.');
  }
  const userData = app.getPath('userData');
  const now = new Date();
  const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const targetDir = path.join(userData, 'WorkLoggerAI', 'images', yearMonth);

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  return targetDir;
}

export function saveImageFile(sourcePathOrBase64: string): string {
  const targetDir = getImagesDir();
  const filename = `img_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  if (sourcePathOrBase64.startsWith('data:image/')) {
    // Base64 image
    const matches = sourcePathOrBase64.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/);
    if (matches) {
      const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
      const buffer = Buffer.from(matches[2], 'base64');
      const destPath = path.join(targetDir, `${filename}.${ext}`);
      fs.writeFileSync(destPath, buffer);
      return destPath;
    }
  } else if (fs.existsSync(sourcePathOrBase64)) {
    // Existing file path
    const ext = path.extname(sourcePathOrBase64) || '.png';
    const destPath = path.join(targetDir, `${filename}${ext}`);
    fs.copyFileSync(sourcePathOrBase64, destPath);
    return destPath;
  }

  return sourcePathOrBase64;
}
