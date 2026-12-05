import { Controller, Get, NotFoundException, Req, Res } from '@nestjs/common';
import { Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { StorageService } from './storage.service';

@Controller('assets')
export class AssetsController {
  constructor(private readonly storageService: StorageService) {}

  @Get('*')
  serveAsset(@Req() req: Request, @Res() res: Response) {
    const rawPath = req.path.replace(/^\/api\/assets\/?/, '');
    const normalized = path.normalize(rawPath).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.join(this.storageService.rootDir, normalized);
    if (!filePath.startsWith(this.storageService.rootDir) || !fs.existsSync(filePath)) {
      throw new NotFoundException('Asset not found');
    }
    return res.sendFile(filePath);
  }
}
