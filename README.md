# Polywick Single-File Markdown Kanban

Polywick Single-File Markdown Kanban is a local-first Visual Studio Code editor for a
Kanban board stored in one Markdown file. Markdown remains the only source of
truth: there is no database, account, sidecar file, or hidden board state.
Version 0.1.5 runs in the web extension host in both desktop VS Code and VS Code
for the Web. Users do not need to install Node.js.

## Markdown format

- Level-two headings (`## Ready`) are columns.
- Level-three headings (`### DIFF-011 — Fix parser`) are cards.
- Everything under a card heading, until the next card or column, is the card body.
- Fenced code blocks are ignored when detecting headings.
- Common empty status columns such as Ready, In Progress, Verification,
  Blocked, and Done are displayed even before they contain cards.
- Other level-two sections are displayed when they contain cards. This keeps
  surrounding project notes and working agreements out of the board.

Example:

```markdown
# Project Board

## Ready

### APP-001 — First task

- Priority: P1
- Acceptance: The thing works.

## In Progress

## Done
```

## Run from source

1. Run `npm run build` to bundle the web extension, then open this folder in VS Code.
2. Press `F5` to launch an Extension Development Host.
3. In that window, right-click a Markdown file and select
   **Open as Polywick Single-File Markdown Kanban**. You can also use **Open With...**.

## Install a packaged build

Download the `.vsix` asset from [GitHub Releases](https://github.com/PolywickStudio/vscode-singlefile-markdown-kanban/releases) and install it from the VS Code Extensions menu using
**Install from VSIX…**, or run

```powershell
code --install-extension ./polywick-markdown-kanban-0.1.5.vsix
```

If you installed beta 0.1.2 or earlier, uninstall
`polywick.polywick-markdown-kanban` before installing this build. The publisher
ID changed to `PolywickStudio`. Your boards are ordinary Markdown files.

Run **Polywick: Create Kanban Board** from the Command Palette to start a new
board. Save it as a Markdown file. For an existing file, right-click it and select
**Open as Polywick Single-File Markdown Kanban**. An empty board offers **Create starter columns**.
The editor is optional and never replaces VS Code's normal Markdown editor by
default.

## Features

- Drag cards between columns or reorder them within a column.
- Add, edit, and delete cards.
- Open the raw Markdown beside the visual board.
- Follow external edits made by VS Code, Git, scripts, or coding agents.
- Participate in VS Code save, autosave, undo, redo, and dirty-file handling.

## Support


For installation help or bug reports, include the extension version, your VS Code
version, and the steps to reproduce the issue in a [Polywick Studio product inquiry](https://polywickstudio.net/contact/).
Visit the [extension homepage](https://vscode.polywickstudio.net/#kanban) for product details.
