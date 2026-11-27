import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('Health')
@Controller()
export class AppController {
  /** GET /api - public health check */
  @Get()
  health() {
    return {
      name: 'PulseBank API',
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
