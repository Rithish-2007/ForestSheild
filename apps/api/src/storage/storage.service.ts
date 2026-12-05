import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class StorageService {
  readonly bucket = process.env.S3_BUCKET || 'forestshield-assets';
  readonly rootDir = path.resolve(
    process.cwd(),
    '..',
    '..',
    'storage',
    's3',
  );

  constructor() {
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  getObjectPath(key: string): string {
    const cleanKey = key.replace(/^\/+/, '');
    const fullPath = path.join(this.rootDir, cleanKey);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    return fullPath;
  }

  toS3Uri(key: string): string {
    return `s3://${this.bucket}/${key.replace(/^\/+/, '')}`;
  }

  toPublicAssetUrl(key: string): string {
    return `/api/assets/${key.replace(/^\/+/, '')}`;
  }

  putJson(key: string, data: unknown): string {
    const target = this.getObjectPath(key);
    fs.writeFileSync(target, JSON.stringify(data, null, 2), 'utf-8');
    return this.toS3Uri(key);
  }

  copyFile(sourcePath: string, key: string): string {
    const target = this.getObjectPath(key);
    fs.copyFileSync(sourcePath, target);
    return this.toS3Uri(key);
  }
}
