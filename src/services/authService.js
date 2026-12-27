import { IS_DEMO_MODE } from '../config';
import { apiAuthService } from './apiAuthService';
import { demoAuthService } from './demoAuthService';

/** The single auth service the UI talks to. Both implementations share one interface. */
export const authService = IS_DEMO_MODE ? demoAuthService : apiAuthService;
