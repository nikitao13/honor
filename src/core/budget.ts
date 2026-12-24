import type { Placing } from './placing.ts';
import { isBlank, lineAt, lineCount, segmentsOf, splitsCharacter } from './text.ts';
import type { Limit, Reason, Scope, Slot, TruncationInfo } from './types.ts';
import type { Found, Work } from './work.ts';

export interface Budget { max: number; used: number }

/**
 * Places files that share a size limit, in the order they use it up. `start` places one that fits.
 */
export function spend(
  { display, identity, trace }: Work,
  { loaded, placed, unit, drop }: Placing,
  limit: Limit,
  budget: Budget,
  files: { slot: Slot; file: Found; scope: Scope }[],
  start: (slot: Slot, file: Found, scope: Scope) => void,
): void {
  // Reading stops once the budget is spent, so a later unreadable file does no harm.
  let spent = 0;
  const broken = files.find(({ file }) => {
    if (spent >= budget.max) return false;
    if (!file.bytes) return true;
    const kept = file.bytes.subarray(0, budget.max - spent);
    if (!isBlank(kept)) spent += kept.length;
    return false;
  });
  for (const { slot, file, scope } of files) {
    const left = budget.max - budget.used;
    const usedBefore = budget.used;
    if (file.blank) {
      drop(slot, file, scope, 'blank');
    } else if (broken && slot.readErrorDropsAll) {
      const code = file.bytes ? 'sibling-unreadable' : 'unreadable';
      drop(slot, file, scope, code, file.bytes ? { cause: display(broken.file.path) } : {}, [slot.readErrorDropsAll.fact]);
    } else if (left === 0 || (file.bytes && isBlank(file.bytes.subarray(0, left)))) {
      trace?.spent.push({ limit: limit.id, path: display(file.path), bytes: file.bytes?.length ?? 0, kept: 0 });
      drop(slot, file, scope, 'over-budget', { max: budget.max, usedBefore }, [limit.fact]);
    } else if (!file.bytes) {
      drop(slot, file, scope, 'unreadable');
    } else {
      const { bytes } = file;
      const kept = Math.min(left, bytes.length);
      budget.used += kept;
      trace?.spent.push({ limit: limit.id, path: display(file.path), bytes: bytes.length, kept });
      if (bytes.length <= left) {
        start(slot, file, scope);
        continue;
      }
      const truncation: TruncationInfo = {
        limitId: limit.id, unit: 'bytes', max: budget.max, usedBefore, keptBytes: left, lostBytes: bytes.length - left,
        cutLine: lineAt(bytes, left), totalLines: lineCount(bytes), splitsCharacter: splitsCharacter(bytes, left),
      };
      const reason: Reason = { code: 'cut', kind: 'loss', params: { max: budget.max, usedBefore }, facts: [limit.fact] };
      placed.set(identity(file.path), file.path);
      loaded.push(unit(slot, file, scope, 'TRUNCATED', 'start', reason, { segments: segmentsOf(bytes, [[left, 'loaded'], [bytes.length, 'cut']]), truncation }));
    }
  }
}
