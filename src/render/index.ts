import { CORE_MODULE_ID } from '../core/index.js';

export const RENDER_MODULE_ID = 'ds:render' as const;
export const RENDER_DEPENDS_ON = CORE_MODULE_ID;
