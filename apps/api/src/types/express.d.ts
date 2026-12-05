import type { StaffContext } from '../common/staff.js';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      staff?: StaffContext;
      sessionCsrfHash?: string;
      visitorSessionId?: string;
    }
  }
}

export {};
