import { usedHelper } from './used.js';

export function mainValue(input: string): string {
  return usedHelper(input);
}

export { usedHelper };
