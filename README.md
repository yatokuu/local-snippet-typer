# Local Snippet Typer

A Firefox extension that replays code you save locally into supported editors as you press keys. It includes no saved problems, solutions, snippets, or personal code.

## Supported editors

- LeetCode: Monaco editor, keyed by the current problem URL slug.
- Programiz Python online compiler: CodeMirror 6, key `programiz-python`.
- SQLiteOnline: CodeMirror 5, key `sqliteonline` (shared across SQL tabs).

## Install

1. Download or clone this repository.
2. In Firefox, open `about:debugging#/runtime/this-firefox`.
3. Choose **Load Temporary Add-on**, then `extension/manifest.json`.
4. Refresh existing coding tabs.

Temporary add-ons must be loaded again after Firefox restarts. Permanent installation in standard Firefox requires Mozilla signing. Keep the same extracted folder and export a backup before removing an installation.

## Save your own code

Click the extension toolbar button to open settings. Under **Detect a missing section**, enter a supported page URL or key, paste the complete editor contents, and click **Save complete solution**. All code fields start empty.

Alternatively, use the JSON dictionary at the top for fixed snippets: keys are problem slugs or the compiler keys above; values are code strings. Full solutions take priority over fixed snippets.

## Type

1. Place the cursor exactly at missing text.
2. Press **F8** (or **Fn + F8** on a Mac) to enable replay.
3. Press ordinary keys. Each press inserts one saved character, including a space. You can press a letter key to insert a saved space; spaces do not get skipped with the next letter.

A newline consumes one keypress and includes the saved indentation. A blank line requires another keypress. Space, Enter, and Tab also advance the saved text while replay is active.

- **F8** again or **Escape** disables replay.
- **Option + Shift + W** and **Control + Option + W** are alternative activation shortcuts.
- **Delete / Backspace** deletes normally, then re-detects the missing text so typing can continue.
- Arrow keys and clicks inside the editor re-detect the missing section at the new cursor. Replay remains enabled between gaps.
- Switching tabs, leaving the editor, or reloading the page requires activation again.
- **Control + Option + R** resets fixed-snippet progress without removing editor text.

If typing does not activate, check **Activation diagnostics** in settings.

## Limits and storage

Complete-solution detection supports deletions, including multiple separate gaps. Other edits can prevent matching. A starter-template fallback tolerates whitespace differences and Python `list` / `List` annotation spelling when the text on both sides of the cursor matches the saved prefix and suffix. Repeated text can make gap locations ambiguous; very large comparisons are rejected.

This extension depends on editor internals and may need updates when supported sites change. It does not generate solutions, execute code, submit answers, or make network requests. Code, progress, and diagnostic URLs are saved in Firefox extension local storage. Exported backups contain your saved code; keep them outside this repository.

## Development checks

Requires Node.js; no packages to install:

```sh
node --check extension/content.js
node --check extension/options.js
node --check extension/background.js
node tests/replay.test.cjs
```

Tests use synthetic strings and a mocked editor to exercise spacing, newline indentation, cursor movement, deletion, click repositioning, and pause behavior. Live editor compatibility requires separate browser checks.
