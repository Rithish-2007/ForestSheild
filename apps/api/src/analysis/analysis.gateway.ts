import {
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/ws',
})
export class AnalysisGateway {
  @WebSocketServer()
  server?: Server;

  emitJobUpdate(payload: {
    job_id: string;
    region_id: string;
    status: string;
    progress: number;
    current_stage: string;
    error_message?: string | null;
  }) {
    if (this.server) {
      this.server.emit('job:update', payload);
    }
  }

  emitAlertCreated(alert: unknown) {
    if (this.server) {
      this.server.emit('alert:created', alert);
    }
  }
}
