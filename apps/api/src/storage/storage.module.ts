import { Global, Module } from '@nestjs/common';
import { AssetsController } from './assets.controller';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [StorageService],
  controllers: [AssetsController],
  exports: [StorageService],
})
export class StorageModule {}
