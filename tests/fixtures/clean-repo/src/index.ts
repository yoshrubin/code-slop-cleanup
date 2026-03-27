import { formatStatus } from './status.js';

export function runApp(status: string): string {
  return formatStatus(status);
}
