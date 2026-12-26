import { RULES } from '../lint/types.ts';
import { frameEnd, frameTop, paint, rail, section, type Style, subSection, type Tone } from './style.ts';

interface Note { why: string; fix: string }

/** Offline notes for each rule: why it fires and how to resolve it. */
const NOTES: Record<string, Note> = {
  HN101: { why: 'A tool reads only the first part of a file and drops the rest, and this file is longer than that. The instructions after the cut never reach the model.', fix: 'Shorten the file, or move the later parts into smaller files that the tool loads separately.' },
  HN102: { why: 'The files a tool always loads add up to more than its combined size cap, so some of them are left out completely. Antigravity then sends only their paths.', fix: 'Cut the always-loaded files down, or move detail into files that load only on demand (nested folders, path rules, imports).' },
  HN103: { why: 'The always-loaded files are close to the tool\'s size cap. A small edit could push instructions out.', fix: 'Trim the files now, so growth does not silently drop instructions later.' },
  HN104: { why: 'A file may be cut short, but the tool\'s documented limit could not be checked against its behaviour.', fix: 'Shorten the file below the limit to be safe.' },
  HN201: { why: 'A file imports another file (for example @path/to/file.md) that does not exist, or that the tool never imports because it is outside the repo, so the imported text is never loaded.', fix: 'Fix the path, create the missing file, or remove the import.' },
  HN202: { why: 'Imports are nested deeper than the tool follows, so the deepest files are never loaded.', fix: 'Flatten the chain: import the deep files directly from the first file.' },
  HN203: { why: 'Files import each other in a loop. The tool stops at the repeat, so nothing is lost, but the loop is usually a mistake.', fix: 'Remove one import in the cycle.' },
  HN204: { why: 'The tool asks for approval before it follows this import or linked rule, so it may not load in unattended runs such as CI. Or a .gitignore leaves the imported file out, so other machines and CI do not have it.', fix: 'Approve the import in the tool, or inline the text if it must always load.' },
  HN205: { why: 'This tool does not expand imports, or not of this type of file, so the imported file is not loaded and the import line is read as plain text. It is a warning when the file is a document, such as .mdx.', fix: 'Inline the imported text, or point the tool at the file another way.' },
  HN301: { why: 'A glob in a rule\'s front matter matches no file in the repo, so the rule never applies.', fix: 'Correct the glob, or delete the rule if the files are gone.' },
  HN302: { why: 'A rule file\'s front matter cannot be parsed, so the tool may ignore the settings in it.', fix: 'Fix the YAML between the --- lines (quotes, indentation, colons).' },
  HN303: { why: 'The front matter has a key the tool does not know, so the setting has no effect.', fix: 'Fix the spelling or remove the key.' },
  HN304: { why: 'A glob in the front matter is not valid for this tool.', fix: 'Rewrite the glob in the syntax the tool documents.' },
  HN305: { why: 'The tool needs a switch (such as alwaysApply, trigger or a description) before a rule is used, and this rule has none that works, so it never applies.', fix: 'Add the missing setting to the rule\'s front matter.' },
  HN306: { why: 'This tool ignores the globs in the front matter, so the rule loads in every case or never, whatever the globs say.', fix: 'No action needed if that is intended; otherwise use the tool\'s own way of scoping rules.' },
  HN401: { why: 'An empty or blank file sits where another file would be loaded, and it takes that file\'s place, so the real instructions are hidden.', fix: 'Delete the blank file, or put the instructions in it.' },
  HN402: { why: 'Separate files (such as CLAUDE.md and AGENTS.md) hold similar text. Tools that read different files see different copies, which drift apart.', fix: 'Keep one file and make the other a symlink or an import of it.' },
  HN403: { why: 'A symbolic link points at a file that does not exist, so nothing loads from it. Or git checked the link out as a text file, as it does on Windows by default, so a tool reads only the path in it.', fix: 'Repair the link target, or remove the link. For a link that became text, run git config core.symlinks true and check it out again, or use an import.' },
  HN404: { why: 'A local (personal, uncommitted) file overrides a committed one, so teammates load different instructions.', fix: 'Rename or remove the local file, or move the shared text into the committed file.' },
  HN405: { why: 'A file could not be read (permissions or a bad encoding), so a tool may skip it. It is a warning when honor itself cannot parse the file, because lists or quotes in it nest too deeply.', fix: 'Fix the file\'s permissions or encoding, or nest it less deeply.' },
  HN406: { why: 'A tool leaves this file out wherever it is started, because another file switches it off or because it is a rule that links out of the repo. Claude Code reads no AGENTS.md on its own once a CLAUDE.md applies, so an AGENTS.md in a subfolder is lost even if the root CLAUDE.md imports the root AGENTS.md.', fix: 'Put a CLAUDE.md beside the file that imports it with @AGENTS.md.' },
  HN501: { why: 'A single instruction file is large. It uses much of the budget on every run.', fix: 'Split it up and keep only what is always needed in the always-loaded file.' },
  HN502: { why: 'A file loads only when the tool is started in a particular folder, not when it is started at the repo root.', fix: 'No action needed if intended. Otherwise move the text to a file that loads from the root.' },
  HN601: { why: 'A file has HTML comments (<!-- ... -->). Claude Code removes them before the model sees the file, and other tools keep them verbatim, so tools load different text.', fix: 'Remove the comments, or move them out of text that a tool should not see, such as a code block or another file.' },
  HN602: { why: 'A config such as opencode.json lists a remote http(s) URL as an instruction source. It can change at any time and can inject text you have not reviewed.', fix: 'Vendor the instructions into the repo, or pin the URL to a source you trust.' },
  HN603: { why: 'A file contains invisible Unicode characters (bidirectional controls or zero-width characters). They can hide instructions from reviewers while the model reads them.', fix: 'Remove the hidden characters from the file. A single leading byte order mark is fine.' },
  HN901: { why: 'A tool\'s settings file could not be read or parsed, so honor could not tell what it changes.', fix: 'Fix the syntax of the settings file named in the message.' },
  HN902: { why: 'The installed version of a tool differs from the version honor\'s rules were verified against, so its behaviour may have changed. It appears only with --detect-versions.', fix: 'Check the tool\'s release notes, or update honor. It never changes the exit code.' },
};

export interface Explained { rule: string; name: string; severity: string; why: string; fix: string; ignore: { rule: string; path: string; reason: string } }

export function explainData(id: string): Explained | null {
  const rule = id.trim().toUpperCase();
  if (!Object.hasOwn(RULES, rule)) return null;
  const { name, severity } = RULES[rule as keyof typeof RULES];
  const note = NOTES[rule] ?? { why: `Reported as ${name}.`, fix: 'Follow the next step shown with the finding.' };
  return { rule, name, severity, ...note, ignore: { rule, path: 'path/to/file', reason: 'why this is intentional' } };
}

export function explainRule(id: string, style: Style): string | null {
  const data = explainData(id);
  if (!data) return null;
  const snippet = `{ "rule": "${data.rule}", "path": "path/to/file", "reason": "why this is intentional" }`;
  const sevTone: Tone = data.severity === 'error' ? 'bad' : data.severity === 'warning' ? 'warn' : 'info';
  return `${[
    frameTop(style, `${data.rule} ${data.name}`, `default severity: ${data.severity}`),
    rail(style),
    section(style, 'Why', undefined, sevTone),
    rail(style, data.why),
    rail(style),
    section(style, 'Fix', undefined, 'good'),
    rail(style, data.fix),
    rail(style),
    subSection(style, 'To accept it, add this under "ignore" in .honorrc.json'),
    rail(style, paint(style, 'bold', snippet)),
    rail(style),
    frameEnd(style, 'honor --help for all commands'),
  ].join('\n')}\n`;
}
