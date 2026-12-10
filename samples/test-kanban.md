# Polywick Single-File Markdown Kanban — Test Board

Sample data for trying card editing, drag and drop, checklists, and Markdown rendering.

## Working agreements

Move cards from Ready through In Progress and Verification to Done. Keep blocked work in Blocked with a reason. This notes section should stay outside the visual board.

## Ready

### TEST-001 — Create a new card

- Priority: P1
- Owner: Alex
- Labels: editor, smoke-test

Add a card through the board, save the file, and reopen it.

- [ ] Enter a title and body.
- [ ] Save and inspect the raw Markdown.
- [ ] Reopen the board and confirm the card remains.

### TEST-002 — Reorder cards in a column

- Priority: P2
- Owner: Sam

Drag this card above TEST-001, then back below it.

**Acceptance:** The order in the Markdown matches the order on the board.

### TEST-003 — Preserve Markdown formatting

Try **bold**, *italic*, `inline code`, and a [VS Code documentation link](https://code.visualstudio.com/docs).

1. Edit this body.
2. Save the file.
3. Confirm the content is preserved in the raw Markdown.

> This quote is part of the card body.

## In Progress

### TEST-004 — Move a card between columns

- Priority: P1
- Owner: Taylor

Drag this card to Verification. Its title and body should move together.

- [x] Start the task.
- [ ] Move to Verification.
- [ ] Confirm there is only one copy in the Markdown.

### TEST-005 — Ignore headings inside fenced code

The following example must remain inside this card; it must not create another column or card.

```markdown
## Not a real column

### Not a real card

This is example content inside a code fence.
```

**Acceptance:** The board still contains five status columns and ten sample cards.

## Verification

### TEST-006 — Follow external Markdown edits

- Priority: P1
- Owner: Morgan

Open raw Markdown beside the board, change this title or body, and save.

**Acceptance:** The board reflects the updated content without losing other cards.

### TEST-007 — Check undo and redo

- Priority: P2

Edit this card or move it, then use VS Code Undo and Redo.

**Acceptance:** The board and Markdown agree after each operation.

## Blocked

### TEST-008 — Confirm the blocker is visible

- Priority: P2
- Owner: Casey
- Blocked by: A second reviewer is needed for the manual check.

Once a reviewer is available, move this card back to Ready and remove the blocker note.

## Done

### TEST-009 — Open the sample as a board

- [x] Right-click this file in the VS Code Explorer.
- [x] Choose **Open as Polywick Single-File Markdown Kanban**.
- [x] Confirm all five status columns appear.

### TEST-010 — Keep Markdown as the source of truth

The board lives in this file. No account or database is required.

**Acceptance:** Card titles, bodies, and column order can be read directly in a normal text editor.
