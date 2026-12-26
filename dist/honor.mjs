#!/usr/bin/env node
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// node_modules/ignore/index.js
var require_ignore = __commonJS({
  "node_modules/ignore/index.js"(exports, module) {
    function makeArray(subject) {
      return Array.isArray(subject) ? subject : [subject];
    }
    var UNDEFINED = void 0;
    var EMPTY = "";
    var SPACE2 = " ";
    var ESCAPE = "\\";
    var REGEX_LITERAL_SPECIAL = /[.*+?()[\]{}^$|\\/]/;
    var BOM2 = "\uFEFF";
    var REGEX_ANCHORED_GLOBSTAR = /^\/\*{2,}$/;
    var REGEX_REPLACE_LEADING_EXCAPED_EXCLAMATION = /^\\!/;
    var REGEX_REPLACE_LEADING_EXCAPED_HASH = /^\\#/;
    var REGEX_SPLITALL_CRLF = /\r?\n/g;
    var DOUBLE_SLASH = "//";
    var SLASH_CODE = 47;
    var DOT_CODE = 46;
    var SLASH = "/";
    var TMP_KEY_IGNORE = "node-ignore";
    if (typeof Symbol !== "undefined") {
      TMP_KEY_IGNORE = /* @__PURE__ */ Symbol.for("node-ignore");
    }
    var KEY_IGNORE = TMP_KEY_IGNORE;
    var define = (object, key, value) => {
      Object.defineProperty(object, key, { value });
      return value;
    };
    var RETURN_FALSE = () => false;
    var POSIX_CLASSES = {
      alnum: "0-9A-Za-z",
      alpha: "A-Za-z",
      blank: " \\t",
      cntrl: "\\x00-\\x1f\\x7f",
      digit: "0-9",
      graph: "!-.0-~",
      lower: "a-z",
      print: " -.0-~",
      punct: "!-.:-@\\[-`{-~",
      // git's `sane-ctype.h` classifies \v and \f as control, not space,
      //   unlike C's `isspace`
      space: " \\t\\n\\r",
      upper: "A-Z",
      xdigit: "0-9A-Fa-f"
    };
    var CLASS_MEMBERS_TO_ESCAPE = "\\]^-[";
    var escapeMember = (char) => CLASS_MEMBERS_TO_ESCAPE.indexOf(char) < 0 ? char : ESCAPE + char;
    var NON_SLASH = "(?!\\/)";
    var classSource = (negated, body) => {
      if (negated) {
        return `[^\\/${body}]`;
      }
      const source = `[${body}]`;
      return new RegExp(source).test("/") ? NON_SLASH + source : source;
    };
    var scanBracket = (pattern, start) => {
      const { length } = pattern;
      let index = start + 1;
      let negated = EMPTY;
      const lead = pattern[index];
      if (lead === "!" || lead === "^") {
        negated = "^";
        index++;
      }
      let body = EMPTY;
      let prev = EMPTY;
      for (; ; ) {
        const char = pattern[index];
        if (char === UNDEFINED) {
          return null;
        }
        if (char === ESCAPE) {
          const escaped = pattern[++index];
          body += escapeMember(escaped);
          prev = escaped;
        } else if (char === "-" && prev && index + 1 < length && pattern[index + 1] !== "]") {
          index++;
          let to = pattern[index];
          if (to === ESCAPE) {
            to = pattern[index += 1];
          }
          if (prev <= to) {
            body += `-${escapeMember(to)}`;
          }
          prev = EMPTY;
        } else if (char === "[" && pattern[index + 1] === ":") {
          const nameStart = index + 2;
          let end = nameStart;
          while (end < length && pattern[end] !== "]") {
            end++;
          }
          if (end === length) {
            return null;
          }
          if (end > nameStart && pattern[end - 1] === ":") {
            const name = pattern.slice(nameStart, end - 1);
            if (!Object.prototype.hasOwnProperty.call(POSIX_CLASSES, name)) {
              return null;
            }
            body += POSIX_CLASSES[name];
            prev = EMPTY;
            index = end;
          } else {
            body += escapeMember("[");
            prev = "[";
            index = nameStart - 2;
          }
        } else {
          body += escapeMember(char);
          prev = char;
        }
        index++;
        if (pattern[index] === "]") {
          return {
            end: index,
            source: classSource(negated, body)
          };
        }
      }
    };
    var NEVER_MATCH = "[]";
    var PLACEHOLDER = "\0";
    var REGEX_RESTORE_PLACEHOLDER = new RegExp(
      `${PLACEHOLDER}(\\d+)${PLACEHOLDER}`,
      "g"
    );
    var TRAILING_WILDCARD = "\uE000";
    var TRAILING_DOUBLESTAR = "\uE001";
    var isReserved = (char) => char === PLACEHOLDER || char === TRAILING_WILDCARD || char === TRAILING_DOUBLESTAR;
    var extractBrackets = (pattern) => {
      const sources = [];
      const hold = (source) => `${PLACEHOLDER}${sources.push(source) - 1}${PLACEHOLDER}`;
      const { length } = pattern;
      let out = EMPTY;
      let index = 0;
      while (index < length) {
        const char = pattern[index];
        if (char === ESCAPE) {
          const escaped = pattern[index + 1];
          if (escaped === SLASH && index + 2 === length) {
            out += hold(NEVER_MATCH);
          } else if (escaped === "*" || escaped === "[" || escaped === SPACE2) {
            out += pattern.slice(index, index + 2);
          } else {
            out += hold(
              REGEX_LITERAL_SPECIAL.test(escaped) ? ESCAPE + escaped : isReserved(escaped) ? `[${escaped}]` : escaped
            );
          }
          index += 2;
        } else if (isReserved(char)) {
          out += hold(`[${char}]`);
          index++;
        } else if (char === "[") {
          const scanned = scanBracket(pattern, index);
          if (scanned === null) {
            out += hold(NEVER_MATCH);
            index = length;
          } else {
            out += hold(scanned.source);
            index = scanned.end + 1;
          }
        } else {
          out += char;
          index++;
        }
      }
      return {
        source: out,
        sources
      };
    };
    var DIRECT = null;
    var REGEX_INNER_SLASH = /\/(?!$)/;
    var WILDCARD = "[^\\/]*";
    var REPLACERS = [
      // Replace (\ ) with ' '
      // Only a space: an escaped tab or other whitespace is already a literal by
      //   the time it reaches here, and a bare tab must be left as one, not turned
      //   into a space.
      // (\ ) -> ' '
      // (\\ ) -> '\\ '
      // (\\\ ) -> '\\ '
      [
        // A run of backslashes is taken whole, from its first one, so no match
        //   ever starts again inside it -- `(\\+?) ` did, which made a long run
        //   quadratic.
        /(\\+)( ?)/g,
        (_2, run2, space) => space ? run2.slice(0, run2.length - run2.length % 2) + SPACE2 : run2,
        ESCAPE + SPACE2
      ],
      // git's wildmatch() reads a run of two or more asterisks as one globstar
      //   whenever the run fills a path segment: it starts the pattern or follows
      //   a `/`, and it ends the pattern or comes before a `/`. A run of two is
      //   already `**`; a longer one is folded into `**` here, so the steps
      //   below only ever have to know `**`.
      // `***/foo` -> `**/foo`, `a/***/b` -> `a/**/b`, `a/***` -> `a/**`
      // git also takes a run beside a literal prefix (`a***/b`) or beside an
      //   escaped slash (`***\/b`) as a globstar, and this does not; the README
      //   lists both, under "A run of asterisks".
      [
        /(^|\/)\*{3,}(?=\/|$)/g,
        (_2, start) => `${start}**`,
        "*"
      ],
      // Escape metacharacters
      // which is written down by users but means special for regular expressions.
      // > There are 12 characters with special meanings:
      // > - the backslash \,
      // > - the caret ^,
      // > - the dollar sign $,
      // > - the period or dot .,
      // > - the vertical bar or pipe symbol |,
      // > - the question mark ?,
      // > - the asterisk or star *,
      // > - the plus sign +,
      // > - the opening parenthesis (,
      // > - the closing parenthesis ),
      // > - and the opening square bracket [,
      // > - the opening curly brace {,
      // > These special characters are often called "metacharacters".
      [
        /[\\$.|*+(){^]/g,
        (match) => `\\${match}`
      ],
      [
        // > a question mark (?) matches a single character
        /(?!\\)\?/g,
        () => "[^/]",
        "?"
      ],
      // leading slash
      [
        // > A leading slash matches the beginning of the pathname.
        // > For example, "/*.c" matches "cat-file.c" but not "mozilla-sha1/sha1.c".
        // A leading slash matches the beginning of the pathname
        /^\//,
        () => "^",
        SLASH
      ],
      // replace special metacharacter slash after the leading slash
      [
        /\//g,
        () => "\\/",
        SLASH
      ],
      [
        // > A leading "**" followed by a slash means match in all directories.
        // > For example, "**/foo" matches file or directory "foo" anywhere,
        // > the same as pattern "foo".
        // > "**/foo/bar" matches file or directory "bar" anywhere that is directly
        // >   under directory "foo".
        // Notice that the '*'s have been replaced as '\\*'
        /^\^*(?:\\\*\\\*\\\/)+/,
        // '**/foo' <-> 'foo'
        () => "(?:^|\\/)",
        "*"
      ],
      // starting
      [
        // there will be no leading '/'
        //   (which has been replaced by section "leading slash")
        // If starts with '**', adding a '^' to the regular expression also works
        DIRECT,
        (source, pattern) => {
          if (!source || source[0] === "^" || source[0] === "(") {
            return source;
          }
          const anchor = !REGEX_INNER_SLASH.test(pattern) ? "(?:^|\\/)" : "^";
          return anchor + source;
        }
      ],
      // two globstars
      [
        // Use lookahead assertions so that we could match more than one `'/**'`
        /\\\/\\\*\\\*(?=\\\/|$)/g,
        // Zero, one or several directories
        // should not use '*', or it will be replaced by the next replacer
        // Check if it is not the last `'/**'`
        (_2, index, str) => index + 6 < str.length ? str.slice(index + 6) === "\\/" ? "(?:\\/[^\\/]+)+" : "(?:\\/[^\\/]+)*" : `\\/${TRAILING_DOUBLESTAR}`,
        "*"
      ],
      // normal intermediate wildcards
      [
        // Never replace escaped '*'
        // ignore rule '\*' will match the path '*'
        // 'abc.*/' -> go
        // 'abc.*'  -> skip this rule,
        //    coz trailing single wildcard will be handed by [trailing wildcard]
        /(^|[^\\])(?:\\\*)+(?!$)/g,
        // '*.js' matches '.js'
        // '*.js' doesn't match 'abc'
        // 1. An asterisk "*" matches anything except a slash.
        // 2. Other consecutive asterisks are considered regular asterisks
        //    and collapse into one non-slash wildcard run.
        (_2, p1) => p1 + WILDCARD,
        "*"
      ],
      // trailing wildcard, held apart from a literal star
      [
        // The step above leaves a trailing `*` alone, so a single `\*` is all that
        //   can be left at the end here, and what stands in front of it says which
        //   kind it is. A wildcard arrives as the escaper wrote it, `\*` with
        //   nothing before it; a literal arrives as the user's own escape, which
        //   the escaper doubled, and then the star's own -- `\\` and then `\*`.
        //   There is no third case: every backslash still reaching the chain is
        //   one `\*`, `\[` or `\ ` carries itself, and each is followed by its
        //   own character, so a longer run can never form. This runs while the
        //   two are still distinct, before the unescape steps below collapse the
        //   literal onto the very `\*` a wildcard leaves behind.
        /(^|[^\\])((?:\\\\)*)\\\*$/,
        (match, p1, p2) => p2 === EMPTY ? p1 + TRAILING_WILDCARD : match,
        "*"
      ],
      [
        // unescape, revert step 3 except for back slash
        // For example, if a user escape a '\\*',
        // after step 3, the result will be '\\\\\\*'
        /\\\\\\(?=[$.|*+(){^])/g,
        () => ESCAPE,
        ESCAPE + ESCAPE
      ],
      [
        // '\\\\' -> '\\'
        /\\\\/g,
        () => ESCAPE,
        ESCAPE + ESCAPE
      ],
      [
        // Every real bracket expression -- POSIX classes included -- has already
        //   been held aside by `extractBrackets`, so the only `[` left in the
        //   pattern is an escaped, literal one.
        // A backslash could only stand at the end of the range if it quoted the
        //   `]`, and `\]` is held aside long before this.
        /\\\[([^\]/]*?)($|\])/g,
        // '\\[bar]' -> '\\\\[bar]'
        (match, range, close) => `\\[${range}${close}`,
        "["
      ],
      // ending
      [
        // 'js' will not match 'js.'
        // 'ab' will not match 'abc'
        DIRECT,
        // WTF!
        // https://git-scm.com/docs/gitignore
        // changes in [2.22.1](https://git-scm.com/docs/gitignore/2.22.1)
        // which re-fixes #24, #38
        // > If there is a separator at the end of the pattern then the pattern
        // > will only match directories, otherwise the pattern can match both
        // > files and directories.
        // 'js*' will not match 'a.js'
        // 'js/' will not match 'a.js'
        // 'js' will match 'a.js' and 'a.js/'
        (source) => {
          const last = source[source.length - 1];
          if (!last || last === TRAILING_WILDCARD || last === TRAILING_DOUBLESTAR) {
            return source;
          }
          return last === SLASH ? `${source}$` : `${source}(?=$|\\/$)`;
        }
      ]
    ];
    var REGEX_REPLACE_TRAILING_WILDCARD = /(^|\\\/)?\uE000$/;
    var MODE_IGNORE = "regex";
    var MODE_CHECK_IGNORE = "checkRegex";
    var UNDERSCORE = "_";
    var replaceTrailingWildcard = (_2, p1) => {
      const prefix = p1 ? `${p1}[^/]+` : "[^/]*";
      return `${prefix}(?=$|\\/$)`;
    };
    var REGEX_REPLACE_TRAILING_DOUBLESTAR = /\uE001$/;
    var replaceTrailingDoublestar = () => "[\\s\\S]";
    var separatorAfter = (run2, at2) => {
      let separator = EMPTY;
      for (let index = at2 + 1; index < run2.length && !run2[index].wildcard; index++) {
        separator += run2[index].single;
      }
      return separator;
    };
    var pinWildcards = (source) => {
      if (source.indexOf(WILDCARD) < 0) {
        return source;
      }
      const tokens2 = [];
      const { length } = source;
      let index = 0;
      while (index < length) {
        const char = source[index];
        if (source.startsWith(WILDCARD, index)) {
          tokens2.push({ wildcard: true });
          index += WILDCARD.length;
        } else if (char === "[") {
          let end = index + 1;
          if (source[end] === "^") {
            end++;
          }
          if (source[end] === "]") {
            end++;
          }
          while (end < length && source[end] !== "]") {
            end += source[end] === ESCAPE ? 2 : 1;
          }
          end++;
          tokens2.push({ single: source.slice(index, end) });
          index = end;
        } else if (char === ESCAPE) {
          tokens2.push({ single: source.slice(index, index + 2) });
          index += 2;
        } else if (char === "(") {
          let depth = 0;
          let end = index;
          do {
            if (source[end] === ESCAPE) {
              end++;
            } else if (source[end] === "(") {
              depth++;
            } else if (source[end] === ")") {
              depth--;
            }
            end++;
          } while (end < length && depth > 0);
          if ("*+?".indexOf(source[end]) >= 0) {
            end++;
          }
          tokens2.push({ boundary: source.slice(index, end) });
          index = end;
        } else if (char === "^" || char === "$") {
          tokens2.push({ boundary: char });
          index++;
        } else {
          tokens2.push({ single: char });
          index++;
        }
      }
      let out = EMPTY;
      let run2 = [];
      const flush = () => {
        let lastWildcard;
        run2.forEach((token, at2) => {
          if (token.wildcard) {
            lastWildcard = at2;
          }
        });
        run2.forEach((token, at2) => {
          if (!token.wildcard) {
            out += token.single;
            return;
          }
          out += at2 === lastWildcard ? WILDCARD : `(?:(?!${separatorAfter(run2, at2)})[^\\/])*`;
        });
        run2 = [];
      };
      tokens2.forEach((token) => {
        if (token.boundary === void 0) {
          run2.push(token);
          return;
        }
        flush();
        out += token.boundary;
      });
      flush();
      return out;
    };
    var makeRegexPrefix = (pattern) => {
      if (REGEX_ANCHORED_GLOBSTAR.test(pattern)) {
        pattern = "**";
      }
      const { source, sources } = extractBrackets(pattern);
      const replaced = REPLACERS.reduce(
        // A pass whose matcher finds nothing hands back the very string it was
        //   given, so asking first costs a search and saves a rewrite. Ten of the
        //   fifteen passes never fire for a typical .gitignore line, and between
        //   them they were 45% of this chain.
        (prev, [matcher, replacer, required]) => {
          if (matcher === DIRECT) {
            return replacer(prev, pattern);
          }
          if (required !== UNDEFINED && prev.indexOf(required) < 0) {
            return prev;
          }
          return matcher.test(prev) ? prev.replace(matcher, replacer.bind(pattern)) : prev;
        },
        source
      );
      return sources.length ? replaced.replace(
        REGEX_RESTORE_PLACEHOLDER,
        (match, index) => sources[index]
      ) : replaced;
    };
    var checkSourceOf = (body, prefix) => {
      if (body[body.length - 1] === SLASH) {
        prefix = makeRegexPrefix(body.slice(0, -1));
      }
      const head = prefix.slice(0, -1);
      const last = prefix[prefix.length - 1];
      return last === TRAILING_WILDCARD ? `${head}$` : last === TRAILING_DOUBLESTAR ? head : NEVER_MATCH;
    };
    var matchesBasename = (body) => {
      const index = body.indexOf(SLASH);
      return index < 0 || index === body.length - 1;
    };
    var basenameOf = (path) => {
      const end = path.length - 1;
      const index = path.lastIndexOf(
        SLASH,
        path[end] === SLASH ? end - 1 : end
      );
      return index < 0 ? path : path.slice(index + 1);
    };
    var parentOf = (path) => {
      if (path.charCodeAt(0) === SLASH_CODE || path.indexOf(DOUBLE_SLASH) >= 0) {
        const slices = path.split(SLASH).filter(Boolean);
        slices.pop();
        return slices.length ? slices.join(SLASH) + SLASH : EMPTY;
      }
      const end = path.length - 1;
      const cut = path.lastIndexOf(
        SLASH,
        path.charCodeAt(end) === SLASH_CODE ? end - 1 : end
      );
      return cut < 0 ? EMPTY : path.slice(0, cut + 1);
    };
    var isString = (subject) => typeof subject === "string";
    var checkPattern = (pattern) => pattern && isString(pattern);
    var splitPattern = (pattern) => (pattern[pattern.length - 1] === "\r" ? pattern.slice(0, -1) : pattern).split(REGEX_SPLITALL_CRLF).filter(Boolean);
    var IgnoreRule = class {
      constructor(pattern, mark, body, ignoreCase, negative, prefix) {
        this.pattern = pattern;
        this.mark = mark;
        this.negative = negative;
        define(this, "body", body);
        define(this, "ignoreCase", ignoreCase);
        define(this, "regexPrefix", prefix);
      }
      // Worked out on first use and kept behind an own property, the way `regex`
      //   caches itself in `_regex`. Deciding it in the constructor instead would
      //   add a fourth `defineProperty` to every rule ever built, which cost 4% of
      //   every compile -- including the compiles of rules that are never matched
      //   against anything.
      get _basenameOnly() {
        return define(this, "_basenameOnly", matchesBasename(this.body));
      }
      get regex() {
        const key = UNDERSCORE + MODE_IGNORE;
        if (this[key]) {
          return this[key];
        }
        return this._make(MODE_IGNORE, key);
      }
      get checkRegex() {
        const key = UNDERSCORE + MODE_CHECK_IGNORE;
        if (this[key]) {
          return this[key];
        }
        return this._make(MODE_CHECK_IGNORE, key);
      }
      _make(mode, key) {
        const str = pinWildcards(
          mode === MODE_IGNORE ? this.regexPrefix.replace(REGEX_REPLACE_TRAILING_WILDCARD, replaceTrailingWildcard).replace(REGEX_REPLACE_TRAILING_DOUBLESTAR, replaceTrailingDoublestar) : checkSourceOf(this.body, this.regexPrefix)
        );
        const regex = this.ignoreCase ? new RegExp(str, "i") : new RegExp(str);
        return define(this, key, regex);
      }
    };
    var hasTrailingBackslash = (str) => {
      let count2 = 0;
      while (str[str.length - count2 - 1] === ESCAPE) {
        count2++;
      }
      return count2 % 2 === 1;
    };
    var trimEnd = (body, stripLineEnd) => {
      let lineEnd = body.length;
      let end;
      for (; ; ) {
        if (stripLineEnd && body[lineEnd - 1] === "\r") {
          lineEnd--;
        }
        end = lineEnd;
        while (body[end - 1] === SPACE2) {
          end--;
        }
        if (!stripLineEnd || body[end - 1] !== "\n") {
          break;
        }
        lineEnd = end - 1;
      }
      if (end === lineEnd) {
        return body.slice(0, lineEnd);
      }
      let backslashes2 = 0;
      while (body[end - backslashes2 - 1] === ESCAPE) {
        backslashes2++;
      }
      return backslashes2 % 2 ? body.slice(0, end - 1) + SPACE2 : body.slice(0, end);
    };
    var createRule = (pattern, mark, ignoreCase, stripLineEnd, stripBOM) => {
      let body = stripBOM && pattern[0] === BOM2 ? pattern.slice(1) : pattern;
      if (body[0] === "#") {
        return;
      }
      let negative = false;
      if (body[0] === "!") {
        negative = true;
        body = body.slice(1);
      }
      const last = body[body.length - 1];
      if (last === SPACE2 || stripLineEnd && (last === "\r" || last === "\n")) {
        body = trimEnd(body, stripLineEnd);
      }
      if (!body || hasTrailingBackslash(body)) {
        return;
      }
      body = body.replace(REGEX_REPLACE_LEADING_EXCAPED_EXCLAMATION, "!").replace(REGEX_REPLACE_LEADING_EXCAPED_HASH, "#");
      const regexPrefix = makeRegexPrefix(body);
      return new IgnoreRule(
        pattern,
        mark,
        body,
        ignoreCase,
        negative,
        regexPrefix
      );
    };
    var RuleManager = class {
      constructor(ignoreCase) {
        this._ignoreCase = ignoreCase;
        this._rules = [];
        this._basenameCount = 0;
      }
      _add(pattern, index) {
        if (pattern && pattern[KEY_IGNORE]) {
          this._rules = this._rules.concat(pattern._rules._rules);
          this._basenameCount += pattern._rules._basenameCount;
          this._added = true;
          return;
        }
        const isStr = isString(pattern);
        const raw = isStr ? pattern : pattern.pattern;
        const rule = checkPattern(raw) && createRule(
          raw,
          isStr ? UNDEFINED : pattern.mark,
          this._ignoreCase,
          !this._split,
          this._stripBOM && !index
        );
        if (rule) {
          this._added = true;
          this._rules.push(rule);
          if (matchesBasename(rule.body)) {
            this._basenameCount++;
          }
        }
      }
      // @param {Array<string> | string | Ignore} pattern
      add(pattern) {
        this._added = false;
        this._split = isString(pattern);
        this._stripBOM = !this._split || pattern[0] === BOM2;
        makeArray(
          this._split ? splitPattern(pattern) : pattern
        ).forEach(this._add, this);
        if (this._added) {
          this._literalRules = UNDEFINED;
        }
        return this._added;
      }
      // Match the literal 'abc/' for `checkIgnore`, last rule wins. Only a rule
      //   ending in a wildcard can match it (see `checkSourceOf`), so the rest
      //   are left out once, rather than tested or compiled for every path.
      testLiteral(path) {
        const rules3 = this._literalRules || (this._literalRules = this._rules.filter(
          ({ body }) => body[body.length - (body[body.length - 1] === SLASH ? 2 : 1)] === "*"
        ));
        let ignored = false;
        let unignored = false;
        let matchedRule;
        for (let index = rules3.length - 1; index >= 0; index--) {
          const rule = rules3[index];
          if (rule.checkRegex.test(path)) {
            ignored = !rule.negative;
            unignored = rule.negative;
            matchedRule = rule.negative ? UNDEFINED : rule;
            break;
          }
        }
        const ret = {
          ignored,
          unignored
        };
        if (matchedRule) {
          ret.rule = matchedRule;
        }
        return ret;
      }
      // Test one single path without recursively checking parent directories
      //
      // - mode `string` either `MODE_IGNORE` or `MODE_CHECK_IGNORE`
      // @returns {TestResult}
      test(path, mode) {
        const rules3 = this._rules;
        const { length } = rules3;
        const shortcut = this._basenameCount * 2 >= length;
        const basename2 = shortcut ? basenameOf(path) : path;
        for (let index = length - 1; index >= 0; index--) {
          const rule = rules3[index];
          if (rule[mode].test(
            shortcut && rule._basenameOnly ? basename2 : path
          )) {
            const { negative } = rule;
            const ret = {
              ignored: !negative,
              unignored: negative
            };
            if (!negative) {
              ret.rule = rule;
            }
            return ret;
          }
        }
        return {
          ignored: false,
          unignored: false
        };
      }
    };
    var throwError = (message, Ctor) => {
      throw new Ctor(message);
    };
    var checkPath = (path, originalPath, doThrow) => {
      if (!isString(path)) {
        return doThrow(
          `path must be a string, but got \`${originalPath}\``,
          TypeError
        );
      }
      if (!path) {
        return doThrow(`path must not be empty`, TypeError);
      }
      if (checkPath.isNotRelative(path)) {
        const r = "`path.relative()`d";
        return doThrow(
          `path should be a ${r} string, but got "${originalPath}"`,
          RangeError
        );
      }
      return true;
    };
    var isNotRelative = (path) => {
      const first = path.charCodeAt(0);
      if (first === SLASH_CODE) {
        return true;
      }
      if (first !== DOT_CODE) {
        return false;
      }
      if (path.length === 1) {
        return true;
      }
      const second = path.charCodeAt(1);
      if (second === SLASH_CODE) {
        return true;
      }
      if (second !== DOT_CODE) {
        return false;
      }
      return path.length === 2 || path.charCodeAt(2) === SLASH_CODE;
    };
    checkPath.isNotRelative = isNotRelative;
    checkPath.convert = (p) => p;
    var convertPath = (target) => isString(target) && checkPath.convert(target);
    var Ignore = class {
      constructor({
        ignorecase = true,
        ignoreCase = ignorecase,
        allowRelativePaths = false
      } = {}) {
        define(this, KEY_IGNORE, true);
        this._rules = new RuleManager(ignoreCase);
        this._strictPathCheck = !allowRelativePaths;
        this._initCache();
      }
      _initCache() {
        this._ignoreCache = /* @__PURE__ */ Object.create(null);
        this._testCache = /* @__PURE__ */ Object.create(null);
      }
      add(pattern) {
        if (this._rules.add(pattern)) {
          this._initCache();
        }
        return this;
      }
      // legacy
      addPattern(pattern) {
        return this.add(pattern);
      }
      // @returns {TestResult}
      _test(originalPath, cache, path) {
        checkPath(
          path,
          originalPath,
          this._strictPathCheck ? throwError : RETURN_FALSE
        );
        return path ? this._t(path, cache) : {
          ignored: false,
          unignored: false
        };
      }
      checkIgnore(target) {
        const path = convertPath(target);
        if (!path || path.charCodeAt(path.length - 1) !== SLASH_CODE) {
          return this._test(target, this._testCache, path);
        }
        const dir = this._t(path, this._testCache);
        if (dir.ignored) {
          return dir;
        }
        const literal = this._rules.testLiteral(path);
        return literal.ignored || literal.unignored ? literal : dir;
      }
      _t(path, cache) {
        const cached = cache[path];
        if (cached) {
          return cached;
        }
        const parentPath = parentOf(path);
        const parent2 = parentPath ? this._t(parentPath, cache) : UNDEFINED;
        return cache[path] = parent2 && parent2.ignored ? parent2 : this._rules.test(path, MODE_IGNORE);
      }
      ignores(path) {
        return this._test(path, this._ignoreCache, convertPath(path)).ignored;
      }
      createFilter() {
        return (path) => !this.ignores(path);
      }
      filter(paths) {
        return makeArray(paths).filter(this.createFilter());
      }
      // @returns {TestResult}
      test(path) {
        return this._test(path, this._testCache, convertPath(path));
      }
    };
    var factory = (options) => new Ignore(options);
    var isPathValid = (path) => checkPath(convertPath(path), path, RETURN_FALSE);
    var setupWindows = () => {
      const makePosix = (str) => /^\\\\\?\\/.test(str) || /["<>|\u0000-\u001F]+/u.test(str) ? str : str.replace(/\\/g, "/");
      checkPath.convert = makePosix;
      const REGEX_TEST_WINDOWS_PATH_ABSOLUTE = /^[a-z]:\//i;
      checkPath.isNotRelative = (path) => REGEX_TEST_WINDOWS_PATH_ABSOLUTE.test(path) || isNotRelative(path);
    };
    if (
      // Detect `process` so that it can run in browsers.
      typeof process !== "undefined" && process.platform === "win32"
    ) {
      setupWindows();
    }
    module.exports = factory;
    factory.default = factory;
    module.exports.isPathValid = isPathValid;
    define(module.exports, /* @__PURE__ */ Symbol.for("setupWindows"), setupWindows);
  }
});

// node_modules/picomatch/lib/constants.js
var require_constants = __commonJS({
  "node_modules/picomatch/lib/constants.js"(exports, module) {
    "use strict";
    var WIN_SLASH = "\\\\/";
    var WIN_NO_SLASH = `[^${WIN_SLASH}]`;
    var DEFAULT_MAX_EXTGLOB_RECURSION = 0;
    var DOT_LITERAL = "\\.";
    var PLUS_LITERAL = "\\+";
    var QMARK_LITERAL = "\\?";
    var SLASH_LITERAL = "\\/";
    var ONE_CHAR = "(?=.)";
    var QMARK = "[^/]";
    var END_ANCHOR = `(?:${SLASH_LITERAL}|$)`;
    var START_ANCHOR = `(?:^|${SLASH_LITERAL})`;
    var DOTS_SLASH = `${DOT_LITERAL}{1,2}${END_ANCHOR}`;
    var NO_DOT = `(?!${DOT_LITERAL})`;
    var NO_DOTS = `(?!${START_ANCHOR}${DOTS_SLASH})`;
    var NO_DOT_SLASH = `(?!${DOT_LITERAL}{0,1}${END_ANCHOR})`;
    var NO_DOTS_SLASH = `(?!${DOTS_SLASH})`;
    var QMARK_NO_DOT = `[^.${SLASH_LITERAL}]`;
    var STAR = `${QMARK}*?`;
    var SEP = "/";
    var POSIX_CHARS = {
      DOT_LITERAL,
      PLUS_LITERAL,
      QMARK_LITERAL,
      SLASH_LITERAL,
      ONE_CHAR,
      QMARK,
      END_ANCHOR,
      DOTS_SLASH,
      NO_DOT,
      NO_DOTS,
      NO_DOT_SLASH,
      NO_DOTS_SLASH,
      QMARK_NO_DOT,
      STAR,
      START_ANCHOR,
      SEP
    };
    var WINDOWS_CHARS = {
      ...POSIX_CHARS,
      SLASH_LITERAL: `[${WIN_SLASH}]`,
      QMARK: WIN_NO_SLASH,
      STAR: `${WIN_NO_SLASH}*?`,
      DOTS_SLASH: `${DOT_LITERAL}{1,2}(?:[${WIN_SLASH}]|$)`,
      NO_DOT: `(?!${DOT_LITERAL})`,
      NO_DOTS: `(?!(?:^|[${WIN_SLASH}])${DOT_LITERAL}{1,2}(?:[${WIN_SLASH}]|$))`,
      NO_DOT_SLASH: `(?!${DOT_LITERAL}{0,1}(?:[${WIN_SLASH}]|$))`,
      NO_DOTS_SLASH: `(?!${DOT_LITERAL}{1,2}(?:[${WIN_SLASH}]|$))`,
      QMARK_NO_DOT: `[^.${WIN_SLASH}]`,
      START_ANCHOR: `(?:^|[${WIN_SLASH}])`,
      END_ANCHOR: `(?:[${WIN_SLASH}]|$)`,
      SEP: "\\"
    };
    var POSIX_REGEX_SOURCE = {
      __proto__: null,
      alnum: "a-zA-Z0-9",
      alpha: "a-zA-Z",
      ascii: "\\x00-\\x7F",
      blank: " \\t",
      cntrl: "\\x00-\\x1F\\x7F",
      digit: "0-9",
      graph: "\\x21-\\x7E",
      lower: "a-z",
      print: "\\x20-\\x7E ",
      punct: "\\-!\"#$%&'()\\*+,./:;<=>?@[\\]^_`{|}~",
      space: " \\t\\r\\n\\v\\f",
      upper: "A-Z",
      word: "A-Za-z0-9_",
      xdigit: "A-Fa-f0-9"
    };
    module.exports = {
      DEFAULT_MAX_EXTGLOB_RECURSION,
      MAX_LENGTH: 1024 * 64,
      POSIX_REGEX_SOURCE,
      // regular expressions
      REGEX_BACKSLASH: /\\(?![*+?^${}(|)[\]])/g,
      REGEX_NON_SPECIAL_CHARS: /^[^@![\].,$*+?^{}()|\\/]+/,
      REGEX_SPECIAL_CHARS: /[-*+?.^${}(|)[\]]/,
      REGEX_SPECIAL_CHARS_BACKREF: /(\\?)((\W)(\3*))/g,
      REGEX_SPECIAL_CHARS_GLOBAL: /([-*+?.^${}(|)[\]])/g,
      REGEX_REMOVE_BACKSLASH: /(?:\[.*?[^\\]\]|\\(?=.))/g,
      // Replace globs with equivalent patterns to reduce parsing time.
      REPLACEMENTS: {
        __proto__: null,
        "***": "*",
        "**/**": "**",
        "**/**/**": "**"
      },
      // Digits
      CHAR_0: 48,
      /* 0 */
      CHAR_9: 57,
      /* 9 */
      // Alphabet chars.
      CHAR_UPPERCASE_A: 65,
      /* A */
      CHAR_LOWERCASE_A: 97,
      /* a */
      CHAR_UPPERCASE_Z: 90,
      /* Z */
      CHAR_LOWERCASE_Z: 122,
      /* z */
      CHAR_LEFT_PARENTHESES: 40,
      /* ( */
      CHAR_RIGHT_PARENTHESES: 41,
      /* ) */
      CHAR_ASTERISK: 42,
      /* * */
      // Non-alphabetic chars.
      CHAR_AMPERSAND: 38,
      /* & */
      CHAR_AT: 64,
      /* @ */
      CHAR_BACKWARD_SLASH: 92,
      /* \ */
      CHAR_CARRIAGE_RETURN: 13,
      /* \r */
      CHAR_CIRCUMFLEX_ACCENT: 94,
      /* ^ */
      CHAR_COLON: 58,
      /* : */
      CHAR_COMMA: 44,
      /* , */
      CHAR_DOT: 46,
      /* . */
      CHAR_DOUBLE_QUOTE: 34,
      /* " */
      CHAR_EQUAL: 61,
      /* = */
      CHAR_EXCLAMATION_MARK: 33,
      /* ! */
      CHAR_FORM_FEED: 12,
      /* \f */
      CHAR_FORWARD_SLASH: 47,
      /* / */
      CHAR_GRAVE_ACCENT: 96,
      /* ` */
      CHAR_HASH: 35,
      /* # */
      CHAR_HYPHEN_MINUS: 45,
      /* - */
      CHAR_LEFT_ANGLE_BRACKET: 60,
      /* < */
      CHAR_LEFT_CURLY_BRACE: 123,
      /* { */
      CHAR_LEFT_SQUARE_BRACKET: 91,
      /* [ */
      CHAR_LINE_FEED: 10,
      /* \n */
      CHAR_NO_BREAK_SPACE: 160,
      /* \u00A0 */
      CHAR_PERCENT: 37,
      /* % */
      CHAR_PLUS: 43,
      /* + */
      CHAR_QUESTION_MARK: 63,
      /* ? */
      CHAR_RIGHT_ANGLE_BRACKET: 62,
      /* > */
      CHAR_RIGHT_CURLY_BRACE: 125,
      /* } */
      CHAR_RIGHT_SQUARE_BRACKET: 93,
      /* ] */
      CHAR_SEMICOLON: 59,
      /* ; */
      CHAR_SINGLE_QUOTE: 39,
      /* ' */
      CHAR_SPACE: 32,
      /*   */
      CHAR_TAB: 9,
      /* \t */
      CHAR_UNDERSCORE: 95,
      /* _ */
      CHAR_VERTICAL_LINE: 124,
      /* | */
      CHAR_ZERO_WIDTH_NOBREAK_SPACE: 65279,
      /* \uFEFF */
      /**
       * Create EXTGLOB_CHARS
       */
      extglobChars(chars) {
        return {
          "!": { type: "negate", open: "(?:(?!(?:", close: `))${chars.STAR})` },
          "?": { type: "qmark", open: "(?:", close: ")?" },
          "+": { type: "plus", open: "(?:", close: ")+" },
          "*": { type: "star", open: "(?:", close: ")*" },
          "@": { type: "at", open: "(?:", close: ")" }
        };
      },
      /**
       * Create GLOB_CHARS
       */
      globChars(win32) {
        return win32 === true ? WINDOWS_CHARS : POSIX_CHARS;
      }
    };
  }
});

// node_modules/picomatch/lib/utils.js
var require_utils = __commonJS({
  "node_modules/picomatch/lib/utils.js"(exports) {
    "use strict";
    var {
      REGEX_BACKSLASH,
      REGEX_REMOVE_BACKSLASH,
      REGEX_SPECIAL_CHARS,
      REGEX_SPECIAL_CHARS_GLOBAL
    } = require_constants();
    exports.isObject = (val) => val !== null && typeof val === "object" && !Array.isArray(val);
    exports.hasRegexChars = (str) => REGEX_SPECIAL_CHARS.test(str);
    exports.isRegexChar = (str) => str.length === 1 && exports.hasRegexChars(str);
    exports.escapeRegex = (str) => str.replace(REGEX_SPECIAL_CHARS_GLOBAL, "\\$1");
    exports.toPosixSlashes = (str) => str.replace(REGEX_BACKSLASH, "/");
    exports.isWindows = () => {
      if (typeof navigator !== "undefined" && navigator.platform) {
        const platform = navigator.platform.toLowerCase();
        return platform === "win32" || platform === "windows";
      }
      if (typeof process !== "undefined" && process.platform) {
        return process.platform === "win32";
      }
      return false;
    };
    exports.removeBackslashes = (str) => {
      return str.replace(REGEX_REMOVE_BACKSLASH, (match) => {
        return match === "\\" ? "" : match;
      });
    };
    exports.escapeLast = (input, char, lastIdx) => {
      const idx = input.lastIndexOf(char, lastIdx);
      if (idx === -1) return input;
      if (input[idx - 1] === "\\") return exports.escapeLast(input, char, idx - 1);
      return `${input.slice(0, idx)}\\${input.slice(idx)}`;
    };
    exports.removePrefix = (input, state = {}) => {
      let output = input;
      if (output.startsWith("./")) {
        output = output.slice(2);
        state.prefix = "./";
      }
      return output;
    };
    exports.wrapOutput = (input, state = {}, options = {}) => {
      const prepend = options.contains ? "" : "^";
      const append = options.contains ? "" : "$";
      let output = `${prepend}(?:${input})${append}`;
      if (state.negated === true) {
        output = `(?:^(?!${output}).*$)`;
      }
      return output;
    };
    exports.basename = (path, { windows } = {}) => {
      const segs = path.split(windows ? /[\\/]/ : "/");
      const last = segs[segs.length - 1];
      if (last === "") {
        return segs[segs.length - 2];
      }
      return last;
    };
  }
});

// node_modules/picomatch/lib/scan.js
var require_scan = __commonJS({
  "node_modules/picomatch/lib/scan.js"(exports, module) {
    "use strict";
    var utils = require_utils();
    var {
      CHAR_ASTERISK,
      /* * */
      CHAR_AT,
      /* @ */
      CHAR_BACKWARD_SLASH,
      /* \ */
      CHAR_COMMA,
      /* , */
      CHAR_DOT,
      /* . */
      CHAR_EXCLAMATION_MARK,
      /* ! */
      CHAR_FORWARD_SLASH,
      /* / */
      CHAR_LEFT_CURLY_BRACE,
      /* { */
      CHAR_LEFT_PARENTHESES,
      /* ( */
      CHAR_LEFT_SQUARE_BRACKET,
      /* [ */
      CHAR_PLUS,
      /* + */
      CHAR_QUESTION_MARK,
      /* ? */
      CHAR_RIGHT_CURLY_BRACE,
      /* } */
      CHAR_RIGHT_PARENTHESES,
      /* ) */
      CHAR_RIGHT_SQUARE_BRACKET
      /* ] */
    } = require_constants();
    var isPathSeparator = (code) => {
      return code === CHAR_FORWARD_SLASH || code === CHAR_BACKWARD_SLASH;
    };
    var depth = (token) => {
      if (token.isPrefix !== true) {
        token.depth = token.isGlobstar ? Infinity : 1;
      }
    };
    var scan = (input, options) => {
      const opts = options || {};
      const length = input.length - 1;
      const scanToEnd = opts.parts === true || opts.tokens === true || opts.scanToEnd === true;
      const slashes = [];
      const tokens2 = [];
      const parts = [];
      let str = input;
      let index = -1;
      let start = 0;
      let lastIndex = 0;
      let isBrace = false;
      let isBracket = false;
      let isGlob = false;
      let isExtglob = false;
      let isGlobstar2 = false;
      let braceEscaped = false;
      let backslashes2 = false;
      let negated = false;
      let negatedExtglob = false;
      let finished = false;
      let braces = 0;
      let prev;
      let code;
      let token = { value: "", depth: 0, isGlob: false };
      const eos = () => index >= length;
      const peek = () => str.charCodeAt(index + 1);
      const advance = () => {
        prev = code;
        return str.charCodeAt(++index);
      };
      while (index < length) {
        code = advance();
        let next;
        if (code === CHAR_BACKWARD_SLASH) {
          backslashes2 = token.backslashes = true;
          code = advance();
          if (code === CHAR_LEFT_CURLY_BRACE) {
            braceEscaped = true;
          }
          continue;
        }
        if (braceEscaped === true || code === CHAR_LEFT_CURLY_BRACE) {
          braces++;
          while (eos() !== true && (code = advance())) {
            if (code === CHAR_BACKWARD_SLASH) {
              backslashes2 = token.backslashes = true;
              advance();
              continue;
            }
            if (code === CHAR_LEFT_CURLY_BRACE) {
              braces++;
              continue;
            }
            if (braceEscaped !== true && code === CHAR_DOT && (code = advance()) === CHAR_DOT) {
              isBrace = token.isBrace = true;
              isGlob = token.isGlob = true;
              finished = true;
              if (scanToEnd === true) {
                continue;
              }
              break;
            }
            if (braceEscaped !== true && code === CHAR_COMMA) {
              isBrace = token.isBrace = true;
              isGlob = token.isGlob = true;
              finished = true;
              if (scanToEnd === true) {
                continue;
              }
              break;
            }
            if (code === CHAR_RIGHT_CURLY_BRACE) {
              braces--;
              if (braces === 0) {
                braceEscaped = false;
                isBrace = token.isBrace = true;
                finished = true;
                break;
              }
            }
          }
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (code === CHAR_FORWARD_SLASH) {
          slashes.push(index);
          tokens2.push(token);
          token = { value: "", depth: 0, isGlob: false };
          if (finished === true) continue;
          if (prev === CHAR_DOT && index === start + 1) {
            start += 2;
            continue;
          }
          lastIndex = index + 1;
          continue;
        }
        if (opts.noext !== true) {
          const isExtglobChar = code === CHAR_PLUS || code === CHAR_AT || code === CHAR_ASTERISK || code === CHAR_QUESTION_MARK || code === CHAR_EXCLAMATION_MARK;
          if (isExtglobChar === true && peek() === CHAR_LEFT_PARENTHESES) {
            isGlob = token.isGlob = true;
            isExtglob = token.isExtglob = true;
            finished = true;
            if (code === CHAR_EXCLAMATION_MARK && index === start) {
              negatedExtglob = true;
            }
            if (scanToEnd === true) {
              let parens = 0;
              while (eos() !== true && (code = advance())) {
                if (code === CHAR_BACKWARD_SLASH) {
                  backslashes2 = token.backslashes = true;
                  advance();
                  continue;
                }
                if (code === CHAR_LEFT_PARENTHESES) {
                  parens++;
                  continue;
                }
                if (code === CHAR_RIGHT_PARENTHESES && --parens === 0) {
                  finished = true;
                  break;
                }
              }
              continue;
            }
            break;
          }
        }
        if (code === CHAR_ASTERISK) {
          if (prev === CHAR_ASTERISK) isGlobstar2 = token.isGlobstar = true;
          isGlob = token.isGlob = true;
          finished = true;
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (code === CHAR_QUESTION_MARK) {
          isGlob = token.isGlob = true;
          finished = true;
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (code === CHAR_LEFT_SQUARE_BRACKET) {
          while (eos() !== true && (next = advance())) {
            if (next === CHAR_BACKWARD_SLASH) {
              backslashes2 = token.backslashes = true;
              advance();
              continue;
            }
            if (next === CHAR_RIGHT_SQUARE_BRACKET) {
              isBracket = token.isBracket = true;
              isGlob = token.isGlob = true;
              finished = true;
              break;
            }
          }
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
        if (opts.nonegate !== true && code === CHAR_EXCLAMATION_MARK && index === start) {
          negated = token.negated = true;
          start++;
          continue;
        }
        if (opts.noparen !== true && code === CHAR_LEFT_PARENTHESES) {
          isGlob = token.isGlob = true;
          if (scanToEnd === true) {
            let parens = 1;
            while (eos() !== true && (code = advance())) {
              if (code === CHAR_BACKWARD_SLASH) {
                backslashes2 = token.backslashes = true;
                advance();
                continue;
              }
              if (code === CHAR_LEFT_PARENTHESES) {
                parens++;
                continue;
              }
              if (code === CHAR_RIGHT_PARENTHESES && --parens === 0) {
                finished = true;
                break;
              }
            }
            continue;
          }
          break;
        }
        if (isGlob === true) {
          finished = true;
          if (scanToEnd === true) {
            continue;
          }
          break;
        }
      }
      if (opts.noext === true) {
        isExtglob = false;
        isGlob = false;
      }
      let base = str;
      let prefix = "";
      let glob = "";
      if (start > 0) {
        prefix = str.slice(0, start);
        str = str.slice(start);
        lastIndex -= start;
      }
      if (base && isGlob === true && lastIndex > 0) {
        base = str.slice(0, lastIndex);
        glob = str.slice(lastIndex);
      } else if (isGlob === true) {
        base = "";
        glob = str;
      } else {
        base = str;
      }
      if (base && base !== "" && base !== "/" && base !== str) {
        if (isPathSeparator(base.charCodeAt(base.length - 1))) {
          base = base.slice(0, -1);
        }
      }
      if (opts.unescape === true) {
        if (glob) glob = utils.removeBackslashes(glob);
        if (base && backslashes2 === true) {
          base = utils.removeBackslashes(base);
        }
      }
      const state = {
        prefix,
        input,
        start,
        base,
        glob,
        isBrace,
        isBracket,
        isGlob,
        isExtglob,
        isGlobstar: isGlobstar2,
        negated,
        negatedExtglob
      };
      if (opts.tokens === true) {
        state.maxDepth = 0;
        if (!isPathSeparator(code)) {
          tokens2.push(token);
        }
        state.tokens = tokens2;
      }
      if (opts.parts === true || opts.tokens === true) {
        let prevIndex;
        for (let idx = 0; idx < slashes.length; idx++) {
          const n2 = prevIndex !== void 0 ? prevIndex + 1 : start;
          const i = slashes[idx];
          const value2 = input.slice(n2, i);
          if (opts.tokens) {
            if (idx === 0 && start !== 0) {
              tokens2[idx].isPrefix = true;
              tokens2[idx].value = prefix;
            } else {
              tokens2[idx].value = value2;
            }
            depth(tokens2[idx]);
            state.maxDepth += tokens2[idx].depth;
          }
          if (i >= start) {
            parts.push(value2);
            prevIndex = i;
          }
        }
        const n = prevIndex !== void 0 ? prevIndex + 1 : start;
        const value = input.slice(n);
        parts.push(value);
        if (opts.tokens && prevIndex && prevIndex + 1 < input.length) {
          tokens2[tokens2.length - 1].value = value;
          depth(tokens2[tokens2.length - 1]);
          state.maxDepth += tokens2[tokens2.length - 1].depth;
        }
        state.slashes = slashes;
        state.parts = parts;
      }
      return state;
    };
    module.exports = scan;
  }
});

// node_modules/picomatch/lib/parse.js
var require_parse = __commonJS({
  "node_modules/picomatch/lib/parse.js"(exports, module) {
    "use strict";
    var constants = require_constants();
    var utils = require_utils();
    var {
      MAX_LENGTH: MAX_LENGTH2,
      POSIX_REGEX_SOURCE,
      REGEX_NON_SPECIAL_CHARS,
      REGEX_SPECIAL_CHARS_BACKREF,
      REPLACEMENTS
    } = constants;
    var expandRange = (args2, options) => {
      if (typeof options.expandRange === "function") {
        return options.expandRange(...args2, options);
      }
      args2.sort();
      const value = `[${args2.join("-")}]`;
      try {
        new RegExp(value);
      } catch (ex) {
        return args2.map((v) => utils.escapeRegex(v)).join("..");
      }
      return value;
    };
    var syntaxError = (type, char) => {
      return `Missing ${type}: "${char}" - use "\\\\${char}" to match literal characters`;
    };
    var splitTopLevel = (input) => {
      const parts = [];
      let bracket = 0;
      let paren = 0;
      let quote = 0;
      let value = "";
      let escaped = false;
      for (const ch of input) {
        if (escaped === true) {
          value += ch;
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          value += ch;
          escaped = true;
          continue;
        }
        if (ch === '"') {
          quote = quote === 1 ? 0 : 1;
          value += ch;
          continue;
        }
        if (quote === 0) {
          if (ch === "[") {
            bracket++;
          } else if (ch === "]" && bracket > 0) {
            bracket--;
          } else if (bracket === 0) {
            if (ch === "(") {
              paren++;
            } else if (ch === ")" && paren > 0) {
              paren--;
            } else if (ch === "|" && paren === 0) {
              parts.push(value);
              value = "";
              continue;
            }
          }
        }
        value += ch;
      }
      parts.push(value);
      return parts;
    };
    var isPlainBranch = (branch) => {
      let escaped = false;
      for (const ch of branch) {
        if (escaped === true) {
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          escaped = true;
          continue;
        }
        if (/[?*+@!()[\]{}]/.test(ch)) {
          return false;
        }
      }
      return true;
    };
    var normalizeSimpleBranch = (branch) => {
      let value = branch.trim();
      let changed = true;
      while (changed === true) {
        changed = false;
        if (/^@\([^\\()[\]{}|]+\)$/.test(value)) {
          value = value.slice(2, -1);
          changed = true;
        }
      }
      if (!isPlainBranch(value)) {
        return;
      }
      return value.replace(/\\(.)/g, "$1");
    };
    var hasRepeatedCharPrefixOverlap = (branches) => {
      const values = branches.map(normalizeSimpleBranch).filter(Boolean);
      for (let i = 0; i < values.length; i++) {
        for (let j2 = i + 1; j2 < values.length; j2++) {
          const a4 = values[i];
          const b = values[j2];
          const char = a4[0];
          if (!char || a4 !== char.repeat(a4.length) || b !== char.repeat(b.length)) {
            continue;
          }
          if (a4 === b || a4.startsWith(b) || b.startsWith(a4)) {
            return true;
          }
        }
      }
      return false;
    };
    var parseRepeatedExtglob = (pattern, requireEnd = true) => {
      if (pattern[0] !== "+" && pattern[0] !== "*" || pattern[1] !== "(") {
        return;
      }
      let bracket = 0;
      let paren = 0;
      let quote = 0;
      let escaped = false;
      for (let i = 1; i < pattern.length; i++) {
        const ch = pattern[i];
        if (escaped === true) {
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          escaped = true;
          continue;
        }
        if (ch === '"') {
          quote = quote === 1 ? 0 : 1;
          continue;
        }
        if (quote === 1) {
          continue;
        }
        if (ch === "[") {
          bracket++;
          continue;
        }
        if (ch === "]" && bracket > 0) {
          bracket--;
          continue;
        }
        if (bracket > 0) {
          continue;
        }
        if (ch === "(") {
          paren++;
          continue;
        }
        if (ch === ")") {
          paren--;
          if (paren === 0) {
            if (requireEnd === true && i !== pattern.length - 1) {
              return;
            }
            return {
              type: pattern[0],
              body: pattern.slice(2, i),
              end: i
            };
          }
        }
      }
    };
    var buildCharClassStar = (chars) => {
      const source = chars.length === 1 ? utils.escapeRegex(chars[0]) : `[${chars.map((ch) => utils.escapeRegex(ch)).join("")}]`;
      return `${source}*`;
    };
    var getStarExtglobSequenceChars = (pattern) => {
      let index = 0;
      const chars = [];
      while (index < pattern.length) {
        const match = parseRepeatedExtglob(pattern.slice(index), false);
        if (!match || match.type !== "*") {
          return;
        }
        const branches = splitTopLevel(match.body).map((branch2) => branch2.trim());
        if (branches.length !== 1) {
          return;
        }
        const branch = normalizeSimpleBranch(branches[0]);
        if (!branch || branch.length !== 1) {
          return;
        }
        chars.push(branch);
        index += match.end + 1;
      }
      if (chars.length < 1) {
        return;
      }
      return chars;
    };
    var repeatedExtglobRecursion = (pattern) => {
      let depth = 0;
      let value = pattern.trim();
      let match = parseRepeatedExtglob(value);
      while (match) {
        depth++;
        value = match.body.trim();
        match = parseRepeatedExtglob(value);
      }
      return depth;
    };
    var analyzeRepeatedExtglob = (body, options) => {
      if (options.maxExtglobRecursion === false) {
        return { risky: false };
      }
      const max = typeof options.maxExtglobRecursion === "number" ? options.maxExtglobRecursion : constants.DEFAULT_MAX_EXTGLOB_RECURSION;
      const branches = splitTopLevel(body).map((branch) => branch.trim());
      if (branches.length > 1) {
        if (branches.some((branch) => branch === "") || branches.some((branch) => /^[*?]+$/.test(branch)) || hasRepeatedCharPrefixOverlap(branches)) {
          return { risky: true };
        }
      }
      const safeChars = [];
      let sawStarSequence = false;
      let combinable = true;
      for (const branch of branches) {
        const chars = getStarExtglobSequenceChars(branch);
        if (chars) {
          sawStarSequence = true;
          safeChars.push(...chars);
          continue;
        }
        const literal = normalizeSimpleBranch(branch);
        if (literal && literal.length === 1) {
          safeChars.push(literal);
          continue;
        }
        combinable = false;
        if (repeatedExtglobRecursion(branch) > max) {
          return { risky: true };
        }
      }
      if (sawStarSequence) {
        return combinable ? { risky: true, safeOutput: buildCharClassStar([...new Set(safeChars)]) } : { risky: true };
      }
      return { risky: false };
    };
    var parse6 = (input, options) => {
      if (typeof input !== "string") {
        throw new TypeError("Expected a string");
      }
      input = REPLACEMENTS[input] || input;
      const opts = { ...options };
      const max = typeof opts.maxLength === "number" ? Math.min(MAX_LENGTH2, opts.maxLength) : MAX_LENGTH2;
      let len = input.length;
      if (len > max) {
        throw new SyntaxError(`Input length: ${len}, exceeds maximum allowed length: ${max}`);
      }
      const bos = { type: "bos", value: "", output: opts.prepend || "" };
      const tokens2 = [bos];
      const capture = opts.capture ? "" : "?:";
      const PLATFORM_CHARS = constants.globChars(opts.windows);
      const EXTGLOB_CHARS = constants.extglobChars(PLATFORM_CHARS);
      const {
        DOT_LITERAL,
        PLUS_LITERAL,
        SLASH_LITERAL,
        ONE_CHAR,
        DOTS_SLASH,
        NO_DOT,
        NO_DOT_SLASH,
        NO_DOTS_SLASH,
        QMARK,
        QMARK_NO_DOT,
        STAR,
        START_ANCHOR
      } = PLATFORM_CHARS;
      const globstar = (opts2) => {
        return `(${capture}(?:(?!${START_ANCHOR}${opts2.dot ? DOTS_SLASH : DOT_LITERAL}).)*?)`;
      };
      const nodot = opts.dot ? "" : NO_DOT;
      const qmarkNoDot = opts.dot ? QMARK : QMARK_NO_DOT;
      let star = opts.bash === true ? globstar(opts) : STAR;
      if (opts.capture) {
        star = `(${star})`;
      }
      if (typeof opts.noext === "boolean") {
        opts.noextglob = opts.noext;
      }
      const state = {
        input,
        index: -1,
        start: 0,
        dot: opts.dot === true,
        consumed: "",
        output: "",
        prefix: "",
        backtrack: false,
        negated: false,
        brackets: 0,
        braces: 0,
        parens: 0,
        quotes: 0,
        globstar: false,
        tokens: tokens2
      };
      input = utils.removePrefix(input, state);
      len = input.length;
      const extglobs = [];
      const braces = [];
      const stack = [];
      let prev = bos;
      let value;
      const eos = () => state.index === len - 1;
      const peek = state.peek = (n = 1) => input[state.index + n];
      const advance = state.advance = () => input[++state.index] || "";
      const remaining = () => input.slice(state.index + 1);
      const consume = (value2 = "", num = 0) => {
        state.consumed += value2;
        state.index += num;
      };
      const append = (token) => {
        state.output += token.output != null ? token.output : token.value;
        consume(token.value);
      };
      const negate = () => {
        let count2 = 1;
        while (peek() === "!" && (peek(2) !== "(" || peek(3) === "?")) {
          advance();
          state.start++;
          count2++;
        }
        if (count2 % 2 === 0) {
          return false;
        }
        state.negated = true;
        state.start++;
        return true;
      };
      const increment = (type) => {
        state[type]++;
        stack.push(type);
      };
      const decrement = (type) => {
        state[type]--;
        stack.pop();
      };
      const push = (tok) => {
        if (prev.type === "globstar") {
          const isBrace = state.braces > 0 && (tok.type === "comma" || tok.type === "brace");
          const isExtglob = tok.extglob === true || extglobs.length && (tok.type === "pipe" || tok.type === "paren");
          if (tok.type !== "slash" && tok.type !== "paren" && !isBrace && !isExtglob) {
            state.output = state.output.slice(0, -prev.output.length);
            prev.type = "star";
            prev.value = "*";
            prev.output = star;
            state.output += prev.output;
          }
        }
        if (extglobs.length && tok.type !== "paren") {
          extglobs[extglobs.length - 1].inner += tok.value;
        }
        if (tok.value || tok.output) append(tok);
        if (prev && prev.type === "text" && tok.type === "text") {
          prev.output = (prev.output || prev.value) + tok.value;
          prev.value += tok.value;
          return;
        }
        tok.prev = prev;
        tokens2.push(tok);
        prev = tok;
      };
      const extglobOpen = (type, value2) => {
        const token = { ...EXTGLOB_CHARS[value2], conditions: 1, inner: "" };
        token.prev = prev;
        token.parens = state.parens;
        token.output = state.output;
        token.startIndex = state.index;
        token.tokensIndex = tokens2.length;
        const output = (opts.capture ? "(" : "") + token.open;
        increment("parens");
        push({ type, value: value2, output: state.output ? "" : ONE_CHAR });
        push({ type: "paren", extglob: true, value: advance(), output });
        extglobs.push(token);
      };
      const extglobClose = (token) => {
        const literal = input.slice(token.startIndex, state.index + 1);
        const body = input.slice(token.startIndex + 2, state.index);
        const analysis = analyzeRepeatedExtglob(body, opts);
        if ((token.type === "plus" || token.type === "star") && analysis.risky) {
          const safeOutput = analysis.safeOutput ? (token.output ? "" : ONE_CHAR) + (opts.capture ? `(${analysis.safeOutput})` : analysis.safeOutput) : void 0;
          const open = tokens2[token.tokensIndex];
          open.type = "text";
          open.value = literal;
          open.output = safeOutput || utils.escapeRegex(literal);
          for (let i = token.tokensIndex + 1; i < tokens2.length; i++) {
            tokens2[i].value = "";
            tokens2[i].output = "";
            delete tokens2[i].suffix;
          }
          state.output = token.output + open.output;
          state.backtrack = true;
          push({ type: "paren", extglob: true, value, output: "" });
          decrement("parens");
          return;
        }
        let output = token.close + (opts.capture ? ")" : "");
        let rest;
        if (token.type === "negate") {
          let extglobStar = star;
          if (token.inner && token.inner.length > 1 && token.inner.includes("/")) {
            extglobStar = globstar(opts);
          }
          if (extglobStar !== star || eos() || /^\)+$/.test(remaining())) {
            output = token.close = `)$))${extglobStar}`;
          }
          if (token.inner.includes("*") && (rest = remaining()) && /^\.[^\\/.]+$/.test(rest)) {
            const expression = parse6(rest, { ...options, fastpaths: false }).output;
            output = token.close = `)${expression})${extglobStar})`;
          }
          if (token.prev.type === "bos") {
            state.negatedExtglob = true;
          }
        }
        push({ type: "paren", extglob: true, value, output });
        decrement("parens");
      };
      if (opts.fastpaths !== false && !/(^[*!]|[/()[\]{}"])/.test(input)) {
        let backslashes2 = false;
        let output = input.replace(REGEX_SPECIAL_CHARS_BACKREF, (m, esc, chars, first, rest, index) => {
          if (first === "\\") {
            backslashes2 = true;
            return m;
          }
          if (first === "?") {
            if (esc) {
              return esc + first + (rest ? QMARK.repeat(rest.length) : "");
            }
            if (index === 0) {
              return qmarkNoDot + (rest ? QMARK.repeat(rest.length) : "");
            }
            return QMARK.repeat(chars.length);
          }
          if (first === ".") {
            return DOT_LITERAL.repeat(chars.length);
          }
          if (first === "*") {
            if (esc) {
              return esc + first + (rest ? star : "");
            }
            return star;
          }
          return esc ? m : `\\${m}`;
        });
        if (backslashes2 === true) {
          if (opts.unescape === true) {
            output = output.replace(/\\/g, "");
          } else {
            output = output.replace(/\\+/g, (m) => {
              return m.length % 2 === 0 ? "\\\\" : m ? "\\" : "";
            });
          }
        }
        if (output === input && opts.contains === true) {
          state.output = input;
          return state;
        }
        state.output = utils.wrapOutput(output, state, options);
        return state;
      }
      while (!eos()) {
        value = advance();
        if (value === "\0") {
          continue;
        }
        if (value === "\\") {
          const next = peek();
          if (next === "/" && opts.bash !== true) {
            continue;
          }
          if (next === "." || next === ";") {
            continue;
          }
          if (!next) {
            value += "\\";
            push({ type: "text", value });
            continue;
          }
          const match = /^\\+/.exec(remaining());
          let slashes = 0;
          if (match && match[0].length > 2) {
            slashes = match[0].length;
            state.index += slashes;
            if (slashes % 2 !== 0) {
              value += "\\";
            }
          }
          if (opts.unescape === true) {
            value = advance();
          } else {
            value += advance();
          }
          if (state.brackets === 0) {
            push({ type: "text", value });
            continue;
          }
        }
        if (state.brackets > 0 && (value !== "]" || prev.value === "[" || prev.value === "[^")) {
          if (opts.posix !== false && value === ":") {
            const inner = prev.value.slice(1);
            if (inner.includes("[")) {
              prev.posix = true;
              if (inner.includes(":")) {
                const idx = prev.value.lastIndexOf("[");
                const pre = prev.value.slice(0, idx);
                const rest2 = prev.value.slice(idx + 2);
                const posix = POSIX_REGEX_SOURCE[rest2];
                if (posix) {
                  prev.value = pre + posix;
                  state.backtrack = true;
                  advance();
                  if (!bos.output && tokens2.indexOf(prev) === 1) {
                    bos.output = ONE_CHAR;
                  }
                  continue;
                }
              }
            }
          }
          if (value === "[" && peek() !== ":" || value === "-" && peek() === "]") {
            value = `\\${value}`;
          }
          if (value === "]" && (prev.value === "[" || prev.value === "[^")) {
            value = `\\${value}`;
          }
          if (opts.posix === true && value === "!" && prev.value === "[") {
            value = "^";
          }
          prev.value += value;
          append({ value });
          continue;
        }
        if (state.quotes === 1 && value !== '"') {
          value = utils.escapeRegex(value);
          prev.value += value;
          append({ value });
          continue;
        }
        if (value === '"') {
          state.quotes = state.quotes === 1 ? 0 : 1;
          if (opts.keepQuotes === true) {
            push({ type: "text", value });
          }
          continue;
        }
        if (value === "(") {
          increment("parens");
          push({ type: "paren", value });
          continue;
        }
        if (value === ")") {
          if (state.parens === 0 && opts.strictBrackets === true) {
            throw new SyntaxError(syntaxError("opening", "("));
          }
          const extglob = extglobs[extglobs.length - 1];
          if (extglob && state.parens === extglob.parens + 1) {
            extglobClose(extglobs.pop());
            continue;
          }
          push({ type: "paren", value, output: state.parens ? ")" : "\\)" });
          decrement("parens");
          continue;
        }
        if (value === "[") {
          if (opts.nobracket === true || !remaining().includes("]")) {
            if (opts.nobracket !== true && opts.strictBrackets === true) {
              throw new SyntaxError(syntaxError("closing", "]"));
            }
            value = `\\${value}`;
          } else {
            increment("brackets");
          }
          push({ type: "bracket", value });
          continue;
        }
        if (value === "]") {
          if (opts.nobracket === true || prev && prev.type === "bracket" && prev.value.length === 1) {
            push({ type: "text", value, output: `\\${value}` });
            continue;
          }
          if (state.brackets === 0) {
            if (opts.strictBrackets === true) {
              throw new SyntaxError(syntaxError("opening", "["));
            }
            push({ type: "text", value, output: `\\${value}` });
            continue;
          }
          decrement("brackets");
          const prevValue = prev.value.slice(1);
          if (prev.posix !== true && prevValue[0] === "^" && !prevValue.includes("/")) {
            value = `/${value}`;
          }
          prev.value += value;
          append({ value });
          if (opts.literalBrackets === false || utils.hasRegexChars(prevValue)) {
            continue;
          }
          const escaped = utils.escapeRegex(prev.value);
          state.output = state.output.slice(0, -prev.value.length);
          if (opts.literalBrackets === true) {
            state.output += escaped;
            prev.value = escaped;
            continue;
          }
          prev.value = `(${capture}${escaped}|${prev.value})`;
          state.output += prev.value;
          continue;
        }
        if (value === "{" && opts.nobrace !== true) {
          increment("braces");
          const open = {
            type: "brace",
            value,
            output: "(",
            outputIndex: state.output.length,
            tokensIndex: state.tokens.length
          };
          braces.push(open);
          push(open);
          continue;
        }
        if (value === "}") {
          const brace = braces[braces.length - 1];
          if (opts.nobrace === true || !brace) {
            push({ type: "text", value, output: value });
            continue;
          }
          let output = ")";
          if (brace.dots === true) {
            const arr = tokens2.slice();
            const range = [];
            for (let i = arr.length - 1; i >= 0; i--) {
              tokens2.pop();
              if (arr[i].type === "brace") {
                break;
              }
              if (arr[i].type !== "dots") {
                range.unshift(arr[i].value);
              }
            }
            output = expandRange(range, opts);
            state.backtrack = true;
          }
          if (brace.comma !== true && brace.dots !== true) {
            const out = state.output.slice(0, brace.outputIndex);
            const toks = state.tokens.slice(brace.tokensIndex);
            brace.value = brace.output = "\\{";
            value = output = "\\}";
            state.output = out;
            for (const t of toks) {
              state.output += t.output || t.value;
            }
          }
          push({ type: "brace", value, output });
          decrement("braces");
          braces.pop();
          continue;
        }
        if (value === "|") {
          if (extglobs.length > 0) {
            extglobs[extglobs.length - 1].conditions++;
          }
          push({ type: "text", value });
          continue;
        }
        if (value === ",") {
          let output = value;
          const brace = braces[braces.length - 1];
          if (brace && stack[stack.length - 1] === "braces") {
            brace.comma = true;
            output = "|";
          }
          push({ type: "comma", value, output });
          continue;
        }
        if (value === "/") {
          if (prev.type === "dot" && state.index === state.start + 1) {
            state.start = state.index + 1;
            state.consumed = "";
            state.output = "";
            tokens2.pop();
            prev = bos;
            continue;
          }
          push({ type: "slash", value, output: SLASH_LITERAL });
          continue;
        }
        if (value === ".") {
          if (state.braces > 0 && prev.type === "dot") {
            if (prev.value === ".") prev.output = DOT_LITERAL;
            const brace = braces[braces.length - 1];
            prev.type = "dots";
            prev.output += value;
            prev.value += value;
            brace.dots = true;
            continue;
          }
          if (state.braces + state.parens === 0 && prev.type !== "bos" && prev.type !== "slash") {
            push({ type: "text", value, output: DOT_LITERAL });
            continue;
          }
          push({ type: "dot", value, output: DOT_LITERAL });
          continue;
        }
        if (value === "?") {
          const isGroup = prev && prev.value === "(";
          if (!isGroup && opts.noextglob !== true && peek() === "(" && peek(2) !== "?") {
            extglobOpen("qmark", value);
            continue;
          }
          if (prev && prev.type === "paren") {
            const next = peek();
            let output = value;
            if (prev.value === "(" && !/[!=<:]/.test(next) || next === "<" && !/<([!=]|\w+>)/.test(remaining())) {
              output = `\\${value}`;
            }
            push({ type: "text", value, output });
            continue;
          }
          if (opts.dot !== true && (prev.type === "slash" || prev.type === "bos")) {
            push({ type: "qmark", value, output: QMARK_NO_DOT });
            continue;
          }
          push({ type: "qmark", value, output: QMARK });
          continue;
        }
        if (value === "!") {
          if (opts.noextglob !== true && peek() === "(") {
            if (peek(2) !== "?" || !/[!=<:]/.test(peek(3))) {
              extglobOpen("negate", value);
              continue;
            }
          }
          if (opts.nonegate !== true && state.index === 0) {
            negate();
            continue;
          }
        }
        if (value === "+") {
          if (opts.noextglob !== true && peek() === "(" && peek(2) !== "?") {
            extglobOpen("plus", value);
            continue;
          }
          if (prev && prev.value === "(" || opts.regex === false) {
            push({ type: "plus", value, output: PLUS_LITERAL });
            continue;
          }
          if (prev && (prev.type === "bracket" || prev.type === "paren" || prev.type === "brace") || state.parens > 0) {
            push({ type: "plus", value });
            continue;
          }
          push({ type: "plus", value: PLUS_LITERAL });
          continue;
        }
        if (value === "@") {
          if (opts.noextglob !== true && peek() === "(" && peek(2) !== "?") {
            push({ type: "at", extglob: true, value, output: "" });
            continue;
          }
          push({ type: "text", value });
          continue;
        }
        if (value !== "*") {
          if (value === "$" || value === "^") {
            value = `\\${value}`;
          }
          const match = REGEX_NON_SPECIAL_CHARS.exec(remaining());
          if (match) {
            value += match[0];
            state.index += match[0].length;
          }
          push({ type: "text", value });
          continue;
        }
        if (prev && (prev.type === "globstar" || prev.star === true)) {
          prev.type = "star";
          prev.star = true;
          prev.value += value;
          prev.output = star;
          state.backtrack = true;
          state.globstar = true;
          consume(value);
          continue;
        }
        let rest = remaining();
        if (opts.noextglob !== true && /^\([^?]/.test(rest)) {
          extglobOpen("star", value);
          continue;
        }
        if (prev.type === "star") {
          if (opts.noglobstar === true) {
            consume(value);
            continue;
          }
          const prior = prev.prev;
          const before = prior.prev;
          const isStart = prior.type === "slash" || prior.type === "bos";
          const afterStar = before && (before.type === "star" || before.type === "globstar");
          if (opts.bash === true && (!isStart || rest[0] && rest[0] !== "/")) {
            push({ type: "star", value, output: "" });
            continue;
          }
          const isBrace = state.braces > 0 && (prior.type === "comma" || prior.type === "brace");
          const isExtglob = extglobs.length && (prior.type === "pipe" || prior.type === "paren");
          if (!isStart && prior.type !== "paren" && !isBrace && !isExtglob) {
            push({ type: "star", value, output: "" });
            continue;
          }
          while (rest.slice(0, 3) === "/**") {
            const after = input[state.index + 4];
            if (after && after !== "/") {
              break;
            }
            rest = rest.slice(3);
            consume("/**", 3);
          }
          const isEnd = eos() || state.parens > 0 && rest === ")".repeat(state.parens) && !extglobs.some((extglob) => extglob.type === "negate");
          if (prior.type === "bos" && eos()) {
            prev.type = "globstar";
            prev.value += value;
            prev.output = globstar(opts);
            state.output = prev.output;
            state.globstar = true;
            consume(value);
            continue;
          }
          if (prior.type === "slash" && prior.prev.type !== "bos" && !afterStar && isEnd) {
            state.output = state.output.slice(0, -(prior.output + prev.output).length);
            prior.output = `(?:${prior.output}`;
            prev.type = "globstar";
            prev.output = globstar(opts) + (opts.strictSlashes ? ")" : "|$)");
            prev.value += value;
            state.globstar = true;
            state.output += prior.output + prev.output;
            consume(value);
            continue;
          }
          if (prior.type === "slash" && prior.prev.type !== "bos" && rest[0] === "/") {
            const end = rest[1] !== void 0 ? "|$" : "";
            state.output = state.output.slice(0, -(prior.output + prev.output).length);
            prior.output = `(?:${prior.output}`;
            prev.type = "globstar";
            prev.output = `${globstar(opts)}${SLASH_LITERAL}|${SLASH_LITERAL}${end})`;
            prev.value += value;
            state.output += prior.output + prev.output;
            state.globstar = true;
            consume(value + advance());
            push({ type: "slash", value: "/", output: "" });
            continue;
          }
          if (prior.type === "bos" && rest[0] === "/") {
            prev.type = "globstar";
            prev.value += value;
            prev.output = `(?:^|${SLASH_LITERAL}|${globstar(opts)}${SLASH_LITERAL})`;
            state.output = prev.output;
            state.globstar = true;
            consume(value + advance());
            push({ type: "slash", value: "/", output: "" });
            continue;
          }
          state.output = state.output.slice(0, -prev.output.length);
          prev.type = "globstar";
          prev.output = globstar(opts);
          prev.value += value;
          state.output += prev.output;
          state.globstar = true;
          consume(value);
          continue;
        }
        const token = { type: "star", value, output: star };
        if (opts.bash === true) {
          token.output = ".*?";
          if (prev.type === "bos" || prev.type === "slash") {
            token.output = nodot + token.output;
          }
          push(token);
          continue;
        }
        if (prev && (prev.type === "bracket" || prev.type === "paren") && opts.regex === true) {
          token.output = value;
          push(token);
          continue;
        }
        if (state.index === state.start || prev.type === "slash" || prev.type === "dot") {
          if (prev.type === "dot") {
            state.output += NO_DOT_SLASH;
            prev.output += NO_DOT_SLASH;
          } else if (opts.dot === true) {
            state.output += NO_DOTS_SLASH;
            prev.output += NO_DOTS_SLASH;
          } else {
            state.output += nodot;
            prev.output += nodot;
          }
          if (peek() !== "*") {
            state.output += ONE_CHAR;
            prev.output += ONE_CHAR;
          }
        }
        push(token);
      }
      while (state.brackets > 0) {
        if (opts.strictBrackets === true) throw new SyntaxError(syntaxError("closing", "]"));
        state.output = utils.escapeLast(state.output, "[");
        decrement("brackets");
      }
      while (state.parens > 0) {
        if (opts.strictBrackets === true) throw new SyntaxError(syntaxError("closing", ")"));
        state.output = utils.escapeLast(state.output, "(");
        decrement("parens");
      }
      while (state.braces > 0) {
        if (opts.strictBrackets === true) throw new SyntaxError(syntaxError("closing", "}"));
        state.output = utils.escapeLast(state.output, "{");
        decrement("braces");
      }
      if (opts.strictSlashes !== true && (prev.type === "star" || prev.type === "bracket")) {
        push({ type: "maybe_slash", value: "", output: `${SLASH_LITERAL}?` });
      }
      if (state.backtrack === true) {
        state.output = "";
        for (const token of state.tokens) {
          state.output += token.output != null ? token.output : token.value;
          if (token.suffix) {
            state.output += token.suffix;
          }
        }
      }
      return state;
    };
    parse6.fastpaths = (input, options) => {
      const opts = { ...options };
      const max = typeof opts.maxLength === "number" ? Math.min(MAX_LENGTH2, opts.maxLength) : MAX_LENGTH2;
      const len = input.length;
      if (len > max) {
        throw new SyntaxError(`Input length: ${len}, exceeds maximum allowed length: ${max}`);
      }
      input = REPLACEMENTS[input] || input;
      const {
        DOT_LITERAL,
        SLASH_LITERAL,
        ONE_CHAR,
        DOTS_SLASH,
        NO_DOT,
        NO_DOTS,
        NO_DOTS_SLASH,
        STAR,
        START_ANCHOR
      } = constants.globChars(opts.windows);
      const nodot = opts.dot ? NO_DOTS : NO_DOT;
      const slashDot = opts.dot ? NO_DOTS_SLASH : NO_DOT;
      const capture = opts.capture ? "" : "?:";
      const state = { negated: false, prefix: "" };
      let star = opts.bash === true ? ".*?" : STAR;
      if (opts.capture) {
        star = `(${star})`;
      }
      const globstar = (opts2) => {
        if (opts2.noglobstar === true) return star;
        return `(${capture}(?:(?!${START_ANCHOR}${opts2.dot ? DOTS_SLASH : DOT_LITERAL}).)*?)`;
      };
      const create = (str) => {
        switch (str) {
          case "*":
            return `${nodot}${ONE_CHAR}${star}`;
          case ".*":
            return `${DOT_LITERAL}${ONE_CHAR}${star}`;
          case "*.*":
            return `${nodot}${star}${DOT_LITERAL}${ONE_CHAR}${star}`;
          case "*/*":
            return `${nodot}${star}${SLASH_LITERAL}${ONE_CHAR}${slashDot}${star}`;
          case "**":
            return nodot + globstar(opts);
          case "**/*":
            return `(?:${nodot}${globstar(opts)}${SLASH_LITERAL})?${slashDot}${ONE_CHAR}${star}`;
          case "**/*.*":
            return `(?:${nodot}${globstar(opts)}${SLASH_LITERAL})?${slashDot}${star}${DOT_LITERAL}${ONE_CHAR}${star}`;
          case "**/.*":
            return `(?:${nodot}${globstar(opts)}${SLASH_LITERAL})?${DOT_LITERAL}${ONE_CHAR}${star}`;
          default: {
            const match = /^(.*?)\.(\w+)$/.exec(str);
            if (!match) return;
            const source2 = create(match[1]);
            if (!source2) return;
            return source2 + DOT_LITERAL + match[2];
          }
        }
      };
      const output = utils.removePrefix(input, state);
      let source = create(output);
      if (source && opts.strictSlashes !== true) {
        source += `${SLASH_LITERAL}?`;
      }
      return source;
    };
    module.exports = parse6;
  }
});

// node_modules/picomatch/lib/picomatch.js
var require_picomatch = __commonJS({
  "node_modules/picomatch/lib/picomatch.js"(exports, module) {
    "use strict";
    var scan = require_scan();
    var parse6 = require_parse();
    var utils = require_utils();
    var constants = require_constants();
    var isObject = (val) => val && typeof val === "object" && !Array.isArray(val);
    var picomatch3 = (glob, options, returnState = false) => {
      if (Array.isArray(glob)) {
        const fns = glob.map((input) => picomatch3(input, options, returnState));
        const arrayMatcher = (str) => {
          for (const isMatch of fns) {
            const state2 = isMatch(str);
            if (state2) return state2;
          }
          return false;
        };
        return arrayMatcher;
      }
      const isState = isObject(glob) && glob.tokens && glob.input;
      if (glob === "" || typeof glob !== "string" && !isState) {
        throw new TypeError("Expected pattern to be a non-empty string");
      }
      const opts = options || {};
      const posix = opts.windows;
      const regex = isState ? picomatch3.compileRe(glob, options) : picomatch3.makeRe(glob, options, false, true);
      const state = regex.state;
      delete regex.state;
      let isIgnored = () => false;
      if (opts.ignore) {
        const ignoreOpts = { ...options, ignore: null, onMatch: null, onResult: null };
        isIgnored = picomatch3(opts.ignore, ignoreOpts, returnState);
      }
      const matcher = (input, returnObject = false) => {
        const { isMatch, match, output } = picomatch3.test(input, regex, options, { glob, posix });
        const result = { glob, state, regex, posix, input, output, match, isMatch };
        if (typeof opts.onResult === "function") {
          opts.onResult(result);
        }
        if (isMatch === false) {
          result.isMatch = false;
          return returnObject ? result : false;
        }
        if (isIgnored(input)) {
          if (typeof opts.onIgnore === "function") {
            opts.onIgnore(result);
          }
          result.isMatch = false;
          return returnObject ? result : false;
        }
        if (typeof opts.onMatch === "function") {
          opts.onMatch(result);
        }
        return returnObject ? result : true;
      };
      if (returnState) {
        matcher.state = state;
      }
      return matcher;
    };
    picomatch3.test = (input, regex, options, { glob, posix } = {}) => {
      if (typeof input !== "string") {
        throw new TypeError("Expected input to be a string");
      }
      if (input === "") {
        return { isMatch: false, output: "" };
      }
      const opts = options || {};
      const format2 = opts.format || (posix ? utils.toPosixSlashes : null);
      let match = input === glob;
      let output = match && format2 ? format2(input) : input;
      if (match === false) {
        output = format2 ? format2(input) : input;
        match = output === glob;
      }
      if (match === false || opts.capture === true) {
        if (opts.matchBase === true || opts.basename === true) {
          match = picomatch3.matchBase(input, regex, options, posix);
        } else {
          match = regex.exec(output);
        }
      }
      return { isMatch: Boolean(match), match, output };
    };
    picomatch3.matchBase = (input, glob, options, posix = options && options.windows) => {
      const regex = glob instanceof RegExp ? glob : picomatch3.makeRe(glob, options);
      return regex.test(utils.basename(input, { windows: posix }));
    };
    picomatch3.isMatch = (str, patterns3, options) => picomatch3(patterns3, options)(str);
    picomatch3.parse = (pattern, options) => {
      if (Array.isArray(pattern)) return pattern.map((p) => picomatch3.parse(p, options));
      return parse6(pattern, { ...options, fastpaths: false });
    };
    picomatch3.scan = (input, options) => scan(input, options);
    picomatch3.compileRe = (state, options, returnOutput = false, returnState = false) => {
      if (returnOutput === true) {
        return state.output;
      }
      const opts = options || {};
      const prepend = opts.contains ? "" : "^";
      const append = opts.contains ? "" : "$";
      let source = `${prepend}(?:${state.output})${append}`;
      if (state && state.negated === true) {
        source = `^(?!${source}).*$`;
      }
      const regex = picomatch3.toRegex(source, options);
      if (returnState === true) {
        regex.state = state;
      }
      return regex;
    };
    picomatch3.makeRe = (input, options = {}, returnOutput = false, returnState = false) => {
      if (!input || typeof input !== "string") {
        throw new TypeError("Expected a non-empty string");
      }
      let parsed = { negated: false, fastpaths: true };
      if (options.fastpaths !== false && (input[0] === "." || input[0] === "*")) {
        parsed.output = parse6.fastpaths(input, options);
      }
      if (!parsed.output) {
        parsed = parse6(input, options);
      }
      return picomatch3.compileRe(parsed, options, returnOutput, returnState);
    };
    picomatch3.toRegex = (source, options) => {
      try {
        const opts = options || {};
        return new RegExp(source, opts.flags || (opts.nocase ? "i" : ""));
      } catch (err) {
        if (options && options.debug === true) throw err;
        return /$^/;
      }
    };
    picomatch3.constants = constants;
    module.exports = picomatch3;
  }
});

// node_modules/picomatch/index.js
var require_picomatch2 = __commonJS({
  "node_modules/picomatch/index.js"(exports, module) {
    "use strict";
    var pico = require_picomatch();
    var utils = require_utils();
    function picomatch3(glob, options, returnState = false) {
      if (options && (options.windows === null || options.windows === void 0)) {
        options = { ...options, windows: utils.isWindows() };
      }
      return pico(glob, options, returnState);
    }
    Object.assign(picomatch3, pico);
    module.exports = picomatch3;
  }
});

// src/cli/bin.ts
import { appendFileSync } from "node:fs";
import { homedir } from "node:os";

// src/core/paths.ts
var ROOT = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/;
var rootOf = (path) => ROOT.exec(path)?.[0] ?? "";
function join(dir, path) {
  const full = rootOf(path) ? path : `${dir}/${path}`;
  const root = rootOf(full);
  const parts = [];
  for (const part of full.slice(root.length).split("/")) {
    if (part === "..") parts.pop();
    else if (part !== "" && part !== ".") parts.push(part);
  }
  if (parts.length === 0) return root;
  return (root.endsWith("/") ? root : `${root}/`) + parts.join("/");
}
function parent(path) {
  const root = rootOf(path);
  if (path === root) return null;
  const up = path.slice(0, path.lastIndexOf("/"));
  return up.length < root.length ? root : up;
}
var basename = (path) => path.slice(path.lastIndexOf("/") + 1);
function ancestors(dir) {
  const out = [];
  for (let at2 = dir; at2 !== null; at2 = parent(at2)) out.push(at2);
  return out;
}
function relative(from, path) {
  const a4 = from.split("/").filter(Boolean);
  const b = path.split("/").filter(Boolean);
  let shared3 = 0;
  while (shared3 < a4.length && shared3 < b.length && a4[shared3] === b[shared3]) shared3++;
  return [...a4.slice(shared3).map(() => ".."), ...b.slice(shared3)].join("/");
}
var isOutside = (relativePath) => relativePath === ".." || relativePath.startsWith("../");
var byCodeUnit = (a4, b) => a4 < b ? -1 : a4 > b ? 1 : 0;

// src/lint/types.ts
var RULES = {
  HN101: { name: "truncated", severity: "error" },
  HN102: { name: "over-budget", severity: "error" },
  HN103: { name: "near-cap", severity: "warning" },
  HN104: { name: "may-be-cut", severity: "warning" },
  HN201: { name: "broken-import", severity: "error" },
  HN202: { name: "import-too-deep", severity: "error" },
  HN203: { name: "import-cycle", severity: "info" },
  HN204: { name: "import-needs-approval", severity: "info" },
  HN205: { name: "import-not-expanded", severity: "info" },
  HN301: { name: "dead-glob", severity: "warning" },
  HN302: { name: "bad-frontmatter", severity: "warning" },
  HN303: { name: "unknown-key", severity: "warning" },
  HN304: { name: "bad-glob", severity: "warning" },
  HN305: { name: "rule-never-applies", severity: "warning" },
  HN306: { name: "globs-ignored", severity: "info" },
  HN401: { name: "blank-shadow", severity: "error" },
  HN402: { name: "separate-files", severity: "info" },
  HN403: { name: "broken-symlink", severity: "error" },
  HN404: { name: "local-shadow", severity: "warning" },
  HN405: { name: "unreadable-file", severity: "error" },
  HN406: { name: "never-loaded", severity: "warning" },
  HN501: { name: "large-file", severity: "info" },
  HN502: { name: "launch-path-only", severity: "info" },
  HN601: { name: "html-comment-mismatch", severity: "warning" },
  HN602: { name: "remote-instruction-url", severity: "warning" },
  HN603: { name: "invisible-unicode", severity: "warning" },
  HN901: { name: "unreadable-config", severity: "warning" },
  HN902: { name: "version-drift", severity: "info" }
};

// src/specs/antigravity.ts
var DOCS = "https://antigravity.google/docs/rules";
var markdown = { accept: "readable", loadsBlank: "spaces" };
var ruleText = { bom: true, frontmatter: "own-lines" };
var NAMES = ["GEMINI.md", "AGENTS.md"];
var FOLDERS = [".agents", ".agent", "_agents", "_agent"];
var plain = (path, fact) => ({ ...markdown, id: path, names: [path], fact });
var rules = (path) => ({
  id: `${path}/*`,
  names: [],
  folder: { path, ending: ".md", flat: true, except: NAMES },
  ...markdown,
  clean: ruleText,
  claimsFirst: true,
  insideRepo: "rules-inside",
  trigger: {
    key: "trigger",
    values: { always_on: "always", model_decision: "agent-decides", manual: "manual-only", glob: "never-attached" },
    descriptionKey: "description",
    textOnly: ["description", "globs"],
    lookalikes: ["alwaysApply", "paths", "applyTo"],
    facts: { load: "trigger", neverAttached: "glob" }
  },
  fact: "rules"
});
var rulesFolder = (path) => [...NAMES.map((name) => ({ ...plain(`${path}/${name}`, "rules-names"), claimsFirst: true, insideRepo: "rules-inside" })), rules(path)];
var antigravity = {
  id: "antigravity",
  name: "Antigravity",
  short: "Antigravity",
  verified: { version: "1.6.4", date: "2026-12-26" },
  facts: {
    walk: {
      claim: "Files load from the repo root down to the launch directory. Without a repo only the launch directory counts.",
      evidence: "observed",
      ref: "both names load in every folder down to the launch directory"
    },
    "per-dir": {
      claim: "AGENTS.md and GEMINI.md both load in every folder on the walk, and in .agents, .agent, _agents and _agent there. None replaces another.",
      evidence: "observed",
      ref: "four settings folders, sorted by depth and then by path"
    },
    "user-file": {
      claim: "AGENTS.md and GEMINI.md in ~/.gemini and in ~/.gemini/config load before all other files.",
      evidence: "observed",
      ref: "home files come first"
    },
    "rules-inside": {
      claim: "A file in a rules folder that links out of the repo never loads. An AGENTS.md or GEMINI.md elsewhere may be such a link, and so may rules in the home folder.",
      evidence: "observed",
      ref: "a rule that links out of the repo never loads, and AGENTS.md does"
    },
    "rules-names": {
      claim: "AGENTS.md and GEMINI.md in a rules folder load without a trigger.",
      evidence: "observed",
      ref: "AGENTS.md in a rules folder needs no trigger"
    },
    rules: {
      claim: "Other .md files directly in a rules folder load when their trigger is always_on.",
      evidence: "observed",
      ref: "each trigger does something else"
    },
    trigger: {
      claim: "A rule needs a trigger in its frontmatter: always_on, model_decision, manual or glob. Without one, with any other value, or when globs or description is a list, it is lost without a message.",
      evidence: "observed",
      ref: "frontmatter that loses the rule"
    },
    glob: {
      claim: `A rule with trigger: glob never loaded, not even after a matching file was read or edited, although ${DOCS} says that it does.`,
      evidence: "observed",
      ref: "agy 1.6.3 in print mode on Windows, 2026-12-26: read, write, edit and @-mention of a matching file. Read and @-mention again with 1.6.4. Read with the desktop app 2.43.1 on Linux"
    },
    order: {
      claim: "Files are sorted by the depth of their absolute path, then by the path.",
      evidence: "observed",
      ref: "four settings folders, sorted by depth and then by path"
    },
    paste: {
      claim: "@[label](path) is replaced by the text of the file, without its frontmatter. A plain @path stays text.",
      evidence: "observed",
      ref: "an import with a label is pasted in, trimmed, at every place"
    },
    "paste-depth": { claim: "An import inside an imported file stays text.", evidence: "observed", ref: "an import inside an import stays text" },
    "paste-missing": { claim: "An import of a file that does not exist stays text.", evidence: "observed", ref: "imports that lead nowhere stay text" },
    "paste-outside": {
      claim: "A file in the repo cannot import one outside it, or outside the launch directory when there is no repo.",
      evidence: "observed",
      ref: "imports that lead nowhere stay text"
    },
    "file-cap": {
      claim: "Each file, with what it imports, is cut after the last whole line in 24,000 bytes.",
      evidence: "observed",
      ref: "a file is cut at the end of a line"
    },
    budget: {
      claim: "All files together get 20,000 tokens of three bytes each. Project files get their share first, then those from the home folder, each time the smallest first. A file that does not fit is replaced by its path. The desktop app 2.43.1 instead gives up all files from the home folder when the project files alone are over the limit.",
      evidence: "observed",
      ref: "over the shared budget the largest file is only named; small home files stay when they still fit"
    },
    "no-nested": { claim: "Files below the launch directory are never loaded.", evidence: "observed", ref: "nothing below the launch directory loads" },
    "same-file": { claim: "A file reached through several links loads once.", evidence: "observed", ref: "links to one file load it once" },
    "broken-link": { claim: "A link to a file that does not exist is skipped without a message.", evidence: "observed", ref: "a link to nothing is skipped" }
  },
  configDir: { default: "~/.gemini" },
  user: [
    ...["AGENTS.md", "GEMINI.md", "config/AGENTS.md", "config/GEMINI.md"].map((path) => ({ ...plain(path, "user-file"), id: `user:${path}`, leads: true })),
    ...rulesFolder("config/rules").map((slot) => ({ ...slot, id: `user:${slot.id}` }))
  ],
  walk: { stop: { at: "marker", markers: [".git"] }, order: "root-first", fact: "walk" },
  slots: [
    ...NAMES.map((name) => plain(name, "per-dir")),
    ...FOLDERS.flatMap((dir) => NAMES.map((name) => plain(`${dir}/${name}`, "per-dir"))),
    ...FOLDERS.flatMap((dir) => rulesFolder(`${dir}/rules`))
  ],
  belowLaunchDir: { mode: "never", fact: "no-nested" },
  block: {
    paste: {
      slot: { id: "pasted", names: [], accept: "readable", clean: { ...ruleText, trim: "always" }, fact: "paste" },
      facts: { load: "paste", tooDeep: "paste-depth", missing: "paste-missing", outside: "paste-outside" }
    },
    cutAt: { max: 24e3, note: "\n<truncated % bytes>", fact: "file-cap" },
    budget: { id: "rules", max: 2e4, bytesPerToken: 3, fact: "budget" },
    fact: "order"
  },
  sameFile: "real-path",
  sameFileFact: "same-file",
  brokenLinkFact: "broken-link",
  limits: [],
  configFiles: [],
  notInspectable: [
    "how the desktop app differs over the shared limit: app 2.43.1 then drops files from the home folder that agy 1.6.4 still loads",
    "rules.json files, which can leave out rules or add others, and personal_customization_dir in .gemini/config.json",
    "rules that plugins bring, and folders added with --add-dir"
  ]
};

// src/specs/claude.ts
var clean = { bom: true, frontmatter: true, htmlComments: true, trim: "at-start" };
var file = { accept: "non-blank", clean, imports: true };
var patterns = (base) => ({
  key: "paths",
  base,
  lookalikes: ["globs", "glob", "path", "pattern", "patterns", "applyTo", "alwaysApply"],
  fact: "path-rules",
  caseFact: "path-case"
});
var rules2 = { ...file, names: [] };
var MODES = { "managed-only": "on-read" };
var mainCheckout = { skip: "all", fact: "worktree" };
var agents = {
  ...file,
  modes: { "managed-only": "off", "claude-md": "off", "claude-md-or-agents-md": "fallback" },
  fallbackFor: { slots: ["claude-md", "dot-claude-md", "local"], fact: "agents-fallback" },
  mainCheckout,
  lastOnRead: true,
  fact: "per-dir"
};
var TEXT_FILES = `md txt text json yaml yml toml xml csv html htm css scss sass less js ts tsx jsx mjs cjs mts cts py pyi pyw rb erb rake go rs
  java kt kts scala c cpp cc cxx h hpp hxx cs swift sh bash zsh fish ps1 bat cmd env ini cfg conf config properties sql graphql gql proto
  vue svelte astro ejs hbs pug jade php pl pm lua r dart ex exs erl hrl clj cljs cljc edn hs lhs elm ml mli f f90 f95 for cmake make
  makefile gradle sbt rst adoc asciidoc org tex latex lock log diff patch`.split(/\s+/);
var claude = {
  id: "claude",
  name: "Claude Code",
  short: "Claude",
  verified: { version: "2.1.357", date: "2026-12-24" },
  facts: {
    "user-file": { claim: "CLAUDE.md, then rules, load from the config folder before any project file.", evidence: "observed", ref: "load order" },
    "moved-config": {
      claim: "When CLAUDE_CONFIG_DIR points elsewhere, nothing in ~/.claude loads, even for a repo below the home folder.",
      evidence: "observed",
      ref: "custom config folder and a repo under home"
    },
    walk: {
      claim: "Every directory from the filesystem root, which is left out, down to the launch directory. A git repo does not stop the walk.",
      evidence: "observed",
      ref: "walk goes past the git root"
    },
    "per-dir": {
      claim: "Every file with content loads, in a fixed order within each directory. Frontmatter and block comments are removed.",
      evidence: "observed",
      ref: "load order"
    },
    "rule-order": {
      claim: "Files in a rules folder load in the order the disk lists them, so the order between them is not predictable. honor shows them sorted by name and says so.",
      evidence: "observed",
      ref: "rule order follows the disk listing"
    },
    "agents-mode": {
      claim: "The instructionFiles setting chooses which files load. managed-only stops what loads at the start; files below the launch directory and rules with paths still load on read.",
      evidence: "observed",
      ref: "mode: managed only, reading a file"
    },
    "linked-rule": {
      claim: "A rule that links to a file outside the launch directory needs approval once per project.",
      evidence: "observed",
      ref: "a rule linked from outside needs approval"
    },
    "linked-rule-never": {
      claim: "Such a rule never loads, even after approval, if it has paths or is below the launch directory.",
      evidence: "observed",
      ref: "a rule linked from outside with paths never loads"
    },
    "agents-fallback": {
      claim: "By default AGENTS.md loads only if no CLAUDE.md, .claude/CLAUDE.md or CLAUDE.local.md with content applies. The user file does not count.",
      evidence: "observed",
      ref: "a local file switches AGENTS.md off"
    },
    "on-read": {
      claim: "Files below the launch directory load when a file in or below their directory is read.",
      evidence: "observed",
      ref: "reading a file loads nested files and matching rules"
    },
    "path-rules": {
      claim: "A rule with paths loads when a matching file is read. Patterns follow gitignore rules.",
      evidence: "observed",
      ref: "rule patterns"
    },
    "path-case": {
      claim: "Patterns in paths ignore upper and lower case.",
      evidence: "observed",
      ref: "path patterns ignore case"
    },
    import: { claim: "An imported file loads as a separate entry straight after the file that names it. In a linked file, paths start from the folder the link leads to.", evidence: "observed", ref: "import syntax" },
    "import-depth": { claim: "Imports are followed for four hops.", evidence: "observed", ref: "import depth" },
    "import-missing": { claim: "An import of a missing file is skipped without a message.", evidence: "observed", ref: "import syntax" },
    "import-type": { claim: "Only known text files are imported.", evidence: "observed", ref: "imports by file type" },
    "import-approval": {
      claim: "Importing a file from outside the launch directory needs approval once per project.",
      evidence: "observed",
      ref: "import outside the launch directory needs approval"
    },
    excludes: { claim: "Files matching claudeMdExcludes do not load. A linked rule can be matched by the link or by the file it leads to.", evidence: "observed", ref: "excluded files" },
    "same-file": { claim: "A file reached twice loads once, in the first position.", evidence: "observed", ref: "linked duplicate loads once" },
    worktree: {
      claim: "In a worktree inside its main checkout, the main checkout's shared files are skipped. CLAUDE.local.md still loads.",
      evidence: "observed",
      ref: "nested worktree skips the main checkout"
    },
    oversize: { claim: "Files over 4 MiB are skipped.", evidence: "observed", ref: "over 4 MiB is skipped" },
    "on-read-cut": {
      claim: "A file that loads on read is cut after 40,000 to 200,000 characters, depending on the model.",
      evidence: "assumed",
      ref: "large nested file is cut",
      assumption: "A-CC-4"
    },
    "broken-link": {
      claim: "A link to a file that does not exist is skipped without a message, and the next candidate is tried.",
      evidence: "observed",
      ref: "links to nothing are skipped"
    }
  },
  configDir: {
    env: "CLAUDE_CONFIG_DIR",
    default: "~/.claude",
    desktopApp: "Claude Desktop",
    unusedDefault: { skip: "all", fact: "moved-config" }
  },
  user: [
    { ...file, id: "user", names: ["CLAUDE.md"], modes: MODES, fact: "user-file" },
    { ...rules2, id: "user-rules", folder: { path: "rules", ending: ".md", diskOrder: true }, patterns: patterns("launch-dir"), modes: MODES, fact: "rule-order" }
  ],
  walk: { stop: { at: "filesystem-root", inclusive: false }, order: "root-first", fact: "walk" },
  slots: [
    { ...file, id: "claude-md", names: ["CLAUDE.md"], modes: MODES, mainCheckout, fact: "per-dir" },
    { ...file, id: "dot-claude-md", names: [".claude/CLAUDE.md"], modes: MODES, mainCheckout, fact: "per-dir" },
    {
      ...rules2,
      id: "rules",
      folder: { path: ".claude/rules", ending: ".md", diskOrder: true },
      patterns: patterns("slot-folder"),
      modes: MODES,
      mainCheckout,
      linkedOutside: { approval: "linked-rule", never: "linked-rule-never" },
      fact: "rule-order"
    },
    { ...file, id: "local", scope: "local", names: ["CLAUDE.local.md"], modes: MODES, fact: "per-dir" },
    { ...agents, id: "agents-md", names: ["AGENTS.md"] },
    { ...agents, id: "dot-agents-md", names: [".claude/AGENTS.md"] }
  ],
  belowLaunchDir: {
    mode: "on-read",
    slotOrder: ["claude-md", "dot-claude-md", "local", "rules", "agents-md", "dot-agents-md"],
    ignore: [".claude/worktrees"],
    fact: "on-read"
  },
  mode: {
    setting: {
      config: ["pluginConfigs", "cc-plugin-agents-md@builtin", "options", "instructionFiles"],
      olderConfig: ["pluginConfigs", "agents-md@builtin", "options", "instructionFiles"],
      default: "claude-md-or-agents-md",
      userOnly: true
    },
    values: ["claude-md-or-agents-md", "claude-md-and-agents-md", "claude-md", "managed-only"],
    fact: "agents-mode"
  },
  imports: {
    maxHops: 4,
    endings: TEXT_FILES,
    outsideNeedsApproval: true,
    facts: { load: "import", tooDeep: "import-depth", missing: "import-missing", fileType: "import-type", approval: "import-approval" }
  },
  excludes: { setting: { config: "claudeMdExcludes", default: [], union: true }, fact: "excludes" },
  sameFile: "real-path",
  sameFileFact: "same-file",
  brokenLinkFact: "broken-link",
  limits: [],
  maxFileBytes: { max: 4194304, fact: "oversize" },
  onReadLimit: { min: 4e4, max: 2e5, fact: "on-read-cut" },
  configFiles: [
    { at: "config-dir", format: "json", path: "settings.json" },
    { at: "launch-dir", format: "json", path: ".claude/settings.json" },
    { at: "launch-dir", format: "json", path: ".claude/settings.local.json", local: true },
    {
      at: "system",
      format: "json",
      path: {
        win32: "C:/Program Files/ClaudeCode/managed-settings.json",
        darwin: "/Library/Application Support/ClaudeCode/managed-settings.json",
        linux: "/etc/claude-code/managed-settings.json"
      }
    }
  ],
  notInspectable: ["auto memory, files from --add-dir, and instructions set by an organisation"]
};

// src/specs/codex.ts
var SOURCE = "https://github.com/openai/codex/blob/cc8ab2ea5654c15673ca3095fee461c88429a0c3/codex-rs";
var codex = {
  id: "codex",
  name: "Codex",
  short: "Codex",
  verified: { version: "0.180.0", date: "2026-12-24" },
  facts: {
    "user-file": {
      claim: "The first of AGENTS.override.md and AGENTS.md in CODEX_HOME that is not blank is loaded, trimmed, outside the size limit.",
      evidence: "observed",
      ref: "blank user override falls through"
    },
    walk: {
      claim: "Files load from the nearest directory with a root marker down to the launch directory. Without a marker only the launch directory is searched.",
      evidence: "observed",
      ref: "three-level walk loads root first"
    },
    "per-dir": {
      claim: "One file per directory: the first candidate that exists, even when it is blank.",
      evidence: "observed",
      ref: "blank project override loses the real file"
    },
    "no-nested": {
      claim: "Files below the launch directory are never loaded.",
      evidence: "observed",
      ref: "three-level walk loads root first"
    },
    cap: {
      claim: "Project files share project_doc_max_bytes, spent from the root down. The file that crosses it is cut at that byte and later files are skipped.",
      evidence: "observed",
      ref: "shared budget cuts the second file and drops the third"
    },
    "read-error": {
      claim: "If one project file cannot be read, no project file is loaded.",
      evidence: "source",
      ref: `${SOURCE}/core/src/agents_md.rs`
    },
    trust: {
      claim: "Project files are skipped only when the project is marked untrusted. Project config applies only when it is marked trusted.",
      evidence: "source",
      ref: `${SOURCE}/config/src/loader/mod.rs`
    },
    "broken-link": {
      claim: "A link to a file that does not exist is skipped without a message, and the next candidate is tried.",
      evidence: "observed",
      ref: "links to nothing are skipped"
    }
  },
  configDir: { env: "CODEX_HOME", default: "~/.codex", desktopApp: "the ChatGPT desktop app" },
  user: [
    { id: "user", names: ["AGENTS.override.md", "AGENTS.md"], accept: "non-blank", clean: { trim: "always" }, fact: "user-file" }
  ],
  walk: {
    stop: { at: "marker", markers: { config: "project_root_markers", default: [".git"], userOnly: true } },
    order: "root-first",
    fact: "walk"
  },
  slots: [
    {
      id: "project",
      names: ["AGENTS.override.md", "AGENTS.md"],
      extraNames: { config: "project_doc_fallback_filenames", default: [] },
      accept: "exists",
      readErrorDropsAll: { fact: "read-error" },
      fact: "per-dir"
    }
  ],
  belowLaunchDir: { mode: "never", fact: "no-nested" },
  sameFile: "path",
  brokenLinkFact: "broken-link",
  limits: [
    {
      id: "project-docs",
      slots: ["project"],
      max: { config: "project_doc_max_bytes", default: 32768 },
      zeroDisables: true,
      over: "cut-bytes",
      fact: "cap"
    }
  ],
  configFiles: [
    {
      path: { win32: "%ProgramData%/OpenAI/Codex/config.toml", darwin: "/etc/codex/config.toml", linux: "/etc/codex/config.toml" },
      at: "system",
      format: "toml"
    },
    { path: "config.toml", at: "config-dir", format: "toml" },
    { path: ".codex/config.toml", at: "walk", format: "toml", needsTrust: true }
  ],
  trust: { table: "projects", key: "trust_level", trusted: "trusted", untrusted: "untrusted", fact: "trust" },
  notInspectable: ["Codex settings pushed by an organisation, and settings given with -c or --profile"]
};

// src/specs/grok-build.ts
var DOCS2 = "https://docs.grok.com/build/agents-window/rules";
var THREAD = "https://forum.cursor.com/t/nested-skills-vs-nested-agents-md-files-vs-nested-rules-mdc-files/176611 (community thread)";
var clean2 = { bom: true, frontmatter: true };
var shared = { accept: "non-blank", clean: clean2 };
var markdown2 = { accept: "non-blank", clean: { bom: true }, sameText: { fact: "same-text" }, cutAt: { max: 102400, fact: "file-cap" } };
var thirdParty = { ...markdown2, foreign: true, fact: "third-party" };
var grokBuild = {
  id: "grok-build",
  name: "Grok Build",
  short: "Grok Build",
  formerly: "Cursor",
  verified: { version: "3.36.4", date: "2026-12-25" },
  facts: {
    walk: {
      claim: "Files load from the filesystem root down to the launch directory. A git repo does not stop the walk.",
      evidence: "observed",
      ref: "walk goes past the git root"
    },
    "per-dir": {
      claim: "AGENTS.md is read in every folder on the walk, with its frontmatter.",
      evidence: "observed",
      ref: "frontmatter stays in AGENTS.md"
    },
    "third-party": {
      claim: "CLAUDE.md and CLAUDE.local.md load too, not instead of AGENTS.md, while the setting for third-party configs is on. It is on by default. Imports in them stay text.",
      evidence: "observed",
      ref: "CLAUDE.md and CLAUDE.local.md load beside AGENTS.md"
    },
    legacy: {
      claim: "A .cursorrules file in the root of the repo loads.",
      evidence: "observed",
      ref: ".cursorrules counts at the repo root only"
    },
    "same-text": {
      claim: "Of AGENTS.md, CLAUDE.md and CLAUDE.local.md files with the same text, only the first loads when the others are in its folder or below. AGENTS.md comes first.",
      evidence: "observed",
      ref: "the same text loads once"
    },
    "file-cap": {
      claim: "Each AGENTS.md, CLAUDE.md or CLAUDE.local.md is cut after 100 KB (102,400 bytes).",
      evidence: "observed",
      ref: "a file over 100 KB is cut"
    },
    "on-read": {
      claim: "AGENTS.md files and .cursor/rules folders below the launch directory apply when work happens in their folder or below it.",
      evidence: "docs",
      ref: `${DOCS2}; ${THREAD}`
    },
    "on-read-names": {
      claim: "Below the launch directory, AGENTS.md, CLAUDE.md and CLAUDE.local.md are found only in exactly that spelling. On the way down to the launch directory a disk that ignores case also opens other spellings, such as agents.md.",
      evidence: "observed",
      ref: "conformance/grok-build.ts on Windows, 2026-12-26"
    },
    "rule-gate": {
      claim: "A rule file is .mdc in .cursor/rules. alwaysApply: true loads it for every request and ignores globs. Otherwise globs attach it when a matching file is in context; a description alone leaves it to the model; with none of the three only an @-mention adds it.",
      evidence: "docs",
      ref: DOCS2
    },
    globs: {
      claim: "globs in a rule frontmatter select the files that attach the rule. They start from the folder that holds .cursor, and one without a slash, such as *.ts, matches only files directly in it.",
      evidence: "assumed",
      ref: `${DOCS2} says that *.ts matches in the root only and names no base folder for nested rules; ${THREAD} says nested rules use their own folder`,
      assumption: "A-CU-2"
    },
    "glob-case": {
      claim: "Patterns in globs ignore upper and lower case.",
      evidence: "assumed",
      ref: "no source; copied from the other tools",
      assumption: "A-CU-3"
    },
    "rule-order": {
      claim: "Rules load in alphabetical order, before AGENTS.md. The rules page says that all applicable rules are merged and gives no order.",
      evidence: "assumed",
      ref: DOCS2,
      assumption: "A-CU-4"
    },
    "same-file": { claim: "A file reached twice through links loads once.", evidence: "observed", ref: "a link to a file that loads is the same file" },
    "broken-link": { claim: "A link to a file that does not exist is skipped.", evidence: "observed", ref: "a link to nothing is skipped" }
  },
  // The app keeps user rules in its settings. ~/.cursor holds other files, and no variable that moves it is known.
  configDir: { default: "~/.cursor" },
  user: [],
  walk: { stop: { at: "filesystem-root", inclusive: true }, order: "root-first", fact: "walk" },
  slots: [
    { id: "cursorrules", names: [".cursorrules"], accept: "non-blank", clean: { bom: true }, rootOnly: true, fact: "legacy" },
    {
      ...shared,
      id: "rules",
      names: [],
      folder: { path: ".cursor/rules", ending: ".mdc" },
      patterns: {
        key: "globs",
        base: "slot-folder",
        anchored: true,
        lookalikes: ["paths", "glob", "pattern", "patterns", "applyTo"],
        gate: { key: "alwaysApply", descriptionKey: "description", fact: "rule-gate" },
        fact: "globs",
        caseFact: "glob-case"
      },
      fact: "rule-order"
    },
    { ...markdown2, id: "agents-md", names: ["AGENTS.md"], fact: "per-dir" },
    { ...thirdParty, id: "claude-md", names: ["CLAUDE.md"] },
    { ...thirdParty, id: "claude-local", names: ["CLAUDE.local.md"], scope: "local" }
  ],
  belowLaunchDir: { mode: "on-read", slotOrder: ["rules", "agents-md", "claude-md", "claude-local"], exactNames: { fact: "on-read-names" }, fact: "on-read" },
  sameFile: "real-path",
  sameFileFact: "same-file",
  brokenLinkFact: "broken-link",
  limits: [],
  configFiles: [],
  notInspectable: [
    "user rules and team rules, which are set in the app or a dashboard",
    'the setting that leaves out CLAUDE.md files ("Include Third-Party Plugins, Skills, and Other Configs"), and files that .cursorignore lists',
    "plain .md files in .cursor/rules, which the rules page says the Agents Window ignores and the terminal UI reads",
    "the .cursor/rules/<name>/RULE.md folder format, which a community report says works and honor does not model"
  ]
};

// src/specs/opencode.ts
var PLUGIN_SOURCE = "https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/config/plugin/instruction.ts";
var DISABLE_CLAUDE = ["OPENCODE_DISABLE_CLAUDE_CODE", "OPENCODE_DISABLE_CLAUDE_CODE_PROMPT"];
var DISABLE_PROJECT = [["OPENCODE_CONFIG_PROJECT_DISABLE", "OPENCODE_DISABLE_PROJECT_CONFIG"]];
var shared2 = {
  accept: "readable",
  loadsBlank: true,
  clean: { bom: true }
};
var opencode = {
  id: "opencode",
  name: "OpenCode",
  short: "OpenCode",
  verified: { version: "2.6.7", date: "2026-12-24" },
  facts: {
    "user-file": {
      claim: "One user file loads: the first usable of <config>/AGENTS.md, then ~/.claude/CLAUDE.md.",
      evidence: "observed",
      ref: "user file falls back to ~/.claude"
    },
    walk: {
      claim: "From the launch directory upwards, nearest first: up to $HOME if inside it, else up to the .git or .hg root.",
      evidence: "observed",
      ref: "inside home the walk goes on to home"
    },
    "per-dir": {
      claim: "One file per directory: AGENTS.md, else CLAUDE.md. Blank files load and block the fallback.",
      evidence: "observed",
      ref: "blank file loads and blocks the fallback"
    },
    "on-read": {
      claim: "Reading a file below the launch directory loads the nearest files between the target and the launch directory.",
      evidence: "observed",
      ref: "reading a file loads nested files"
    },
    "disable-claude": {
      claim: "OPENCODE_DISABLE_CLAUDE_CODE or OPENCODE_DISABLE_CLAUDE_CODE_PROMPT turns off every CLAUDE.md.",
      evidence: "observed",
      ref: "CLAUDE.md support switched off"
    },
    "disable-project": {
      claim: "OPENCODE_DISABLE_PROJECT_CONFIG turns off project instruction discovery and project config files.",
      evidence: "observed",
      ref: "project files switched off"
    },
    oversize: {
      claim: "Files over 524,288 bytes (512 KiB) are skipped silently and the next candidate name in that directory is tried.",
      evidence: "observed",
      ref: "oversize file falls through"
    },
    "same-file": {
      claim: "A file already loaded is not repeated.",
      evidence: "observed",
      ref: "instructions list"
    },
    "instructions-list": {
      claim: "Files listed in instructions across config layers load after project files.",
      evidence: "observed",
      ref: "instructions list"
    },
    "instructions-glob": {
      claim: "instructions globs match the same files as the tool does for ordinary patterns. On Windows they ignore case. Negated groups such as !(a) are matched differently, and honor says so.",
      evidence: "observed",
      ref: "glob negated range"
    },
    "instructions-missing": {
      claim: "A missing path listed in instructions is skipped silently.",
      evidence: "observed",
      ref: "instructions list"
    },
    "instructions-url": {
      claim: "URLs in instructions are fetched by OpenCode; honor never fetches from the network.",
      evidence: "source",
      ref: PLUGIN_SOURCE
    },
    "broken-link": {
      claim: "A link to a file that does not exist is skipped without a message, and the next candidate is tried.",
      evidence: "observed",
      ref: "links to nothing are skipped"
    }
  },
  configDir: { env: "OPENCODE_CONFIG_DIR", xdgSubdir: "opencode", default: "~/.config/opencode" },
  user: [{
    ...shared2,
    id: "user",
    names: ["AGENTS.md", "~/.claude/CLAUDE.md"],
    disableNamesByEnv: { vars: DISABLE_CLAUDE, names: ["~/.claude/CLAUDE.md"], fact: "disable-claude" },
    fact: "user-file"
  }],
  walk: {
    stop: { at: "marker", markers: [".git", ".hg"], homeIfInside: true },
    order: "nearest-first",
    fact: "walk"
  },
  slots: [{
    ...shared2,
    id: "project",
    names: ["AGENTS.md", "CLAUDE.md"],
    disabledByEnv: { vars: DISABLE_PROJECT, fact: "disable-project" },
    disableNamesByEnv: { vars: DISABLE_CLAUDE, names: ["CLAUDE.md"], fact: "disable-claude" },
    fact: "per-dir"
  }],
  belowLaunchDir: { mode: "on-read", fact: "on-read" },
  listedFiles: {
    setting: { config: "instructions", default: [], union: true },
    fallbackToConfigDir: true,
    resolveRealPath: true,
    globIgnoresCaseOn: ["win32"],
    projectDisabledByEnv: DISABLE_PROJECT,
    clean: { bom: true },
    facts: {
      load: "instructions-list",
      glob: "instructions-glob",
      missing: "instructions-missing",
      remoteUrl: "instructions-url"
    }
  },
  sameFile: "path",
  sameFileFact: "same-file",
  brokenLinkFact: "broken-link",
  limits: [],
  maxFileBytes: { max: 524288, fact: "oversize" },
  configFiles: [
    { at: "config-dir", format: "json", path: ["opencode.json", "opencode.jsonc"] },
    { at: "ancestors", format: "json", path: ["opencode.json", "opencode.jsonc"], disabledByEnv: DISABLE_PROJECT },
    { at: "ancestors", format: "json", path: [".opencode/opencode.json", ".opencode/opencode.jsonc"], disabledByEnv: DISABLE_PROJECT }
  ],
  notInspectable: ["managed config, OPENCODE_CONFIG, and OPENCODE_CONFIG_CONTENT"]
};

// src/specs/pi.ts
var SOURCE2 = "https://github.com/earendil-works/pi/blob/v1.11.0/packages/coding-agent/src/core/resource-loader.ts";
var contextFile = {
  names: ["AGENTS.override.md", "AGENTS.md", "AGENTS.MD", "CLAUDE.md", "CLAUDE.MD"],
  accept: "readable",
  loadsBlank: true,
  clean: { bom: true }
};
var pi = {
  id: "pi",
  name: "Pi",
  short: "Pi",
  verified: { version: "1.11.0", date: "2026-12-24" },
  facts: {
    "user-file": {
      claim: "One file loads from the agent folder, chosen from the same names as in a project.",
      evidence: "observed",
      ref: "user folder uses the same names"
    },
    walk: {
      claim: "Files load from the filesystem root down to the launch directory. A git repo does not stop the walk.",
      evidence: "observed",
      ref: "walk goes past the git root"
    },
    "per-dir": {
      claim: "One file per directory: the first candidate that can be read, even when it is blank.",
      evidence: "observed",
      ref: "blank override loads and loses the real file"
    },
    "no-nested": { claim: "Files below the launch directory are never loaded.", evidence: "observed", ref: "walk goes past the git root" },
    "same-file": { claim: "A file reached twice through links loads once, nearest to the launch directory.", evidence: "source", ref: SOURCE2 },
    worktree: {
      claim: "In a worktree inside its main checkout, the main checkout's file of the same name is left out.",
      evidence: "observed",
      ref: "nested worktree hides the same file in the main checkout"
    },
    "broken-link": {
      claim: "A link to a file that does not exist is skipped without a message, and the next candidate is tried.",
      evidence: "observed",
      ref: "links to nothing are skipped"
    }
  },
  configDir: { env: "PI_CODING_AGENT_DIR", default: "~/.pi/agent" },
  user: [{ ...contextFile, id: "user", fact: "user-file" }],
  walk: { stop: { at: "filesystem-root", inclusive: true }, order: "root-first", keepsDuplicate: "nearest", fact: "walk" },
  slots: [{ ...contextFile, id: "project", mainCheckout: { skip: "same-name", fact: "worktree" }, fact: "per-dir" }],
  belowLaunchDir: { mode: "never", fact: "no-nested" },
  sameFile: "real-path",
  sameFileFact: "same-file",
  brokenLinkFact: "broken-link",
  limits: [],
  configFiles: [],
  notInspectable: [".pi/SYSTEM.md and .pi/APPEND_SYSTEM.md, which load only once Pi trusts the project"]
};

// src/specs/index.ts
var specs = [claude, codex, grokBuild, opencode, pi, antigravity];
var siblings = ["CLAUDE.md", "AGENTS.md"];

// src/cli/main.ts
import { parseArgs } from "node:util";

// package.json
var package_default = {
  name: "honor-ctx",
  version: "0.2.1",
  description: "Shows which agent instructions each coding tool really loads, and what gets silently lost.",
  license: "MIT",
  repository: {
    type: "git",
    url: "git+https://github.com/nikitao13/honor.git"
  },
  homepage: "https://github.com/nikitao13/honor#readme",
  bugs: {
    url: "https://github.com/nikitao13/honor/issues"
  },
  keywords: [
    "agents-md",
    "antigravity",
    "claude-md",
    "gemini-md",
    "claude-code",
    "codex",
    "cursor",
    "grok-build",
    "opencode",
    "pi",
    "coding-agent",
    "ai-agents",
    "lint",
    "cli",
    "ci"
  ],
  type: "module",
  bin: {
    honor: "dist/honor.mjs"
  },
  files: [
    "dist"
  ],
  engines: {
    node: ">=22"
  },
  scripts: {
    prepare: "node scripts/setup-hooks.mjs && node scripts/prepare-build.mjs",
    "check:titles": "node scripts/commit-titles.mjs",
    typecheck: "tsc --noEmit",
    build: "node scripts/build.mjs",
    test: "vitest run",
    bench: "node scripts/bench.mjs",
    "check:package": "node scripts/check-package.mjs",
    "check:hook": "node scripts/check-hook.mjs",
    "conformance:antigravity": "node conformance/antigravity.ts",
    "conformance:antigravity-app": "node conformance/drift.ts antigravity-app --verified-only",
    "conformance:claude": "node conformance/claude.ts",
    "conformance:codex": "node conformance/codex.ts",
    "conformance:grok-build": "node conformance/grok-build.ts",
    "conformance:opencode": "node conformance/opencode.ts",
    "conformance:pi": "node conformance/pi.ts"
  },
  devDependencies: {
    "@clack/prompts": "^1.9.0",
    "@types/node": "^26.6.12",
    "@types/picomatch": "^4.0.3",
    esbuild: "^0.28.2",
    "fast-check": "^5.0.1",
    ignore: "^7.0.18",
    "jsonc-parser": "^3.3.1",
    marked: "^18.4.4",
    picomatch: "^4.0.7",
    "smol-toml": "^1.9.1",
    typescript: "^7.1.2",
    vitest: "^5.1.2",
    yaml: "^2.9.1"
  },
  publishConfig: {
    access: "public",
    provenance: true
  }
};

// src/core/cached-fs.ts
function remember(ask) {
  const known = /* @__PURE__ */ new Map();
  return (path) => {
    let answer = known.get(path);
    if (!answer) {
      try {
        answer = { value: ask(path) };
      } catch (error) {
        answer = { error };
      }
      known.set(path, answer);
    }
    if ("error" in answer) throw answer.error;
    return answer.value;
  };
}
function cachedFs(fs) {
  const readdir = remember((path) => fs.readdir(path));
  return {
    stat: remember((path) => fs.stat(path)),
    readFile: remember((path) => fs.readFile(path)),
    realpath: remember((path) => fs.realpath(path)),
    readdir: (path) => [...readdir(path)]
    // callers sort the list in place
  };
}

// src/core/spelling.ts
function spelled(fs, path) {
  const at2 = path.lastIndexOf("/");
  if (at2 <= 0) return path;
  const base = path.slice(at2 + 1);
  try {
    const names = fs.readdir(path.slice(0, at2)).map((e) => e.name);
    if (names.includes(base)) return path;
    const same2 = names.filter((n) => n.toLowerCase() === base.toLowerCase());
    return same2.length === 1 ? `${path.slice(0, at2)}/${same2[0]}` : path;
  } catch {
    return path;
  }
}

// node_modules/yaml/browser/dist/nodes/identity.js
var ALIAS = /* @__PURE__ */ Symbol.for("yaml.alias");
var DOC = /* @__PURE__ */ Symbol.for("yaml.document");
var MAP = /* @__PURE__ */ Symbol.for("yaml.map");
var PAIR = /* @__PURE__ */ Symbol.for("yaml.pair");
var SCALAR = /* @__PURE__ */ Symbol.for("yaml.scalar");
var SEQ = /* @__PURE__ */ Symbol.for("yaml.seq");
var NODE_TYPE = /* @__PURE__ */ Symbol.for("yaml.node.type");
var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
function isCollection(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case MAP:
      case SEQ:
        return true;
    }
  return false;
}
function isNode(node) {
  if (node && typeof node === "object")
    switch (node[NODE_TYPE]) {
      case ALIAS:
      case MAP:
      case SCALAR:
      case SEQ:
        return true;
    }
  return false;
}
var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;

// node_modules/yaml/browser/dist/visit.js
var BREAK = /* @__PURE__ */ Symbol("break visit");
var SKIP = /* @__PURE__ */ Symbol("skip children");
var REMOVE = /* @__PURE__ */ Symbol("remove node");
function visit(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    visit_(null, node, visitor_, Object.freeze([]));
}
visit.BREAK = BREAK;
visit.SKIP = SKIP;
visit.REMOVE = REMOVE;
function visit_(key, node, visitor, path) {
  const ctrl = callVisitor(key, node, visitor, path);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path, ctrl);
    return visit_(key, ctrl, visitor, path);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path = Object.freeze(path.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = visit_(i, node.items[i], visitor, path);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path = Object.freeze(path.concat(node));
      const ck = visit_("key", node.key, visitor, path);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = visit_("value", node.value, visitor, path);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
async function visitAsync(node, visitor) {
  const visitor_ = initVisitor(visitor);
  if (isDocument(node)) {
    const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
    if (cd === REMOVE)
      node.contents = null;
  } else
    await visitAsync_(null, node, visitor_, Object.freeze([]));
}
visitAsync.BREAK = BREAK;
visitAsync.SKIP = SKIP;
visitAsync.REMOVE = REMOVE;
async function visitAsync_(key, node, visitor, path) {
  const ctrl = await callVisitor(key, node, visitor, path);
  if (isNode(ctrl) || isPair(ctrl)) {
    replaceNode(key, path, ctrl);
    return visitAsync_(key, ctrl, visitor, path);
  }
  if (typeof ctrl !== "symbol") {
    if (isCollection(node)) {
      path = Object.freeze(path.concat(node));
      for (let i = 0; i < node.items.length; ++i) {
        const ci = await visitAsync_(i, node.items[i], visitor, path);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK)
          return BREAK;
        else if (ci === REMOVE) {
          node.items.splice(i, 1);
          i -= 1;
        }
      }
    } else if (isPair(node)) {
      path = Object.freeze(path.concat(node));
      const ck = await visitAsync_("key", node.key, visitor, path);
      if (ck === BREAK)
        return BREAK;
      else if (ck === REMOVE)
        node.key = null;
      const cv = await visitAsync_("value", node.value, visitor, path);
      if (cv === BREAK)
        return BREAK;
      else if (cv === REMOVE)
        node.value = null;
    }
  }
  return ctrl;
}
function initVisitor(visitor) {
  if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
    return Object.assign({
      Alias: visitor.Node,
      Map: visitor.Node,
      Scalar: visitor.Node,
      Seq: visitor.Node
    }, visitor.Value && {
      Map: visitor.Value,
      Scalar: visitor.Value,
      Seq: visitor.Value
    }, visitor.Collection && {
      Map: visitor.Collection,
      Seq: visitor.Collection
    }, visitor);
  }
  return visitor;
}
function callVisitor(key, node, visitor, path) {
  if (typeof visitor === "function")
    return visitor(key, node, path);
  if (isMap(node))
    return visitor.Map?.(key, node, path);
  if (isSeq(node))
    return visitor.Seq?.(key, node, path);
  if (isPair(node))
    return visitor.Pair?.(key, node, path);
  if (isScalar(node))
    return visitor.Scalar?.(key, node, path);
  if (isAlias(node))
    return visitor.Alias?.(key, node, path);
  return void 0;
}
function replaceNode(key, path, node) {
  const parent2 = path[path.length - 1];
  if (isCollection(parent2)) {
    parent2.items[key] = node;
  } else if (isPair(parent2)) {
    if (key === "key")
      parent2.key = node;
    else
      parent2.value = node;
  } else if (isDocument(parent2)) {
    parent2.contents = node;
  } else {
    const pt2 = isAlias(parent2) ? "alias" : "scalar";
    throw new Error(`Cannot replace node with ${pt2} parent`);
  }
}

// node_modules/yaml/browser/dist/doc/directives.js
var escapeChars = {
  "!": "%21",
  ",": "%2C",
  "[": "%5B",
  "]": "%5D",
  "{": "%7B",
  "}": "%7D"
};
var escapeTagName = (tn2) => tn2.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);
var Directives = class _Directives {
  constructor(yaml, tags) {
    this.docStart = null;
    this.docEnd = false;
    this.yaml = Object.assign({}, _Directives.defaultYaml, yaml);
    this.tags = Object.assign({}, _Directives.defaultTags, tags);
  }
  clone() {
    const copy = new _Directives(this.yaml, this.tags);
    copy.docStart = this.docStart;
    return copy;
  }
  /**
   * During parsing, get a Directives instance for the current document and
   * update the stream state according to the current version's spec.
   */
  atDocument() {
    const res = new _Directives(this.yaml, this.tags);
    switch (this.yaml.version) {
      case "1.1":
        this.atNextDocument = true;
        break;
      case "1.2":
        this.atNextDocument = false;
        this.yaml = {
          explicit: _Directives.defaultYaml.explicit,
          version: "1.2"
        };
        this.tags = Object.assign({}, _Directives.defaultTags);
        break;
    }
    return res;
  }
  /**
   * @param onError - May be called even if the action was successful
   * @returns `true` on success
   */
  add(line, onError) {
    if (this.atNextDocument) {
      this.yaml = { explicit: _Directives.defaultYaml.explicit, version: "1.1" };
      this.tags = Object.assign({}, _Directives.defaultTags);
      this.atNextDocument = false;
    }
    const parts = line.trim().split(/[ \t]+/);
    const name = parts.shift();
    switch (name) {
      case "%TAG": {
        if (parts.length !== 2) {
          onError(0, "%TAG directive should contain exactly two parts");
          if (parts.length < 2)
            return false;
        }
        const [handle, prefix] = parts;
        this.tags[handle] = prefix;
        return true;
      }
      case "%YAML": {
        this.yaml.explicit = true;
        if (parts.length !== 1) {
          onError(0, "%YAML directive should contain exactly one part");
          return false;
        }
        const [version] = parts;
        if (version === "1.1" || version === "1.2") {
          this.yaml.version = version;
          return true;
        } else {
          const isValid = /^\d+\.\d+$/.test(version);
          onError(6, `Unsupported YAML version ${version}`, isValid);
          return false;
        }
      }
      default:
        onError(0, `Unknown directive ${name}`, true);
        return false;
    }
  }
  /**
   * Resolves a tag, matching handles to those defined in %TAG directives.
   *
   * @returns Resolved tag, which may also be the non-specific tag `'!'` or a
   *   `'!local'` tag, or `null` if unresolvable.
   */
  tagName(source, onError) {
    if (source === "!")
      return "!";
    if (source[0] !== "!") {
      onError(`Not a valid tag: ${source}`);
      return null;
    }
    if (source[1] === "<") {
      const verbatim = source.slice(2, -1);
      if (verbatim === "!" || verbatim === "!!") {
        onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
        return null;
      }
      if (source[source.length - 1] !== ">")
        onError("Verbatim tags must end with a >");
      return verbatim;
    }
    const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
    if (!suffix)
      onError(`The ${source} tag has no suffix`);
    const prefix = this.tags[handle];
    if (prefix) {
      try {
        return prefix + decodeURIComponent(suffix);
      } catch (error) {
        onError(String(error));
        return null;
      }
    }
    if (handle === "!")
      return source;
    onError(`Could not resolve tag: ${source}`);
    return null;
  }
  /**
   * Given a fully resolved tag, returns its printable string form,
   * taking into account current tag prefixes and defaults.
   */
  tagString(tag) {
    for (const [handle, prefix] of Object.entries(this.tags)) {
      if (tag.startsWith(prefix))
        return handle + escapeTagName(tag.substring(prefix.length));
    }
    return tag[0] === "!" ? tag : `!<${tag}>`;
  }
  toString(doc) {
    const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
    const tagEntries = Object.entries(this.tags);
    let tagNames;
    if (doc && tagEntries.length > 0 && isNode(doc.contents)) {
      const tags = {};
      visit(doc.contents, (_key, node) => {
        if (isNode(node) && node.tag)
          tags[node.tag] = true;
      });
      tagNames = Object.keys(tags);
    } else
      tagNames = [];
    for (const [handle, prefix] of tagEntries) {
      if (handle === "!!" && prefix === "tag:yaml.org,2002:")
        continue;
      if (!doc || tagNames.some((tn2) => tn2.startsWith(prefix)))
        lines.push(`%TAG ${handle} ${prefix}`);
    }
    return lines.join("\n");
  }
};
Directives.defaultYaml = { explicit: false, version: "1.2" };
Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };

// node_modules/yaml/browser/dist/doc/anchors.js
function anchorIsValid(anchor) {
  if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
    const sa = JSON.stringify(anchor);
    const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
    throw new Error(msg);
  }
  return true;
}
function anchorNames(root) {
  const anchors = /* @__PURE__ */ new Set();
  visit(root, {
    Value(_key, node) {
      if (node.anchor)
        anchors.add(node.anchor);
    }
  });
  return anchors;
}
function findNewAnchor(prefix, exclude) {
  for (let i = 1; true; ++i) {
    const name = `${prefix}${i}`;
    if (!exclude.has(name))
      return name;
  }
}
function createNodeAnchors(doc, prefix) {
  const aliasObjects = [];
  const sourceObjects = /* @__PURE__ */ new Map();
  let prevAnchors = null;
  return {
    onAnchor: (source) => {
      aliasObjects.push(source);
      prevAnchors ?? (prevAnchors = anchorNames(doc));
      const anchor = findNewAnchor(prefix, prevAnchors);
      prevAnchors.add(anchor);
      return anchor;
    },
    /**
     * With circular references, the source node is only resolved after all
     * of its child nodes are. This is why anchors are set only after all of
     * the nodes have been created.
     */
    setAnchors: () => {
      for (const source of aliasObjects) {
        const ref = sourceObjects.get(source);
        if (typeof ref === "object" && ref.anchor && (isScalar(ref.node) || isCollection(ref.node))) {
          ref.node.anchor = ref.anchor;
        } else {
          const error = new Error("Failed to resolve repeated object (this should not happen)");
          error.source = source;
          throw error;
        }
      }
    },
    sourceObjects
  };
}

// node_modules/yaml/browser/dist/doc/applyReviver.js
function applyReviver(reviver, obj, key, val) {
  if (val && typeof val === "object") {
    if (Array.isArray(val)) {
      for (let i = 0, len = val.length; i < len; ++i) {
        const v0 = val[i];
        const v1 = applyReviver(reviver, val, String(i), v0);
        if (v1 === void 0)
          delete val[i];
        else if (v1 !== v0)
          val[i] = v1;
      }
    } else if (val instanceof Map) {
      for (const k of Array.from(val.keys())) {
        const v0 = val.get(k);
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          val.delete(k);
        else if (v1 !== v0)
          val.set(k, v1);
      }
    } else if (val instanceof Set) {
      for (const v0 of Array.from(val)) {
        const v1 = applyReviver(reviver, val, v0, v0);
        if (v1 === void 0)
          val.delete(v0);
        else if (v1 !== v0) {
          val.delete(v0);
          val.add(v1);
        }
      }
    } else {
      for (const [k, v0] of Object.entries(val)) {
        const v1 = applyReviver(reviver, val, k, v0);
        if (v1 === void 0)
          delete val[k];
        else if (v1 !== v0)
          val[k] = v1;
      }
    }
  }
  return reviver.call(obj, key, val);
}

// node_modules/yaml/browser/dist/nodes/toJS.js
function toJS(value, arg, ctx) {
  if (Array.isArray(value))
    return value.map((v, i) => toJS(v, String(i), ctx));
  if (value && typeof value.toJSON === "function") {
    if (!ctx || !hasAnchor(value))
      return value.toJSON(arg, ctx);
    const data2 = { aliasCount: 0, count: 1, res: void 0 };
    ctx.anchors.set(value, data2);
    ctx.onCreate = (res2) => {
      data2.res = res2;
      delete ctx.onCreate;
    };
    const res = value.toJSON(arg, ctx);
    if (ctx.onCreate)
      ctx.onCreate(res);
    return res;
  }
  if (typeof value === "bigint" && !ctx?.keep)
    return Number(value);
  return value;
}

// node_modules/yaml/browser/dist/nodes/Node.js
var NodeBase = class {
  constructor(type) {
    Object.defineProperty(this, NODE_TYPE, { value: type });
  }
  /** Create a copy of this node.  */
  clone() {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** A plain JavaScript representation of this node. */
  toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    if (!isDocument(doc))
      throw new TypeError("A document argument is required");
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc,
      keep: true,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this, "", ctx);
    if (typeof onAnchor === "function")
      for (const { count: count2, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count2);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
};

// node_modules/yaml/browser/dist/nodes/Alias.js
var Alias = class extends NodeBase {
  constructor(source) {
    super(ALIAS);
    this.source = source;
    Object.defineProperty(this, "tag", {
      set() {
        throw new Error("Alias nodes cannot have tags");
      }
    });
  }
  /**
   * Resolve the value of this alias within `doc`, finding the last
   * instance of the `source` anchor before this node.
   */
  resolve(doc, ctx) {
    if (ctx?.maxAliasCount === 0)
      throw new ReferenceError("Alias resolution is disabled");
    let nodes;
    if (ctx?.aliasResolveCache) {
      nodes = ctx.aliasResolveCache;
    } else {
      nodes = [];
      visit(doc, {
        Node: (_key, node) => {
          if (isAlias(node) || hasAnchor(node))
            nodes.push(node);
        }
      });
      if (ctx)
        ctx.aliasResolveCache = nodes;
    }
    let found = void 0;
    for (const node of nodes) {
      if (node === this)
        break;
      if (node.anchor === this.source)
        found = node;
    }
    if (found && ctx) {
      const { anchors, doc: doc2, maxAliasCount } = ctx;
      let data2 = anchors.get(found);
      if (!data2) {
        toJS(found, null, ctx);
        data2 = anchors.get(found);
      }
      if (data2?.res === void 0) {
        const msg = "This should not happen: Alias anchor was not resolved?";
        throw new ReferenceError(msg);
      }
      if (maxAliasCount >= 0) {
        data2.count += 1;
        if (data2.aliasCount === 0)
          data2.aliasCount = getAliasCount(doc2, found, anchors);
        if (data2.count * data2.aliasCount > maxAliasCount) {
          const msg = "Excessive alias count indicates a resource exhaustion attack";
          throw new ReferenceError(msg);
        }
      }
    }
    return found;
  }
  toJSON(_arg, ctx) {
    if (!ctx)
      return { source: this.source };
    const source = this.resolve(ctx.doc, ctx);
    if (!source) {
      const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
      throw new ReferenceError(msg);
    }
    return ctx.anchors.get(source).res;
  }
  toString(ctx, _onComment, _onChompKeep) {
    const src = `*${this.source}`;
    if (ctx) {
      anchorIsValid(this.source);
      if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new Error(msg);
      }
      if (ctx.implicitKey)
        return `${src} `;
    }
    return src;
  }
};
function getAliasCount(doc, node, anchors) {
  if (isAlias(node)) {
    const source = node.resolve(doc);
    const anchor = anchors && source && anchors.get(source);
    return anchor ? anchor.count * anchor.aliasCount : 0;
  } else if (isCollection(node)) {
    let count2 = 0;
    for (const item of node.items) {
      const c = getAliasCount(doc, item, anchors);
      if (c > count2)
        count2 = c;
    }
    return count2;
  } else if (isPair(node)) {
    const kc = getAliasCount(doc, node.key, anchors);
    const vc = getAliasCount(doc, node.value, anchors);
    return Math.max(kc, vc);
  }
  return 1;
}

// node_modules/yaml/browser/dist/nodes/Scalar.js
var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";
var Scalar = class extends NodeBase {
  constructor(value) {
    super(SCALAR);
    this.value = value;
  }
  toJSON(arg, ctx) {
    return ctx?.keep ? this.value : toJS(this.value, arg, ctx);
  }
  toString() {
    return String(this.value);
  }
};
Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
Scalar.PLAIN = "PLAIN";
Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";

// node_modules/yaml/browser/dist/doc/createNode.js
var defaultTagPrefix = "tag:yaml.org,2002:";
function findTagObject(value, tagName, tags) {
  if (tagName) {
    const match = tags.filter((t) => t.tag === tagName);
    const tagObj = match.find((t) => !t.format) ?? match[0];
    if (!tagObj)
      throw new Error(`Tag ${tagName} not found`);
    return tagObj;
  }
  return tags.find((t) => t.identify?.(value) && !t.format);
}
function createNode(value, tagName, ctx) {
  if (isDocument(value))
    value = value.contents;
  if (isNode(value))
    return value;
  if (isPair(value)) {
    const map2 = ctx.schema[MAP].createNode?.(ctx.schema, null, ctx);
    map2.items.push(value);
    return map2;
  }
  if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
    value = value.valueOf();
  }
  const { aliasDuplicateObjects, onAnchor, onTagObj, schema: schema4, sourceObjects } = ctx;
  let ref = void 0;
  if (aliasDuplicateObjects && value && typeof value === "object") {
    ref = sourceObjects.get(value);
    if (ref) {
      ref.anchor ?? (ref.anchor = onAnchor(value));
      return new Alias(ref.anchor);
    } else {
      ref = { anchor: null, node: null };
      sourceObjects.set(value, ref);
    }
  }
  if (tagName?.startsWith("!!"))
    tagName = defaultTagPrefix + tagName.slice(2);
  let tagObj = findTagObject(value, tagName, schema4.tags);
  if (!tagObj) {
    if (value && typeof value.toJSON === "function") {
      value = value.toJSON();
    }
    if (!value || typeof value !== "object") {
      const node2 = new Scalar(value);
      if (ref)
        ref.node = node2;
      return node2;
    }
    tagObj = value instanceof Map ? schema4[MAP] : Symbol.iterator in Object(value) ? schema4[SEQ] : schema4[MAP];
  }
  if (onTagObj) {
    onTagObj(tagObj);
    delete ctx.onTagObj;
  }
  const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar(value);
  if (tagName)
    node.tag = tagName;
  else if (!tagObj.default)
    node.tag = tagObj.tag;
  if (ref)
    ref.node = node;
  return node;
}

// node_modules/yaml/browser/dist/nodes/Collection.js
function collectionFromPath(schema4, path, value) {
  let v = value;
  for (let i = path.length - 1; i >= 0; --i) {
    const k = path[i];
    if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
      const a4 = [];
      a4[k] = v;
      v = a4;
    } else {
      v = /* @__PURE__ */ new Map([[k, v]]);
    }
  }
  return createNode(v, void 0, {
    aliasDuplicateObjects: false,
    keepUndefined: false,
    onAnchor: () => {
      throw new Error("This should not happen, please report a bug.");
    },
    schema: schema4,
    sourceObjects: /* @__PURE__ */ new Map()
  });
}
var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;
var Collection = class extends NodeBase {
  constructor(type, schema4) {
    super(type);
    Object.defineProperty(this, "schema", {
      value: schema4,
      configurable: true,
      enumerable: false,
      writable: true
    });
  }
  /**
   * Create a copy of this collection.
   *
   * @param schema - If defined, overwrites the original's schema
   */
  clone(schema4) {
    const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
    if (schema4)
      copy.schema = schema4;
    copy.items = copy.items.map((it2) => isNode(it2) || isPair(it2) ? it2.clone(schema4) : it2);
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /**
   * Adds a value to the collection. For `!!map` and `!!omap` the value must
   * be a Pair instance or a `{ key, value }` object, which may not have a key
   * that already exists in the map.
   */
  addIn(path, value) {
    if (isEmptyPath(path))
      this.add(value);
    else {
      const [key, ...rest] = path;
      const node = this.get(key, true);
      if (isCollection(node))
        node.addIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
  /**
   * Removes a value from the collection.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path) {
    const [key, ...rest] = path;
    if (rest.length === 0)
      return this.delete(key);
    const node = this.get(key, true);
    if (isCollection(node))
      return node.deleteIn(rest);
    else
      throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path, keepScalar) {
    const [key, ...rest] = path;
    const node = this.get(key, true);
    if (rest.length === 0)
      return !keepScalar && isScalar(node) ? node.value : node;
    else
      return isCollection(node) ? node.getIn(rest, keepScalar) : void 0;
  }
  hasAllNullValues(allowScalar) {
    return this.items.every((node) => {
      if (!isPair(node))
        return false;
      const n = node.value;
      return n == null || allowScalar && isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
    });
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   */
  hasIn(path) {
    const [key, ...rest] = path;
    if (rest.length === 0)
      return this.has(key);
    const node = this.get(key, true);
    return isCollection(node) ? node.hasIn(rest) : false;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path, value) {
    const [key, ...rest] = path;
    if (rest.length === 0) {
      this.set(key, value);
    } else {
      const node = this.get(key, true);
      if (isCollection(node))
        node.setIn(rest, value);
      else if (node === void 0 && this.schema)
        this.set(key, collectionFromPath(this.schema, rest, value));
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyComment.js
var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
function indentComment(comment, indent) {
  if (/^\n+$/.test(comment))
    return comment.substring(1);
  return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
}
var lineComment = (str, indent, comment) => str.endsWith("\n") ? indentComment(comment, indent) : comment.includes("\n") ? "\n" + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;

// node_modules/yaml/browser/dist/stringify/foldFlowLines.js
var FOLD_FLOW = "flow";
var FOLD_BLOCK = "block";
var FOLD_QUOTED = "quoted";
function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
  if (!lineWidth || lineWidth < 0)
    return text;
  if (lineWidth < minContentWidth)
    minContentWidth = 0;
  const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
  if (text.length <= endStep)
    return text;
  const folds = [];
  const escapedFolds = {};
  let end = lineWidth - indent.length;
  if (typeof indentAtStart === "number") {
    if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
      folds.push(0);
    else
      end = lineWidth - indentAtStart;
  }
  let split = void 0;
  let prev = void 0;
  let overflow = false;
  let i = -1;
  let escStart = -1;
  let escEnd = -1;
  if (mode === FOLD_BLOCK) {
    i = consumeMoreIndentedLines(text, i, indent.length);
    if (i !== -1)
      end = i + endStep;
  }
  for (let ch; ch = text[i += 1]; ) {
    if (mode === FOLD_QUOTED && ch === "\\") {
      escStart = i;
      switch (text[i + 1]) {
        case "x":
          i += 3;
          break;
        case "u":
          i += 5;
          break;
        case "U":
          i += 9;
          break;
        default:
          i += 1;
      }
      escEnd = i;
    }
    if (ch === "\n") {
      if (mode === FOLD_BLOCK)
        i = consumeMoreIndentedLines(text, i, indent.length);
      end = i + indent.length + endStep;
      split = void 0;
    } else {
      if (ch === " " && prev && prev !== " " && prev !== "\n" && prev !== "	") {
        const next = text[i + 1];
        if (next && next !== " " && next !== "\n" && next !== "	")
          split = i;
      }
      if (i >= end) {
        if (split) {
          folds.push(split);
          end = split + endStep;
          split = void 0;
        } else if (mode === FOLD_QUOTED) {
          while (prev === " " || prev === "	") {
            prev = ch;
            ch = text[i += 1];
            overflow = true;
          }
          const j2 = i > escEnd + 1 ? i - 2 : escStart - 1;
          if (escapedFolds[j2])
            return text;
          folds.push(j2);
          escapedFolds[j2] = true;
          end = j2 + endStep;
          split = void 0;
        } else {
          overflow = true;
        }
      }
    }
    prev = ch;
  }
  if (overflow && onOverflow)
    onOverflow();
  if (folds.length === 0)
    return text;
  if (onFold)
    onFold();
  let res = text.slice(0, folds[0]);
  for (let i2 = 0; i2 < folds.length; ++i2) {
    const fold = folds[i2];
    const end2 = folds[i2 + 1] || text.length;
    if (fold === 0)
      res = `
${indent}${text.slice(0, end2)}`;
    else {
      if (mode === FOLD_QUOTED && escapedFolds[fold])
        res += `${text[fold]}\\`;
      res += `
${indent}${text.slice(fold + 1, end2)}`;
    }
  }
  return res;
}
function consumeMoreIndentedLines(text, i, indent) {
  let end = i;
  let start = i + 1;
  let ch = text[start];
  while (ch === " " || ch === "	") {
    if (i < start + indent) {
      ch = text[++i];
    } else {
      do {
        ch = text[++i];
      } while (ch && ch !== "\n");
      end = i;
      start = i + 1;
      ch = text[start];
    }
  }
  return end;
}

// node_modules/yaml/browser/dist/stringify/stringifyString.js
var getFoldOptions = (ctx, isBlock2) => ({
  indentAtStart: isBlock2 ? ctx.indent.length : ctx.indentAtStart,
  lineWidth: ctx.options.lineWidth,
  minContentWidth: ctx.options.minContentWidth
});
var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
function lineLengthOverLimit(str, lineWidth, indentLength) {
  if (!lineWidth || lineWidth < 0)
    return false;
  const limit = lineWidth - indentLength;
  const strLen = str.length;
  if (strLen <= limit)
    return false;
  for (let i = 0, start = 0; i < strLen; ++i) {
    if (str[i] === "\n") {
      if (i - start > limit)
        return true;
      start = i + 1;
      if (strLen - start <= limit)
        return false;
    }
  }
  return true;
}
function doubleQuotedString(value, ctx) {
  const json2 = JSON.stringify(value);
  if (ctx.options.doubleQuotedAsJSON)
    return json2;
  const { implicitKey } = ctx;
  const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  let str = "";
  let start = 0;
  for (let i = 0, ch = json2[i]; ch; ch = json2[++i]) {
    if (ch === " " && json2[i + 1] === "\\" && json2[i + 2] === "n") {
      str += json2.slice(start, i) + "\\ ";
      i += 1;
      start = i;
      ch = "\\";
    }
    if (ch === "\\")
      switch (json2[i + 1]) {
        case "u":
          {
            str += json2.slice(start, i);
            const code = json2.substr(i + 2, 4);
            switch (code) {
              case "0000":
                str += "\\0";
                break;
              case "0007":
                str += "\\a";
                break;
              case "000b":
                str += "\\v";
                break;
              case "001b":
                str += "\\e";
                break;
              case "0085":
                str += "\\N";
                break;
              case "00a0":
                str += "\\_";
                break;
              case "2028":
                str += "\\L";
                break;
              case "2029":
                str += "\\P";
                break;
              default:
                if (code.substr(0, 2) === "00")
                  str += "\\x" + code.substr(2);
                else
                  str += json2.substr(i, 6);
            }
            i += 5;
            start = i + 1;
          }
          break;
        case "n":
          if (implicitKey || json2[i + 2] === '"' || json2.length < minMultiLineLength) {
            i += 1;
          } else {
            str += json2.slice(start, i) + "\n\n";
            while (json2[i + 2] === "\\" && json2[i + 3] === "n" && json2[i + 4] !== '"') {
              str += "\n";
              i += 2;
            }
            str += indent;
            if (json2[i + 2] === " ")
              str += "\\";
            i += 1;
            start = i + 1;
          }
          break;
        default:
          i += 1;
      }
  }
  str = start ? str + json2.slice(start) : json2;
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_QUOTED, getFoldOptions(ctx, false));
}
function singleQuotedString(value, ctx) {
  if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes("\n") || /[ \t]\n|\n[ \t]/.test(value))
    return doubleQuotedString(value, ctx);
  const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
  const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
  return ctx.implicitKey ? res : foldFlowLines(res, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function quotedString(value, ctx) {
  const { singleQuote } = ctx.options;
  let qs;
  if (singleQuote === false)
    qs = doubleQuotedString;
  else {
    const hasDouble = value.includes('"');
    const hasSingle = value.includes("'");
    if (hasDouble && !hasSingle)
      qs = singleQuotedString;
    else if (hasSingle && !hasDouble)
      qs = doubleQuotedString;
    else
      qs = singleQuote ? singleQuotedString : doubleQuotedString;
  }
  return qs(value, ctx);
}
var blockEndNewlines;
try {
  blockEndNewlines = new RegExp("(^|(?<!\n))\n+(?!\n|$)", "g");
} catch {
  blockEndNewlines = /\n+(?!\n|$)/g;
}
function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
  const { blockQuote, commentString, lineWidth } = ctx.options;
  if (!blockQuote || /\n[\t ]+$/.test(value)) {
    return quotedString(value, ctx);
  }
  const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
  const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.BLOCK_FOLDED ? false : type === Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
  if (!value)
    return literal ? "|\n" : ">\n";
  let chomp;
  let endStart;
  for (endStart = value.length; endStart > 0; --endStart) {
    const ch = value[endStart - 1];
    if (ch !== "\n" && ch !== "	" && ch !== " ")
      break;
  }
  let end = value.substring(endStart);
  const endNlPos = end.indexOf("\n");
  if (endNlPos === -1) {
    chomp = "-";
  } else if (value === end || endNlPos !== end.length - 1) {
    chomp = "+";
    if (onChompKeep)
      onChompKeep();
  } else {
    chomp = "";
  }
  if (end) {
    value = value.slice(0, -end.length);
    if (end[end.length - 1] === "\n")
      end = end.slice(0, -1);
    end = end.replace(blockEndNewlines, `$&${indent}`);
  }
  let startWithSpace = false;
  let startEnd;
  let startNlPos = -1;
  for (startEnd = 0; startEnd < value.length; ++startEnd) {
    const ch = value[startEnd];
    if (ch === " ")
      startWithSpace = true;
    else if (ch === "\n")
      startNlPos = startEnd;
    else
      break;
  }
  let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
  if (start) {
    value = value.substring(start.length);
    start = start.replace(/\n+/g, `$&${indent}`);
  }
  const indentSize = indent ? "2" : "1";
  let header2 = (startWithSpace ? indentSize : "") + chomp;
  if (comment) {
    header2 += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
    if (onComment)
      onComment();
  }
  if (!literal) {
    const foldedValue = value.replace(/\n+/g, "\n$&").replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
    let literalFallback = false;
    const foldOptions = getFoldOptions(ctx, true);
    if (blockQuote !== "folded" && type !== Scalar.BLOCK_FOLDED) {
      foldOptions.onOverflow = () => {
        literalFallback = true;
      };
    }
    const body = foldFlowLines(`${start}${foldedValue}${end}`, indent, FOLD_BLOCK, foldOptions);
    if (!literalFallback)
      return `>${header2}
${indent}${body}`;
  }
  value = value.replace(/\n+/g, `$&${indent}`);
  return `|${header2}
${indent}${start}${value}${end}`;
}
function plainString(item, ctx, onComment, onChompKeep) {
  const { type, value } = item;
  const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
  if (implicitKey && value.includes("\n") || inFlow && /[[\]{},]/.test(value)) {
    return quotedString(value, ctx);
  }
  if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
    return implicitKey || inFlow || !value.includes("\n") ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
  }
  if (!implicitKey && !inFlow && type !== Scalar.PLAIN && value.includes("\n")) {
    return blockString(item, ctx, onComment, onChompKeep);
  }
  if (containsDocumentMarker(value)) {
    if (indent === "") {
      ctx.forceBlockIndent = true;
      return blockString(item, ctx, onComment, onChompKeep);
    } else if (implicitKey && indent === indentStep) {
      return quotedString(value, ctx);
    }
  }
  const str = value.replace(/\n+/g, `$&
${indent}`);
  if (actualString) {
    const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
    const { compat, tags } = ctx.doc.schema;
    if (tags.some(test) || compat?.some(test))
      return quotedString(value, ctx);
  }
  return implicitKey ? str : foldFlowLines(str, indent, FOLD_FLOW, getFoldOptions(ctx, false));
}
function stringifyString(item, ctx, onComment, onChompKeep) {
  const { implicitKey, inFlow } = ctx;
  const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
  let { type } = item;
  if (type !== Scalar.QUOTE_DOUBLE) {
    if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
      type = Scalar.QUOTE_DOUBLE;
  }
  const _stringify = (_type) => {
    switch (_type) {
      case Scalar.BLOCK_FOLDED:
      case Scalar.BLOCK_LITERAL:
        return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
      case Scalar.QUOTE_DOUBLE:
        return doubleQuotedString(ss.value, ctx);
      case Scalar.QUOTE_SINGLE:
        return singleQuotedString(ss.value, ctx);
      case Scalar.PLAIN:
        return plainString(ss, ctx, onComment, onChompKeep);
      default:
        return null;
    }
  };
  let res = _stringify(type);
  if (res === null) {
    const { defaultKeyType, defaultStringType } = ctx.options;
    const t = implicitKey && defaultKeyType || defaultStringType;
    res = _stringify(t);
    if (res === null)
      throw new Error(`Unsupported default string type ${t}`);
  }
  return res;
}

// node_modules/yaml/browser/dist/stringify/stringify.js
function createStringifyContext(doc, options) {
  const opt = Object.assign({
    blockQuote: true,
    commentString: stringifyComment,
    defaultKeyType: null,
    defaultStringType: "PLAIN",
    directives: null,
    doubleQuotedAsJSON: false,
    doubleQuotedMinMultiLineLength: 40,
    falseStr: "false",
    flowCollectionPadding: true,
    indentSeq: true,
    lineWidth: 80,
    minContentWidth: 20,
    nullStr: "null",
    simpleKeys: false,
    singleQuote: null,
    trailingComma: false,
    trueStr: "true",
    verifyAliasOrder: true
  }, doc.schema.toStringOptions, options);
  let inFlow;
  switch (opt.collectionStyle) {
    case "block":
      inFlow = false;
      break;
    case "flow":
      inFlow = true;
      break;
    default:
      inFlow = null;
  }
  return {
    anchors: /* @__PURE__ */ new Set(),
    doc,
    flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
    indent: "",
    indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
    inFlow,
    options: opt
  };
}
function getTagObject(tags, item) {
  if (item.tag) {
    const match = tags.filter((t) => t.tag === item.tag);
    if (match.length > 0)
      return match.find((t) => t.format === item.format) ?? match[0];
  }
  let tagObj = void 0;
  let obj;
  if (isScalar(item)) {
    obj = item.value;
    let match = tags.filter((t) => t.identify?.(obj));
    if (match.length > 1) {
      const testMatch = match.filter((t) => t.test);
      if (testMatch.length > 0)
        match = testMatch;
    }
    tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
  } else {
    obj = item;
    tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
  }
  if (!tagObj) {
    const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
    throw new Error(`Tag not resolved for ${name} value`);
  }
  return tagObj;
}
function stringifyProps(node, tagObj, { anchors, doc }) {
  if (!doc.directives)
    return "";
  const props = [];
  const anchor = (isScalar(node) || isCollection(node)) && node.anchor;
  if (anchor && anchorIsValid(anchor)) {
    anchors.add(anchor);
    props.push(`&${anchor}`);
  }
  const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
  if (tag)
    props.push(doc.directives.tagString(tag));
  return props.join(" ");
}
function stringify(item, ctx, onComment, onChompKeep) {
  if (isPair(item))
    return item.toString(ctx, onComment, onChompKeep);
  if (isAlias(item)) {
    if (ctx.doc.directives)
      return item.toString(ctx);
    if (ctx.resolvedAliases?.has(item)) {
      throw new TypeError(`Cannot stringify circular structure without alias nodes`);
    } else {
      if (ctx.resolvedAliases)
        ctx.resolvedAliases.add(item);
      else
        ctx.resolvedAliases = /* @__PURE__ */ new Set([item]);
      item = item.resolve(ctx.doc);
    }
  }
  let tagObj = void 0;
  const node = isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
  tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
  const props = stringifyProps(node, tagObj, ctx);
  if (props.length > 0)
    ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
  const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : isScalar(node) ? stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
  if (!props)
    return str;
  return isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
}

// node_modules/yaml/browser/dist/stringify/stringifyPair.js
function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
  const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
  let keyComment = isNode(key) && key.comment || null;
  if (simpleKeys) {
    if (keyComment) {
      throw new Error("With simple keys, key nodes cannot have comments");
    }
    if (isCollection(key) || !isNode(key) && typeof key === "object") {
      const msg = "With simple keys, collection cannot be used as a key value";
      throw new Error(msg);
    }
  }
  let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || isCollection(key) || (isScalar(key) ? key.type === Scalar.BLOCK_FOLDED || key.type === Scalar.BLOCK_LITERAL : typeof key === "object"));
  ctx = Object.assign({}, ctx, {
    allNullValues: false,
    implicitKey: !explicitKey && (simpleKeys || !allNullValues),
    indent: indent + indentStep
  });
  let keyCommentDone = false;
  let chompKeep = false;
  let str = stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
  if (!explicitKey && !ctx.inFlow && str.length > 1024) {
    if (simpleKeys)
      throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
    explicitKey = true;
  }
  if (ctx.inFlow) {
    if (allNullValues || value == null) {
      if (keyCommentDone && onComment)
        onComment();
      return str === "" ? "?" : explicitKey ? `? ${str}` : str;
    }
  } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
    str = `? ${str}`;
    if (keyComment && !keyCommentDone) {
      str += lineComment(str, ctx.indent, commentString(keyComment));
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str;
  }
  if (keyCommentDone)
    keyComment = null;
  if (explicitKey) {
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
    str = `? ${str}
${indent}:`;
  } else {
    str = `${str}:`;
    if (keyComment)
      str += lineComment(str, ctx.indent, commentString(keyComment));
  }
  let vsb, vcb, valueComment;
  if (isNode(value)) {
    vsb = !!value.spaceBefore;
    vcb = value.commentBefore;
    valueComment = value.comment;
  } else {
    vsb = false;
    vcb = null;
    valueComment = null;
    if (value && typeof value === "object")
      value = doc.createNode(value);
  }
  ctx.implicitKey = false;
  if (!explicitKey && !keyComment && isScalar(value))
    ctx.indentAtStart = str.length + 1;
  chompKeep = false;
  if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && isSeq(value) && !value.flow && !value.tag && !value.anchor) {
    ctx.indent = ctx.indent.substring(2);
  }
  let valueCommentDone = false;
  const valueStr = stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
  let ws = " ";
  if (keyComment || vsb || vcb) {
    ws = vsb ? "\n" : "";
    if (vcb) {
      const cs2 = commentString(vcb);
      ws += `
${indentComment(cs2, ctx.indent)}`;
    }
    if (valueStr === "" && !ctx.inFlow) {
      if (ws === "\n" && valueComment)
        ws = "\n\n";
    } else {
      ws += `
${ctx.indent}`;
    }
  } else if (!explicitKey && isCollection(value)) {
    const vs0 = valueStr[0];
    const nl0 = valueStr.indexOf("\n");
    const hasNewline = nl0 !== -1;
    const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
    if (hasNewline || !flow) {
      let hasPropsLine = false;
      if (hasNewline && (vs0 === "&" || vs0 === "!")) {
        let sp0 = valueStr.indexOf(" ");
        if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
          sp0 = valueStr.indexOf(" ", sp0 + 1);
        }
        if (sp0 === -1 || nl0 < sp0)
          hasPropsLine = true;
      }
      if (!hasPropsLine)
        ws = `
${ctx.indent}`;
    }
  } else if (valueStr === "" || valueStr[0] === "\n") {
    ws = "";
  }
  str += ws + valueStr;
  if (ctx.inFlow) {
    if (valueCommentDone && onComment)
      onComment();
  } else if (valueComment && !valueCommentDone) {
    str += lineComment(str, ctx.indent, commentString(valueComment));
  } else if (chompKeep && onChompKeep) {
    onChompKeep();
  }
  return str;
}

// node_modules/yaml/browser/dist/log.js
function warn(logLevel, warning) {
  if (logLevel === "debug" || logLevel === "warn") {
    console.warn(warning);
  }
}

// node_modules/yaml/browser/dist/schema/yaml-1.1/merge.js
var MERGE_KEY = "<<";
var merge = {
  identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
  default: "key",
  tag: "tag:yaml.org,2002:merge",
  test: /^<<$/,
  resolve: () => Object.assign(new Scalar(Symbol(MERGE_KEY)), {
    addToJSMap: addMergeToJSMap
  }),
  stringify: () => MERGE_KEY
};
var isMergeKey = (ctx, key) => (merge.identify(key) || isScalar(key) && (!key.type || key.type === Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
function addMergeToJSMap(ctx, map2, value) {
  const source = resolveAliasValue(ctx, value);
  if (isSeq(source))
    for (const it2 of source.items)
      mergeValue(ctx, map2, it2);
  else if (Array.isArray(source))
    for (const it2 of source)
      mergeValue(ctx, map2, it2);
  else
    mergeValue(ctx, map2, source);
}
function mergeValue(ctx, map2, value) {
  const source = resolveAliasValue(ctx, value);
  if (!isMap(source))
    throw new Error("Merge sources must be maps or map aliases");
  const srcMap = source.toJSON(null, ctx, Map);
  for (const [key, value2] of srcMap) {
    if (map2 instanceof Map) {
      if (!map2.has(key))
        map2.set(key, value2);
    } else if (map2 instanceof Set) {
      map2.add(key);
    } else if (!Object.prototype.hasOwnProperty.call(map2, key)) {
      Object.defineProperty(map2, key, {
        value: value2,
        writable: true,
        enumerable: true,
        configurable: true
      });
    }
  }
  return map2;
}
function resolveAliasValue(ctx, value) {
  return ctx && isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
}

// node_modules/yaml/browser/dist/nodes/addPairToJSMap.js
function addPairToJSMap(ctx, map2, { key, value }) {
  if (isNode(key) && key.addToJSMap)
    key.addToJSMap(ctx, map2, value);
  else if (isMergeKey(ctx, key))
    addMergeToJSMap(ctx, map2, value);
  else {
    const jsKey = toJS(key, "", ctx);
    if (map2 instanceof Map) {
      map2.set(jsKey, toJS(value, jsKey, ctx));
    } else if (map2 instanceof Set) {
      map2.add(jsKey);
    } else {
      const stringKey = stringifyKey(key, jsKey, ctx);
      const jsValue = toJS(value, stringKey, ctx);
      if (stringKey in map2)
        Object.defineProperty(map2, stringKey, {
          value: jsValue,
          writable: true,
          enumerable: true,
          configurable: true
        });
      else
        map2[stringKey] = jsValue;
    }
  }
  return map2;
}
function stringifyKey(key, jsKey, ctx) {
  if (jsKey === null)
    return "";
  if (typeof jsKey !== "object")
    return String(jsKey);
  if (isNode(key) && ctx?.doc) {
    const strCtx = createStringifyContext(ctx.doc, {});
    strCtx.anchors = /* @__PURE__ */ new Set();
    for (const node of ctx.anchors.keys())
      strCtx.anchors.add(node.anchor);
    strCtx.inFlow = true;
    strCtx.inStringifyKey = true;
    const strKey = key.toString(strCtx);
    if (!ctx.mapKeyWarned) {
      let jsonStr = JSON.stringify(strKey);
      if (jsonStr.length > 40)
        jsonStr = jsonStr.substring(0, 36) + '..."';
      warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
      ctx.mapKeyWarned = true;
    }
    return strKey;
  }
  return JSON.stringify(jsKey);
}

// node_modules/yaml/browser/dist/nodes/Pair.js
function createPair(key, value, ctx) {
  const k = createNode(key, void 0, ctx);
  const v = createNode(value, void 0, ctx);
  return new Pair(k, v);
}
var Pair = class _Pair {
  constructor(key, value = null) {
    Object.defineProperty(this, NODE_TYPE, { value: PAIR });
    this.key = key;
    this.value = value;
  }
  clone(schema4) {
    let { key, value } = this;
    if (isNode(key))
      key = key.clone(schema4);
    if (isNode(value))
      value = value.clone(schema4);
    return new _Pair(key, value);
  }
  toJSON(_2, ctx) {
    const pair = ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    return addPairToJSMap(ctx, pair, this);
  }
  toString(ctx, onComment, onChompKeep) {
    return ctx?.doc ? stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyCollection.js
function stringifyCollection(collection, ctx, options) {
  const flow = ctx.inFlow ?? collection.flow;
  const stringify5 = flow ? stringifyFlowCollection : stringifyBlockCollection;
  return stringify5(collection, ctx, options);
}
function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
  const { indent, options: { commentString } } = ctx;
  const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
  let chompKeep = false;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment2 = null;
    if (isNode(item)) {
      if (!chompKeep && item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
      if (item.comment)
        comment2 = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (!chompKeep && ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
      }
    }
    chompKeep = false;
    let str2 = stringify(item, itemCtx, () => comment2 = null, () => chompKeep = true);
    if (comment2)
      str2 += lineComment(str2, itemIndent, commentString(comment2));
    if (chompKeep && comment2)
      chompKeep = false;
    lines.push(blockItemPrefix + str2);
  }
  let str;
  if (lines.length === 0) {
    str = flowChars.start + flowChars.end;
  } else {
    str = lines[0];
    for (let i = 1; i < lines.length; ++i) {
      const line = lines[i];
      str += line ? `
${indent}${line}` : "\n";
    }
  }
  if (comment) {
    str += "\n" + indentComment(commentString(comment), indent);
    if (onComment)
      onComment();
  } else if (chompKeep && onChompKeep)
    onChompKeep();
  return str;
}
function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
  const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
  itemIndent += indentStep;
  const itemCtx = Object.assign({}, ctx, {
    indent: itemIndent,
    inFlow: true,
    type: null
  });
  let reqNewline = false;
  let linesAtValue = 0;
  const lines = [];
  for (let i = 0; i < items.length; ++i) {
    const item = items[i];
    let comment = null;
    if (isNode(item)) {
      if (item.spaceBefore)
        lines.push("");
      addCommentBefore(ctx, lines, item.commentBefore, false);
      if (item.comment)
        comment = item.comment;
    } else if (isPair(item)) {
      const ik = isNode(item.key) ? item.key : null;
      if (ik) {
        if (ik.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, ik.commentBefore, false);
        if (ik.comment)
          reqNewline = true;
      }
      const iv = isNode(item.value) ? item.value : null;
      if (iv) {
        if (iv.comment)
          comment = iv.comment;
        if (iv.commentBefore)
          reqNewline = true;
      } else if (item.value == null && ik?.comment) {
        comment = ik.comment;
      }
    }
    if (comment)
      reqNewline = true;
    let str = stringify(item, itemCtx, () => comment = null);
    reqNewline || (reqNewline = lines.length > linesAtValue || str.includes("\n"));
    if (i < items.length - 1) {
      str += ",";
    } else if (ctx.options.trailingComma) {
      if (ctx.options.lineWidth > 0) {
        reqNewline || (reqNewline = lines.reduce((sum2, line) => sum2 + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
      }
      if (reqNewline) {
        str += ",";
      }
    }
    if (comment)
      str += lineComment(str, itemIndent, commentString(comment));
    lines.push(str);
    linesAtValue = lines.length;
  }
  const { start, end } = flowChars;
  if (lines.length === 0) {
    return start + end;
  } else {
    if (!reqNewline) {
      const len = lines.reduce((sum2, line) => sum2 + line.length + 2, 2);
      reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
    }
    if (reqNewline) {
      let str = start;
      for (const line of lines)
        str += line ? `
${indentStep}${indent}${line}` : "\n";
      return `${str}
${indent}${end}`;
    } else {
      return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
    }
  }
}
function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
  if (comment && chompKeep)
    comment = comment.replace(/^\n+/, "");
  if (comment) {
    const ic = indentComment(commentString(comment), indent);
    lines.push(ic.trimStart());
  }
}

// node_modules/yaml/browser/dist/nodes/YAMLMap.js
function findPair(items, key) {
  const k = isScalar(key) ? key.value : key;
  for (const it2 of items) {
    if (isPair(it2)) {
      if (it2.key === key || it2.key === k)
        return it2;
      if (isScalar(it2.key) && it2.key.value === k)
        return it2;
    }
  }
  return void 0;
}
var YAMLMap = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:map";
  }
  constructor(schema4) {
    super(MAP, schema4);
    this.items = [];
  }
  /**
   * A generic collection parsing method that can be extended
   * to other node classes that inherit from YAMLMap
   */
  static from(schema4, obj, ctx) {
    const { keepUndefined, replacer } = ctx;
    const map2 = new this(schema4);
    const add = (key, value) => {
      if (typeof replacer === "function")
        value = replacer.call(obj, key, value);
      else if (Array.isArray(replacer) && !replacer.includes(key))
        return;
      if (value !== void 0 || keepUndefined)
        map2.items.push(createPair(key, value, ctx));
    };
    if (obj instanceof Map) {
      for (const [key, value] of obj)
        add(key, value);
    } else if (obj && typeof obj === "object") {
      for (const key of Object.keys(obj))
        add(key, obj[key]);
    }
    if (typeof schema4.sortMapEntries === "function") {
      map2.items.sort(schema4.sortMapEntries);
    }
    return map2;
  }
  /**
   * Adds a value to the collection.
   *
   * @param overwrite - If not set `true`, using a key that is already in the
   *   collection will throw. Otherwise, overwrites the previous value.
   */
  add(pair, overwrite) {
    let _pair;
    if (isPair(pair))
      _pair = pair;
    else if (!pair || typeof pair !== "object" || !("key" in pair)) {
      _pair = new Pair(pair, pair?.value);
    } else
      _pair = new Pair(pair.key, pair.value);
    const prev = findPair(this.items, _pair.key);
    const sortEntries = this.schema?.sortMapEntries;
    if (prev) {
      if (!overwrite)
        throw new Error(`Key ${_pair.key} already set`);
      if (isScalar(prev.value) && isScalarValue(_pair.value))
        prev.value.value = _pair.value;
      else
        prev.value = _pair.value;
    } else if (sortEntries) {
      const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
      if (i === -1)
        this.items.push(_pair);
      else
        this.items.splice(i, 0, _pair);
    } else {
      this.items.push(_pair);
    }
  }
  delete(key) {
    const it2 = findPair(this.items, key);
    if (!it2)
      return false;
    const del = this.items.splice(this.items.indexOf(it2), 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const it2 = findPair(this.items, key);
    const node = it2?.value;
    return (!keepScalar && isScalar(node) ? node.value : node) ?? void 0;
  }
  has(key) {
    return !!findPair(this.items, key);
  }
  set(key, value) {
    this.add(new Pair(key, value), true);
  }
  /**
   * @param ctx - Conversion context, originally set in Document#toJS()
   * @param {Class} Type - If set, forces the returned collection type
   * @returns Instance of Type, Map, or Object
   */
  toJSON(_2, ctx, Type) {
    const map2 = Type ? new Type() : ctx?.mapAsMap ? /* @__PURE__ */ new Map() : {};
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const item of this.items)
      addPairToJSMap(ctx, map2, item);
    return map2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    for (const item of this.items) {
      if (!isPair(item))
        throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
    }
    if (!ctx.allNullValues && this.hasAllNullValues(false))
      ctx = Object.assign({}, ctx, { allNullValues: true });
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "",
      flowChars: { start: "{", end: "}" },
      itemIndent: ctx.indent || "",
      onChompKeep,
      onComment
    });
  }
};

// node_modules/yaml/browser/dist/schema/common/map.js
var map = {
  collection: "map",
  default: true,
  nodeClass: YAMLMap,
  tag: "tag:yaml.org,2002:map",
  resolve(map2, onError) {
    if (!isMap(map2))
      onError("Expected a mapping for this tag");
    return map2;
  },
  createNode: (schema4, obj, ctx) => YAMLMap.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/nodes/YAMLSeq.js
var YAMLSeq = class extends Collection {
  static get tagName() {
    return "tag:yaml.org,2002:seq";
  }
  constructor(schema4) {
    super(SEQ, schema4);
    this.items = [];
  }
  add(value) {
    this.items.push(value);
  }
  /**
   * Removes a value from the collection.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   *
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return false;
    const del = this.items.splice(idx, 1);
    return del.length > 0;
  }
  get(key, keepScalar) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      return void 0;
    const it2 = this.items[idx];
    return !keepScalar && isScalar(it2) ? it2.value : it2;
  }
  /**
   * Checks if the collection includes a value with the key `key`.
   *
   * `key` must contain a representation of an integer for this to succeed.
   * It may be wrapped in a `Scalar`.
   */
  has(key) {
    const idx = asItemIndex(key);
    return typeof idx === "number" && idx < this.items.length;
  }
  /**
   * Sets a value in this collection. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   *
   * If `key` does not contain a representation of an integer, this will throw.
   * It may be wrapped in a `Scalar`.
   */
  set(key, value) {
    const idx = asItemIndex(key);
    if (typeof idx !== "number")
      throw new Error(`Expected a valid index, not ${key}.`);
    const prev = this.items[idx];
    if (isScalar(prev) && isScalarValue(value))
      prev.value = value;
    else
      this.items[idx] = value;
  }
  toJSON(_2, ctx) {
    const seq2 = [];
    if (ctx?.onCreate)
      ctx.onCreate(seq2);
    let i = 0;
    for (const item of this.items)
      seq2.push(toJS(item, String(i++), ctx));
    return seq2;
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    return stringifyCollection(this, ctx, {
      blockItemPrefix: "- ",
      flowChars: { start: "[", end: "]" },
      itemIndent: (ctx.indent || "") + "  ",
      onChompKeep,
      onComment
    });
  }
  static from(schema4, obj, ctx) {
    const { replacer } = ctx;
    const seq2 = new this(schema4);
    if (obj && Symbol.iterator in Object(obj)) {
      let i = 0;
      for (let it2 of obj) {
        if (typeof replacer === "function") {
          const key = obj instanceof Set ? it2 : String(i++);
          it2 = replacer.call(obj, key, it2);
        }
        seq2.items.push(createNode(it2, void 0, ctx));
      }
    }
    return seq2;
  }
};
function asItemIndex(key) {
  let idx = isScalar(key) ? key.value : key;
  if (idx && typeof idx === "string")
    idx = Number(idx);
  return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
}

// node_modules/yaml/browser/dist/schema/common/seq.js
var seq = {
  collection: "seq",
  default: true,
  nodeClass: YAMLSeq,
  tag: "tag:yaml.org,2002:seq",
  resolve(seq2, onError) {
    if (!isSeq(seq2))
      onError("Expected a sequence for this tag");
    return seq2;
  },
  createNode: (schema4, obj, ctx) => YAMLSeq.from(schema4, obj, ctx)
};

// node_modules/yaml/browser/dist/schema/common/string.js
var string = {
  identify: (value) => typeof value === "string",
  default: true,
  tag: "tag:yaml.org,2002:str",
  resolve: (str) => str,
  stringify(item, ctx, onComment, onChompKeep) {
    ctx = Object.assign({ actualString: true }, ctx);
    return stringifyString(item, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/common/null.js
var nullTag = {
  identify: (value) => value == null,
  createNode: () => new Scalar(null),
  default: true,
  tag: "tag:yaml.org,2002:null",
  test: /^(?:~|[Nn]ull|NULL)?$/,
  resolve: () => new Scalar(null),
  stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
};

// node_modules/yaml/browser/dist/schema/core/bool.js
var boolTag = {
  identify: (value) => typeof value === "boolean",
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
  resolve: (str) => new Scalar(str[0] === "t" || str[0] === "T"),
  stringify({ source, value }, ctx) {
    if (source && boolTag.test.test(source)) {
      const sv = source[0] === "t" || source[0] === "T";
      if (value === sv)
        return source;
    }
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyNumber.js
function stringifyNumber({ format: format2, minFractionDigits, tag, value }) {
  if (typeof value === "bigint")
    return String(value);
  const num = typeof value === "number" ? value : Number(value);
  if (!isFinite(num))
    return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
  let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
  if (!format2 && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
    let i = n.indexOf(".");
    if (i < 0) {
      i = n.length;
      n += ".";
    }
    let d = minFractionDigits - (n.length - i - 1);
    while (d-- > 0)
      n += "0";
  }
  return n;
}

// node_modules/yaml/browser/dist/schema/core/float.js
var floatNaN = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str));
    const dot2 = str.indexOf(".");
    if (dot2 !== -1 && str[str.length - 1] === "0")
      node.minFractionDigits = str.length - dot2 - 1;
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/core/int.js
var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
function intStringify(node, radix, prefix) {
  const { value } = node;
  if (intIdentify(value) && value >= 0)
    return prefix + value.toString(radix);
  return stringifyNumber(node);
}
var intOct = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^0o[0-7]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
  stringify: (node) => intStringify(node, 8, "0o")
};
var int = {
  identify: intIdentify,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex = {
  identify: (value) => intIdentify(value) && value >= 0,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^0x[0-9a-fA-F]+$/,
  resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
  stringify: (node) => intStringify(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/core/schema.js
var schema = [
  map,
  seq,
  string,
  nullTag,
  boolTag,
  intOct,
  int,
  intHex,
  floatNaN,
  floatExp,
  float
];

// node_modules/yaml/browser/dist/schema/json/schema.js
function intIdentify2(value) {
  return typeof value === "bigint" || Number.isInteger(value);
}
var stringifyJSON = ({ value }) => JSON.stringify(value);
var jsonScalars = [
  {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify: stringifyJSON
  },
  {
    identify: (value) => value == null,
    createNode: () => new Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^null$/,
    resolve: () => null,
    stringify: stringifyJSON
  },
  {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^true$|^false$/,
    resolve: (str) => str === "true",
    stringify: stringifyJSON
  },
  {
    identify: intIdentify2,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^-?(?:0|[1-9][0-9]*)$/,
    resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
    stringify: ({ value }) => intIdentify2(value) ? value.toString() : JSON.stringify(value)
  },
  {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
    resolve: (str) => parseFloat(str),
    stringify: stringifyJSON
  }
];
var jsonError = {
  default: true,
  tag: "",
  test: /^/,
  resolve(str, onError) {
    onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
    return str;
  }
};
var schema2 = [map, seq].concat(jsonScalars, jsonError);

// node_modules/yaml/browser/dist/schema/yaml-1.1/binary.js
var binary = {
  identify: (value) => value instanceof Uint8Array,
  // Buffer inherits from Uint8Array
  default: false,
  tag: "tag:yaml.org,2002:binary",
  /**
   * Returns a Buffer in node and an Uint8Array in browsers
   *
   * To use the resulting buffer as an image, you'll want to do something like:
   *
   *   const blob = new Blob([buffer], { type: 'image/jpeg' })
   *   document.querySelector('#photo').src = URL.createObjectURL(blob)
   */
  resolve(src, onError) {
    if (typeof atob === "function") {
      const str = atob(src.replace(/[\n\r]/g, ""));
      const buffer = new Uint8Array(str.length);
      for (let i = 0; i < str.length; ++i)
        buffer[i] = str.charCodeAt(i);
      return buffer;
    } else {
      onError("This environment does not support reading binary tags; either Buffer or atob is required");
      return src;
    }
  },
  stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
    if (!value)
      return "";
    const buf = value;
    let str;
    if (typeof btoa === "function") {
      let s = "";
      for (let i = 0; i < buf.length; ++i)
        s += String.fromCharCode(buf[i]);
      str = btoa(s);
    } else {
      throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
    }
    type ?? (type = Scalar.BLOCK_LITERAL);
    if (type !== Scalar.QUOTE_DOUBLE) {
      const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
      const n = Math.ceil(str.length / lineWidth);
      const lines = new Array(n);
      for (let i = 0, o = 0; i < n; ++i, o += lineWidth) {
        lines[i] = str.substr(o, lineWidth);
      }
      str = lines.join(type === Scalar.BLOCK_LITERAL ? "\n" : " ");
    }
    return stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/pairs.js
function resolvePairs(seq2, onError) {
  if (isSeq(seq2)) {
    for (let i = 0; i < seq2.items.length; ++i) {
      let item = seq2.items[i];
      if (isPair(item))
        continue;
      else if (isMap(item)) {
        if (item.items.length > 1)
          onError("Each pair must have its own sequence indicator");
        const pair = item.items[0] || new Pair(new Scalar(null));
        if (item.commentBefore)
          pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
        if (item.comment) {
          const cn2 = pair.value ?? pair.key;
          cn2.comment = cn2.comment ? `${item.comment}
${cn2.comment}` : item.comment;
        }
        item = pair;
      }
      seq2.items[i] = isPair(item) ? item : new Pair(item);
    }
  } else
    onError("Expected a sequence for this tag");
  return seq2;
}
function createPairs(schema4, iterable, ctx) {
  const { replacer } = ctx;
  const pairs2 = new YAMLSeq(schema4);
  pairs2.tag = "tag:yaml.org,2002:pairs";
  let i = 0;
  if (iterable && Symbol.iterator in Object(iterable))
    for (let it2 of iterable) {
      if (typeof replacer === "function")
        it2 = replacer.call(iterable, String(i++), it2);
      let key, value;
      if (Array.isArray(it2)) {
        if (it2.length === 2) {
          key = it2[0];
          value = it2[1];
        } else
          throw new TypeError(`Expected [key, value] tuple: ${it2}`);
      } else if (it2 && it2 instanceof Object) {
        const keys = Object.keys(it2);
        if (keys.length === 1) {
          key = keys[0];
          value = it2[key];
        } else {
          throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
        }
      } else {
        key = it2;
      }
      pairs2.items.push(createPair(key, value, ctx));
    }
  return pairs2;
}
var pairs = {
  collection: "seq",
  default: false,
  tag: "tag:yaml.org,2002:pairs",
  resolve: resolvePairs,
  createNode: createPairs
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/omap.js
var YAMLOMap = class _YAMLOMap extends YAMLSeq {
  constructor() {
    super();
    this.add = YAMLMap.prototype.add.bind(this);
    this.delete = YAMLMap.prototype.delete.bind(this);
    this.get = YAMLMap.prototype.get.bind(this);
    this.has = YAMLMap.prototype.has.bind(this);
    this.set = YAMLMap.prototype.set.bind(this);
    this.tag = _YAMLOMap.tag;
  }
  /**
   * If `ctx` is given, the return type is actually `Map<unknown, unknown>`,
   * but TypeScript won't allow widening the signature of a child method.
   */
  toJSON(_2, ctx) {
    if (!ctx)
      return super.toJSON(_2);
    const map2 = /* @__PURE__ */ new Map();
    if (ctx?.onCreate)
      ctx.onCreate(map2);
    for (const pair of this.items) {
      let key, value;
      if (isPair(pair)) {
        key = toJS(pair.key, "", ctx);
        value = toJS(pair.value, key, ctx);
      } else {
        key = toJS(pair, "", ctx);
      }
      if (map2.has(key))
        throw new Error("Ordered maps must not include duplicate keys");
      map2.set(key, value);
    }
    return map2;
  }
  static from(schema4, iterable, ctx) {
    const pairs2 = createPairs(schema4, iterable, ctx);
    const omap2 = new this();
    omap2.items = pairs2.items;
    return omap2;
  }
};
YAMLOMap.tag = "tag:yaml.org,2002:omap";
var omap = {
  collection: "seq",
  identify: (value) => value instanceof Map,
  nodeClass: YAMLOMap,
  default: false,
  tag: "tag:yaml.org,2002:omap",
  resolve(seq2, onError) {
    const pairs2 = resolvePairs(seq2, onError);
    const seenKeys = [];
    for (const { key } of pairs2.items) {
      if (isScalar(key)) {
        if (seenKeys.includes(key.value)) {
          onError(`Ordered maps must not include duplicate keys: ${key.value}`);
        } else {
          seenKeys.push(key.value);
        }
      }
    }
    return Object.assign(new YAMLOMap(), pairs2);
  },
  createNode: (schema4, iterable, ctx) => YAMLOMap.from(schema4, iterable, ctx)
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/bool.js
function boolStringify({ value, source }, ctx) {
  const boolObj = value ? trueTag : falseTag;
  if (source && boolObj.test.test(source))
    return source;
  return value ? ctx.options.trueStr : ctx.options.falseStr;
}
var trueTag = {
  identify: (value) => value === true,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
  resolve: () => new Scalar(true),
  stringify: boolStringify
};
var falseTag = {
  identify: (value) => value === false,
  default: true,
  tag: "tag:yaml.org,2002:bool",
  test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
  resolve: () => new Scalar(false),
  stringify: boolStringify
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/float.js
var floatNaN2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
  resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
  stringify: stringifyNumber
};
var floatExp2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "EXP",
  test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
  resolve: (str) => parseFloat(str.replace(/_/g, "")),
  stringify(node) {
    const num = Number(node.value);
    return isFinite(num) ? num.toExponential() : stringifyNumber(node);
  }
};
var float2 = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
  resolve(str) {
    const node = new Scalar(parseFloat(str.replace(/_/g, "")));
    const dot2 = str.indexOf(".");
    if (dot2 !== -1) {
      const f = str.substring(dot2 + 1).replace(/_/g, "");
      if (f[f.length - 1] === "0")
        node.minFractionDigits = f.length;
    }
    return node;
  },
  stringify: stringifyNumber
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/int.js
var intIdentify3 = (value) => typeof value === "bigint" || Number.isInteger(value);
function intResolve2(str, offset, radix, { intAsBigInt }) {
  const sign = str[0];
  if (sign === "-" || sign === "+")
    offset += 1;
  str = str.substring(offset).replace(/_/g, "");
  if (intAsBigInt) {
    switch (radix) {
      case 2:
        str = `0b${str}`;
        break;
      case 8:
        str = `0o${str}`;
        break;
      case 16:
        str = `0x${str}`;
        break;
    }
    const n2 = BigInt(str);
    return sign === "-" ? BigInt(-1) * n2 : n2;
  }
  const n = parseInt(str, radix);
  return sign === "-" ? -1 * n : n;
}
function intStringify2(node, radix, prefix) {
  const { value } = node;
  if (intIdentify3(value)) {
    const str = value.toString(radix);
    return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
  }
  return stringifyNumber(node);
}
var intBin = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "BIN",
  test: /^[-+]?0b[0-1_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 2, opt),
  stringify: (node) => intStringify2(node, 2, "0b")
};
var intOct2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "OCT",
  test: /^[-+]?0[0-7_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 1, 8, opt),
  stringify: (node) => intStringify2(node, 8, "0")
};
var int2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  test: /^[-+]?[0-9][0-9_]*$/,
  resolve: (str, _onError, opt) => intResolve2(str, 0, 10, opt),
  stringify: stringifyNumber
};
var intHex2 = {
  identify: intIdentify3,
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "HEX",
  test: /^[-+]?0x[0-9a-fA-F_]+$/,
  resolve: (str, _onError, opt) => intResolve2(str, 2, 16, opt),
  stringify: (node) => intStringify2(node, 16, "0x")
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/set.js
var YAMLSet = class _YAMLSet extends YAMLMap {
  constructor(schema4) {
    super(schema4);
    this.tag = _YAMLSet.tag;
  }
  add(key) {
    let pair;
    if (isPair(key))
      pair = key;
    else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
      pair = new Pair(key.key, null);
    else
      pair = new Pair(key, null);
    const prev = findPair(this.items, pair.key);
    if (!prev)
      this.items.push(pair);
  }
  /**
   * If `keepPair` is `true`, returns the Pair matching `key`.
   * Otherwise, returns the value of that Pair's key.
   */
  get(key, keepPair) {
    const pair = findPair(this.items, key);
    return !keepPair && isPair(pair) ? isScalar(pair.key) ? pair.key.value : pair.key : pair;
  }
  set(key, value) {
    if (typeof value !== "boolean")
      throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
    const prev = findPair(this.items, key);
    if (prev && !value) {
      this.items.splice(this.items.indexOf(prev), 1);
    } else if (!prev && value) {
      this.items.push(new Pair(key));
    }
  }
  toJSON(_2, ctx) {
    return super.toJSON(_2, ctx, Set);
  }
  toString(ctx, onComment, onChompKeep) {
    if (!ctx)
      return JSON.stringify(this);
    if (this.hasAllNullValues(true))
      return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
    else
      throw new Error("Set items must all have null values");
  }
  static from(schema4, iterable, ctx) {
    const { replacer } = ctx;
    const set2 = new this(schema4);
    if (iterable && Symbol.iterator in Object(iterable))
      for (let value of iterable) {
        if (typeof replacer === "function")
          value = replacer.call(iterable, value, value);
        set2.items.push(createPair(value, null, ctx));
      }
    return set2;
  }
};
YAMLSet.tag = "tag:yaml.org,2002:set";
var set = {
  collection: "map",
  identify: (value) => value instanceof Set,
  nodeClass: YAMLSet,
  default: false,
  tag: "tag:yaml.org,2002:set",
  createNode: (schema4, iterable, ctx) => YAMLSet.from(schema4, iterable, ctx),
  resolve(map2, onError) {
    if (isMap(map2)) {
      if (map2.hasAllNullValues(true))
        return Object.assign(new YAMLSet(), map2);
      else
        onError("Set items must all have null values");
    } else
      onError("Expected a mapping for this tag");
    return map2;
  }
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/timestamp.js
function parseSexagesimal(str, asBigInt) {
  const sign = str[0];
  const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
  const num = (n) => asBigInt ? BigInt(n) : Number(n);
  const res = parts.replace(/_/g, "").split(":").reduce((res2, p) => res2 * num(60) + num(p), num(0));
  return sign === "-" ? num(-1) * res : res;
}
function stringifySexagesimal(node) {
  let { value } = node;
  let num = (n) => n;
  if (typeof value === "bigint")
    num = (n) => BigInt(n);
  else if (isNaN(value) || !isFinite(value))
    return stringifyNumber(node);
  let sign = "";
  if (value < 0) {
    sign = "-";
    value *= num(-1);
  }
  const _60 = num(60);
  const parts = [value % _60];
  if (value < 60) {
    parts.unshift(0);
  } else {
    value = (value - parts[0]) / _60;
    parts.unshift(value % _60);
    if (value >= 60) {
      value = (value - parts[0]) / _60;
      parts.unshift(value);
    }
  }
  return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
}
var intTime = {
  identify: (value) => typeof value === "bigint" || Number.isInteger(value),
  default: true,
  tag: "tag:yaml.org,2002:int",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
  resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
  stringify: stringifySexagesimal
};
var floatTime = {
  identify: (value) => typeof value === "number",
  default: true,
  tag: "tag:yaml.org,2002:float",
  format: "TIME",
  test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
  resolve: (str) => parseSexagesimal(str, false),
  stringify: stringifySexagesimal
};
var timestamp = {
  identify: (value) => value instanceof Date,
  default: true,
  tag: "tag:yaml.org,2002:timestamp",
  // If the time zone is omitted, the timestamp is assumed to be specified in UTC. The time part
  // may be omitted altogether, resulting in a date format. In such a case, the time part is
  // assumed to be 00:00:00Z (start of day, UTC).
  test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$"),
  resolve(str) {
    const match = str.match(timestamp.test);
    if (!match)
      throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
    const [, year, month, day, hour, minute, second] = match.map(Number);
    const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
    let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
    const tz = match[8];
    if (tz && tz !== "Z") {
      let d = parseSexagesimal(tz, false);
      if (Math.abs(d) < 30)
        d *= 60;
      date -= 6e4 * d;
    }
    return new Date(date);
  },
  stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
};

// node_modules/yaml/browser/dist/schema/yaml-1.1/schema.js
var schema3 = [
  map,
  seq,
  string,
  nullTag,
  trueTag,
  falseTag,
  intBin,
  intOct2,
  int2,
  intHex2,
  floatNaN2,
  floatExp2,
  float2,
  binary,
  merge,
  omap,
  pairs,
  set,
  intTime,
  floatTime,
  timestamp
];

// node_modules/yaml/browser/dist/schema/tags.js
var schemas = /* @__PURE__ */ new Map([
  ["core", schema],
  ["failsafe", [map, seq, string]],
  ["json", schema2],
  ["yaml11", schema3],
  ["yaml-1.1", schema3]
]);
var tagsByName = {
  binary,
  bool: boolTag,
  float,
  floatExp,
  floatNaN,
  floatTime,
  int,
  intHex,
  intOct,
  intTime,
  map,
  merge,
  null: nullTag,
  omap,
  pairs,
  seq,
  set,
  timestamp
};
var coreKnownTags = {
  "tag:yaml.org,2002:binary": binary,
  "tag:yaml.org,2002:merge": merge,
  "tag:yaml.org,2002:omap": omap,
  "tag:yaml.org,2002:pairs": pairs,
  "tag:yaml.org,2002:set": set,
  "tag:yaml.org,2002:timestamp": timestamp
};
function getTags(customTags, schemaName, addMergeTag) {
  const schemaTags = schemas.get(schemaName);
  if (schemaTags && !customTags) {
    return addMergeTag && !schemaTags.includes(merge) ? schemaTags.concat(merge) : schemaTags.slice();
  }
  let tags = schemaTags;
  if (!tags) {
    if (Array.isArray(customTags))
      tags = [];
    else {
      const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
    }
  }
  if (Array.isArray(customTags)) {
    for (const tag of customTags)
      tags = tags.concat(tag);
  } else if (typeof customTags === "function") {
    tags = customTags(tags.slice());
  }
  if (addMergeTag)
    tags = tags.concat(merge);
  return tags.reduce((tags2, tag) => {
    const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
    if (!tagObj) {
      const tagName = JSON.stringify(tag);
      const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
      throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
    }
    if (!tags2.includes(tagObj))
      tags2.push(tagObj);
    return tags2;
  }, []);
}

// node_modules/yaml/browser/dist/schema/Schema.js
var sortMapEntriesByKey = (a4, b) => a4.key < b.key ? -1 : a4.key > b.key ? 1 : 0;
var Schema = class _Schema {
  constructor({ compat, customTags, merge: merge2, resolveKnownTags, schema: schema4, sortMapEntries, toStringDefaults }) {
    this.compat = Array.isArray(compat) ? getTags(compat, "compat") : compat ? getTags(null, compat) : null;
    this.name = typeof schema4 === "string" && schema4 || "core";
    this.knownTags = resolveKnownTags ? coreKnownTags : {};
    this.tags = getTags(customTags, this.name, merge2);
    this.toStringOptions = toStringDefaults ?? null;
    Object.defineProperty(this, MAP, { value: map });
    Object.defineProperty(this, SCALAR, { value: string });
    Object.defineProperty(this, SEQ, { value: seq });
    this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
  }
  clone() {
    const copy = Object.create(_Schema.prototype, Object.getOwnPropertyDescriptors(this));
    copy.tags = this.tags.slice();
    return copy;
  }
};

// node_modules/yaml/browser/dist/stringify/stringifyDocument.js
function stringifyDocument(doc, options) {
  const lines = [];
  let hasDirectives = options.directives === true;
  if (options.directives !== false && doc.directives) {
    const dir = doc.directives.toString(doc);
    if (dir) {
      lines.push(dir);
      hasDirectives = true;
    } else if (doc.directives.docStart)
      hasDirectives = true;
  }
  if (hasDirectives)
    lines.push("---");
  const ctx = createStringifyContext(doc, options);
  const { commentString } = ctx.options;
  if (doc.commentBefore) {
    if (lines.length !== 1)
      lines.unshift("");
    const cs2 = commentString(doc.commentBefore);
    lines.unshift(indentComment(cs2, ""));
  }
  let chompKeep = false;
  let contentComment = null;
  if (doc.contents) {
    if (isNode(doc.contents)) {
      if (doc.contents.spaceBefore && hasDirectives)
        lines.push("");
      if (doc.contents.commentBefore) {
        const cs2 = commentString(doc.contents.commentBefore);
        lines.push(indentComment(cs2, ""));
      }
      ctx.forceBlockIndent = !!doc.comment;
      contentComment = doc.contents.comment;
    }
    const onChompKeep = contentComment ? void 0 : () => chompKeep = true;
    let body = stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
    if (contentComment)
      body += lineComment(body, "", commentString(contentComment));
    if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
      lines[lines.length - 1] = `--- ${body}`;
    } else
      lines.push(body);
  } else {
    lines.push(stringify(doc.contents, ctx));
  }
  if (doc.directives?.docEnd) {
    if (doc.comment) {
      const cs2 = commentString(doc.comment);
      if (cs2.includes("\n")) {
        lines.push("...");
        lines.push(indentComment(cs2, ""));
      } else {
        lines.push(`... ${cs2}`);
      }
    } else {
      lines.push("...");
    }
  } else {
    let dc = doc.comment;
    if (dc && chompKeep)
      dc = dc.replace(/^\n+/, "");
    if (dc) {
      if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
        lines.push("");
      lines.push(indentComment(commentString(dc), ""));
    }
  }
  return lines.join("\n") + "\n";
}

// node_modules/yaml/browser/dist/doc/Document.js
var Document = class _Document {
  constructor(value, replacer, options) {
    this.commentBefore = null;
    this.comment = null;
    this.errors = [];
    this.warnings = [];
    Object.defineProperty(this, NODE_TYPE, { value: DOC });
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const opt = Object.assign({
      intAsBigInt: false,
      keepSourceTokens: false,
      logLevel: "warn",
      prettyErrors: true,
      strict: true,
      stringKeys: false,
      uniqueKeys: true,
      version: "1.2"
    }, options);
    this.options = opt;
    let { version } = opt;
    if (options?._directives) {
      this.directives = options._directives.atDocument();
      if (this.directives.yaml.explicit)
        version = this.directives.yaml.version;
    } else
      this.directives = new Directives({ version });
    this.setSchema(version, options);
    this.contents = value === void 0 ? null : this.createNode(value, _replacer, options);
  }
  /**
   * Create a deep copy of this Document and its contents.
   *
   * Custom Node values that inherit from `Object` still refer to their original instances.
   */
  clone() {
    const copy = Object.create(_Document.prototype, {
      [NODE_TYPE]: { value: DOC }
    });
    copy.commentBefore = this.commentBefore;
    copy.comment = this.comment;
    copy.errors = this.errors.slice();
    copy.warnings = this.warnings.slice();
    copy.options = Object.assign({}, this.options);
    if (this.directives)
      copy.directives = this.directives.clone();
    copy.schema = this.schema.clone();
    copy.contents = isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
    if (this.range)
      copy.range = this.range.slice();
    return copy;
  }
  /** Adds a value to the document. */
  add(value) {
    if (assertCollection(this.contents))
      this.contents.add(value);
  }
  /** Adds a value to the document. */
  addIn(path, value) {
    if (assertCollection(this.contents))
      this.contents.addIn(path, value);
  }
  /**
   * Create a new `Alias` node, ensuring that the target `node` has the required anchor.
   *
   * If `node` already has an anchor, `name` is ignored.
   * Otherwise, the `node.anchor` value will be set to `name`,
   * or if an anchor with that name is already present in the document,
   * `name` will be used as a prefix for a new unique anchor.
   * If `name` is undefined, the generated anchor will use 'a' as a prefix.
   */
  createAlias(node, name) {
    if (!node.anchor) {
      const prev = anchorNames(this);
      node.anchor = // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      !name || prev.has(name) ? findNewAnchor(name || "a", prev) : name;
    }
    return new Alias(node.anchor);
  }
  createNode(value, replacer, options) {
    let _replacer = void 0;
    if (typeof replacer === "function") {
      value = replacer.call({ "": value }, "", value);
      _replacer = replacer;
    } else if (Array.isArray(replacer)) {
      const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
      const asStr = replacer.filter(keyToStr).map(String);
      if (asStr.length > 0)
        replacer = replacer.concat(asStr);
      _replacer = replacer;
    } else if (options === void 0 && replacer) {
      options = replacer;
      replacer = void 0;
    }
    const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
    const { onAnchor, setAnchors, sourceObjects } = createNodeAnchors(
      this,
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      anchorPrefix || "a"
    );
    const ctx = {
      aliasDuplicateObjects: aliasDuplicateObjects ?? true,
      keepUndefined: keepUndefined ?? false,
      onAnchor,
      onTagObj,
      replacer: _replacer,
      schema: this.schema,
      sourceObjects
    };
    const node = createNode(value, tag, ctx);
    if (flow && isCollection(node))
      node.flow = true;
    setAnchors();
    return node;
  }
  /**
   * Convert a key and a value into a `Pair` using the current schema,
   * recursively wrapping all values as `Scalar` or `Collection` nodes.
   */
  createPair(key, value, options = {}) {
    const k = this.createNode(key, null, options);
    const v = this.createNode(value, null, options);
    return new Pair(k, v);
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  delete(key) {
    return assertCollection(this.contents) ? this.contents.delete(key) : false;
  }
  /**
   * Removes a value from the document.
   * @returns `true` if the item was found and removed.
   */
  deleteIn(path) {
    if (isEmptyPath(path)) {
      if (this.contents == null)
        return false;
      this.contents = null;
      return true;
    }
    return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
  }
  /**
   * Returns item at `key`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  get(key, keepScalar) {
    return isCollection(this.contents) ? this.contents.get(key, keepScalar) : void 0;
  }
  /**
   * Returns item at `path`, or `undefined` if not found. By default unwraps
   * scalar values from their surrounding node; to disable set `keepScalar` to
   * `true` (collections are always returned intact).
   */
  getIn(path, keepScalar) {
    if (isEmptyPath(path))
      return !keepScalar && isScalar(this.contents) ? this.contents.value : this.contents;
    return isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : void 0;
  }
  /**
   * Checks if the document includes a value with the key `key`.
   */
  has(key) {
    return isCollection(this.contents) ? this.contents.has(key) : false;
  }
  /**
   * Checks if the document includes a value at `path`.
   */
  hasIn(path) {
    if (isEmptyPath(path))
      return this.contents !== void 0;
    return isCollection(this.contents) ? this.contents.hasIn(path) : false;
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  set(key, value) {
    if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, [key], value);
    } else if (assertCollection(this.contents)) {
      this.contents.set(key, value);
    }
  }
  /**
   * Sets a value in this document. For `!!set`, `value` needs to be a
   * boolean to add/remove the item from the set.
   */
  setIn(path, value) {
    if (isEmptyPath(path)) {
      this.contents = value;
    } else if (this.contents == null) {
      this.contents = collectionFromPath(this.schema, Array.from(path), value);
    } else if (assertCollection(this.contents)) {
      this.contents.setIn(path, value);
    }
  }
  /**
   * Change the YAML version and schema used by the document.
   * A `null` version disables support for directives, explicit tags, anchors, and aliases.
   * It also requires the `schema` option to be given as a `Schema` instance value.
   *
   * Overrides all previously set schema options.
   */
  setSchema(version, options = {}) {
    if (typeof version === "number")
      version = String(version);
    let opt;
    switch (version) {
      case "1.1":
        if (this.directives)
          this.directives.yaml.version = "1.1";
        else
          this.directives = new Directives({ version: "1.1" });
        opt = { resolveKnownTags: false, schema: "yaml-1.1" };
        break;
      case "1.2":
      case "next":
        if (this.directives)
          this.directives.yaml.version = version;
        else
          this.directives = new Directives({ version });
        opt = { resolveKnownTags: true, schema: "core" };
        break;
      case null:
        if (this.directives)
          delete this.directives;
        opt = null;
        break;
      default: {
        const sv = JSON.stringify(version);
        throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
      }
    }
    if (options.schema instanceof Object)
      this.schema = options.schema;
    else if (opt)
      this.schema = new Schema(Object.assign(opt, options));
    else
      throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
  }
  // json & jsonArg are only used from toJSON()
  toJS({ json: json2, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
    const ctx = {
      anchors: /* @__PURE__ */ new Map(),
      doc: this,
      keep: !json2,
      mapAsMap: mapAsMap === true,
      mapKeyWarned: false,
      maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
    };
    const res = toJS(this.contents, jsonArg ?? "", ctx);
    if (typeof onAnchor === "function")
      for (const { count: count2, res: res2 } of ctx.anchors.values())
        onAnchor(res2, count2);
    return typeof reviver === "function" ? applyReviver(reviver, { "": res }, "", res) : res;
  }
  /**
   * A JSON representation of the document `contents`.
   *
   * @param jsonArg Used by `JSON.stringify` to indicate the array index or
   *   property name.
   */
  toJSON(jsonArg, onAnchor) {
    return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
  }
  /** A YAML representation of the document. */
  toString(options = {}) {
    if (this.errors.length > 0)
      throw new Error("Document with errors cannot be stringified");
    if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
      const s = JSON.stringify(options.indent);
      throw new Error(`"indent" option must be a positive integer, not ${s}`);
    }
    return stringifyDocument(this, options);
  }
};
function assertCollection(contents) {
  if (isCollection(contents))
    return true;
  throw new Error("Expected a YAML collection as document contents");
}

// node_modules/yaml/browser/dist/errors.js
var YAMLError = class extends Error {
  constructor(name, pos, code, message) {
    super();
    this.name = name;
    this.code = code;
    this.message = message;
    this.pos = pos;
  }
};
var YAMLParseError = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLParseError", pos, code, message);
  }
};
var YAMLWarning = class extends YAMLError {
  constructor(pos, code, message) {
    super("YAMLWarning", pos, code, message);
  }
};
var prettifyError = (src, lc) => (error) => {
  if (error.pos[0] === -1)
    return;
  error.linePos = error.pos.map((pos) => lc.linePos(pos));
  const { line, col } = error.linePos[0];
  error.message += ` at line ${line}, column ${col}`;
  let ci = col - 1;
  let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
  if (ci >= 60 && lineStr.length > 80) {
    const trimStart = Math.min(ci - 39, lineStr.length - 79);
    lineStr = "\u2026" + lineStr.substring(trimStart);
    ci -= trimStart - 1;
  }
  if (lineStr.length > 80)
    lineStr = lineStr.substring(0, 79) + "\u2026";
  if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
    let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
    if (prev.length > 80)
      prev = prev.substring(0, 79) + "\u2026\n";
    lineStr = prev + lineStr;
  }
  if (/[^ ]/.test(lineStr)) {
    let count2 = 1;
    const end = error.linePos[1];
    if (end?.line === line && end.col > col) {
      count2 = Math.max(1, Math.min(end.col - col, 80 - ci));
    }
    const pointer = " ".repeat(ci) + "^".repeat(count2);
    error.message += `:

${lineStr}
${pointer}
`;
  }
};

// node_modules/yaml/browser/dist/compose/resolve-props.js
function resolveProps(tokens2, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
  let spaceBefore = false;
  let atNewline = startOnNewline;
  let hasSpace = startOnNewline;
  let comment = "";
  let commentSep = "";
  let hasNewline = false;
  let reqSpace = false;
  let tab = null;
  let anchor = null;
  let tag = null;
  let newlineAfterProp = null;
  let comma = null;
  let found = null;
  let start = null;
  for (const token of tokens2) {
    if (reqSpace) {
      if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
        onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
      reqSpace = false;
    }
    if (tab) {
      if (atNewline && token.type !== "comment" && token.type !== "newline") {
        onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
      }
      tab = null;
    }
    switch (token.type) {
      case "space":
        if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("	")) {
          tab = token;
        }
        hasSpace = true;
        break;
      case "comment": {
        if (!hasSpace)
          onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
        const cb = token.source.substring(1) || " ";
        if (!comment)
          comment = cb;
        else
          comment += commentSep + cb;
        commentSep = "";
        atNewline = false;
        break;
      }
      case "newline":
        if (atNewline) {
          if (comment)
            comment += token.source;
          else if (!found || indicator !== "seq-item-ind")
            spaceBefore = true;
        } else
          commentSep += token.source;
        atNewline = true;
        hasNewline = true;
        if (anchor || tag)
          newlineAfterProp = token;
        hasSpace = true;
        break;
      case "anchor":
        if (anchor)
          onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
        if (token.source.endsWith(":"))
          onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
        anchor = token;
        start ?? (start = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      case "tag": {
        if (tag)
          onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
        tag = token;
        start ?? (start = token.offset);
        atNewline = false;
        hasSpace = false;
        reqSpace = true;
        break;
      }
      case indicator:
        if (anchor || tag)
          onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
        if (found)
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
        found = token;
        atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
        hasSpace = false;
        break;
      case "comma":
        if (flow) {
          if (comma)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
          comma = token;
          atNewline = false;
          hasSpace = false;
          break;
        }
      // else fallthrough
      default:
        onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
        atNewline = false;
        hasSpace = false;
    }
  }
  const last = tokens2[tokens2.length - 1];
  const end = last ? last.offset + last.source.length : offset;
  if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
    onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
  }
  if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
    onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
  return {
    comma,
    found,
    spaceBefore,
    comment,
    hasNewline,
    anchor,
    tag,
    newlineAfterProp,
    end,
    start: start ?? end
  };
}

// node_modules/yaml/browser/dist/compose/util-contains-newline.js
function containsNewline(key) {
  if (!key)
    return null;
  switch (key.type) {
    case "alias":
    case "scalar":
    case "double-quoted-scalar":
    case "single-quoted-scalar":
      if (key.source.includes("\n"))
        return true;
      if (key.end) {
        for (const st2 of key.end)
          if (st2.type === "newline")
            return true;
      }
      return false;
    case "flow-collection":
      for (const it2 of key.items) {
        for (const st2 of it2.start)
          if (st2.type === "newline")
            return true;
        if (it2.sep) {
          for (const st2 of it2.sep)
            if (st2.type === "newline")
              return true;
        }
        if (containsNewline(it2.key) || containsNewline(it2.value))
          return true;
      }
      return false;
    default:
      return true;
  }
}

// node_modules/yaml/browser/dist/compose/util-flow-indent-check.js
function flowIndentCheck(indent, fc, onError) {
  if (fc?.type === "flow-collection") {
    const end = fc.end[0];
    if (end.indent === indent && (end.source === "]" || end.source === "}") && containsNewline(fc)) {
      const msg = "Flow end indicator should be more indented than parent";
      onError(end, "BAD_INDENT", msg, true);
    }
  }
}

// node_modules/yaml/browser/dist/compose/util-map-includes.js
function mapIncludes(ctx, items, search) {
  const { uniqueKeys } = ctx.options;
  if (uniqueKeys === false)
    return false;
  const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a4, b) => a4 === b || isScalar(a4) && isScalar(b) && a4.value === b.value;
  return items.some((pair) => isEqual(pair.key, search));
}

// node_modules/yaml/browser/dist/compose/resolve-block-map.js
var startColMsg = "All mapping items must start at the same column";
function resolveBlockMap({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bm, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLMap;
  const map2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  let offset = bm.offset;
  let commentEnd = null;
  for (const collItem of bm.items) {
    const { start, key, sep, value } = collItem;
    const keyProps = resolveProps(start, {
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: bm.indent,
      startOnNewline: true
    });
    const implicitKey = !keyProps.found;
    if (implicitKey) {
      if (key) {
        if (key.type === "block-seq")
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
        else if ("indent" in key && key.indent !== bm.indent)
          onError(offset, "BAD_INDENT", startColMsg);
      }
      if (!keyProps.anchor && !keyProps.tag && !sep) {
        commentEnd = keyProps.end;
        if (keyProps.comment) {
          if (map2.comment)
            map2.comment += "\n" + keyProps.comment;
          else
            map2.comment = keyProps.comment;
        }
        continue;
      }
      if (keyProps.newlineAfterProp || containsNewline(key)) {
        onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
      }
    } else if (keyProps.found?.indent !== bm.indent) {
      onError(offset, "BAD_INDENT", startColMsg);
    }
    ctx.atKey = true;
    const keyStart = keyProps.end;
    const keyNode = key ? composeNode2(ctx, key, keyProps, onError) : composeEmptyNode2(ctx, keyStart, start, null, keyProps, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bm.indent, key, onError);
    ctx.atKey = false;
    if (mapIncludes(ctx, map2.items, keyNode))
      onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
    const valueProps = resolveProps(sep ?? [], {
      indicator: "map-value-ind",
      next: value,
      offset: keyNode.range[2],
      onError,
      parentIndent: bm.indent,
      startOnNewline: !key || key.type === "block-scalar"
    });
    offset = valueProps.end;
    if (valueProps.found) {
      if (implicitKey) {
        if (value?.type === "block-map" && !valueProps.hasNewline)
          onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
        if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
          onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : composeEmptyNode2(ctx, offset, sep, null, valueProps, onError);
      if (ctx.schema.compat)
        flowIndentCheck(bm.indent, value, onError);
      offset = valueNode.range[2];
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    } else {
      if (implicitKey)
        onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
      if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      map2.items.push(pair);
    }
  }
  if (commentEnd && commentEnd < offset)
    onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
  map2.range = [bm.offset, offset, commentEnd ?? offset];
  return map2;
}

// node_modules/yaml/browser/dist/compose/resolve-block-seq.js
function resolveBlockSeq({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, bs, onError, tag) {
  const NodeClass = tag?.nodeClass ?? YAMLSeq;
  const seq2 = new NodeClass(ctx.schema);
  if (ctx.atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = bs.offset;
  let commentEnd = null;
  for (const { start, value } of bs.items) {
    const props = resolveProps(start, {
      indicator: "seq-item-ind",
      next: value,
      offset,
      onError,
      parentIndent: bs.indent,
      startOnNewline: true
    });
    if (!props.found) {
      if (props.anchor || props.tag || value) {
        if (value?.type === "block-seq")
          onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
        else
          onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
      } else {
        commentEnd = props.end;
        if (props.comment)
          seq2.comment = props.comment;
        continue;
      }
    }
    const node = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, start, null, props, onError);
    if (ctx.schema.compat)
      flowIndentCheck(bs.indent, value, onError);
    offset = node.range[2];
    seq2.items.push(node);
  }
  seq2.range = [bs.offset, offset, commentEnd ?? offset];
  return seq2;
}

// node_modules/yaml/browser/dist/compose/resolve-end.js
function resolveEnd(end, offset, reqSpace, onError) {
  let comment = "";
  if (end) {
    let hasSpace = false;
    let sep = "";
    for (const token of end) {
      const { source, type } = token;
      switch (type) {
        case "space":
          hasSpace = true;
          break;
        case "comment": {
          if (reqSpace && !hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = source.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += sep + cb;
          sep = "";
          break;
        }
        case "newline":
          if (comment)
            sep += source;
          hasSpace = true;
          break;
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
      }
      offset += source.length;
    }
  }
  return { comment, offset };
}

// node_modules/yaml/browser/dist/compose/resolve-flow-collection.js
var blockMsg = "Block collections are not allowed within flow collections";
var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
function resolveFlowCollection({ composeNode: composeNode2, composeEmptyNode: composeEmptyNode2 }, ctx, fc, onError, tag) {
  const isMap2 = fc.start.source === "{";
  const fcName = isMap2 ? "flow map" : "flow sequence";
  const NodeClass = tag?.nodeClass ?? (isMap2 ? YAMLMap : YAMLSeq);
  const coll = new NodeClass(ctx.schema);
  coll.flow = true;
  const atRoot = ctx.atRoot;
  if (atRoot)
    ctx.atRoot = false;
  if (ctx.atKey)
    ctx.atKey = false;
  let offset = fc.offset + fc.start.source.length;
  for (let i = 0; i < fc.items.length; ++i) {
    const collItem = fc.items[i];
    const { start, key, sep, value } = collItem;
    const props = resolveProps(start, {
      flow: fcName,
      indicator: "explicit-key-ind",
      next: key ?? sep?.[0],
      offset,
      onError,
      parentIndent: fc.indent,
      startOnNewline: false
    });
    if (!props.found) {
      if (!props.anchor && !props.tag && !sep && !value) {
        if (i === 0 && props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
        else if (i < fc.items.length - 1)
          onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
        if (props.comment) {
          if (coll.comment)
            coll.comment += "\n" + props.comment;
          else
            coll.comment = props.comment;
        }
        offset = props.end;
        continue;
      }
      if (!isMap2 && ctx.options.strict && containsNewline(key))
        onError(
          key,
          // checked by containsNewline()
          "MULTILINE_IMPLICIT_KEY",
          "Implicit keys of flow sequence pairs need to be on a single line"
        );
    }
    if (i === 0) {
      if (props.comma)
        onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
    } else {
      if (!props.comma)
        onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
      if (props.comment) {
        let prevItemComment = "";
        loop: for (const st2 of start) {
          switch (st2.type) {
            case "comma":
            case "space":
              break;
            case "comment":
              prevItemComment = st2.source.substring(1);
              break loop;
            default:
              break loop;
          }
        }
        if (prevItemComment) {
          let prev = coll.items[coll.items.length - 1];
          if (isPair(prev))
            prev = prev.value ?? prev.key;
          if (prev.comment)
            prev.comment += "\n" + prevItemComment;
          else
            prev.comment = prevItemComment;
          props.comment = props.comment.substring(prevItemComment.length + 1);
        }
      }
    }
    if (!isMap2 && !sep && !props.found) {
      const valueNode = value ? composeNode2(ctx, value, props, onError) : composeEmptyNode2(ctx, props.end, sep, null, props, onError);
      coll.items.push(valueNode);
      offset = valueNode.range[2];
      if (isBlock(value))
        onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
    } else {
      ctx.atKey = true;
      const keyStart = props.end;
      const keyNode = key ? composeNode2(ctx, key, props, onError) : composeEmptyNode2(ctx, keyStart, start, null, props, onError);
      if (isBlock(key))
        onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
      ctx.atKey = false;
      const valueProps = resolveProps(sep ?? [], {
        flow: fcName,
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (valueProps.found) {
        if (!isMap2 && !props.found && ctx.options.strict) {
          if (sep)
            for (const st2 of sep) {
              if (st2 === valueProps.found)
                break;
              if (st2.type === "newline") {
                onError(st2, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                break;
              }
            }
          if (props.start < valueProps.found.offset - 1024)
            onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
        }
      } else if (value) {
        if ("source" in value && value.source?.[0] === ":")
          onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
        else
          onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
      }
      const valueNode = value ? composeNode2(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode2(ctx, valueProps.end, sep, null, valueProps, onError) : null;
      if (valueNode) {
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else if (valueProps.comment) {
        if (keyNode.comment)
          keyNode.comment += "\n" + valueProps.comment;
        else
          keyNode.comment = valueProps.comment;
      }
      const pair = new Pair(keyNode, valueNode);
      if (ctx.options.keepSourceTokens)
        pair.srcToken = collItem;
      if (isMap2) {
        const map2 = coll;
        if (mapIncludes(ctx, map2.items, keyNode))
          onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
        map2.items.push(pair);
      } else {
        const map2 = new YAMLMap(ctx.schema);
        map2.flow = true;
        map2.items.push(pair);
        const endRange = (valueNode ?? keyNode).range;
        map2.range = [keyNode.range[0], endRange[1], endRange[2]];
        coll.items.push(map2);
      }
      offset = valueNode ? valueNode.range[2] : valueProps.end;
    }
  }
  const expectedEnd = isMap2 ? "}" : "]";
  const [ce2, ...ee] = fc.end;
  let cePos = offset;
  if (ce2?.source === expectedEnd)
    cePos = ce2.offset + ce2.source.length;
  else {
    const name = fcName[0].toUpperCase() + fcName.substring(1);
    const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
    onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
    if (ce2 && ce2.source.length !== 1)
      ee.unshift(ce2);
  }
  if (ee.length > 0) {
    const end = resolveEnd(ee, cePos, ctx.options.strict, onError);
    if (end.comment) {
      if (coll.comment)
        coll.comment += "\n" + end.comment;
      else
        coll.comment = end.comment;
    }
    coll.range = [fc.offset, cePos, end.offset];
  } else {
    coll.range = [fc.offset, cePos, cePos];
  }
  return coll;
}

// node_modules/yaml/browser/dist/compose/compose-collection.js
function resolveCollection(CN2, ctx, token, onError, tagName, tag) {
  const coll = token.type === "block-map" ? resolveBlockMap(CN2, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq(CN2, ctx, token, onError, tag) : resolveFlowCollection(CN2, ctx, token, onError, tag);
  const Coll = coll.constructor;
  if (tagName === "!" || tagName === Coll.tagName) {
    coll.tag = Coll.tagName;
    return coll;
  }
  if (tagName)
    coll.tag = tagName;
  return coll;
}
function composeCollection(CN2, ctx, token, props, onError) {
  const tagToken = props.tag;
  const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
  if (token.type === "block-seq") {
    const { anchor, newlineAfterProp: nl } = props;
    const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
    if (lastProp && (!nl || nl.offset < lastProp.offset)) {
      const message = "Missing newline after block sequence props";
      onError(lastProp, "MISSING_CHAR", message);
    }
  }
  const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
  if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.tagName && expType === "seq") {
    return resolveCollection(CN2, ctx, token, onError, tagName);
  }
  let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
  if (!tag) {
    const kt = ctx.schema.knownTags[tagName];
    if (kt?.collection === expType) {
      ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
      tag = kt;
    } else {
      if (kt) {
        onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
      } else {
        onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
      }
      return resolveCollection(CN2, ctx, token, onError, tagName);
    }
  }
  const coll = resolveCollection(CN2, ctx, token, onError, tagName, tag);
  const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
  const node = isNode(res) ? res : new Scalar(res);
  node.range = coll.range;
  node.tag = tagName;
  if (tag?.format)
    node.format = tag.format;
  return node;
}

// node_modules/yaml/browser/dist/compose/resolve-block-scalar.js
function resolveBlockScalar(ctx, scalar, onError) {
  const start = scalar.offset;
  const header2 = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
  if (!header2)
    return { value: "", type: null, comment: "", range: [start, start, start] };
  const type = header2.mode === ">" ? Scalar.BLOCK_FOLDED : Scalar.BLOCK_LITERAL;
  const lines = scalar.source ? splitLines(scalar.source) : [];
  let chompStart = lines.length;
  for (let i = lines.length - 1; i >= 0; --i) {
    const content = lines[i][1];
    if (content === "" || content === "\r")
      chompStart = i;
    else
      break;
  }
  if (chompStart === 0) {
    const value2 = header2.chomp === "+" && lines.length > 0 ? "\n".repeat(Math.max(1, lines.length - 1)) : "";
    let end2 = start + header2.length;
    if (scalar.source)
      end2 += scalar.source.length;
    return { value: value2, type, comment: header2.comment, range: [start, end2, end2] };
  }
  let trimIndent = scalar.indent + header2.indent;
  let offset = scalar.offset + header2.length;
  let contentStart = 0;
  for (let i = 0; i < chompStart; ++i) {
    const [indent, content] = lines[i];
    if (content === "" || content === "\r") {
      if (header2.indent === 0 && indent.length > trimIndent)
        trimIndent = indent.length;
    } else {
      if (indent.length < trimIndent) {
        const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
        onError(offset + indent.length, "MISSING_CHAR", message);
      }
      if (header2.indent === 0)
        trimIndent = indent.length;
      contentStart = i;
      if (trimIndent === 0 && !ctx.atRoot) {
        const message = "Block scalar values in collections must be indented";
        onError(offset, "BAD_INDENT", message);
      }
      break;
    }
    offset += indent.length + content.length + 1;
  }
  for (let i = lines.length - 1; i >= chompStart; --i) {
    if (lines[i][0].length > trimIndent)
      chompStart = i + 1;
  }
  let value = "";
  let sep = "";
  let prevMoreIndented = false;
  for (let i = 0; i < contentStart; ++i)
    value += lines[i][0].slice(trimIndent) + "\n";
  for (let i = contentStart; i < chompStart; ++i) {
    let [indent, content] = lines[i];
    offset += indent.length + content.length + 1;
    const crlf = content[content.length - 1] === "\r";
    if (crlf)
      content = content.slice(0, -1);
    if (content && indent.length < trimIndent) {
      const src = header2.indent ? "explicit indentation indicator" : "first line";
      const message = `Block scalar lines must not be less indented than their ${src}`;
      onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
      indent = "";
    }
    if (type === Scalar.BLOCK_LITERAL) {
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
    } else if (indent.length > trimIndent || content[0] === "	") {
      if (sep === " ")
        sep = "\n";
      else if (!prevMoreIndented && sep === "\n")
        sep = "\n\n";
      value += sep + indent.slice(trimIndent) + content;
      sep = "\n";
      prevMoreIndented = true;
    } else if (content === "") {
      if (sep === "\n")
        value += "\n";
      else
        sep = "\n";
    } else {
      value += sep + content;
      sep = " ";
      prevMoreIndented = false;
    }
  }
  switch (header2.chomp) {
    case "-":
      break;
    case "+":
      for (let i = chompStart; i < lines.length; ++i)
        value += "\n" + lines[i][0].slice(trimIndent);
      if (value[value.length - 1] !== "\n")
        value += "\n";
      break;
    default:
      value += "\n";
  }
  const end = start + header2.length + scalar.source.length;
  return { value, type, comment: header2.comment, range: [start, end, end] };
}
function parseBlockScalarHeader({ offset, props }, strict, onError) {
  if (props[0].type !== "block-scalar-header") {
    onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
    return null;
  }
  const { source } = props[0];
  const mode = source[0];
  let indent = 0;
  let chomp = "";
  let error = -1;
  for (let i = 1; i < source.length; ++i) {
    const ch = source[i];
    if (!chomp && (ch === "-" || ch === "+"))
      chomp = ch;
    else {
      const n = Number(ch);
      if (!indent && n)
        indent = n;
      else if (error === -1)
        error = offset + i;
    }
  }
  if (error !== -1)
    onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
  let hasSpace = false;
  let comment = "";
  let length = source.length;
  for (let i = 1; i < props.length; ++i) {
    const token = props[i];
    switch (token.type) {
      case "space":
        hasSpace = true;
      // fallthrough
      case "newline":
        length += token.source.length;
        break;
      case "comment":
        if (strict && !hasSpace) {
          const message = "Comments must be separated from other tokens by white space characters";
          onError(token, "MISSING_CHAR", message);
        }
        length += token.source.length;
        comment = token.source.substring(1);
        break;
      case "error":
        onError(token, "UNEXPECTED_TOKEN", token.message);
        length += token.source.length;
        break;
      /* istanbul ignore next should not happen */
      default: {
        const message = `Unexpected token in block scalar header: ${token.type}`;
        onError(token, "UNEXPECTED_TOKEN", message);
        const ts = token.source;
        if (ts && typeof ts === "string")
          length += ts.length;
      }
    }
  }
  return { mode, indent, chomp, comment, length };
}
function splitLines(source) {
  const split = source.split(/\n( *)/);
  const first = split[0];
  const m = first.match(/^( *)/);
  const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
  const lines = [line0];
  for (let i = 1; i < split.length; i += 2)
    lines.push([split[i], split[i + 1]]);
  return lines;
}

// node_modules/yaml/browser/dist/compose/resolve-flow-scalar.js
function resolveFlowScalar(scalar, strict, onError) {
  const { offset, type, source, end } = scalar;
  let _type;
  let value;
  const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
  switch (type) {
    case "scalar":
      _type = Scalar.PLAIN;
      value = plainValue(source, _onError);
      break;
    case "single-quoted-scalar":
      _type = Scalar.QUOTE_SINGLE;
      value = singleQuotedValue(source, _onError);
      break;
    case "double-quoted-scalar":
      _type = Scalar.QUOTE_DOUBLE;
      value = doubleQuotedValue(source, _onError);
      break;
    /* istanbul ignore next should not happen */
    default:
      onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
      return {
        value: "",
        type: null,
        comment: "",
        range: [offset, offset + source.length, offset + source.length]
      };
  }
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, strict, onError);
  return {
    value,
    type: _type,
    comment: re.comment,
    range: [offset, valueEnd, re.offset]
  };
}
function plainValue(source, onError) {
  let badChar = "";
  switch (source[0]) {
    /* istanbul ignore next should not happen */
    case "	":
      badChar = "a tab character";
      break;
    case ",":
      badChar = "flow indicator character ,";
      break;
    case "%":
      badChar = "directive indicator character %";
      break;
    case "|":
    case ">": {
      badChar = `block scalar indicator ${source[0]}`;
      break;
    }
    case "@":
    case "`": {
      badChar = `reserved character ${source[0]}`;
      break;
    }
  }
  if (badChar)
    onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
  return unfoldLines(source);
}
function singleQuotedValue(source, onError) {
  if (source[source.length - 1] !== "'" || source.length === 1)
    onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
  return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
}
function unfoldLines(source) {
  const line = /(.*?)\r?\n/sy;
  let match = line.exec(source);
  if (!match)
    return source;
  let trimEnd, trimBoth;
  try {
    trimEnd = new RegExp("(?<![ 	])[ 	]+$");
    trimBoth = new RegExp("^[ 	]+|(?<![ 	])[ 	]+$", "g");
  } catch {
    trimEnd = /[ \t]+$/;
    trimBoth = /^[ \t]+|[ \t]+$/g;
  }
  let res = match[1].replace(trimEnd, "");
  let sep = " ";
  let pos = line.lastIndex;
  while (match = line.exec(source)) {
    const lm = match[1].replace(trimBoth, "");
    if (lm === "") {
      if (sep === "\n")
        res += sep;
      else
        sep = "\n";
    } else {
      res += sep + lm;
      sep = " ";
    }
    pos = line.lastIndex;
  }
  const last = /[ \t]*(.*)/sy;
  last.lastIndex = pos;
  match = last.exec(source);
  return res + sep + (match?.[1] ?? "");
}
function doubleQuotedValue(source, onError) {
  let res = "";
  for (let i = 1; i < source.length - 1; ++i) {
    const ch = source[i];
    if (ch === "\r" && source[i + 1] === "\n")
      continue;
    if (ch === "\n") {
      const { fold, offset } = foldNewline(source, i);
      res += fold;
      i = offset;
    } else if (ch === "\\") {
      let next = source[++i];
      const cc = escapeCodes[next];
      if (cc)
        res += cc;
      else if (next === "\n") {
        next = source[i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "\r" && source[i + 1] === "\n") {
        next = source[++i + 1];
        while (next === " " || next === "	")
          next = source[++i + 1];
      } else if (next === "x" || next === "u" || next === "U") {
        const length = next === "x" ? 2 : next === "u" ? 4 : 8;
        res += parseCharCode(source, i + 1, length, onError);
        i += length;
      } else {
        const raw = source.substr(i - 1, 2);
        onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
        res += raw;
      }
    } else if (ch === " " || ch === "	") {
      const wsStart = i;
      let next = source[i + 1];
      while (next === " " || next === "	")
        next = source[++i + 1];
      if (next !== "\n" && !(next === "\r" && source[i + 2] === "\n"))
        res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
    } else {
      res += ch;
    }
  }
  if (source[source.length - 1] !== '"' || source.length === 1)
    onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
  return res;
}
function foldNewline(source, offset) {
  let fold = "";
  let ch = source[offset + 1];
  while (ch === " " || ch === "	" || ch === "\n" || ch === "\r") {
    if (ch === "\r" && source[offset + 2] !== "\n")
      break;
    if (ch === "\n")
      fold += "\n";
    offset += 1;
    ch = source[offset + 1];
  }
  if (!fold)
    fold = " ";
  return { fold, offset };
}
var escapeCodes = {
  "0": "\0",
  // null character
  a: "\x07",
  // bell character
  b: "\b",
  // backspace
  e: "\x1B",
  // escape character
  f: "\f",
  // form feed
  n: "\n",
  // line feed
  r: "\r",
  // carriage return
  t: "	",
  // horizontal tab
  v: "\v",
  // vertical tab
  N: "\x85",
  // Unicode next line
  _: "\xA0",
  // Unicode non-breaking space
  L: "\u2028",
  // Unicode line separator
  P: "\u2029",
  // Unicode paragraph separator
  " ": " ",
  '"': '"',
  "/": "/",
  "\\": "\\",
  "	": "	"
};
function parseCharCode(source, offset, length, onError) {
  const cc = source.substr(offset, length);
  const ok2 = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
  const code = ok2 ? parseInt(cc, 16) : NaN;
  try {
    return String.fromCodePoint(code);
  } catch {
    const raw = source.substr(offset - 2, length + 2);
    onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
    return raw;
  }
}

// node_modules/yaml/browser/dist/compose/compose-scalar.js
function composeScalar(ctx, token, tagToken, onError) {
  const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar(ctx, token, onError) : resolveFlowScalar(token, ctx.options.strict, onError);
  const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
  let tag;
  if (ctx.options.stringKeys && ctx.atKey) {
    tag = ctx.schema[SCALAR];
  } else if (tagName)
    tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
  else if (token.type === "scalar")
    tag = findScalarTagByTest(ctx, value, token, onError);
  else
    tag = ctx.schema[SCALAR];
  let scalar;
  try {
    const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
    scalar = isScalar(res) ? res : new Scalar(res);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
    scalar = new Scalar(value);
  }
  scalar.range = range;
  scalar.source = value;
  if (type)
    scalar.type = type;
  if (tagName)
    scalar.tag = tagName;
  if (tag.format)
    scalar.format = tag.format;
  if (comment)
    scalar.comment = comment;
  return scalar;
}
function findScalarTagByName(schema4, value, tagName, tagToken, onError) {
  if (tagName === "!")
    return schema4[SCALAR];
  const matchWithTest = [];
  for (const tag of schema4.tags) {
    if (!tag.collection && tag.tag === tagName) {
      if (tag.default && tag.test)
        matchWithTest.push(tag);
      else
        return tag;
    }
  }
  for (const tag of matchWithTest)
    if (tag.test?.test(value))
      return tag;
  const kt = schema4.knownTags[tagName];
  if (kt && !kt.collection) {
    schema4.tags.push(Object.assign({}, kt, { default: false, test: void 0 }));
    return kt;
  }
  onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
  return schema4[SCALAR];
}
function findScalarTagByTest({ atKey, directives, schema: schema4 }, value, token, onError) {
  const tag = schema4.tags.find((tag2) => (tag2.default === true || atKey && tag2.default === "key") && tag2.test?.test(value)) || schema4[SCALAR];
  if (schema4.compat) {
    const compat = schema4.compat.find((tag2) => tag2.default && tag2.test?.test(value)) ?? schema4[SCALAR];
    if (tag.tag !== compat.tag) {
      const ts = directives.tagString(tag.tag);
      const cs2 = directives.tagString(compat.tag);
      const msg = `Value may be parsed as either ${ts} or ${cs2}`;
      onError(token, "TAG_RESOLVE_FAILED", msg, true);
    }
  }
  return tag;
}

// node_modules/yaml/browser/dist/compose/util-empty-scalar-position.js
function emptyScalarPosition(offset, before, pos) {
  if (before) {
    pos ?? (pos = before.length);
    for (let i = pos - 1; i >= 0; --i) {
      let st2 = before[i];
      switch (st2.type) {
        case "space":
        case "comment":
        case "newline":
          offset -= st2.source.length;
          continue;
      }
      st2 = before[++i];
      while (st2?.type === "space") {
        offset += st2.source.length;
        st2 = before[++i];
      }
      break;
    }
  }
  return offset;
}

// node_modules/yaml/browser/dist/compose/compose-node.js
var CN = { composeNode, composeEmptyNode };
function composeNode(ctx, token, props, onError) {
  const atKey = ctx.atKey;
  const { spaceBefore, comment, anchor, tag } = props;
  let node;
  let isSrcToken = true;
  switch (token.type) {
    case "alias":
      node = composeAlias(ctx, token, onError);
      if (anchor || tag)
        onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
      break;
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "block-scalar":
      node = composeScalar(ctx, token, tag, onError);
      if (anchor)
        node.anchor = anchor.source.substring(1);
      break;
    case "block-map":
    case "block-seq":
    case "flow-collection":
      try {
        node = composeCollection(CN, ctx, token, props, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        onError(token, "RESOURCE_EXHAUSTION", message);
      }
      break;
    default: {
      const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
      onError(token, "UNEXPECTED_TOKEN", message);
      isSrcToken = false;
    }
  }
  node ?? (node = composeEmptyNode(ctx, token.offset, void 0, null, props, onError));
  if (anchor && node.anchor === "")
    onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  if (atKey && ctx.options.stringKeys && (!isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
    const msg = "With stringKeys, all keys must be strings";
    onError(tag ?? token, "NON_STRING_KEY", msg);
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    if (token.type === "scalar" && token.source === "")
      node.comment = comment;
    else
      node.commentBefore = comment;
  }
  if (ctx.options.keepSourceTokens && isSrcToken)
    node.srcToken = token;
  return node;
}
function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
  const token = {
    type: "scalar",
    offset: emptyScalarPosition(offset, before, pos),
    indent: -1,
    source: ""
  };
  const node = composeScalar(ctx, token, tag, onError);
  if (anchor) {
    node.anchor = anchor.source.substring(1);
    if (node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
  }
  if (spaceBefore)
    node.spaceBefore = true;
  if (comment) {
    node.comment = comment;
    node.range[2] = end;
  }
  return node;
}
function composeAlias({ options }, { offset, source, end }, onError) {
  const alias = new Alias(source.substring(1));
  if (alias.source === "")
    onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
  if (alias.source.endsWith(":"))
    onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
  const valueEnd = offset + source.length;
  const re = resolveEnd(end, valueEnd, options.strict, onError);
  alias.range = [offset, valueEnd, re.offset];
  if (re.comment)
    alias.comment = re.comment;
  return alias;
}

// node_modules/yaml/browser/dist/compose/compose-doc.js
function composeDoc(options, directives, { offset, start, value, end }, onError) {
  const opts = Object.assign({ _directives: directives }, options);
  const doc = new Document(void 0, opts);
  const ctx = {
    atKey: false,
    atRoot: true,
    directives: doc.directives,
    options: doc.options,
    schema: doc.schema
  };
  const props = resolveProps(start, {
    indicator: "doc-start",
    next: value ?? end?.[0],
    offset,
    onError,
    parentIndent: 0,
    startOnNewline: true
  });
  if (props.found) {
    doc.directives.docStart = true;
    if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
      onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
  }
  doc.contents = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
  const contentEnd = doc.contents.range[2];
  const re = resolveEnd(end, contentEnd, false, onError);
  if (re.comment)
    doc.comment = re.comment;
  doc.range = [offset, contentEnd, re.offset];
  return doc;
}

// node_modules/yaml/browser/dist/compose/composer.js
function getErrorPos(src) {
  if (typeof src === "number")
    return [src, src + 1];
  if (Array.isArray(src))
    return src.length === 2 ? src : [src[0], src[1]];
  const { offset, source } = src;
  return [offset, offset + (typeof source === "string" ? source.length : 1)];
}
function parsePrelude(prelude) {
  let comment = "";
  let atComment = false;
  let afterEmptyLine = false;
  for (let i = 0; i < prelude.length; ++i) {
    const source = prelude[i];
    switch (source[0]) {
      case "#":
        comment += (comment === "" ? "" : afterEmptyLine ? "\n\n" : "\n") + (source.substring(1) || " ");
        atComment = true;
        afterEmptyLine = false;
        break;
      case "%":
        if (prelude[i + 1]?.[0] !== "#")
          i += 1;
        atComment = false;
        break;
      default:
        if (!atComment)
          afterEmptyLine = true;
        atComment = false;
    }
  }
  return { comment, afterEmptyLine };
}
var Composer = class {
  constructor(options = {}) {
    this.doc = null;
    this.atDirectives = false;
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
    this.onError = (source, code, message, warning) => {
      const pos = getErrorPos(source);
      if (warning)
        this.warnings.push(new YAMLWarning(pos, code, message));
      else
        this.errors.push(new YAMLParseError(pos, code, message));
    };
    this.directives = new Directives({ version: options.version || "1.2" });
    this.options = options;
  }
  decorate(doc, afterDoc) {
    const { comment, afterEmptyLine } = parsePrelude(this.prelude);
    if (comment) {
      const dc = doc.contents;
      if (afterDoc) {
        doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
      } else if (afterEmptyLine || doc.directives.docStart || !dc) {
        doc.commentBefore = comment;
      } else if (isCollection(dc) && !dc.flow && dc.items.length > 0) {
        let it2 = dc.items[0];
        if (isPair(it2))
          it2 = it2.key;
        const cb = it2.commentBefore;
        it2.commentBefore = cb ? `${comment}
${cb}` : comment;
      } else {
        const cb = dc.commentBefore;
        dc.commentBefore = cb ? `${comment}
${cb}` : comment;
      }
    }
    if (afterDoc) {
      for (let i = 0; i < this.errors.length; ++i)
        doc.errors.push(this.errors[i]);
      for (let i = 0; i < this.warnings.length; ++i)
        doc.warnings.push(this.warnings[i]);
    } else {
      doc.errors = this.errors;
      doc.warnings = this.warnings;
    }
    this.prelude = [];
    this.errors = [];
    this.warnings = [];
  }
  /**
   * Current stream status information.
   *
   * Mostly useful at the end of input for an empty stream.
   */
  streamInfo() {
    return {
      comment: parsePrelude(this.prelude).comment,
      directives: this.directives,
      errors: this.errors,
      warnings: this.warnings
    };
  }
  /**
   * Compose tokens into documents.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *compose(tokens2, forceDoc = false, endOffset = -1) {
    for (const token of tokens2)
      yield* this.next(token);
    yield* this.end(forceDoc, endOffset);
  }
  /** Advance the composer by one CST token. */
  *next(token) {
    switch (token.type) {
      case "directive":
        this.directives.add(token.source, (offset, message, warning) => {
          const pos = getErrorPos(token);
          pos[0] += offset;
          this.onError(pos, "BAD_DIRECTIVE", message, warning);
        });
        this.prelude.push(token.source);
        this.atDirectives = true;
        break;
      case "document": {
        const doc = composeDoc(this.options, this.directives, token, this.onError);
        if (this.atDirectives && !doc.directives.docStart)
          this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
        this.decorate(doc, false);
        if (this.doc)
          yield this.doc;
        this.doc = doc;
        this.atDirectives = false;
        break;
      }
      case "byte-order-mark":
      case "space":
        break;
      case "comment":
      case "newline":
        this.prelude.push(token.source);
        break;
      case "error": {
        const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
        const error = new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
        if (this.atDirectives || !this.doc)
          this.errors.push(error);
        else
          this.doc.errors.push(error);
        break;
      }
      case "doc-end": {
        if (!this.doc) {
          const msg = "Unexpected doc-end without preceding document";
          this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
          break;
        }
        this.doc.directives.docEnd = true;
        const end = resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
        this.decorate(this.doc, true);
        if (end.comment) {
          const dc = this.doc.comment;
          this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
        }
        this.doc.range[2] = end.offset;
        break;
      }
      default:
        this.errors.push(new YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
    }
  }
  /**
   * Call at end of input to yield any remaining document.
   *
   * @param forceDoc - If the stream contains no document, still emit a final document including any comments and directives that would be applied to a subsequent document.
   * @param endOffset - Should be set if `forceDoc` is also set, to set the document range end and to indicate errors correctly.
   */
  *end(forceDoc = false, endOffset = -1) {
    if (this.doc) {
      this.decorate(this.doc, true);
      yield this.doc;
      this.doc = null;
    } else if (forceDoc) {
      const opts = Object.assign({ _directives: this.directives }, this.options);
      const doc = new Document(void 0, opts);
      if (this.atDirectives)
        this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
      doc.range = [0, endOffset, endOffset];
      this.decorate(doc, false);
      yield doc;
    }
  }
};

// node_modules/yaml/browser/dist/parse/cst-visit.js
var BREAK2 = /* @__PURE__ */ Symbol("break visit");
var SKIP2 = /* @__PURE__ */ Symbol("skip children");
var REMOVE2 = /* @__PURE__ */ Symbol("remove item");
function visit2(cst, visitor) {
  if ("type" in cst && cst.type === "document")
    cst = { start: cst.start, value: cst.value };
  _visit(Object.freeze([]), cst, visitor);
}
visit2.BREAK = BREAK2;
visit2.SKIP = SKIP2;
visit2.REMOVE = REMOVE2;
visit2.itemAtPath = (cst, path) => {
  let item = cst;
  for (const [field, index] of path) {
    const tok = item?.[field];
    if (tok && "items" in tok) {
      item = tok.items[index];
    } else
      return void 0;
  }
  return item;
};
visit2.parentCollection = (cst, path) => {
  const parent2 = visit2.itemAtPath(cst, path.slice(0, -1));
  const field = path[path.length - 1][0];
  const coll = parent2?.[field];
  if (coll && "items" in coll)
    return coll;
  throw new Error("Parent collection not found");
};
function _visit(path, item, visitor) {
  let ctrl = visitor(item, path);
  if (typeof ctrl === "symbol")
    return ctrl;
  for (const field of ["key", "value"]) {
    const token = item[field];
    if (token && "items" in token) {
      for (let i = 0; i < token.items.length; ++i) {
        const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
        if (typeof ci === "number")
          i = ci - 1;
        else if (ci === BREAK2)
          return BREAK2;
        else if (ci === REMOVE2) {
          token.items.splice(i, 1);
          i -= 1;
        }
      }
      if (typeof ctrl === "function" && field === "key")
        ctrl = ctrl(item, path);
    }
  }
  return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
}

// node_modules/yaml/browser/dist/parse/cst.js
var BOM = "\uFEFF";
var DOCUMENT = "";
var FLOW_END = "";
var SCALAR2 = "";
function tokenType(source) {
  switch (source) {
    case BOM:
      return "byte-order-mark";
    case DOCUMENT:
      return "doc-mode";
    case FLOW_END:
      return "flow-error-end";
    case SCALAR2:
      return "scalar";
    case "---":
      return "doc-start";
    case "...":
      return "doc-end";
    case "":
    case "\n":
    case "\r\n":
      return "newline";
    case "-":
      return "seq-item-ind";
    case "?":
      return "explicit-key-ind";
    case ":":
      return "map-value-ind";
    case "{":
      return "flow-map-start";
    case "}":
      return "flow-map-end";
    case "[":
      return "flow-seq-start";
    case "]":
      return "flow-seq-end";
    case ",":
      return "comma";
  }
  switch (source[0]) {
    case " ":
    case "	":
      return "space";
    case "#":
      return "comment";
    case "%":
      return "directive-line";
    case "*":
      return "alias";
    case "&":
      return "anchor";
    case "!":
      return "tag";
    case "'":
      return "single-quoted-scalar";
    case '"':
      return "double-quoted-scalar";
    case "|":
    case ">":
      return "block-scalar-header";
  }
  return null;
}

// node_modules/yaml/browser/dist/parse/lexer.js
function isEmpty(ch) {
  switch (ch) {
    case void 0:
    case " ":
    case "\n":
    case "\r":
    case "	":
      return true;
    default:
      return false;
  }
}
var hexDigits = new Set("0123456789ABCDEFabcdef");
var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
var flowIndicatorChars = new Set(",[]{}");
var invalidAnchorChars = new Set(" ,[]{}\n\r	");
var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);
var Lexer = class {
  constructor() {
    this.atEnd = false;
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    this.buffer = "";
    this.flowKey = false;
    this.flowLevel = 0;
    this.indentNext = 0;
    this.indentValue = 0;
    this.lineEndPos = null;
    this.next = null;
    this.pos = 0;
  }
  /**
   * Generate YAML tokens from the `source` string. If `incomplete`,
   * a part of the last line may be left as a buffer for the next call.
   *
   * @returns A generator of lexical tokens
   */
  *lex(source, incomplete = false) {
    if (source) {
      if (typeof source !== "string")
        throw TypeError("source is not a string");
      this.buffer = this.buffer ? this.buffer + source : source;
      this.lineEndPos = null;
    }
    this.atEnd = !incomplete;
    let next = this.next ?? "stream";
    while (next && (incomplete || this.hasChars(1)))
      next = yield* this.parseNext(next);
  }
  atLineEnd() {
    let i = this.pos;
    let ch = this.buffer[i];
    while (ch === " " || ch === "	")
      ch = this.buffer[++i];
    if (!ch || ch === "#" || ch === "\n")
      return true;
    if (ch === "\r")
      return this.buffer[i + 1] === "\n";
    return false;
  }
  charAt(n) {
    return this.buffer[this.pos + n];
  }
  continueScalar(offset) {
    let ch = this.buffer[offset];
    if (this.indentNext > 0) {
      let indent = 0;
      while (ch === " ")
        ch = this.buffer[++indent + offset];
      if (ch === "\r") {
        const next = this.buffer[indent + offset + 1];
        if (next === "\n" || !next && !this.atEnd)
          return offset + indent + 1;
      }
      return ch === "\n" || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
    }
    if (ch === "-" || ch === ".") {
      const dt2 = this.buffer.substr(offset, 3);
      if ((dt2 === "---" || dt2 === "...") && isEmpty(this.buffer[offset + 3]))
        return -1;
    }
    return offset;
  }
  getLine() {
    let end = this.lineEndPos;
    if (typeof end !== "number" || end !== -1 && end < this.pos) {
      end = this.buffer.indexOf("\n", this.pos);
      this.lineEndPos = end;
    }
    if (end === -1)
      return this.atEnd ? this.buffer.substring(this.pos) : null;
    if (this.buffer[end - 1] === "\r")
      end -= 1;
    return this.buffer.substring(this.pos, end);
  }
  hasChars(n) {
    return this.pos + n <= this.buffer.length;
  }
  setNext(state) {
    this.buffer = this.buffer.substring(this.pos);
    this.pos = 0;
    this.lineEndPos = null;
    this.next = state;
    return null;
  }
  peek(n) {
    return this.buffer.substr(this.pos, n);
  }
  *parseNext(next) {
    switch (next) {
      case "stream":
        return yield* this.parseStream();
      case "line-start":
        return yield* this.parseLineStart();
      case "block-start":
        return yield* this.parseBlockStart();
      case "doc":
        return yield* this.parseDocument();
      case "flow":
        return yield* this.parseFlowCollection();
      case "quoted-scalar":
        return yield* this.parseQuotedScalar();
      case "block-scalar":
        return yield* this.parseBlockScalar();
      case "plain-scalar":
        return yield* this.parsePlainScalar();
    }
  }
  *parseStream() {
    let line = this.getLine();
    if (line === null)
      return this.setNext("stream");
    if (line[0] === BOM) {
      yield* this.pushCount(1);
      line = line.substring(1);
    }
    if (line[0] === "%") {
      let dirEnd = line.length;
      let cs2 = line.indexOf("#");
      while (cs2 !== -1) {
        const ch = line[cs2 - 1];
        if (ch === " " || ch === "	") {
          dirEnd = cs2 - 1;
          break;
        } else {
          cs2 = line.indexOf("#", cs2 + 1);
        }
      }
      while (true) {
        const ch = line[dirEnd - 1];
        if (ch === " " || ch === "	")
          dirEnd -= 1;
        else
          break;
      }
      const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
      yield* this.pushCount(line.length - n);
      this.pushNewline();
      return "stream";
    }
    if (this.atLineEnd()) {
      const sp = yield* this.pushSpaces(true);
      yield* this.pushCount(line.length - sp);
      yield* this.pushNewline();
      return "stream";
    }
    yield DOCUMENT;
    return yield* this.parseLineStart();
  }
  *parseLineStart() {
    const ch = this.charAt(0);
    if (!ch && !this.atEnd)
      return this.setNext("line-start");
    if (ch === "-" || ch === ".") {
      if (!this.atEnd && !this.hasChars(4))
        return this.setNext("line-start");
      const s = this.peek(3);
      if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
        yield* this.pushCount(3);
        this.indentValue = 0;
        this.indentNext = 0;
        return s === "---" ? "doc" : "stream";
      }
    }
    this.indentValue = yield* this.pushSpaces(false);
    if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
      this.indentNext = this.indentValue;
    return yield* this.parseBlockStart();
  }
  *parseBlockStart() {
    const [ch0, ch1] = this.peek(2);
    if (!ch1 && !this.atEnd)
      return this.setNext("block-start");
    if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
      const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
      this.indentNext = this.indentValue + 1;
      this.indentValue += n;
      return "block-start";
    }
    return "doc";
  }
  *parseDocument() {
    yield* this.pushSpaces(true);
    const line = this.getLine();
    if (line === null)
      return this.setNext("doc");
    let n = yield* this.pushIndicators();
    switch (line[n]) {
      case "#":
        yield* this.pushCount(line.length - n);
      // fallthrough
      case void 0:
        yield* this.pushNewline();
        return yield* this.parseLineStart();
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel = 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        return "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "doc";
      case '"':
      case "'":
        return yield* this.parseQuotedScalar();
      case "|":
      case ">":
        n += yield* this.parseBlockScalarHeader();
        n += yield* this.pushSpaces(true);
        yield* this.pushCount(line.length - n);
        yield* this.pushNewline();
        return yield* this.parseBlockScalar();
      default:
        return yield* this.parsePlainScalar();
    }
  }
  *parseFlowCollection() {
    let nl, sp;
    let indent = -1;
    do {
      nl = yield* this.pushNewline();
      if (nl > 0) {
        sp = yield* this.pushSpaces(false);
        this.indentValue = indent = sp;
      } else {
        sp = 0;
      }
      sp += yield* this.pushSpaces(true);
    } while (nl + sp > 0);
    const line = this.getLine();
    if (line === null)
      return this.setNext("flow");
    if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
      const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
      if (!atFlowEndMarker) {
        this.flowLevel = 0;
        yield FLOW_END;
        return yield* this.parseLineStart();
      }
    }
    let n = 0;
    while (line[n] === ",") {
      n += yield* this.pushCount(1);
      n += yield* this.pushSpaces(true);
      this.flowKey = false;
    }
    n += yield* this.pushIndicators();
    switch (line[n]) {
      case void 0:
        return "flow";
      case "#":
        yield* this.pushCount(line.length - n);
        return "flow";
      case "{":
      case "[":
        yield* this.pushCount(1);
        this.flowKey = false;
        this.flowLevel += 1;
        return "flow";
      case "}":
      case "]":
        yield* this.pushCount(1);
        this.flowKey = true;
        this.flowLevel -= 1;
        return this.flowLevel ? "flow" : "doc";
      case "*":
        yield* this.pushUntil(isNotAnchorChar);
        return "flow";
      case '"':
      case "'":
        this.flowKey = true;
        return yield* this.parseQuotedScalar();
      case ":": {
        const next = this.charAt(1);
        if (this.flowKey || isEmpty(next) || next === ",") {
          this.flowKey = false;
          yield* this.pushCount(1);
          yield* this.pushSpaces(true);
          return "flow";
        }
      }
      // fallthrough
      default:
        this.flowKey = false;
        return yield* this.parsePlainScalar();
    }
  }
  *parseQuotedScalar() {
    const quote = this.charAt(0);
    let end = this.buffer.indexOf(quote, this.pos + 1);
    if (quote === "'") {
      while (end !== -1 && this.buffer[end + 1] === "'")
        end = this.buffer.indexOf("'", end + 2);
    } else {
      while (end !== -1) {
        let n = 0;
        while (this.buffer[end - 1 - n] === "\\")
          n += 1;
        if (n % 2 === 0)
          break;
        end = this.buffer.indexOf('"', end + 1);
      }
    }
    const qb = this.buffer.substring(0, end);
    let nl = qb.indexOf("\n", this.pos);
    if (nl !== -1) {
      while (nl !== -1) {
        const cs2 = this.continueScalar(nl + 1);
        if (cs2 === -1)
          break;
        nl = qb.indexOf("\n", cs2);
      }
      if (nl !== -1) {
        end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
      }
    }
    if (end === -1) {
      if (!this.atEnd)
        return this.setNext("quoted-scalar");
      end = this.buffer.length;
    }
    yield* this.pushToIndex(end + 1, false);
    return this.flowLevel ? "flow" : "doc";
  }
  *parseBlockScalarHeader() {
    this.blockScalarIndent = -1;
    this.blockScalarKeep = false;
    let i = this.pos;
    while (true) {
      const ch = this.buffer[++i];
      if (ch === "+")
        this.blockScalarKeep = true;
      else if (ch > "0" && ch <= "9")
        this.blockScalarIndent = Number(ch) - 1;
      else if (ch !== "-")
        break;
    }
    return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
  }
  *parseBlockScalar() {
    let nl = this.pos - 1;
    let indent = 0;
    let ch;
    loop: for (let i2 = this.pos; ch = this.buffer[i2]; ++i2) {
      switch (ch) {
        case " ":
          indent += 1;
          break;
        case "\n":
          nl = i2;
          indent = 0;
          break;
        case "\r": {
          const next = this.buffer[i2 + 1];
          if (!next && !this.atEnd)
            return this.setNext("block-scalar");
          if (next === "\n")
            break;
        }
        // fallthrough
        default:
          break loop;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("block-scalar");
    if (indent >= this.indentNext) {
      if (this.blockScalarIndent === -1)
        this.indentNext = indent;
      else {
        this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
      }
      do {
        const cs2 = this.continueScalar(nl + 1);
        if (cs2 === -1)
          break;
        nl = this.buffer.indexOf("\n", cs2);
      } while (nl !== -1);
      if (nl === -1) {
        if (!this.atEnd)
          return this.setNext("block-scalar");
        nl = this.buffer.length;
      }
    }
    let i = nl + 1;
    ch = this.buffer[i];
    while (ch === " ")
      ch = this.buffer[++i];
    if (ch === "	") {
      while (ch === "	" || ch === " " || ch === "\r" || ch === "\n")
        ch = this.buffer[++i];
      nl = i - 1;
    } else if (!this.blockScalarKeep) {
      do {
        let i2 = nl - 1;
        let ch2 = this.buffer[i2];
        if (ch2 === "\r")
          ch2 = this.buffer[--i2];
        const lastChar = i2;
        while (ch2 === " ")
          ch2 = this.buffer[--i2];
        if (ch2 === "\n" && i2 >= this.pos && i2 + 1 + indent > lastChar)
          nl = i2;
        else
          break;
      } while (true);
    }
    yield SCALAR2;
    yield* this.pushToIndex(nl + 1, true);
    return yield* this.parseLineStart();
  }
  *parsePlainScalar() {
    const inFlow = this.flowLevel > 0;
    let end = this.pos - 1;
    let i = this.pos - 1;
    let ch;
    while (ch = this.buffer[++i]) {
      if (ch === ":") {
        const next = this.buffer[i + 1];
        if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
          break;
        end = i;
      } else if (isEmpty(ch)) {
        let next = this.buffer[i + 1];
        if (ch === "\r") {
          if (next === "\n") {
            i += 1;
            ch = "\n";
            next = this.buffer[i + 1];
          } else
            end = i;
        }
        if (next === "#" || inFlow && flowIndicatorChars.has(next))
          break;
        if (ch === "\n") {
          const cs2 = this.continueScalar(i + 1);
          if (cs2 === -1)
            break;
          i = Math.max(i, cs2 - 2);
        }
      } else {
        if (inFlow && flowIndicatorChars.has(ch))
          break;
        end = i;
      }
    }
    if (!ch && !this.atEnd)
      return this.setNext("plain-scalar");
    yield SCALAR2;
    yield* this.pushToIndex(end + 1, true);
    return inFlow ? "flow" : "doc";
  }
  *pushCount(n) {
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos += n;
      return n;
    }
    return 0;
  }
  *pushToIndex(i, allowEmpty) {
    const s = this.buffer.slice(this.pos, i);
    if (s) {
      yield s;
      this.pos += s.length;
      return s.length;
    } else if (allowEmpty)
      yield "";
    return 0;
  }
  *pushIndicators() {
    let n = 0;
    loop: while (true) {
      switch (this.charAt(0)) {
        case "!":
          n += yield* this.pushTag();
          n += yield* this.pushSpaces(true);
          continue loop;
        case "&":
          n += yield* this.pushUntil(isNotAnchorChar);
          n += yield* this.pushSpaces(true);
          continue loop;
        case "-":
        // this is an error
        case "?":
        // this is an error outside flow collections
        case ":": {
          const inFlow = this.flowLevel > 0;
          const ch1 = this.charAt(1);
          if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
            if (!inFlow)
              this.indentNext = this.indentValue + 1;
            else if (this.flowKey)
              this.flowKey = false;
            n += yield* this.pushCount(1);
            n += yield* this.pushSpaces(true);
            continue loop;
          }
        }
      }
      break loop;
    }
    return n;
  }
  *pushTag() {
    if (this.charAt(1) === "<") {
      let i = this.pos + 2;
      let ch = this.buffer[i];
      while (!isEmpty(ch) && ch !== ">")
        ch = this.buffer[++i];
      return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
    } else {
      let i = this.pos + 1;
      let ch = this.buffer[i];
      while (ch) {
        if (tagChars.has(ch))
          ch = this.buffer[++i];
        else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
          ch = this.buffer[i += 3];
        } else
          break;
      }
      return yield* this.pushToIndex(i, false);
    }
  }
  *pushNewline() {
    const ch = this.buffer[this.pos];
    if (ch === "\n")
      return yield* this.pushCount(1);
    else if (ch === "\r" && this.charAt(1) === "\n")
      return yield* this.pushCount(2);
    else
      return 0;
  }
  *pushSpaces(allowTabs) {
    let i = this.pos - 1;
    let ch;
    do {
      ch = this.buffer[++i];
    } while (ch === " " || allowTabs && ch === "	");
    const n = i - this.pos;
    if (n > 0) {
      yield this.buffer.substr(this.pos, n);
      this.pos = i;
    }
    return n;
  }
  *pushUntil(test) {
    let i = this.pos;
    let ch = this.buffer[i];
    while (!test(ch))
      ch = this.buffer[++i];
    return yield* this.pushToIndex(i, false);
  }
};

// node_modules/yaml/browser/dist/parse/line-counter.js
var LineCounter = class {
  constructor() {
    this.lineStarts = [];
    this.addNewLine = (offset) => this.lineStarts.push(offset);
    this.linePos = (offset) => {
      let low = 0;
      let high = this.lineStarts.length;
      while (low < high) {
        const mid = low + high >> 1;
        if (this.lineStarts[mid] < offset)
          low = mid + 1;
        else
          high = mid;
      }
      if (this.lineStarts[low] === offset)
        return { line: low + 1, col: 1 };
      if (low === 0)
        return { line: 0, col: offset };
      const start = this.lineStarts[low - 1];
      return { line: low, col: offset - start + 1 };
    };
  }
};

// node_modules/yaml/browser/dist/parse/parser.js
function includesToken(list, type) {
  for (let i = 0; i < list.length; ++i)
    if (list[i].type === type)
      return true;
  return false;
}
function findNonEmptyIndex(list) {
  for (let i = 0; i < list.length; ++i) {
    switch (list[i].type) {
      case "space":
      case "comment":
      case "newline":
        break;
      default:
        return i;
    }
  }
  return -1;
}
function isFlowToken(token) {
  switch (token?.type) {
    case "alias":
    case "scalar":
    case "single-quoted-scalar":
    case "double-quoted-scalar":
    case "flow-collection":
      return true;
    default:
      return false;
  }
}
function getPrevProps(parent2) {
  switch (parent2.type) {
    case "document":
      return parent2.start;
    case "block-map": {
      const it2 = parent2.items[parent2.items.length - 1];
      return it2.sep ?? it2.start;
    }
    case "block-seq":
      return parent2.items[parent2.items.length - 1].start;
    /* istanbul ignore next should not happen */
    default:
      return [];
  }
}
function getFirstKeyStartProps(prev) {
  if (prev.length === 0)
    return [];
  let i = prev.length;
  loop: while (--i >= 0) {
    switch (prev[i].type) {
      case "doc-start":
      case "explicit-key-ind":
      case "map-value-ind":
      case "seq-item-ind":
      case "newline":
        break loop;
    }
  }
  while (prev[++i]?.type === "space") {
  }
  return prev.splice(i, prev.length);
}
function arrayPushArray(target, source) {
  if (source.length < 1e5)
    Array.prototype.push.apply(target, source);
  else
    for (let i = 0; i < source.length; ++i)
      target.push(source[i]);
}
function fixFlowSeqItems(fc) {
  if (fc.start.type === "flow-seq-start") {
    for (const it2 of fc.items) {
      if (it2.sep && !it2.value && !includesToken(it2.start, "explicit-key-ind") && !includesToken(it2.sep, "map-value-ind")) {
        if (it2.key)
          it2.value = it2.key;
        delete it2.key;
        if (isFlowToken(it2.value)) {
          if (it2.value.end)
            arrayPushArray(it2.value.end, it2.sep);
          else
            it2.value.end = it2.sep;
        } else
          arrayPushArray(it2.start, it2.sep);
        delete it2.sep;
      }
    }
  }
}
var Parser = class {
  /**
   * @param onNewLine - If defined, called separately with the start position of
   *   each new line (in `parse()`, including the start of input).
   */
  constructor(onNewLine) {
    this.atNewLine = true;
    this.atScalar = false;
    this.indent = 0;
    this.offset = 0;
    this.onKeyLine = false;
    this.stack = [];
    this.source = "";
    this.type = "";
    this.lexer = new Lexer();
    this.onNewLine = onNewLine;
  }
  /**
   * Parse `source` as a YAML stream.
   * If `incomplete`, a part of the last line may be left as a buffer for the next call.
   *
   * Errors are not thrown, but yielded as `{ type: 'error', message }` tokens.
   *
   * @returns A generator of tokens representing each directive, document, and other structure.
   */
  *parse(source, incomplete = false) {
    if (this.onNewLine && this.offset === 0)
      this.onNewLine(0);
    for (const lexeme of this.lexer.lex(source, incomplete))
      yield* this.next(lexeme);
    if (!incomplete)
      yield* this.end();
  }
  /**
   * Advance the parser by the `source` of one lexical token.
   */
  *next(source) {
    this.source = source;
    if (this.atScalar) {
      this.atScalar = false;
      yield* this.step();
      this.offset += source.length;
      return;
    }
    const type = tokenType(source);
    if (!type) {
      const message = `Not a YAML token: ${source}`;
      yield* this.pop({ type: "error", offset: this.offset, message, source });
      this.offset += source.length;
    } else if (type === "scalar") {
      this.atNewLine = false;
      this.atScalar = true;
      this.type = "scalar";
    } else {
      this.type = type;
      yield* this.step();
      switch (type) {
        case "newline":
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine)
            this.onNewLine(this.offset + source.length);
          break;
        case "space":
          if (this.atNewLine && source[0] === " ")
            this.indent += source.length;
          break;
        case "explicit-key-ind":
        case "map-value-ind":
        case "seq-item-ind":
          if (this.atNewLine)
            this.indent += source.length;
          break;
        case "doc-mode":
        case "flow-error-end":
          return;
        default:
          this.atNewLine = false;
      }
      this.offset += source.length;
    }
  }
  /** Call at end of input to push out any remaining constructions */
  *end() {
    while (this.stack.length > 0)
      yield* this.pop();
  }
  get sourceToken() {
    const st2 = {
      type: this.type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
    return st2;
  }
  *step() {
    const top = this.peek(1);
    if (this.type === "doc-end" && top?.type !== "doc-end") {
      while (this.stack.length > 0)
        yield* this.pop();
      this.stack.push({
        type: "doc-end",
        offset: this.offset,
        source: this.source
      });
      return;
    }
    if (!top)
      return yield* this.stream();
    switch (top.type) {
      case "document":
        return yield* this.document(top);
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return yield* this.scalar(top);
      case "block-scalar":
        return yield* this.blockScalar(top);
      case "block-map":
        return yield* this.blockMap(top);
      case "block-seq":
        return yield* this.blockSequence(top);
      case "flow-collection":
        return yield* this.flowCollection(top);
      case "doc-end":
        return yield* this.documentEnd(top);
    }
    yield* this.pop();
  }
  peek(n) {
    return this.stack[this.stack.length - n];
  }
  *pop(error) {
    const token = error ?? this.stack.pop();
    if (!token) {
      const message = "Tried to pop an empty stack";
      yield { type: "error", offset: this.offset, source: "", message };
    } else if (this.stack.length === 0) {
      yield token;
    } else {
      const top = this.peek(1);
      if (token.type === "block-scalar") {
        token.indent = "indent" in top ? top.indent : 0;
      } else if (token.type === "flow-collection" && top.type === "document") {
        token.indent = 0;
      }
      if (token.type === "flow-collection")
        fixFlowSeqItems(token);
      switch (top.type) {
        case "document":
          top.value = token;
          break;
        case "block-scalar":
          top.props.push(token);
          break;
        case "block-map": {
          const it2 = top.items[top.items.length - 1];
          if (it2.value) {
            top.items.push({ start: [], key: token, sep: [] });
            this.onKeyLine = true;
            return;
          } else if (it2.sep) {
            it2.value = token;
          } else {
            Object.assign(it2, { key: token, sep: [] });
            this.onKeyLine = !it2.explicitKey;
            return;
          }
          break;
        }
        case "block-seq": {
          const it2 = top.items[top.items.length - 1];
          if (it2.value)
            top.items.push({ start: [], value: token });
          else
            it2.value = token;
          break;
        }
        case "flow-collection": {
          const it2 = top.items[top.items.length - 1];
          if (!it2 || it2.value)
            top.items.push({ start: [], key: token, sep: [] });
          else if (it2.sep)
            it2.value = token;
          else
            Object.assign(it2, { key: token, sep: [] });
          return;
        }
        /* istanbul ignore next should not happen */
        default:
          yield* this.pop();
          yield* this.pop(token);
      }
      if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
        const last = token.items[token.items.length - 1];
        if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st2) => st2.type !== "comment" || st2.indent < token.indent))) {
          if (top.type === "document")
            top.end = last.start;
          else
            top.items.push({ start: last.start });
          token.items.splice(-1, 1);
        }
      }
    }
  }
  *stream() {
    switch (this.type) {
      case "directive-line":
        yield { type: "directive", offset: this.offset, source: this.source };
        return;
      case "byte-order-mark":
      case "space":
      case "comment":
      case "newline":
        yield this.sourceToken;
        return;
      case "doc-mode":
      case "doc-start": {
        const doc = {
          type: "document",
          offset: this.offset,
          start: []
        };
        if (this.type === "doc-start")
          doc.start.push(this.sourceToken);
        this.stack.push(doc);
        return;
      }
    }
    yield {
      type: "error",
      offset: this.offset,
      message: `Unexpected ${this.type} token in YAML stream`,
      source: this.source
    };
  }
  *document(doc) {
    if (doc.value)
      return yield* this.lineEnd(doc);
    switch (this.type) {
      case "doc-start": {
        if (findNonEmptyIndex(doc.start) !== -1) {
          yield* this.pop();
          yield* this.step();
        } else
          doc.start.push(this.sourceToken);
        return;
      }
      case "anchor":
      case "tag":
      case "space":
      case "comment":
      case "newline":
        doc.start.push(this.sourceToken);
        return;
    }
    const bv = this.startBlockValue(doc);
    if (bv)
      this.stack.push(bv);
    else {
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML document`,
        source: this.source
      };
    }
  }
  *scalar(scalar) {
    if (this.type === "map-value-ind") {
      const prev = getPrevProps(this.peek(2));
      const start = getFirstKeyStartProps(prev);
      let sep;
      if (scalar.end) {
        sep = scalar.end;
        sep.push(this.sourceToken);
        delete scalar.end;
      } else
        sep = [this.sourceToken];
      const map2 = {
        type: "block-map",
        offset: scalar.offset,
        indent: scalar.indent,
        items: [{ start, key: scalar, sep }]
      };
      this.onKeyLine = true;
      this.stack[this.stack.length - 1] = map2;
    } else
      yield* this.lineEnd(scalar);
  }
  *blockScalar(scalar) {
    switch (this.type) {
      case "space":
      case "comment":
      case "newline":
        scalar.props.push(this.sourceToken);
        return;
      case "scalar":
        scalar.source = this.source;
        this.atNewLine = true;
        this.indent = 0;
        if (this.onNewLine) {
          let nl = this.source.indexOf("\n") + 1;
          while (nl !== 0) {
            this.onNewLine(this.offset + nl);
            nl = this.source.indexOf("\n", nl) + 1;
          }
        }
        yield* this.pop();
        break;
      /* istanbul ignore next should not happen */
      default:
        yield* this.pop();
        yield* this.step();
    }
  }
  *blockMap(map2) {
    const it2 = map2.items[map2.items.length - 1];
    switch (this.type) {
      case "newline":
        this.onKeyLine = false;
        if (it2.value) {
          const end = "end" in it2.value ? it2.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if (last?.type === "comment")
            end?.push(this.sourceToken);
          else
            map2.items.push({ start: [this.sourceToken] });
        } else if (it2.sep) {
          it2.sep.push(this.sourceToken);
        } else {
          it2.start.push(this.sourceToken);
        }
        return;
      case "space":
      case "comment":
        if (it2.value) {
          map2.items.push({ start: [this.sourceToken] });
        } else if (it2.sep) {
          it2.sep.push(this.sourceToken);
        } else {
          if (this.atIndentedComment(it2.start, map2.indent)) {
            const prev = map2.items[map2.items.length - 2];
            const end = prev?.value?.end;
            if (Array.isArray(end)) {
              arrayPushArray(end, it2.start);
              end.push(this.sourceToken);
              map2.items.pop();
              return;
            }
          }
          it2.start.push(this.sourceToken);
        }
        return;
    }
    if (this.indent >= map2.indent) {
      const atMapIndent = !this.onKeyLine && this.indent === map2.indent;
      const atNextItem = atMapIndent && (it2.sep || it2.explicitKey) && this.type !== "seq-item-ind";
      let start = [];
      if (atNextItem && it2.sep && !it2.value) {
        const nl = [];
        for (let i = 0; i < it2.sep.length; ++i) {
          const st2 = it2.sep[i];
          switch (st2.type) {
            case "newline":
              nl.push(i);
              break;
            case "space":
              break;
            case "comment":
              if (st2.indent > map2.indent)
                nl.length = 0;
              break;
            default:
              nl.length = 0;
          }
        }
        if (nl.length >= 2)
          start = it2.sep.splice(nl[1]);
      }
      switch (this.type) {
        case "anchor":
        case "tag":
          if (atNextItem || it2.value) {
            start.push(this.sourceToken);
            map2.items.push({ start });
            this.onKeyLine = true;
          } else if (it2.sep) {
            it2.sep.push(this.sourceToken);
          } else {
            it2.start.push(this.sourceToken);
          }
          return;
        case "explicit-key-ind":
          if (!it2.sep && !it2.explicitKey) {
            it2.start.push(this.sourceToken);
            it2.explicitKey = true;
          } else if (atNextItem || it2.value) {
            start.push(this.sourceToken);
            map2.items.push({ start, explicitKey: true });
          } else {
            this.stack.push({
              type: "block-map",
              offset: this.offset,
              indent: this.indent,
              items: [{ start: [this.sourceToken], explicitKey: true }]
            });
          }
          this.onKeyLine = true;
          return;
        case "map-value-ind":
          if (it2.explicitKey) {
            if (!it2.sep) {
              if (includesToken(it2.start, "newline")) {
                Object.assign(it2, { key: null, sep: [this.sourceToken] });
              } else {
                const start2 = getFirstKeyStartProps(it2.start);
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: start2, key: null, sep: [this.sourceToken] }]
                });
              }
            } else if (it2.value) {
              map2.items.push({ start: [], key: null, sep: [this.sourceToken] });
            } else if (includesToken(it2.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start, key: null, sep: [this.sourceToken] }]
              });
            } else if (isFlowToken(it2.key) && !includesToken(it2.sep, "newline")) {
              const start2 = getFirstKeyStartProps(it2.start);
              const key = it2.key;
              const sep = it2.sep;
              sep.push(this.sourceToken);
              delete it2.key;
              delete it2.sep;
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: start2, key, sep }]
              });
            } else if (start.length > 0) {
              it2.sep = it2.sep.concat(start, this.sourceToken);
            } else {
              it2.sep.push(this.sourceToken);
            }
          } else {
            if (!it2.sep) {
              Object.assign(it2, { key: null, sep: [this.sourceToken] });
            } else if (it2.value || atNextItem) {
              map2.items.push({ start, key: null, sep: [this.sourceToken] });
            } else if (includesToken(it2.sep, "map-value-ind")) {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [], key: null, sep: [this.sourceToken] }]
              });
            } else {
              it2.sep.push(this.sourceToken);
            }
          }
          this.onKeyLine = true;
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (atNextItem || it2.value) {
            map2.items.push({ start, key: fs, sep: [] });
            this.onKeyLine = true;
          } else if (it2.sep) {
            this.stack.push(fs);
          } else {
            Object.assign(it2, { key: fs, sep: [] });
            this.onKeyLine = true;
          }
          return;
        }
        default: {
          const bv = this.startBlockValue(map2);
          if (bv) {
            if (bv.type === "block-seq") {
              if (!it2.explicitKey && it2.sep && !includesToken(it2.sep, "newline")) {
                yield* this.pop({
                  type: "error",
                  offset: this.offset,
                  message: "Unexpected block-seq-ind on same line with key",
                  source: this.source
                });
                return;
              }
            } else if (atMapIndent) {
              map2.items.push({ start });
            }
            this.stack.push(bv);
            return;
          }
        }
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *blockSequence(seq2) {
    const it2 = seq2.items[seq2.items.length - 1];
    switch (this.type) {
      case "newline":
        if (it2.value) {
          const end = "end" in it2.value ? it2.value.end : void 0;
          const last = Array.isArray(end) ? end[end.length - 1] : void 0;
          if (last?.type === "comment")
            end?.push(this.sourceToken);
          else
            seq2.items.push({ start: [this.sourceToken] });
        } else
          it2.start.push(this.sourceToken);
        return;
      case "space":
      case "comment":
        if (it2.value)
          seq2.items.push({ start: [this.sourceToken] });
        else {
          if (this.atIndentedComment(it2.start, seq2.indent)) {
            const prev = seq2.items[seq2.items.length - 2];
            const end = prev?.value?.end;
            if (Array.isArray(end)) {
              arrayPushArray(end, it2.start);
              end.push(this.sourceToken);
              seq2.items.pop();
              return;
            }
          }
          it2.start.push(this.sourceToken);
        }
        return;
      case "anchor":
      case "tag":
        if (it2.value || this.indent <= seq2.indent)
          break;
        it2.start.push(this.sourceToken);
        return;
      case "seq-item-ind":
        if (this.indent !== seq2.indent)
          break;
        if (it2.value || includesToken(it2.start, "seq-item-ind"))
          seq2.items.push({ start: [this.sourceToken] });
        else
          it2.start.push(this.sourceToken);
        return;
    }
    if (this.indent > seq2.indent) {
      const bv = this.startBlockValue(seq2);
      if (bv) {
        this.stack.push(bv);
        return;
      }
    }
    yield* this.pop();
    yield* this.step();
  }
  *flowCollection(fc) {
    const it2 = fc.items[fc.items.length - 1];
    if (this.type === "flow-error-end") {
      let top;
      do {
        yield* this.pop();
        top = this.peek(1);
      } while (top?.type === "flow-collection");
    } else if (fc.end.length === 0) {
      switch (this.type) {
        case "comma":
        case "explicit-key-ind":
          if (!it2 || it2.sep)
            fc.items.push({ start: [this.sourceToken] });
          else
            it2.start.push(this.sourceToken);
          return;
        case "map-value-ind":
          if (!it2 || it2.value)
            fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
          else if (it2.sep)
            it2.sep.push(this.sourceToken);
          else
            Object.assign(it2, { key: null, sep: [this.sourceToken] });
          return;
        case "space":
        case "comment":
        case "newline":
        case "anchor":
        case "tag":
          if (!it2 || it2.value)
            fc.items.push({ start: [this.sourceToken] });
          else if (it2.sep)
            it2.sep.push(this.sourceToken);
          else
            it2.start.push(this.sourceToken);
          return;
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar": {
          const fs = this.flowScalar(this.type);
          if (!it2 || it2.value)
            fc.items.push({ start: [], key: fs, sep: [] });
          else if (it2.sep)
            this.stack.push(fs);
          else
            Object.assign(it2, { key: fs, sep: [] });
          return;
        }
        case "flow-map-end":
        case "flow-seq-end":
          fc.end.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(fc);
      if (bv)
        this.stack.push(bv);
      else {
        yield* this.pop();
        yield* this.step();
      }
    } else {
      const parent2 = this.peek(2);
      if (parent2.type === "block-map" && (this.type === "map-value-ind" && parent2.indent === fc.indent || this.type === "newline" && !parent2.items[parent2.items.length - 1].sep)) {
        yield* this.pop();
        yield* this.step();
      } else if (this.type === "map-value-ind" && parent2.type !== "flow-collection") {
        const prev = getPrevProps(parent2);
        const start = getFirstKeyStartProps(prev);
        fixFlowSeqItems(fc);
        const sep = fc.end.splice(1, fc.end.length);
        sep.push(this.sourceToken);
        const map2 = {
          type: "block-map",
          offset: fc.offset,
          indent: fc.indent,
          items: [{ start, key: fc, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map2;
      } else {
        yield* this.lineEnd(fc);
      }
    }
  }
  flowScalar(type) {
    if (this.onNewLine) {
      let nl = this.source.indexOf("\n") + 1;
      while (nl !== 0) {
        this.onNewLine(this.offset + nl);
        nl = this.source.indexOf("\n", nl) + 1;
      }
    }
    return {
      type,
      offset: this.offset,
      indent: this.indent,
      source: this.source
    };
  }
  startBlockValue(parent2) {
    switch (this.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
        return this.flowScalar(this.type);
      case "block-scalar-header":
        return {
          type: "block-scalar",
          offset: this.offset,
          indent: this.indent,
          props: [this.sourceToken],
          source: ""
        };
      case "flow-map-start":
      case "flow-seq-start":
        return {
          type: "flow-collection",
          offset: this.offset,
          indent: this.indent,
          start: this.sourceToken,
          items: [],
          end: []
        };
      case "seq-item-ind":
        return {
          type: "block-seq",
          offset: this.offset,
          indent: this.indent,
          items: [{ start: [this.sourceToken] }]
        };
      case "explicit-key-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent2);
        const start = getFirstKeyStartProps(prev);
        start.push(this.sourceToken);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, explicitKey: true }]
        };
      }
      case "map-value-ind": {
        this.onKeyLine = true;
        const prev = getPrevProps(parent2);
        const start = getFirstKeyStartProps(prev);
        return {
          type: "block-map",
          offset: this.offset,
          indent: this.indent,
          items: [{ start, key: null, sep: [this.sourceToken] }]
        };
      }
    }
    return null;
  }
  atIndentedComment(start, indent) {
    if (this.type !== "comment")
      return false;
    if (this.indent <= indent)
      return false;
    return start.every((st2) => st2.type === "newline" || st2.type === "space");
  }
  *documentEnd(docEnd) {
    if (this.type !== "doc-mode") {
      if (docEnd.end)
        docEnd.end.push(this.sourceToken);
      else
        docEnd.end = [this.sourceToken];
      if (this.type === "newline")
        yield* this.pop();
    }
  }
  *lineEnd(token) {
    switch (this.type) {
      case "comma":
      case "doc-start":
      case "doc-end":
      case "flow-seq-end":
      case "flow-map-end":
      case "map-value-ind":
        yield* this.pop();
        yield* this.step();
        break;
      case "newline":
        this.onKeyLine = false;
      // fallthrough
      case "space":
      case "comment":
      default:
        if (token.end)
          token.end.push(this.sourceToken);
        else
          token.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
    }
  }
};

// node_modules/yaml/browser/dist/public-api.js
function parseOptions(options) {
  const prettyErrors = options.prettyErrors !== false;
  const lineCounter = options.lineCounter || prettyErrors && new LineCounter() || null;
  return { lineCounter, prettyErrors };
}
function parseDocument(source, options = {}) {
  const { lineCounter, prettyErrors } = parseOptions(options);
  const parser = new Parser(lineCounter?.addNewLine);
  const composer = new Composer(options);
  let doc = null;
  for (const _doc of composer.compose(parser.parse(source), true, source.length)) {
    if (!doc)
      doc = _doc;
    else if (doc.options.logLevel !== "silent") {
      doc.errors.push(new YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
      break;
    }
  }
  if (prettyErrors && lineCounter) {
    doc.errors.forEach(prettifyError(source, lineCounter));
    doc.warnings.forEach(prettifyError(source, lineCounter));
  }
  return doc;
}

// src/core/frontmatter.ts
var BLOCK = /^---(?=(\s*\n))\1([\s\S]*?)---\s*\n?/;
var UNCLOSED = /^---[ \t]*\r?\n(?:[^\S\n]*\n)*[a-zA-Z_-]+:\s/;
var OWN_LINES = /^(?=(\s*))\1---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;
var NEEDS_QUOTES = /[{}[\]*&#!|>%@`]|: /;
var frontmatterEnd = (text, ownLines = false) => (ownLines ? OWN_LINES : BLOCK).exec(text)?.[0].length ?? 0;
function repaired(yaml) {
  return yaml.split(/\r?\n/).map((line) => {
    const [, key, value] = /^([a-zA-Z_-]+):\s+(.+)$/.exec(line) ?? [];
    if (!key || !value || /^(".*"|'.*')$/.test(value) || !NEEDS_QUOTES.test(value)) return line;
    return `${key}: "${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
  }).join("\n");
}
function parseYaml(yaml) {
  const doc = parseDocument(yaml, { logLevel: "error", uniqueKeys: false });
  if (doc.errors.length > 0) throw doc.errors[0];
  visit(doc, {
    Map(_2, { items }) {
      const keys = /* @__PURE__ */ new Set();
      for (const { key } of items) {
        if (!isScalar(key)) continue;
        if (keys.has(key.value)) throw new Error("a key is there twice");
        keys.add(key.value);
      }
    }
  });
  return doc.toJS();
}
function readFrontmatter(text, ownLines = false) {
  const block = (ownLines ? OWN_LINES : BLOCK).exec(text)?.[2];
  if (block === void 0) return { state: UNCLOSED.test(text) ? "bad" : "none", fields: {} };
  for (const yaml of [block, repaired(block)]) {
    try {
      const fields = parseYaml(yaml);
      const isMap2 = typeof fields === "object" && fields !== null && !Array.isArray(fields);
      return { state: "ok", fields: isMap2 ? fields : {} };
    } catch {
    }
  }
  return { state: "bad", fields: {} };
}
var splitCommas = (text) => {
  const out = [""];
  let depth = 0;
  for (const char of text) {
    if (char === "{") depth++;
    if (char === "}") depth--;
    if (char === "," && depth === 0) out.push("");
    else out[out.length - 1] += char;
  }
  return out.map((part) => part.trim()).filter(Boolean);
};
var MAX_EXPANDED = 1e3;
var MAX_EXPANDED_LENGTH = 1e6;
function expandBraces(pattern) {
  const done = [];
  const pending = [pattern];
  while (pending.length > 0) {
    if (pending.length + done.length > MAX_EXPANDED) return [pattern];
    const next = pending.shift();
    const [, before, inside, after] = /^([^{]*)\{([^}]+)\}(.*)$/.exec(next) ?? [];
    if (inside === void 0) done.push(next);
    else {
      const options = inside.split(",");
      const count2 = options.length + pending.length + done.length;
      if (count2 > MAX_EXPANDED || count2 * pattern.length > MAX_EXPANDED_LENGTH) return [pattern];
      pending.unshift(...options.map((option) => `${before}${option.trim()}${after}`));
    }
  }
  return done;
}
function patternEntries(value) {
  const open = /* @__PURE__ */ new Set();
  const flat = (v) => {
    if (typeof v === "string") return splitCommas(v);
    if (!Array.isArray(v) || open.has(v)) return [];
    open.add(v);
    const out = v.flatMap(flat);
    open.delete(v);
    return out;
  };
  return flat(value).map((raw) => ({
    raw,
    expanded: expandBraces(raw).map((p) => p.endsWith("/**") ? p.slice(0, -3) : p).filter(Boolean)
  }));
}
function patternsFrom(value) {
  const patterns3 = patternEntries(value).flatMap((entry) => entry.expanded);
  return patterns3.length === 0 || patterns3.every((p) => p === "**") ? null : patterns3;
}

// node_modules/marked/lib/marked.esm.js
function fe() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
var j = fe();
function Ue(a4) {
  j = a4;
}
var ge = { exec: () => null };
function le(a4) {
  let e = [];
  return (n) => {
    let t = Math.max(0, Math.min(3, n - 1)), s = e[t];
    return s || (s = a4(t), e[t] = s), s;
  };
}
var Ot = /(^|[^\[])\^/g;
function g(a4, e = "") {
  let n = typeof a4 == "string" ? a4 : a4.source, t = { replace: (s, r) => {
    let i = typeof r == "string" ? r : r.source;
    return i = i.replace(Ot, "$1"), n = n.replace(s, i), t;
  }, getRegex: () => new RegExp(n, e) };
  return t;
}
var Ke = ((a4 = "") => {
  try {
    return !!new RegExp("(?<=1)(?<!1)" + a4);
  } catch {
    return false;
  }
})();
var Tt = /(?!-[ \t])(?:\|[ \t]*)?:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*(?:\|[ \t]*)?/;
var wt = g(/^ *([^\n ].*)\n {0,3}(delimiter)/).replace("delimiter", Tt).getRegex();
var Qe = /\[[\t\fxX\p{Z}]\]/u;
var Pt = { codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm, listInterruptsParagraph: /^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/, indentCodeCompensation: /^( {1,3})(?:`{3}|~{3})/, beginningSpace: /^[ \t]{1,3}/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, endingSpaceTabChar: /[ \t]$/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, leadingSpaceTab: /^[ \t]+/, leadingSpaceTabGlobal: /^[ \t]+/gm, multipleSpaceGlobal: /\s+/g, multipleSpaceTabGlobal: /[ \t\r\n]+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, textIndentedContinuation: /^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, blockquoteMarkerWhitespace: /^( {0,3}>)(\t[ \t]*)/gm, blockquoteFenceOpen: /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/, blockquoteFenceClose: /^ {0,3}(`{3,}|~{3,})[ \t]*$/, blockquoteListItemStart: /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/, nestedBlockMarker: /^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/, listSetextUnderline: /^ {0,3}(?:=+|-+)[ \t]*$/, setextContinuationIndent: /\n[ \t]+/g, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: g(/^marker[ \t]+\S/, "u").replace("marker", Qe).getRegex(), listReplaceTask: g(/^marker[ \t]+/, "u").replace("marker", Qe).getRegex(), listTaskCheckbox: Qe, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableHeader: g(/^header(?:\n|$)/).replace("header", wt).getRegex(), tableDelimiter: /[:|]/, tableDelimiterRow: g(/^(?=[- \t]*[:|])[ \t]*delimiter$/).replace("delimiter", Tt).getRegex(), tableContent: /[^ \t\r\n]/, tableRowBlankLine: /\n[ \t]*$/, tableAlignChars: /^\||\|[ \t]*$/g, tableAlignRight: /^[ \t]*-+:[ \t]*$/, tableAlignCenter: /^[ \t]*:-+:[ \t]*$/, tableAlignLeft: /^[ \t]*:-+[ \t]*$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}\p{M}\p{Cf}]/u, numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/, numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, caret: Ot, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (a4) => new RegExp(`^( {0,3}${a4})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: le((a4) => new RegExp(`^ {0,${a4}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)), hrRegex: le((a4) => new RegExp(`^ {0,${a4}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)), fencesBeginRegex: le((a4) => new RegExp(`^ {0,${a4}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)), headingBeginRegex: le((a4) => new RegExp(`^ {0,${a4}}#{1,6}(?:[ \\t\\n]|$)`)), pedanticHeadingBeginRegex: le((a4) => new RegExp(`^ {0,${a4}}#`)), htmlBeginRegex: le((a4) => new RegExp(`^ {0,${a4}}(?:</?(?:${Ve})(?:[ \\t]+|\\n|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")), blockquoteBeginRegex: le((a4) => new RegExp(`^ {0,${a4}}>`)), nestedContainerMarkers: /^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/, listTextInterrupt: /^(?:[><]|#{1,6}(?:[ \t]|$)|```|~~~|(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)|(?:=+|-+)[ \t]*$|(?:[-*_][ \t]*){3,}$)|\|/ };
var on = /^(?:[ \t]*(?:\n|$))+/;
var an = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
var ln = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/;
var Le = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
var un = /^ {0,3}(#{1,6})(?=[ \t\n]|$)(.*)(?:\n+|$)/;
var ue = / {0,3}#{1,6}(?:[ \t\n]|$)/;
var yt = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
var Ve = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
var Je = g(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", Ve).getRegex();
var St = /^(?!bull |blockCode|fences|blockquote|heading|html)((?:.|\n(?![ \t]*\n|listInterrupt|fences|blockquote|heading|hr|html))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
var Re = (a4, e, n = Pt.listInterruptsParagraph) => g(a4).replace("listInterrupt", n).replace(/bull/g, yt).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, e).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/html/g, Je).getRegex();
var xt = Re(St, ue);
var cn = /^(?:bull |blockCode)/;
var pn = /^(?:[ \t]*(?:\n|$)|listInterrupt|fences|blockquote|heading|hr|html)/;
var hn = /\n(?:[ \t]*\n|listInterrupt|fences|blockquote|heading|hr|html)/;
var O = { ...Pt, lheadingStartBlocker: Re(cn, ue), lheadingLineInterrupt: Re(pn, ue), lheadingContInterrupt: Re(hn, ue) };
var Ct = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
var dn = /^[^\n]+/;
var Ye = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
var fn = g(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", Ye).replace("title", /(?:"(?:\\[^\n]|\\(?=\n)|[^"\\\n]|\n(?![ \t]*\n))*"|'(?:\\[^\n]|\\(?=\n)|[^'\\\n]|\n(?![ \t]*\n))*'|\((?:\\[^\n]|\\(?=\n)|[^()\\\n]|\n(?![ \t]*\n))*\))/).getRegex();
var gn = g(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, yt).getRegex();
var et = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
var kn = g("^ {0,3}(?:<(script|pre|style|textarea)(?:[\\s>]|$)[\\s\\S]*?(?:</(?:script|pre|style|textarea)>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<(?=\\?)[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*[ \\t]*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", et).replace("tag", Ve).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
var Ee = (a4, e = ue, n = false) => g(Ct).replace("hr", Le).replace("heading", e).replace("|lheading", "").replace(n ? "table" : "|table", n ? O.tableHeader : "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", a4).replace("html", Je).getRegex();
var It = Ee(O.listInterruptsParagraph);
var _t = Ee(O.listInterruptsParagraph, ue, true);
function Lt(a4) {
  return a4 === _t ? It : a4;
}
var tt = / {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/;
var mn = Ee(tt);
var bt = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
var Et = (a4) => g(/^(first)(?:next)*/).replace("first", g(bt).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", g(bt).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, a4).getRegex();
var xn = Et(mn);
var nt = { blockquote: xn, code: an, def: fn, fences: ln, heading: un, hr: Le, html: kn, lheading: xt, lheadingAfterDef: g(xt).replace("(?: {4}| {0,3}\\t)|", "").getRegex(), list: gn, newline: on, paragraph: It, table: ge, text: dn };
var bn = g(/^header(?:\n((?:(?! *\n|hr|heading|blockquote|code|fences|list|html).*(?:\n|$))*)\n*|$)/).replace("header", wt).replace("hr", Le).replace("heading", ue).replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", tt).replace("html", Je).getRegex();
var Rn = { ...nt, table: bn, paragraph: _t };
var At = / {0,3}#{1,6}(?:\s|$)/;
var On = Re(St, At, /bull /);
var Tn = { ...nt, blockquote: Et(Ee(tt, At)), html: g(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment", et).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: ge, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: g(Ct).replace("hr", Le).replace("heading", ` *#{1,6} *[^
]`).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("lheading", On).getRegex() };
var wn = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
var Pn = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
var $t = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
var yn = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
var V = /[\p{P}\p{S}]/u;
var ke = /[\s\p{P}\p{S}]/u;
var me = /[^\s\p{P}\p{S}]/u;
var Sn = g(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, ke).getRegex();
var Cn = /[\p{Pi}\p{Ps}"']/u;
var zt = /(?!~)[\p{P}\p{S}]/u;
var In = /(?!~)[\s\p{P}\p{S}]/u;
var _n = /(?:[^\s\p{P}\p{S}]|~)/u;
var Ln = g(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", Ke ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )(?:[^<>]*?>|(?=[^<>]*<))/).getRegex();
var Mt = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
var En = g(Mt, "u").replace(/punct/g, V).getRegex();
var An = g(Mt, "u").replace(/punct/g, zt).getRegex();
var $n = /^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/;
var zn = g($n, "u").replace(/openQuote/g, Cn).replace(/punct/g, V).getRegex();
var Bt = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
var Mn = g(Bt, "gu").replace(/notPunctSpace/g, me).replace(/punctSpace/g, ke).replace(/punct/g, V).getRegex();
var Bn = g(Bt, "gu").replace(/\(\?=\[\\s\]\|\$\)/g, "(?=~*(?:[\\s]|$))").replace(/\(\?=punctSpace\|\$\)/g, "(?=~*(?:punctSpace|$))").replace(/\(\?=notPunctSpace\)/g, `(?=~*${me.source})`).replace(/\(\?=punct\)/g, "(?=~*punct)").replace(/notPunctSpace/g, _n).replace(/punctSpace/g, In).replace(/punct/g, zt).getRegex();
var Dn = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)";
var qn = g(Dn, "gu").replace(/notPunctSpace/g, me).replace(/punctSpace/g, ke).replace(/punct/g, V).getRegex();
var Hn = g("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, me).replace(/punctSpace/g, ke).replace(/punct/g, V).getRegex();
var jn = "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)";
var Fn = g(jn, "gu").replace(/notPunctSpace/g, me).replace(/punctSpace/g, ke).replace(/punct/g, V).getRegex();
var Nn = g(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, V).getRegex();
var vn = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
var Zn = g(vn, "gu").replace(/notPunctSpace/g, me).replace(/punctSpace/g, ke).replace(/punct/g, V).getRegex();
var Gn = /\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/g;
var Wn = g(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, V).getRegex();
var Un = g(/^<(scheme:[^ \x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
var Qn = g(et).replace("(?:-->|$)", "-->").getRegex();
var Kn = g("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Qn).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
var Dt = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
var _e = g(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", Dt).getRegex();
var Ae = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
var Xn = g(/\((?:char)*\)/).replace("char", Ae).getRegex();
var Vn = g(/\((?:char|p1)*\)/).replace("char", Ae).replace("p1", Xn).getRegex();
var Jn = g(/\((?:char|p2)*\)/).replace("char", Ae).replace("p2", Vn).getRegex();
var Yn = g(/(?!<)(?:char|p3)+/).replace("char", Ae).replace("p3", Jn).getRegex();
var er = g(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", _e).replace("href", g(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", Yn).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)/).getRegex();
var tr = g(/^!?\[(label)\]\[(ref)\]/).replace("label", _e).replace("ref", Ye).getRegex();
var nr = g(/^!?\[(ref)\](?:\[\])?/).replace("ref", Ye).getRegex();
var Rt = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
var rr = g(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", Dt).getRegex();
var sr = g("reflink|nolink(?!\\()", "g").replace("reflink", g(/^!?\[(label)\]\[(ref)\]/).replace("label", rr).replace("ref", Rt).getRegex()).replace("nolink", g(/^!?\[(ref)\](?:\[\])?/).replace("ref", Rt).getRegex()).getRegex();
var rt = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
var qt = /[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/;
var Ht = g(/[A-Za-z0-9._+-]+@domain/).replace("domain", qt).getRegex();
var ir = g(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, Ht).getRegex();
var st = { anyPunctuation: Gn, anyPunctuationOutsideCode: Wn, autolink: Un, blockSkip: Ln, br: $t, code: Pn, del: ge, delLDelim: ge, delRDelim: ge, emStrongLDelim: En, emStrongRDelimAst: Mn, emStrongRDelimUnd: Hn, escape: wn, link: er, nolink: nr, punctuation: Sn, reflink: tr, reflinkSearch: sr, tag: Kn, text: yn, url: ge };
var or = { ...st, emStrongLDelim: zn, emStrongRDelimAst: qn, emStrongRDelimUnd: Fn, link: g(/^!?\[(label)\]\((.*?)\)/).replace("label", _e).getRegex(), reflink: g(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", _e).getRegex() };
function jt(a4) {
  return g(/^(?:emailHead[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|emailAhead[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocolStart(?:protocol):\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)emailTail)))/).replace("emailHead", a4 ? /[A-Za-z0-9.+-]+(?=@)|/ : "").replace("emailAhead", a4 ? /(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|/ : "").replace("emailTail", a4 ? /|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)/ : "").replace("protocolStart", Ke ? "(?<![a-zA-Z])" : "").replace("protocol", rt).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", Ke ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex();
}
function Ft(a4) {
  return g(a4).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex();
}
var Oe = { ...st, emStrongRDelimAst: Bn, emStrongLDelim: An, delLDelim: Nn, delRDelim: Zn, url: g(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", ir).replace("protocol", rt).replace("email", g(Ht).replace("@", "(@)").getRegex()).getRegex(), del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: jt(true) };
var Nt = { ...Oe, br: g($t).replace("{2,}", "*").getRegex(), text: Ft(Oe.text) };
var Xe = { bare: g(/(^|[^A-Za-z0-9._+-])[A-Za-z0-9._+-]+(?=@domain)/, "g").replace("domain", qt).getRegex(), urlStart: g(/^(?:(?:protocol):\/\/|www\.[a-zA-Z0-9-]|(?:mailto|xmpp):)/).replace("protocol", rt).getRegex(), text: jt(false) };
var ar = { ...Xe, text: Ft(Xe.text) };
function vt(a4) {
  if (a4.url === Oe.url) {
    if (a4.text === Oe.text) return Xe;
    if (a4.text === Nt.text) return ar;
  }
}
var Te = { normal: nt, gfm: Rn, pedantic: Tn };
var J = { normal: st, gfm: Oe, breaks: Nt, pedantic: or };
var lr = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var Zt = (a4) => lr[a4];
function D(a4, e) {
  if (e) {
    if (O.escapeTest.test(a4)) return a4.replace(O.escapeReplace, Zt);
  } else if (O.escapeTestNoEncode.test(a4)) return a4.replace(O.escapeReplaceNoEncode, Zt);
  return a4;
}
function Wt(a4) {
  return O.numericCharacterReference.test(a4) ? a4.replace(O.numericCharacterReferenceOrAmpersand, (e, n, t) => {
    if (n === void 0 && t === void 0) return "&amp;";
    let s = n === void 0 ? Number.parseInt(t, 16) : Number.parseInt(n, 10);
    return s === 0 || s > 1114111 || s >= 55296 && s <= 57343 ? "\uFFFD" : s === 38 ? "&amp;" : String.fromCodePoint(s);
  }) : a4;
}
function it(a4) {
  try {
    a4 = encodeURI(a4).replace(O.percentDecode, "%");
  } catch {
    return null;
  }
  return a4;
}
function $e(a4, e) {
  let t = a4.replace(O.findPipe, (s, r, i) => {
    let o = r;
    for (; i[o - 1] === "\\"; ) o--;
    return (r - o) % 2 ? "|" : " |";
  }).split(O.splitPipe);
  if (O.tableContent.test(t[0]) || t.shift(), t.length > 0 && !O.tableContent.test(t[t.length - 1]) && t.pop(), e) for (t.length > e && (t.length = e); t.length < e; ) t.push("");
  for (let s = 0; s < t.length; s++) {
    let r = t[s], i = r.search(O.tableContent);
    if (i === -1) {
      t[s] = "";
      continue;
    }
    let o = r.length;
    for (; !O.tableContent.test(r[o - 1]); ) o--;
    t[s] = r.slice(i, o).replace(O.slashPipe, "|");
  }
  return t;
}
function Q(a4, e) {
  let n = a4.length;
  for (; n > 0 && a4[n - 1] === e; ) n--;
  return a4.slice(0, n);
}
function ze(a4) {
  let e = a4.length;
  for (; e > 0; ) {
    let n = a4.charCodeAt(e - 1);
    if (n !== 32 && n !== 9 && n !== 10) break;
    e--;
  }
  return a4.slice(0, e);
}
function ot(a4) {
  let e = a4.split(`
`), n = e.length - 1;
  for (; n >= 0 && O.blankLine.test(e[n]); ) n--;
  return e.length - n <= 2 ? a4 : e.slice(0, n + 1).join(`
`);
}
function xe(a4, e = false) {
  let n = e ? O.multipleSpaceGlobal : O.multipleSpaceTabGlobal, t = a4.trim().replace(n, " ").toLowerCase();
  return t.includes("\u0131") ? t.split("\u0131").map((s) => s.toUpperCase().toLowerCase()).join("\u0131") : t.toUpperCase().toLowerCase();
}
function at(a4, e) {
  if (a4.indexOf(e[0]) === -1 && a4.indexOf(e[1]) === -1) return -1;
  let n = 0;
  for (let t = 0; t < a4.length; t++) if (a4[t] === "\\") t++;
  else if (a4[t] === e[0]) n++;
  else if (a4[t] === e[1] && (n--, n < 0)) return t;
  return n > 0 ? -2 : -1;
}
var ur = `?!.,:*_'"~`;
function cr(a4) {
  return a4 >= 48 && a4 <= 57 || a4 >= 65 && a4 <= 90 || a4 >= 97 && a4 <= 122;
}
function Ut(a4) {
  let e = a4.length, n;
  for (; e > 0; ) {
    let t = a4[e - 1];
    if (t === ")") {
      if (n === void 0) {
        n = 0;
        for (let s = 0; s < e; s++) a4[s] === "(" ? n-- : a4[s] === ")" && n++;
      }
      if (n <= 0) break;
      n--, e--;
    } else if (t === ";") {
      let s = e - 2;
      for (; s >= 0 && cr(a4.charCodeAt(s)); ) s--;
      e = s >= 0 && s < e - 2 && a4[s] === "&" ? s : e - 1;
    } else if (ur.includes(t)) e--;
    else break;
  }
  return e;
}
var te = /* @__PURE__ */ new WeakMap();
function lt(a4) {
  let e = { "*": -1, _: -1 }, n = -1, t = a4.length;
  for (let s = 0; s < t; s++) {
    let r = a4[s];
    if (r !== "*" && r !== "_" && r !== "~") continue;
    let i = s === 0 ? `
` : a4[s - 1], o = s + 1;
    for (; o < t && a4[o] === r; ) o++;
    i !== " " && i !== "	" && i !== `
` && i !== "\r" && i !== "\f" && (r === "~" ? n = s : e[r] = s), s = o - 1;
  }
  return { maskedSrc: a4, lastPossibleEmStrongCloserIndex: e, lastPossibleDelCloserIndex: n };
}
function Gt(a4) {
  let e = { "*": [], _: [] }, n = { "*": [], _: [] }, t = a4.length;
  for (let r = 0; r < t; r++) {
    let i = a4[r];
    if (i !== "*" && i !== "_") continue;
    let o = r === 0 ? `
` : a4[r - 1], u = r + 1;
    for (; u < t && a4[u] === i; ) u++;
    o !== " " && o !== "	" && o !== `
` && o !== "\r" && o !== "\f" && (e[i].push(r), n[i].push(u - r)), r = u - 1;
  }
  let s = { "*": [], _: [] };
  for (let r of ["*", "_"]) {
    let i = n[r], o = new Array(i.length), u = 0;
    for (let c = i.length - 1; c >= 0; c--) u += i[c], o[c] = u;
    s[r] = o;
  }
  return { closerRunStarts: e, closerCharSuffix: s };
}
function Qt(a4, e, n) {
  let t = e === void 0 ? {} : lt(e);
  n && (t.tag = n);
  let s = te.get(a4);
  s ? s.push(t) : te.set(a4, [t]);
}
function Kt(a4) {
  let e = te.get(a4);
  e && (e.pop(), e.length === 0 && te.delete(a4));
}
function Me(a4, e, n) {
  let t = te.get(a4)?.at(-1);
  return t?.maskedSrc === e ? t.lastPossibleEmStrongCloserIndex[n] : lt(e).lastPossibleEmStrongCloserIndex[n];
}
function Xt(a4, e, n, t) {
  let s = te.get(a4)?.at(-1), r;
  s && s.maskedSrc === e ? (s.closerRunIndex || (s.closerRunIndex = Gt(e)), r = s.closerRunIndex) : r = Gt(e);
  let i = r.closerRunStarts[n], o = 0, u = i.length;
  for (; o < u; ) {
    let c = o + u >>> 1;
    i[c] < t ? o = c + 1 : u = c;
  }
  return o < i.length ? r.closerCharSuffix[n][o] : 0;
}
function Be(a4, e) {
  let n = te.get(a4)?.at(-1);
  return n?.maskedSrc === e ? n.lastPossibleDelCloserIndex : lt(e).lastPossibleDelCloserIndex;
}
function ut(a4, e) {
  let n = te.get(a4)?.at(-1)?.tag;
  return n && n.currentSrc === e ? n : void 0;
}
function we(a4, e) {
  let n = a4.lastGt ??= a4.src.lastIndexOf(">");
  if (n <= e) return false;
  let t = a4.src, s = t.charCodeAt(e + 1);
  return s === 63 ? (a4.lastPiEnd ??= t.lastIndexOf("?>")) >= e + 2 : s === 33 ? t.charCodeAt(e + 2) === 45 && t.charCodeAt(e + 3) === 45 ? (a4.lastCommentEnd ??= t.lastIndexOf("-->")) >= e + 2 : t.startsWith("<![CDATA[", e) ? (a4.lastCdataEnd ??= t.lastIndexOf("]]>")) >= e + 9 : n >= e + 3 : true;
}
function De(a4, e = 0) {
  let n = e, t = "";
  for (let s of a4) if (s === "	") {
    let r = 4 - n % 4;
    t += " ".repeat(r), n += r;
  } else t += s, n++;
  return t;
}
function ct(a4, e, n) {
  let t = n.blockquoteFenceClose.exec(a4)?.[1];
  return t && t[0] === e[0] && t.length >= e.length;
}
function Vt(a4, e) {
  let n = 0, t = 0;
  for (; a4[t] === " " || a4[t] === "	"; ) {
    let s = a4[t] === "	" ? 4 - n % 4 : 1;
    if (n + s > e) return n < e ? " ".repeat(n + s - e) + a4.slice(t + 1) : a4.slice(t);
    n += s, t++;
  }
  return a4.slice(t);
}
function Jt(a4) {
  let e = "", n = 0;
  for (let t = 0; t < a4.length; t++) {
    let s = a4[t], r = "", i = 0, o = 0, u = 0, c = 0, l = 0;
    for (; l < s.length && u < c + 4; l++) if (s[l] === " " || s[l] === "	") u += s[l] === " " ? 1 : 4 - u % 4;
    else if (s[l] === ">" && (!e || i < n)) r += " ".repeat(u - r.length) + ">", u++, i++, o = l + 1, c = u + +(s[o] === " " || s[o] === "	");
    else break;
    i !== n && (e = "");
    let h = i ? r + " ".repeat(u - r.length) + s.slice(l) : s, p = h.slice(c);
    if (e) {
      if (!ct(p, e, O)) {
        s[o] === "	" && r.length % 4 !== 3 && (r += " ".repeat(4 - r.length % 4), o++), a4[t] = r + s.slice(o);
        continue;
      }
      e = "";
    } else {
      if (O.blockquoteListItemStart.test(p)) break;
      e = O.blockquoteFenceOpen.exec(p)?.[1] ?? "", n = i;
    }
    a4[t] = h;
  }
}
var Ne = J.normal.tag;
var ht = J.normal.autolink;
function pr(a4, e) {
  let n = "";
  for (let t = 0; t < a4.length; t++) {
    if (a4[t] === "`") {
      let s = e.inline.code.exec(a4.slice(t));
      if (s) {
        n += s[0], t += s[0].length - 1;
        continue;
      }
    }
    if (a4[t] === "\\" && (a4[t + 1] === "[" || a4[t + 1] === "]")) {
      n += a4[t + 1], t++;
      continue;
    }
    n += a4[t];
  }
  return n;
}
function Yt(a4, e, n, t, s) {
  let r = e.href, i = e.title || null, o = pr(a4[1], s), u = a4[0].charAt(0) === "!", c = t.state.inLink, l = t.state.linkEmitted, h = t.state.inRawBlock;
  t.state.inLink = true, t.state.linkEmitted = false;
  let p = t.inlineTokens(a4[1]), f = t.state.linkEmitted;
  if (t.state.linkEmitted = l, t.state.inLink = c, !u) {
    if (f) {
      t.state.inRawBlock = h;
      return;
    }
    t.state.linkEmitted = true;
  }
  return { type: u ? "image" : "link", raw: n, href: r, title: i, text: o, tokens: p };
}
function hr(a4, e, n, t) {
  let s = n.other.indentCodeCompensation.exec(a4);
  if (s === null) return e;
  let r = s[1].length;
  return e.split(`
`).map((i) => {
    let o = n.other.beginningSpace.exec(i);
    if (o === null) return i;
    let [u] = o, c = u.indexOf("	");
    if (c !== -1 && c < r) {
      if (t) return " ".repeat(4 - r) + i.slice(c + 1);
      if (a4[r] === "~") return i;
    }
    return i.slice(Math.min(u.length, r));
  }).join(`
`);
}
function qe(a4, e, n) {
  return a4.includes("	") ? a4.replace(n.leadingSpaceTab, (t) => De(t, e)) : a4;
}
function He(a4) {
  let e = a4.indexOf(`
`);
  return e < 0 ? a4 : a4.slice(0, e);
}
function en(a4, e, n) {
  let t = e.listTextInterrupt.exec(a4);
  return !t || n && t[0] === "|";
}
function tn(a4, e, { other: n }) {
  if (a4 === "?") return a4;
  if (a4) return ct(e, a4, n) ? "" : a4;
  let t = 0;
  for (; t < 3 && e[t] === " "; ) t++;
  return e[t] === "<" || e[t] === ">" || n.blockquoteListItemStart.test(e) ? "?" : e[t] !== "`" && e[t] !== "~" ? "" : n.blockquoteFenceOpen.exec(e)?.[1] ?? "";
}
function dr(a4, e, n, t, s) {
  let r = n.split(`
`), i = 0, o = 0;
  for (let u of a4) {
    if (!e.startsWith(u.raw, i)) return;
    let c = o, l = u.raw.split(`
`);
    if (i += u.raw.length, o += l.length - 1, u.type !== "code" || u.codeBlockStyle === "indented") continue;
    let h = l.at(-1) ? l : l.slice(0, -1), p = s.blockquoteFenceOpen.exec(h[0])?.[1], f = s.blockquoteFenceClose.exec(h.at(-1))?.[1];
    if (!p) continue;
    let d = s.indentCodeCompensation.exec(u.raw)?.[1].length ?? 0, P = r.slice(c + 1, c + h.length - (f?.[0] === p[0] && f.length >= p.length ? 1 : 0));
    if (!P.some((L) => L.includes("	"))) continue;
    let x = P.map((L) => Vt(L, t + d)).join(`
`);
    u.text = !x || x.endsWith(`
`) ? x + `
` : x;
  }
}
function nn(a4, e, n) {
  let t = a4, s;
  for (; !e.test(t) && (s = n.other.nestedBlockMarker.exec(t)); ) t = t.slice(s[0].length);
  return t;
}
function rn(a4, e, n, t, s) {
  if (!e.includes("<")) return false;
  let r = t.inline.tag === Ne, i = t.inline.autolink === ht, o = r || i ? ut(s, a4) ?? { src: a4, currentSrc: a4 } : void 0, u = o ? o.src.length - a4.length : 0, c = o ? o.lastGt ??= o.src.lastIndexOf(">") : 0;
  if (r && i && c <= u + n) return false;
  for (let l = 0; l < e.length; l++) {
    if (e[l] === "\\") {
      l++;
      continue;
    }
    if (e[l] === "`") {
      let d = t.inline.code.exec(e.slice(l));
      if (d) {
        l += d[0].length - 1;
        continue;
      }
    }
    if (e[l] !== "<") continue;
    let h = u + n + l;
    if (r && i && c <= h) return false;
    let p = a4.slice(n + l), f = (!r || we(o, h) ? t.inline.tag.exec(p) : null) || (!i || c > h ? t.inline.autolink.exec(p) : null);
    if (f) {
      if (f[0].length > e.length - l) return true;
      l += f[0].length - 1;
    }
  }
  return false;
}
function pt(a4) {
  if (!a4) return false;
  let e = a4.length - 1;
  for (; e >= 0 && a4[e].type === "space"; ) {
    if (a4[e].raw.includes(`
`)) return false;
    e--;
  }
  let n = a4[e];
  return !n || n.raw.endsWith(`
`) ? false : n.type === "paragraph" || n.type === "text" || n.type === "def" ? true : n.type === "list" ? pt(n.items.at(-1)?.tokens) : n.type === "blockquote" ? pt(n.tokens) : false;
}
function je(a4, e) {
  return e?.lineColumn?.(a4.length - a4.indexOf(`
`) - 1) === -1;
}
function Fe(a4, e) {
  if (!a4 || !e.other.tableDelimiter.test(a4[2])) return;
  let n = $e(a4[1]), t = $e(a4[2]);
  if (n.length === t.length) return [n, t];
}
var fr = /* @__PURE__ */ new Set(["code", "heading", "hr", "html", "table"]);
var w = class a {
  options;
  rules;
  lexer;
  constructor(e) {
    this.options = e || j;
  }
  space(e) {
    let n = this.rules.block.newline.exec(e);
    if (n && n[0].length > 0) return { type: "space", raw: n[0] };
  }
  code(e) {
    let n = this.lexer?.state.lastToken?.type;
    if (!this.options.pedantic && (n === "def" || this.options.gfm && (n === "paragraph" || n === "text"))) return;
    let t = this.rules.block.code.exec(e);
    if (t) {
      let s = this.options.pedantic ? t[0] : ot(t[0]), r = s.replace(this.rules.other.codeRemoveIndent, "");
      return { type: "code", raw: s, codeBlockStyle: "indented", text: r };
    }
  }
  fences(e) {
    let n = this.rules.block.fences.exec(e);
    if (n) {
      let t = n[0], s = hr(t, n[3] || "", this.rules, this.lexer.state.top && !this.lexer.state.inBlockquote);
      n[3] !== void 0 && (s === "" || s.endsWith(`
`)) && (s += `
`);
      let r = n[2];
      if (r) {
        let i = 0, o = r.length;
        for (; i < o && (r[i] === " " || r[i] === "	"); ) i++;
        for (; o > i && (r[o - 1] === " " || r[o - 1] === "	"); ) o--;
        r = r.slice(i, o).replace(this.rules.inline.anyPunctuation, "$1");
      }
      return { type: "code", raw: t, lang: r, text: s };
    }
  }
  heading(e) {
    let n = this.rules.block.heading.exec(e);
    if (n) {
      let t = n[2].trim();
      if (this.rules.other.endingHash.test(t)) {
        let s = Q(t, "#");
        (this.options.pedantic || !s || this.rules.other.endingSpaceTabChar.test(s)) && (t = s.trim());
      }
      return { type: "heading", raw: Q(n[0], `
`), depth: n[1].length, text: t, tokens: this.lexer.inline(t) };
    }
  }
  hr(e) {
    let n = this.rules.block.hr.exec(e);
    if (n) return { type: "hr", raw: Q(n[0], `
`) };
  }
  blockquote(e) {
    let n = this.rules.block.blockquote.exec(e);
    if (n) {
      let t = Q(n[0], `
`).split(`
`), s = t.length, r = [], i = [], { pedantic: o, gfm: u } = this.options, c = u && !o, { state: l } = this.lexer, { other: h } = this.rules, { top: p, lineColumn: f, inBlockquote: d, lastToken: P } = l, x = n[0].includes("	"), L = f && x ? /* @__PURE__ */ new Map() : void 0, $ = 0, k = 0, E = 0, m, z = "";
      l.inBlockquote = true, l.lineColumn = L && ((b) => L.get($ - 1 - b) ?? 0);
      try {
        for (; k < s; ) {
          let b = m ? s : k;
          for (; b < s && !h.blockquoteStart.test(t[b]) && !(b > k && c && h.tableDelimiterRow.test(t[b])); ) b++;
          for (; b < s && h.blockquoteStart.test(t[b]); ) b++;
          let R = t.slice(k, b);
          x && !m && p && !d && Jt(R);
          let S = E;
          for (let I = 0; I < R.length; I++) {
            let y = R[I];
            if (y[0] === ">" || h.blockquoteStart.test(y)) {
              let T = y.indexOf(">") + 1;
              y = y.slice(T);
              let F = y[0] === " " || y[0] === "	";
              if (x) {
                let A = (f?.(e.length - S) ?? 0) + T;
                y[0] === "	" && m?.type !== "blockquote" && (y = qe(y, A, h)), L?.set($, A + Number(F));
              }
              F && (y = y.slice(1));
            } else !m && I && h.listSetextUnderline.test(y) ? y = "    " + y.trimStart() : m?.type === "list" && c && h.tableDelimiterRow.test(y) && (y = y.trimStart());
            S += t[k + I].length + 1, $ += y.length + 1, R[I] = y;
          }
          let M = R.join(`
`);
          if (m) {
            let I = m.raw + z, y = I + `
` + M;
            l.lastToken = i.at(-1), l.top = p;
            let T = this[m.type](y);
            i.push(T);
            let F = T.raw.slice(I.length).split(`
`).length - 1;
            if (m.type === "blockquote") {
              y.slice(T.raw.length) === `
` && (F = R.length);
              let A = r.pop();
              r.push(A.slice(0, Math.max(0, A.length - z.length - m.text.length)) + T.text);
            }
            for (let A = 0; A < F; A++) {
              let pe = t[k++];
              E += pe.length + 1, m.type === "list" && r.push(h.blockquoteStart.test(pe) ? R[A] : pe);
            }
            if (m = void 0, k === s || !h.blockquoteStart.test(t[k])) break;
            continue;
          }
          if (k = b, E = S, r.push(M), l.top = true, l.lastToken = P, this.lexer.blockTokens(M, i, true), b === s) break;
          let C = i.length - 1;
          if (z = "", !o) for (; i[C]?.type === "space"; ) z = i[C--].raw + z;
          let G = i[C]?.type;
          if (fr.has(G) || G === "list" && !o && !pt(i[C].items.at(-1)?.tokens)) break;
          (G === "blockquote" || G === "list") && (m = i[C], i.length = C);
        }
      } finally {
        l.lineColumn = f, l.top = p, l.inBlockquote = d, l.lastToken = P;
      }
      return { type: "blockquote", raw: e.slice(0, E - 1), tokens: i, text: r.join(`
`) };
    }
  }
  list(e) {
    let { block: n, other: t } = this.rules, s = n.list.exec(e);
    if (s) {
      let { state: r, inlineQueue: i } = this.lexer, { pedantic: o, gfm: u } = this.options, c = u && !o;
      if (!o && r.lastToken?.type === "text" && !t.listInterruptsParagraph.test(e)) return;
      let l = e, h = s[1].trim(), p = h.length > 1, f = { type: "list", raw: "", ordered: p, start: p ? +h.slice(0, -1) : "", loose: false, items: [] }, d = t.listItemRegex(p ? "\\d{1,9}\\" + h.slice(-1) : o ? "[*+-]" : "\\" + h), { lineColumn: P, top: x } = r, L = [], $ = false, k = !this.options.pedantic && this.fences === a.prototype.fences && !this.options.extensions?.block?.length, E = [];
      for (; e && (s = d.exec(e)) && !n.hr.test(e); ) {
        let b = "", R, S = P?.(e.length) ?? 0, M = e;
        e = e.slice(s[0].length);
        let C = He(s[2]), G = s[1].length, I = o ? De(C, G) : qe(C, S + G, t), y = t.blankLine.test(I), T = y ? He(e) : "", F = y ? 1 : I.search(t.nonSpaceChar);
        F > 4 && (F = 1);
        let A = o ? 2 : G + F;
        if (o ? b = I.replace(t.leadingSpaceTab, "") : y || (I = I.slice(F), b = I), y && t.blankLine.test(T)) do
          e = e.slice(T.length + 1), T = He(e);
        while (e && t.blankLine.test(T));
        else if (e) {
          let he = t.nextBulletRegex(A), de = t.hrRegex(A), gt = t.fencesBeginRegex(A), kt = (o ? t.pedanticHeadingBeginRegex : t.headingBeginRegex)(A), mt = t.htmlBeginRegex(A), sn = t.blockquoteBeginRegex(A), re = false, B = o ? -2 : -1, be = 0, ye = 0, Se = "";
          for (; e; ) {
            let ve = He(e);
            if (T = o ? ve.replace(t.listReplaceNesting, "  ") : ve, he.test(T) || sn.test(T) || gt.test(T) || kt.test(T) || mt.test(T) || de.test(T)) break;
            let se = o ? T : qe(T, 0, t);
            if (se.search(t.nonSpaceChar) >= A || t.blankLine.test(T)) b += `
` + se.slice(A), re = false;
            else {
              if (y) break;
              let ee = c && t.tableDelimiterRow.test(T);
              if (!o && !re) {
                let N = false, W = "";
                for (let v of b.slice(ye).split(`
`)) {
                  if (Se = tn(Se, v, this.rules), B === -2) continue;
                  let oe = v.search(t.nonSpaceChar);
                  if (ye += v.length + 1, W && (oe < 0 || oe >= B)) {
                    W = tn(W, v.slice(B), this.rules);
                    continue;
                  }
                  if (W = "", ee && oe < 0 && B > 0 && !be) {
                    N = true;
                    continue;
                  }
                  if (N && oe >= B + 4) continue;
                  if (N = false, B >= 0 && oe >= 0) {
                    let U = v.slice(oe);
                    if (oe >= B + 4 || en(U, t, ee) || ee && t.blockquoteListItemStart.test(U) && !t.listInterruptsParagraph.test(U)) continue;
                  }
                  B = -1;
                  let X = ee ? De(v, S + A) : v, ae = X.includes("	") ? X : nn(X, de, this.rules), Ce = ae.search(t.nonSpaceChar);
                  if (Ce < 0) continue;
                  let Ie = ae.slice(Ce);
                  if (Ce < 4 && en(Ie, t, ee)) {
                    B = X.length - Ie.length;
                    let U = X.indexOf(">");
                    ee && U >= 0 && U < B && (B = U), be = ae === X ? B + 4 : 0;
                  } else if (ee && ae !== X && !t.blockquoteStart.test(X)) {
                    if (Ie[0] === "<") {
                      let U = ae + b.slice(ye - 1);
                      n.html.exec(U)?.[0] === U && (W = "?");
                    } else W = t.blockquoteFenceOpen.exec(ae)?.[1] ?? "";
                    B = X.length - ae.length, be = 0, N = true;
                  } else Ce < 4 && "`~<".includes(Ie[0]) && (B = -2);
                }
                if (W || Se && Se !== "?") break;
                N && (B = -1);
              }
              let ie = I;
              if (!o && !b.includes(`
`) && !I.includes("	") && (ie = nn(I, de, this.rules), t.blankLine.test(ie))) break;
              let Ze = !re && ie.replace(t.tabCharGlobal, "    ").search(t.nonSpaceChar) >= 4;
              if (!re) {
                if (Ze && B < 0 || gt.test(ie) || kt.test(ie) || mt.test(ie) || de.test(ie)) break;
                if (!o) {
                  let N = I.replace(t.nestedContainerMarkers, "");
                  if (n.fences.test(N) || n.heading.test(N) || n.hr.test(N)) break;
                }
              }
              let Ge = !o && t.listSetextUnderline.test(T) && (Ze || re || !T.includes("	") && n.lheading.test(`${I}
${T}`)) ? " ".repeat(Ze ? be : B >= 0 && !be ? 0 : 4) + T.trimStart() : T;
              ee && ((R ??= /* @__PURE__ */ new Set()).add(b.length + 1), Ge = T.trimStart());
              let We = !o && !re && se.startsWith("    ") ? n.list.exec(I) : null;
              if (We?.[2]) {
                let N = We[1].length, W = qe(We[2], N, t), v = W.search(t.nonSpaceChar);
                v > 0 && v <= 4 && !t.nestedBlockMarker.test(W.slice(v)) && se.search(t.nonSpaceChar) >= N + v && t.listInterruptsParagraph.test(se.slice(N + v)) && (Ge = `    ${se}`);
              }
              b += `
` + Ge, ye = b.length + 1, re = true;
            }
            y = t.blankLine.test(T), e = e.slice(ve.length + 1), I = se.slice(A);
          }
        }
        let pe = M.slice(0, M.length - e.length);
        if (f.loose || (f.loose = $, $ = t.doubleBlankLine.test(pe)), R || c && b.includes("	") && b.split(`
`).some((he) => t.tableDelimiterRow.test(he.trimStart().replace(t.nestedContainerMarkers, "")))) {
          let he = f.items.length;
          L[he] = (de) => R?.has(f.items[he].text.length - de) ? -1 : S + A;
        }
        f.items.push({ type: "list_item", raw: pe, task: !!u && t.listIsTask.test(b), loose: false, text: b, tokens: [] }), k && E.push(A);
      }
      let m = f.items.at(-1);
      if (m) m.raw = ze(m.raw), m.text = ze(m.text);
      else return;
      f.raw = ze(l.slice(0, l.length - e.length));
      let z = [];
      for (let b = 0; b < f.items.length; b++) {
        let R = f.items[b];
        r.top = false, z.push(i.length), r.lineColumn = L[b];
        try {
          R.tokens = this.lexer.blockTokens(R.text, []);
        } finally {
          r.lineColumn = P, r.top = x;
        }
        if (k && R.raw.includes("	") && R.tokens.some((S) => S.type === "code") && dr(R.tokens, R.text, R.raw, E[b], t), !f.loose) {
          for (let S of R.tokens) if (S.type === "space" && t.anyLine.test(S.raw)) {
            f.loose = true;
            break;
          }
        }
      }
      for (let b = 0; b < f.items.length; b++) {
        let R = f.items[b], S = R.tokens[0];
        if (R.task && (S?.type === "text" || S?.type === "paragraph")) {
          R.text = R.text.replace(t.listReplaceTask, ""), S.raw = S.raw.replace(t.listReplaceTask, ""), S.text = S.text.replace(t.listReplaceTask, "");
          for (let C = z[b]; C < i.length; C++) if (i[C].tokens === S.tokens) {
            i[C].src = i[C].src.replace(t.listReplaceTask, "");
            break;
          }
          let M = t.listTaskCheckbox.exec(R.raw);
          if (M) {
            let C = { type: "checkbox", raw: M[0] + " ", checked: M[0][1] === "x" || M[0][1] === "X" };
            R.checked = C.checked, f.loose ? S.tokens ? (S.raw = C.raw + S.raw, S.text = C.raw + S.text, S.tokens.unshift(C)) : R.tokens.unshift({ type: "paragraph", raw: C.raw, text: C.raw, tokens: [C] }) : R.tokens.unshift(C);
          }
        } else R.task && (R.task = false);
        if (f.loose) {
          R.loose = true;
          for (let M of R.tokens) M.type === "text" && (M.type = "paragraph");
        }
      }
      return f;
    }
  }
  html(e) {
    let n = this.rules.block.html.exec(e);
    if (n) {
      let t = this.lexer.state.lastToken?.type;
      if (!this.options.pedantic && (t === "paragraph" || t === "text") && !this.rules.other.htmlBeginRegex(4).test(e)) return;
      let s = ot(n[0]);
      return { type: "html", block: true, raw: s, pre: n[1] === "pre" || n[1] === "script" || n[1] === "style", text: s };
    }
  }
  def(e) {
    let n = this.rules.block.def.exec(e);
    if (n) {
      if (!this.rules.other.startAngleBracket.test(n[2]) && at(n[2], "()") !== -1) return;
      let t = xe(n[1], this.options.pedantic), s = n[2] ? n[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", r = n[3] ? n[3].substring(1, n[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : n[3];
      return { type: "def", tag: t, raw: Q(n[0], `
`), href: s, title: r };
    }
  }
  table(e) {
    let { block: n, other: t } = this.rules, s;
    if (this.options.gfm && !this.options.pedantic) {
      let h = e.includes(`
`) && t.tableHeader.exec(e);
      if (!h) return;
      if (s = Fe(h, this.rules), !s || je(e, this.lexer?.state)) {
        this.lexer && (this.lexer.state.rejectedTable = h[0]);
        return;
      }
    }
    let r = n.table.exec(e);
    if (!r || (s ??= Fe(r, this.rules), !s)) return;
    let [i, o] = s, u = r[3] && t.tableContent.test(r[3]) ? r[3].replace(t.tableRowBlankLine, "").split(`
`) : [], c = o.map((h) => t.tableAlignRight.test(h) ? "right" : t.tableAlignCenter.test(h) ? "center" : t.tableAlignLeft.test(h) ? "left" : null), l = (h, p) => h.map((f, d) => ({ text: f, tokens: this.lexer.inline(f), header: p, align: c[d] }));
    return { type: "table", raw: Q(r[0], `
`), header: l(i, true), align: c, rows: u.map((h) => l($e(h, i.length), false)) };
  }
  lheading(e) {
    let { block: n, other: t } = this.rules, r = (!this.options.pedantic && this.lexer?.state.lastToken?.type === "def" ? n.lheadingAfterDef : n.lheading).exec(e);
    if (r) {
      if (this.options.gfm && !this.options.pedantic && t.tableDelimiter.test(r[1])) for (let o = 0, u; (u = r[1].indexOf(`
`, o)) >= 0; o = u + 1) {
        let c = t.tableHeader.exec(r[1].slice(o));
        if (c && !je(e.slice(o), this.lexer?.state)) {
          if (Fe(c, this.rules)) {
            this.lexer && (this.lexer.state.lheadingTableStop = e.length - o);
            return;
          }
          break;
        }
      }
      let i = r[1].trim();
      return !this.options.pedantic && i.includes(`
`) && (i = i.replace(t.setextContinuationIndent, `
`)), { type: "heading", raw: Q(r[0], `
`), depth: r[2].charAt(0) === "=" ? 1 : 2, text: i, tokens: this.lexer.inline(i) };
    }
  }
  paragraph(e) {
    let { block: n, other: t } = this.rules, s = this.lexer.state.rejectedTable, i = (s && e.startsWith(s) ? Lt(n.paragraph) : n.paragraph).exec(e);
    if (i) {
      let o = i[1].endsWith(`
`) ? i[1].slice(0, -1) : i[1], u = o.indexOf(`
`) === -1 && o.charCodeAt(0) > 32 ? o : o.replace(t.leadingSpaceTabGlobal, "");
      return { type: "paragraph", raw: i[0], text: u, tokens: this.lexer.inline(u) };
    }
  }
  text(e) {
    let { block: n, other: t } = this.rules, s = n.text.exec(e);
    if (s) {
      let r = this.lexer?.state, i = this.options.gfm && !this.options.pedantic, o = t.textIndentedContinuation.exec(e.slice(s[0].length))?.[0] ?? "", u = s[0] + o;
      if (o && i) {
        let l = u.lastIndexOf(`
`), h = e.slice(l + 1);
        Fe(t.tableHeader.exec(h), this.rules) && !je(h, r) && (u = u.slice(0, l));
      }
      let c = u;
      return i && (o || je(e, r) || r?.inBlockquote && r.lastToken?.type === "text") ? c = u.replace(t.leadingSpaceTabGlobal, "") : o && (c = s[0] + o.replace(t.codeRemoveIndent, "")), { type: "text", raw: u, text: c, tokens: this.lexer.inline(c) };
    }
  }
  escape(e) {
    if (e.charCodeAt(0) !== 92) return;
    let n = this.rules.inline.escape.exec(e);
    if (n) return { type: "escape", raw: n[0], text: n[1] };
  }
  tag(e) {
    if (e.charCodeAt(0) !== 60) return;
    if (this.rules.inline.tag === Ne) {
      let t = ut(this, e);
      if (t && !we(t, t.src.length - e.length)) return;
    }
    let n = this.rules.inline.tag.exec(e);
    if (n) return !this.lexer.state.inLink && this.rules.other.startATag.test(n[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(n[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(n[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(n[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: n[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: n[0] };
  }
  link(e) {
    if (this.lexer.state.linkParenPossible === false) return;
    let n = e.charCodeAt(0);
    if (n !== 91 && n !== 33) return;
    let t = this.rules.inline.link.exec(e);
    if (t) {
      let s = t[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && rn(e, t[1], s, this.rules, this)) return;
      let r = t[2].trim();
      if (!this.options.pedantic && this.rules.other.startAngleBracket.test(r)) {
        if (!this.rules.other.endAngleBracket.test(r)) return;
        let c = Q(r.slice(0, -1), "\\");
        if ((r.length - c.length) % 2 === 0) return;
      } else {
        let c = at(t[2], "()");
        if (c === -2) return;
        if (c > -1) {
          let h = (t[0].charAt(0) === "!" ? 5 : 4) + t[1].length + c;
          t[2] = t[2].substring(0, c), t[0] = t[0].substring(0, h).trim(), t[3] = "";
        }
      }
      let i = Q(t[0].slice(0, -1), "\\");
      if ((t[0].length - i.length) % 2 === 0) return;
      let o = t[2], u = "";
      if (this.options.pedantic) {
        let c = this.rules.other.pedanticHrefTitle.exec(o);
        c && (o = c[1], u = c[3]);
      } else u = t[3] ? t[3].slice(1, -1) : "";
      return this.options.pedantic && (o = o.trim()), this.rules.other.startAngleBracket.test(o) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(r) ? o = o.slice(1) : o = o.slice(1, -1)), Yt(t, { href: o && o.replace(this.rules.inline.anyPunctuation, "$1"), title: u && u.replace(this.rules.inline.anyPunctuation, "$1") }, t[0], this.lexer, this.rules);
    }
  }
  reflink(e, n) {
    let t = e.charCodeAt(0);
    if (t !== 91 && t !== 33) return;
    let s;
    if ((s = this.rules.inline.reflink.exec(e)) || (s = this.rules.inline.nolink.exec(e))) {
      let r = s[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && rn(e, s[1], r, this.rules, this)) return;
      let i = n[xe(s[2] || s[1], this.options.pedantic)];
      if (!i) {
        let o = s[0].charAt(0);
        return { type: "text", raw: o, text: o };
      }
      return Yt(s, i, s[0], this.lexer, this.rules);
    }
  }
  emStrong(e, n, t = "") {
    let s = e[0];
    if (s !== "*" && s !== "_") return;
    let r = n.length - e.length, i = Me(this, n, s);
    if (i <= r) return;
    let o = this.rules.inline.emStrongLDelim.exec(e);
    if (!o || !o[1] && !o[2] && !o[3] && !o[4]) return;
    let u = t === s, c = r;
    for (; !this.options.pedantic && c > 0 && n[c - 1] === s; ) c--;
    let l = [...n.slice(Math.max(0, c - 2), c)].at(-1) ?? "", h = l === "*" || l === "_" || this.rules.inline.punctuation.test(l);
    c < r && (t = l);
    let p = c < r ? h : t === "*" || t === "_" || this.rules.inline.punctuation.test(t);
    if (o[4] && this.rules.other.unicodeAlphaNumeric.test(t)) return;
    let f = o[1] || o[3] || "";
    if (!f || !t || p) {
      let d = [...o[0]].length - 1, P, x, L = d, $ = 0, k = 0, E = 0, m = 0, z = s === "*" ? "_" : "*", b = r - c + d, R = !this.options.pedantic && !!l.trim() && (!!f || s === "*" && !h), S = s === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd, M = r + d;
      if (i < M) return;
      n = n.slice(-1 * e.length + d);
      let C = i - M;
      for (S.lastIndex = 0; (o = S.exec(n)) !== null && !(o.index > C); ) {
        if (P = o[1] || o[2] || o[3] || o[4] || o[5] || o[6], !P) continue;
        x = [...P].length;
        let G = x > L - d, I = x <= k && !!((E + x) % 3 || !(E % 3 || x % 3));
        if (I) {
          for (; m < o.index && n[m] !== z; ) m++;
          I = m >= o.index;
        }
        if (o[3] || o[4]) {
          L += x;
          continue;
        } else if ((o[5] || o[6] || R && G) && b % 3 && !((b + x) % 3)) {
          if (u && (o[5] || o[6])) break;
          I ? ($ -= x, k -= x) : ($ += x, !this.options.pedantic && (o[5] || o[6]) && (k += x, E = x));
          continue;
        }
        if (I && L <= x) {
          if (x !== k || S.lastIndex > C) break;
          k = 0, $ -= x, C = n.indexOf(s, S.lastIndex);
          continue;
        }
        if (L -= x, G && (k = 0), L > 0) continue;
        x = Math.min(x, x + L + $);
        let y = [...o[0]][0].length, T = e.slice(0, d + o.index + y + x);
        if (Math.min(d, x) % 2) {
          let A = T.slice(1, -1);
          return { type: "em", raw: T, text: A, tokens: this.lexer.inlineTokens(A) };
        }
        let F = T.slice(2, -2);
        return { type: "strong", raw: T, text: F, tokens: this.lexer.inlineTokens(F) };
      }
    }
  }
  codespan(e) {
    if (e.charCodeAt(0) !== 96) return;
    let n = this.rules.inline.code.exec(e);
    if (n) {
      let t = n[2].replace(this.rules.other.newLineCharGlobal, " "), s = this.rules.other.nonSpaceChar.test(t), r = this.rules.other.startingSpaceChar.test(t) && this.rules.other.endingSpaceChar.test(t);
      return s && r && (t = t.substring(1, t.length - 1)), { type: "codespan", raw: n[0], text: t };
    }
  }
  br(e) {
    let n = e.charCodeAt(0);
    if (n !== 32 && n !== 92 && n !== 10) return;
    let t = this.rules.inline.br.exec(e);
    if (t) return { type: "br", raw: t[0] };
  }
  del(e, n, t = "") {
    if (e.charCodeAt(0) !== 126) return;
    let s = n.length - e.length, r = Be(this, n);
    if (r <= s) return;
    let i = this.rules.inline.delLDelim.exec(e);
    if (!i) return;
    if (!(i[1] || "") || !t || t === "*" || t === "_" || s > 0 && n[s - 1] === "_" || this.rules.inline.punctuation.test(t)) {
      let u = [...i[0]].length - 1, c, l, h = u, p = this.rules.inline.delRDelim, f = s + u;
      if (r < f) return;
      n = n.slice(-1 * e.length + u);
      let d = r - f;
      for (p.lastIndex = 0; (i = p.exec(n)) !== null && !(i.index > d); ) {
        if (c = i[1] || i[2] || i[3] || i[4] || i[5] || i[6], !c || (l = [...c].length, l !== u)) continue;
        if (i[3] || i[4]) {
          h += l;
          continue;
        }
        if (h -= l, h > 0) continue;
        l = Math.min(l, l + h);
        let P = [...i[0]][0].length, x = e.slice(0, u + i.index + P + l), L = x.slice(u, -u);
        return { type: "del", raw: x, text: L, tokens: this.lexer.inlineTokens(L) };
      }
    }
  }
  autolink(e) {
    if (e.charCodeAt(0) !== 60) return;
    let n = this.rules.inline.autolink.exec(e);
    if (n) {
      let t, s;
      return n[2] === "@" ? (t = n[1], s = "mailto:" + t) : (t = n[1], s = t), { type: "link", raw: n[0], text: t, href: s, autolink: true, tokens: [{ type: "text", raw: t, text: t }] };
    }
  }
  url(e) {
    let n;
    if (n = this.rules.inline.url.exec(e)) {
      let t, s;
      return n[2] === "@" ? (t = n[0], s = "mailto:" + t) : (t = n[0].slice(0, Ut(n[0])), n[1] === "www." ? s = "http://" + t : s = t), { type: "link", raw: t, text: t, href: s, autolink: true, tokens: [{ type: "text", raw: t, text: t }] };
    }
  }
  inlineText(e) {
    return dt(e, this.rules.inline.text, this.lexer.state.inRawBlock);
  }
};
function dt(a4, e, n) {
  let t = e.exec(a4);
  if (t) return { type: "text", raw: t[0], text: n ? t[0] : Wt(t[0]), escaped: n };
}
var q = class a2 {
  tokens;
  options;
  state;
  inlineQueue;
  tokenizer;
  #e;
  #t;
  #n = false;
  constructor(e) {
    this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || j, this.options.tokenizer = this.options.tokenizer || new w(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, linkEmitted: false, linkParenPossible: true, top: true, inBlockquote: false };
    let n = { other: O, block: Te.normal, inline: J.normal };
    this.options.pedantic ? (n.block = Te.pedantic, n.inline = J.pedantic) : this.options.gfm && (n.block = Te.gfm, this.options.breaks ? n.inline = J.breaks : n.inline = J.gfm), this.tokenizer.rules = n;
  }
  #r(e, n) {
    let t = e === this.#t ? this.#n : e.raw.endsWith(`
`);
    e.raw += (t ? "" : `
`) + n, this.#t = e, this.#n = n.length > 0 ? n.endsWith(`
`) : true;
  }
  static get rules() {
    return { block: Te, inline: J };
  }
  static lex(e, n) {
    return new a2(n).lex(e);
  }
  static lexInline(e, n) {
    let t = new a2(n);
    return e.includes("\r") && (e = e.replace(O.carriageReturn, `
`)), t.inlineTokens(e);
  }
  lex(e) {
    e = e.replace(O.carriageReturn, `
`), this.blockTokens(e, this.tokens);
    for (let n = 0; n < this.inlineQueue.length; n++) {
      let t = this.inlineQueue[n];
      this.state.inRawBlock = false, this.inlineTokens(t.src, t.tokens);
    }
    return this.inlineQueue = [], this.tokens;
  }
  blockTokens(e, n = [], t = false) {
    this.tokenizer.lexer = this;
    let s = this.state.lastToken;
    this.options.pedantic && (e = e.replace(O.tabCharGlobal, "    ").replace(O.spaceLine, ""));
    let r = false, i = 0, o = 1 / 0, u, c = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === w.prototype.paragraph;
    for (; e; ) {
      if (e.length < o) o = e.length;
      else {
        this.#s(e.charCodeAt(0));
        break;
      }
      this.state.lastToken = n.at(-1);
      let l;
      if (this.options.extensions?.block?.some((p) => (l = p.call({ lexer: this }, e, n)) ? (e = e.substring(l.raw.length), n.push(l), r = false, true) : false)) continue;
      if (l = this.tokenizer.space(e)) {
        e = e.substring(l.raw.length);
        let p = n.at(-1);
        l.raw.length === 1 && p !== void 0 ? (p.raw += l.raw, p === this.#t && (this.#n = l.raw === `
`)) : (n.push(l), r = false);
        continue;
      }
      if (l = this.tokenizer.code(e)) {
        e = e.substring(l.raw.length);
        let p = n.at(-1);
        p?.type === "paragraph" || p?.type === "text" ? (this.#r(p, l.raw), p.text += `
` + l.text, this.inlineQueue.at(-1).src = p.text, r && l.raw.includes(`
`) && O.lheadingContInterrupt.test(l.raw) && (r = false)) : (n.push(l), r = false);
        continue;
      }
      if (l = this.tokenizer.fences(e)) {
        e = e.substring(l.raw.length), n.push(l), r = false;
        continue;
      }
      if (l = this.tokenizer.heading(e)) {
        e = e.substring(l.raw.length), n.push(l), r = false;
        continue;
      }
      if (l = this.tokenizer.hr(e)) {
        e = e.substring(l.raw.length), n.push(l), r = false;
        continue;
      }
      if (l = this.tokenizer.blockquote(e)) {
        e = e.substring(l.raw.length), n.push(l), r = false;
        continue;
      }
      if (l = this.tokenizer.list(e)) {
        e = e.substring(l.raw.length), n.push(l), r = false;
        continue;
      }
      if (l = this.tokenizer.html(e)) {
        e = e.substring(l.raw.length), n.push(l), r = false;
        continue;
      }
      if (l = this.tokenizer.def(e)) {
        e = e.substring(l.raw.length);
        let p = n.at(-1);
        p?.type === "paragraph" || p?.type === "text" ? (this.#r(p, l.raw), p.text += `
` + l.raw, this.inlineQueue.at(-1).src = p.text, r && l.raw.includes(`
`) && O.lheadingContInterrupt.test(l.raw) && (r = false)) : (this.tokens.links[l.tag] || (this.tokens.links[l.tag] = { href: l.href, title: l.title }), n.push(l), r = false);
        continue;
      }
      if (l = this.tokenizer.table(e)) {
        e = e.substring(l.raw.length), n.push(l), r = false;
        continue;
      }
      if (r && e.length < i && (r = false, i = 0), !r) {
        if (l = this.tokenizer.lheading(e)) {
          e = e.substring(l.raw.length), n.push(l), i = 0;
          continue;
        }
        this.state.lheadingTableStop ? (i = this.state.lheadingTableStop, this.state.lheadingTableStop = void 0) : i = 0;
      }
      let h = e;
      if (this.options.extensions?.startBlock) {
        let p = 1 / 0, f = e.slice(1), d;
        this.options.extensions.startBlock.forEach((P) => {
          d = P.call({ lexer: this }, f), typeof d == "number" && d >= 0 && (p = Math.min(p, d));
        }), p < 1 / 0 && p >= 0 && (h = e.substring(0, p + 1));
      }
      if (this.state.top && (l = this.tokenizer.paragraph(h))) {
        let p = n.at(-1);
        (t || p === u && c) && p?.type === "paragraph" ? (this.#r(p, l.raw), p.text += `
` + l.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = p.text, u = p) : (n.push(l), u = l), t = h.length !== e.length, e = e.substring(l.raw.length), r = false;
        continue;
      }
      if (l = this.tokenizer.text(e)) {
        e = e.substring(l.raw.length), e.indexOf(`
`, 1) !== -1 && (this.#e ??= !this.options.pedantic && this.tokenizer.lheading === w.prototype.lheading && this.tokenizer.space === w.prototype.space && this.tokenizer.code === w.prototype.code && this.tokenizer.hr === w.prototype.hr && this.tokenizer.list === w.prototype.list && this.tokenizer.html === w.prototype.html && this.tokenizer.def === w.prototype.def && this.tokenizer.table === w.prototype.table && this.tokenizer.text === w.prototype.text, this.#e && (r ? O.lheadingLineInterrupt.test(l.raw) && (r = false) : !O.lheadingStartBlocker.test(l.raw) && !O.lheadingLineInterrupt.test(l.raw) && (r = true)));
        let p = n.at(-1);
        p?.type === "text" ? (this.#r(p, l.raw), p.text += `
` + l.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = p.text) : n.push(l);
        continue;
      }
      if (e) {
        this.#s(e.charCodeAt(0));
        break;
      }
    }
    return this.state.top = true, this.state.rejectedTable = void 0, this.state.lastToken = s, n;
  }
  inline(e, n = []) {
    return this.inlineQueue.push({ src: e, tokens: n }), n;
  }
  #o(e) {
    if (!e.includes("[")) return false;
    let n = this.tokenizer.rules.inline.link;
    for (let t of e.matchAll(this.tokenizer.rules.inline.blockSkip)) if (n.test(t[0]) && e.charAt(t.index - 1) !== "!") return true;
    for (let t of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
      let s = t[0], r = s.lastIndexOf("[");
      if (!(s.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, xe(s.slice(r + 1, -1), this.options.pedantic))) && !(r > 1 && this.#o(s.slice(1, r - 1)))) return true;
    }
    return false;
  }
  inlineTokens(e, n = []) {
    this.tokenizer.lexer = this;
    let t = this.state.linkParenPossible;
    this.state.linkParenPossible = e.includes(")");
    try {
      return this.#l(e, n);
    } finally {
      this.state.linkParenPossible = t;
    }
  }
  #l(e, n) {
    let t = e.includes("*") || e.includes("_") || e.includes("~"), s = e.indexOf("<"), r = s !== -1 && e.indexOf("<", s + 1) !== -1 ? { src: e, currentSrc: e } : void 0, i = this.tokenizer.emStrong === w.prototype.emStrong && this.tokenizer.del === w.prototype.del, o = t || this.options.hooks?.emStrongMask || !i ? this.#c(e, r) : e;
    if (!t && !r) return this.#a(e, o, n, false);
    let u = t && i && !this.options.extensions?.inline?.length && this.tokenizer.escape === w.prototype.escape && this.tokenizer.tag === w.prototype.tag && this.tokenizer.link === w.prototype.link && this.tokenizer.reflink === w.prototype.reflink && this.tokenizer.codespan === w.prototype.codespan && this.tokenizer.br === w.prototype.br && this.tokenizer.autolink === w.prototype.autolink && this.tokenizer.url === w.prototype.url && this.tokenizer.inlineText === w.prototype.inlineText, c = this.tokenizer;
    Qt(c, t ? o : void 0, r);
    try {
      return this.#a(e, o, n, u, r);
    } finally {
      Kt(c);
    }
  }
  #i(e, n) {
    let t = e.at(-1);
    t?.type === "text" && !!t.escaped === this.state.inRawBlock ? (t.raw += n, t.text += n) : e.push({ type: "text", raw: n, text: n, escaped: this.state.inRawBlock });
  }
  #a(e, n, t, s, r) {
    let i = this.tokenizer.url === w.prototype.url && this.tokenizer.inlineText === w.prototype.inlineText && vt(this.tokenizer.rules.inline), o = e.length, u = i && e.includes("@") ? e.matchAll(i.bare) : void 0, c = u?.next().value, l = false, h = "", p = 1 / 0, f = -1;
    for (; e; ) {
      if (r && (r.currentSrc = e), e.length < p) p = e.length;
      else {
        this.#s(e.charCodeAt(0));
        break;
      }
      l || (h = ""), l = false;
      let d;
      if (this.options.extensions?.inline?.some((k) => (d = k.call({ lexer: this }, e, t)) ? (e = e.substring(d.raw.length), t.push(d), true) : false)) continue;
      if (d = this.tokenizer.escape(e)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      if (d = this.tokenizer.tag(e)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      if (d = this.tokenizer.link(e)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      if (d = this.tokenizer.reflink(e, this.tokens.links)) {
        e = e.substring(d.raw.length);
        let k = t.at(-1);
        d.type === "text" && k?.type === "text" ? (k.raw += d.raw, k.text += d.text) : t.push(d);
        continue;
      }
      let P = s ? e[0] : "";
      if (P === "*" || P === "_") {
        let k = n.length - e.length;
        if (Me(this.tokenizer, n, P) <= k) {
          let m = 1;
          for (; m < e.length && e.charCodeAt(m) === P.charCodeAt(0); ) m++;
          this.#i(t, e.substring(0, m)), e = e.substring(m), h = P, l = true;
          continue;
        } else if (k >= f) {
          let m = false;
          if (P === "_" && u && !this.state.inLink) {
            for (; c && c.index + c[0].length <= k; ) c = u.next().value;
            m = !!c && c.index + c[1].length <= k;
          }
          if (!m) {
            let z = 1;
            for (; z < e.length && e.charCodeAt(z) === P.charCodeAt(0); ) z++;
            if (f = k + z, z > 2) {
              let b = Xt(this.tokenizer, n, P, k + z), R = z - b;
              if (R > 0) {
                this.#i(t, e.slice(0, R)), e = e.slice(R), P !== "_" && (h = P), l = true;
                continue;
              }
            }
          }
        }
      } else if (P === "~") {
        let k = n.length - e.length;
        if (Be(this.tokenizer, n) <= k) {
          let m = 1;
          for (; m < e.length && e.charCodeAt(m) === 126; ) m++;
          this.#i(t, e.substring(0, m)), e = e.substring(m), h = P, l = true;
          continue;
        }
      }
      if (d = this.tokenizer.emStrong(e, n, h)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      if (d = this.tokenizer.codespan(e)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      if (d = this.tokenizer.br(e)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      if (d = this.tokenizer.del(e, n, h)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      if (d = this.tokenizer.autolink(e)) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      let x = 1 / 0, L = 1 / 0;
      if (u && !this.state.inLink) {
        let k = o - e.length;
        for (; c && c.index + c[0].length <= k; ) c = u.next().value;
        c && (x = c.index + c[1].length - k, L = c.index + c[0].length - k);
      }
      if (!this.state.inLink && (!i || x <= 0 || i.urlStart.test(e)) && (d = this.tokenizer.url(e))) {
        e = e.substring(d.raw.length), t.push(d);
        continue;
      }
      let $ = e;
      if (this.options.extensions?.startInline) {
        let k = 1 / 0, E = e.slice(1), m;
        this.options.extensions.startInline.forEach((z) => {
          m = z.call({ lexer: this }, E), typeof m == "number" && m >= 0 && (k = Math.min(k, m));
        }), k < 1 / 0 && k >= 0 && ($ = e.substring(0, k + 1));
      }
      if (x > 0 && L < $.length && ($ = $.slice(0, x)), d = i ? dt($, i.text, this.state.inRawBlock) : this.tokenizer.inlineText($), d) {
        if (e = e.substring(d.raw.length), d.raw.slice(-1) !== "_") {
          let E = d.raw, m = E.charCodeAt(E.length - 1);
          h = m >= 56320 && m <= 57343 && E.length >= 2 && E.charCodeAt(E.length - 2) >= 55296 && E.charCodeAt(E.length - 2) <= 56319 ? E.slice(-2) : E.slice(-1);
        }
        l = true;
        let k = t.at(-1);
        k?.type === "text" ? (k.raw += d.raw, k.text += d.text) : t.push(d);
        continue;
      }
      if (e) {
        this.#s(e.charCodeAt(0));
        break;
      }
    }
    return t;
  }
  #u(e, n, t) {
    let { blockSkip: s, tag: r, autolink: i } = this.tokenizer.rules.inline, o = r === Ne, u = i === ht, c = t && e !== n, l = "", h = 0, p;
    for (s.lastIndex = 0; p = s.exec(e); ) {
      let f = p.index + (p[2] ? p[2].length : 0), d = p.index + p[0].length;
      if (e.charAt(f) === "<") {
        let P = !o || !t || we(t, f), x = !u || !t || p[0] !== "<" || c && (t.lastGt ??= n.lastIndexOf(">")) > f;
        if (!P && !x) {
          s.lastIndex = f + 1;
          continue;
        }
        let L = n.slice(f), $ = P && r.exec(L) || x && i.exec(L);
        if (!$) {
          s.lastIndex = f + 1;
          continue;
        }
        d = f + $[0].length, s.lastIndex = d;
      }
      l += e.slice(h, f) + "[" + "a".repeat(d - f - 2) + "]", h = d;
    }
    return l + e.slice(h);
  }
  #c(e, n) {
    let t = e;
    if (this.tokens.links && e.includes("[")) {
      let s = this.tokenizer.rules.inline.reflinkSearch, r = (i) => {
        let o = i.lastIndexOf("[");
        if (!Object.hasOwn(this.tokens.links, xe(i.slice(o + 1, -1), this.options.pedantic))) return i;
        if (o > 1 && i.charAt(0) !== "!") {
          let u = i.slice(1, o - 1);
          if (this.#o(u)) return "[" + u.replace(s, r) + "][" + "a".repeat(i.length - o - 2) + "]";
        }
        return "[" + "a".repeat(i.length - 2) + "]";
      };
      t = t.replace(s, r);
    }
    return t = t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (s, r, i) => i ? "+".repeat(s.length) : r ? r + s.slice(r.length, -r.length).replaceAll("`", "+") + r : s), t = this.#u(t, e, n), t = this.options.hooks?.emStrongMask?.call({ lexer: this }, t) ?? t, t;
  }
  #s(e) {
    let n = "Infinite loop on byte: " + e;
    if (this.options.silent) console.error(n);
    else throw new Error(n);
  }
};
function ft(a4, e = false) {
  let n;
  for (let t = 0; t < a4.length; t++) {
    let s = a4[t], r = s;
    if (s.type === "codespan" || s.type === "escape" || e && s.type === "text") {
      let i = D(s.text, true);
      i !== s.text && (r = { ...s, text: i });
    } else if (s.type === "link" && s.autolink) {
      let i = D(s.text, true), o = s.tokens, u = o && (o.length === 1 && o[0].type === "text" && o[0].text === s.text ? i !== s.text ? [{ ...o[0], text: i }] : o : ft(o, true));
      (i !== s.text || u !== o) && (r = u !== o ? { ...s, text: i, tokens: u } : { ...s, text: i });
    } else if ("tokens" in s && s.tokens) {
      let i = ft(s.tokens, e);
      i !== s.tokens && (r = { ...s, tokens: i });
    }
    r !== s ? (n || (n = a4.slice(0, t)), n.push(r)) : n && n.push(s);
  }
  return n || a4;
}
var K = class {
  options;
  parser;
  constructor(e) {
    this.options = e || j;
  }
  space(e) {
    return "";
  }
  code({ text: e, lang: n, escaped: t }) {
    let s = (n || "").trim().match(O.notSpaceStart)?.[0], r = e ? e.replace(O.endingNewline, "") + `
` : "";
    return s ? '<pre><code class="language-' + D(s) + '">' + (t ? r : D(r, true)) + `</code></pre>
` : "<pre><code>" + (t ? r : D(r, true)) + `</code></pre>
`;
  }
  blockquote({ tokens: e }) {
    return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
  }
  html({ text: e }) {
    return e;
  }
  def(e) {
    return "";
  }
  heading({ tokens: e, depth: n }) {
    return `<h${n}>${this.parser.parseInline(e)}</h${n}>
`;
  }
  hr(e) {
    return `<hr>
`;
  }
  list(e) {
    let n = e.ordered, t = e.start, s = "";
    for (let o = 0; o < e.items.length; o++) {
      let u = e.items[o];
      s += this.listitem(u);
    }
    let r = n ? "ol" : "ul", i = n && t !== 1 ? ' start="' + t + '"' : "";
    return "<" + r + i + `>
` + s + "</" + r + `>
`;
  }
  listitem(e) {
    return `<li>${this.parser.parse(e.tokens)}</li>
`;
  }
  checkbox({ checked: e }) {
    return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox"> ';
  }
  paragraph({ tokens: e }) {
    return `<p>${this.parser.parseInline(e)}</p>
`;
  }
  table(e) {
    let n = "", t = "";
    for (let r = 0; r < e.header.length; r++) t += this.tablecell(e.header[r]);
    n += this.tablerow({ text: t });
    let s = "";
    for (let r = 0; r < e.rows.length; r++) {
      let i = e.rows[r];
      t = "";
      for (let o = 0; o < i.length; o++) t += this.tablecell(i[o]);
      s += this.tablerow({ text: t });
    }
    return s && (s = `<tbody>${s}</tbody>`), `<table>
<thead>
` + n + `</thead>
` + s + `</table>
`;
  }
  tablerow({ text: e }) {
    return `<tr>
${e}</tr>
`;
  }
  tablecell(e) {
    let n = this.parser.parseInline(e.tokens), t = e.header ? "th" : "td";
    return (e.align ? `<${t} align="${e.align}">` : `<${t}>`) + n + `</${t}>
`;
  }
  strong({ tokens: e }) {
    return `<strong>${this.parser.parseInline(e)}</strong>`;
  }
  em({ tokens: e }) {
    return `<em>${this.parser.parseInline(e)}</em>`;
  }
  codespan({ text: e }) {
    return `<code>${D(e, true)}</code>`;
  }
  br(e) {
    return "<br>";
  }
  del({ tokens: e }) {
    return `<del>${this.parser.parseInline(e)}</del>`;
  }
  link({ href: e, title: n, text: t, tokens: s, autolink: r }) {
    let i = r ? D(t, true) : this.parser.parseInline(s), o = it(e);
    if (o === null) return i;
    e = D(o, r);
    let u = '<a href="' + e + '"';
    return n && (u += ' title="' + D(n) + '"'), u += ">" + i + "</a>", u;
  }
  image({ href: e, title: n, text: t, tokens: s }) {
    s && (t = this.parser.parseInline(ft(s), this.parser.textRenderer));
    let r = it(e);
    if (r === null) return D(t);
    e = r;
    let i = `<img src="${D(e)}" alt="${D(t)}"`;
    return n && (i += ` title="${D(n)}"`), i += ">", i;
  }
  text(e) {
    return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : D(e.text);
  }
};
var Y = class {
  parser;
  strong({ text: e, tokens: n }) {
    return n ? this.parser.parseInline(n, this) : e;
  }
  em({ text: e, tokens: n }) {
    return n ? this.parser.parseInline(n, this) : e;
  }
  codespan({ text: e }) {
    return e;
  }
  del({ text: e, tokens: n }) {
    return n ? this.parser.parseInline(n, this) : e;
  }
  html({ text: e }) {
    return e;
  }
  text({ text: e }) {
    return e;
  }
  link({ text: e, tokens: n }) {
    return n ? this.parser.parseInline(n, this) : e;
  }
  image({ text: e, tokens: n }) {
    return n ? this.parser.parseInline(n, this) : e;
  }
  br() {
    return `
`;
  }
  checkbox({ raw: e }) {
    return e;
  }
};
var H = class a3 {
  options;
  renderer;
  textRenderer;
  constructor(e) {
    this.options = e || j, this.options.renderer = this.options.renderer || new K(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new Y(), this.textRenderer.parser = this;
  }
  static parse(e, n) {
    return new a3(n).parse(e);
  }
  static parseInline(e, n) {
    return new a3(n).parseInline(e);
  }
  parse(e) {
    this.renderer.parser = this;
    let n = "";
    for (let t = 0; t < e.length; t++) {
      let s = e[t], r = this.options.extensions?.renderers;
      if (r && Object.hasOwn(r, s.type) && r[s.type]) {
        let o = s, u = r[o.type].call({ parser: this }, o);
        if (u !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "checkbox", "html", "def", "paragraph", "text"].includes(o.type)) {
          n += u === false ? "" : u ?? "";
          continue;
        }
      }
      let i = s;
      switch (i.type) {
        case "space": {
          n += this.renderer.space(i);
          break;
        }
        case "hr": {
          n += this.renderer.hr(i);
          break;
        }
        case "heading": {
          n += this.renderer.heading(i);
          break;
        }
        case "code": {
          n += this.renderer.code(i);
          break;
        }
        case "table": {
          n += this.renderer.table(i);
          break;
        }
        case "blockquote": {
          n += this.renderer.blockquote(i);
          break;
        }
        case "list": {
          n += this.renderer.list(i);
          break;
        }
        case "checkbox": {
          n += this.renderer.checkbox(i);
          break;
        }
        case "html": {
          n += this.renderer.html(i);
          break;
        }
        case "def": {
          n += this.renderer.def(i);
          break;
        }
        case "paragraph": {
          n += this.renderer.paragraph(i);
          break;
        }
        case "text": {
          n += this.renderer.text(i);
          break;
        }
        default: {
          let o = 'Token with "' + i.type + '" type was not found.';
          if (this.options.silent) return console.error(o), "";
          throw new Error(o);
        }
      }
    }
    return n;
  }
  parseInline(e, n = this.renderer) {
    n.parser = this;
    let t = "";
    for (let s = 0; s < e.length; s++) {
      let r = e[s], i = this.options.extensions?.renderers;
      if (i && Object.hasOwn(i, r.type) && i[r.type]) {
        let u = i[r.type].call({ parser: this }, r);
        if (u !== false || !["escape", "html", "link", "image", "checkbox", "strong", "em", "codespan", "br", "del", "text"].includes(r.type)) {
          t += u === false ? "" : u ?? "";
          continue;
        }
      }
      let o = r;
      switch (o.type) {
        case "escape": {
          t += n.text(o);
          break;
        }
        case "html": {
          t += n.html(o);
          break;
        }
        case "link": {
          t += n.link(o);
          break;
        }
        case "image": {
          t += n.image(o);
          break;
        }
        case "checkbox": {
          t += n.checkbox(o);
          break;
        }
        case "strong": {
          t += n.strong(o);
          break;
        }
        case "em": {
          t += n.em(o);
          break;
        }
        case "codespan": {
          t += n.codespan(o);
          break;
        }
        case "br": {
          t += n.br(o);
          break;
        }
        case "del": {
          t += n.del(o);
          break;
        }
        case "text": {
          t += n.text(o);
          break;
        }
        default: {
          let u = 'Token with "' + o.type + '" type was not found.';
          if (this.options.silent) return console.error(u), "";
          throw new Error(u);
        }
      }
    }
    return t;
  }
};
var Z = class {
  options;
  block;
  constructor(e) {
    this.options = e || j;
  }
  static passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"]);
  static passThroughHooksRespectAsync = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"]);
  preprocess(e) {
    return e;
  }
  postprocess(e) {
    return e;
  }
  processAllTokens(e) {
    return e;
  }
  emStrongMask(e) {
    return e;
  }
  provideLexer(e = this.block) {
    return e ? q.lex : q.lexInline;
  }
  provideParser(e = this.block) {
    return e ? H.parse : H.parseInline;
  }
};
var gr = /* @__PURE__ */ new Set(["options", "parser"]);
var kr = /* @__PURE__ */ new Set(["options", "rules", "lexer"]);
var mr = /* @__PURE__ */ new Set(["options", "block"]);
function ne(a4, e) {
  if (Array.isArray(e)) for (let n = 0; n < e.length; n++) a4.push(e[n]);
  else a4.push(e);
}
var Pe = class {
  #e = 0;
  defaults = fe();
  options = this.setOptions;
  parse = this.#t(true);
  parseInline = this.#t(false);
  Parser = H;
  Renderer = K;
  TextRenderer = Y;
  Lexer = q;
  Tokenizer = w;
  Hooks = Z;
  constructor(...e) {
    this.use(...e);
  }
  walkTokens(e, n) {
    return this.walkTokensWithExtensions(e, n, this.defaults.extensions);
  }
  walkTokensWithExtensions(e, n, t) {
    let s = [];
    for (let r of e) switch (ne(s, n.call(this, r)), r.type) {
      case "table": {
        let i = r;
        for (let o of i.header) ne(s, this.walkTokensWithExtensions(o.tokens, n, t));
        for (let o of i.rows) for (let u of o) ne(s, this.walkTokensWithExtensions(u.tokens, n, t));
        break;
      }
      case "list": {
        let i = r;
        ne(s, this.walkTokensWithExtensions(i.items, n, t));
        break;
      }
      default: {
        let i = r, o = t?.childTokens && Object.hasOwn(t.childTokens, i.type) ? t.childTokens[i.type] : void 0;
        o ? o.forEach((u) => {
          if (i[u]) {
            let c = i[u].flat(1 / 0);
            ne(s, this.walkTokensWithExtensions(c, n, t));
          }
        }) : i.tokens && ne(s, this.walkTokensWithExtensions(i.tokens, n, t));
      }
    }
    return s;
  }
  use(...e) {
    let n = this.defaults.extensions || { renderers: /* @__PURE__ */ Object.create(null), childTokens: /* @__PURE__ */ Object.create(null) };
    return e.forEach((t) => {
      let s = { ...t };
      if (s.async = this.defaults.async || s.async || false, t.extensions && (t.extensions.forEach((r) => {
        if (!r.name) throw new Error("extension name required");
        if ("renderer" in r && r.renderer) {
          let i = r.renderer, o = n.renderers[r.name];
          o ? n.renderers[r.name] = function(...u) {
            let c = i.apply(this, u);
            return c === false && (c = o.apply(this, u)), c;
          } : n.renderers[r.name] = i;
        }
        if ("tokenizer" in r && r.tokenizer) {
          if (!r.level || r.level !== "block" && r.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
          let i = n[r.level];
          i ? i.unshift(r.tokenizer) : n[r.level] = [r.tokenizer], r.start && (r.level === "block" ? n.startBlock ? n.startBlock.push(r.start) : n.startBlock = [r.start] : r.level === "inline" && (n.startInline ? n.startInline.push(r.start) : n.startInline = [r.start]));
        }
        "childTokens" in r && r.childTokens && (n.childTokens[r.name] = r.childTokens);
      }), s.extensions = n), t.renderer) {
        let r = this.defaults.renderer || new K(this.defaults);
        for (let i in t.renderer) {
          if (!(i in r) || i in Object.prototype) throw new Error(`renderer '${i}' does not exist`);
          if (gr.has(i)) continue;
          let o = i, u = t.renderer[o];
          if (u === void 0) continue;
          let c = r[o];
          r[o] = (...l) => {
            let h = u.apply(r, l);
            return h === false && (h = c.apply(r, l)), h === false ? "" : h ?? "";
          };
        }
        s.renderer = r;
      }
      if (t.tokenizer) {
        let r = this.defaults.tokenizer || new w(this.defaults);
        for (let i in t.tokenizer) {
          if (!(i in r) || i in Object.prototype) throw new Error(`tokenizer '${i}' does not exist`);
          if (kr.has(i)) continue;
          let o = i, u = t.tokenizer[o];
          if (u === void 0) continue;
          let c = r[o];
          r[o] = (...l) => {
            let h = u.apply(r, l);
            return h === false && (h = c.apply(r, l)), h;
          };
        }
        s.tokenizer = r;
      }
      if (t.hooks) {
        let r = this.defaults.hooks || new Z();
        for (let i in t.hooks) {
          if (!(i in r) || i in Object.prototype) throw new Error(`hook '${i}' does not exist`);
          if (mr.has(i)) continue;
          let o = i, u = t.hooks[o];
          if (u === void 0) continue;
          let c = r[o];
          if (Z.passThroughHooks.has(i)) {
            let l = Z.passThroughHooksRespectAsync.has(i);
            r[o] = function(h) {
              let p = (this && typeof this == "object" ? "options" in this && this.options ? this : "lexer" in this ? this.lexer?.options?.hooks : void 0 : void 0) ?? r;
              if (l && p.options.async) return (async () => {
                let d = await u.call(p, h);
                return c.call(p, d);
              })();
              let f = u.call(p, h);
              return c.call(p, f);
            };
          } else r[o] = function(...l) {
            let h = this && typeof this == "object" && this.options ? this : r;
            if (h.options.async) return (async () => {
              let f = await u.apply(h, l);
              return f === false && (f = await c.apply(h, l)), f;
            })();
            let p = u.apply(h, l);
            return p === false && (p = c.apply(h, l)), p;
          };
        }
        s.hooks = r;
      }
      if (t.walkTokens) {
        let r = this.defaults.walkTokens, i = t.walkTokens;
        s.walkTokens = function(o) {
          let u = [];
          return ne(u, i.call(this, o)), r && ne(u, r.call(this, o)), u;
        };
      }
      this.defaults = { ...this.defaults, ...s };
    }), this;
  }
  setOptions(e) {
    return this.defaults = { ...this.defaults, ...e }, this;
  }
  lexer(e, n) {
    return q.lex(e, n ?? this.defaults);
  }
  parser(e, n) {
    return H.parse(e, n ?? this.defaults);
  }
  #t(e) {
    return (t, s) => {
      let r = { ...s }, i = { ...this.defaults, ...r }, o = this.#n(!!i.silent, !!i.async);
      if (this.defaults.async === true && r.async === false) return o(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
      if (typeof t > "u" || t === null) return o(new Error("marked(): input parameter is undefined or null"));
      if (typeof t != "string") return o(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(t) + ", string expected"));
      if (i.hooks && ((i.async || this.#e || i.hooks !== this.defaults.hooks) && Object.getPrototypeOf(i.hooks) === Z.prototype && (i.hooks = Object.assign(Object.create(Z.prototype), i.hooks)), i.hooks.options = i, i.hooks.block = e), i.async) return (async () => {
        let c = i.hooks ? await i.hooks.preprocess(t) : t, h = await (i.hooks ? await i.hooks.provideLexer(e) : e ? q.lex : q.lexInline)(c, i), p = i.hooks ? await i.hooks.processAllTokens(h) : h;
        i.walkTokens && await Promise.all(this.walkTokensWithExtensions(p, i.walkTokens, i.extensions));
        let d = await (i.hooks ? await i.hooks.provideParser(e) : e ? H.parse : H.parseInline)(p, i);
        return i.hooks ? await i.hooks.postprocess(d) : d;
      })().catch(o);
      let u = i.hooks;
      try {
        u && (this.#e++, t = u.preprocess(t));
        let l = (i.hooks ? i.hooks.provideLexer(e) : e ? q.lex : q.lexInline)(t, i);
        i.hooks && (l = i.hooks.processAllTokens(l)), i.walkTokens && this.walkTokensWithExtensions(l, i.walkTokens, i.extensions);
        let p = (i.hooks ? i.hooks.provideParser(e) : e ? H.parse : H.parseInline)(l, i);
        return i.hooks && (p = i.hooks.postprocess(p)), p;
      } catch (c) {
        return o(c);
      } finally {
        u && this.#e--;
      }
    };
  }
  #n(e, n) {
    return (t) => {
      let s = t instanceof Error ? t : new Error(String(t)), r = s.message + `
Please report this to https://github.com/markedjs/marked.`;
      if (e) {
        let i = "<p>An error occurred:</p><pre>" + D(r, true) + "</pre>";
        return n ? Promise.resolve(i) : i;
      }
      try {
        s.message = r;
      } catch {
      }
      if (n) return Promise.reject(s);
      throw s;
    };
  }
};
var ce = new Pe();
function _(a4, e) {
  return ce.parse(a4, e);
}
function xr(a4, e) {
  return ce.parseInline(a4, e);
}
_.options = _.setOptions = function(a4) {
  return ce.setOptions(a4), _.defaults = ce.defaults, Ue(_.defaults), _;
};
_.getDefaults = fe;
_.defaults = j;
function br(...a4) {
  return ce.use(...a4), _.defaults = ce.defaults, Ue(_.defaults), _;
}
_.use = br;
_.walkTokens = function(a4, e) {
  return ce.walkTokens(a4, e);
};
_.parseInline = xr;
_.Parser = H;
_.parser = H.parse;
_.Renderer = K;
_.TextRenderer = Y;
_.Lexer = q;
_.lexer = q.lex;
_.Tokenizer = w;
_.Hooks = Z;
_.parse = _;
var cs = _.options;
var ps = _.setOptions;
var hs = _.walkTokens;
var ds = _.parseInline;
var gs = H.parse;
var ks = q.lex;

// src/core/markdown.ts
function commentsIn(raw) {
  const out = [];
  for (let from = raw.indexOf("<!--"); from >= 0; ) {
    const end = raw.indexOf("-->", from + 4);
    if (end < 0) break;
    out.push([from, end + 3]);
    from = raw.indexOf("<!--", end + 3);
  }
  return out;
}
function replaceComments(raw, other) {
  let out = "";
  let at2 = 0;
  for (const [from, to] of commentsIn(raw)) {
    out += raw.slice(at2, from) + other(to - from);
    at2 = to;
  }
  return out + raw.slice(at2);
}
var isComment = (token) => token.type === "html" && token.raw.trimStart().startsWith("<!--") && token.raw.includes("-->");
function originalOffsets(text) {
  if (!text.includes("\r")) return (offset) => offset;
  const map2 = [];
  for (let i = 0; i < text.length; i++) {
    map2.push(i);
    if (text[i] === "\r" && text[i + 1] === "\n") i++;
  }
  map2.push(text.length);
  return (offset) => map2[offset] ?? text.length;
}
function lex(text, tooDeep2) {
  try {
    return new q({ gfm: false }).lex(text);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    tooDeep2?.();
    return [{ type: "text", raw: text, text }];
  }
}
function blockComments(text, tooDeep2) {
  if (!text.includes("<!--")) return [];
  const original = originalOffsets(text);
  const source = text.replaceAll("\r\n", "\n");
  const out = [];
  const remove = (from, to) => {
    out.push([original(from), original(to)]);
  };
  let at2 = 0;
  for (const token of lex(text, tooDeep2)) {
    if (isComment(token)) {
      if (replaceComments(token.raw, () => "").trim() === "") {
        let end = at2 + token.raw.length;
        while (source[end] === "\n") end++;
        remove(at2, end);
      } else {
        for (const [from, to] of commentsIn(token.raw)) remove(at2 + from, at2 + to);
      }
    }
    at2 += token.raw.length;
  }
  const breaks = [];
  let block = 0;
  for (const { index } of text.matchAll(/\r(?=\n)/g)) {
    while (block < out.length && out[block][1] <= index) block++;
    if (block === out.length || index < out[block][0]) breaks.push([index, index + 1]);
  }
  return [...out, ...breaks].sort((a4, b) => a4[0] - b[0]);
}
var DIGITS = ["#", "$", "%", "'", "+", "/", "=", "?", "{", "|", "}", "-", "."];
var REFERENCE = /(?:^|(\s))@((?:[^\s\\]|\\ )+)/g;
var withoutPunctuation = (path) => {
  let end = path.length;
  while (end > 0 && ".,;:!?)".includes(path[end - 1])) end--;
  return path.slice(0, end);
};
var unescaped = (written) => written.replace(/#.*$/s, "").replaceAll("\\ ", " ");
var tidy = (written) => withoutPunctuation(unescaped(written)).trimEnd();
var importable = (path) => {
  const explicit = path.startsWith("./") || path.startsWith("~/") || path.startsWith("/") && path !== "/";
  return explicit || /^[a-zA-Z0-9._-]/.test(path);
};
function walk(tokens2, scan) {
  for (const token of tokens2) {
    if (token.type === "code" || token.type === "codespan") continue;
    if (token.type === "html") {
      if (isComment(token)) scan(replaceComments(token.raw, (length) => " ".repeat(length)));
      continue;
    }
    const { items, tokens: inner } = token;
    const children = items ?? inner;
    if (children && children.length > 0) walk(children, scan);
    else if (token.type === "text") scan(token.text);
  }
}
function findImports(text, tooDeep2) {
  if (!text.includes("@")) return [];
  const refs = [];
  walk(lex(text, tooDeep2), (run2) => {
    for (const match of run2.matchAll(REFERENCE)) {
      const path = tidy(match[2]);
      if (importable(path)) refs.push(path);
    }
  });
  if (refs.length === 0) return [];
  const at2 = [];
  for (let i = text.indexOf("@"); i >= 0; i = text.indexOf("@", i + 1)) {
    let slashes = 0;
    while (text[i - 1 - slashes] === "\\") slashes++;
    let before = 0;
    while (text[i - 2 - before] === "\\") before++;
    if (slashes % 2 === 0 && !(text[i - 1] === "<" && before % 2 === 0)) at2.push(i);
  }
  let width = 1;
  for (let reach = DIGITS.length; reach < at2.length; reach *= DIGITS.length) width++;
  const tag = (n) => {
    let out = "";
    for (let rest = n, i = 0; i < width; i++, rest = Math.floor(rest / DIGITS.length)) out = DIGITS[rest % DIGITS.length] + out;
    return out;
  };
  let marked = "";
  let from = 0;
  at2.forEach((index, n) => {
    marked += text.slice(from, index) + tag(n);
    from = index;
  });
  marked += text.slice(from);
  const value = new Map(DIGITS.map((d, i) => [d, i]));
  const digits = `[${DIGITS.map((d) => `\\${d}`).join("")}]{${width}}`;
  const tagged = new RegExp(`(?:^|(\\s))(${digits})@((?:[^\\s\\\\]|\\\\ )+)`, "g");
  const tagged_at = [];
  walk(lex(marked), (run2) => {
    const reading = new RegExp(tagged);
    for (let match = reading.exec(run2); match; match = reading.exec(run2)) {
      let number = 0;
      for (const char of match[2]) number = number * DIGITS.length + value.get(char);
      if (number >= at2.length) {
        reading.lastIndex = match.index + 1;
        continue;
      }
      tagged_at.push(at2[number]);
    }
  });
  const spots = tagged_at.map((offset) => ({ offset, names: nameAfter(text, offset + 1) }));
  if (spots.length === refs.length && spots.every((spot, i) => spot.offset >= 0 && named(spot.names, refs[i]))) {
    return refs.map((path, i) => ({ path, offset: spots[i].offset }));
  }
  return align(text, refs, spots);
}
var ENTITY = /&#(?:0*64|[xX]0*40);/g;
var MAX_WRITTEN = 1e3;
var MAX_COMPARED = 100;
var nameAfter = (text, from) => {
  const name = new RegExp(`(?:[^\\s\\\\]|\\\\ ){1,${MAX_WRITTEN}}`, "y");
  name.lastIndex = from;
  const written = name.exec(text)?.[0];
  if (written === void 0) return [];
  const read = written.length < MAX_WRITTEN ? tidy : unescaped;
  return [read(written.replace(ENTITY, "@")), read(written)];
};
var named = (names, path) => {
  const start = withoutPunctuation(path).slice(0, MAX_COMPARED);
  return names.some((n) => n.startsWith(start));
};
function align(text, refs, found) {
  const spots = found.filter((f) => f.offset >= 0);
  for (const entity of text.matchAll(ENTITY)) spots.push({ offset: entity.index, names: nameAfter(text, entity.index + entity[0].length) });
  spots.sort((a4, b) => a4.offset - b.offset);
  let next = 0;
  let behind = 0;
  return refs.map((path) => {
    let at2 = next;
    while (at2 < spots.length && !named(spots[at2].names, path)) at2++;
    if (at2 === spots.length) return { path, offset: behind };
    next = at2 + 1;
    behind = spots[at2].offset;
    return { path, offset: behind };
  });
}

// src/core/text.ts
var SPACE = "[\\t-\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
var LEADING = new RegExp(`^${SPACE}*`);
var SPACE_CHAR = new RegExp(SPACE);
var NEWLINE = 10;
var decode = (bytes2) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes2);
var byteLength = (text) => new TextEncoder().encode(text).length;
var blankText = (text) => LEADING.exec(text)[0].length === text.length;
var isBlank = (bytes2) => blankText(decode(bytes2));
function toByteOffsets(bytes2, text, offsets) {
  if (byteLength(text) === bytes2.length) {
    let at2 = 0;
    let total = 0;
    return offsets.map((offset) => {
      total += byteLength(text.slice(at2, offset));
      at2 = offset;
      return total;
    });
  }
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  const starts = [];
  let begin = 0;
  for (let i = 0; i < bytes2.length; i++) {
    const { length } = decoder.decode(bytes2.subarray(i, i + 1), { stream: true });
    for (let n = 0; n < length; n++) starts.push(begin);
    if (length > 0) begin = i + 1;
  }
  return offsets.map((offset) => offset >= text.length ? bytes2.length : starts[offset] ?? bytes2.length);
}
function clean3(bytes2, how) {
  const full = decode(bytes2);
  const removed = [];
  let tooDeep2 = false;
  let start = how.bom && full.startsWith("\uFEFF") ? 1 : 0;
  if (how.frontmatter) start += frontmatterEnd(full.slice(start), how.frontmatter === "own-lines");
  if (start > 0) removed.push([0, start]);
  if (how.htmlComments) {
    for (const [from, to] of blockComments(full.slice(start), () => {
      tooDeep2 = true;
    })) removed.push([start + from, start + to]);
  }
  const body = without(full, removed);
  const blank = blankText(body);
  const ranges = how.trim === "always" ? trimmed(full, removed) : removed;
  const offsets = toByteOffsets(bytes2, full, ranges.flat());
  return {
    text: without(full, ranges),
    removed: ranges,
    removedBytes: ranges.map((_2, i) => [offsets[i * 2], offsets[i * 2 + 1]]),
    blank,
    ...tooDeep2 && { tooDeep: true }
  };
}
function without(text, removed) {
  let out = "";
  let at2 = 0;
  for (const [start, end] of removed) {
    out += text.slice(at2, start);
    at2 = end;
  }
  return out + text.slice(at2);
}
function trimmed(text, removed) {
  const gone = new Uint8Array(text.length);
  for (const [start, end] of removed) gone.fill(1, start, end);
  for (let i = 0; i < text.length && (gone[i] || SPACE_CHAR.test(text[i])); i++) gone[i] = 1;
  for (let i = text.length - 1; i >= 0 && (gone[i] || SPACE_CHAR.test(text[i])); i--) gone[i] = 1;
  const out = [];
  for (let i = 0; i < text.length; i++) {
    if (!gone[i]) continue;
    const start = i;
    while (i < text.length && gone[i]) i++;
    out.push([start, i]);
  }
  return out;
}
function newlinesBefore(bytes2, end, start = 0) {
  let count2 = 0;
  for (let i = start; i < end; i++) if (bytes2[i] === NEWLINE) count2++;
  return count2;
}
function countUpTo(sorted, value) {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const middle = low + high >> 1;
    if (sorted[middle] <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}
function lineFinder(text, removed = []) {
  const newlines = [];
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) newlines.push(i);
  const starts = [];
  const gone = [0];
  for (const [start, end] of removed) {
    starts.push(start - gone.at(-1));
    gone.push(gone.at(-1) + end - start);
  }
  return (offset) => countUpTo(newlines, offset + gone[countUpTo(starts, offset)] - 1) + 1;
}
var lineAt = (bytes2, offset) => newlinesBefore(bytes2, offset) + 1;
function lineCount(bytes2) {
  if (bytes2.length === 0) return 0;
  return newlinesBefore(bytes2, bytes2.length) + (bytes2[bytes2.length - 1] === NEWLINE ? 0 : 1);
}
function segmentsOf(bytes2, ranges) {
  const out = [];
  let start = 0;
  let startLine = 1;
  for (const [end, fate] of ranges) {
    if (end <= start) continue;
    const endLine = startLine + newlinesBefore(bytes2, end - 1, start);
    out.push({ start, end, startLine, endLine, fate });
    startLine = endLine + newlinesBefore(bytes2, end, end - 1);
    start = end;
  }
  return out;
}
function loadedSegments(bytes2, removed, cut = bytes2.length) {
  const parts = [];
  for (const [start, end] of removed) {
    if (start >= cut) break;
    parts.push([start, "loaded"], [Math.min(end, cut), "stripped"]);
  }
  return segmentsOf(bytes2, [...parts, [cut, "loaded"], [bytes2.length, "cut"]]);
}
var splitsCharacter = (bytes2, cut) => ((bytes2[cut] ?? 0) & 192) === 128;

// src/core/work.ts
var leftOutAsBlank = (slot, file2) => file2.blank && (slot.loadsBlank === "spaces" ? file2.cleaned.text === "" : !slot.loadsBlank);
var NOTHING = { text: "", removed: [], removedBytes: [], blank: true };
var sizeOf = (bytes2) => ({ bytes: bytes2, estTokens: Math.ceil(bytes2 / 4) });

// src/core/block.ts
function labelled(text) {
  const out = [];
  let close = -1;
  let end = -1;
  for (let at2 = text.indexOf("@["); at2 >= 0; ) {
    let next = at2 + 2;
    if (close < next) close = text.indexOf("]", next);
    if (close < 0) break;
    if (text[close + 1] === "(") {
      const from = close + 2;
      if (end < from) end = text.indexOf(")", from);
      if (end < 0) break;
      if (end > from) {
        out.push({ path: text.slice(from, end), index: at2, written: text.slice(at2, end + 1) });
        next = end + 1;
      }
    }
    at2 = text.indexOf("@[", next);
  }
  return out;
}
var NEWLINE2 = 10;
var encoder = new TextEncoder();
function placeBlock({ env, spec, scenario: { root, launchDir }, config, home, within, display, identity, follow: follow2 }, { read }, { loaded, reported, placed, unit, drop, cutAfter }, roots, notInCheckout) {
  const { fs } = env;
  const block = spec.block;
  const { paste, cutAt, budget } = block;
  const boundary = config.markerRoot ?? launchDir;
  const depth = (path) => path.split("/").length;
  const order = [...spec.slots, ...spec.user];
  const claims = roots.map((r) => ({ r, first: r.slot.claimsFirst ? 0 : r.scope === "user" ? 2 : 1, at: r.slot.folder ? parent(r.file.path) : r.file.path.slice(0, -r.slot.names[0].length) })).sort((a4, b) => a4.first - b.first || b.at.length - a4.at.length || order.indexOf(a4.r.slot) - order.indexOf(b.r.slot)).map(({ r }) => r);
  const own = /* @__PURE__ */ new Set();
  for (const claim of claims) {
    const key = identity(claim.file.path);
    const winner = placed.get(key);
    if (winner === void 0) {
      placed.set(key, claim.file.path);
      own.add(claim);
    } else if (winner !== claim.file.path && !reported.has(claim.file.path)) {
      drop(claim.slot, claim.file, claim.scope, "already-loaded", { winner: display(winner) }, [spec.sameFileFact ?? claim.slot.fact]);
    }
  }
  const resolve = (folder, written) => {
    if (written.startsWith("~/")) return home && join(home, written.slice(2));
    return join(folder, written);
  };
  const known = /* @__PURE__ */ new Map();
  const readPasted = (path) => {
    let found = known.get(path);
    if (!found) {
      const file2 = read(paste.slot, path);
      known.set(path, found = { file: file2, text: encoder.encode(file2.cleaned.text) });
    }
    return found;
  };
  const missing = (path) => ({ file: { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null }, text: new Uint8Array() });
  const expand = (rootFile) => {
    const { file: file2, scope } = rootFile;
    const { text } = file2.cleaned;
    const lineOf = lineFinder(decode(file2.bytes), file2.cleaned.removed);
    const pieces = [];
    const left = [];
    let at2 = 0;
    const add = (part) => {
      const bytes2 = encoder.encode(part);
      pieces.push({ bytes: bytes2, written: bytes2.length, pasted: null });
    };
    const folder = parent(file2.path);
    const seen = /* @__PURE__ */ new Set();
    for (const { path: name, index, written } of labelled(text)) {
      const asked = resolve(folder, name);
      if (asked === null) continue;
      const kind = fs.stat(asked);
      if (kind === "dir") continue;
      const path = kind === "file" ? spelled(fs, asked) : asked;
      const from = { path: display(file2.path), line: lineOf(index), hop: 1 };
      const child = kind === "file" ? readPasted(path) : missing(path);
      const again = seen.has(path);
      seen.add(path);
      const skip = (code, params, fact, which = child.file, by = from) => {
        if (!again) left.push({ file: which, code, params, fact, from: by });
      };
      if (scope !== "user" && (!within(boundary, path) || kind === "file" && !within(follow2(boundary), follow2(path)))) skip("outside-repo", {}, paste.facts.outside);
      else if (kind === "file" && within(root, path) && notInCheckout(relative(root, path))) skip("gitignored", {}, paste.facts.missing);
      else if (kind !== "file") skip("missing", {}, paste.facts.missing);
      else if (!child.file.bytes) skip("unreadable", {}, paste.facts.load);
      else {
        add(text.slice(at2, index));
        pieces.push({ bytes: child.text, written: encoder.encode(written).length, pasted: { file: child.file, from } });
        at2 = index + written.length;
        if (again) continue;
        const childFolder = parent(path);
        const childLine = lineFinder(decode(child.file.bytes), child.file.cleaned.removed);
        const deepest = /* @__PURE__ */ new Set();
        for (const inner of labelled(child.file.cleaned.text)) {
          const deeper = resolve(childFolder, inner.path);
          if (deeper === null || deepest.has(deeper) || fs.stat(deeper) !== "file") continue;
          deepest.add(deeper);
          skip("too-deep", { max: 1 }, paste.facts.tooDeep, readPasted(spelled(fs, deeper)).file, { path: display(path), line: childLine(inner.index), hop: 2 });
        }
      }
    }
    add(text.slice(at2));
    const whole = pieces.reduce((n, p) => n + p.bytes.length, 0);
    const keep = whole > cutAt.max ? lastLineEnd(pieces, cutAt.max) : whole;
    const sent = keep < whole ? Math.max(0, keep - 1) + cutAt.note.replace("%", String(whole - Math.max(0, keep - 1))).length : whole;
    return { ...rootFile, pieces, left, keep, whole, tokens: Math.ceil(sent / budget.bytesPerToken) };
  };
  const entries = roots.filter((r) => own.has(r)).map(expand);
  const byDepth = (a4, b) => depth(a4.file.path) - depth(b.file.path) || byCodeUnit(a4.file.path, b.file.path);
  const total = entries.reduce((n, e) => n + e.tokens, 0);
  let used = 0;
  const out = /* @__PURE__ */ new Set();
  const inTurn = [...entries].sort((a4, b) => Number(a4.scope === "user") - Number(b.scope === "user") || a4.tokens - b.tokens || byCodeUnit(b.file.path, a4.file.path));
  for (const entry of inTurn) {
    if (used + entry.tokens > budget.max) out.add(entry);
    else used += entry.tokens;
  }
  const kept = entries.filter((e) => !out.has(e));
  const sorted = [...kept.filter((e) => e.slot.leads), ...kept.filter((e) => !e.slot.leads).sort(byDepth)];
  const shown = new Set(sorted.map((e) => identity(e.file.path)));
  for (const entry of sorted) {
    const { own: ownKeep, pasted } = shares(entry);
    const facts = [entry.slot.fact];
    const push = (file2, scope, code, keep, by, from) => {
      const cut = keep === null ? null : cutAfter(file2, keep, { limitId: "per-file", unit: "bytes", max: cutAt.max });
      const extra = from ? { importedFrom: from } : {};
      placed.set(identity(file2.path), file2.path);
      loaded.push(cut ? unit(entry.slot, file2, scope, "TRUNCATED", "start", { code: "cut", kind: "loss", params: { max: cutAt.max, usedBefore: 0 }, facts: [cutAt.fact] }, { ...cut, ...extra }) : unit(entry.slot, file2, scope, "LOADED", "start", { code, kind: "loaded", params: {}, facts: by }, { segments: cutAfter(file2, Infinity, { limitId: "per-file", unit: "bytes", max: cutAt.max }).segments, ...extra }));
    };
    push(entry.file, entry.scope, entry.code, ownKeep, facts);
    for (const { file: file2, from, keep } of pasted) {
      if (shown.has(identity(file2.path))) continue;
      shown.add(identity(file2.path));
      push(file2, "import", "imported", keep, [paste.facts.load], from);
    }
  }
  for (const entry of out) {
    if (shown.has(identity(entry.file.path))) continue;
    drop(entry.slot, entry.file, entry.scope, "path-only", { max: budget.max, total, tokens: entry.tokens }, [budget.fact]);
  }
  for (const entry of out) {
    for (const { pasted } of entry.pieces) {
      if (!pasted || shown.has(identity(pasted.file.path)) || reported.has(pasted.file.path)) continue;
      drop(entry.slot, pasted.file, "import", "path-only", { max: budget.max, total, tokens: entry.tokens }, [budget.fact], pasted.from);
    }
  }
  for (const { slot, left } of entries) {
    for (const { file: file2, code, params, fact, from } of left) {
      if (!placed.has(identity(file2.path)) && !reported.has(file2.path)) drop(slot, file2, "import", code, params, [fact], from);
    }
  }
  return used;
}
function lastLineEnd(pieces, max) {
  let start = 0;
  let end = 0;
  for (const { bytes: bytes2 } of pieces) {
    if (start > max) break;
    const newline = bytes2.lastIndexOf(NEWLINE2, max - start);
    if (newline >= 0) end = start + newline + 1;
    start += bytes2.length;
  }
  return end;
}
function shares({ pieces, keep, whole }) {
  const pasted = [];
  let start = 0;
  let own = 0;
  let lost = false;
  for (const piece of pieces) {
    const { length } = piece.bytes;
    const part = Math.min(length, Math.max(0, keep - start));
    if (piece.pasted) {
      pasted.push({ ...piece.pasted, keep: part < length ? part : null });
      if (start < keep) own += piece.written;
    } else {
      own += part;
      lost ||= part < length;
    }
    start += length;
  }
  return { own: keep < whole && lost ? own : null, pasted };
}

// src/core/budget.ts
function spend({ display, identity, trace }, { loaded, placed, unit, drop }, limit, budget, files, start) {
  let spent = 0;
  const broken = files.find(({ file: file2 }) => {
    if (spent >= budget.max) return false;
    if (!file2.bytes) return true;
    const kept = file2.bytes.subarray(0, budget.max - spent);
    if (!isBlank(kept)) spent += kept.length;
    return false;
  });
  for (const { slot, file: file2, scope } of files) {
    const left = budget.max - budget.used;
    const usedBefore = budget.used;
    if (file2.blank) {
      drop(slot, file2, scope, "blank");
    } else if (broken && slot.readErrorDropsAll) {
      const code = file2.bytes ? "sibling-unreadable" : "unreadable";
      drop(slot, file2, scope, code, file2.bytes ? { cause: display(broken.file.path) } : {}, [slot.readErrorDropsAll.fact]);
    } else if (left === 0 || file2.bytes && isBlank(file2.bytes.subarray(0, left))) {
      trace?.spent.push({ limit: limit.id, path: display(file2.path), bytes: file2.bytes?.length ?? 0, kept: 0 });
      drop(slot, file2, scope, "over-budget", { max: budget.max, usedBefore }, [limit.fact]);
    } else if (!file2.bytes) {
      drop(slot, file2, scope, "unreadable");
    } else {
      const { bytes: bytes2 } = file2;
      const kept = Math.min(left, bytes2.length);
      budget.used += kept;
      trace?.spent.push({ limit: limit.id, path: display(file2.path), bytes: bytes2.length, kept });
      if (bytes2.length <= left) {
        start(slot, file2, scope);
        continue;
      }
      const truncation = {
        limitId: limit.id,
        unit: "bytes",
        max: budget.max,
        usedBefore,
        keptBytes: left,
        lostBytes: bytes2.length - left,
        cutLine: lineAt(bytes2, left),
        totalLines: lineCount(bytes2),
        splitsCharacter: splitsCharacter(bytes2, left)
      };
      const reason2 = { code: "cut", kind: "loss", params: { max: budget.max, usedBefore }, facts: [limit.fact] };
      placed.set(identity(file2.path), file2.path);
      loaded.push(unit(slot, file2, scope, "TRUNCATED", "start", reason2, { segments: segmentsOf(bytes2, [[left, "loaded"], [bytes2.length, "cut"]]), truncation }));
    }
  }
}

// node_modules/jsonc-parser/lib/esm/impl/scanner.js
function createScanner(text, ignoreTrivia = false) {
  const len = text.length;
  let pos = 0, value = "", tokenOffset = 0, token = 16, lineNumber = 0, lineStartOffset = 0, tokenLineStartOffset = 0, prevTokenLineStartOffset = 0, scanError = 0;
  function scanHexDigits(count2, exact) {
    let digits = 0;
    let value2 = 0;
    while (digits < count2 || !exact) {
      let ch = text.charCodeAt(pos);
      if (ch >= 48 && ch <= 57) {
        value2 = value2 * 16 + ch - 48;
      } else if (ch >= 65 && ch <= 70) {
        value2 = value2 * 16 + ch - 65 + 10;
      } else if (ch >= 97 && ch <= 102) {
        value2 = value2 * 16 + ch - 97 + 10;
      } else {
        break;
      }
      pos++;
      digits++;
    }
    if (digits < count2) {
      value2 = -1;
    }
    return value2;
  }
  function setPosition(newPosition) {
    pos = newPosition;
    value = "";
    tokenOffset = 0;
    token = 16;
    scanError = 0;
  }
  function scanNumber() {
    let start = pos;
    if (text.charCodeAt(pos) === 48) {
      pos++;
    } else {
      pos++;
      while (pos < text.length && isDigit(text.charCodeAt(pos))) {
        pos++;
      }
    }
    if (pos < text.length && text.charCodeAt(pos) === 46) {
      pos++;
      if (pos < text.length && isDigit(text.charCodeAt(pos))) {
        pos++;
        while (pos < text.length && isDigit(text.charCodeAt(pos))) {
          pos++;
        }
      } else {
        scanError = 3;
        return text.substring(start, pos);
      }
    }
    let end = pos;
    if (pos < text.length && (text.charCodeAt(pos) === 69 || text.charCodeAt(pos) === 101)) {
      pos++;
      if (pos < text.length && text.charCodeAt(pos) === 43 || text.charCodeAt(pos) === 45) {
        pos++;
      }
      if (pos < text.length && isDigit(text.charCodeAt(pos))) {
        pos++;
        while (pos < text.length && isDigit(text.charCodeAt(pos))) {
          pos++;
        }
        end = pos;
      } else {
        scanError = 3;
      }
    }
    return text.substring(start, end);
  }
  function scanString() {
    let result = "", start = pos;
    while (true) {
      if (pos >= len) {
        result += text.substring(start, pos);
        scanError = 2;
        break;
      }
      const ch = text.charCodeAt(pos);
      if (ch === 34) {
        result += text.substring(start, pos);
        pos++;
        break;
      }
      if (ch === 92) {
        result += text.substring(start, pos);
        pos++;
        if (pos >= len) {
          scanError = 2;
          break;
        }
        const ch2 = text.charCodeAt(pos++);
        switch (ch2) {
          case 34:
            result += '"';
            break;
          case 92:
            result += "\\";
            break;
          case 47:
            result += "/";
            break;
          case 98:
            result += "\b";
            break;
          case 102:
            result += "\f";
            break;
          case 110:
            result += "\n";
            break;
          case 114:
            result += "\r";
            break;
          case 116:
            result += "	";
            break;
          case 117:
            const ch3 = scanHexDigits(4, true);
            if (ch3 >= 0) {
              result += String.fromCharCode(ch3);
            } else {
              scanError = 4;
            }
            break;
          default:
            scanError = 5;
        }
        start = pos;
        continue;
      }
      if (ch >= 0 && ch <= 31) {
        if (isLineBreak(ch)) {
          result += text.substring(start, pos);
          scanError = 2;
          break;
        } else {
          scanError = 6;
        }
      }
      pos++;
    }
    return result;
  }
  function scanNext() {
    value = "";
    scanError = 0;
    tokenOffset = pos;
    lineStartOffset = lineNumber;
    prevTokenLineStartOffset = tokenLineStartOffset;
    if (pos >= len) {
      tokenOffset = len;
      return token = 17;
    }
    let code = text.charCodeAt(pos);
    if (isWhiteSpace(code)) {
      do {
        pos++;
        value += String.fromCharCode(code);
        code = text.charCodeAt(pos);
      } while (isWhiteSpace(code));
      return token = 15;
    }
    if (isLineBreak(code)) {
      pos++;
      value += String.fromCharCode(code);
      if (code === 13 && text.charCodeAt(pos) === 10) {
        pos++;
        value += "\n";
      }
      lineNumber++;
      tokenLineStartOffset = pos;
      return token = 14;
    }
    switch (code) {
      // tokens: []{}:,
      case 123:
        pos++;
        return token = 1;
      case 125:
        pos++;
        return token = 2;
      case 91:
        pos++;
        return token = 3;
      case 93:
        pos++;
        return token = 4;
      case 58:
        pos++;
        return token = 6;
      case 44:
        pos++;
        return token = 5;
      // strings
      case 34:
        pos++;
        value = scanString();
        return token = 10;
      // comments
      case 47:
        const start = pos - 1;
        if (text.charCodeAt(pos + 1) === 47) {
          pos += 2;
          while (pos < len) {
            if (isLineBreak(text.charCodeAt(pos))) {
              break;
            }
            pos++;
          }
          value = text.substring(start, pos);
          return token = 12;
        }
        if (text.charCodeAt(pos + 1) === 42) {
          pos += 2;
          const safeLength = len - 1;
          let commentClosed = false;
          while (pos < safeLength) {
            const ch = text.charCodeAt(pos);
            if (ch === 42 && text.charCodeAt(pos + 1) === 47) {
              pos += 2;
              commentClosed = true;
              break;
            }
            pos++;
            if (isLineBreak(ch)) {
              if (ch === 13 && text.charCodeAt(pos) === 10) {
                pos++;
              }
              lineNumber++;
              tokenLineStartOffset = pos;
            }
          }
          if (!commentClosed) {
            pos++;
            scanError = 1;
          }
          value = text.substring(start, pos);
          return token = 13;
        }
        value += String.fromCharCode(code);
        pos++;
        return token = 16;
      // numbers
      case 45:
        value += String.fromCharCode(code);
        pos++;
        if (pos === len || !isDigit(text.charCodeAt(pos))) {
          return token = 16;
        }
      // found a minus, followed by a number so
      // we fall through to proceed with scanning
      // numbers
      case 48:
      case 49:
      case 50:
      case 51:
      case 52:
      case 53:
      case 54:
      case 55:
      case 56:
      case 57:
        value += scanNumber();
        return token = 11;
      // literals and unknown symbols
      default:
        while (pos < len && isUnknownContentCharacter(code)) {
          pos++;
          code = text.charCodeAt(pos);
        }
        if (tokenOffset !== pos) {
          value = text.substring(tokenOffset, pos);
          switch (value) {
            case "true":
              return token = 8;
            case "false":
              return token = 9;
            case "null":
              return token = 7;
          }
          return token = 16;
        }
        value += String.fromCharCode(code);
        pos++;
        return token = 16;
    }
  }
  function isUnknownContentCharacter(code) {
    if (isWhiteSpace(code) || isLineBreak(code)) {
      return false;
    }
    switch (code) {
      case 125:
      case 93:
      case 123:
      case 91:
      case 34:
      case 58:
      case 44:
      case 47:
        return false;
    }
    return true;
  }
  function scanNextNonTrivia() {
    let result;
    do {
      result = scanNext();
    } while (result >= 12 && result <= 15);
    return result;
  }
  return {
    setPosition,
    getPosition: () => pos,
    scan: ignoreTrivia ? scanNextNonTrivia : scanNext,
    getToken: () => token,
    getTokenValue: () => value,
    getTokenOffset: () => tokenOffset,
    getTokenLength: () => pos - tokenOffset,
    getTokenStartLine: () => lineStartOffset,
    getTokenStartCharacter: () => tokenOffset - prevTokenLineStartOffset,
    getTokenError: () => scanError
  };
}
function isWhiteSpace(ch) {
  return ch === 32 || ch === 9;
}
function isLineBreak(ch) {
  return ch === 10 || ch === 13;
}
function isDigit(ch) {
  return ch >= 48 && ch <= 57;
}
var CharacterCodes;
(function(CharacterCodes2) {
  CharacterCodes2[CharacterCodes2["lineFeed"] = 10] = "lineFeed";
  CharacterCodes2[CharacterCodes2["carriageReturn"] = 13] = "carriageReturn";
  CharacterCodes2[CharacterCodes2["space"] = 32] = "space";
  CharacterCodes2[CharacterCodes2["_0"] = 48] = "_0";
  CharacterCodes2[CharacterCodes2["_1"] = 49] = "_1";
  CharacterCodes2[CharacterCodes2["_2"] = 50] = "_2";
  CharacterCodes2[CharacterCodes2["_3"] = 51] = "_3";
  CharacterCodes2[CharacterCodes2["_4"] = 52] = "_4";
  CharacterCodes2[CharacterCodes2["_5"] = 53] = "_5";
  CharacterCodes2[CharacterCodes2["_6"] = 54] = "_6";
  CharacterCodes2[CharacterCodes2["_7"] = 55] = "_7";
  CharacterCodes2[CharacterCodes2["_8"] = 56] = "_8";
  CharacterCodes2[CharacterCodes2["_9"] = 57] = "_9";
  CharacterCodes2[CharacterCodes2["a"] = 97] = "a";
  CharacterCodes2[CharacterCodes2["b"] = 98] = "b";
  CharacterCodes2[CharacterCodes2["c"] = 99] = "c";
  CharacterCodes2[CharacterCodes2["d"] = 100] = "d";
  CharacterCodes2[CharacterCodes2["e"] = 101] = "e";
  CharacterCodes2[CharacterCodes2["f"] = 102] = "f";
  CharacterCodes2[CharacterCodes2["g"] = 103] = "g";
  CharacterCodes2[CharacterCodes2["h"] = 104] = "h";
  CharacterCodes2[CharacterCodes2["i"] = 105] = "i";
  CharacterCodes2[CharacterCodes2["j"] = 106] = "j";
  CharacterCodes2[CharacterCodes2["k"] = 107] = "k";
  CharacterCodes2[CharacterCodes2["l"] = 108] = "l";
  CharacterCodes2[CharacterCodes2["m"] = 109] = "m";
  CharacterCodes2[CharacterCodes2["n"] = 110] = "n";
  CharacterCodes2[CharacterCodes2["o"] = 111] = "o";
  CharacterCodes2[CharacterCodes2["p"] = 112] = "p";
  CharacterCodes2[CharacterCodes2["q"] = 113] = "q";
  CharacterCodes2[CharacterCodes2["r"] = 114] = "r";
  CharacterCodes2[CharacterCodes2["s"] = 115] = "s";
  CharacterCodes2[CharacterCodes2["t"] = 116] = "t";
  CharacterCodes2[CharacterCodes2["u"] = 117] = "u";
  CharacterCodes2[CharacterCodes2["v"] = 118] = "v";
  CharacterCodes2[CharacterCodes2["w"] = 119] = "w";
  CharacterCodes2[CharacterCodes2["x"] = 120] = "x";
  CharacterCodes2[CharacterCodes2["y"] = 121] = "y";
  CharacterCodes2[CharacterCodes2["z"] = 122] = "z";
  CharacterCodes2[CharacterCodes2["A"] = 65] = "A";
  CharacterCodes2[CharacterCodes2["B"] = 66] = "B";
  CharacterCodes2[CharacterCodes2["C"] = 67] = "C";
  CharacterCodes2[CharacterCodes2["D"] = 68] = "D";
  CharacterCodes2[CharacterCodes2["E"] = 69] = "E";
  CharacterCodes2[CharacterCodes2["F"] = 70] = "F";
  CharacterCodes2[CharacterCodes2["G"] = 71] = "G";
  CharacterCodes2[CharacterCodes2["H"] = 72] = "H";
  CharacterCodes2[CharacterCodes2["I"] = 73] = "I";
  CharacterCodes2[CharacterCodes2["J"] = 74] = "J";
  CharacterCodes2[CharacterCodes2["K"] = 75] = "K";
  CharacterCodes2[CharacterCodes2["L"] = 76] = "L";
  CharacterCodes2[CharacterCodes2["M"] = 77] = "M";
  CharacterCodes2[CharacterCodes2["N"] = 78] = "N";
  CharacterCodes2[CharacterCodes2["O"] = 79] = "O";
  CharacterCodes2[CharacterCodes2["P"] = 80] = "P";
  CharacterCodes2[CharacterCodes2["Q"] = 81] = "Q";
  CharacterCodes2[CharacterCodes2["R"] = 82] = "R";
  CharacterCodes2[CharacterCodes2["S"] = 83] = "S";
  CharacterCodes2[CharacterCodes2["T"] = 84] = "T";
  CharacterCodes2[CharacterCodes2["U"] = 85] = "U";
  CharacterCodes2[CharacterCodes2["V"] = 86] = "V";
  CharacterCodes2[CharacterCodes2["W"] = 87] = "W";
  CharacterCodes2[CharacterCodes2["X"] = 88] = "X";
  CharacterCodes2[CharacterCodes2["Y"] = 89] = "Y";
  CharacterCodes2[CharacterCodes2["Z"] = 90] = "Z";
  CharacterCodes2[CharacterCodes2["asterisk"] = 42] = "asterisk";
  CharacterCodes2[CharacterCodes2["backslash"] = 92] = "backslash";
  CharacterCodes2[CharacterCodes2["closeBrace"] = 125] = "closeBrace";
  CharacterCodes2[CharacterCodes2["closeBracket"] = 93] = "closeBracket";
  CharacterCodes2[CharacterCodes2["colon"] = 58] = "colon";
  CharacterCodes2[CharacterCodes2["comma"] = 44] = "comma";
  CharacterCodes2[CharacterCodes2["dot"] = 46] = "dot";
  CharacterCodes2[CharacterCodes2["doubleQuote"] = 34] = "doubleQuote";
  CharacterCodes2[CharacterCodes2["minus"] = 45] = "minus";
  CharacterCodes2[CharacterCodes2["openBrace"] = 123] = "openBrace";
  CharacterCodes2[CharacterCodes2["openBracket"] = 91] = "openBracket";
  CharacterCodes2[CharacterCodes2["plus"] = 43] = "plus";
  CharacterCodes2[CharacterCodes2["slash"] = 47] = "slash";
  CharacterCodes2[CharacterCodes2["formFeed"] = 12] = "formFeed";
  CharacterCodes2[CharacterCodes2["tab"] = 9] = "tab";
})(CharacterCodes || (CharacterCodes = {}));

// node_modules/jsonc-parser/lib/esm/impl/string-intern.js
var cachedSpaces = new Array(20).fill(0).map((_2, index) => {
  return " ".repeat(index);
});
var maxCachedValues = 200;
var cachedBreakLinesWithSpaces = {
  " ": {
    "\n": new Array(maxCachedValues).fill(0).map((_2, index) => {
      return "\n" + " ".repeat(index);
    }),
    "\r": new Array(maxCachedValues).fill(0).map((_2, index) => {
      return "\r" + " ".repeat(index);
    }),
    "\r\n": new Array(maxCachedValues).fill(0).map((_2, index) => {
      return "\r\n" + " ".repeat(index);
    })
  },
  "	": {
    "\n": new Array(maxCachedValues).fill(0).map((_2, index) => {
      return "\n" + "	".repeat(index);
    }),
    "\r": new Array(maxCachedValues).fill(0).map((_2, index) => {
      return "\r" + "	".repeat(index);
    }),
    "\r\n": new Array(maxCachedValues).fill(0).map((_2, index) => {
      return "\r\n" + "	".repeat(index);
    })
  }
};

// node_modules/jsonc-parser/lib/esm/impl/parser.js
var ParseOptions;
(function(ParseOptions2) {
  ParseOptions2.DEFAULT = {
    allowTrailingComma: false
  };
})(ParseOptions || (ParseOptions = {}));
function parse2(text, errors = [], options = ParseOptions.DEFAULT) {
  let currentProperty = null;
  let currentParent = [];
  const previousParents = [];
  function onValue(value) {
    if (Array.isArray(currentParent)) {
      currentParent.push(value);
    } else if (currentProperty !== null) {
      currentParent[currentProperty] = value;
    }
  }
  const visitor = {
    onObjectBegin: () => {
      const object = {};
      onValue(object);
      previousParents.push(currentParent);
      currentParent = object;
      currentProperty = null;
    },
    onObjectProperty: (name) => {
      currentProperty = name;
    },
    onObjectEnd: () => {
      currentParent = previousParents.pop();
    },
    onArrayBegin: () => {
      const array = [];
      onValue(array);
      previousParents.push(currentParent);
      currentParent = array;
      currentProperty = null;
    },
    onArrayEnd: () => {
      currentParent = previousParents.pop();
    },
    onLiteralValue: onValue,
    onError: (error, offset, length) => {
      errors.push({ error, offset, length });
    }
  };
  visit3(text, visitor, options);
  return currentParent[0];
}
function visit3(text, visitor, options = ParseOptions.DEFAULT) {
  const _scanner = createScanner(text, false);
  const _jsonPath = [];
  let suppressedCallbacks = 0;
  function toNoArgVisit(visitFunction) {
    return visitFunction ? () => suppressedCallbacks === 0 && visitFunction(_scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter()) : () => true;
  }
  function toOneArgVisit(visitFunction) {
    return visitFunction ? (arg) => suppressedCallbacks === 0 && visitFunction(arg, _scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter()) : () => true;
  }
  function toOneArgVisitWithPath(visitFunction) {
    return visitFunction ? (arg) => suppressedCallbacks === 0 && visitFunction(arg, _scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter(), () => _jsonPath.slice()) : () => true;
  }
  function toBeginVisit(visitFunction) {
    return visitFunction ? () => {
      if (suppressedCallbacks > 0) {
        suppressedCallbacks++;
      } else {
        let cbReturn = visitFunction(_scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter(), () => _jsonPath.slice());
        if (cbReturn === false) {
          suppressedCallbacks = 1;
        }
      }
    } : () => true;
  }
  function toEndVisit(visitFunction) {
    return visitFunction ? () => {
      if (suppressedCallbacks > 0) {
        suppressedCallbacks--;
      }
      if (suppressedCallbacks === 0) {
        visitFunction(_scanner.getTokenOffset(), _scanner.getTokenLength(), _scanner.getTokenStartLine(), _scanner.getTokenStartCharacter());
      }
    } : () => true;
  }
  const onObjectBegin = toBeginVisit(visitor.onObjectBegin), onObjectProperty = toOneArgVisitWithPath(visitor.onObjectProperty), onObjectEnd = toEndVisit(visitor.onObjectEnd), onArrayBegin = toBeginVisit(visitor.onArrayBegin), onArrayEnd = toEndVisit(visitor.onArrayEnd), onLiteralValue = toOneArgVisitWithPath(visitor.onLiteralValue), onSeparator = toOneArgVisit(visitor.onSeparator), onComment = toNoArgVisit(visitor.onComment), onError = toOneArgVisit(visitor.onError);
  const disallowComments = options && options.disallowComments;
  const allowTrailingComma = options && options.allowTrailingComma;
  function scanNext() {
    while (true) {
      const token = _scanner.scan();
      switch (_scanner.getTokenError()) {
        case 4:
          handleError(
            14
            /* ParseErrorCode.InvalidUnicode */
          );
          break;
        case 5:
          handleError(
            15
            /* ParseErrorCode.InvalidEscapeCharacter */
          );
          break;
        case 3:
          handleError(
            13
            /* ParseErrorCode.UnexpectedEndOfNumber */
          );
          break;
        case 1:
          if (!disallowComments) {
            handleError(
              11
              /* ParseErrorCode.UnexpectedEndOfComment */
            );
          }
          break;
        case 2:
          handleError(
            12
            /* ParseErrorCode.UnexpectedEndOfString */
          );
          break;
        case 6:
          handleError(
            16
            /* ParseErrorCode.InvalidCharacter */
          );
          break;
      }
      switch (token) {
        case 12:
        case 13:
          if (disallowComments) {
            handleError(
              10
              /* ParseErrorCode.InvalidCommentToken */
            );
          } else {
            onComment();
          }
          break;
        case 16:
          handleError(
            1
            /* ParseErrorCode.InvalidSymbol */
          );
          break;
        case 15:
        case 14:
          break;
        default:
          return token;
      }
    }
  }
  function handleError(error, skipUntilAfter = [], skipUntil = []) {
    onError(error);
    if (skipUntilAfter.length + skipUntil.length > 0) {
      let token = _scanner.getToken();
      while (token !== 17) {
        if (skipUntilAfter.indexOf(token) !== -1) {
          scanNext();
          break;
        } else if (skipUntil.indexOf(token) !== -1) {
          break;
        }
        token = scanNext();
      }
    }
  }
  function parseString2(isValue) {
    const value = _scanner.getTokenValue();
    if (isValue) {
      onLiteralValue(value);
    } else {
      onObjectProperty(value);
      _jsonPath.push(value);
    }
    scanNext();
    return true;
  }
  function parseLiteral() {
    switch (_scanner.getToken()) {
      case 11:
        const tokenValue = _scanner.getTokenValue();
        let value = Number(tokenValue);
        if (isNaN(value)) {
          handleError(
            2
            /* ParseErrorCode.InvalidNumberFormat */
          );
          value = 0;
        }
        onLiteralValue(value);
        break;
      case 7:
        onLiteralValue(null);
        break;
      case 8:
        onLiteralValue(true);
        break;
      case 9:
        onLiteralValue(false);
        break;
      default:
        return false;
    }
    scanNext();
    return true;
  }
  function parseProperty() {
    if (_scanner.getToken() !== 10) {
      handleError(3, [], [
        2,
        5
        /* SyntaxKind.CommaToken */
      ]);
      return false;
    }
    parseString2(false);
    if (_scanner.getToken() === 6) {
      onSeparator(":");
      scanNext();
      if (!parseValue()) {
        handleError(4, [], [
          2,
          5
          /* SyntaxKind.CommaToken */
        ]);
      }
    } else {
      handleError(5, [], [
        2,
        5
        /* SyntaxKind.CommaToken */
      ]);
    }
    _jsonPath.pop();
    return true;
  }
  function parseObject() {
    onObjectBegin();
    scanNext();
    let needsComma = false;
    while (_scanner.getToken() !== 2 && _scanner.getToken() !== 17) {
      if (_scanner.getToken() === 5) {
        if (!needsComma) {
          handleError(4, [], []);
        }
        onSeparator(",");
        scanNext();
        if (_scanner.getToken() === 2 && allowTrailingComma) {
          break;
        }
      } else if (needsComma) {
        handleError(6, [], []);
      }
      if (!parseProperty()) {
        handleError(4, [], [
          2,
          5
          /* SyntaxKind.CommaToken */
        ]);
      }
      needsComma = true;
    }
    onObjectEnd();
    if (_scanner.getToken() !== 2) {
      handleError(7, [
        2
        /* SyntaxKind.CloseBraceToken */
      ], []);
    } else {
      scanNext();
    }
    return true;
  }
  function parseArray2() {
    onArrayBegin();
    scanNext();
    let isFirstElement = true;
    let needsComma = false;
    while (_scanner.getToken() !== 4 && _scanner.getToken() !== 17) {
      if (_scanner.getToken() === 5) {
        if (!needsComma) {
          handleError(4, [], []);
        }
        onSeparator(",");
        scanNext();
        if (_scanner.getToken() === 4 && allowTrailingComma) {
          break;
        }
      } else if (needsComma) {
        handleError(6, [], []);
      }
      if (isFirstElement) {
        _jsonPath.push(0);
        isFirstElement = false;
      } else {
        _jsonPath[_jsonPath.length - 1]++;
      }
      if (!parseValue()) {
        handleError(4, [], [
          4,
          5
          /* SyntaxKind.CommaToken */
        ]);
      }
      needsComma = true;
    }
    onArrayEnd();
    if (!isFirstElement) {
      _jsonPath.pop();
    }
    if (_scanner.getToken() !== 4) {
      handleError(8, [
        4
        /* SyntaxKind.CloseBracketToken */
      ], []);
    } else {
      scanNext();
    }
    return true;
  }
  function parseValue() {
    switch (_scanner.getToken()) {
      case 3:
        return parseArray2();
      case 1:
        return parseObject();
      case 10:
        return parseString2(true);
      default:
        return parseLiteral();
    }
  }
  scanNext();
  if (_scanner.getToken() === 17) {
    if (options.allowEmptyContent) {
      return true;
    }
    handleError(4, [], []);
    return false;
  }
  if (!parseValue()) {
    handleError(4, [], []);
    return false;
  }
  if (_scanner.getToken() !== 17) {
    handleError(9, [], []);
  }
  return true;
}

// node_modules/jsonc-parser/lib/esm/main.js
var ScanError;
(function(ScanError2) {
  ScanError2[ScanError2["None"] = 0] = "None";
  ScanError2[ScanError2["UnexpectedEndOfComment"] = 1] = "UnexpectedEndOfComment";
  ScanError2[ScanError2["UnexpectedEndOfString"] = 2] = "UnexpectedEndOfString";
  ScanError2[ScanError2["UnexpectedEndOfNumber"] = 3] = "UnexpectedEndOfNumber";
  ScanError2[ScanError2["InvalidUnicode"] = 4] = "InvalidUnicode";
  ScanError2[ScanError2["InvalidEscapeCharacter"] = 5] = "InvalidEscapeCharacter";
  ScanError2[ScanError2["InvalidCharacter"] = 6] = "InvalidCharacter";
})(ScanError || (ScanError = {}));
var SyntaxKind;
(function(SyntaxKind2) {
  SyntaxKind2[SyntaxKind2["OpenBraceToken"] = 1] = "OpenBraceToken";
  SyntaxKind2[SyntaxKind2["CloseBraceToken"] = 2] = "CloseBraceToken";
  SyntaxKind2[SyntaxKind2["OpenBracketToken"] = 3] = "OpenBracketToken";
  SyntaxKind2[SyntaxKind2["CloseBracketToken"] = 4] = "CloseBracketToken";
  SyntaxKind2[SyntaxKind2["CommaToken"] = 5] = "CommaToken";
  SyntaxKind2[SyntaxKind2["ColonToken"] = 6] = "ColonToken";
  SyntaxKind2[SyntaxKind2["NullKeyword"] = 7] = "NullKeyword";
  SyntaxKind2[SyntaxKind2["TrueKeyword"] = 8] = "TrueKeyword";
  SyntaxKind2[SyntaxKind2["FalseKeyword"] = 9] = "FalseKeyword";
  SyntaxKind2[SyntaxKind2["StringLiteral"] = 10] = "StringLiteral";
  SyntaxKind2[SyntaxKind2["NumericLiteral"] = 11] = "NumericLiteral";
  SyntaxKind2[SyntaxKind2["LineCommentTrivia"] = 12] = "LineCommentTrivia";
  SyntaxKind2[SyntaxKind2["BlockCommentTrivia"] = 13] = "BlockCommentTrivia";
  SyntaxKind2[SyntaxKind2["LineBreakTrivia"] = 14] = "LineBreakTrivia";
  SyntaxKind2[SyntaxKind2["Trivia"] = 15] = "Trivia";
  SyntaxKind2[SyntaxKind2["Unknown"] = 16] = "Unknown";
  SyntaxKind2[SyntaxKind2["EOF"] = 17] = "EOF";
})(SyntaxKind || (SyntaxKind = {}));
var parse3 = parse2;
var ParseErrorCode;
(function(ParseErrorCode2) {
  ParseErrorCode2[ParseErrorCode2["InvalidSymbol"] = 1] = "InvalidSymbol";
  ParseErrorCode2[ParseErrorCode2["InvalidNumberFormat"] = 2] = "InvalidNumberFormat";
  ParseErrorCode2[ParseErrorCode2["PropertyNameExpected"] = 3] = "PropertyNameExpected";
  ParseErrorCode2[ParseErrorCode2["ValueExpected"] = 4] = "ValueExpected";
  ParseErrorCode2[ParseErrorCode2["ColonExpected"] = 5] = "ColonExpected";
  ParseErrorCode2[ParseErrorCode2["CommaExpected"] = 6] = "CommaExpected";
  ParseErrorCode2[ParseErrorCode2["CloseBraceExpected"] = 7] = "CloseBraceExpected";
  ParseErrorCode2[ParseErrorCode2["CloseBracketExpected"] = 8] = "CloseBracketExpected";
  ParseErrorCode2[ParseErrorCode2["EndOfFileExpected"] = 9] = "EndOfFileExpected";
  ParseErrorCode2[ParseErrorCode2["InvalidCommentToken"] = 10] = "InvalidCommentToken";
  ParseErrorCode2[ParseErrorCode2["UnexpectedEndOfComment"] = 11] = "UnexpectedEndOfComment";
  ParseErrorCode2[ParseErrorCode2["UnexpectedEndOfString"] = 12] = "UnexpectedEndOfString";
  ParseErrorCode2[ParseErrorCode2["UnexpectedEndOfNumber"] = 13] = "UnexpectedEndOfNumber";
  ParseErrorCode2[ParseErrorCode2["InvalidUnicode"] = 14] = "InvalidUnicode";
  ParseErrorCode2[ParseErrorCode2["InvalidEscapeCharacter"] = 15] = "InvalidEscapeCharacter";
  ParseErrorCode2[ParseErrorCode2["InvalidCharacter"] = 16] = "InvalidCharacter";
})(ParseErrorCode || (ParseErrorCode = {}));

// node_modules/smol-toml/dist/error.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function getLineColFromPtr(string2, ptr) {
  let lines = string2.slice(0, ptr).split(/\r?\n/);
  return [lines.length, lines.pop().length + 1];
}
function makeCodeBlock(string2, line, column) {
  let lines = string2.split(/\r?\n/);
  let codeblock = "";
  let numberLen = (Math.log10(line + 1) | 0) + 1;
  for (let i = line - 1; i <= line + 1; i++) {
    let l = lines[i - 1];
    if (!l)
      continue;
    codeblock += i.toString().padEnd(numberLen, " ");
    codeblock += ":  ";
    codeblock += l;
    codeblock += "\n";
    if (i === line) {
      codeblock += " ".repeat(numberLen + column + 2);
      codeblock += "^\n";
    }
  }
  return codeblock;
}
var TomlError = class _TomlError extends Error {
  line;
  column;
  codeblock;
  constructor(message, options) {
    const [line, column] = getLineColFromPtr(options.toml, options.ptr);
    const codeblock = makeCodeBlock(options.toml, line, column);
    super(`Invalid TOML document: ${message}

${codeblock}`, options);
    this.line = line;
    this.column = column;
    this.codeblock = codeblock;
  }
  /** @internal */
  static x(message, ctx, ptr) {
    throw new _TomlError(message, { toml: ctx.s, ptr: ptr ?? ctx.p });
  }
};

// node_modules/smol-toml/dist/primitive.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function parseString(ctx) {
  let startPtr = ctx.p;
  let c = ctx.s.charCodeAt(ctx.p++);
  let first = c;
  let isLiteral = c === 39;
  let isMultiline = c === ctx.s.charCodeAt(ctx.p) && c === ctx.s.charCodeAt(ctx.p + 1);
  if (isMultiline) {
    if ((c = ctx.s.charCodeAt(ctx.p += 2)) === 10)
      ctx.p++;
    else if (c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10)
      ctx.p += 2;
  }
  let parsed = "";
  let sliceStart = ctx.p;
  let state = 0;
  for (; ctx.p < ctx.s.length; ctx.p++) {
    c = ctx.s.charCodeAt(ctx.p);
    if (isMultiline && (c === 10 || c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10)) {
      state = state && 3;
    } else if (c < 32 && c !== 9 || c === 127) {
      TomlError.x("control characters are not allowed in strings", ctx);
    } else if ((!state || state === 3) && c === first && (!isMultiline || ctx.s.charCodeAt(ctx.p + 1) === first && ctx.s.charCodeAt(ctx.p + 2) === first)) {
      if (isMultiline) {
        if (ctx.s.charCodeAt(ctx.p + 3) === first)
          ctx.p++;
        if (ctx.s.charCodeAt(ctx.p + 3) === first)
          ctx.p++;
      }
      if (!state) {
        let s = ctx.s.slice(sliceStart, ctx.p);
        parsed = parsed ? parsed + s : s;
      }
      ctx.p += isMultiline ? 3 : 1;
      return parsed;
    } else if (!state) {
      if (!isLiteral && c === 92) {
        parsed += ctx.s.slice(sliceStart, sliceStart = ctx.p);
        state = 1;
      }
    } else if (state === 1) {
      if (c === 120 || c === 117 || c === 85) {
        let errPtr = ctx.p++ - 1;
        let value = 0;
        let len = c === 120 ? 2 : c === 117 ? 4 : 8;
        for (let j2 = 0; j2 < len; j2++, ctx.p++) {
          let hex2 = ctx.s.charCodeAt(ctx.p);
          let digit = (
            /* 0-9 */
            hex2 >= 48 && hex2 <= 57 ? hex2 - 48 : (
              /* A-F */
              hex2 >= 65 && hex2 <= 70 ? hex2 - 65 + 10 : (
                /* a-f */
                hex2 >= 97 && hex2 <= 102 ? hex2 - 97 + 10 : -1
              )
            )
          );
          if (digit < 0)
            TomlError.x("invalid non-hex character in unicode escape", ctx);
          value = value << 4 | digit;
        }
        if (value < 0 || value > 1114111 || value >= 55296 && value <= 57343) {
          TomlError.x("invalid unicode escape", ctx, errPtr);
        }
        parsed += String.fromCodePoint(value);
        sliceStart = ctx.p--;
        state = 0;
      } else if (isMultiline && (c === 32 || c === 9)) {
        state = 2;
      } else {
        if (c === 98)
          parsed += "\b";
        else if (c === 116)
          parsed += "	";
        else if (c === 110)
          parsed += "\n";
        else if (c === 102)
          parsed += "\f";
        else if (c === 114)
          parsed += "\r";
        else if (c === 101)
          parsed += "\x1B";
        else if (c === 34)
          parsed += '"';
        else if (c === 92)
          parsed += "\\";
        else
          TomlError.x("unrecognised escape sequence", ctx);
        sliceStart = ctx.p + 1;
        state = 0;
      }
    } else if (c !== 32 && c !== 9) {
      if (state === 2)
        TomlError.x("invalid escape: only line-ending whitespace may be escaped", ctx, sliceStart);
      state = !isLiteral && c === 92 ? 1 : 0;
      sliceStart = ctx.p;
    }
  }
  TomlError.x("unfinished string", ctx, startPtr);
}

// node_modules/smol-toml/dist/date.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
var DATE_TIME_RE = /^(\d{4}-\d{2}-\d{2})?[Tt ]?(?:(\d{2}):\d{2}(?::\d{2}(?:\.\d+)?)?)?(Z|z|[-+]\d{2}:\d{2})?$/i;
var TomlDate = class _TomlDate extends Date {
  #hasDate = false;
  #hasTime = false;
  #offset = null;
  constructor(date, fasttype, unsafeDelim) {
    let hasDate = true;
    let hasTime = true;
    let offset = "Z";
    let c;
    if (typeof date === "string") {
      if (fasttype)
        prep: {
          if (fasttype < 3) {
            if (+date.slice(11, 13) > 23) {
              date = "";
              break prep;
            }
            if (fasttype === 2) {
              offset = null;
              date += "Z";
            } else if ((c = date.charCodeAt(date.length - 1)) !== 90 && c !== 122) {
              offset = date.slice(date.length - 6);
            }
            if (unsafeDelim)
              date = date.slice(0, 10) + "T" + date.slice(11);
          } else if (fasttype === 4) {
            date = +date.slice(0, 2) > 23 ? "" : `0000-01-01T${date}Z`;
          }
          hasDate = fasttype !== 4;
          hasTime = fasttype !== 3;
        }
      else {
        let match = date.match(DATE_TIME_RE);
        if (match) {
          if (!match[1]) {
            hasDate = false;
            date = `0000-01-01T${date}`;
          }
          hasTime = !!match[2];
          hasTime && date[10] === " " && (date = date.replace(" ", "T"));
          if (match[2] && +match[2] > 23) {
            date = "";
          } else {
            offset = match[3] || null;
            if (!offset && hasTime)
              date += "Z";
          }
        } else {
          date = "";
        }
      }
    }
    super(date);
    if (!isNaN(this.getTime())) {
      this.#hasDate = hasDate;
      this.#hasTime = hasTime;
      this.#offset = offset;
    }
  }
  isDateTime() {
    return this.#hasDate && this.#hasTime;
  }
  isLocal() {
    return !this.#hasDate || !this.#hasTime || !this.#offset;
  }
  isDate() {
    return this.#hasDate && !this.#hasTime;
  }
  isTime() {
    return this.#hasTime && !this.#hasDate;
  }
  isValid() {
    return this.#hasDate || this.#hasTime;
  }
  toISOString() {
    let iso = super.toISOString();
    if (this.isDate())
      return iso.slice(0, 10);
    if (this.isTime())
      return iso.slice(11, 23);
    if (this.#offset === null)
      return iso.slice(0, -1);
    if (this.#offset === "Z" || this.#offset === "z")
      return iso;
    let offset = +this.#offset.slice(1, 3) * 60 + +this.#offset.slice(4, 6);
    offset = this.#offset[0] === "-" ? offset : -offset;
    let offsetDate = new Date(this.getTime() - offset * 6e4);
    return offsetDate.toISOString().slice(0, -1) + this.#offset;
  }
  static wrapAsOffsetDateTime(jsDate, offset = "Z") {
    let date = new _TomlDate(jsDate);
    date.#offset = offset;
    return date;
  }
  static wrapAsLocalDateTime(jsDate) {
    let date = new _TomlDate(jsDate);
    date.#offset = null;
    return date;
  }
  static wrapAsLocalDate(jsDate) {
    let date = new _TomlDate(jsDate);
    date.#hasTime = false;
    date.#offset = null;
    return date;
  }
  static wrapAsLocalTime(jsDate) {
    let date = new _TomlDate(jsDate);
    date.#hasDate = false;
    date.#offset = null;
    return date;
  }
};

// node_modules/smol-toml/dist/extract.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function isDigit2(char, base = 10) {
  return base === 16 ? char > 47 && char < 58 || char > 64 && char < 71 || char > 96 && char < 103 : char > 47 && char < 48 + base;
}
function isEndOfValue(char, delim) {
  return char === 32 || char === 9 || char === 10 || char === 13 || // Structure end or next value delimiter
  delim && (char === delim || char === 44) || // Comment
  char === 35;
}
function extractValue(ctx, end) {
  let errPtr = ctx.p;
  let c = ctx.s.charCodeAt(ctx.p);
  if (c === 91 || c === 123) {
    ctx.d-- || TomlError.x("document contains excessively nested structures. aborting.", ctx);
    let value = c === 91 ? parseArray(ctx) : parseInlineTable(ctx);
    ctx.d++;
    return value;
  }
  if (c === 34 || c === 39) {
    return parseString(ctx);
  }
  if (c === 116) {
    if (ctx.s.charCodeAt(++ctx.p) !== 114 || ctx.s.charCodeAt(++ctx.p) !== 117 || ctx.s.charCodeAt(++ctx.p) !== 101)
      TomlError.x("invalid value", ctx, errPtr);
    return ctx.p++, true;
  }
  if (c === 102) {
    if (ctx.s.charCodeAt(++ctx.p) !== 97 || ctx.s.charCodeAt(++ctx.p) !== 108 || ctx.s.charCodeAt(++ctx.p) !== 115 || ctx.s.charCodeAt(++ctx.p) !== 101)
      TomlError.x("invalid value", ctx, errPtr);
    return ctx.p++, false;
  }
  if (c === 43 || c === 45) {
    return parseNumber(ctx, ctx.p, ctx.s.charCodeAt(++ctx.p), 44 - c, end);
  }
  if (ctx.s.charCodeAt(ctx.p + 4) === 45 && ctx.s.charCodeAt(ctx.p + 7) === 45) {
    return parseDate(ctx, c, end);
  }
  if (ctx.s.charCodeAt(ctx.p + 2) === 58) {
    return parseTime(ctx, c, end);
  }
  return parseNumber(ctx, ctx.p, c, 0, end);
}
function parseNumber(ctx, startPtr, startChr, sign, endChr) {
  let c = startChr;
  let state = 0;
  let hasUnderscores = false;
  if (c === 105) {
    if (ctx.s.charCodeAt(++ctx.p) !== 110 || ctx.s.charCodeAt(++ctx.p) !== 102)
      TomlError.x("invalid value", ctx, startPtr);
    return ctx.p++, (sign || 1) / 0;
  }
  if (c === 110) {
    if (ctx.s.charCodeAt(++ctx.p) !== 97 || ctx.s.charCodeAt(++ctx.p) !== 110)
      TomlError.x("invalid value", ctx, startPtr);
    return ctx.p++, NaN;
  }
  if (c === 48) {
    if (++ctx.p >= ctx.s.length || isEndOfValue(c = ctx.s.charCodeAt(ctx.p), endChr))
      return ctx.bi === true ? 0n : 0;
    if (!sign) {
      if (c === 120)
        return parseIntegerBaseN(ctx, startPtr, 16, endChr);
      else if (c === 98)
        return parseIntegerBaseN(ctx, startPtr, 2, endChr);
      else if (c === 111)
        return parseIntegerBaseN(ctx, startPtr, 8, endChr);
    }
    if (c === 46)
      state = 2;
    else if (c === 101 || c === 69)
      state = 4;
    else
      TomlError.x("illegal leading zero", ctx, startPtr);
  } else if (!isDigit2(c))
    TomlError.x("invalid value", ctx, startPtr);
  while (++ctx.p < ctx.s.length && (c = ctx.s.charCodeAt(ctx.p), !isEndOfValue(c, endChr))) {
    if (!state)
      state = 1;
    if (c === 95) {
      if (!(state & 1))
        TomlError.x("illegal underscore", ctx);
      state += 11;
      hasUnderscores = true;
    } else if (state === 1 && c === 46)
      state = 2;
    else if ((state === 1 || state === 3) && (c === 101 || c === 69))
      state = 4;
    else if (state === 4 && (c === 43 || c === 45)) {
      state = 6;
    } else if (!isDigit2(c))
      TomlError.x(`illegal character in numeric literal`, ctx);
    else if (state > 9)
      state -= 11;
    else if (!(state & 1))
      state++;
  }
  if (!state) {
    let val = (startChr - 48) * (sign || 1);
    return ctx.bi === true ? BigInt(val) : val;
  }
  if (!(state & 1))
    TomlError.x("unfinished numeric value", ctx, startPtr);
  let str = ctx.s.slice(startPtr, ctx.p);
  if (hasUnderscores)
    str = str.replaceAll("_", "");
  return state > 1 ? parseFloat(str) : parseInteger(ctx, str, 10, startPtr);
}
function parseIntegerBaseN(ctx, startPtr, base, endChr) {
  let c, underscore = 1;
  while (++ctx.p < ctx.s.length && (c = ctx.s.charCodeAt(ctx.p), !isEndOfValue(c, endChr))) {
    if (c === 95) {
      if (underscore & 1)
        TomlError.x("illegal underscore", ctx);
      underscore = 3;
    } else if (!isDigit2(c, base))
      TomlError.x(`illegal character in numeric literal`, ctx);
    else if (underscore & 1)
      underscore--;
  }
  if (underscore & 1)
    TomlError.x("unfinished numeric value", ctx);
  let str = ctx.s.slice(startPtr + 2, ctx.p);
  if (underscore)
    str = str.replaceAll("_", "");
  return parseInteger(ctx, str, base, startPtr);
}
function parseInteger(ctx, str, base, startPtr) {
  if (ctx.bi !== true)
    int: {
      let val = parseInt(str, base);
      if (!Number.isSafeInteger(val)) {
        if (ctx.bi)
          break int;
        TomlError.x("integer value cannot be represented losslessly", ctx, startPtr);
      }
      return val;
    }
  return base === 10 ? BigInt(str) : BigInt((base === 2 ? "0b" : base === 8 ? "0o" : "0x") + str);
}
function parseDate(ctx, c, endChr) {
  let startPtr = ctx.p++, unsafeSeparator;
  if (!isDigit2(c) || !isDigit2(ctx.s.charCodeAt(ctx.p++)) || !isDigit2(ctx.s.charCodeAt(ctx.p++)) || !isDigit2(ctx.s.charCodeAt(ctx.p++))) {
    return parseNumber(ctx, ctx.p = startPtr, c, 0, endChr);
  }
  ctx.p += 5;
  if (!isDigit2(ctx.s.charCodeAt(ctx.p++)))
    TomlError.x("invalid date-time: date part is malformed", ctx, startPtr);
  if (ctx.p >= ctx.s.length || ((c = ctx.s.charCodeAt(ctx.p)) !== 32 || (unsafeSeparator = true, !isDigit2(ctx.s.charCodeAt(ctx.p + 1)))) && c !== 84 && c !== 116) {
    let t2 = ctx.s.slice(startPtr, ctx.p);
    return readDate(ctx, t2, 3, false, startPtr);
  }
  if (ctx.s.charCodeAt(ctx.p += 3) !== 58)
    TomlError.x("invalid date-time: time part is malformed", ctx, startPtr);
  if (ctx.s.charCodeAt(ctx.p += 3) === 58)
    ctx.p += 3;
  if (ctx.s.charCodeAt(ctx.p) === 46)
    while (isDigit2(ctx.s.charCodeAt(++ctx.p)))
      ;
  if (c = ctx.s.charCodeAt(ctx.p)) {
    if (c === 90 || c === 122) {
      let t2 = ctx.s.slice(startPtr, ++ctx.p);
      return readDate(ctx, t2, 1, unsafeSeparator, startPtr, "[+00:00]");
    }
    if (c === 43 || c === 45) {
      let t2 = ctx.s.slice(startPtr, ctx.p += 6);
      return readDate(ctx, t2, 1, unsafeSeparator, startPtr, !ctx.ld && "[" + ctx.s.slice(ctx.p - 6, ctx.p) + "]");
    }
  }
  let t = ctx.s.slice(startPtr, ctx.p);
  return readDate(ctx, t, 2, unsafeSeparator, startPtr);
}
function parseTime(ctx, c, endChr) {
  let start = ctx.p;
  if (!isDigit2(c) || !isDigit2(ctx.s.charCodeAt(++ctx.p))) {
    return parseNumber(ctx, --ctx.p, c, 0, endChr);
  }
  if (ctx.s.charCodeAt(ctx.p += 4) === 58)
    ctx.p += 3;
  if (ctx.s.charCodeAt(ctx.p) === 46)
    while (isDigit2(ctx.s.charCodeAt(++ctx.p)))
      ;
  let t = ctx.s.slice(start, ctx.p);
  return readDate(ctx, t, 4, false, start);
}
function readDate(ctx, str, type, unsafeDelim, errPtr, temporalSuffix) {
  if (ctx.ld) {
    let date = new TomlDate(str, type, unsafeDelim);
    if (!date.isValid())
      TomlError.x("invalid date", ctx, errPtr);
    return date;
  }
  try {
    if (temporalSuffix)
      str += temporalSuffix;
    switch (type) {
      case 1:
        return Temporal.ZonedDateTime.from(str);
      case 2:
        return Temporal.PlainDateTime.from(str);
      case 3:
        return Temporal.PlainDate.from(str);
      case 4:
        return Temporal.PlainTime.from(str);
    }
  } catch (e) {
    TomlError.x(e instanceof Error ? e.message : "" + e, ctx, errPtr);
  }
}

// node_modules/smol-toml/dist/util.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function skipComment(ctx) {
  for (; ctx.p < ctx.s.length; ctx.p++) {
    let c = ctx.s.charCodeAt(ctx.p);
    if (c === 10)
      break;
    if (c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10) {
      ctx.p++;
      break;
    }
    if (c < 32 && c !== 9 || c === 127) {
      TomlError.x("control characters are not allowed in comments", ctx);
    }
  }
}
function skipVoid(ctx, banNewLines, banComments) {
  let c;
  while (ctx.p < ctx.s.length) {
    while (ctx.p < ctx.s.length && ((c = ctx.s.charCodeAt(ctx.p)) === 32 || c === 9 || !banNewLines && (c === 10 || c === 13 && ctx.s.charCodeAt(ctx.p + 1) === 10)))
      ctx.p++;
    if (banComments || c !== 35)
      break;
    skipComment(ctx);
  }
}

// node_modules/smol-toml/dist/struct.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function parseKey(ctx, end = 61) {
  let startPtr;
  let state = 0;
  let parsed = [];
  let sliceStart;
  let c = ctx.s.charCodeAt(startPtr = ctx.p);
  do {
    if (c === end) {
      if (!state)
        TomlError.x("unexpected end of key", ctx);
      if (state === 1)
        parsed.push(ctx.s.slice(sliceStart, ctx.p));
      return ctx.p++, parsed;
    } else if (c === 46) {
      if (!state)
        TomlError.x("illegal empty bare key", ctx);
      if (state === 1)
        parsed.push(ctx.s.slice(sliceStart, ctx.p));
      state = 0;
    } else if (!state && (c === 34 || c === 39)) {
      if (c === ctx.s.charCodeAt(ctx.p + 1) && c === ctx.s.charCodeAt(ctx.p + 2))
        TomlError.x("illegal quoted key: multiline strings are not allowed", ctx);
      parsed.push(parseString(ctx));
      state = 2;
      ctx.p--;
    } else if (c === 32 || c === 9) {
      if (state === 1) {
        parsed.push(ctx.s.slice(sliceStart, ctx.p));
        state = 2;
      }
    } else if (state === 2 || c < 48 && c !== 45 || c > 57 && c < 65 || c > 90 && c < 97 && c !== 95 || c > 122) {
      TomlError.x("illegal character in key", ctx);
    } else if (!state) {
      state = 1;
      sliceStart = ctx.p;
    }
  } while (c = ctx.s.charCodeAt(++ctx.p));
  TomlError.x("incomplete key-value: cannot find end of key", ctx, startPtr);
}
function parseInlineTable(ctx) {
  let startPtr = ctx.p++;
  let res = /* @__PURE__ */ Object.create(null);
  let seen = /* @__PURE__ */ new Set();
  let c;
  while (ctx.p < ctx.s.length) {
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p)) === 125) {
      ctx.p++;
      return res;
    }
    let k;
    let t = res;
    let hasOwn = false;
    let errPtr = ctx.p;
    let key = parseKey(ctx);
    for (let i = 0; i < key.length; i++) {
      if (i)
        t = hasOwn ? t[k] : t[k] = /* @__PURE__ */ Object.create(null);
      k = key[i];
      if ((hasOwn = Object.hasOwn(t, k)) && (typeof t[k] !== "object" || seen.has(t[k]))) {
        TomlError.x("trying to redefine an already defined value", ctx, errPtr);
      }
      let unsafe = k === "__proto__";
      if (ctx.uk && (unsafe || k === "constructor")) {
        t = ctx.uk !== 1 && TomlError.x("document contains an unsafe property", ctx, errPtr);
        break;
      }
      if (!hasOwn && unsafe) {
        Object.defineProperty(t, k, { enumerable: true, configurable: true, writable: true });
      }
    }
    if (hasOwn) {
      TomlError.x("trying to redefine an already defined value", ctx, errPtr);
    }
    skipVoid(ctx, true, true);
    let value = extractValue(
      ctx,
      125
      /* } */
    );
    if (t && typeof (t[k] = value) === "object")
      seen.add(value);
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p++)) === 125) {
      return res;
    }
    if (c !== 44)
      TomlError.x("expected comma or end of structure", ctx, ctx.p - 1);
  }
  TomlError.x("unfinished table", ctx, startPtr);
}
function parseArray(ctx) {
  let startPtr = ctx.p++;
  let res = [];
  let c;
  while (ctx.p < ctx.s.length) {
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p)) === 93) {
      ctx.p++;
      return res;
    }
    res.push(extractValue(
      ctx,
      93
      /* ] */
    ));
    skipVoid(ctx);
    if ((c = ctx.s.charCodeAt(ctx.p++)) === 93) {
      return res;
    }
    if (c !== 44)
      TomlError.x("expected comma or end of structure", ctx, ctx.p - 1);
  }
  TomlError.x("unfinished array", ctx, startPtr);
}

// node_modules/smol-toml/dist/parse.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function peekTable(ctx, key, table, meta, type) {
  let t = table;
  let m = meta;
  let k;
  let hasOwn = false;
  let state;
  for (let i = 0; i < key.length; i++) {
    if (i) {
      t = hasOwn ? t[k] : t[k] = /* @__PURE__ */ Object.create(null);
      m = (state = m[k]).c;
      if (type === 0 && (state.t === 1 || state.t === 2)) {
        return null;
      }
      if (state.t === 2) {
        let l = t.length - 1;
        t = t[l];
        m = m[l].c;
      }
    }
    k = key[i];
    if ((hasOwn = Object.hasOwn(t, k)) && m[k]?.t === 0 && m[k]?.d) {
      return null;
    }
    if (!hasOwn) {
      let unsafe = k === "__proto__";
      if (ctx.uk && (unsafe || k === "constructor"))
        return false;
      if (unsafe) {
        Object.defineProperty(t, k, { enumerable: true, configurable: true, writable: true });
        Object.defineProperty(m, k, { enumerable: true, configurable: true, writable: true });
      }
      m[k] = {
        t: i < key.length - 1 && type === 2 ? 3 : type,
        d: false,
        i: 0,
        c: /* @__PURE__ */ Object.create(null)
      };
    }
  }
  state = m[k];
  if (state.t !== type && !(type === 1 && state.t === 3)) {
    return null;
  }
  if (type === 2) {
    if (!state.d) {
      state.d = true;
      t[k] = [];
    }
    t[k].push(t = /* @__PURE__ */ Object.create(null));
    state.c[state.i++] = state = { t: 1, d: false, i: 0, c: /* @__PURE__ */ Object.create(null) };
  }
  if (state.d) {
    return null;
  }
  state.d = true;
  if (type === 1) {
    t = hasOwn ? t[k] : t[k] = /* @__PURE__ */ Object.create(null);
  } else if (type === 0 && hasOwn) {
    return null;
  }
  return [k, t, state.c];
}
function validateTablePeek(ctx, peek, ptr) {
  if (peek === null || ctx.uk === 2)
    TomlError.x(peek === null ? "trying to redefine an already defined table or value" : "document contains an unsafe property", ctx, ptr);
}
function parse4(toml, options = {}) {
  let ctx = {
    s: toml,
    p: 0,
    d: options.maxDepth ?? 1e3,
    bi: options.integersAsBigInt ?? false,
    ld: options.useLegacyDate ?? true,
    uk: options.unsafeKeyBehaviour === "throw" ? 2 : options.unsafeKeyBehaviour === "drop" ? 1 : 0
  };
  let res = /* @__PURE__ */ Object.create(null);
  let meta = /* @__PURE__ */ Object.create(null);
  let tmp;
  let skipping = false;
  let tbl = res;
  let m = meta;
  if (toml.charCodeAt(0) === 65279)
    ctx.p++;
  skipVoid(ctx);
  while (ctx.p < toml.length) {
    if (toml.charCodeAt(ctx.p) === 91) {
      let isTableArray = toml.charCodeAt(++ctx.p) === 91;
      tmp = ctx.p += +isTableArray;
      skipping = false;
      let k = parseKey(
        ctx,
        93
        /* ] */
      );
      if (isTableArray) {
        if (toml.charCodeAt(ctx.p) !== 93) {
          TomlError.x("expected end of table array declaration", ctx);
        }
        ctx.p++;
      }
      let p = peekTable(
        ctx,
        k,
        res,
        meta,
        isTableArray ? 2 : 1
        /* Type.EXPLICIT */
      );
      if (!p) {
        validateTablePeek(ctx, p, tmp);
        skipping = true;
      } else {
        m = p[2];
        tbl = p[1];
      }
    } else {
      tmp = ctx.p;
      let k = parseKey(ctx);
      let p = peekTable(
        ctx,
        k,
        tbl,
        m,
        0
        /* Type.DOTTED */
      );
      if (!p && !skipping)
        validateTablePeek(ctx, p, tmp);
      skipVoid(ctx, true, true);
      let v = extractValue(ctx, void 0);
      if (p && !skipping)
        p[1][p[0]] = v;
    }
    skipVoid(ctx, true);
    if (ctx.p < toml.length && (tmp = toml.charCodeAt(ctx.p)) !== 10 && (tmp !== 13 || toml.charCodeAt(ctx.p + 1) !== 10)) {
      TomlError.x("each key-value declaration must be followed by an end-of-line", ctx);
    }
    skipVoid(ctx);
  }
  return res;
}

// node_modules/smol-toml/dist/stringify.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
var HAS_WELLFORMED = !!"".isWellFormed;

// node_modules/smol-toml/dist/index.js
/*!
 * Copyright (c) Squirrel Chat et al., All rights reserved.
 * SPDX-License-Identifier: BSD-3-Clause
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the
 *    documentation and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

// src/core/trust.ts
function readTrimmed(fs, path) {
  try {
    return fs.stat(path) === "file" ? new TextDecoder().decode(fs.readFile(path)).trim() || null : null;
  } catch {
    return null;
  }
}
function findCheckout(env, dir) {
  const { fs } = env;
  for (const root of ancestors(dir)) {
    const kind = fs.stat(join(root, ".git"));
    if (kind === "dir" && fs.stat(join(root, ".git/HEAD")) !== null) return { root, trustRoot: root };
    if (kind === "file") return { root, trustRoot: worktreeMain(env, root) };
  }
  return null;
}
function worktreeMain(env, root) {
  const { fs } = env;
  const native = (text) => env.platform === "win32" ? text.replaceAll("\\", "/") : text;
  const pointer = (path) => {
    const text = readTrimmed(fs, path);
    const target = text?.startsWith("gitdir:") ? text.slice("gitdir:".length).trim() : "";
    return target ? join(parent(path), native(target)) : null;
  };
  try {
    const gitDir = pointer(join(root, ".git"));
    if (!gitDir || fs.stat(gitDir) !== "dir") return null;
    const realGitDir = fs.realpath(gitDir);
    const worktrees = parent(realGitDir);
    const common = worktrees && basename(worktrees) === "worktrees" ? parent(worktrees) : null;
    const back = readTrimmed(fs, join(realGitDir, "gitdir"));
    const commonLink = readTrimmed(fs, join(realGitDir, "commondir"));
    if (!common || !back || !commonLink) return null;
    const registered = join(realGitDir, native(back));
    if (basename(registered) !== ".git") return null;
    if (fs.realpath(parent(registered)) !== fs.realpath(root)) return null;
    if (fs.realpath(join(realGitDir, native(commonLink))) !== common) return null;
    const main2 = join(gitDir, "../../..");
    const mainGit = join(main2, ".git");
    const mainGitDir = fs.stat(mainGit) === "dir" ? mainGit : pointer(mainGit);
    return mainGitDir && fs.realpath(mainGitDir) === common ? main2 : null;
  } catch {
    return null;
  }
}
function sameRepoWorktrees(env, root) {
  const real = (path) => {
    try {
      return env.fs.realpath(path);
    } catch {
      return null;
    }
  };
  let own;
  return (dir) => {
    if (env.fs.stat(join(dir, ".git")) !== "file") return false;
    const main2 = worktreeMain(env, dir);
    if (main2 === null) return false;
    if (own === void 0) {
      const trusted = findCheckout(env, root)?.trustRoot;
      own = trusted ? real(trusted) : null;
    }
    return own !== null && real(main2) === own;
  };
}
function trustKeys(env, dir) {
  const spell = (path) => env.platform === "win32" ? path.replaceAll("/", "\\").toLowerCase() : path;
  let real = dir;
  try {
    real = env.fs.realpath(dir);
  } catch {
  }
  return [.../* @__PURE__ */ new Set([spell(real), spell(dir)])];
}

// src/core/config.ts
function envFlag(env, vars) {
  if (!vars) return null;
  for (const entry of vars) {
    const chain = Array.isArray(entry) ? entry : [entry];
    const defined = chain.find((name) => env[name] !== void 0);
    if (defined === void 0) continue;
    const raw = env[defined];
    if (raw === "1" || raw.toLowerCase() === "true") return defined;
  }
  return null;
}
var isTable = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function parseFile(format2, text) {
  if (format2 === "toml") return parse4(text, { integersAsBigInt: "asNeeded" });
  const errors = [];
  const value = parse3(text.replace(/^\ufeff/, ""), errors, { allowTrailingComma: true });
  if (errors.length > 0 || !isTable(value)) throw new Error("not a JSON object");
  return value;
}
function coerce(value, fallback) {
  if (Array.isArray(fallback)) {
    return Array.isArray(value) && value.every((v) => typeof v === "string") ? value : void 0;
  }
  if (typeof fallback === "string") return typeof value === "string" ? value : void 0;
  const number = typeof value === "bigint" ? Number(value) : value;
  return typeof number === "number" && Number.isInteger(number) && number >= 0 ? number : void 0;
}
function valueAt(table, path) {
  let at2 = table;
  for (const key of path) {
    if (!isTable(at2) || !Object.hasOwn(at2, key)) return void 0;
    at2 = at2[key];
  }
  return at2;
}
function loadConfig(env, spec, scenario, configDir, checkout, display, trace) {
  const { fs } = env;
  const all = scenario.scope === "all";
  const notes = [];
  const ignored = (path, problem, note, effect) => {
    if (notes.includes(note)) return;
    notes.push(note);
    trace?.config.push({ path, problem, note, ...effect && { effect } });
  };
  const read = (file2, path, label2) => {
    if (fs.stat(path) !== "file") return null;
    try {
      return parseFile(file2.format, new TextDecoder().decode(fs.readFile(path)));
    } catch {
      ignored(label2, "could not be read", `${label2} could not be read, so its settings were ignored. ${spec.name} itself may refuse to start.`);
      return null;
    }
  };
  const userLayers = [];
  const userPaths = /* @__PURE__ */ new Set();
  const inProject = (file2) => file2.at === "walk" || file2.at === "ancestors" || file2.at === "launch-dir";
  for (const file2 of all ? spec.configFiles.filter((f) => !inProject(f)) : []) {
    if (envFlag(env.env, file2.disabledByEnv)) continue;
    for (const found of locate(env, file2, configDir)) {
      userPaths.add(found.path);
      const label2 = found.label ?? display(found.path);
      const table = read(file2, found.path, label2);
      if (table) userLayers.push({ label: label2, table });
    }
  }
  const trust = /* @__PURE__ */ new Map();
  for (const { table } of spec.trust ? userLayers : []) {
    const entries = table[spec.trust.table];
    if (!isTable(entries)) continue;
    for (const [key, entry] of Object.entries(entries)) {
      const level = isTable(entry) ? entry[spec.trust.key] : void 0;
      if (typeof level === "string") trust.set(key, level);
    }
  }
  const lookup = (key) => {
    if (trust.has(key) || env.platform !== "win32") return trust.get(key);
    const match = [...trust.keys()].sort(byCodeUnit).find((k) => k.toLowerCase() === key);
    return match === void 0 ? void 0 : trust.get(match);
  };
  const levelFor = (dirs) => {
    if (trust.size === 0) return void 0;
    for (const dir of dirs) {
      for (const key of dir ? trustKeys(env, dir) : []) {
        const level = lookup(key);
        if (level !== void 0) return level;
      }
    }
    return void 0;
  };
  const resolve = (layers, setting) => {
    const current = typeof setting.config === "string" ? [setting.config] : setting.config;
    const path = setting.olderConfig && layers.every(({ table }) => valueAt(table, current) === void 0) ? setting.olderConfig : current;
    const values = [];
    for (const { label: label2, table } of layers.toReversed()) {
      const raw = valueAt(table, path);
      if (raw === void 0) continue;
      const value = coerce(raw, setting.default);
      if (value !== void 0) {
        if (!setting.union) return value;
        values.unshift(value);
        continue;
      }
      const problem = `${path.join(".")} has the wrong type`;
      ignored(label2, problem, `${path.join(".")} in ${label2} has the wrong type and was ignored. ${spec.name} itself may refuse to start.`);
    }
    return values.length > 0 ? [...new Set(values.flat())] : setting.default;
  };
  const { stop } = spec.walk;
  const markers = stop.at === "marker" ? Array.isArray(stop.markers) ? stop.markers : resolve(userLayers, stop.markers) : [];
  const walk2 = ancestors(scenario.launchDir);
  const markerRoot = walk2.find((dir) => markers.some((m) => fs.stat(join(dir, m)) !== null)) ?? null;
  const usesDefault = markers.length === 1 && markers[0] === ".git";
  const configRoot = (usesDefault ? checkout?.root : markerRoot) ?? scenario.launchDir;
  const projectLayers = [];
  const visible2 = (dirs) => dirs.filter((dir) => all || !isOutside(relative(scenario.root, dir))).reverse();
  const walkDirs = visible2(walk2.slice(0, walk2.indexOf(configRoot) + 1));
  const ancestorDirs = visible2(walk2);
  for (const file2 of spec.configFiles.filter(inProject)) {
    if (file2.local && !all || envFlag(env.env, file2.disabledByEnv)) continue;
    const dirs = file2.at === "walk" ? walkDirs : file2.at === "ancestors" ? ancestorDirs : [scenario.launchDir];
    for (const dir of dirs) {
      for (const rel of pathsOf(file2, env)) {
        const path = join(dir, rel);
        if (userPaths.has(path) || fs.stat(path) !== "file") continue;
        const label2 = display(path);
        if (file2.needsTrust && !all) {
          notes.push(`${label2} was applied as if the project were trusted, because home files are not read in repo scope.`);
        } else if (file2.needsTrust && levelFor([dir, configRoot, checkout?.trustRoot]) !== spec.trust?.trusted) {
          notes.push(`${label2} was ignored because ${spec.name} does not trust this project yet.`);
          continue;
        }
        const table = read(file2, path, label2);
        if (table) projectLayers.push({ label: label2, table });
      }
    }
  }
  const sourceOf = (setting, entry) => {
    const path = typeof setting.config === "string" ? [setting.config] : setting.config;
    const holds = ({ table }) => {
      const value = valueAt(table, path);
      return Array.isArray(value) && value.includes(entry);
    };
    const project = projectLayers.findLast(holds);
    return { label: (project ?? userLayers.findLast(holds))?.label ?? "", fromUser: project === void 0 };
  };
  const reject = (setting, entry) => {
    const { label: label2 } = sourceOf(setting, entry);
    const name = typeof setting.config === "string" ? setting.config : setting.config.join(".");
    const short = JSON.stringify(entry.length > 60 ? `${entry.slice(0, 60)}...` : entry);
    ignored(label2, `the pattern ${short} in ${name} is too complex for honor`, `The pattern ${short} in ${name} in ${label2} is too complex for honor, so it was left out.`, "was left out");
  };
  return {
    sourceOf,
    reject,
    get: (setting) => resolve(setting.userOnly ? userLayers : [...userLayers, ...projectLayers], setting),
    untrusted: spec.trust !== void 0 && levelFor([scenario.launchDir, checkout?.trustRoot]) === spec.trust.untrusted,
    markerRoot,
    notes
  };
}
var pathsOf = (file2, env) => typeof file2.path === "string" ? [file2.path] : Array.isArray(file2.path) ? file2.path : [file2.path[env.platform]];
function locate(env, file2, configDir) {
  const out = [];
  for (const raw of pathsOf(file2, env)) {
    if (file2.at !== "system") {
      if (configDir) out.push({ path: join(configDir, raw) });
      continue;
    }
    let missing = false;
    const path = raw.replace(/%(\w+)%/g, (_2, name) => {
      const value = env.env[name];
      if (!value) missing = true;
      return (value ?? "").replaceAll("\\", "/");
    });
    if (!missing) out.push({ path: join("/", path), label: raw });
  }
  return out;
}

// src/core/candidates.ts
function findCandidates({ env, spec, config, home, unusedDir, within, display, realPath, trace }) {
  const { fs } = env;
  const { notes } = config;
  const cache = /* @__PURE__ */ new Map();
  const read = (slot, path) => {
    const known = cache.get(`${slot.id}
${path}`);
    if (known) return known;
    let bytes2 = null;
    try {
      bytes2 = fs.readFile(path);
    } catch {
    }
    const cleaned = bytes2 ? clean3(bytes2, slot.clean ?? {}) : NOTHING;
    if (cleaned.tooDeep) trace?.tooDeep.push(display(path));
    const file2 = {
      path,
      bytes: bytes2,
      cleaned,
      blank: bytes2 !== null && cleaned.blank,
      oversize: bytes2 !== null && spec.maxFileBytes !== void 0 && bytes2.length > spec.maxFileBytes.max,
      patterns: null
    };
    if (bytes2 && slot.patterns) {
      const { key, gate } = slot.patterns;
      const { fields } = readFrontmatter(decode(bytes2).replace(/^\ufeff/, ""));
      const value = Object.hasOwn(fields, key) ? fields[key] : void 0;
      if (!gate) {
        file2.patterns = patternsFrom(value);
      } else if (fields[gate.key] !== true) {
        file2.patterns = patternsFrom(value) ?? (patternEntries(value).length > 0 ? ["**"] : null);
        const described = typeof fields[gate.descriptionKey] === "string" && fields[gate.descriptionKey].trim() !== "";
        if (!file2.patterns) file2.hold = described ? "agent-decides" : "manual-only";
      }
    }
    if (bytes2 && slot.trigger) {
      const { key, values, textOnly } = slot.trigger;
      const { fields } = readFrontmatter(decode(bytes2).replace(/^\ufeff/, ""), slot.clean?.frontmatter === "own-lines");
      const value = fields[key];
      const known2 = typeof value === "string" && Object.hasOwn(values, value) && !textOnly.some((k) => typeof fields[k] === "object" && fields[k] !== null);
      const effect = known2 ? values[value] : "no-trigger";
      if (effect !== "always") file2.hold = effect;
    }
    cache.set(`${slot.id}
${path}`, file2);
    return file2;
  };
  const pick = (slot, names, dir) => {
    const picked = { winner: null, others: [], absent: [] };
    const seen = /* @__PURE__ */ new Map();
    const disabledFlag = envFlag(env.env, slot.disableNamesByEnv?.vars);
    const disabledNames = disabledFlag ? new Set(slot.disableNamesByEnv.names) : null;
    for (const name of names) {
      const asked = name.startsWith("~/") ? home ? join(home, name.slice(2)) : null : join(dir, name);
      if (asked === null || within(unusedDir, asked)) continue;
      const kind = fs.stat(asked);
      const path = kind === "file" ? spelled(fs, asked) : asked;
      if (kind === null && !picked.winner && !disabledNames?.has(name)) picked.absent.push(path);
      if (kind !== "file") continue;
      const same2 = seen.get(path.toLowerCase());
      if (same2 !== void 0 && same2 === realPath(path)) continue;
      seen.set(path.toLowerCase(), realPath(path));
      const file2 = read(slot, path);
      if (disabledNames?.has(name)) {
        picked.others.push({ file: file2, code: "disabled", params: { env: disabledFlag }, fact: slot.disableNamesByEnv.fact });
      } else if (file2.oversize && !picked.winner) {
        picked.others.push({ file: file2, code: "oversize" });
      } else if (picked.winner) {
        const code = !picked.winner.blank ? "overridden" : file2.blank ? "blank" : "blank-shadow";
        picked.others.push({ file: file2, code });
      } else if (slot.accept !== "exists" && !file2.bytes || slot.accept === "non-blank" && file2.blank) {
        picked.others.push({ file: file2, code: file2.bytes ? "blank" : "unreadable" });
      } else {
        picked.winner = file2;
      }
    }
    return picked;
  };
  const filesIn = (folder, { ending, flat, except }) => {
    const files = [];
    const absent = [];
    const visited = /* @__PURE__ */ new Set();
    const visit4 = (dir) => {
      const real = realPath(dir);
      if (visited.has(real)) return;
      visited.add(real);
      for (const { name } of list(dir).sort((a4, b) => byCodeUnit(a4.name, b.name))) {
        const path = join(dir, name);
        const kind2 = fs.stat(path);
        const endsRight = name.endsWith(ending) && !except?.includes(name);
        if (kind2 === "dir") {
          if (!flat) visit4(path);
        } else if (kind2 === "file" && endsRight) files.push(path);
        else if (kind2 === null && (endsRight || !flat && !name.includes("."))) absent.push(path);
      }
    };
    const kind = fs.stat(folder);
    if (kind === "dir") visit4(folder);
    else if (kind === null) absent.push(folder);
    return { files, absent };
  };
  const list = (dir, unlisted) => {
    try {
      return fs.readdir(dir);
    } catch {
      unlisted?.push(dir);
      notes.push(`${display(dir) || "."} could not be listed, so files below it were not checked.`);
      return [];
    }
  };
  const namesOf = new Map(
    [...spec.user, ...spec.slots].map((slot) => [slot, slotNames(env, slot, config.get, notes)])
  );
  const choose = (slot, dir) => {
    if (!slot.folder) return [pick(slot, namesOf.get(slot), dir)];
    const { path } = slot.folder;
    const base = path.startsWith("~/") ? home : dir;
    if (base === null) return [];
    const folder = join(base, path.replace(/^~\//, ""));
    if (within(unusedDir, folder)) return [];
    const { files, absent } = filesIn(folder, slot.folder);
    if (slot.folder.diskOrder && files.length > 1) {
      notes.push(`Files in ${display(folder)} load in the order the disk lists them, which honor cannot see. They are shown sorted by name, and the real order may differ.`);
    }
    return [...files.map((file2) => pick(slot, [relative(folder, file2)], folder)), { winner: null, others: [], absent }];
  };
  const pickNamed = (slot, dir) => pick(slot, namesOf.get(slot), dir);
  return { read, list, choose, pickNamed, namesOf: (slot) => namesOf.get(slot) };
}
function slotNames(env, slot, get, notes) {
  const names = [...slot.names];
  for (const name of slot.extraNames ? get(slot.extraNames) : []) {
    if (name === "" || names.includes(name)) continue;
    const invalid = name === "." || basename(name) !== name || name === ".." || name.includes("\0");
    if (invalid || env.platform === "win32" && /[\\:]/.test(name)) {
      notes.push(`${slot.extraNames.config} entry ${JSON.stringify(name)} is not a file name and is ignored.`);
    } else {
      names.push(name);
    }
  }
  return names;
}

// src/core/config-dir.ts
function absolutePath(env, spec, scenario, path) {
  const { configDir, configLabel } = findConfigDir(env, spec, scenario);
  if (configDir && path.startsWith(`${configLabel}/`)) return join(configDir, path.slice(configLabel.length + 1));
  if (env.home && scenario.scope === "all" && path.startsWith("~/")) return join(env.home, path.slice(2));
  return join(scenario.root, path);
}
function findConfigDir(env, spec, scenario) {
  const none = { configDir: null, configLabel: "" };
  if (scenario.scope === "repo") return none;
  const resolveEnv = (value) => {
    const path = env.platform === "win32" ? value.replaceAll("\\", "/") : value;
    return path.startsWith("~/") && env.home ? join(env.home, path.slice(2)) : join(path, ".");
  };
  const custom = spec.configDir.env ? env.env[spec.configDir.env] : void 0;
  if (custom) return { configDir: resolveEnv(custom), configLabel: `$${spec.configDir.env}` };
  if (spec.configDir.xdgSubdir && env.env.XDG_CONFIG_HOME) {
    return {
      configDir: join(resolveEnv(env.env.XDG_CONFIG_HOME), spec.configDir.xdgSubdir),
      configLabel: `$XDG_CONFIG_HOME/${spec.configDir.xdgSubdir}`
    };
  }
  if (!env.home) return none;
  return { configDir: join(env.home, spec.configDir.default.replace(/^~\//, "")), configLabel: spec.configDir.default };
}

// src/core/match.ts
var import_ignore = __toESM(require_ignore(), 1);

// src/core/glob.ts
var import_picomatch = __toESM(require_picomatch2(), 1);
var MAX_LENGTH = 65536;
var MAX_RUNS = 2;
var MAX_RUNS_SPECIAL = 3;
var MAX_ALTERNATIVES = 1e3;
var runs = (pattern) => pattern.match(/\*+/g)?.length ?? 0;
function globTest(pattern) {
  if (pattern.length > MAX_LENGTH) return null;
  const special = /[()[\]|]/.test(pattern);
  if (runs(pattern) > (special ? MAX_RUNS_SPECIAL : MAX_RUNS)) return linearTest(pattern);
  if (special && repeatsUnclearly(pattern)) return null;
  return (0, import_picomatch.default)(pattern, { dot: true, windows: false });
}
function repeatsUnclearly(pattern) {
  if (/[)\]]\+|\)\*|\([^()]*\+(?!\()/.test(pattern)) return true;
  return [...pattern.matchAll(/[+*]\(([^)]*)/g)].some(([, inside]) => {
    const options = inside.split("|");
    return /[^\w.\-|/ ]/.test(inside) || options.some((a4, i) => a4 === "" || options.some((b, j2) => i !== j2 && b.startsWith(a4)));
  });
}
function linearTest(pattern) {
  if (pattern === "**/*.*") return linearTest("**/*.?*");
  if (/[()[\]|\\"!]|\.\.|^\.\/|\{[^{}]*\{|\*{3}|\*\*\{|\}\*\*/.test(pattern)) return null;
  const all = alternatives(pattern);
  if (all === null) return null;
  const onlyBelow = /(?:(?:^|\/)\*|[^*/]\*+)(?:\/\*\*)+$/.test(pattern);
  const tests = all.map((one) => one.split("/").map((part) => isGlobstar(part) ? null : (name) => matchName(part, name)));
  return (path) => {
    const parts = path.split("/");
    return tests.some((wanted) => matchParts(wanted, parts, onlyBelow));
  };
}
function alternatives(pattern) {
  let out = [""];
  let at2 = 0;
  for (const { 0: whole, 1: inside, index } of pattern.matchAll(/\{([^{}]*)\}/g)) {
    const options = inside.split(",");
    if (options.length < 2 || out.length * options.length > MAX_ALTERNATIVES) return null;
    const before = pattern.slice(at2, index);
    if (/[{}]/.test(before)) return null;
    out = out.flatMap((start) => options.map((option) => start + before + option));
    at2 = index + whole.length;
  }
  const rest = pattern.slice(at2);
  return /[{}]/.test(rest) ? null : out.map((start) => start + rest);
}
var isGlobstar = (part) => /^\*{2,}$/.test(part);
function matchParts(wanted, parts, onlyBelow = false) {
  let [w2, p, star, from] = [0, 0, -1, 0];
  while (p < parts.length) {
    const test = wanted[w2];
    if (test === null) {
      star = w2++;
      from = p;
    } else if (test?.(parts[p])) {
      w2++;
      p++;
    } else if (star >= 0) {
      w2 = star + 1;
      p = ++from;
    } else {
      return false;
    }
  }
  if (onlyBelow && w2 > 0 && w2 < wanted.length && wanted[w2 - 1] !== null) return false;
  while (wanted[w2] === null) w2++;
  return w2 === wanted.length;
}
function matchName(wanted, name) {
  let [w2, n, star, from] = [0, 0, -1, 0];
  while (n < name.length) {
    if (wanted[w2] === "*") {
      star = w2++;
      from = n;
    } else if (w2 < wanted.length && (wanted[w2] === "?" || wanted[w2] === name[n])) {
      w2++;
      n++;
    } else if (star >= 0) {
      w2 = star + 1;
      n = ++from;
    } else {
      return false;
    }
  }
  while (wanted[w2] === "*") w2++;
  return w2 === wanted.length;
}

// src/core/match.ts
var MAX_GLOBSTARS = 2;
function gitignoreRules(patterns3, ignorecase = true) {
  const lines = typeof patterns3 === "string" ? patterns3.split(/\r?\n/) : patterns3;
  const slow = lines.some((line) => (line.match(/\*{2,}/g)?.length ?? 0) > MAX_GLOBSTARS);
  return slow ? linearGitignore(lines, ignorecase) : (0, import_ignore.default)({ ignorecase }).add(patterns3);
}
function linearGitignore(lines, ignorecase = true) {
  const rules3 = lines.flatMap((line) => ruleOf(line, ignorecase) ?? []).reverse();
  const known = /* @__PURE__ */ new Map();
  const test = (path) => {
    let answer = known.get(path);
    if (answer) return answer;
    const isFolder = path.endsWith("/");
    const parts = (isFolder ? path.slice(0, -1) : path).split("/");
    if (parts.length > 1) answer = test(`${parts.slice(0, -1).join("/")}/`);
    if (!answer?.ignored) {
      const rule = rules3.find(({ onlyFolders, wanted }) => (isFolder || !onlyFolders) && matchParts(wanted, parts));
      answer = { ignored: rule?.negative === false, unignored: rule?.negative === true };
    }
    known.set(path, answer);
    return answer;
  };
  return { test };
}
function ruleOf(line, ignorecase) {
  if (line.startsWith("#")) return null;
  const negative = line.startsWith("!");
  const body = withoutSpaces(line.slice(negative ? 1 : 0).replace(/\r?\n?$/, ""));
  if (body === "" || endsEscaped(body)) return null;
  const onlyFolders = body.endsWith("/");
  const names = (onlyFolders ? body.slice(0, -1) : body).split("/");
  if (names.length === 1) names.unshift("**");
  else if (names[0] === "") names.shift();
  const wanted = names.map((name) => /^\*{2,}$/.test(name) ? null : nameTest(name, ignorecase));
  if (wanted.at(-1) === null) wanted.push(() => true);
  return { negative, onlyFolders, wanted };
}
function nameTest(name, ignorecase) {
  if (name === "") return () => false;
  const rules3 = (0, import_ignore.default)({ ignorecase }).add(`/${name}/`);
  return (part) => rules3.ignores(`${part}/`);
}
function endsEscaped(text) {
  let slashes = 0;
  while (text[text.length - 1 - slashes] === "\\") slashes++;
  return slashes % 2 === 1;
}
function withoutSpaces(text) {
  let end = text.length;
  while (text[end - 1] === " ") end--;
  return text.slice(0, end < text.length && endsEscaped(text.slice(0, end)) ? end + 1 : end);
}
function patternTest(patterns3, { anchored = false, ignorecase = true } = {}) {
  const all = gitignoreRules(patterns3, ignorecase);
  if (!anchored) return (path) => all.test(path).ignored;
  const deep = gitignoreRules(patterns3.filter((p) => p.includes("/")).map((p) => p.replace(/^[^/!]+\/$/, "/$&")), ignorecase);
  return (path) => (path.includes("/") ? deep : all).test(path).ignored;
}

// src/core/file-index.ts
var SKIP_DIRS = /* @__PURE__ */ new Set([".git", "node_modules"]);
var share = (index, notInCheckout = () => false) => ({ index, globs: /* @__PURE__ */ new Map(), notInCheckout });
function gitignored(fs, root) {
  const rules3 = /* @__PURE__ */ new Map();
  const rulesIn = (dir) => {
    let found = rules3.get(dir);
    if (found === void 0) {
      found = null;
      const path = join(root, dir ? `${dir}/.gitignore` : ".gitignore");
      try {
        if (fs.readdir(join(root, dir)).some((e) => e.name === ".gitignore")) found = gitignoreRules(decode(fs.readFile(path)).replace(/^\ufeff/, ""));
      } catch {
      }
      rules3.set(dir, found);
    }
    return found;
  };
  const known = /* @__PURE__ */ new Map();
  const ignored = (dir, end) => {
    const answer = known.get(dir + end);
    if (answer !== void 0) return answer;
    const parts = dir.split("/");
    let out = parts.length > 1 && ignored(parts.slice(0, -1).join("/"), "/");
    for (let up = 0; !out && up < parts.length; up++) {
      const above = parts.slice(0, parts.length - 1 - up).join("/");
      const { ignored: yes, unignored: no } = rulesIn(above)?.test(`${parts.slice(parts.length - 1 - up).join("/")}${end}`) ?? { ignored: false, unignored: false };
      if (no) break;
      out = yes;
    }
    known.set(dir + end, out);
    return out;
  };
  const inside = (path) => path !== "" && path !== "." && !isOutside(path);
  return { folder: (dir) => inside(dir) && ignored(dir, "/"), file: (path) => inside(path) && ignored(path, "") };
}
function indexFiles(fs, root, skip = () => false, worktree = () => false) {
  const holders = /* @__PURE__ */ new Map();
  const index = { dirs: [], files: [], brokenLinks: [], holders, unlisted: [], worktrees: [] };
  const pending = [""];
  for (let dir = pending.pop(); dir !== void 0; dir = pending.pop()) {
    index.dirs.push(dir || ".");
    let entries;
    try {
      entries = fs.readdir(join(root, dir));
    } catch {
      index.unlisted.push(dir || ".");
      continue;
    }
    for (const { name, kind } of entries) {
      const path = dir ? `${dir}/${name}` : name;
      const lower = name.toLowerCase();
      const holding = holders.get(lower);
      if (!holding) holders.set(lower, [dir || "."]);
      else if (holding.at(-1) !== (dir || ".")) holding.push(dir || ".");
      if (kind === "dir") {
        if (SKIP_DIRS.has(name)) continue;
        if (worktree(path)) index.worktrees.push(path);
        else if (!skip(path)) pending.push(path);
      } else if (kind === "file") {
        index.files.push(path);
      } else if (kind === "link") {
        const target = fs.stat(join(root, path));
        if (target === null) index.brokenLinks.push(path);
        else if (target === "file") index.files.push(path);
      }
    }
  }
  for (const list of [index.dirs, index.files, index.brokenLinks, index.worktrees]) list.sort(byCodeUnit);
  return index;
}

// src/core/imports.ts
function followImports({ env, spec, scenario: { root, launchDir }, all, within, display, identity, follow: follow2, trace, shared: shared3 }, { read }, { reported, placed, ruledOut, drop, place }, byPattern) {
  const { fs } = env;
  const notInCheckout = (() => {
    if (all) return () => false;
    if (shared3) return shared3.notInCheckout;
    const { folder, file: file2 } = gitignored(fs, root);
    return folder(relative(root, launchDir)) ? () => false : file2;
  })();
  const waiting = [];
  const placeWithImports = (slot, file2, how) => {
    if (place(slot, file2, how)) placeImports(slot, file2, how, 1);
  };
  const placeImports = (slot, file2, how, hop) => {
    const rules3 = spec.imports;
    if (!rules3 || !slot.imports || !file2.bytes || ruledOut(slot, file2)) return;
    const refs = findImports(file2.cleaned.text, () => trace?.tooDeep.push(display(file2.path)));
    if (refs.length === 0) return;
    const lineOf = lineFinder(decode(file2.bytes), file2.cleaned.removed);
    const done = /* @__PURE__ */ new Set();
    const from = follow2(file2.path);
    for (const ref of refs) {
      const asked = resolveImport(from, ref.path);
      if (asked === null) continue;
      const found = fs.stat(asked);
      const leftOut = found !== "dir" && within(root, asked) && notInCheckout(relative(root, asked));
      const kind = leftOut ? null : found;
      const path = kind === "file" ? spelled(fs, asked) : asked;
      if (done.has(path)) continue;
      done.add(path);
      const importedFrom = { path: display(file2.path), line: lineOf(ref.offset), hop };
      if (kind === "file") trace?.imports.push({ from: importedFrom.path, to: display(path), line: importedFrom.line });
      const child = kind === "file" ? read(slot, path) : { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null };
      const skip = (code, params, fact) => {
        if (!placed.has(identity(path)) && !reported.has(path)) drop(slot, child, "import", code, params, [fact], importedFrom);
      };
      const ending = /[^/]\.([^./]*)$/.exec(path)?.[1].toLowerCase();
      const readable = ending === void 0 || rules3.endings.includes(ending);
      const foreign = !all && !within(root, path);
      if (kind !== "file") {
        const plausible = ending !== void 0 ? readable : /^(\.\.?\/|~\/|\/)/.test(ref.path);
        if (kind === null && plausible) skip(leftOut ? "gitignored" : "missing", {}, rules3.facts.missing);
      } else if (hop > rules3.maxHops) {
        skip("too-deep", { max: rules3.maxHops }, rules3.facts.tooDeep);
      } else if (!readable) {
        skip("file-type", { ending }, rules3.facts.fileType);
      } else if (!child.bytes) {
        skip("unreadable", {}, rules3.facts.load);
      } else if (child.oversize) {
        skip("oversize", { max: spec.maxFileBytes.max }, spec.maxFileBytes.fact);
      } else if (!child.blank || foreign) {
        const outside = how.scope !== "user" && !fromUser.has(file2.path) && !within(launchDir, path);
        const next = { ...how, scope: "import", code: "imported", params: {}, facts: [rules3.facts.load] };
        if (fromUser.has(file2.path) || how.scope === "user") fromUser.add(path);
        const arrive = (arrival) => {
          if (slot.patterns && child.patterns && arrival.base) {
            byPattern.push({ slot, file: child, scope: "import", base: arrival.base, importedFrom });
            if (!foreign) placeImports(slot, child, arrival, hop + 1);
            return;
          }
          if (place(slot, child, arrival, importedFrom) && !foreign) placeImports(slot, child, arrival, hop + 1);
        };
        if (!outside || how.code === "needs-approval") arrive(outside ? { ...next, code: "needs-approval", facts: how.facts } : next);
        else waiting.push(() => arrive({ ...next, status: "CONDITIONAL", code: "needs-approval", facts: [rules3.facts.approval] }));
      }
    }
  };
  const fromUser = /* @__PURE__ */ new Set();
  function resolveImport(from, path) {
    if (path.includes("\\")) return null;
    if (path.startsWith("~/")) return env.home && all ? join(env.home, path.slice(2)) : null;
    return join(parent(from), path);
  }
  const waitForApproval = (slot, file2, how) => {
    waiting.push(() => placeWithImports(slot, file2, how));
  };
  const placeWaiting = () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) next();
  };
  return { placeImports, placeWithImports, waitForApproval, placeWaiting, notInCheckout };
}

// src/core/links.ts
function follow(fs, tops, path) {
  const real = (at2) => {
    try {
      return fs.realpath(at2);
    } catch {
      return at2;
    }
  };
  const to = real(path);
  const known = tops.flatMap((top) => top === null ? [] : [{ top, realTop: real(top) }]);
  const above = known.find(({ top }) => !isOutside(relative(top, path)));
  const unlinked = above ? join(above.realTop, relative(above.top, path)) : join(real(parent(path) ?? path), basename(path));
  if (to.toLowerCase() === unlinked.toLowerCase()) return path;
  const holds = known.find(({ realTop }) => !isOutside(relative(realTop, to)));
  return holds ? join(holds.top, relative(holds.realTop, to)) : to;
}

// src/core/listed.ts
var import_picomatch2 = __toESM(require_picomatch2(), 1);
function placeListed({ env, spec, scenario: { root, launchDir }, config, all, home, configDir, within, realPath, identity, display, trace, shared: shared3 }, { read, list }, { conditional, reported, placed, drop, place }) {
  if (!spec.listedFiles) return;
  const { fs } = env;
  const { notes } = config;
  const up = ancestors(launchDir);
  const listed3 = spec.listedFiles;
  const listedSlot = { id: "config-listed", names: [], accept: "readable", loadsBlank: true, ...listed3.clean && { clean: listed3.clean }, fact: listed3.facts.load };
  const projectEnabled = !envFlag(env.env, listed3.projectDisabledByEnv);
  const projectRoot = config.markerRoot ?? launchDir;
  const globUpDirs = up.slice(0, up.indexOf(projectRoot) + 1).filter((dir) => all || within(root, dir));
  const matchGlob = (baseDir, pattern) => {
    if (!import_picomatch2.default.scan(pattern).isGlob) {
      const full = join(baseDir, pattern);
      return (all || within(root, full)) && fs.stat(full) === "file" ? [full] : [];
    }
    const parts = pattern.split("/");
    let split = 0;
    while (split < parts.length && !import_picomatch2.default.scan(parts[split]).isGlob) split++;
    const staticPrefix = parts.slice(0, split).join("/");
    const globPart = parts.slice(split).join("/");
    const searchRoot = staticPrefix ? join(baseDir, staticPrefix) : baseDir;
    const top = all || within(root, searchRoot) ? searchRoot : within(searchRoot, root) ? root : null;
    if (top === null || fs.stat(top) !== "dir") return [];
    if (/!\(/.test(globPart)) notes.push(`The pattern ${JSON.stringify(globPart)} uses !( ), which honor does not match exactly as the tool does.`);
    const ignoreCase = listed3.globIgnoresCaseOn?.includes(env.platform) === true;
    const key = `${searchRoot}
${globPart}
${ignoreCase}`;
    const known = shared3?.globs.get(key);
    if (known) {
      known.unlisted.forEach((dir) => list(dir));
      return [...known.files];
    }
    const fold = (text) => ignoreCase ? text.toLowerCase() : text;
    const matcher = globTest(fold(globPart.replace(/\[!/g, "[^")));
    if (!matcher) return null;
    const out = [];
    const unlisted = [];
    const visit4 = (dir) => {
      for (const entry of list(dir, unlisted).sort((a4, b) => byCodeUnit(a4.name, b.name))) {
        const full = join(dir, entry.name);
        if (entry.kind === "dir") {
          visit4(full);
        } else if (entry.kind === "file" || entry.kind === "link" && fs.stat(full) === "file") {
          if (matcher(fold(relative(searchRoot, full)))) out.push(full);
        }
      }
    };
    visit4(top);
    shared3?.globs.set(key, { files: [...out], unlisted });
    return out;
  };
  const matchAbsolute = (pattern) => {
    if (!import_picomatch2.default.scan(pattern).isGlob) return fs.stat(pattern) === "file" ? [pattern] : [];
    const rootMatch = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/.exec(pattern)[0];
    return matchGlob(rootMatch, pattern.slice(rootMatch.length));
  };
  const missing = (path, from) => {
    if (!all && !within(root, path)) return;
    if (placed.has(identity(path)) || reported.has(path)) return;
    const scope = !within(root, path) && (home && within(home, path) || configDir && within(configDir, path)) ? "user" : "project";
    trace?.listed.push({ ...from, path: display(path), found: false, facts: [listed3.facts.missing] });
    drop(listedSlot, { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null }, scope, "missing", {}, [listed3.facts.missing]);
  };
  for (const rawEntry of config.get(listed3.setting)) {
    if (/^https?:\/\//i.test(rawEntry) && URL.canParse(rawEntry)) {
      conditional.push({
        id: `${listedSlot.id}:${rawEntry}`,
        path: rawEntry,
        outsideRepo: true,
        scope: "project",
        status: "CONDITIONAL",
        when: null,
        order: null,
        reason: { code: "remote-url", kind: "conditional", params: {}, facts: [listed3.facts.remoteUrl] },
        file: sizeOf(0),
        loaded: sizeOf(0),
        segments: []
      });
      continue;
    }
    const entry = rawEntry.replaceAll("\\", "/");
    let expanded = entry;
    if (entry.startsWith("~/")) {
      if (!home) continue;
      expanded = join(home, entry.slice(2));
    }
    const isAbs = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/.test(expanded);
    const isGlob = import_picomatch2.default.scan(expanded).isGlob;
    const { label: label2, fromUser: byUser } = config.sourceOf(listed3.setting, rawEntry);
    const from = { entry: rawEntry, config: label2, fromUser: byUser };
    let matches = [];
    let tooComplex = false;
    const known = (found) => {
      if (!found) tooComplex = true;
      return found ?? [];
    };
    if (isAbs) {
      if (!all && !isGlob && !within(root, expanded)) continue;
      matches = known(matchAbsolute(expanded)).filter((p) => all || within(root, p));
      if (matches.length === 0 && !isGlob) missing(expanded, from);
    } else if (projectEnabled) {
      const seen = /* @__PURE__ */ new Set();
      for (const dir of globUpDirs) {
        for (const found of known(matchGlob(dir, expanded))) {
          if (all || within(root, found)) seen.add(found);
        }
      }
      matches = [...seen];
      if (matches.length === 0 && !isGlob) missing(join(launchDir, expanded), from);
    } else if (listed3.fallbackToConfigDir && configDir) {
      matches = known(matchGlob(configDir, expanded));
      if (matches.length === 0 && !isGlob) missing(join(configDir, expanded), from);
    }
    if (tooComplex) config.reject(listed3.setting, rawEntry);
    const leavesRepo = !all && (isAbs ? !within(root, join(expanded.replace(/[^/]*[*?[{(!+@].*$/, ""), ".")) : expanded.split("/").includes(".."));
    if (isGlob && !leavesRepo && !tooComplex) trace?.listed.push({ ...from, path: null, found: matches.length > 0, facts: [listed3.facts.glob] });
    for (const rawPath of matches.sort(byCodeUnit)) {
      const path = listed3.resolveRealPath ? realPath(rawPath) : rawPath;
      if (!all && !within(root, path)) continue;
      const file2 = read(listedSlot, path);
      const scope = !within(root, path) && (home && within(home, path) || configDir && within(configDir, path)) ? "user" : "project";
      if (file2.oversize && spec.maxFileBytes) {
        if (!placed.has(identity(path)) && !reported.has(path)) {
          drop(listedSlot, file2, scope, "oversize", { max: spec.maxFileBytes.max }, [spec.maxFileBytes.fact]);
        }
      } else if (!file2.bytes) {
        if (!placed.has(identity(path)) && !reported.has(path)) drop(listedSlot, file2, scope, "unreadable");
      } else {
        place(listedSlot, file2, {
          scope,
          status: "LOADED",
          when: "start",
          code: "config-listed",
          params: {},
          facts: [isGlob ? listed3.facts.glob : listed3.facts.load]
        });
      }
    }
  }
}

// src/core/placing.ts
var KINDS = {
  "user-file": "loaded",
  "on-walk": "loaded",
  "on-read": "loaded",
  "glob-match": "loaded",
  imported: "loaded",
  "config-listed": "loaded",
  "needs-launch-dir": "conditional",
  "agent-decides": "conditional",
  "manual-only": "conditional",
  "needs-target": "conditional",
  "needs-approval": "conditional",
  "remote-url": "conditional",
  overridden: "by-design",
  blank: "by-design",
  "not-on-launch-path": "by-design",
  untrusted: "by-design",
  disabled: "by-design",
  "other-file-present": "by-design",
  "glob-no-match": "by-design",
  excluded: "by-design",
  "already-loaded": "by-design",
  "same-text": "by-design",
  "main-checkout": "by-design",
  "file-type": "by-design",
  gitignored: "by-design",
  "linked-outside": "by-design",
  cut: "loss",
  "cut-on-read": "loss",
  "blank-shadow": "loss",
  "over-budget": "loss",
  oversize: "loss",
  unreadable: "loss",
  "no-trigger": "loss",
  "never-attached": "loss",
  "path-only": "loss",
  "outside-repo": "loss",
  "sibling-unreadable": "loss",
  missing: "loss",
  "too-deep": "loss"
};
function startPlacing({ scenario: { root }, spec, within, display, identity, follow: follow2 }, excluded) {
  const loaded = [];
  const conditional = [];
  const dropped = [];
  const reported = /* @__PURE__ */ new Set();
  const unit = (slot, file2, scope, status, when, reason2, extra = {}) => {
    const { segments: given, ...rest } = extra;
    const bytes2 = file2.bytes ?? new Uint8Array();
    const segments = given ?? segmentsOf(bytes2, [[bytes2.length, reason2.code === "over-budget" || reason2.code === "path-only" ? "cut" : "unloaded"]]);
    const path = display(file2.path);
    reported.add(file2.path);
    return {
      id: `${slot.id}:${path}`,
      path,
      outsideRepo: !within(root, file2.path),
      scope,
      status,
      when,
      order: null,
      reason: reason2,
      file: sizeOf(bytes2.length),
      loaded: sizeOf(segments.reduce((n, s) => s.fate === "loaded" ? n + s.end - s.start : n, 0)),
      segments,
      ...rest
    };
  };
  const drop = (slot, file2, scope, code, params = {}, facts = [slot.fact], importedFrom) => {
    const reason2 = { code, kind: KINDS[code], params, facts };
    dropped.push(unit(slot, file2, scope, "DROPPED", null, reason2, importedFrom ? { importedFrom } : {}));
  };
  const dropOthers = (slot, picked, scope) => {
    for (const { file: file2, code, params, fact } of picked.others) {
      if (reported.has(file2.path)) continue;
      if (code === "oversize") drop(slot, file2, scope, code, { max: spec.maxFileBytes.max }, [spec.maxFileBytes.fact]);
      else if (fact) drop(slot, file2, scope, code, params ?? {}, [fact]);
      else drop(slot, file2, scope, code, picked.winner ? { winner: display(picked.winner.path) } : {});
    }
  };
  const placed = /* @__PURE__ */ new Map();
  const ruledOut = (slot, file2) => excluded(file2.path) || slot.linkedOutside !== void 0 && excluded(follow2(file2.path));
  const texts = /* @__PURE__ */ new Map();
  const place = (slot, file2, how, importedFrom) => {
    const key = identity(file2.path);
    const earlier = placed.get(key);
    if (earlier !== void 0) {
      if (earlier !== file2.path && earlier.toLowerCase() !== file2.path.toLowerCase() && !reported.has(file2.path)) {
        drop(slot, file2, how.scope, "already-loaded", { winner: display(earlier) }, [spec.sameFileFact ?? slot.fact], importedFrom);
      }
      return false;
    }
    if (ruledOut(slot, file2)) {
      drop(slot, file2, how.scope, "excluded", {}, [spec.excludes.fact], importedFrom);
      return false;
    }
    if (slot.sameText) {
      const text = file2.cleaned.text.trim();
      const dir = parent(file2.path);
      const same2 = texts.get(text) ?? [];
      const twin = same2.find((other) => !isOutside(relative(other.dir, dir)));
      if (twin) {
        drop(slot, file2, how.scope, "same-text", { winner: display(twin.path) }, [slot.sameText.fact], importedFrom);
        return false;
      }
      texts.set(text, [...same2, { dir, path: file2.path }]);
    }
    placed.set(key, file2.path);
    const { bytes: bytes2, cleaned } = file2;
    if (how.status === "CONDITIONAL") {
      const reason3 = { code: how.code, kind: "conditional", params: how.params, facts: how.facts };
      const caveat = how.when === "on-read" ? mayBeCut(file2) : void 0;
      const segments = loadedSegments(bytes2, cleaned.removedBytes).map((s) => s.fate === "loaded" ? { ...s, fate: "unloaded" } : s);
      conditional.push(unit(slot, file2, how.scope, "CONDITIONAL", null, reason3, { segments, ...importedFrom && { importedFrom }, ...caveat && { caveat } }));
      return true;
    }
    const reason2 = { code: how.code, kind: "loaded", params: how.params, facts: how.facts };
    const own = slot.cutAt && cleaned.text.length * 3 > slot.cutAt.max ? cutAlone(file2, slot.cutAt.max) : null;
    const cut = how.when === "on-read" ? cutOnRead(file2) : null;
    if (own) {
      const lost = { code: "cut", kind: "loss", params: { max: own.truncation.max, usedBefore: 0 }, facts: [slot.cutAt.fact] };
      loaded.push(unit(slot, file2, how.scope, "TRUNCATED", how.when, lost, { ...own, ...importedFrom && { importedFrom } }));
    } else if (cut) {
      const lost = { code: "cut-on-read", kind: "loss", params: { max: cut.truncation.max }, facts: [spec.onReadLimit.fact] };
      loaded.push(unit(slot, file2, how.scope, "TRUNCATED", how.when, lost, { ...cut, ...importedFrom && { importedFrom } }));
    } else {
      const caveat = how.when === "on-read" ? mayBeCut(file2) : void 0;
      const trims = how.when === "start" && slot.clean?.trim === "at-start";
      const { removedBytes } = trims ? clean3(bytes2, { ...slot.clean, trim: "always" }) : cleaned;
      const segments = loadedSegments(bytes2, removedBytes);
      loaded.push(unit(slot, file2, how.scope, "LOADED", how.when, reason2, { segments, ...importedFrom && { importedFrom }, ...caveat && { caveat } }));
    }
    return true;
  };
  function mayBeCut(file2) {
    const limit = spec.onReadLimit;
    const { length } = file2.cleaned.text;
    return limit && length > limit.min ? { code: "may-be-cut", params: { chars: length, min: limit.min, max: limit.max }, facts: [limit.fact] } : void 0;
  }
  function cutOnRead(file2) {
    const limit = spec.onReadLimit;
    const { text } = file2.cleaned;
    if (!limit || text.length <= limit.max) return null;
    const newline = text.lastIndexOf("\n", limit.max - 1);
    const keep = new TextEncoder().encode(text.slice(0, newline < 0 ? limit.max : newline + 1)).length;
    return cutAfter(file2, keep, { limitId: "on-read", unit: "chars", max: limit.max });
  }
  function cutAlone(file2, max) {
    const text = new TextEncoder().encode(file2.cleaned.text);
    if (text.length <= max) return null;
    let keep = max;
    while (splitsCharacter(text, keep)) keep--;
    return cutAfter(file2, keep, { limitId: "per-file", unit: "bytes", max });
  }
  function cutAfter(file2, keep, limit) {
    const { removedBytes } = file2.cleaned;
    let left = keep;
    let cut = 0;
    for (const [start, end] of [...removedBytes, [file2.bytes.length, file2.bytes.length]]) {
      const take = Math.min(left, start - cut);
      cut += take;
      left -= take;
      if (left === 0) break;
      cut = end;
    }
    const segments = loadedSegments(file2.bytes, removedBytes, cut);
    const size = (fate) => segments.reduce((n, s) => s.fate === fate ? n + s.end - s.start : n, 0);
    return {
      segments,
      truncation: {
        ...limit,
        usedBefore: 0,
        keptBytes: size("loaded"),
        lostBytes: size("cut"),
        cutLine: lineAt(file2.bytes, cut),
        totalLines: lineCount(file2.bytes),
        splitsCharacter: false
      }
    };
  }
  return { loaded, conditional, dropped, reported, placed, ruledOut, unit, drop, dropOthers, place, cutAfter };
}

// src/core/compile.ts
var sum = (sizes2) => sizes2.reduce((a4, b) => ({ bytes: a4.bytes + b.bytes, estTokens: a4.estTokens + b.estTokens }), { bytes: 0, estTokens: 0 });
var emptyTrace = () => ({ imports: [], config: [], spent: [], absent: [], tooDeep: [], listed: [] });
function compile(env, spec, scenario, trace, shared3) {
  const { fs } = env;
  const { root, launchDir, target } = scenario;
  const all = scenario.scope === "all";
  const home = all ? env.home : null;
  const { configDir, configLabel } = findConfigDir(env, spec, scenario);
  const within = (dir, path) => {
    if (dir === null) return false;
    const top = dir.endsWith("/") ? dir : `${dir}/`;
    return path.startsWith(top) || `${path}/` === top;
  };
  const display = (path) => {
    if (configDir && within(configDir, path)) return `${configLabel}/${relative(configDir, path)}`;
    if (!within(root, path) && home && within(home, path)) return `~/${relative(home, path)}`;
    return relative(root, path);
  };
  const checkout = findCheckout(env, launchDir);
  const isWorktree = sameRepoWorktrees(env, root);
  const config = loadConfig(env, spec, scenario, configDir, checkout, display, trace);
  const { notes } = config;
  if (all && !configDir) notes.push(`No home directory is known, so user files for ${spec.name} were not checked.`);
  const { env: variable, default: usual, desktopApp } = spec.configDir;
  const usualDir = home && join(home, usual.replace(/^~\//, ""));
  const unusedDir = spec.configDir.unusedDefault && configDir !== usualDir ? usualDir : null;
  if (desktopApp && variable && configDir && env.env[variable] && configDir !== usualDir) {
    notes.push(`$${variable} is set here, so honor looked for user files there. If only your terminal sets it, ${desktopApp} may use ${usual} instead.`);
  }
  const realPath = (path) => {
    try {
      return fs.realpath(path);
    } catch {
      return path;
    }
  };
  const identity = (path) => spec.sameFile === "real-path" ? spelled(fs, realPath(path)) : path;
  const work = { env, spec, scenario, config, all, home, configDir, unusedDir, within, display, realPath, identity, follow: (path) => follow(fs, [root, home, configDir], path), trace, shared: shared3 };
  const candidates = findCandidates(work);
  const { choose, pickNamed, namesOf, list } = candidates;
  const asked = spec.mode && config.get(spec.mode.setting);
  const mode = asked === void 0 || spec.mode.values.includes(asked) ? asked : spec.mode.setting.default;
  const modeOf = (slot) => mode !== void 0 ? slot.modes?.[mode] ?? "on" : "on";
  const budgets = /* @__PURE__ */ new Map();
  for (const limit of spec.limits) budgets.set(limit, { max: config.get(limit.max), used: 0 });
  const limitOf = (slot) => spec.limits.find((l) => l.slots.includes(slot.id));
  const offReason = (slot) => {
    const flag = envFlag(env.env, slot.disabledByEnv?.vars);
    if (flag) return { code: "disabled", params: { env: flag }, fact: slot.disabledByEnv.fact };
    if (config.untrusted) return { code: "untrusted", fact: spec.trust.fact };
    if (modeOf(slot) === "off") return { code: "disabled", fact: spec.mode.fact };
    const limit = limitOf(slot);
    return limit?.zeroDisables && budgets.get(limit).max === 0 ? { code: "disabled", fact: limit.fact } : null;
  };
  const excluded = excludeTest();
  function excludeTest() {
    if (!spec.excludes) return () => false;
    const { setting } = spec.excludes;
    const tests = config.get(setting).filter(Boolean).flatMap((entry) => {
      const matches = globTest(entry.replaceAll("\\", "/"));
      if (!matches) config.reject(setting, entry);
      return matches ?? [];
    });
    return (path) => tests.some((matches) => matches(path));
  }
  const placing = startPlacing(work, excluded);
  const { loaded, conditional, dropped, reported, placed, drop, dropOthers, place } = placing;
  const byPattern = [];
  const { placeImports, placeWithImports, waitForApproval, placeWaiting, notInCheckout } = followImports(work, candidates, placing, byPattern);
  const block = [];
  const afterBlock = [];
  const held = (slot, file2, scope) => {
    if (slot.trigger) {
      const { load, neverAttached } = slot.trigger.facts;
      const code = file2.hold;
      if (code === "no-trigger" || code === "never-attached") drop(slot, file2, scope, code, {}, [code === "no-trigger" ? load : neverAttached]);
      else afterBlock.push(() => {
        place(slot, file2, { scope, status: "CONDITIONAL", when: "start", code, params: { trigger: slot.trigger.key }, facts: [load] });
      });
      return;
    }
    place(slot, file2, { scope, status: "CONDITIONAL", when: "start", code: file2.hold, params: {}, facts: [slot.patterns.gate.fact] });
  };
  const launchTarget = work.follow(launchDir);
  const leadsOutside = (slot, file2) => {
    if (!slot.linkedOutside || file2.blank) return null;
    const to = work.follow(file2.path);
    return to === file2.path || within(launchDir, to) || within(launchTarget, to) ? null : display(to);
  };
  const start = (slot, file2, scope, code, dir) => {
    const base = slot.patterns?.base === "launch-dir" ? launchDir : dir;
    const arrival = { scope, status: "LOADED", when: "start", code, params: {}, facts: [slot.fact], base };
    if (slot.insideRepo && scope !== "user" && !file2.blank) {
      const target2 = work.follow(file2.path);
      if (!within(work.follow(config.markerRoot ?? launchDir), target2)) {
        drop(slot, file2, scope, "linked-outside", { to: display(target2), because: "repo" }, [slot.insideRepo]);
        return;
      }
    }
    const to = leadsOutside(slot, file2);
    if (to !== null && file2.patterns) {
      drop(slot, file2, scope, "linked-outside", { to, because: "patterns" }, [slot.linkedOutside.never]);
    } else if (to !== null) {
      waitForApproval(slot, file2, { ...arrival, status: "CONDITIONAL", code: "needs-approval", params: { to }, facts: [slot.linkedOutside.approval] });
    } else if (file2.patterns) {
      byPattern.push({ slot, file: file2, scope, base: arrival.base });
      if (modeOf(slot) !== "on-read") placeImports(slot, file2, arrival, 1);
    } else if (file2.hold && !file2.blank) {
      held(slot, file2, scope);
    } else if (leftOutAsBlank(slot, file2)) {
      drop(slot, file2, scope, "blank");
    } else if (spec.block) {
      block.push({ slot, file: file2, scope, code });
    } else {
      placeWithImports(slot, file2, arrival);
    }
  };
  const userFiles = /* @__PURE__ */ new Set();
  if (configDir) {
    for (const slot of spec.user) {
      for (const picked of choose(slot, configDir)) {
        if (modeOf(slot) === "off" || modeOf(slot) === "on-read" && !picked.winner?.patterns) {
          dropAll(slot, picked, "user", "disabled", {}, spec.mode.fact);
          continue;
        }
        if (picked.winner) {
          userFiles.add(picked.winner.path);
          start(slot, picked.winner, "user", "user-file", configDir);
        }
        dropOthers(slot, picked, "user");
      }
    }
  }
  const userPatterns = byPattern.length;
  const up = ancestors(launchDir);
  const chain = (() => {
    const { stop } = spec.walk;
    if (stop.at === "filesystem-root") return stop.inclusive ? up : up.slice(0, -1);
    if (stop.homeIfInside && home && within(home, launchDir)) return up.slice(0, up.indexOf(home) + 1);
    return config.markerRoot === null ? [launchDir] : up.slice(0, up.indexOf(config.markerRoot) + 1);
  })();
  const visibleChain = chain.filter((dir) => all || within(root, dir));
  const walk2 = spec.walk.order === "nearest-first" ? visibleChain : visibleChain.reverse();
  const slots = spec.slots.filter((slot) => all || slot.scope !== "local");
  const scopeOf = (slot) => slot.scope ?? "project";
  const main2 = checkout?.trustRoot && checkout.trustRoot !== checkout.root && within(checkout.trustRoot, checkout.root) ? checkout.trustRoot : null;
  const inMainCheckout = (slot, dir, file2) => {
    if (!main2 || !slot.mainCheckout || !within(main2, dir) || within(checkout.root, dir)) return false;
    if (slot.mainCheckout.skip === "all") return true;
    const own = pickNamed(slot, checkout.root).winner;
    return dir === main2 && own !== null && basename(own.path) === basename(file2.path);
  };
  const hasContent = (slot, dir) => {
    if (offReason(slot)) return null;
    const usable = (file2) => file2 !== null && file2.bytes !== null && !file2.blank && !userFiles.has(file2.path) && !excluded(file2.path) && !inMainCheckout(slot, dir, file2);
    return choose(slot, dir).map((p) => p.winner).find(usable) ?? null;
  };
  const blocker = (slot, dirs) => {
    if (modeOf(slot) !== "fallback" || !slot.fallbackFor) return null;
    for (const dir of dirs) {
      for (const other of slots.filter((s) => slot.fallbackFor.slots.includes(s.id))) {
        const found = hasContent(other, dir);
        if (found) return found;
      }
    }
    return null;
  };
  function dropAll(slot, picked, scope, code, params, fact) {
    const files = [...picked.winner ? [picked.winner] : [], ...picked.others.map((o) => o.file)];
    for (const file2 of files) if (!reported.has(file2.path)) drop(slot, file2, scope, code, params, [fact]);
  }
  const consider = (slot, dir, scope, others, use, reads = false) => {
    if (slot.rootOnly && dir !== root) return;
    const off = offReason(slot);
    const other = off ? null : blocker(slot, others);
    for (const picked of choose(slot, dir)) {
      if (off) dropAll(slot, picked, scope, off.code, off.params ?? {}, off.fact);
      else if (modeOf(slot) === "on-read" && !reads && !picked.winner?.patterns) dropAll(slot, picked, scope, "disabled", {}, spec.mode.fact);
      else if (other) dropAll(slot, picked, scope, "other-file-present", { winner: display(other.path) }, slot.fallbackFor.fact);
      else {
        if (picked.winner && inMainCheckout(slot, dir, picked.winner)) drop(slot, picked.winner, scope, "main-checkout", {}, [slot.mainCheckout.fact]);
        else if (picked.winner) use(picked.winner);
        dropOthers(slot, picked, scope);
        trace?.absent.push(...picked.absent.filter((path) => !excluded(path)));
      }
    }
  };
  const sharing = /* @__PURE__ */ new Map();
  const keepsNearest = spec.walk.keepsDuplicate === "nearest";
  const userCount = loaded.length;
  for (const dir of keepsNearest ? walk2.toReversed() : walk2) {
    for (const slot of slots) {
      const limit = limitOf(slot);
      consider(slot, dir, scopeOf(slot), walk2, (file2) => {
        if (limit) sharing.set(limit, [...sharing.get(limit) ?? [], { slot, file: file2, scope: scopeOf(slot) }]);
        else if (!file2.bytes) drop(slot, file2, scopeOf(slot), "unreadable");
        else start(slot, file2, scopeOf(slot), "on-walk", dir);
      });
    }
  }
  if (keepsNearest) loaded.push(...loaded.splice(userCount).reverse());
  for (const [limit, files] of sharing) {
    spend(work, placing, limit, budgets.get(limit), files, (slot, file2, scope) => start(slot, file2, scope, "on-walk", parent(file2.path)));
  }
  const blockTokens = spec.block ? placeBlock(work, candidates, placing, block, notInCheckout) : 0;
  afterBlock.forEach((placeHeld) => placeHeld());
  placeListed(work, candidates, placing);
  const below = spec.belowLaunchDir;
  const further = target === void 0 ? directoriesBelow(launchDir).sort(byCodeUnit) : spec.walk.order === "nearest-first" ? directoriesToward(target) : directoriesToward(target).sort(byCodeUnit);
  const slotOrder = below.mode === "on-read" && below.slotOrder ? below.slotOrder : slots.map((s) => s.id);
  const later = [...slots].sort((a4, b) => slotOrder.indexOf(a4.id) - slotOrder.indexOf(b.id));
  for (const waitingFile of byPattern.splice(0, userPatterns)) matchPatterns(waitingFile);
  const explore = (dir, chosen) => {
    const reads = below.mode === "on-read" && within(launchDir, dir);
    const from = relative(root, dir) || ".";
    const nested = [];
    const onRead = {
      scope: "nested",
      status: target === void 0 ? "CONDITIONAL" : "LOADED",
      when: "on-read",
      code: "on-read",
      params: { dir: from },
      facts: [below.fact],
      base: dir
    };
    for (const slot of chosen) {
      const scope = "nested";
      consider(slot, dir, scope, reads ? [...walk2, dir] : walk2, (file2) => {
        if (reported.has(file2.path) || placed.has(identity(file2.path))) return;
        const misnamed = below.mode === "on-read" && below.exactNames !== void 0 && !slot.folder && !namesOf(slot).includes(basename(file2.path));
        const found = reads && !misnamed;
        const facts2 = misnamed ? [below.fact, below.exactNames.fact] : [below.fact];
        const to = found ? leadsOutside(slot, file2) : null;
        if (to !== null) {
          drop(slot, file2, scope, "linked-outside", { to, because: "nested" }, [slot.linkedOutside.never]);
        } else if (file2.patterns && found) {
          nested.push({ slot, file: file2, scope, base: dir });
          placeImports(slot, file2, onRead, 1);
        } else if (file2.hold && found && !file2.blank) {
          held(slot, file2, scope);
        } else if (file2.hold === "no-trigger" || file2.hold === "never-attached") {
          held(slot, file2, scope);
        } else if (leftOutAsBlank(slot, file2)) {
          drop(slot, file2, scope, "blank");
        } else if (!file2.bytes) {
          drop(slot, file2, scope, "unreadable");
        } else if (found) {
          placeWithImports(slot, file2, onRead);
        } else if (target === void 0) {
          place(slot, file2, { scope, status: "CONDITIONAL", when: "start", code: "needs-launch-dir", params: { launchDir: from }, facts: facts2 });
        } else {
          drop(slot, file2, scope, "not-on-launch-path", { launchDir: from }, facts2);
        }
      }, reads);
    }
    nested.forEach(matchPatterns);
  };
  for (const dir of further) explore(dir, later.filter((slot) => !slot.lastOnRead));
  byPattern.forEach(matchPatterns);
  for (const dir of further) explore(dir, later.filter((slot) => slot.lastOnRead));
  function reaches(patterns3, base, path, anchored, ignorecase = true) {
    const inside = within(launchDir, path) && within(base, path) && path !== base;
    return inside && patternTest(patterns3, { anchored, ignorecase })(relative(base, path));
  }
  function matchPatterns({ slot, file: file2, scope, base, importedFrom }) {
    const { fact, caseFact, anchored = false } = slot.patterns;
    const facts2 = target !== void 0 && reaches(file2.patterns, base, target, anchored) !== reaches(file2.patterns, base, target, anchored, false) ? [fact, caseFact] : [fact];
    const params = { patterns: file2.patterns.join(", ") };
    if (file2.blank) {
      drop(slot, file2, scope, "blank");
    } else if (target === void 0) {
      place(slot, file2, { scope, status: "CONDITIONAL", when: "on-read", code: "needs-target", params, facts: [fact] }, importedFrom);
    } else if (reaches(file2.patterns, base, target, anchored)) {
      place(slot, file2, { scope, status: "LOADED", when: "on-read", code: "glob-match", params, facts: facts2 }, importedFrom);
    } else {
      drop(slot, file2, scope, "glob-no-match", params, facts2, importedFrom);
    }
  }
  placeWaiting();
  function directoriesToward(path) {
    const start2 = fs.stat(path) === "dir" ? path : parent(path);
    return start2 === null ? [] : ancestors(start2).filter((dir) => within(root, dir) && !walk2.includes(dir));
  }
  function noteWorktrees(dirs) {
    if (dirs.length === 0) return;
    const named2 = dirs.map((dir) => relative(root, dir)).sort(byCodeUnit).join(", ");
    notes.push(`Skipped linked git worktrees (${named2}) \u2014 run honor inside one or pass --cwd.`);
  }
  function directoriesBelow(top) {
    const firsts = slots.filter((slot) => !slot.rootOnly).flatMap((slot) => slot.folder ? [slot.folder.path] : namesOf(slot)).map((path) => path.split("/")[0].toLowerCase());
    const wanted = new Set(firsts);
    const skipped = new Set((below.mode === "on-read" ? below.ignore ?? [] : []).map((path) => join(top, path)));
    if (shared3) {
      const { index } = shared3;
      const start2 = relative(root, top);
      const leftOut = [...skipped].map((path) => relative(root, path));
      const below2 = (dir, of) => of === "" || dir === of || dir.startsWith(`${of}/`);
      const reached = (dir) => dir === "." ? start2 === "" : below2(dir, start2) && !leftOut.some((path) => below2(dir, path));
      const found = (index.holders.get(".git") ?? []).filter((dir) => dir !== "." && reached(dir) && isWorktree(join(root, dir)));
      const worktrees2 = [.../* @__PURE__ */ new Set([...found, ...index.worktrees.filter(reached)])].filter((dir) => dir !== start2);
      const outermost = worktrees2.filter((dir) => !worktrees2.some((other) => other !== dir && below2(dir, other)));
      noteWorktrees(outermost.map((dir) => join(root, dir)));
      const inside = (dir) => reached(dir) && !outermost.some((path) => below2(dir, path));
      const absolute = (dirs) => dirs.filter(inside).map((dir) => join(root, dir));
      for (const dir of absolute(index.unlisted)) list(dir);
      return [...new Set(absolute([...wanted].flatMap((name) => index.holders.get(name) ?? [])))].filter((dir) => dir !== top);
    }
    const out = [];
    const worktrees = [];
    const pending = [top];
    for (let dir = pending.pop(); dir !== void 0; dir = pending.pop()) {
      const entries = list(dir);
      if (dir !== top && entries.some((e) => e.name === ".git" && e.kind !== "dir") && isWorktree(dir)) {
        worktrees.push(dir);
        continue;
      }
      if (dir !== top && entries.some((e) => wanted.has(e.name.toLowerCase()))) out.push(dir);
      for (const entry of entries) {
        if (entry.kind !== "dir" || SKIP_DIRS.has(entry.name)) continue;
        const path = join(dir, entry.name);
        if (!skipped.has(path)) pending.push(path);
      }
    }
    noteWorktrees(worktrees);
    return out;
  }
  const byPath = (a4, b) => byCodeUnit(a4.path, b.path);
  loaded.forEach((u, index) => {
    u.order = index;
  });
  const present = new Set([...loaded, ...conditional].map((u) => u.path));
  const units = [...loaded, ...conditional.sort(byPath), ...dropped.filter((u) => !present.has(u.path)).sort(byPath)];
  const facts = new Set(units.flatMap((u) => [...u.reason.facts, ...u.caveat?.facts ?? []]));
  const assumptions = [...facts].map((id) => spec.facts[id]?.assumption).filter((id) => id !== void 0);
  const loadedWhen = (when) => sum(loaded.filter((u) => u.when === when).map((u) => u.loaded));
  return {
    tool: { id: spec.id, name: spec.name, verifiedVersion: spec.verified.version },
    scenario: {
      launchDir: relative(root, launchDir) || ".",
      target: target === void 0 ? null : relative(root, target) || ".",
      scope: scenario.scope
    },
    units,
    budgets: [
      ...[...budgets].map(([limit, { max, used }]) => ({ id: limit.id, unit: "bytes", max, used })),
      ...spec.block ? [{ id: spec.block.budget.id, unit: "tokens", max: spec.block.budget.max, used: blockTokens }] : []
    ],
    totals: { always: loadedWhen("start"), onRead: loadedWhen("on-read"), conditional: sum(conditional.map((u) => u.file)) },
    notes: [...new Set(notes)].sort(byCodeUnit),
    notInspectable: spec.notInspectable,
    assumptions: [...new Set(assumptions)].sort(byCodeUnit)
  };
}

// src/core/why.ts
var NEWLINE3 = 10;
var encoder2 = new TextEncoder();
function why(env, scenario, compiled, query) {
  const pattern = new RegExp(query.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&"), "giu");
  const files = /* @__PURE__ */ new Map();
  for (const { spec, result } of compiled) {
    for (const unit of result.units) {
      if (unit.reason.code === "missing" || unit.reason.code === "remote-url") continue;
      const absolute = absolutePath(env, spec, scenario, unit.path);
      const file2 = files.get(absolute) ?? { path: unit.path, outsideRepo: unit.outsideRepo, units: /* @__PURE__ */ new Map() };
      file2.units.set(spec.id, unit);
      files.set(absolute, file2);
    }
  }
  const matches = [];
  for (const [absolute, file2] of files) {
    let bytes2;
    try {
      bytes2 = env.fs.readFile(absolute);
    } catch {
      continue;
    }
    let line = 0;
    for (let start = 0; start < bytes2.length; ) {
      const newline = bytes2.indexOf(NEWLINE3, start);
      const end = newline < 0 ? bytes2.length : newline;
      const raw = bytes2.subarray(start, end);
      const text = decode(raw);
      const found = [...text.matchAll(pattern)];
      line++;
      if (found.length > 0) {
        const exact = encoder2.encode(text).length === raw.length;
        const ranges = found.map((m) => {
          if (!exact) return [start, end];
          const from = start + encoder2.encode(text.slice(0, m.index)).length;
          return [from, from + encoder2.encode(m[0]).length];
        });
        matches.push({
          path: file2.path,
          outsideRepo: file2.outsideRepo,
          line,
          text,
          at: found[0].index,
          tools: compiled.map(({ spec }) => fateFor(spec.id, file2.units.get(spec.id), ranges))
        });
      }
      start = end + 1;
    }
  }
  matches.sort((a4, b) => byCodeUnit(a4.path, b.path) || a4.line - b.line);
  return { matches, filesSearched: files.size };
}
var RANK = { LOADED: 0, TRUNCATED: 1, CONDITIONAL: 2, DROPPED: 3 };
function fateFor(tool, unit, ranges) {
  if (!unit) return { tool, status: null };
  const fates = ranges.map((range) => fateOf(tool, unit, range));
  return fates.reduce((best, next) => RANK[next.status] < RANK[best.status] ? next : best);
}
function fateOf(tool, unit, [from, to]) {
  if (unit.status === "DROPPED") return { tool, status: "DROPPED", unit };
  const touched = unit.segments.filter((s) => s.start < to && from < s.end);
  const has = (fate) => touched.some((s) => s.fate === fate);
  const kept = has("loaded") || has("unloaded");
  if (!kept) return { tool, status: "DROPPED", lost: has("cut") ? "cut" : "removed", unit };
  if (has("cut")) return { tool, status: "TRUNCATED", lost: "cut", unit };
  if (has("stripped")) return { tool, status: "TRUNCATED", lost: "removed", unit };
  const mayBeCut = unit.caveat !== void 0 && to > unit.caveat.params.min;
  return { tool, status: unit.status === "CONDITIONAL" ? "CONDITIONAL" : "LOADED", unit, ...mayBeCut && { mayBeCut } };
}
function assumptionsIn(matches, compiled) {
  const out = /* @__PURE__ */ new Map();
  for (const { tools } of matches) {
    for (const { tool, unit, mayBeCut } of tools) {
      const { facts } = compiled.find((c) => c.spec.id === tool).spec;
      const used = [...unit?.reason.facts ?? [], ...mayBeCut ? unit.caveat.facts : []];
      for (const id of used) {
        const fact = facts[id];
        if (fact?.assumption) out.set(fact.assumption, fact.claim);
      }
    }
  }
  return [...out].map(([id, claim]) => ({ id, claim })).sort((a4, b) => byCodeUnit(a4.id, b.id));
}

// src/lint/engine.ts
var RANK2 = { error: 0, warning: 1, info: 2 };
var DIRS_SHOWN = 3;
function judge(finding) {
  const severity = finding.severity ?? RULES[finding.rule].severity;
  if (severity !== "error") return { severity };
  if (finding.facts.length === 0) return { severity: "warning", cappedBy: "no evidence" };
  const weak = finding.facts.find((f) => f.evidence !== "observed" && f.evidence !== "source");
  return weak ? { severity: "warning", cappedBy: weak.assumption ?? "docs" } : { severity };
}
function places(findings) {
  const dirs = [...new Set(findings.map((f) => f.launchDir))].sort(byCodeUnit);
  if (dirs.includes(".")) return null;
  return dirs.filter((dir) => !dirs.some((other) => dir.startsWith(`${other}/`)));
}
function started(dirs) {
  const hidden = dirs.length - DIRS_SHOWN;
  const names = hidden > 0 ? [...dirs.slice(0, DIRS_SHOWN), `${hidden} more folder${hidden === 1 ? "" : "s"}`] : dirs;
  const last = names.at(-1);
  return ` when started in ${names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${last}` : last}`;
}
function diagnose(findings, toolOrder) {
  const groups = /* @__PURE__ */ new Map();
  for (const finding of findings) {
    const key = JSON.stringify([finding.rule, finding.key ?? `${finding.path}:${finding.line}`, finding.message, finding.detail, finding.next]);
    const group = groups.get(key);
    if (group) group.push(finding);
    else groups.set(key, [finding]);
  }
  const out = [...groups.values()].map((group) => {
    const first = group[0];
    const judged = group.map((finding) => ({ finding, ...judge(finding) }));
    const severity = judged.map((j2) => j2.severity).reduce((a4, b) => RANK2[b] < RANK2[a4] ? b : a4);
    const deciding = judged.filter((j2) => j2.severity === severity);
    const [cappedBy] = deciding.flatMap((j2) => j2.cappedBy ?? []).sort(byCodeUnit);
    const dirs = places(group);
    const assumptions = new Set(deciding.flatMap((j2) => j2.finding.facts.flatMap((fact) => fact.assumption ?? [])));
    return {
      rule: first.rule,
      name: RULES[first.rule].name,
      severity,
      ...cappedBy !== void 0 && { cappedBy },
      assumptions: [...assumptions].sort(byCodeUnit),
      loss: group.some((f) => f.loss),
      tools: toolOrder.filter((id) => group.some((f) => f.tool === id)),
      path: first.path,
      line: first.line,
      ...dirs && { launchDirs: dirs },
      message: `${first.message}${dirs ? started(dirs) : ""}${first.detail ? ` (${first.detail})` : ""}`,
      next: first.next
    };
  });
  return out.sort((a4, b) => RANK2[a4.severity] - RANK2[b.severity] || byCodeUnit(a4.rule, b.rule) || byCodeUnit(a4.path, b.path) || (a4.line ?? 0) - (b.line ?? 0) || byCodeUnit(a4.message, b.message));
}

// src/lint/read.ts
var factsOf = (spec, ids) => ids.flatMap((id) => spec.facts[id] ?? []);
var onDisk = (repo, run2, path) => absolutePath(repo.env, run2.spec, run2.scenario, path);
function textAt(repo, absolute) {
  try {
    return decode(repo.env.fs.readFile(absolute)).replace(/^\ufeff/, "");
  } catch {
    return null;
  }
}
var inRepo = (repo, absolute) => !isOutside(relative(repo.root, absolute));
function linkAsText(repo, absolute) {
  const text = textAt(repo, absolute);
  if (text === null || text === "" || text.length > 1024 || /[\r\n]/.test(text)) return null;
  const target = join(parent(absolute), text);
  return target !== absolute && inRepo(repo, target) && repo.env.fs.stat(target) === "file" ? text : null;
}
var slotOf = (spec, unit) => [...spec.slots, ...spec.user].find((slot) => unit.id.startsWith(`${slot.id}:`));
var LONGEST_LINE = 1e3;
function aloneFinder(text) {
  let last = { line: 0, alone: false };
  return (line, offset) => {
    if (line === last.line) return last.alone;
    const start = text.lastIndexOf("\n", offset - 1) + 1;
    const end = text.indexOf("\n", offset);
    const whole = text.slice(start, end < 0 ? void 0 : end);
    const words = whole.length > LONGEST_LINE ? [] : whole.replace(/^[\s>]*(?:[-*+]|\d+[.)])?\s/, "").trim().replaceAll("\\ ", "_").split(/\s+/);
    last = { line, alone: words.length > 0 && words.every((word) => word.startsWith("@")) };
    return last.alone;
  };
}
var folderOf = (repo, absolute) => parent(follow(repo.env.fs, [repo.root, repo.scope === "all" ? repo.env.home : null], absolute));
function refsIn(repo, absolute) {
  const text = textAt(repo, absolute);
  if (text === null) return [];
  const body = frontmatterEnd(text);
  const home = repo.scope === "all" ? repo.env.home : null;
  const refs = findImports(text.slice(body));
  if (refs.length === 0) return [];
  const lineOf = lineFinder(text);
  const isAlone = aloneFinder(text);
  const folder = folderOf(repo, absolute);
  return refs.flatMap(({ path, offset }) => {
    const inHome = path.startsWith("~/");
    if (path.includes("\\") || inHome && home === null) return [];
    const to = inHome ? join(home, path.slice(2)) : join(folder, path);
    const line = lineOf(body + offset);
    return [{ written: `@${path}`, line, to: spelled(repo.env.fs, to), alone: isAlone(line, body + offset) }];
  });
}

// src/lint/imports.ts
var DOCUMENT2 = /\.(?:md|mdx|mdc|markdown|txt|rst|adoc|asciidoc)$/i;
function surelyPath(repo, from, written, alone) {
  const path = written.replace(/^@/, "");
  if (/^(?:\.\.?|~)\//.test(path) || DOCUMENT2.test(path)) return true;
  const slash = path.indexOf("/");
  return alone && slash > 0 && repo.env.fs.stat(join(folderOf(repo, from), path.slice(0, slash))) === "dir";
}
function imports(repo) {
  const known = /* @__PURE__ */ new Map();
  const refs = (absolute) => {
    const found2 = known.get(absolute) ?? refsIn(repo, absolute);
    known.set(absolute, found2);
    return found2;
  };
  const places2 = /* @__PURE__ */ new Map();
  const refAt = (absolute, line, to) => {
    let known2 = places2.get(absolute);
    if (!known2) {
      known2 = new Map(refs(absolute).toReversed().map((r) => [`${r.line}
${r.to}`, r]));
      places2.set(absolute, known2);
    }
    return known2.get(`${line}
${to}`);
  };
  const found = repo.runs.flatMap((run2) => run2.spec.imports ? run2.result.units.flatMap((unit) => forImport(repo, run2, unit, refAt)) : run2.result.units.flatMap((unit) => [...run2.spec.block ? forPasted(run2, unit) : [], ...notExpanded(repo, run2, unit, refs)]));
  return [...found, ...backslashes(repo), ...cycles(repo)];
}
function backslashes(repo) {
  const seen = /* @__PURE__ */ new Set();
  return repo.runs.flatMap((run2) => {
    if (!run2.spec.imports) return [];
    return run2.result.units.flatMap((unit) => {
      if (unit.status === "DROPPED" || !slotOf(run2.spec, unit)?.imports) return [];
      const absolute = onDisk(repo, run2, unit.path);
      const text = textAt(repo, absolute);
      if (text === null) return [];
      const body = frontmatterEnd(text);
      const lineOf = lineFinder(text);
      const rest = text.slice(body);
      return findImports(rest).flatMap(({ offset }) => {
        const path = /^@?((?:[^\s\\]|\\ )*\\(?! )\S*)/.exec(rest.slice(offset))?.[1];
        if (path === void 0) return [];
        const line = lineOf(body + offset);
        const key = `${run2.spec.id}:${unit.path}:${line}:${path}`;
        if (seen.has(key)) return [];
        seen.add(key);
        return [{
          rule: "HN201",
          tool: run2.spec.id,
          path: unit.path,
          line,
          key,
          launchDir: run2.launchDir,
          loss: true,
          severity: "warning",
          facts: factsOf(run2.spec, [run2.spec.imports.facts.load]),
          message: `@${path} is written with a backslash, so it is skipped silently`,
          next: `write it with forward slashes: @${path.replaceAll("\\", "/")}`
        }];
      });
    });
  });
}
function forImport(repo, run2, unit, refAt) {
  const { spec, launchDir, result } = run2;
  const { code, params } = unit.reason;
  if (!unit.importedFrom || !["missing", "gitignored", "too-deep", "file-type", "needs-approval"].includes(code)) return [];
  const { path, line } = unit.importedFrom;
  const target = onDisk(repo, run2, unit.path);
  const from = onDisk(repo, run2, path);
  const ref = refAt(from, line, target);
  const written = ref?.written ?? unit.path;
  const unsure = !surelyPath(repo, from, written, ref?.alone ?? true) && { severity: "info", next: "fix the path, or put it in backticks if it is not an import" };
  const base = { tool: spec.id, path, line, key: `${path}:${line}:${unit.path}`, launchDir, facts: factsOf(spec, unit.reason.facts) };
  if (unit.outsideRepo && (code === "needs-approval" || code === "missing" && repo.scope === "repo")) {
    return [{
      ...base,
      rule: "HN204",
      severity: "warning",
      message: `${written} is outside the repo: it waits for approval, and other machines may not have it`,
      next: "move the file into the repo",
      ...unsure
    }];
  }
  if (code === "gitignored") {
    return [{
      ...base,
      rule: "HN204",
      severity: "info",
      message: `${written} is left out by a .gitignore, so a fresh checkout does not have it`,
      next: "commit the file if everyone needs it, or import it from CLAUDE.local.md"
    }];
  }
  if (code === "missing") {
    if (unsure) return [{ ...base, ...unsure, rule: "HN201", message: `${written} does not exist, so nothing loads if it is meant as an import` }];
    return [{ ...base, rule: "HN201", loss: true, message: `${written} does not exist, and it is skipped silently`, next: "create the file or remove the import" }];
  }
  if (code === "file-type") {
    return [{
      ...base,
      rule: "HN205",
      ...DOCUMENT2.test(unit.path) && { severity: "warning", loss: true },
      message: `${written} ends in .${params.ending}, which ${spec.name} does not load as an import, so it stays literal text`,
      next: "import a text file instead, or remove the import",
      ...unsure
    }];
  }
  if (code === "too-deep") {
    return [{
      ...base,
      rule: "HN202",
      loss: true,
      message: `${written} is more than ${params.max} imports deep, so it is not loaded`,
      next: "import it from a file nearer the start"
    }];
  }
  const parentWaits = result.units.some((u) => u.path === path && u.reason.code === "needs-approval");
  return parentWaits ? [] : [{
    ...base,
    rule: "HN204",
    message: `${written} waits for approval`,
    next: `approve it once in ${spec.name}, or start at the repo root`
  }];
}
function forPasted({ spec, launchDir }, unit) {
  const { code, facts } = unit.reason;
  if (!unit.importedFrom) return [];
  const { path, line } = unit.importedFrom;
  const base = { tool: spec.id, path, line, key: `${path}:${line}:${unit.path}`, launchDir, facts: factsOf(spec, facts) };
  switch (code) {
    case "missing":
      return [{ ...base, rule: "HN201", loss: true, message: `${unit.path} does not exist, so the import stays text`, next: "create the file or remove the import" }];
    case "outside-repo":
      return [{
        ...base,
        rule: "HN201",
        loss: true,
        message: `${unit.path} ${unit.outsideRepo ? "is" : "links to a file"} outside the repo, and ${spec.name} imports nothing from there`,
        next: "move the file into the repo"
      }];
    case "gitignored":
      return [{
        ...base,
        rule: "HN204",
        severity: "info",
        message: `${unit.path} is left out by a .gitignore, so a fresh checkout does not have it`,
        next: "commit the file if everyone needs it"
      }];
    case "too-deep":
      return [{
        ...base,
        rule: "HN202",
        loss: true,
        message: `${unit.path} is imported by an imported file, and ${spec.name} follows only one import`,
        next: "import it from the file that loads first"
      }];
    default:
      return [];
  }
}
function notExpanded(repo, run2, unit, refs) {
  if (unit.status === "DROPPED" || unit.reason.code === "remote-url") return [];
  if (repo.specs.length > 1 && slotOf(run2.spec, unit)?.foreign) return [];
  const loads3 = new Set(run2.result.units.filter((u) => u.status === "LOADED" || u.status === "TRUNCATED").map((u) => onDisk(repo, run2, u.path)));
  return refs(onDisk(repo, run2, unit.path)).filter((ref) => inRepo(repo, ref.to) && repo.env.fs.stat(ref.to) === "file" && !loads3.has(ref.to) && !repo.shared.notInCheckout(relative(repo.root, ref.to))).map((ref) => ({
    rule: "HN205",
    tool: run2.spec.id,
    path: unit.path,
    line: ref.line,
    key: `${unit.path}:${ref.line}:${ref.written}`,
    launchDir: ".",
    facts: [],
    message: `${ref.written} stays literal text`,
    next: run2.spec.block ? `write @[${basename(ref.to)}](${ref.written.slice(1)}) for ${run2.spec.name}, or repeat what matters in this file` : "repeat what matters in this file"
  }));
}
function cycles(repo) {
  return repo.specs.flatMap((spec) => {
    const next = /* @__PURE__ */ new Map();
    for (const { trace } of repo.runs.filter((r) => r.spec === spec)) {
      for (const { from, to, line } of trace.imports) next.set(from, (next.get(from) ?? /* @__PURE__ */ new Map()).set(to, line));
    }
    const reach = (start) => {
      const seen = /* @__PURE__ */ new Set();
      const pending = [...next.get(start)?.keys() ?? []];
      for (let at2 = pending.pop(); at2 !== void 0; at2 = pending.pop()) {
        if (seen.has(at2)) continue;
        seen.add(at2);
        pending.push(...next.get(at2)?.keys() ?? []);
      }
      return seen;
    };
    const done = /* @__PURE__ */ new Set();
    const out = [];
    for (const path of [...next.keys()].sort(byCodeUnit)) {
      if (done.has(path)) continue;
      const from = reach(path);
      if (!from.has(path)) continue;
      const loop = [...from].filter((other) => reach(other).has(path)).sort(byCodeUnit);
      loop.forEach((p) => done.add(p));
      const line = [...next.get(path)].find(([to]) => loop.includes(to))[1];
      out.push({
        rule: "HN203",
        tool: spec.id,
        path,
        line,
        launchDir: ".",
        facts: [],
        message: loop.length === 1 ? "imports itself; it loads once" : `${loop.join(", ")} import each other; each loads once`,
        next: "remove one of the imports"
      });
    }
    return out;
  });
}

// src/views/style.ts
var CODES = {
  good: 32,
  warn: 33,
  bad: 31,
  info: 36,
  dim: 2,
  bold: 1,
  gray: 90
};
var SGR = /\u001b\[\d+m/g;
var SYMBOLIC = /^(?:~\/|\$|https?:\/\/)/;
var ABSOLUTE = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/;
var paint = (style, tone2, text) => style.colour ? `\x1B[${CODES[tone2]}m${text}\x1B[0m` : text;
var accentBold = (style, text) => style.colour ? `\x1B[1m\x1B[36m${text}\x1B[0m` : text;
var highlightMatch = (style, text, query) => {
  if (!style.colour || query === "") return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  let out = "";
  let from = 0;
  while (from < text.length) {
    const at2 = lowerText.indexOf(lowerQuery, from);
    if (at2 < 0) {
      out += paint(style, "gray", text.slice(from));
      break;
    }
    if (at2 > from) out += paint(style, "gray", text.slice(from, at2));
    out += `\x1B[1m\x1B[33m${text.slice(at2, at2 + query.length)}\x1B[0m`;
    from = at2 + query.length;
  }
  return out;
};
var visibleLength = (text) => text.replace(SGR, "").length;
var dot = (style) => style.ascii ? "-" : "\xB7";
var metaSep = (style) => style.ascii ? " - " : " \xB7 ";
var escape = (char) => [...Array(char.length).keys()].map((i) => `\\u${char.charCodeAt(i).toString(16).padStart(4, "0")}`).join("");
var safe = (style, text) => text.replace(style.ascii ? /[^\x20-\x7e]/gu : /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, escape);
var count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
var plural = (n, word) => `${count(n)} ${word}${n === 1 ? "" : "s"}`;
var bytes = (n) => `${count(n)} B`;
var tokens = (n) => `~${count(n)}`;
var assumptionLink = (id) => `https://github.com/nikitao13/honor/blob/main/ASSUMPTIONS.md#${id.toLowerCase()}`;
function displayPath(path, ctx) {
  if (!ctx?.cwd || SYMBOLIC.test(path)) return path;
  const cwd = ctx.cwd.replaceAll("\\", "/");
  const slashPath = path.replaceAll("\\", "/");
  if (ABSOLUTE.test(slashPath)) return relative(cwd, slashPath) || ".";
  if (!ctx.root) return slashPath;
  const root = ctx.root.replaceAll("\\", "/");
  if (root === cwd) return slashPath;
  return relative(cwd, join(root, slashPath)) || ".";
}
function splitDir(path) {
  const slash = path.lastIndexOf("/");
  return slash < 0 ? { dir: "", base: path } : { dir: path.slice(0, slash), base: path.slice(slash + 1) };
}
function middleTruncate(path, maxWidth, ascii = false) {
  if (!Number.isFinite(maxWidth) || path.length <= maxWidth) return path;
  const ellipsis = ascii ? "..." : "\u2026";
  if (maxWidth <= ellipsis.length) return ellipsis.slice(0, Math.max(0, maxWidth));
  const slash = path.lastIndexOf("/");
  if (slash < 0) {
    const keep2 = maxWidth - ellipsis.length;
    const left2 = Math.ceil(keep2 / 2);
    const right2 = keep2 - left2;
    return `${path.slice(0, left2)}${ellipsis}${right2 > 0 ? path.slice(path.length - right2) : ""}`;
  }
  const file2 = path.slice(slash + 1);
  const dir = path.slice(0, slash);
  const segments = dir.split("/");
  const leading = segments[0] === "" && segments.length > 1 ? `/${segments[1]}` : segments[0];
  const startIdx = segments[0] === "" && segments.length > 1 ? 2 : 1;
  const minimal = `${leading}/${ellipsis}/${file2}`;
  if (minimal.length <= maxWidth) {
    const tail = [];
    for (let i = segments.length - 1; i >= startIdx + 1; i--) {
      const next = [segments[i], ...tail];
      const candidate = `${leading}/${ellipsis}/${next.join("/")}/${file2}`;
      if (candidate.length <= maxWidth) tail.unshift(segments[i]);
      else break;
    }
    return tail.length > 0 ? `${leading}/${ellipsis}/${tail.join("/")}/${file2}` : minimal;
  }
  const short = `${ellipsis}/${file2}`;
  if (short.length <= maxWidth) return short;
  const keep = maxWidth - ellipsis.length;
  const left = Math.ceil(keep / 2);
  const right = keep - left;
  return `${file2.slice(0, left)}${ellipsis}${right > 0 ? file2.slice(file2.length - right) : ""}`;
}
function truncateDir(dir, maxWidth, ascii = false) {
  const withSlash = dir.endsWith("/") ? dir : `${dir}/`;
  if (!Number.isFinite(maxWidth) || withSlash.length <= maxWidth) return withSlash;
  const trimmed2 = dir.replace(/\/+$/, "");
  const truncated = middleTruncate(trimmed2, Math.max(1, maxWidth - 1), ascii);
  return `${truncated}/`;
}
function formatPath(path, style, options = {}) {
  const clean4 = safe(style, path);
  const lineSuffix = options.line != null ? `:${options.line}` : "";
  const max = options.maxWidth;
  const shown = max !== void 0 && Number.isFinite(max) ? middleTruncate(clean4, Math.max(4, max - lineSuffix.length), style.ascii) : clean4;
  const slash = shown.lastIndexOf("/");
  const body = slash < 0 ? paint(style, "bold", shown) : `${paint(style, "gray", shown.slice(0, slash + 1))}${paint(style, "bold", shown.slice(slash + 1))}`;
  return lineSuffix ? `${body}${paint(style, "info", lineSuffix)}` : body;
}
function formatDir(dir, style, maxWidth) {
  const clean4 = safe(style, dir);
  const shown = maxWidth !== void 0 && Number.isFinite(maxWidth) ? truncateDir(clean4, maxWidth, style.ascii) : clean4.endsWith("/") ? clean4 : `${clean4}/`;
  return paint(style, "gray", shown);
}
function groupByDir(items, getPath) {
  const byDir = /* @__PURE__ */ new Map();
  for (const item of items) {
    const { dir } = splitDir(getPath(item));
    if (dir === "") continue;
    const list = byDir.get(dir);
    if (list) list.push(item);
    else byDir.set(dir, [item]);
  }
  const emitted = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of items) {
    const { dir } = splitDir(getPath(item));
    const shared3 = dir !== "" ? byDir.get(dir) : void 0;
    if (shared3 && shared3.length >= 2) {
      if (emitted.has(dir)) continue;
      emitted.add(dir);
      out.push({ dir, items: shared3 });
    } else {
      out.push({ dir: null, items: [item] });
    }
  }
  return out;
}
function pathBudget(columns, prefixLen, suffixLen) {
  if (columns === void 0 || !Number.isFinite(columns)) return void 0;
  return Math.max(12, columns - prefixLen - suffixLen);
}
function chrome(style) {
  return style.ascii ? { top: "+", bar: "|", end: "+", step: "*", sub: "o", corner: "`-", arrow: "->", rule: "-" } : { top: "\u250C", bar: "\u2502", end: "\u2514", step: "\u25C6", sub: "\u25C7", corner: "\u2514", arrow: "\u2192", rule: "\u2500" };
}
function frameTop(style, title, meta) {
  const c = chrome(style);
  const head = `${paint(style, "gray", c.top)}  ${accentBold(style, safe(style, title))}`;
  return meta ? `${head}  ${paint(style, "gray", safe(style, meta))}` : head;
}
function rail(style, content = "") {
  const bar = paint(style, "gray", chrome(style).bar);
  return content === "" ? bar : `${bar}  ${content}`;
}
function section(style, title, meta, glyphTone = "info", titleTone = "bold") {
  const c = chrome(style);
  const head = `${paint(style, glyphTone, c.step)}  ${paint(style, titleTone, title)}`;
  return meta ? `${head}  ${paint(style, "gray", meta)}` : head;
}
function subSection(style, title, meta, glyphTone = "gray") {
  const c = chrome(style);
  const head = `${paint(style, glyphTone, c.sub)}  ${paint(style, "gray", title)}`;
  return meta ? `${head}  ${paint(style, "gray", meta)}` : head;
}
function frameEnd(style, text, tone2 = "gray") {
  const c = chrome(style);
  return `${paint(style, "gray", c.end)}  ${paint(style, tone2, text)}`;
}

// src/lint/information.ts
var LARGE = 16e3;
function information(repo) {
  return repo.runs.flatMap(({ spec, launchDir, result, trace }) => [
    ...result.units.flatMap((unit) => {
      const base = { tool: spec.id, path: unit.path, line: null, launchDir, facts: factsOf(spec, unit.reason.facts) };
      if (unit.when === "start" && unit.loaded.bytes > LARGE) {
        return [{ ...base, rule: "HN501", message: `${bytes(unit.loaded.bytes)} always loaded`, next: "move parts that are rarely needed elsewhere" }];
      }
      const from = String(unit.reason.params.launchDir);
      if (unit.reason.code !== "needs-launch-dir" || basename(from).startsWith(".")) return [];
      return [{ ...base, rule: "HN502", launchDir: ".", message: `loads only when started in or below ${from}/`, next: "repeat what matters in a file at the root" }];
    }),
    ...trace.config.map(({ path, problem, effect }) => ({
      rule: "HN901",
      tool: spec.id,
      path,
      line: null,
      key: `${path}:${problem}`,
      launchDir: ".",
      facts: [],
      message: effect ? `${problem}, so it ${effect}` : `${problem}, so ${spec.name} was checked with its defaults`,
      next: effect ? "write a simpler pattern" : "fix the file"
    }))
  ]);
}

// src/lint/patterns.ts
var NEVER = /^(?:\.\.?(?:\/|$)|[A-Za-z]:)/;
function patterns2(repo) {
  const done = /* @__PURE__ */ new Set();
  const inRules = repo.runs.flatMap((run2) => run2.result.units.flatMap((unit) => {
    const { spec } = run2;
    const slot = slotOf(spec, unit);
    if (!slot?.patterns || !slot.folder || unit.status === "DROPPED" || unit.outsideRepo || unit.scope === "user") return [];
    const inside = `/${unit.path}`.lastIndexOf(`/${slot.folder.path}/`);
    if (inside < 0 || done.has(`${spec.id}
${unit.path}`)) return [];
    done.add(`${spec.id}
${unit.path}`);
    return inRule(repo, run2, slot, unit.path, inside === 0 ? "" : unit.path.slice(0, inside - 1));
  }));
  return [...listed(repo), ...inRules, ...triggers(repo)];
}
function triggers(repo) {
  const done = /* @__PURE__ */ new Set();
  return repo.runs.flatMap((run2) => run2.result.units.flatMap((unit) => {
    const { spec } = run2;
    const trigger = slotOf(spec, unit)?.trigger;
    const { code } = unit.reason;
    if (!trigger || unit.importedFrom || !["no-trigger", "never-attached", "agent-decides"].includes(code)) return [];
    if (done.has(`${spec.id}
${unit.path}`)) return [];
    done.add(`${spec.id}
${unit.path}`);
    const text = textAt(repo, onDisk(repo, run2, unit.path));
    if (text === null) return [];
    const { key, values, descriptionKey, textOnly, lookalikes } = trigger;
    const { state, fields } = readFrontmatter(text, true);
    const { ofKey } = linesIn(text, key);
    const always = Object.keys(values).find((value) => values[value] === "always");
    const about = { tool: spec.id, path: unit.path, launchDir: ".", facts: factsOf(spec, unit.reason.facts) };
    const add = `add ${key}: ${always} between --- lines at the top, or another trigger`;
    if (code === "agent-decides") {
      const described = ![void 0, null, ""].includes(fields[descriptionKey]);
      return described ? [] : [{
        ...about,
        rule: "HN305",
        line: ofKey(key),
        severity: "info",
        message: `the model decides from the ${descriptionKey} whether to read this rule, and there is none`,
        next: `add a ${descriptionKey} that says when the rule applies`
      }];
    }
    if (code === "never-attached") {
      return [{
        ...about,
        rule: "HN305",
        line: ofKey(key),
        loss: true,
        message: `${spec.name}'s docs say that ${key}: ${String(fields[key])} loads a rule when a matching file is used, but it never loaded when honor was checked against ${spec.verified.version}`,
        next: `use ${key}: ${always}, or put the text in a file that always loads`
      }];
    }
    const lost = { ...about, loss: true };
    const list = textOnly.find((name) => typeof fields[name] === "object" && fields[name] !== null);
    if (state === "bad") return [{ ...lost, rule: "HN302", line: 1, message: "the frontmatter cannot be parsed, so this rule never loads", next: "fix the YAML between the --- lines" }];
    if (list !== void 0) {
      return [{ ...lost, rule: "HN302", line: ofKey(list), message: `${list} is not plain text, so ${spec.name} never loads this rule`, next: `write ${list} as one text, such as ${list}: "a, b"` }];
    }
    if (Object.hasOwn(fields, key)) {
      return [{ ...lost, rule: "HN305", line: ofKey(key), message: `${key}: ${JSON.stringify(fields[key])} means nothing to ${spec.name}, so this rule never loads`, next: `use one of ${Object.keys(values).join(", ")}` }];
    }
    const other = lookalikes.find((name) => Object.hasOwn(fields, name));
    if (other !== void 0) return [{ ...lost, rule: "HN303", line: ofKey(other), message: `${spec.name} ignores ${other} and finds no ${key}, so this rule never loads`, next: add }];
    return [{ ...lost, rule: "HN305", line: 1, message: `no ${key} in the frontmatter, so ${spec.name} never loads this rule`, next: add }];
  }));
}
function listed(repo) {
  const all = repo.runs.flatMap(({ spec, launchDir, trace }) => trace.listed.map((item) => ({ ...item, spec, launchDir, key: JSON.stringify([spec.id, item.config, item.entry]) })));
  const alive = new Set(all.filter((item) => item.found).map((item) => item.key));
  return all.flatMap(({ entry, config, fromUser, path, facts, spec, launchDir, key }) => {
    const about = { rule: "HN301", tool: spec.id, line: null, key, launchDir, facts: factsOf(spec, facts) };
    if (path !== null) {
      return [{ ...about, path, loss: true, message: `listed in the ${spec.name} config, but it does not exist`, next: "create the file or remove the entry" }];
    }
    if (alive.has(key) || fromUser) return [];
    return [{ ...about, path: config, message: `${entry} matches no files`, next: "fix the pattern or delete it" }];
  });
}
function inRule(repo, run2, slot, path, base) {
  const { spec } = run2;
  const { key, lookalikes, fact, gate, anchored = false } = slot.patterns;
  const text = textAt(repo, onDisk(repo, run2, path));
  if (text === null) return [];
  const { ofKey, ofPattern } = linesIn(text, key);
  const about = { tool: spec.id, path, launchDir: ".", facts: factsOf(spec, [fact]) };
  const { state, fields } = readFrontmatter(text);
  const never = gate ? `so this rule is never added by itself` : null;
  if (state === "bad") {
    return [{
      ...about,
      rule: "HN302",
      line: 1,
      message: `the frontmatter cannot be parsed, ${never ?? `so ${spec.name} always loads this rule`}`,
      next: "fix the YAML between the --- lines"
    }];
  }
  const quoted = gate ? fields[gate.key] : void 0;
  if (gate && typeof quoted === "string" && /^(?:true|false)$/i.test(quoted.trim())) {
    const word = quoted.trim().toLowerCase();
    return [{
      ...about,
      rule: "HN305",
      line: ofKey(gate.key),
      facts: factsOf(spec, [gate.fact]),
      message: `${gate.key}: "${quoted}" is quoted, so it is the text ${word} and not a YAML boolean; ${spec.name} does not treat it as ${word}`,
      next: `remove the quotes around ${word}`
    }];
  }
  if (gate && fields[gate.key] === true) {
    return !Object.hasOwn(fields, key) || patternEntries(fields[key]).length === 0 ? [] : [{
      ...about,
      rule: "HN306",
      line: ofKey(key),
      facts: factsOf(spec, [gate.fact]),
      message: `${gate.key} is true, so ${spec.name} loads this rule for every request and ignores ${key}`,
      next: `set ${gate.key} to false to limit it to ${key}, or delete ${key}`
    }];
  }
  if (!Object.hasOwn(fields, key) || gate && patternEntries(fields[key]).length === 0) {
    const used = lookalikes.find((name) => ![void 0, null, "", true].includes(fields[name]));
    if (used !== void 0) {
      return [{ ...about, rule: "HN303", line: ofKey(used), message: `${spec.name} ignores ${used}, ${never ?? "so it always loads this rule"}`, next: `use ${key} instead` }];
    }
    const described = gate && typeof fields[gate.descriptionKey] === "string" && fields[gate.descriptionKey].trim() !== "";
    if (!gate || described) return gate ? [{
      ...about,
      rule: "HN305",
      line: 1,
      severity: "info",
      facts: factsOf(spec, [gate.fact]),
      message: `only the model's reading of its description decides whether ${spec.name} uses this rule`,
      next: `add ${key}, or set ${gate.key} to true if it must always apply`
    }] : [];
    return [{
      ...about,
      rule: "HN305",
      line: 1,
      facts: factsOf(spec, [gate.fact]),
      message: `no ${gate.key}, ${key} or ${gate.descriptionKey}, so ${spec.name} uses this rule only when someone @-mentions it`,
      next: `set ${gate.key} to true, or add ${key}`
    }];
  }
  const files = repo.index.files.filter((f) => base === "" || f.startsWith(`${base}/`)).map((f) => base === "" ? f : f.slice(base.length + 1));
  const lower = files.map((f) => f.toLowerCase());
  return patternEntries(fields[key]).flatMap(({ raw, expanded }) => {
    const at2 = { ...about, line: ofPattern(raw), key: `${path}:${raw}` };
    if (expanded.length > 0 && expanded.every((p) => NEVER.test(p))) {
      return [{ ...at2, rule: "HN304", message: `${raw} can never match in ${spec.name}`, next: `write it relative to ${base || "the repo root"}, without ./ or ../` }];
    }
    if (expanded.length === 0 || /^[!#]/.test(raw)) return [];
    const matches = patternTest(expanded, { anchored });
    const mayMatch = expanded.map(quickTest);
    return files.some((f, i) => mayMatch.some((test) => test(lower[i])) && matches(f)) ? [] : [{
      ...at2,
      rule: "HN301",
      message: `${raw} matches no files`,
      next: anchored && !raw.includes("/") ? `write **/${raw} if it should match in every folder` : "fix the pattern or delete it"
    }];
  });
}
function linesIn(text, patternKey) {
  const lines = text.slice(0, frontmatterEnd(text)).split("\n").map((line) => /^\s*#/.test(line) ? "" : line);
  const keyAt = (line) => /^["']?([\w-]+)["']?\s*:/.exec(line)?.[1];
  const ofKey = (key) => {
    const at2 = lines.findIndex((line) => keyAt(line) === key);
    return at2 < 0 ? 1 : at2 + 1;
  };
  const start = ofKey(patternKey);
  const after = lines.findIndex((line, i) => i >= start && keyAt(line) !== void 0);
  const block = lines.slice(start - 1, after < 0 ? void 0 : after);
  const ofPattern = (raw) => {
    const holds = (line) => {
      for (let at2 = line.indexOf(raw); at2 >= 0; at2 = line.indexOf(raw, at2 + 1)) {
        if (/^$|[\s"',[]/.test(line[at2 - 1] ?? "") && /^$|[\s"',\]]/.test(line[at2 + raw.length] ?? "")) return true;
      }
      return false;
    };
    return start + Math.max(0, block.findIndex(holds));
  };
  return { ofKey, ofPattern };
}
function quickTest(pattern) {
  const parts = pattern.toLowerCase().replace(/\/$/, "").split("/");
  const fixed = parts.length > 1;
  if (parts[0] === "") parts.shift();
  const special = parts.findIndex((part) => /[*?[\]\\!#\s]/.test(part));
  const literal = (special < 0 ? parts : parts.slice(0, special)).join("/");
  if (literal === "") return () => true;
  return fixed ? (path) => path === literal || path.startsWith(`${literal}/`) : (path) => `/${path}/`.includes(`/${literal}/`);
}

// src/views/compile.ts
var SYMBOLS = {
  LOADED: ["\u2713", "+"],
  TRUNCATED: ["\u25B2", "!"],
  CONDITIONAL: ["\u25CB", "?"],
  DROPPED: ["\u2717", "x"]
};
var symbol = (status, style) => SYMBOLS[status][style.ascii ? 1 : 0];
var cap = ({ max, usedBefore }) => `${bytes(max)} cap, ${bytes(usedBefore)} already used`;
function explain(unit, tool) {
  const { code, params } = unit.reason;
  const from = unit.importedFrom;
  const cameFrom = from && `imported by ${from.path}, line ${from.line}`;
  const budget = () => cap({ max: Number(params.max), usedBefore: Number(params.usedBefore) });
  switch (code) {
    case "user-file":
    case "on-walk":
      return cameFrom ?? null;
    case "imported":
      return `${cameFrom}${unit.status === "CONDITIONAL" ? ", and loads only when that file does" : ""}`;
    case "config-listed":
      return `listed in your ${tool} config`;
    case "remote-url":
      return `remote URL in your ${tool} config; honor never fetches from the network`;
    case "on-read":
      return unit.status === "LOADED" ? "loads when the target is read" : `loads when ${tool} reads a file in ${params.dir}/`;
    case "glob-match":
      return `loads when the target is read: it matches ${params.patterns}`;
    case "needs-target":
      return `loads when ${tool} reads a file matching ${params.patterns}`;
    case "agent-decides":
      return `the model chooses whether to read it from its description; ${tool} never adds it by itself`;
    case "manual-only":
      return params.trigger ? `its ${params.trigger} is manual, so ${tool} adds it only when someone @-mentions it` : `${tool} adds it only when someone @-mentions it; it has no globs and is not always applied`;
    case "needs-approval":
      return `${cameFrom ?? `links to ${params.to}`}; it is outside the launch folder, so ${tool} asks first`;
    case "cut-on-read": {
      const cut = unit.truncation;
      return `cut near line ${count(cut.cutLine)} of ${count(cut.totalLines)}: ${tool} keeps at most ${count(cut.max)} characters of a file loaded this way`;
    }
    case "cut": {
      const cut = unit.truncation;
      return `cut at line ${count(cut.cutLine)} of ${count(cut.totalLines)}: ${budget()}${cut.splitsCharacter ? "; splits a character" : ""}`;
    }
    case "needs-launch-dir":
      return `loads only if ${tool} is started in or below ${params.launchDir}/`;
    case "overridden":
      return `by design: replaced by ${params.winner}`;
    case "blank":
      return "by design: the file is blank";
    case "not-on-launch-path":
      return `by design: not on the launch path; try --cwd ${params.launchDir}`;
    case "untrusted":
      return `by design: your ${tool} config marks this project as untrusted`;
    case "disabled":
      return params.env ? `by design: turned off by $${params.env}` : `by design: this is turned off in your ${tool} config`;
    case "other-file-present":
      return `by design: ${tool} skips this because ${params.winner} exists`;
    case "glob-no-match":
      return `by design: the target does not match ${params.patterns}`;
    case "excluded":
      return `by design: excluded in your ${tool} config`;
    case "already-loaded":
      return `by design: the same file as ${params.winner}`;
    case "same-text":
      return `by design: the same text as ${params.winner}, which ${tool} already has`;
    case "main-checkout":
      return "by design: belongs to the main checkout, and this is a worktree inside it";
    case "file-type":
      return `by design: ${cameFrom}, but ${tool} does not import .${params.ending} files`;
    case "gitignored":
      return `by design: ${cameFrom}, but a .gitignore leaves it out, so a fresh checkout does not have it`;
    case "missing":
      return from ? `lost: ${cameFrom}, but it does not exist` : `lost: listed in your ${tool} config, but it does not exist`;
    case "linked-outside":
      return params.because === "repo" ? `by design: links to ${params.to}, outside the repo; ${tool} never loads such a rule` : `by design: links to ${params.to}, outside the launch folder; ${tool} never loads such a rule ${params.because === "patterns" ? "if it has patterns" : "from a folder below the launch folder"}`;
    case "too-deep":
      return `lost: ${cameFrom}, more than ${params.max} imports deep`;
    case "oversize":
      return `lost: larger than ${bytes(Number(params.max))}, so ${tool} skips it`;
    case "blank-shadow":
      return `lost: hidden by ${params.winner}, which is blank`;
    case "over-budget":
      return `lost: ${budget()}`;
    case "path-only":
      return `lost: ${cameFrom ? `${cameFrom}, which is over the limit` : `the files need ${count(Number(params.total))} tokens and share ${count(Number(params.max))}, so ${tool} sends only its path`}`;
    case "no-trigger":
      return `lost: ${tool} loads no rule without a valid trigger in its frontmatter`;
    case "never-attached":
      return `lost: ${tool} never loaded a rule with trigger: glob when honor was checked against it`;
    case "outside-repo":
      return `lost: ${cameFrom}, but ${tool} imports nothing from outside the repo`;
    case "unreadable":
      return "lost: the file cannot be read";
    case "sibling-unreadable":
      return `lost: ${params.cause} cannot be read, so ${tool} loads no project files`;
  }
}
function tone(status, kind) {
  if (status === "LOADED") return "good";
  if (status === "TRUNCATED") return "warn";
  if (status === "CONDITIONAL") return "info";
  return kind === "loss" ? "bad" : "dim";
}
function header({ scenario: { launchDir, target, scope } }, repoName, style) {
  const started2 = launchDir === "." ? "./" : launchDir;
  const sep = metaSep(style);
  const details = `started at: ${started2}${sep}target: ${target ?? "none"}${sep}scope: ${scope}`;
  return frameTop(style, repoName, details);
}
var BUCKET_LABELS = {
  loaded: "Loaded",
  conditional: "Conditional",
  dropped: "Dropped"
};
var bucketOf = (status) => status === "LOADED" || status === "TRUNCATED" ? "loaded" : status === "CONDITIONAL" ? "conditional" : "dropped";
function compileText(results, repoName, style, ctx) {
  const clean4 = (text) => safe(style, text);
  const sep = metaSep(style);
  const c = chrome(style);
  const dotChar = style.ascii ? "-" : "\xB7";
  const lines = [header(results[0].result, repoName, style)];
  for (const { spec, result } of results) {
    const { always, onRead } = result.totals;
    const reading = onRead.bytes > 0 ? `${sep}target adds ${bytes(onRead.bytes)}` : "";
    const total = `always ${bytes(always.bytes)}${sep}${tokens(always.estTokens)} tok${reading}`;
    const hasLoss = result.units.some((u) => u.status === "DROPPED" && u.reason.kind === "loss");
    const hasCut = result.units.some((u) => u.status === "TRUNCATED");
    const headTone = hasLoss ? "bad" : hasCut ? "warn" : result.units.some((u) => u.status === "LOADED") ? "good" : "dim";
    lines.push(rail(style), section(style, spec.formerly ? `${spec.name} (formerly ${spec.formerly})` : spec.name, total, headTone));
    if (result.units.length === 0) {
      lines.push(rail(style, paint(style, "dim", `nothing found; looks for ${spec.slots.flatMap((s) => s.folder ? [`${s.folder.path}/*${s.folder.ending}`] : s.names).join(", ")}`)));
    } else {
      const items = result.units.map((unit) => {
        const shown = unit.order === null ? unit.file : unit.loaded;
        const unknownSize = unit.reason.code === "missing" || unit.reason.code === "remote-url";
        const parts = [];
        if (!unknownSize) {
          parts.push(unit.status === "TRUNCATED" ? `${count(shown.bytes)} of ${bytes(unit.file.bytes)}` : bytes(shown.bytes));
        }
        if (unit.status !== "DROPPED" && unit.reason.code !== "remote-url") {
          parts.push(`${tokens(shown.estTokens)} tok`);
        }
        if (unit.status === "TRUNCATED") parts.push("cut short");
        parts.push(unit.scope);
        return {
          unit,
          path: displayPath(unit.path, ctx),
          meta: parts.join(sep),
          bucket: bucketOf(unit.status)
        };
      });
      const buckets = ["loaded", "conditional", "dropped"].map((bucket) => ({ bucket, list: items.filter((item) => item.bucket === bucket) })).filter(({ list }) => list.length > 0);
      const showBuckets = buckets.length > 1;
      for (const { bucket, list } of buckets) {
        if (showBuckets) lines.push(rail(style, paint(style, "dim", BUCKET_LABELS[bucket])));
        const baseIndent = showBuckets ? "  " : "";
        for (const group of groupByDir(list, (item) => item.path)) {
          const itemIndent = group.dir !== null ? `${baseIndent}  ` : baseIndent;
          if (group.dir !== null) {
            const dirMax = pathBudget(ctx?.columns, 3 + baseIndent.length, 0);
            lines.push(rail(style, `${baseIndent}${formatDir(group.dir, style, dirMax)}`));
          }
          for (const { unit, path, meta } of group.items) {
            const shownPath = group.dir !== null ? splitDir(path).base : path;
            const glyph = paint(style, tone(unit.status, unit.reason.kind), symbol(unit.status, style));
            const maxPath = pathBudget(ctx?.columns, 3 + itemIndent.length + 2, 2 + meta.length);
            const pathText = formatPath(shownPath, style, { maxWidth: maxPath });
            lines.push(rail(style, `${itemIndent}${glyph} ${pathText}  ${paint(style, "dim", meta)}`));
            const noteIndent = `${itemIndent}  `;
            const why2 = explain(unit, result.tool.name);
            if (why2) lines.push(rail(style, `${noteIndent}${paint(style, "dim", `${c.corner} ${clean4(why2)}`)}`));
            if (unit.caveat) {
              const { chars, min, max } = unit.caveat.params;
              lines.push(rail(style, `${noteIndent}${paint(style, "dim", `${c.corner} may be cut: it has ${count(chars)} characters, and the limit is ${count(min)} to ${count(max)} depending on the model`)}`));
            }
          }
        }
      }
    }
    for (const id of result.assumptions) {
      const fact = Object.values(spec.facts).find((f) => f.assumption === id);
      lines.push(rail(style, paint(style, "dim", `${dotChar} assumed (${id}): ${clean4(fact.claim)} ${assumptionLink(id)}`)));
    }
    for (const note of result.notes) lines.push(rail(style, paint(style, "dim", `${dotChar} note: ${clean4(note)}`)));
    for (const what of result.notInspectable) lines.push(rail(style, paint(style, "dim", `${dotChar} not checked: ${clean4(what)}`)));
  }
  lines.push(rail(style), frameEnd(style, "~tok = bytes / 4, an estimate. Bytes are exact."));
  return `${lines.join("\n")}
`;
}

// src/lint/relations.ts
var STALE_COPY = 0.6;
var relations = (repo) => [...repo.runs.flatMap(lostToSibling), ...separateFiles(repo), ...brokenLinks(repo), ...linksAsText(repo), ...tooDeep(repo), ...neverLoaded(repo), ...linkedRules(repo), ...changedByPersonalFiles(repo)];
function lostToSibling({ spec, launchDir, result }) {
  return result.units.flatMap((unit) => {
    const { code, params, facts } = unit.reason;
    const base = { tool: spec.id, line: null, launchDir, facts: factsOf(spec, facts), loss: true };
    if (code === "blank-shadow") {
      const winner = String(params.winner);
      return [{
        ...base,
        rule: "HN401",
        path: winner,
        key: `${winner}:${unit.path}`,
        message: `this file is blank, and it hides ${unit.path}`,
        next: "delete it or fill it in"
      }];
    }
    if (code !== "unreadable") return [];
    const all = result.units.some((u) => u.reason.code === "sibling-unreadable" && u.reason.params.cause === unit.path);
    return [{
      ...base,
      rule: "HN405",
      path: unit.path,
      key: `${unit.path}:${all}`,
      message: all ? `cannot be read, so ${spec.name} loads no project files at all` : "cannot be read, so it is skipped",
      next: "fix its permissions"
    }];
  });
}
function separateFiles(repo) {
  if (repo.specs.length < 2) return [];
  const { fs } = repo.env;
  const files = new Set(repo.index.files);
  const [first, second] = siblings;
  return repo.index.dirs.flatMap((dir) => {
    const at2 = (name) => dir === "." ? name : `${dir}/${name}`;
    const pairs2 = [
      { one: at2(first), other: at2(second), copiesOnly: false, mdc: false },
      { one: at2("AGENTS.override.md"), other: at2("AGENTS.md"), copiesOnly: false, mdc: false },
      { one: at2(".claude/CLAUDE.md"), other: at2("CLAUDE.md"), copiesOnly: false, mdc: false },
      ...repo.index.files.filter((f) => f.startsWith(at2(".cursor/rules/")) && f.endsWith(".mdc") && !f.slice(at2(".cursor/rules/").length).includes("/")).map((f) => ({ one: f, other: at2("AGENTS.md"), copiesOnly: true, mdc: true }))
    ];
    return pairs2.flatMap(({ one, other, copiesOnly, mdc }) => {
      if (!files.has(one) || !files.has(other)) return [];
      const [a4, b] = [join(repo.root, one), join(repo.root, other)];
      const [rawA, textB] = [textAt(repo, a4), textAt(repo, b)];
      if (rawA === null || textB === null || fs.realpath(a4) === fs.realpath(b)) return [];
      if (linkAsText(repo, a4) !== null || linkAsText(repo, b) !== null) return [];
      const textA = mdc ? rawA.slice(frontmatterEnd(rawA)) : rawA;
      const [linesA, linesB] = [linesOf(textA), linesOf(textB)];
      if (linesA.length === 0 || linesB.length === 0 || linesA.join("\n") === linesB.join("\n")) return [];
      if (refsIn(repo, a4).some((r) => r.to === b) || refsIn(repo, b).some((r) => r.to === a4)) return [];
      const shared3 = sharedLines(linesA, linesB);
      if (copiesOnly && shared3 < STALE_COPY) return [];
      const base = { rule: "HN402", tool: null, path: one, line: null, launchDir: ".", facts: [] };
      return [shared3 >= STALE_COPY ? { ...base, severity: "warning", message: `${Math.floor(shared3 * 100)}% the same as ${other}: probably a copy that is out of date`, next: `make one import or link to the other` } : { ...base, message: `differs from ${other}, and neither imports the other`, next: "import one from the other if both should apply" }];
    });
  });
}
var linesOf = (text) => text.split("\n").map((line) => line.trim()).filter(Boolean);
function sharedLines(a4, b) {
  const left = /* @__PURE__ */ new Map();
  for (const line of a4) left.set(line, (left.get(line) ?? 0) + 1);
  let shared3 = 0;
  for (const line of b) {
    const n = left.get(line) ?? 0;
    if (n > 0) shared3++;
    left.set(line, n - 1);
  }
  return 2 * shared3 / (a4.length + b.length);
}
function brokenLinks(repo) {
  if (repo.index.brokenLinks.length === 0) return [];
  return repo.specs.flatMap((spec) => {
    const absent = [...new Set(repo.runs.filter((run2) => run2.spec === spec).flatMap((run2) => run2.trace.absent))];
    const wanted = repo.index.brokenLinks.filter((link) => {
      const path = join(repo.root, link);
      return absent.some((tried) => tried === path || tried.startsWith(`${path}/`));
    });
    return wanted.map((path) => ({
      rule: "HN403",
      tool: spec.id,
      path,
      line: null,
      launchDir: ".",
      facts: factsOf(spec, [spec.brokenLinkFact]),
      loss: true,
      message: "this link points at nothing, so no instructions load from it",
      next: "fix the link or delete it"
    }));
  });
}
function linksAsText(repo) {
  const known = /* @__PURE__ */ new Map();
  return repo.runs.flatMap((run2) => run2.result.units.flatMap((unit) => {
    if (unit.status === "DROPPED" || unit.outsideRepo || unit.reason.code === "remote-url") return [];
    if (!known.has(unit.path)) known.set(unit.path, linkAsText(repo, onDisk(repo, run2, unit.path)));
    const text = known.get(unit.path);
    return text ? [{
      rule: "HN403",
      tool: run2.spec.id,
      path: unit.path,
      line: null,
      launchDir: ".",
      facts: factsOf(run2.spec, unit.reason.facts),
      loss: true,
      message: `this link was checked out as a text file, so all that loads from it is the text ${text}`,
      next: "run git config core.symlinks true and check the file out again, or import the other file instead of linking to it"
    }] : [];
  }));
}
function tooDeep(repo) {
  return repo.runs.flatMap(({ spec, trace }) => [...new Set(trace.tooDeep)].map((path) => ({
    rule: "HN405",
    tool: spec.id,
    path,
    line: null,
    key: `${path}:deep`,
    launchDir: ".",
    facts: [],
    severity: "warning",
    message: "lists or quotes in it nest too deeply for honor to parse, so what it says about imports and comments here may be wrong",
    next: "nest them less deeply"
  })));
}
function neverLoaded(repo) {
  const { fs } = repo.env;
  const [counterpart] = siblings;
  return repo.specs.flatMap((spec) => {
    const runs2 = repo.runs.filter((run2) => run2.spec === spec);
    const reached = new Set(runs2.flatMap((run2) => run2.result.units.filter((u) => u.status !== "DROPPED").map((u) => onDisk(repo, run2, u.path))));
    const skipped = runs2.flatMap((run2) => run2.result.units.filter((u) => u.reason.code === "other-file-present" && !u.outsideRepo).map((unit) => ({ run: run2, unit })));
    if (skipped.length === 0) return [];
    const real = new Set([...reached].map((path) => fs.stat(path) === "file" ? fs.realpath(path) : path));
    return skipped.flatMap(({ run: run2, unit }) => {
      const path = onDisk(repo, run2, unit.path);
      const beside = join(parent(path), counterpart);
      if (real.has(fs.realpath(path)) || reached.has(beside) || !textAt(repo, path)?.trim()) return [];
      const winner = run2.result.units.find((u) => u.path === unit.reason.params.winner);
      if (!winner || winner.outsideRepo || slotOf(spec, winner)?.scope === "local") return [];
      return [{
        rule: "HN406",
        tool: spec.id,
        path: unit.path,
        line: null,
        launchDir: run2.launchDir,
        facts: factsOf(spec, unit.reason.facts),
        loss: true,
        message: `${spec.name} does not load this file, because ${winner.path} exists`,
        next: `add ${join(parent(`/${unit.path}`), counterpart).slice(1)} with the line @${basename(unit.path)}`
      }];
    });
  });
}
function linkedRules(repo) {
  return repo.specs.flatMap((spec) => {
    const runs2 = repo.runs.filter((run2) => run2.spec === spec);
    const reached = new Set(runs2.flatMap((run2) => run2.result.units.filter((u) => u.status !== "DROPPED").map((u) => u.path)));
    return runs2.flatMap(({ launchDir, result }) => result.units.flatMap((unit) => {
      const { code, params, facts } = unit.reason;
      const base = { tool: spec.id, path: unit.path, line: null, launchDir, facts: factsOf(spec, facts) };
      if (code === "linked-outside") {
        return reached.has(unit.path) ? [] : [{
          ...base,
          rule: "HN406",
          loss: true,
          message: `${spec.name} does not load this rule, because it links to ${params.to}, outside the ${params.because === "repo" ? "repo" : "launch folder"}`,
          next: "put the file itself here, or link to one inside the folder"
        }];
      }
      if (code !== "needs-approval" || unit.importedFrom) return [];
      if (isOutside(String(params.to)) || String(params.to).startsWith("~/")) {
        return [{
          ...base,
          rule: "HN204",
          severity: "warning",
          message: `links to ${params.to}, outside the repo: it waits for approval, and other machines may not have it`,
          next: "put the file itself here"
        }];
      }
      return [{ ...base, rule: "HN204", message: `links to ${params.to}, outside the launch folder, so it waits for approval`, next: `approve it once in ${spec.name}, or start at the repo root` }];
    }));
  });
}
function changedByPersonalFiles(repo) {
  if (repo.scope === "repo") return [];
  return repo.runs.flatMap(({ spec, scenario, launchDir, result }) => {
    const lost = result.units.filter((u) => u.reason.kind === "by-design" && u.reason.code !== "already-loaded" && u.reason.code !== "same-text" && !u.outsideRepo);
    if (lost.length === 0) return [];
    const alone = compile(repo.env, spec, { ...scenario, scope: "repo" }, void 0, repo.shared);
    const loads3 = new Set(alone.units.filter((u) => u.status === "LOADED" || u.status === "TRUNCATED").map((u) => u.path));
    return lost.filter((unit) => loads3.has(unit.path)).map((unit) => ({
      rule: "HN404",
      tool: spec.id,
      path: unit.path,
      line: null,
      key: `${spec.id}:${unit.path}`,
      launchDir,
      facts: factsOf(spec, unit.reason.facts),
      message: `loads for others but not for you: ${explain(unit, spec.name).replace(/^by design: /, "")}`,
      next: "check that you meant this; other people get different instructions"
    }));
  });
}

// src/lint/semantic.ts
var HIDDEN = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\u200b-\u200d\ufeff]/g;
var hex = (char) => `U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`;
var stripsComments = (spec, unit) => (unit.id.startsWith("config-listed:") ? spec.listedFiles?.clean : slotOf(spec, unit)?.clean)?.htmlComments === true;
function readers(repo) {
  const out = /* @__PURE__ */ new Map();
  for (const run2 of repo.runs) {
    for (const unit of run2.result.units) {
      if (unit.status === "DROPPED" || unit.outsideRepo || unit.reason.code === "remote-url") continue;
      const list = out.get(unit.path) ?? [];
      list.push({ run: run2, unit });
      out.set(unit.path, list);
    }
  }
  return out;
}
function semantic(repo) {
  const files = readers(repo);
  return [...htmlComments(repo, files), ...remoteUrls(repo), ...invisible(repo, files)];
}
function htmlComments(repo, files) {
  return [...files].flatMap(([path, reads]) => {
    const strips = [...new Set(reads.filter(({ run: run2, unit }) => stripsComments(run2.spec, unit)).map(({ run: run2 }) => run2.spec.name))];
    const keeps = [...new Set(reads.filter(({ run: run2, unit }) => !stripsComments(run2.spec, unit)).map(({ run: run2 }) => run2.spec.name))];
    if (strips.length === 0 || keeps.length === 0) return [];
    const text = textAt(repo, onDisk(repo, reads[0].run, path));
    const first = text === null ? void 0 : blockComments(text)[0];
    if (!text || !first) return [];
    return [{
      rule: "HN601",
      tool: null,
      path,
      line: lineFinder(text)(first[0]),
      launchDir: ".",
      facts: [],
      message: `${strips.join(", ")} strips this HTML comment, but ${keeps.join(", ")} keeps it verbatim`,
      next: "move the comment out of the instruction file, or accept that the tools read different text"
    }];
  });
}
function remoteUrls(repo) {
  const seen = /* @__PURE__ */ new Set();
  return repo.runs.flatMap(({ spec, result }) => result.units.flatMap((unit) => {
    if (unit.reason.code !== "remote-url") return [];
    const key = `${spec.id}
${unit.path}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{
      rule: "HN602",
      tool: spec.id,
      path: unit.path,
      line: null,
      key,
      launchDir: ".",
      facts: [],
      message: `${spec.name} instructions come from a remote URL, which can change or inject untrusted instructions`,
      next: "copy the instructions into the repo, or pin and review the URL"
    }];
  }));
}
function invisible(repo, files) {
  return [...files].flatMap(([path, reads]) => {
    const text = textAt(repo, onDisk(repo, reads[0].run, path));
    if (text === null) return [];
    const found = [...text.matchAll(HIDDEN)];
    if (found.length === 0) return [];
    const codes = [...new Set(found.map((m) => hex(m[0])))];
    return [{
      rule: "HN603",
      tool: null,
      path,
      line: lineFinder(text)(found[0].index),
      launchDir: ".",
      facts: [],
      message: `contains hidden Unicode characters (${codes.join(", ")}) that a reader cannot see`,
      next: "remove hidden Unicode characters from this instruction file"
    }];
  });
}

// src/lint/sizes.ts
var NEAR = 0.85;
var settingOf = ({ max: { config } }) => typeof config === "string" ? config : config.join(".");
var inLimit = (limit) => (unit) => limit.slots.some((id) => unit.id.startsWith(`${id}:`));
var largest = (units) => units.reduce((a4, b) => a4 && a4.loaded.bytes >= b.loaded.bytes ? a4 : b, void 0);
var spenders = (run2, limit) => run2.result.units.filter((u) => u.order !== null && inLimit(limit)(u));
function sizes(repo) {
  const near = /* @__PURE__ */ new Map();
  for (const one of repo.runs.flatMap(nearCap)) {
    const key = `${one.finding.tool}
${one.finding.path}`;
    if (one.used > (near.get(key)?.used ?? 0)) near.set(key, one);
  }
  return [...repo.runs.flatMap((run2) => run2.result.units.flatMap((unit) => forUnit(run2, unit))), ...[...near.values()].map((n) => n.finding)];
}
function forUnit(run2, unit) {
  const { spec, launchDir } = run2;
  const { code, params, facts } = unit.reason;
  const base = { tool: spec.id, path: unit.path, launchDir, facts: factsOf(spec, facts) };
  if (code === "cut" || code === "over-budget") {
    const limit = spec.limits.find((l) => inLimit(l)(unit));
    if (!limit) {
      const { cutLine, lostBytes, keptBytes } = unit.truncation;
      if (spec.block) {
        const max = bytes(Number(params.max));
        return [{
          ...base,
          rule: "HN101",
          line: cutLine,
          loss: true,
          message: `${bytes(lostBytes)} lost${keptBytes === 0 && !unit.importedFrom ? ", since the first line alone is over the limit" : ""}`,
          detail: `${spec.name} keeps the whole lines in ${max} of each file, with what it imports`,
          next: keptBytes === 0 && !unit.importedFrom ? `break it into shorter lines, and keep it under ${max}` : `keep ${unit.importedFrom?.path ?? unit.path}, with what it imports, under ${max}`
        }];
      }
      return [{
        ...base,
        rule: "HN101",
        line: cutLine,
        loss: true,
        message: `${bytes(lostBytes)} lost`,
        detail: `${spec.name} keeps ${bytes(Number(params.max))} of each file`,
        next: `trim ${unit.path} by ${bytes(lostBytes)}, or split it into files in deeper folders`
      }];
    }
    const chain = run2.trace.spent.filter((s) => s.limit === limit.id);
    const upTo = chain.slice(0, chain.findIndex((s) => s.path === unit.path) + 1);
    const earlier = upTo.slice(0, -1).filter((s) => s.kept > 0);
    const lost = unit.truncation?.lostBytes ?? unit.file.bytes;
    const from = earlier.length === 1 ? earlier[0].path : `${earlier.length} other files`;
    const over = upTo.reduce((n, s) => n + s.bytes, 0) - Number(params.max);
    const trim = upTo.slice(0, -1).filter((s) => s.bytes > over).sort((a4, b) => b.bytes - a4.bytes)[0] ?? upTo.find((s) => s.path === unit.path && s.bytes > over);
    return [{
      ...base,
      rule: code === "cut" ? "HN101" : "HN102",
      line: unit.truncation?.cutLine ?? null,
      loss: true,
      message: code === "cut" ? `${bytes(lost)} lost` : `the whole file, ${bytes(lost)}, is lost`,
      detail: `${bytes(Number(params.max))} cap${earlier.length > 0 ? `, ${bytes(Number(params.usedBefore))} used by ${from}` : ""}`,
      next: `${trim ? `trim ${trim.path} by ${bytes(over)}` : `trim the files that share the cap by ${bytes(over)}`}, or raise ${settingOf(limit)}`
    }];
  }
  if (code === "path-only" && !unit.importedFrom) {
    const { max, total, tokens: tokens2 } = params;
    return [{
      ...base,
      rule: "HN102",
      line: null,
      loss: true,
      message: `the whole file, ${bytes(unit.file.bytes)}, is lost: ${spec.name} sends only its path`,
      detail: `all files share ${count(Number(max))} tokens and need ${count(Number(total))}, ${count(Number(tokens2))} of them for this one`,
      next: `trim the files that load by about ${bytes((Number(total) - Number(max)) * spec.block.budget.bytesPerToken)} in all`
    }];
  }
  if (code === "oversize") {
    return [{
      ...base,
      rule: "HN102",
      line: null,
      loss: true,
      message: `${bytes(unit.file.bytes)} is over the ${bytes(Number(params.max))} limit, so the whole file is skipped`,
      next: "split it into smaller files"
    }];
  }
  if (code === "cut-on-read" || unit.caveat) {
    const { chars = 0, min = 0, max = Number(params.max) } = unit.caveat?.params ?? {};
    const always = code === "cut-on-read" || chars > max;
    return [{
      ...base,
      rule: always ? "HN101" : "HN104",
      line: null,
      facts: factsOf(spec, unit.caveat?.facts ?? facts),
      ...always && { loss: true },
      message: always ? `cut when ${spec.name} reads a file nearby: at most ${count(max)} characters are kept` : `${count(chars)} characters: may be cut when ${spec.name} reads a file nearby, at ${count(min)} to ${count(max)} depending on the model`,
      next: `keep it under ${count(min || spec.onReadLimit.min)} characters`
    }];
  }
  return [];
}
function nearCap(run2) {
  const { spec, result, launchDir } = run2;
  if (spec.block) return nearBlock(run2, spec.block);
  return spec.limits.flatMap((limit) => {
    const { max, used } = result.budgets.find((b) => b.id === limit.id);
    const over = result.units.some((u) => inLimit(limit)(u) && (u.reason.code === "cut" || u.reason.code === "over-budget"));
    const top = largest(spenders(run2, limit));
    if (max === 0 || over || !top || used / max <= NEAR) return [];
    return [{ used, finding: {
      rule: "HN103",
      tool: spec.id,
      path: top.path,
      line: null,
      launchDir,
      facts: factsOf(spec, [limit.fact]),
      message: `${bytes(used)} is ${Math.floor(used / max * 100)}% of the ${bytes(max)} shared cap`,
      next: `${bytes(max - used)} left for files in deeper folders`
    } }];
  });
}
function nearBlock({ spec, result, launchDir }, { budget }) {
  const { max, used } = result.budgets.find((b) => b.id === budget.id);
  const top = largest(result.units.filter((u) => u.order !== null && u.when === "start"));
  if (!top || used / max <= NEAR || result.units.some((u) => u.reason.code === "path-only")) return [];
  return [{ used, finding: {
    rule: "HN103",
    tool: spec.id,
    path: top.path,
    line: null,
    launchDir,
    facts: factsOf(spec, [budget.fact]),
    message: `the files use ${Math.floor(used / max * 100)}% of the ${count(max)} tokens that they share`,
    next: `about ${bytes((max - used) * budget.bytesPerToken)} left for files in deeper folders`
  } }];
}

// src/lint/check.ts
var RULE_SETS = [sizes, imports, patterns2, relations, information, semantic];
function check(given, specs2, options) {
  const { root, scope } = options;
  const env = { ...given, fs: cachedFs(given.fs) };
  const ignored = [...new Set(specs2.flatMap((s) => s.belowLaunchDir.mode === "on-read" ? s.belowLaunchDir.ignore ?? [] : []))];
  const only = options.launchDir === void 0 ? void 0 : relative(root, options.launchDir) || ".";
  const left = gitignored(env.fs, root);
  const everything = scope === "all" || only !== void 0 && left.folder(only);
  const skip = everything ? () => false : left.folder;
  const visible2 = (path) => !ignored.some((dir) => `/${path}/`.includes(`/${dir}/`));
  const linked = sameRepoWorktrees(env, root);
  const worktree = (path) => !(only !== void 0 && `${only}/`.startsWith(`${path}/`)) && linked(join(root, path));
  const all = indexFiles(env.fs, root, skip, worktree);
  const index = { ...all, dirs: all.dirs.filter(visible2), files: all.files.filter(visible2), brokenLinks: all.brokenLinks.filter(visible2) };
  const shared3 = share(all, everything ? void 0 : left.file);
  const start = (dir) => specs2.map((spec) => {
    const scenario = { root, launchDir: join(root, dir), scope };
    const trace = emptyTrace();
    return { spec, scenario, launchDir: dir, trace, result: compile(env, spec, scenario, trace, shared3) };
  });
  const first = start(only ?? ".");
  const others = only === void 0 ? launchDirs(specs2, index, first).filter(visible2) : [];
  const runs2 = [...first, ...others.flatMap(start)];
  const repo = { env, root, scope, specs: specs2, index, shared: shared3, runs: runs2 };
  const findings = RULE_SETS.flatMap((rules3) => rules3(repo)).filter((f) => visible2(f.path) && !skip(f.path.slice(0, Math.max(0, f.path.lastIndexOf("/")))));
  const reported = new Set(runs2.flatMap((r) => r.trace.config.map((c) => c.note)));
  return {
    launchDirs: [only ?? ".", ...others],
    diagnostics: diagnose(findings, specs2.map((s) => s.id)),
    notes: [...new Set(runs2.flatMap((r) => r.result.notes))].filter((n) => !reported.has(n)).sort(byCodeUnit),
    atStart: first
  };
}
function launchDirs(specs2, index, atRoot) {
  const names = [...new Set(specs2.flatMap((s) => s.slots.flatMap((slot) => slot.names)))].sort((a4, b) => b.length - a4.length);
  const dirs = /* @__PURE__ */ new Set();
  for (const path of index.files) {
    const name = names.find((n) => `/${path}`.endsWith(`/${n}`));
    if (name !== void 0 && path !== name) dirs.add(path.slice(0, -name.length - 1));
  }
  for (const { result } of atRoot) {
    for (const { reason: reason2 } of result.units) if (reason2.code === "needs-launch-dir") dirs.add(String(reason2.params.launchDir));
  }
  return [...dirs].filter((dir) => !basename(dir).startsWith(".")).sort(byCodeUnit);
}

// src/lint/versions.ts
var PACKAGES = {
  claude: "@anthropic-ai/claude-code",
  codex: "@openai/codex",
  opencode: "@opencode/cli"
};
var SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/;
function compare(a4, b) {
  const x = SEMVER.exec(a4).slice(1, 4).map(Number);
  const y = SEMVER.exec(b).slice(1, 4).map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}
function manifest(env, path) {
  try {
    if (env.fs.stat(path) !== "file") return null;
    const data2 = JSON.parse(new TextDecoder().decode(env.fs.readFile(path)));
    return typeof data2 === "object" && data2 !== null ? data2 : null;
  } catch {
    return null;
  }
}
function versionOf(env, path, name) {
  const m = manifest(env, path);
  if (!m || typeof m.version !== "string" || !SEMVER.test(m.version)) return null;
  if (name !== null && m.name !== void 0 && m.name !== name) return null;
  return m.version.replace(/^v/, "");
}
function detectInstalledVersions(env, specs2) {
  const found = /* @__PURE__ */ new Map();
  const dirs = (env.env.PATH ?? "").split(env.platform === "win32" ? ";" : ":").map((d) => d.trim().replace(/\\/g, "/")).filter((d) => d !== "" && /^(?:[A-Za-z]:)?\//.test(d));
  for (const spec of specs2) {
    try {
      if (spec.id === "pi") {
        if (env.home === null) continue;
        const root = join(env.home, ".pi/agent/install/releases");
        const names = env.fs.readdir(root).filter((e) => e.kind === "dir" && SEMVER.test(e.name)).map((e) => e.name);
        names.sort(compare);
        const top = names.at(-1);
        if (top !== void 0) found.set("pi", top.replace(/^v/, ""));
        continue;
      }
      const pkg = PACKAGES[spec.id];
      if (!pkg) continue;
      for (const dir of dirs) {
        const version = versionOf(env, join(dir, `node_modules/${pkg}/package.json`), pkg) ?? versionOf(env, join(dir, `../lib/node_modules/${pkg}/package.json`), pkg) ?? versionOf(env, join(dir, "package.json"), pkg);
        if (version !== null) {
          found.set(spec.id, version);
          break;
        }
      }
    } catch {
    }
  }
  return found;
}
function versionDiagnostics(env, specs2, confirmed) {
  const out = [];
  const found = detectInstalledVersions(env, specs2);
  for (const spec of specs2) {
    const version = found.get(spec.id);
    if (version === void 0 || version === spec.verified.version) continue;
    if (confirmed?.[spec.id]?.includes(version)) continue;
    out.push({
      rule: "HN902",
      name: "version-drift",
      severity: "info",
      assumptions: [],
      loss: false,
      tools: [spec.id],
      path: spec.name,
      line: null,
      message: `${spec.name} ${version} is installed; honor was verified against ${spec.verified.version}, so this report may differ from what the tool does.`,
      next: `Check the changelog of ${spec.name}, or list ${version} as confirmed for ${spec.id} in the honor config.`
    });
  }
  return out;
}

// src/lint/config.ts
var RC = ".honorrc.json";
var RcError = class extends Error {
  constructor(problem, file2 = RC) {
    super(`${file2}: ${problem}`);
  }
};
var isTable2 = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
function onlyKeys(table, allowed, where, file2) {
  const unknown = Object.keys(table).find((key) => !allowed.includes(key));
  if (unknown !== void 0) throw new RcError(`unknown key ${JSON.stringify(unknown)}${where}; allowed: ${allowed.join(", ")}`, file2);
}
function readRc(fs, dir, file2) {
  const path = join(dir, RC);
  if (fs.stat(path) === null) return null;
  let text;
  try {
    text = new TextDecoder().decode(fs.readFile(path));
  } catch {
    throw new RcError("cannot be read", file2);
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new RcError("is not valid JSON", file2);
  }
  if (!isTable2(value)) throw new RcError("must be a JSON object", file2);
  return value;
}
function layoutOf({ layout = null }, layouts, file2) {
  if (layout !== null && !layouts.includes(layout)) {
    throw new RcError(`unknown layout ${JSON.stringify(layout)}; available: ${layouts.join(", ")}`, file2);
  }
  return layout;
}
function schemaOf(value, file2) {
  if (value.$schema === void 0) return;
  if (typeof value.$schema !== "string" || value.$schema.trim() === "") throw new RcError("$schema must be a non-empty string", file2);
}
function tryLoadOwnLayout(fs, home, layouts) {
  try {
    return { layout: loadOwnLayout(fs, home, layouts), note: null };
  } catch (error) {
    if (error instanceof RcError) return { layout: null, note: `${error.message}; using default layout` };
    throw error;
  }
}
function loadOwnLayout(fs, home, layouts) {
  const file2 = `~/${RC}`;
  const value = readRc(fs, home, file2);
  if (value === null) return null;
  onlyKeys(value, ["$schema", "layout"], "", file2);
  schemaOf(value, file2);
  return layoutOf(value, layouts, file2);
}
function loadRc(fs, root, toolIds, layouts) {
  const value = readRc(fs, root);
  if (value === null) return { tools: null, ignore: [], layout: null };
  onlyKeys(value, ["$schema", "tools", "ignore", "layout"], "");
  schemaOf(value);
  const { tools = null, ignore: ignore2 = [] } = value;
  if (tools !== null) {
    if (!Array.isArray(tools) || tools.length === 0) throw new RcError("tools must be a list with at least one tool");
    const unknown = tools.find((id) => !toolIds.includes(id));
    if (unknown !== void 0) throw new RcError(`unknown tool ${JSON.stringify(unknown)}; available: ${toolIds.join(", ")}`);
  }
  if (!Array.isArray(ignore2)) throw new RcError("ignore must be a list");
  ignore2.forEach((entry, i) => {
    const where = ` in ignore entry ${i + 1}`;
    if (!isTable2(entry)) throw new RcError(`ignore entry ${i + 1} must be an object`);
    onlyKeys(entry, ["rule", "path", "reason"], where);
    if (typeof entry.rule !== "string" || !Object.hasOwn(RULES, entry.rule)) throw new RcError(`unknown rule ${JSON.stringify(entry.rule ?? null)}${where}`);
    if (typeof entry.reason !== "string" || entry.reason.trim() === "") throw new RcError(`a reason is missing${where}`);
    if (entry.path !== void 0 && (typeof entry.path !== "string" || entry.path === "")) throw new RcError(`path must be text${where}`);
    if (entry.path !== void 0 && samePath(entry.path) === null) throw new RcError(`path is too complex${where}`);
  });
  return { tools, ignore: ignore2, layout: layoutOf(value, layouts) };
}
function applyIgnores(diagnostics, ignore2) {
  const used = /* @__PURE__ */ new Set();
  const tests = ignore2.map((entry) => ({ entry, matches: entry.path === void 0 ? () => true : samePath(entry.path) ?? (() => false) }));
  const kept = diagnostics.filter((d) => {
    const hits = tests.filter(({ entry, matches }) => entry.rule === d.rule && matches(d.path));
    for (const { entry } of hits) used.add(entry);
    return hits.length === 0;
  });
  const unused = ignore2.filter((entry) => !used.has(entry)).map(({ rule, path }) => `${RC}: ignoring ${rule}${path === void 0 ? "" : ` in ${path}`} matches no finding, so the entry can go.`);
  return { kept, ignored: diagnostics.length - kept.length, unused };
}
var BRACKETS = "()[]";
var plainBrackets = (text) => text.replace(/[()[\]]/g, (c) => String.fromCharCode(57344 + BRACKETS.indexOf(c)));
function samePath(wanted) {
  const [glob, plain2] = [globTest(wanted), globTest(plainBrackets(wanted))];
  if (!glob && !plain2) return null;
  return (path) => glob?.(path) === true || plain2?.(plainBrackets(path)) === true;
}

// src/views/budget.ts
var largest2 = (units) => units.filter((u) => u.when === "start").reduce((a4, b) => a4 && a4.loaded.bytes >= b.loaded.bytes ? a4 : b, null);
function budgetJson(results) {
  return results.map(({ tool, totals, budgets, units }) => {
    const top = largest2(units);
    return {
      tool: tool.id,
      always: totals.always,
      conditional: totals.conditional,
      largest: top && { path: top.path, bytes: top.loaded.bytes },
      caps: budgets.map(({ id, max, used }) => ({ id, max, used }))
    };
  });
}
function budgetWorstJson(worst) {
  const [first] = worst;
  if (!first) return [];
  return first.contexts.map((_2, i) => {
    let top = first;
    for (const entry of worst) if (entry.contexts[i].totals.always.bytes > top.contexts[i].totals.always.bytes) top = entry;
    const [worstOne, atRoot] = [top.contexts[i], first.contexts[i]];
    const largestFile = largest2(worstOne.units);
    return {
      tool: worstOne.tool.id,
      launchDir: top.launchDir,
      always: worstOne.totals.always,
      conditional: worstOne.totals.conditional,
      largest: largestFile && { path: largestFile.path, bytes: largestFile.loaded.bytes },
      atRoot: atRoot.totals.always,
      folders: worst.length
    };
  });
}
function budgetWorstText(worst, tools, repoName, style, ctx) {
  const sep = metaSep(style);
  const scope = worst[0]?.contexts[0]?.scenario.scope ?? "all";
  const rows = budgetWorstJson(worst).map((r, i) => ({
    tool: tools[i].short,
    dir: r.launchDir === "." ? "./" : displayPath(r.launchDir, ctx),
    alwaysBytes: bytes(r.always.bytes),
    alwaysTok: tokens(r.always.estTokens),
    atRoot: bytes(r.atRoot.bytes),
    hasFiles: r.always.bytes > 0
  }));
  const idW = Math.max(...rows.map((r) => r.tool.length));
  const lines = [
    frameTop(style, repoName, `worst launch folder of ${worst.length} checked${sep}scope: ${scope}`),
    rail(style),
    section(style, "Heaviest launch folder per tool")
  ];
  for (const r of rows) {
    const glyph = r.hasFiles ? paint(style, "good", style.ascii ? "+" : "\u2713") : paint(style, "dim", style.ascii ? "-" : "\u25CB");
    const meta = `always ${r.alwaysBytes} (${r.alwaysTok})${sep}at root ${r.atRoot}`;
    const maxDir = pathBudget(ctx?.columns, 3 + 2 + idW + 2, 2 + meta.length);
    const dirText = r.dir === "./" ? paint(style, "bold", "./") : formatPath(r.dir, style, { maxWidth: maxDir });
    lines.push(rail(style, `${glyph} ${paint(style, "bold", r.tool.padEnd(idW))}  ${dirText}  ${paint(style, "dim", meta)}`));
  }
  lines.push(rail(style), frameEnd(style, "~ marks tokens: bytes / 4, an estimate. Bytes are exact."));
  return `${lines.join("\n")}
`;
}
function budgetText(results, repoName, style, ctx) {
  const { launchDir, scope } = results[0].result.scenario;
  const sep = metaSep(style);
  const c = chrome(style);
  const rows = budgetJson(results.map((r) => r.result)).map(({ always, conditional, largest: top, caps }, i) => {
    const capPcts = caps.filter((cap2) => cap2.max > 0).map((cap2) => Math.floor(cap2.used / cap2.max * 100));
    const nearCap2 = capPcts.some((pct) => pct >= 85);
    return {
      tool: results[i].spec.short,
      alwaysBytes: bytes(always.bytes),
      alwaysTok: tokens(always.estTokens),
      condBytes: bytes(conditional.bytes),
      condTok: tokens(conditional.estTokens),
      topPath: top ? displayPath(top.path, ctx) : null,
      topBytes: top ? bytes(top.bytes) : "",
      caps: capPcts.map((pct) => `${pct}% of cap`).join(", "),
      hasFiles: always.bytes > 0,
      nearCap: nearCap2
    };
  });
  const idW = Math.max(...rows.map((r) => r.tool.length));
  const aW = Math.max(...rows.map((r) => r.alwaysBytes.length));
  const atW = Math.max(...rows.map((r) => r.alwaysTok.length));
  const cW = Math.max(...rows.map((r) => r.condBytes.length));
  const ctW = Math.max(...rows.map((r) => r.condTok.length));
  const alwaysW = Math.max(aW + 2 + atW, 6);
  const condW = Math.max(cW + 2 + ctW, 11);
  const headerLine = `  ${" ".repeat(idW)}  ${"ALWAYS".padEnd(alwaysW)}  ${"CONDITIONAL".padEnd(condW)}  LARGEST`;
  const ruleW = Math.min(headerLine.length + 12, Number.isFinite(ctx?.columns) ? Math.max(36, ctx.columns - 3) : headerLine.length + 12);
  const lines = [
    frameTop(style, repoName, `started at: ${launchDir === "." ? "./" : launchDir}${sep}scope: ${scope}`),
    rail(style),
    rail(style, paint(style, "dim", headerLine)),
    rail(style, paint(style, "dim", c.rule.repeat(ruleW)))
  ];
  for (const r of rows) {
    const glyph = r.nearCap ? paint(style, "warn", style.ascii ? "!" : "\u25B2") : r.hasFiles ? paint(style, "good", style.ascii ? "+" : "\u2713") : paint(style, "dim", style.ascii ? "-" : "\u25CB");
    const alwaysCol = `${r.alwaysBytes.padStart(aW)}  ${r.alwaysTok.padStart(atW)}`.padEnd(alwaysW);
    const condCol = `${r.condBytes.padStart(cW)}  ${r.condTok.padStart(ctW)}`.padEnd(condW);
    const tailParts = [
      ...r.topBytes ? [r.topBytes] : [],
      ...r.caps ? [r.caps] : []
    ];
    const tailPlain = tailParts.join(sep);
    const prefixLen = 3 + 2 + idW + 2 + alwaysW + 2 + condW + 2;
    const maxPath = pathBudget(ctx?.columns, prefixLen, tailPlain ? 2 + tailPlain.length : 0);
    const largestPart = r.topPath ? `${formatPath(r.topPath, style, { maxWidth: maxPath })}${tailPlain ? `  ${paint(style, r.nearCap ? "warn" : "dim", tailPlain)}` : ""}` : `${paint(style, "dim", "loads nothing")}${tailPlain ? `  ${paint(style, "dim", tailPlain)}` : ""}`;
    lines.push(rail(style, `${glyph} ${paint(style, "bold", r.tool.padEnd(idW))}  ${alwaysCol}  ${paint(style, "dim", condCol)}  ${largestPart}`));
  }
  lines.push(rail(style), frameEnd(style, "~ marks tokens: bytes / 4, an estimate. Bytes are exact."));
  return `${lines.join("\n")}
`;
}

// src/views/ci.ts
var COMMAND = { error: "error", warning: "warning", info: "notice" };
var LEVEL = { error: "error", warning: "warning", info: "note" };
var data = (text) => text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
var property = (text) => data(text).replaceAll(":", "%3A").replaceAll(",", "%2C");
function githubAnnotations(diagnostics, notes = []) {
  const lines = diagnostics.map((d) => {
    const props = [`file=${property(d.path)}`, ...d.line !== null ? [`line=${d.line}`] : [], `title=${property(`${d.rule} ${RULES[d.rule].name}`)}`];
    return `::${COMMAND[d.severity]} ${props.join(",")}::${data(`${d.message} \u2192 ${d.next}`)}`;
  });
  for (const note of notes) lines.push(`::notice title=${property("honor")}::${data(note)}`);
  return lines.length === 0 ? "" : `${lines.join("\n")}
`;
}
var cell = (text) => text.replaceAll("\\", "\\\\").replaceAll("|", "\\|").replace(/\r?\n/g, " ");
function githubStepSummary({ repo, scope, tools, diagnostics, notes, ignored = 0 }) {
  const count2 = (severity) => diagnostics.filter((d) => d.severity === severity).length;
  const [errors, warnings, info] = [count2("error"), count2("warning"), count2("info")];
  const lines = [`## honor: ${errors > 0 ? "\u274C problems found" : warnings > 0 ? "\u26A0\uFE0F warnings" : "\u2705 no problems"}`, ""];
  lines.push(`**${cell(repo)}** \xB7 ${tools} ${tools === 1 ? "tool" : "tools"} \xB7 scope: ${cell(scope)}`, "");
  lines.push(`${errors} errors \xB7 ${warnings} warnings \xB7 ${info} info${ignored > 0 ? ` \xB7 ${ignored} ignored` : ""}`, "");
  if (diagnostics.length > 0) {
    lines.push("| Rule | Severity | Tool | Location | Message |", "| --- | --- | --- | --- | --- |");
    for (const d of diagnostics) {
      const place = d.line === null ? d.path : `${d.path}:${d.line}`;
      lines.push(`| ${d.rule} ${cell(d.name)} | ${d.severity} | ${cell(d.tools.join(", "))} | \`${cell(place).replaceAll("`", "'")}\` | ${cell(`${d.message} \u2192 ${d.next}`)} |`);
    }
    lines.push("");
  }
  if (notes.length > 0) lines.push("### Notes", "", ...notes.map((n) => `- ${n.replace(/\r?\n/g, " ")}`), "");
  return `${lines.join("\n")}
`;
}
function sarifJson({ diagnostics, version, informationUri = "https://github.com/nikitao13/honor" }) {
  const ids = [...new Set(diagnostics.map((d) => d.rule))].sort();
  const rules3 = ids.map((id) => ({
    id,
    name: RULES[id].name,
    shortDescription: { text: RULES[id].name },
    defaultConfiguration: { level: LEVEL[RULES[id].severity] }
  }));
  const results = diagnostics.map((d) => ({
    ruleId: d.rule,
    ruleIndex: ids.indexOf(d.rule),
    level: LEVEL[d.severity],
    message: { text: `${d.message} \u2192 ${d.next}` },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: d.path },
          ...d.line !== null && { region: { startLine: d.line } }
        }
      }
    ],
    properties: { tool: d.tools.join(", "), tools: d.tools, launchDir: d.launchDirs?.join(", ") ?? ".", next: d.next, loss: d.loss }
  }));
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{ tool: { driver: { name: "honor", version, informationUri, rules: rules3 } }, results }]
  };
}

// src/views/check.ts
var LOOK = {
  error: { symbol: ["\u2717", "x"], tone: "bad" },
  warning: { symbol: ["\u25B2", "!"], tone: "warn" },
  info: { symbol: ["\u25CB", "-"], tone: "info" }
};
var INFO_PER_RULE = 10;
var summarise = (diagnostics, ignored) => {
  const of = (severity) => diagnostics.filter((d) => d.severity === severity).length;
  return { errors: of("error"), warnings: of("warning"), info: of("info"), ignored };
};
var toolNames = ({ tools }) => tools.length > 2 ? `${tools.length} tools` : tools.join(", ");
function quietText(diagnostics, style, repoName, scope, tools, ctx) {
  const clean4 = (text) => safe(style, text);
  const sep = metaSep(style);
  const c = chrome(style);
  const total = summarise(diagnostics, 0);
  const errors = diagnostics.filter((d) => d.severity === "error");
  const left = `${plural(total.warnings, "warning")} and ${count(total.info)} info hidden by --quiet`;
  if (errors.length === 0) {
    const tick = paint(style, "good", style.ascii ? "+" : "\u2713");
    return `${tick} ${paint(style, "bold", "No errors")}  ${paint(style, "dim", `(${left})`)}
`;
  }
  const lines = [frameTop(style, repoName, `${plural(tools, "tool")}${sep}scope: ${scope}`), rail(style)];
  errors.forEach((d, idx) => {
    if (idx > 0) lines.push(rail(style));
    const toolsText = toolNames(d);
    const metaPlain = `${d.rule} ${d.name}${toolsText ? `${sep}${toolsText}` : ""}`;
    const metaStyled = `${paint(style, "bad", d.rule)} ${paint(style, "gray", `${d.name}${toolsText ? `${sep}${toolsText}` : ""}`)}`;
    const maxPath = pathBudget(ctx?.columns, 3 + 2, 2 + metaPlain.length);
    const place = formatPath(displayPath(d.path, ctx), style, { line: d.line, maxWidth: maxPath });
    lines.push(
      rail(style, `${paint(style, "bad", style.ascii ? "x" : "\u2717")} ${place}  ${metaStyled}`),
      rail(style, `  ${clean4(d.message)}`),
      rail(style, `  ${paint(style, "info", c.arrow)} ${paint(style, "gray", clean4(d.next))}`)
    );
  });
  lines.push(rail(style), frameEnd(style, `${plural(errors.length, "error")}; ${left}`));
  return `${lines.join("\n")}
`;
}
function checkText({ diagnostics, notes, launchDirs: launchDirs2, specs: specs2, scope, ignored, loads: loads3 }, repoName, style, options = {}, ctx) {
  if (options.quiet) return quietText(diagnostics, style, repoName, scope, specs2.length, ctx);
  const clean4 = (text) => safe(style, text);
  const sep = metaSep(style);
  const c = chrome(style);
  const mark = (severity, text = "") => {
    const { symbol: symbol2, tone: tone2 } = LOOK[severity];
    return paint(style, tone2, `${symbol2[style.ascii ? 1 : 0]}${text}`);
  };
  const lines = [];
  const total = summarise(diagnostics, ignored);
  const hidden = ignored > 0 ? `  ${paint(style, "dim", `${count(ignored)} ignored`)}` : "";
  lines.push(frameTop(style, repoName, `${plural(specs2.length, "tool")}${sep}scope: ${scope}`), rail(style));
  if (diagnostics.length === 0) {
    const tick = paint(style, "good", style.ascii ? "+" : "\u2713");
    const summaryTitle = loads3.differ ? paint(style, "warn", loads3.title) : loads3.title;
    lines.push(`${paint(style, loads3.differ ? "warn" : "good", c.step)}  ${tick} ${paint(style, "bold", "No problems")}  ${paint(style, "dim", dot(style))}  ${summaryTitle}`);
  } else {
    const headTone = total.errors > 0 ? "bad" : total.warnings > 0 ? "warn" : "info";
    const counts = `${total.errors > 0 ? mark("error", ` ${plural(total.errors, "error")}`) : paint(style, "dim", plural(0, "error"))}  ${mark("warning", ` ${plural(total.warnings, "warning")}`)}  ${mark("info", ` ${count(total.info)} info`)}${hidden}`;
    lines.push(`${paint(style, headTone, c.step)}  ${counts}`);
  }
  const loud = diagnostics.filter((d) => d.severity !== "info");
  if (loud.length > 0) {
    lines.push(rail(style));
    loud.forEach((d, idx) => {
      if (idx > 0) lines.push(rail(style));
      const toolsText = toolNames(d);
      const sevTone = LOOK[d.severity].tone;
      const metaPlain = `${d.rule} ${d.name}${toolsText ? `${sep}${toolsText}` : ""}`;
      const metaStyled = `${paint(style, sevTone, d.rule)} ${paint(style, "gray", `${d.name}${toolsText ? `${sep}${toolsText}` : ""}`)}`;
      const maxPath = pathBudget(ctx?.columns, 3 + 2, 2 + metaPlain.length);
      const place = formatPath(displayPath(d.path, ctx), style, { line: d.line, maxWidth: maxPath });
      lines.push(
        rail(style, `${mark(d.severity)} ${place}  ${metaStyled}`),
        rail(style, `  ${clean4(d.message)}`),
        rail(style, `  ${paint(style, "info", c.arrow)} ${paint(style, "gray", clean4(d.next))}`)
      );
      for (const id of d.assumptions) {
        const claim = specs2.flatMap((s) => Object.values(s.facts)).find((f) => f.assumption === id)?.claim ?? "";
        lines.push(rail(style, paint(style, "gray", `  assumed (${id}): ${clean4(claim)} ${assumptionLink(id)}`)));
      }
      if (d.cappedBy === "docs") lines.push(rail(style, paint(style, "gray", "  not an error: this behaviour is documented, but was not checked")));
    });
  }
  const quiet = diagnostics.filter((d) => d.severity === "info");
  if (quiet.length > 0) {
    lines.push(rail(style), subSection(style, "Info", `${count(quiet.length)}`));
    for (const rule of new Set(quiet.map((d) => d.rule))) {
      const group = quiet.filter((d) => d.rule === rule);
      const shown = options.all ? group : group.slice(0, INFO_PER_RULE);
      for (const dirGroup of groupByDir(shown, (d) => displayPath(d.path, ctx))) {
        const itemIndent = dirGroup.dir !== null ? "  " : "";
        if (dirGroup.dir !== null) {
          lines.push(rail(style, formatDir(dirGroup.dir, style, pathBudget(ctx?.columns, 3, 0))));
        }
        for (const d of dirGroup.items) {
          const shownPath = dirGroup.dir !== null ? splitDir(displayPath(d.path, ctx)).base : displayPath(d.path, ctx);
          const toolsText = toolNames(d);
          const rest = [
            d.name,
            ...toolsText ? [toolsText] : [],
            clean4(d.message)
          ].join(sep);
          const metaPlain = `${d.rule} ${rest}`;
          const metaStyled = `${paint(style, "info", d.rule)} ${paint(style, "gray", rest)}`;
          const maxPath = pathBudget(ctx?.columns, 3 + itemIndent.length + 2, 2 + Math.min(metaPlain.length, 32));
          const place = formatPath(shownPath, style, { line: d.line, maxWidth: maxPath });
          lines.push(rail(style, `${itemIndent}${mark("info")} ${place}  ${metaStyled}`));
        }
      }
      const more = options.all ? 0 : group.length - INFO_PER_RULE;
      if (more > 0) lines.push(rail(style, `${mark("info")} ${paint(style, "gray", `${rule} ${count(more)} more; --json lists them all`)}`));
    }
  }
  const lost = loads3.same === true && diagnostics.some((d) => d.loss);
  const title = lost ? `${loads3.title}, but not everything arrives: see above` : loads3.title;
  if (diagnostics.length > 0) {
    const titleTone = loads3.differ || lost ? "warn" : "bold";
    lines.push(rail(style), section(style, title, void 0, loads3.differ || lost ? "warn" : "good", titleTone));
  }
  for (const line of loads3.lines) lines.push(rail(style, line));
  const footNotes = [];
  for (const note of notes) footNotes.push(clean4(note));
  if (diagnostics.length === 0 && ignored > 0) footNotes.push(`${plural(ignored, "finding")} ignored by .honorrc.json`);
  const [start, ...others] = launchDirs2;
  if (start !== ".") footNotes.push(`This is for a tool started in ${clean4(start)}/`);
  else if (others.length > 0) footNotes.push(`Problems were looked for from ${plural(launchDirs2.length, "folder")}. The files above are for a tool started in the repo root.`);
  if (scope === "repo") footNotes.push("Your personal files are left out; honor --scope all adds them.");
  lines.push(rail(style));
  for (const line of footNotes) lines.push(rail(style, paint(style, "gray", line)));
  if (footNotes.length > 0) lines.push(rail(style));
  lines.push(frameEnd(style, "honor --list shows every file and why"));
  return `${lines.join("\n")}
`;
}

// src/views/explain.ts
var NOTES = {
  HN101: { why: "A tool reads only the first part of a file and drops the rest, and this file is longer than that. The instructions after the cut never reach the model.", fix: "Shorten the file, or move the later parts into smaller files that the tool loads separately." },
  HN102: { why: "The files a tool always loads add up to more than its combined size cap, so some of them are left out completely. Antigravity then sends only their paths.", fix: "Cut the always-loaded files down, or move detail into files that load only on demand (nested folders, path rules, imports)." },
  HN103: { why: "The always-loaded files are close to the tool's size cap. A small edit could push instructions out.", fix: "Trim the files now, so growth does not silently drop instructions later." },
  HN104: { why: "A file may be cut short, but the tool's documented limit could not be checked against its behaviour.", fix: "Shorten the file below the limit to be safe." },
  HN201: { why: "A file imports another file (for example @path/to/file.md) that does not exist, or that the tool never imports because it is outside the repo, so the imported text is never loaded.", fix: "Fix the path, create the missing file, or remove the import." },
  HN202: { why: "Imports are nested deeper than the tool follows, so the deepest files are never loaded.", fix: "Flatten the chain: import the deep files directly from the first file." },
  HN203: { why: "Files import each other in a loop. The tool stops at the repeat, so nothing is lost, but the loop is usually a mistake.", fix: "Remove one import in the cycle." },
  HN204: { why: "The tool asks for approval before it follows this import or linked rule, so it may not load in unattended runs such as CI. Or a .gitignore leaves the imported file out, so other machines and CI do not have it.", fix: "Approve the import in the tool, or inline the text if it must always load." },
  HN205: { why: "This tool does not expand imports, or not of this type of file, so the imported file is not loaded and the import line is read as plain text. It is a warning when the file is a document, such as .mdx.", fix: "Inline the imported text, or point the tool at the file another way." },
  HN301: { why: "A glob in a rule's front matter matches no file in the repo, so the rule never applies.", fix: "Correct the glob, or delete the rule if the files are gone." },
  HN302: { why: "A rule file's front matter cannot be parsed, so the tool may ignore the settings in it.", fix: "Fix the YAML between the --- lines (quotes, indentation, colons)." },
  HN303: { why: "The front matter has a key the tool does not know, so the setting has no effect.", fix: "Fix the spelling or remove the key." },
  HN304: { why: "A glob in the front matter is not valid for this tool.", fix: "Rewrite the glob in the syntax the tool documents." },
  HN305: { why: "The tool needs a switch (such as alwaysApply, trigger or a description) before a rule is used, and this rule has none that works, so it never applies.", fix: "Add the missing setting to the rule's front matter." },
  HN306: { why: "This tool ignores the globs in the front matter, so the rule loads in every case or never, whatever the globs say.", fix: "No action needed if that is intended; otherwise use the tool's own way of scoping rules." },
  HN401: { why: "An empty or blank file sits where another file would be loaded, and it takes that file's place, so the real instructions are hidden.", fix: "Delete the blank file, or put the instructions in it." },
  HN402: { why: "Separate files (such as CLAUDE.md and AGENTS.md) hold similar text. Tools that read different files see different copies, which drift apart.", fix: "Keep one file and make the other a symlink or an import of it." },
  HN403: { why: "A symbolic link points at a file that does not exist, so nothing loads from it. Or git checked the link out as a text file, as it does on Windows by default, so a tool reads only the path in it.", fix: "Repair the link target, or remove the link. For a link that became text, run git config core.symlinks true and check it out again, or use an import." },
  HN404: { why: "A local (personal, uncommitted) file overrides a committed one, so teammates load different instructions.", fix: "Rename or remove the local file, or move the shared text into the committed file." },
  HN405: { why: "A file could not be read (permissions or a bad encoding), so a tool may skip it. It is a warning when honor itself cannot parse the file, because lists or quotes in it nest too deeply.", fix: "Fix the file's permissions or encoding, or nest it less deeply." },
  HN406: { why: "A tool leaves this file out wherever it is started, because another file switches it off or because it is a rule that links out of the repo. Claude Code reads no AGENTS.md on its own once a CLAUDE.md applies, so an AGENTS.md in a subfolder is lost even if the root CLAUDE.md imports the root AGENTS.md.", fix: "Put a CLAUDE.md beside the file that imports it with @AGENTS.md." },
  HN501: { why: "A single instruction file is large. It uses much of the budget on every run.", fix: "Split it up and keep only what is always needed in the always-loaded file." },
  HN502: { why: "A file loads only when the tool is started in a particular folder, not when it is started at the repo root.", fix: "No action needed if intended. Otherwise move the text to a file that loads from the root." },
  HN601: { why: "A file has HTML comments (<!-- ... -->). Claude Code removes them before the model sees the file, and other tools keep them verbatim, so tools load different text.", fix: "Remove the comments, or move them out of text that a tool should not see, such as a code block or another file." },
  HN602: { why: "A config such as opencode.json lists a remote http(s) URL as an instruction source. It can change at any time and can inject text you have not reviewed.", fix: "Vendor the instructions into the repo, or pin the URL to a source you trust." },
  HN603: { why: "A file contains invisible Unicode characters (bidirectional controls or zero-width characters). They can hide instructions from reviewers while the model reads them.", fix: "Remove the hidden characters from the file. A single leading byte order mark is fine." },
  HN901: { why: "A tool's settings file could not be read or parsed, so honor could not tell what it changes.", fix: "Fix the syntax of the settings file named in the message." },
  HN902: { why: "The installed version of a tool differs from the version honor's rules were verified against, so its behaviour may have changed. It appears only with --detect-versions.", fix: "Check the tool's release notes, or update honor. It never changes the exit code." }
};
function explainData(id) {
  const rule = id.trim().toUpperCase();
  if (!Object.hasOwn(RULES, rule)) return null;
  const { name, severity } = RULES[rule];
  const note = NOTES[rule] ?? { why: `Reported as ${name}.`, fix: "Follow the next step shown with the finding." };
  return { rule, name, severity, ...note, ignore: { rule, path: "path/to/file", reason: "why this is intentional" } };
}
function explainRule(id, style) {
  const data2 = explainData(id);
  if (!data2) return null;
  const snippet = `{ "rule": "${data2.rule}", "path": "path/to/file", "reason": "why this is intentional" }`;
  const sevTone = data2.severity === "error" ? "bad" : data2.severity === "warning" ? "warn" : "info";
  return `${[
    frameTop(style, `${data2.rule} ${data2.name}`, `default severity: ${data2.severity}`),
    rail(style),
    section(style, "Why", void 0, sevTone),
    rail(style, data2.why),
    rail(style),
    section(style, "Fix", void 0, "good"),
    rail(style, data2.fix),
    rail(style),
    subSection(style, 'To accept it, add this under "ignore" in .honorrc.json'),
    rail(style, paint(style, "bold", snippet)),
    rail(style),
    frameEnd(style, "honor --help for all commands")
  ].join("\n")}
`;
}

// src/views/diff.ts
function diff(a4, b, absolute) {
  const rows = /* @__PURE__ */ new Map();
  for (const [side, compiled] of [[0, a4], [1, b]]) {
    for (const unit of compiled.result.units) {
      const key = absolute(compiled, unit.path);
      const row = rows.get(key) ?? { path: unit.path, sides: [null, null] };
      row.sides[side] = unit;
      rows.set(key, row);
    }
  }
  return [...rows.values()];
}
var loads = (side) => side?.status === "LOADED" || side?.status === "TRUNCATED";
var loadedByBoth = (rows) => rows.filter(({ sides }) => sides.every(loads)).length;
var same = ({ sides }) => sides[0]?.status === sides[1]?.status && sides[0] !== null && sides[1] !== null;
var onlyDiffering = (rows) => rows.filter((row) => !same(row));
var diffJson = (all, tools, onlyDiff = false) => ((rows) => ({
  tools,
  files: rows.map(({ path, sides }) => ({
    path,
    statuses: sides.map((side) => side?.status ?? null),
    reasons: sides.map((side) => side?.reason ?? null)
  })),
  loadedByBoth: loadedByBoth(all)
}))(onlyDiff ? onlyDiffering(all) : all);
var STATUS_WORD = {
  LOADED: "loaded",
  TRUNCATED: "truncated",
  CONDITIONAL: "conditional",
  DROPPED: "dropped"
};
function rowGlyph({ sides }, style) {
  if (sides.some((s) => s?.status === "TRUNCATED")) return paint(style, "warn", symbol("TRUNCATED", style));
  if (sides.every(loads)) return paint(style, "good", symbol("LOADED", style));
  if (sides.some(loads)) return paint(style, "warn", style.ascii ? "?" : "\u25CB");
  if (sides.some((s) => s?.status === "CONDITIONAL")) return paint(style, "info", symbol("CONDITIONAL", style));
  const loss = sides.some((s) => s?.reason.kind === "loss");
  return paint(style, loss ? "bad" : "dim", symbol("DROPPED", style));
}
function sideSummary(side, style) {
  if (!side) return { text: "not read", tone: "dim" };
  return { text: `${symbol(side.status, style)} ${STATUS_WORD[side.status]}`, tone: tone(side.status, side.reason.kind) };
}
function diffText(all, a4, b, repoName, style, options = {}, ctx) {
  const rows = (options.onlyDiff ? onlyDiffering(all) : all).map((row) => ({ ...row, path: displayPath(row.path, ctx) }));
  const sep = metaSep(style);
  const both = loadedByBoth(all);
  const { launchDir, target, scope } = a4.result.scenario;
  const started2 = launchDir === "." ? "./" : launchDir;
  const details = `${a4.spec.short} vs ${b.spec.short}${sep}started at: ${started2}${sep}target: ${target ?? "none"}${sep}scope: ${scope}`;
  const lines = [frameTop(style, repoName, details)];
  if (rows.length === 0) {
    lines.push(rail(style), rail(style, paint(style, "dim", all.length === 0 ? "neither tool finds any instruction files" : "no differences: both tools treat every file the same")));
  } else {
    const differing = rows.filter((row) => !same(row));
    const identical = rows.filter((row) => same(row));
    const sections = [
      { title: "Differs", items: differing, sameSection: false },
      { title: "Same in both", items: identical, sameSection: true }
    ].filter((s) => s.items.length > 0);
    for (const part of sections) {
      lines.push(
        rail(style),
        part.sameSection ? subSection(style, part.title, `${count(part.items.length)}`, "good") : section(style, part.title, `${count(part.items.length)}`, "warn")
      );
      for (const group of groupByDir(part.items, (r) => r.path)) {
        const itemIndent = group.dir !== null ? "  " : "";
        if (group.dir !== null) {
          lines.push(rail(style, formatDir(group.dir, style, pathBudget(ctx?.columns, 3, 0))));
        }
        for (const row of group.items) {
          const shownPath = group.dir !== null ? splitDir(row.path).base : row.path;
          const glyph = rowGlyph(row, style);
          let meta;
          if (part.sameSection) {
            meta = paint(style, "dim", `${STATUS_WORD[row.sides[0].status]} in both`);
          } else {
            const left = sideSummary(row.sides[0], style);
            const right = sideSummary(row.sides[1], style);
            meta = `${paint(style, "dim", `${a4.spec.short}: `)}${paint(style, left.tone, left.text)}${paint(style, "dim", `${sep}${b.spec.short}: `)}${paint(style, right.tone, right.text)}`;
          }
          const maxPath = pathBudget(ctx?.columns, 3 + itemIndent.length + 2, 2 + visibleLength(meta));
          const pathText = formatPath(shownPath, style, { maxWidth: maxPath });
          lines.push(rail(style, `${itemIndent}${glyph} ${pathText}  ${meta}`));
        }
      }
    }
  }
  lines.push(rail(style), frameEnd(style, `Loaded by both: ${count(both)} file${both === 1 ? "" : "s"}.`));
  return `${lines.join("\n")}
`;
}

// src/views/summary.ts
var MOST_ROWS = 10;
var MOST_SHARED = 3;
var MOST_NAMES = 4;
var GAP = "   ";
var BAR = 16;
var ROOM_FOR_BAR = 67;
var WIDEST = 97;
var MIN_TABLE_PATH = 20;
var LAYOUTS = ["table", "list", "tools"];
var loads2 = (unit) => unit?.status === "LOADED" || unit?.status === "TRUNCATED";
function fileRows(results, absolute) {
  const files = /* @__PURE__ */ new Map();
  for (const compiled of results) {
    for (const unit of compiled.result.units) {
      const key = absolute(compiled, unit.path);
      const file2 = files.get(key) ?? { path: unit.path, units: /* @__PURE__ */ new Map(), copies: [], keys: [key] };
      file2.units.set(compiled.spec.id, unit);
      files.set(key, file2);
    }
  }
  return [...files.values()];
}
function differences(results, absolute) {
  const differing = [];
  let same2 = 0;
  for (const { path, units } of fileRows(results, absolute)) {
    const loadedBy = results.filter((r) => loads2(units.get(r.spec.id))).map((r) => r.spec.id);
    if (loadedBy.length === 0) continue;
    if (loadedBy.length === results.length) same2++;
    else differing.push({ path, loadedBy, notLoadedBy: results.filter((r) => !loadedBy.includes(r.spec.id)).map((r) => r.spec.id) });
  }
  return { same: same2, differing };
}
var summaryJson = (results, absolute) => {
  const { same: same2, differing } = differences(results, absolute);
  return { budget: budgetJson(results.map((r) => r.result)), differences: { loadedByAll: same2, files: differing } };
};
function joinCopies(files, results, content) {
  const byText = /* @__PURE__ */ new Map();
  const out = [];
  for (const file2 of files) {
    const loadedBy = results.filter((r) => loads2(file2.units.get(r.spec.id)));
    const text = content(loadedBy[0], file2.path)?.replaceAll("\r\n", "\n").trimEnd();
    const same2 = text ? byText.get(text) ?? [] : [];
    const row = same2.find(({ units }) => loadedBy.every((r) => !loads2(units.get(r.spec.id))));
    if (row) {
      for (const { spec } of loadedBy) row.units.set(spec.id, file2.units.get(spec.id));
      row.copies.push(file2.path);
      row.keys.push(...file2.keys);
      continue;
    }
    out.push(file2);
    if (text) byText.set(text, [...same2, file2]);
  }
  return out;
}
var onlyPoints = (text) => text.split("\n").map((line) => line.trim()).every((line) => line === "" || /^#{1,6}\s/.test(line) || line.split(/\s+/).every((word) => word.startsWith("@")));
function foldPointers(files, results, absolute, content) {
  const rows = [...files];
  for (const file2 of files) {
    const readers2 = results.filter((r) => loads2(file2.units.get(r.spec.id)));
    const text = content(readers2[0], file2.path);
    if (text === null || file2.copies.length > 0 || !onlyPoints(text)) continue;
    const wanted = new Set(findImports(text).map((i) => i.path)).size;
    const targets = /* @__PURE__ */ new Set();
    const reached = /* @__PURE__ */ new Set();
    for (const reader of readers2) {
      const from = file2.units.get(reader.spec.id).path;
      for (const unit of reader.result.units) {
        if (unit.importedFrom?.path !== from || !loads2(unit)) continue;
        const key = absolute(reader, unit.path);
        const row = rows.find((other) => other !== file2 && other.keys.includes(key));
        if (!row) continue;
        reached.add(key);
        targets.add(row);
      }
    }
    const complete = wanted > 0 && reached.size === wanted && [...targets].every(({ units }) => readers2.every((r) => loads2(units.get(r.spec.id))));
    if (complete) rows.splice(rows.indexOf(file2), 1);
  }
  return rows;
}
var shortName = ({ spec }) => spec.short;
var alike = (sizes2) => Math.max(...sizes2) - Math.min(...sizes2) <= Math.max(2, Math.max(...sizes2) * 0.02);
function gap(partial, results) {
  const missing = results.map((r) => ({ name: shortName(r), files: partial.filter(({ units }) => !loads2(units.get(r.spec.id))).length })).filter(({ files }) => files > 0);
  if (missing.length === 1) return `${missing[0].name} misses ${plural(missing[0].files, "file")}`;
  if (missing.length === 2 && results.length > 2) return `${missing[0].name} and ${missing[1].name} miss files`;
  return `${plural(partial.length, "file")} ${partial.length === 1 ? "does" : "do"} not load in every tool`;
}
function summaryText(results, absolute, content, style, layout, columns = Infinity, showAll = false, ctx) {
  const innerColumns = Number.isFinite(columns) ? Math.max(36, columns - 3) : Infinity;
  const viewCtx = { ...ctx, columns: innerColumns };
  const rows = fileRows(results, absolute).map((row) => ({ ...row, path: displayPath(row.path, viewCtx) }));
  const found = rows.filter(({ units }) => results.some((r) => loads2(units.get(r.spec.id))));
  const waiting = rows.filter((row) => !found.includes(row) && [...row.units.values()].some((u) => u.status === "CONDITIONAL")).length;
  const joined = joinCopies(found, results, content);
  const loaded = results.length === 1 ? joined : foldPointers(joined, results, absolute, content);
  const shared3 = loaded.filter(({ units }) => results.every((r) => loads2(units.get(r.spec.id))));
  const partial = loaded.filter((row) => !shared3.includes(row));
  const one = results.length === 1 ? shortName(results[0]) : null;
  const all = results.length === 2 ? "Both tools" : `All ${results.length} tools`;
  const more = waiting === 0 ? [] : [
    "",
    paint(style, "dim", `${loaded.length === 0 ? plural(waiting, "file") : `${count(waiting)} more ${waiting === 1 ? "file" : "files"}`} ${waiting === 1 ? "loads" : "load"} only in some folders or for some files.`)
  ];
  if (loaded.length === 0) {
    if (waiting === 0) return { title: "No instruction files found", differ: false, lines: [] };
    return { title: one ? `${one} loads no files at the start` : "No tool loads a file at the start", differ: false, lines: more };
  }
  const even = partial.length === 0 && shared3.every(({ units }) => [...units.values()].every((u) => u.status === "LOADED") && alike([...units.values()].map((u) => u.loaded.estTokens)));
  if (one || even) {
    const title2 = one ? `${one} loads ${plural(loaded.length, "file")}` : `${all} load the same instructions${waiting > 0 ? " at the start" : ""}`;
    return { title: title2, differ: false, ...!one && { same: true }, lines: ["", ...fileList(loaded, results, style, innerColumns, showAll), ...more] };
  }
  const title = partial.length > 0 ? gap(partial, results) : `${all} load the same files, but not the same amount`;
  const picked = pickRows(shared3, partial, showAll);
  const lines = layout === "tools" ? toolRows(shared3, partial, results, style, innerColumns) : (layout === "table" ? fileTable(picked, results, style, innerColumns) : null) ?? groupedList(picked, results, style, innerColumns);
  return { title, differ: partial.length > 0, lines: ["", ...lines, ...more] };
}
var isCut = ({ units }) => [...units.values()].some((u) => u.status === "TRUNCATED");
var sizeOf2 = ({ units }) => Math.max(...[...units.values()].map((u) => u.loaded.estTokens));
var cutMark = (style) => paint(style, "warn", `${symbol("TRUNCATED", style)} cut short`);
var miss = (style) => style.ascii ? "-" : "\u25CB";
var moreFiles = (hidden, style) => hidden > 0 ? [paint(style, "dim", `${count(hidden)} more; honor --json lists them all`)] : [];
var totalsOf = (results) => results.map((r) => r.result.totals.always.estTokens);
var copiesText = ({ copies }) => copies.length > 0 ? ` +${plural(copies.length, "copy").replace(/copys$/, "copies")}` : "";
function label(path, row, style, maxPath) {
  const extra = copiesText(row);
  const budget = maxPath !== void 0 ? Math.max(8, maxPath - extra.length) : void 0;
  const formatted = formatPath(path, style, { maxWidth: budget });
  const text = formatted + (extra ? paint(style, "dim", extra) : "");
  return { width: visibleLength(text), text };
}
function compactFileLines(rows, indent, style, columns) {
  const sep = metaSep(style);
  const out = [];
  for (const group of groupByDir(rows, (r) => r.path)) {
    const itemIndent = group.dir !== null ? `${indent}  ` : indent;
    if (group.dir !== null) {
      out.push(`${indent}${formatDir(group.dir, style, pathBudget(columns, indent.length, 0))}`);
    }
    for (const row of group.items) {
      const cut = isCut(row);
      const glyph = cut ? paint(style, "warn", symbol("TRUNCATED", style)) : paint(style, "good", symbol("LOADED", style));
      const shownPath = group.dir !== null ? splitDir(row.path).base : row.path;
      const extra = copiesText(row);
      const tokShort = tokens(sizeOf2(row));
      const fullMeta = `${tokShort} tokens${cut ? `${sep}cut short` : ""}`;
      const shortMeta = `${tokShort}${cut ? `${sep}cut short` : ""}`;
      const fullFits = !Number.isFinite(columns) || itemIndent.length + 2 + safe(style, shownPath).length + extra.length + 2 + fullMeta.length <= columns;
      const meta = fullFits ? fullMeta : shortMeta;
      const maxPath = pathBudget(columns, itemIndent.length + 2, 2 + meta.length);
      const name = label(shownPath, row, style, maxPath);
      const metaText = cut ? `${paint(style, "dim", fullFits ? `${tokShort} tokens${sep}` : `${tokShort}${sep}`)}${cutMark(style)}` : paint(style, "dim", meta);
      out.push(`${itemIndent}${glyph} ${name.text}  ${metaText}`);
    }
  }
  return out;
}
function fileList(files, results, style, columns, showAll = false) {
  const shown = showAll ? files : files.slice(0, MOST_ROWS);
  const totals = totalsOf(results);
  const lines = compactFileLines(shown, "", style, columns);
  lines.push(...moreFiles(files.length - shown.length, style));
  if (files.length > 1) {
    const text = alike(totals) ? "Total" : "Total, at most";
    lines.push(paint(style, "dim", `${text}  ${tokens(Math.max(...totals))} tokens`));
  }
  return lines;
}
function shortNames(rows) {
  const last = (path) => path.slice(path.lastIndexOf("/") + 1);
  const times = (name) => rows.filter(({ path }) => last(path) === name).length;
  return new Map(rows.map((row) => {
    const name = last(row.path);
    const tells = /[a-z]/.test(name.split(".")[0]) && times(name) === 1;
    return [row, isPersonal(row) && tells ? name : row.path];
  }));
}
var isPersonal = ({ path }) => /^[~$]/.test(path);
var isOutside2 = ({ path }) => /^(?:\.\.\/|\/|[A-Za-z]:)/.test(path);
function pickRows(shared3, partial, showAll = false) {
  const together = shared3.length > MOST_SHARED && partial.length > 0;
  const files = [...together ? [] : shared3, ...partial];
  const shown = showAll ? files : files.slice(0, MOST_ROWS);
  return { shown, hidden: files.length - shown.length, everywhere: together ? shared3.length : 0 };
}
function fileTable({ shown, hidden, everywhere }, results, style, columns) {
  const totals = totalsOf(results).map(count);
  const names = shortNames(shown);
  const many = `${count(everywhere)} files in every tool`;
  const widths = results.map((r, i) => Math.max(shortName(r).length, totals[i].length));
  const toolWidth = widths.reduce((sum2, w2) => sum2 + GAP.length + w2, 0);
  const maxFirstAllowed = Number.isFinite(columns) ? columns - toolWidth : Infinity;
  if (maxFirstAllowed < Math.max("Tokens".length, MIN_TABLE_PATH)) return null;
  const naturalFirst = Math.max("Tokens".length, everywhere > 0 ? many.length : 0, ...shown.map((row) => label(names.get(row), row, style).width));
  const first = Math.min(naturalFirst, maxFirstAllowed);
  const width = first + toolWidth;
  if (width > columns) return null;
  const line = (name, cells) => {
    let out = `${name.text}${" ".repeat(Math.max(0, first - name.width))}`;
    cells.forEach(({ text, look }, i) => {
      const left = Math.floor((widths[i] - text.length) / 2);
      const right = i === cells.length - 1 ? 0 : widths[i] - text.length - left;
      out += `${GAP}${" ".repeat(left)}${look ? paint(style, look, text) : text}${" ".repeat(right)}`;
    });
    return out;
  };
  const plain2 = (text, look = null) => ({ width: text.length, text: look ? paint(style, look, text) : text });
  const rule = paint(style, "dim", (style.ascii ? "-" : "\u2500").repeat(width));
  const missed = results.map((r) => shown.some(({ units }) => !loads2(units.get(r.spec.id))));
  const groups = [
    ["Project", shown.filter((row) => !isPersonal(row) && !isOutside2(row))],
    ["Outside the repo", shown.filter(isOutside2)],
    ["Personal", shown.filter(isPersonal)]
  ].filter(([, rows]) => rows.length > 0);
  const blocks = groups.map(([title, rows]) => [
    ...groups.length > 1 ? [paint(style, "dim", title)] : [],
    ...rows.map((row) => line(label(names.get(row), row, style, first), results.map((r) => {
      const unit = row.units.get(r.spec.id);
      return loads2(unit) ? { text: symbol(unit.status, style), look: tone(unit.status, void 0) } : { text: miss(style), look: "warn" };
    })))
  ]);
  if (everywhere > 0) blocks.unshift([line(plain2(many), results.map(() => ({ text: symbol("LOADED", style), look: "good" })))]);
  return [
    line(plain2(""), results.map((r, i) => ({ text: shortName(r), look: missed[i] && !missed.every(Boolean) ? "warn" : "bold" }))),
    rule,
    ...blocks.flatMap((block, i) => i > 0 ? ["", ...block] : block),
    ...moreFiles(hidden, style),
    rule,
    line(plain2("Tokens", "dim"), totals.map((text) => ({ text, look: "dim" }))),
    "",
    paint(style, "dim", `${symbol("LOADED", style)} loads   ${shown.some(isCut) ? `${symbol("TRUNCATED", style)} cut short   ` : ""}${shown.some(({ units }) => results.some((r) => !loads2(units.get(r.spec.id)))) ? `${miss(style)} misses` : ""}`.trimEnd())
  ];
}
var listed2 = (names) => names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
function groupedList({ shown, hidden, everywhere }, results, style, columns) {
  const heading = (by) => {
    const names = by.map(shortName);
    const without2 = results.filter((r) => !by.includes(r)).map(shortName);
    if (without2.length === 0) return paint(style, "bold", `${results.length === 2 ? "Both tools" : `All ${results.length} tools`} load`);
    if (names.length === 1) return paint(style, "bold", `Only ${names[0]} loads`);
    if (without2.length > 1) return paint(style, "bold", `${listed2(names)} load`);
    return `${paint(style, "bold", "All but ")}${paint(style, "warn", without2[0])}${paint(style, "bold", " load")}`;
  };
  const groups = /* @__PURE__ */ new Map();
  if (everywhere > 0) groups.set(results.map((r) => r.spec.id).join(), { by: results, rows: [] });
  for (const row of shown) {
    const by = results.filter((r) => loads2(row.units.get(r.spec.id)));
    const key = by.map((r) => r.spec.id).join();
    const group = groups.get(key) ?? { by, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  const blocks = [...groups.values()].map(({ by, rows }) => {
    const mark = by.length === results.length ? paint(style, "good", symbol("LOADED", style)) : paint(style, "warn", miss(style));
    return [
      `${mark} ${heading(by)}`,
      ...rows.length === 0 ? [`  ${paint(style, "dim", `${count(everywhere)} files`)}`] : [],
      ...compactFileLines(rows, "  ", style, columns)
    ];
  });
  const lines = blocks.flatMap((block, i) => i > 0 ? ["", ...block] : block).concat(moreFiles(hidden, style));
  const uneven = shown.some(({ units }) => !alike([...units.values()].filter(loads2).map((u) => u.loaded.estTokens)));
  if (!uneven) return lines;
  const totals = totalsOf(results).map(count);
  const [name, size] = [Math.max(...results.map((r) => shortName(r).length)), Math.max(...totals.map((t) => t.length))];
  return [...lines, "", paint(style, "dim", "Tokens in total"), ...results.map((r, i) => `  ${shortName(r).padEnd(name)}  ${paint(style, "dim", totals[i].padStart(size))}`)];
}
function toolRows(shared3, partial, results, style, columns) {
  const files = [...shared3, ...partial];
  const names = shortNames(files);
  const totals = totalsOf(results);
  const [most, name, size] = [Math.max(...totals, 1), Math.max(...results.map((r) => shortName(r).length)), Math.max(...totals.map((t) => count(t).length))];
  const wide = columns >= ROOM_FOR_BAR;
  const [full, empty] = style.ascii ? ["#", "."] : ["\u2501", "\u2500"];
  const tokUnit = wide ? " tok" : "";
  const start = name + 2 + (wide ? BAR + 2 : 0) + size + tokUnit.length + 2;
  const room = Math.max(16, Math.min(columns, WIDEST) - start);
  return results.flatMap((r, i) => {
    const has = files.filter(({ units }) => loads2(units.get(r.spec.id)));
    const lacks = partial.filter((row) => !has.includes(row));
    const look = lacks.length > 0 && results.some((other) => partial.every(({ units }) => loads2(units.get(other.spec.id)))) ? "warn" : "good";
    const words = (rows, before = "") => {
      const parts = rows.slice(0, MOST_NAMES).map((row) => {
        const cut = row.units.get(r.spec.id)?.status === "TRUNCATED" ? ` ${symbol("TRUNCATED", style)} cut short` : "";
        const shownName = safe(style, names.get(row));
        return {
          raw: `${shownName}${cut}`,
          styled: `${formatPath(names.get(row), style, { maxWidth: Math.max(12, room - before.length - cut.length - 1) })}${cut ? paint(style, "warn", cut) : ""}`
        };
      });
      if (rows.length > MOST_NAMES) {
        const more = `${count(rows.length - MOST_NAMES)} more`;
        parts.push({ raw: more, styled: paint(style, "gray", more) });
      }
      return parts.map((part, at2) => {
        const comma = at2 < parts.length - 1 ? "," : "";
        const lead = at2 === 0 ? before : "";
        return { raw: `${lead}${part.raw}${comma}`, styled: `${lead}${part.styled}${comma}` };
      });
    };
    const pieces = [
      ...(has.length > 0 ? words(has) : [{ raw: "nothing", styled: paint(style, "gray", "nothing") }]).map((p) => ({ ...p, space: 1 })),
      ...words(lacks, "").map((p, at2) => ({
        raw: `${at2 === 0 ? `${miss(style)} misses ` : ""}${p.raw}`,
        styled: `${at2 === 0 ? `${paint(style, "warn", miss(style))} ${paint(style, "gray", "misses")} ` : ""}${p.styled}`,
        space: at2 === 0 ? 2 : 1
      }))
    ];
    const lines = [];
    let used = 0;
    for (const { styled, space } of pieces) {
      const len = visibleLength(styled);
      if (lines.length === 0 || used + space + len > room) {
        lines.push(styled);
        used = len;
      } else {
        lines[lines.length - 1] += " ".repeat(space) + styled;
        used += space + len;
      }
    }
    const filled = totals[i] === 0 ? 0 : Math.max(1, Math.round(totals[i] / most * BAR));
    const bar = wide ? `${paint(style, look, full.repeat(filled))}${filled < BAR ? paint(style, "gray", empty.repeat(BAR - filled)) : ""}  ` : "";
    const tokText = paint(style, "gray", `${count(totals[i]).padStart(size)}${tokUnit}`);
    const head = `${paint(style, "bold", shortName(r))}${" ".repeat(name - shortName(r).length)}  ${bar}${tokText}  `;
    return lines.map((text, at2) => (at2 === 0 ? head : " ".repeat(start)) + text);
  });
}

// src/views/why.ts
var SHOWN = 100;
var STATUS_WORD2 = {
  LOADED: "loaded",
  TRUNCATED: "truncated",
  CONDITIONAL: "conditional",
  DROPPED: "dropped"
};
function excerpt({ text, at: at2 }, maxLen = SHOWN, ascii = false) {
  const limit = Math.max(24, maxLen);
  const ellipsis = ascii ? "..." : "\u2026";
  const line = text.replace(/^\ufeff/, "").trim();
  if (line.length <= limit) return line;
  const start = Math.max(0, Math.min(at2 - Math.floor(limit / 3), text.length - limit));
  const part = text.slice(start, start + limit).replace(/^[\udc00-\udfff]|[\ud800-\udbff]$/g, "").trim();
  return `${start > 0 ? ellipsis : ""}${part}${start + limit < text.length ? ellipsis : ""}`;
}
function reason(fate, name) {
  const { unit, status, lost } = fate;
  if (!unit) return null;
  if (lost === "cut") {
    const cut = unit.truncation;
    const limit = cut.unit === "bytes" ? ` (${cap(cut)})` : "";
    return status === "TRUNCATED" ? `partly lost: the cut falls inside this text${limit}` : `lost: past the cut at line ${count(cut.cutLine)}${limit}`;
  }
  if (lost === "removed") {
    return `${status === "TRUNCATED" ? "partly lost" : "lost"}: ${name} removes comments, frontmatter and outer blank space before loading`;
  }
  const why2 = unit.status === "TRUNCATED" ? null : explain(unit, name);
  if (!fate.mayBeCut) return why2;
  const { min, max } = unit.caveat.params;
  return `${why2 ? `${why2}; ` : ""}may be cut: the limit is ${count(min)} to ${count(max)} characters, depending on the model`;
}
function fateSignature(match, specs2) {
  return match.tools.map((f) => `${f.tool}:${f.status ?? "none"}:${f.lost ?? ""}:${reason(f, specs2.get(f.tool).name) ?? ""}`).join("|");
}
function whyText({ matches, filesSearched }, query, compiled, repoName, style, ctx) {
  const clean4 = (text) => safe(style, text);
  const sep = metaSep(style);
  const c = chrome(style);
  const files = (n) => `${count(n)} instruction file${n === 1 ? "" : "s"}`;
  if (matches.length === 0) return `No match for "${clean4(query)}" in the ${files(filesSearched)} found.
`;
  const specs2 = new Map(compiled.map((item) => [item.spec.id, item.spec]));
  const shortName2 = (id) => specs2.get(id).short;
  const lines = [header(compiled[0].result, repoName, style)];
  const byFile = /* @__PURE__ */ new Map();
  for (const match of matches) {
    const list = byFile.get(match.path);
    if (list) list.push(match);
    else byFile.set(match.path, [match]);
  }
  const maxExcerpt = ctx?.columns && Number.isFinite(ctx.columns) ? Math.min(SHOWN, Math.max(24, ctx.columns - 14)) : SHOWN;
  for (const [filePath, fileMatches] of byFile) {
    const clusters = [];
    for (const m of fileMatches) {
      const sig = fateSignature(m, specs2);
      const existing = clusters.find((cl) => cl.sig === sig);
      if (existing) existing.items.push(m);
      else clusters.push({ sig, items: [m] });
    }
    const shownFile = displayPath(filePath, ctx);
    for (const cluster of clusters) {
      const single = cluster.items.length === 1;
      const headLine = single ? cluster.items[0].line : null;
      const loc = formatPath(shownFile, style, { line: headLine, maxWidth: pathBudget(ctx?.columns, 3, 0) });
      const activeCount = cluster.items[0].tools.filter((f) => f.status === "LOADED" || f.status === "TRUNCATED").length;
      const headTone = activeCount > 0 ? "good" : cluster.items[0].tools.some((f) => f.status === "CONDITIONAL") ? "info" : "warn";
      lines.push(rail(style), `${paint(style, headTone, c.step)}  ${loc}`);
      const lineNumWidth = single ? 0 : Math.max(...cluster.items.map((m) => `L${m.line}`.length));
      for (const m of cluster.items) {
        const snippet = clean4(excerpt(m, maxExcerpt - lineNumWidth, style.ascii));
        const highlighted = highlightMatch(style, snippet, clean4(query));
        if (single) {
          lines.push(rail(style, `${paint(style, "gray", '"')}${highlighted}${paint(style, "gray", '"')}`));
        } else {
          const tag = paint(style, "info", `L${m.line}`.padEnd(lineNumWidth));
          lines.push(rail(style, `${tag}  ${highlighted}`));
        }
      }
      const fates = cluster.items[0].tools;
      const active = fates.filter((f) => f.status !== null);
      const unread = fates.filter((f) => f.status === null);
      const width = active.length > 0 ? Math.max(...active.map((f) => shortName2(f.tool).length)) : 0;
      for (const fate of active) {
        const name = specs2.get(fate.tool).name;
        const why2 = reason(fate, name);
        const kind = fate.lost ? "loss" : fate.unit?.reason.kind;
        const statusTone = tone(fate.status, kind);
        const glyph = paint(style, statusTone, symbol(fate.status, style));
        const toolLabel = statusTone === "dim" ? paint(style, "gray", shortName2(fate.tool).padEnd(width)) : paint(style, "bold", shortName2(fate.tool).padEnd(width));
        const statusText = paint(style, statusTone === "dim" ? "gray" : statusTone, STATUS_WORD2[fate.status]);
        const trail = why2 ? `${paint(style, "gray", sep)}${paint(style, "gray", clean4(why2))}` : "";
        lines.push(rail(style, `${glyph} ${toolLabel}  ${statusText}${trail}`));
      }
      if (unread.length > 0) {
        const names = unread.map((f) => shortName2(f.tool)).join(", ");
        lines.push(rail(style, paint(style, "gray", `- not read: ${names}`)));
      }
    }
  }
  const withStatus = (...wanted) => [...specs2.keys()].filter((id) => matches.some((m) => m.tools.some((t) => t.tool === id && wanted.includes(t.status))));
  const loaded = withStatus("LOADED");
  const partly = withStatus("TRUNCATED").filter((id) => !loaded.includes(id));
  const conditional = withStatus("CONDITIONAL").filter((id) => !loaded.includes(id) && !partly.includes(id));
  const places2 = new Set(matches.map((m) => m.path)).size;
  const summary = [
    `${count(matches.length)} match${matches.length === 1 ? "" : "es"} in ${files(places2).replace("instruction ", "")}.`,
    loaded.length > 0 ? `Loaded by ${loaded.map(shortName2).join(", ")}.` : specs2.size === 1 ? "Not loaded." : "No tool loads it.",
    partly.length > 0 ? `Partly loaded by ${partly.map(shortName2).join(", ")}.` : "",
    conditional.length > 0 ? `Conditional for ${conditional.map(shortName2).join(", ")}.` : ""
  ];
  lines.push(rail(style));
  for (const { id, claim } of assumptionsIn(matches, compiled)) lines.push(rail(style, paint(style, "gray", `assumed (${id}): ${clean4(claim)} ${assumptionLink(id)}`)));
  for (const note of new Set(compiled.flatMap((c2) => c2.result.notes))) lines.push(rail(style, paint(style, "gray", `note: ${clean4(note)}`)));
  lines.push(frameEnd(style, summary.filter(Boolean).join(" ")));
  return `${lines.join("\n")}
`;
}
function whyJson({ matches, filesSearched }, compiled) {
  return {
    filesSearched,
    matches: matches.map(({ path, line, outsideRepo, text, tools }) => ({
      path,
      line,
      outsideRepo,
      ...!outsideRepo && { text },
      tools: tools.map(({ tool, status, lost, mayBeCut, unit }) => ({
        tool,
        status,
        ...lost && { lost },
        ...mayBeCut && { mayBeCut },
        ...unit && { fileStatus: unit.status, when: unit.when, reason: unit.reason },
        ...unit?.truncation && { truncation: unit.truncation },
        ...unit?.importedFrom && { importedFrom: unit.importedFrom }
      }))
    })),
    assumptions: assumptionsIn(matches, compiled).map((a4) => a4.id),
    notes: [...new Set(compiled.flatMap((c) => c.result.notes))]
  };
}

// src/views/wrap.ts
var LEAST = 40;
var SGR2 = /\u001b\[\d+m/g;
var visible = (text) => text.replace(SGR2, "").length;
function activeSgr(text) {
  let codes = [];
  for (const [seq2] of text.matchAll(SGR2)) {
    if (seq2 === "\x1B[0m") codes = [];
    else codes.push(seq2);
  }
  return codes.join("");
}
function wrap(text, columns) {
  const most = Math.max(LEAST, columns);
  return text.split("\n").map((line) => visible(line) <= most ? line : wrapLine(line, most)).join("\n");
}
function wrapLine(line, most) {
  const railMatch = /^((?:\u001b\[\d+m)*)([│|◆◇┌*o+])((?:\u001b\[\d+m)*)( +)/.exec(line);
  if (railMatch) {
    const [, openSgr, glyph, closeSgr, railSpaces] = railMatch;
    const isAscii = glyph === "|" || glyph === "*" || glyph === "o" || glyph === "+";
    const hasColour = openSgr !== "" || closeSgr !== "";
    const barChar = isAscii ? "|" : "\u2502";
    const barToken = hasColour ? `\x1B[90m${barChar}\x1B[0m` : barChar;
    const body = line.slice(railMatch[0].length);
    const bodyIndent = Math.min(railSpaces.length, Math.floor(most / 3));
    const contPrefix = `${barToken}${" ".repeat(bodyIndent)}`;
    return wrapWords(body, railMatch[0], contPrefix, most);
  }
  const [leading, spaces] = /^(?:\u001b\[\d+m)*( *)/.exec(line);
  const indent = spaces.length >= 4 ? spaces.slice(0, most / 2) : `${spaces}    `;
  return wrapWords(line.slice(leading.length), leading, indent, most);
}
function wrapWords(rest, firstPrefix, contPrefix, most) {
  const out = [];
  let current = firstPrefix;
  let state = activeSgr(firstPrefix);
  let started2 = false;
  for (const [, space, word] of rest.matchAll(/( *)([^ ]+)/g)) {
    if (started2 && visible(current) + space.length + visible(word) > most) {
      out.push(state ? `${current}\x1B[0m` : current);
      current = `${contPrefix}${state}${word}`;
    } else {
      current += space + word;
    }
    state = activeSgr(`${state}${word}`);
    started2 = true;
  }
  return [...out, current].join("\n");
}

// src/cli/main.ts
var EXIT = { ok: 0, errors: 1, warnings: 2, noMatch: 3, usage: 64, noInput: 66, internal: 70 };
var Failure = class extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.code = code;
  }
};
var usage = (message) => new Failure(EXIT.usage, message);
var OWN_FLAGS = { strict: "check", "fail-on-dropped": "check", layout: "check", all: "check", quiet: "check", "only-errors": "check", "detect-versions": "check", "only-diff": "diff", worst: "budget" };
var HELP = `honor shows which agent instructions each coding tool really loads.

Usage
  honor                            in a terminal, open a menu of everything below;
                                   in CI, hooks and pipes, run the check
  honor --check [options]          look for lost instructions in every folder, and show
                                   which files each tool loads
  honor --list [target]            list what each tool loads, and why the rest is left out
  honor --diff <a,b>               compare which files two tools load
  honor --find <text> [target]     find a rule and see which tools get it
  honor --budget                   how much each tool always loads
  honor --explain <rule>           what a rule such as HN201 means, and how to ignore it (works offline)

  target             a file or folder being worked on (with --list and --find)

Options
  --tool <list>      tools to show: ${specs.map((s) => s.id).join(", ")} (default: all)
                     grok-build  the Grok Build app, formerly Cursor
                     antigravity  the agy program and the Antigravity app
  --cwd <dir>        folder the agent is started in (default: repo root)
  --root <dir>       repo root (default: nearest folder with .git)
  --scope repo|all   repo ignores home files and anything above the repo
                     (default: repo for the check; otherwise all, or repo when CI is set)
  --layout <name>    how the check shows what each tool loads: table (default),
                     list or tools; "layout" in ~/.honorrc.json keeps your choice
  --all              show every finding and every file, without the usual limits (the check)
  --quiet            show only errors; the exit code still counts everything (the check)
  --only-errors      the same as --quiet
  --detect-versions  also note tools whose installed version differs from the verified one (HN902, info only;
                     reads the tool's files, runs no program; the check)
  --only-diff        hide files that both tools load the same way (with --diff)
  --worst            with --budget, show the folder where each tool loads the most
  --strict           exit 2 when the check has warnings
  --fail-on-dropped  exit 1 on any loss, even one reported as a warning
  --format <name>    text (default), json, github or sarif; github and sarif are for the check
                     github prints workflow annotations and fills $GITHUB_STEP_SUMMARY; sarif prints SARIF 2.1.0
  --json             print JSON, the same as --format json
  --color auto|always|never
  --ascii            use plain ASCII symbols
  --version, --help

Exit codes: 0 ok, 1 the check found errors, 2 --strict and the check found warnings, 3 --find found no match,
  64 bad arguments, 66 path not found or unusable, 70 internal error
`;
function main(argv, io2) {
  try {
    const { text, code } = run(argv, io2);
    const columns = io2.tty ? io2.columns || 80 : void 0;
    io2.out(columns && formatOf(argv) === "text" ? wrap(text, columns) : text);
    return code;
  } catch (error) {
    const code = error instanceof Failure ? error.code : error instanceof RcError ? EXIT.noInput : EXIT.internal;
    const message = error instanceof Error ? error.message : String(error);
    const format2 = formatOf(argv);
    if (format2 === "json") io2.out(json({ schema: 1, exitCode: code, error: message }));
    else if (format2 === "github") io2.out(`::error title=honor::${message.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")}
`);
    else if (format2 === "sarif") io2.out(json({ ...sarifJson({ diagnostics: [], notes: [], version: package_default.version }), runs: [{ tool: { driver: { name: "honor", version: package_default.version } }, results: [], invocations: [{ executionSuccessful: false, exitCode: code, toolExecutionNotifications: [{ level: "error", message: { text: message } }] }] }] }));
    else io2.err(`honor: ${code === EXIT.internal ? "internal error: " : ""}${message}
`);
    return code;
  }
}
var ok = (text) => ({ text, code: EXIT.ok });
var json = (value) => `${JSON.stringify(value, null, 2)}
`;
function run(argv, given) {
  const parsed = parse5(argv);
  const { positionals } = parsed;
  const { tool: tools, ...others } = parsed.values;
  const values = { ...others, ...tools && { tool: tools.join(",") } };
  if (values.version) return ok(`${package_default.version}
`);
  if (values.help) return ok(HELP);
  const format2 = oneOf("--format", values.format ?? (values.json ? "json" : "text"), ["text", "json", "github", "sarif"]);
  if (values.json && values.format !== void 0 && values.format !== "json") throw usage(`--json cannot be combined with --format ${values.format}`);
  values.json = format2 === "json";
  if (values.explain !== void 0) {
    if (Object.keys(values).some((k) => k !== "explain" && k !== "json" && k !== "format" && k !== "color" && k !== "ascii") || positionals.length > 0) throw usage("--explain stands alone; it only takes --json, --color and --ascii");
    const colour2 = oneOf("--color", values.color ?? "auto", ["auto", "always", "never"]);
    const auto2 = given.tty && !given.env.NO_COLOR && given.env.TERM !== "dumb";
    const style2 = { ascii: values.ascii ?? needsAscii(given), colour: colour2 === "always" || colour2 === "auto" && auto2 };
    const data2 = explainData(values.explain);
    if (data2 === null) throw usage(`unknown rule ${values.explain}; rules look like HN201`);
    return ok(values.json ? json({ schema: 1, honor: package_default.version, command: "explain", exitCode: EXIT.ok, ...data2 }) : explainRule(values.explain, style2));
  }
  const io2 = { ...given, fs: cachedFs(given.fs) };
  const modes = ["check", "list", "diff", "find", "budget"].filter((m) => values[m] !== void 0);
  if (modes.length > 1) throw usage(`${modes.map((m) => `--${m}`).join(" and ")} cannot be used together`);
  const command = modes[0] ?? "check";
  for (const [flag, owner] of Object.entries(OWN_FLAGS)) {
    if (flag in values && owner !== command) throw usage(`--${flag} only applies to the check, which runs when no other mode is given`);
  }
  if (command !== "check" && (format2 === "github" || format2 === "sarif")) throw usage(`--format ${format2} only applies to the check, which runs when no other mode is given`);
  const query = command === "find" ? values.find : null;
  if (query !== null && (query.trim() === "" || /[\r\n]/.test(query))) throw usage("--find needs the text to look for, on one line");
  const [target, ...rest] = positionals;
  if (target === "check" && command === "check") throw usage("there is no check command; use honor --check");
  if (target !== void 0 && command !== "list" && command !== "find") throw usage(`a target only works with --list or --find`);
  if (rest.length > 0) throw usage(`only one target is allowed${query === null ? "" : "; put quotes around the text to look for"}`);
  const colour = oneOf("--color", values.color ?? "auto", ["auto", "always", "never"]);
  if (command === "diff" && values.tool !== void 0) throw usage("--diff names its own two tools, so leave out --tool");
  const layout = values.layout === void 0 ? null : oneOf("--layout", values.layout, [...LAYOUTS]);
  const pair = command === "diff" ? choosePair(values.diff) : null;
  const flagged = pair ?? (values.tool === void 0 ? null : chooseTools(values.tool));
  const scenario = findScenario(io2, { ...values, target, scope: values.scope ?? (command === "check" ? "repo" : void 0) });
  const auto = io2.tty && !io2.env.NO_COLOR && io2.env.TERM !== "dumb";
  const style = { ascii: values.ascii ?? needsAscii(io2), colour: colour === "always" || colour === "auto" && auto };
  const columns = io2.tty ? io2.columns || 80 : Infinity;
  const slashCwd = io2.platform === "win32" ? io2.cwd.replaceAll("\\", "/") : io2.cwd;
  const displayCwd = (() => {
    try {
      return io2.fs.realpath(slashCwd);
    } catch {
      return slashCwd;
    }
  })();
  const viewCtx = { cwd: displayCwd, root: scenario.root, columns };
  const repoName = basename(scenario.root) || scenario.root;
  const print = (code2, fields) => json({ schema: 1, honor: package_default.version, command, exitCode: code2, ...fields });
  if (command === "check") {
    const rc = loadRc(io2.fs, scenario.root, specs.map((s) => s.id), LAYOUTS);
    const chosen = flagged ?? (rc.tools ? specs.filter((s) => rc.tools.includes(s.id)) : specs);
    const found2 = check(io2, chosen, { root: scenario.root, scope: scenario.scope, ...values.cwd !== void 0 && { launchDir: scenario.launchDir } });
    const versions = values["detect-versions"] ? versionDiagnostics(io2, chosen) : [];
    const { kept, ignored, unused } = applyIgnores([...found2.diagnostics, ...versions], rc.ignore);
    const whole = values.tool === void 0 && values.cwd === void 0;
    const isCi = io2.env.CI !== void 0 && !["", "0", "false"].includes(io2.env.CI);
    const skipOwn = io2.home === null || format2 !== "text" || scenario.scope === "repo" || isCi || io2.home === scenario.root || layout !== null;
    const own = skipOwn ? { layout: null, note: null } : tryLoadOwnLayout(io2.fs, io2.home, LAYOUTS);
    const result = { ...found2, diagnostics: kept, notes: [...whole ? [...found2.notes, ...unused] : found2.notes, ...own.note === null ? [] : [own.note]] };
    const summary = summarise(kept, ignored);
    const code2 = summary.errors > 0 || values["fail-on-dropped"] && kept.some((d) => d.loss) ? EXIT.errors : values.strict && summary.warnings > 0 ? EXIT.warnings : EXIT.ok;
    const { launchDirs: launchDirs2, diagnostics, notes } = result;
    const absolute = ({ spec }, path) => absolutePath(io2, spec, scenario, path);
    const content = (of, path) => {
      try {
        return decode(io2.fs.readFile(absolute(of, path)));
      } catch {
        return null;
      }
    };
    const shape = layout ?? own.layout ?? rc.layout ?? "table";
    if (format2 === "github") {
      if (io2.env.GITHUB_STEP_SUMMARY) io2.writeSummary?.(githubStepSummary({ repo: repoName, scope: scenario.scope, tools: chosen.length, diagnostics, notes, ignored }));
      return { code: code2, text: githubAnnotations(diagnostics, notes) };
    }
    if (format2 === "sarif") return { code: code2, text: json(sarifJson({ diagnostics, notes, version: package_default.version })) };
    const text = values.json ? print(code2, { scope: scenario.scope, tools: chosen.map((s) => s.id), launchDirs: launchDirs2, summary, diagnostics, notes, ...summaryJson(found2.atStart, absolute) }) : checkText({ ...result, specs: chosen, scope: scenario.scope, ignored, loads: summaryText(found2.atStart, absolute, content, style, shape, columns, values.all === true, viewCtx) }, repoName, style, { all: values.all === true, quiet: values.quiet === true || values["only-errors"] === true }, viewCtx);
    return { code: code2, text };
  }
  if (command === "budget" && values.worst) {
    const chosen = flagged ?? specs;
    const worst = check(io2, chosen, { root: scenario.root, scope: scenario.scope }).launchDirs.map((dir) => ({
      launchDir: dir,
      contexts: chosen.map((spec) => compile(io2, spec, { root: scenario.root, launchDir: join(scenario.root, dir), scope: scenario.scope }))
    }));
    return ok(values.json ? print(EXIT.ok, { scope: scenario.scope, budgets: budgetWorstJson(worst) }) : budgetWorstText(worst, chosen, repoName, style, viewCtx));
  }
  const results = (flagged ?? specs).map((spec) => ({ spec, result: compile(io2, spec, scenario) }));
  if (command === "budget") {
    return ok(values.json ? print(EXIT.ok, { scenario: results[0].result.scenario, budgets: budgetJson(results.map((r) => r.result)) }) : budgetText(results, repoName, style, viewCtx));
  }
  if (pair) {
    const [a4, b] = [results[0], results[1]];
    const rows = diff(a4, b, ({ spec }, path) => absolutePath(io2, spec, scenario, path));
    return ok(values.json ? print(EXIT.ok, { scenario: a4.result.scenario, ...diffJson(rows, pair.map((s) => s.id), values["only-diff"] === true) }) : diffText(rows, a4, b, repoName, style, { onlyDiff: values["only-diff"] === true }, viewCtx));
  }
  if (query === null) {
    return ok(values.json ? print(EXIT.ok, { contexts: results.map((r) => r.result) }) : compileText(results, repoName, style, viewCtx));
  }
  const found = why(io2, scenario, results, query);
  const code = found.matches.length > 0 ? EXIT.ok : EXIT.noMatch;
  return { code, text: values.json ? print(code, whyJson(found, results)) : whyText(found, query, results, repoName, style, viewCtx) };
}
function parse5(argv) {
  const text = { type: "string" };
  const flag = { type: "boolean" };
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: { check: flag, all: flag, quiet: flag, "only-errors": flag, "only-diff": flag, worst: flag, explain: text, "detect-versions": flag, tool: { ...text, multiple: true }, diff: text, find: text, list: flag, budget: flag, cwd: text, root: text, scope: text, color: text, layout: text, json: flag, format: text, ascii: flag, strict: flag, "fail-on-dropped": flag, version: flag, help: { ...flag, short: "h" } }
    });
  } catch (error) {
    throw usage(error.message);
  }
}
function oneOf(flag, value, allowed) {
  const match = allowed.find((a4) => a4 === value);
  if (match === void 0) throw usage(`${flag} must be ${allowed.join(", ")}; got ${value}`);
  return match;
}
function chooseTools(list) {
  const ids = new Set(list.split(",").map((id) => id.trim()).filter(Boolean));
  if (ids.size === 0) throw usage("--tool needs at least one tool");
  if (ids.has("all")) return specs;
  for (const id of ids) {
    if (specs.some((s) => s.id === id)) continue;
    const available = specs.map((s) => s.id).join(", ");
    throw usage(`unknown tool ${id}; available: ${available}`);
  }
  return specs.filter((s) => ids.has(s.id));
}
function choosePair(list) {
  const ids = list.split(",").map((id) => id.trim());
  if (ids.length !== 2 || ids[0] === ids[1] || ids.includes("all")) throw usage("--diff needs two different tools, such as --diff claude,codex");
  return ids.flatMap((id) => chooseTools(id));
}
function needsAscii({ tty, env, platform }) {
  if (!tty) return false;
  const locale = env.LC_ALL || env.LC_CTYPE || env.LANG;
  return env.TERM === "dumb" || platform !== "win32" && locale !== void 0 && locale !== "" && !/utf-?8/i.test(locale);
}
function findScenario(io2, given) {
  const slash = (path) => io2.platform === "win32" ? path.replaceAll("\\", "/") : path;
  const here = slash(io2.cwd);
  const directory = (path) => {
    const at2 = join(here, slash(path));
    const kind = io2.fs.stat(at2);
    if (kind === null) throw new Failure(EXIT.noInput, `${path} does not exist`);
    if (kind !== "dir") throw new Failure(EXIT.noInput, `${path} is not a directory`);
    return io2.fs.realpath(at2);
  };
  const cwd = given.cwd === void 0 ? void 0 : directory(given.cwd);
  const from = cwd ?? directory(".");
  const gitRoot = given.root === void 0 ? ancestors(from).find((dir) => io2.fs.stat(join(dir, ".git")) !== null) : void 0;
  const root = given.root === void 0 ? gitRoot ?? from : directory(given.root);
  if (given.root === void 0 && gitRoot === void 0) {
    const sameDir = (a4, b) => io2.platform === "win32" ? a4.toLowerCase() === b.toLowerCase() : a4 === b;
    const homeDir = io2.home ? (() => {
      try {
        return io2.fs.realpath(slash(io2.home));
      } catch {
        return slash(io2.home);
      }
    })() : null;
    if (homeDir !== null && sameDir(root, homeDir)) {
      throw usage("refusing to scan your home directory without a .git folder; run honor inside a project or pass --root <dir>");
    }
    if (parent(root) === null) {
      throw usage("refusing to scan the filesystem root without a .git folder; run honor inside a project or pass --root <dir>");
    }
  }
  const launchDir = cwd ?? root;
  if (isOutside(relative(root, launchDir))) throw usage("--cwd must be inside the repo root");
  const ci = io2.env.CI !== void 0 && !["", "0", "false"].includes(io2.env.CI);
  const scope = oneOf("--scope", given.scope ?? (ci ? "repo" : "all"), ["repo", "all"]);
  const scenario = { root, launchDir, scope };
  if (given.target !== void 0) {
    const at2 = join(here, slash(given.target));
    if (io2.fs.stat(at2) === null) throw new Failure(EXIT.noInput, `${given.target} does not exist`);
    const folder = parent(at2);
    scenario.target = folder === null || io2.fs.stat(at2) === "dir" ? io2.fs.realpath(at2) : join(io2.fs.realpath(folder), basename(at2));
    if (isOutside(relative(root, scenario.target))) throw usage(`${given.target} is outside the repo root`);
  }
  return scenario;
}
function formatOf(argv) {
  const at2 = argv.findIndex((a4) => a4 === "--format" || a4.startsWith("--format="));
  const given = at2 < 0 ? void 0 : argv[at2].includes("=") ? argv[at2].slice(9) : argv[at2 + 1];
  if (given === "json" || given === "github" || given === "sarif") return given;
  return given === void 0 && argv.includes("--json") ? "json" : "text";
}

// src/cli/node-fs.ts
import { readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
var toSlash = (path) => process.platform === "win32" ? path.replaceAll("\\", "/") : path;
var nodeFs = {
  stat(path) {
    try {
      const stats = statSync(path);
      return stats.isFile() ? "file" : stats.isDirectory() ? "dir" : "other";
    } catch {
      return null;
    }
  },
  readFile: (path) => readFileSync(path),
  realpath: (path) => toSlash(realpathSync.native(path)),
  readdir: (path) => readdirSync(path, { withFileTypes: true }).map((entry) => ({
    name: entry.name,
    kind: entry.isSymbolicLink() ? "link" : entry.isDirectory() ? "dir" : entry.isFile() ? "file" : "other"
  }))
};

// src/cli/wants-menu.ts
function wantsMenu(at2) {
  const ci = at2.env.CI !== void 0 && !["", "0", "false"].includes(at2.env.CI);
  return at2.args === 0 && at2.stdin && at2.stdout && !ci;
}

// src/cli/bin.ts
process.stdout.on("error", (error) => {
  if (error.code !== "EPIPE" && error.code !== "EOF") process.exitCode = 70;
});
var args = process.argv.slice(2);
var io = {
  fs: nodeFs,
  cwd: process.cwd(),
  home: toSlash(homedir()) || null,
  env: process.env,
  platform: process.platform === "win32" || process.platform === "darwin" ? process.platform : "linux",
  tty: process.stdout.isTTY === true,
  columns: process.stdout.columns,
  out: (text) => void process.stdout.write(text),
  err: (text) => void process.stderr.write(text),
  // The one file honor ever writes to: the job summary that GitHub Actions names, for --format github.
  writeSummary: (markdown3) => {
    try {
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown3);
    } catch (error) {
      process.stderr.write(`honor: could not write the job summary: ${error.message}
`);
    }
  }
};
if (wantsMenu({ args: args.length, stdin: process.stdin.isTTY === true, stdout: io.tty, env: process.env })) {
  const repoName = basename(toSlash(io.cwd)) || toSlash(io.cwd);
  import("./terminal.mjs").then(
    ({ runMenu }) => runMenu(io, {
      main,
      ascii: needsAscii(io),
      repoName,
      tools: specs.map((s) => ({ id: s.id, name: s.name, short: s.short })),
      rules: Object.entries(RULES).map(([id, info]) => ({ id, name: info.name, severity: info.severity }))
    })
  ).then(
    (code) => process.exitCode = code,
    (error) => {
      io.err(`honor: internal error: ${error.message}
`);
      process.exitCode = 70;
    }
  );
} else process.exitCode = main(args, io);
