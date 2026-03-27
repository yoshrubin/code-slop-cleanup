import { liveGreeter } from './live.js';

export function run(name: string): string {
  return liveGreeter(name);
}
