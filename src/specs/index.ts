import type { ToolSpec } from '../core/types.ts';
import { claude } from './claude.ts';
import { codex } from './codex.ts';
import { opencode } from './opencode.ts';
import { pi } from './pi.ts';

export const specs: ToolSpec[] = [claude, codex, opencode, pi];
