import { AppController } from './app.controller';

describe('AppController', () => {
  let controller: AppController;

  beforeEach(() => {
    controller = new AppController();
  });

  describe('GET /', () => {
    it('returns status ok and correct service name', () => {
      const result = controller.healthCheck();
      expect(result).toEqual({
        status: 'ok',
        service: 'library-management-api',
      });
    });

    it('always returns status "ok"', () => {
      expect(controller.healthCheck().status).toBe('ok');
    });

    it('always returns the correct service identifier', () => {
      expect(controller.healthCheck().service).toBe('library-management-api');
    });
  });
});
