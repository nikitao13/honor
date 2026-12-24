import type { ToolSpec } from '../core/types.ts';
import { claude } from './claude.ts';
import { codex } from './codex.ts';
import { cursor } from './cursor.ts';
import { grok } from './grok.ts';
import { opencode } from './opencode.ts';
import { pi } from './pi.ts';

export const specs: ToolSpec[] = [claude, codex, cursor, grok, opencode, pi];

/** The two names that different tools read for the same purpose, so repos often have both. */
export const siblings = ['CLAUDE.md', 'AGENTS.md'] as const;
