import type { Rule } from '../types.js';

import { duplicateHelperRule } from './duplicate-helper.js';
import { oneCallSiteAbstractionRule } from './one-call-site-abstraction.js';
import { orphanedFileRule } from './orphaned-file.js';
import { uncoveredFunctionRule } from './uncovered-function.js';
import { unusedExportRule } from './unused-export.js';

export const RULES: Rule[] = [
  unusedExportRule,
  orphanedFileRule,
  uncoveredFunctionRule,
  oneCallSiteAbstractionRule,
  duplicateHelperRule,
];
