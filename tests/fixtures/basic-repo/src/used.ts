function decorate(input: string): string {
  return input.trim().toUpperCase();
}

export function usedHelper(input: string): string {
  return decorate(input);
}
