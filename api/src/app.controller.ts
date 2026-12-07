import { Controller, Get } from '@nestjs/common';

/**
 * Root controller — provides a public health-check endpoint.
 * Render (and other hosting providers) use GET / to verify the service is up.
 */
@Controller()
export class AppController {
  @Get()
  healthCheck() {
    return { status: 'ok', service: 'library-management-api' };
  }
}
