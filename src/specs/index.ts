import type { ToolSpec } from '../core/types.ts';
import { antigravity } from './antigravity.ts';
import { claude } from './claude.ts';
import { codex } from './codex.ts';
import { grokBuild } from './grok-build.ts';
import { opencode } from './opencode.ts';
import { pi } from './pi.ts';

export const specs: ToolSpec[] = [claude, codex, grokBuild, opencode, pi, antigravity];

/** The two names that different tools read for the same purpose, so repos often have both. */
export const siblings = ['CLAUDE.md', 'AGENTS.md'] as const;
