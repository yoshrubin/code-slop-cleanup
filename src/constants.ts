export const DEFAULT_CONFIDENCE_THRESHOLD = 0.7;

export const BUILTIN_IGNORE_PATTERNS = [
  '**/node_modules/**',
  '**/dist/**',
  '**/build/**',
  '**/.next/**',
  '**/.turbo/**',
  '**/coverage/**',
  '**/*.d.ts',
  '**/*.config.*',
  '**/*.test.*',
  '**/*.spec.*',
  '**/__tests__/**',
] as const;

export const SOURCE_FILE_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mts',
  '.cts',
  '.mjs',
  '.cjs',
]);

export const DEFAULT_OPENAI_MODEL = 'gpt-5-mini';
