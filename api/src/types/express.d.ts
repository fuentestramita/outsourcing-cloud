import type { Session } from '../modules/auth/session.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth for authenticated requests. */
      auth?: Session;
    }
  }
}

export {};
