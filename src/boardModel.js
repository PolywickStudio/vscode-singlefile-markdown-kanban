'use strict';

const STANDARD_COLUMNS = new Set([
  'backlog',
  'release blockers',
  'ready',
  'todo',
  'to do',
  'in progress',
  'doing',
  'verification',
  'review',
  'blocked',
  'done',
  'complete',
  'completed'
]);

function splitLines(text) {
  const lines = [];
  const expression = /.*(?:\r\n|\n|\r|$)/g;
  let offset = 0;
  for (const match of text.matchAll(expression)) {
    if (!match[0]) {
      continue;
    }
    const raw = match[0];
    const content = raw.replace(/(?:\r\n|\n|\r)$/, '');
    lines.push({ content, raw, offset, endOffset: offset + raw.length });
    offset += raw.length;
  }
  return lines;
}

function headings(text) {
  const lines = splitLines(text);
  const result = [];
  let fence = null;

  lines.forEach((line, lineIndex) => {
    const fenceMatch = line.content.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!fence) {
        fence = marker;
      } else if (fence === marker) {
        fence = null;
      }
      return;
    }
    if (fence) {
      return;
    }
    const match = line.content.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (match) {
      result.push({
        level: match[1].length,
        title: match[2],
        line: lineIndex,
        offset: line.offset,
        headingEndOffset: line.endOffset
      });
    }
  });
  return { lines, headings: result };
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';
}

function parseBoard(text) {
  const parsed = headings(text);
  const h2s = parsed.headings.filter(item => item.level === 2);
  const columns = [];
  const columnIds = new Map();

  h2s.forEach((heading, index) => {
    const endOffset = index + 1 < h2s.length ? h2s[index + 1].offset : text.length;
    const childHeadings = parsed.headings.filter(item =>
      item.level === 3 && item.offset > heading.offset && item.offset < endOffset
    );
    const normalized = heading.title.trim().toLowerCase();
    if (!childHeadings.length && !STANDARD_COLUMNS.has(normalized)) {
      return;
    }

    const baseId = slug(heading.title);
    const occurrence = (columnIds.get(baseId) || 0) + 1;
    columnIds.set(baseId, occurrence);
    const column = {
      id: `column-${baseId}-${occurrence}`,
      title: heading.title,
      startOffset: heading.offset,
      contentOffset: heading.headingEndOffset,
      endOffset,
      cards: []
    };

    childHeadings.forEach((cardHeading, cardIndex) => {
      const cardEnd = cardIndex + 1 < childHeadings.length
        ? childHeadings[cardIndex + 1].offset
        : endOffset;
      const body = text.slice(cardHeading.headingEndOffset, cardEnd).trim();
      column.cards.push({
        id: `card-${cardHeading.line}-${slug(cardHeading.title)}`,
        title: cardHeading.title,
        body,
        startOffset: cardHeading.offset,
        headingEndOffset: cardHeading.headingEndOffset,
        endOffset: cardEnd
      });
    });
    columns.push(column);
  });

  return { columns, eol: text.includes('\r\n') ? '\r\n' : '\n' };
}

function findCard(board, cardId) {
  for (const column of board.columns) {
    const index = column.cards.findIndex(card => card.id === cardId);
    if (index !== -1) {
      return { column, card: column.cards[index], index };
    }
  }
  return undefined;
}

function normalizeCard(title, body, eol) {
  const cleanTitle = String(title || '').replace(/[\r\n]+/g, ' ').trim() || 'Untitled card';
  const cleanBody = String(body || '').trim();
  return `### ${cleanTitle}${eol}${cleanBody ? `${eol}${cleanBody}${eol}` : eol}`;
}

function placeholderRange(text, column) {
  const content = text.slice(column.contentOffset, column.endOffset);
  const match = content.match(/^(\s*)No (?:cards|items|tasks)\b[^\r\n]*(?:\r\n|\n|\r)?/i);
  if (!match) {
    return undefined;
  }
  return {
    startOffset: column.contentOffset,
    endOffset: column.contentOffset + match[0].length
  };
}

function insertAtColumn(text, columnId, cardText, targetIndex) {
  const board = parseBoard(text);
  const column = board.columns.find(item => item.id === columnId);
  if (!column) {
    throw new Error('The destination column no longer exists.');
  }

  const placeholder = placeholderRange(text, column);
  if (placeholder) {
    text = text.slice(0, placeholder.startOffset) + text.slice(placeholder.endOffset);
    return insertAtColumn(text, columnId, cardText, targetIndex);
  }

  const fresh = parseBoard(text);
  const freshColumn = fresh.columns.find(item => item.id === columnId);
  if (!freshColumn) {
    throw new Error('The destination column changed while editing.');
  }
  const boundedIndex = Math.max(0, Math.min(Number(targetIndex), freshColumn.cards.length));
  const insertOffset = boundedIndex < freshColumn.cards.length
    ? freshColumn.cards[boundedIndex].startOffset
    : freshColumn.endOffset;
  const before = text.slice(0, insertOffset);
  const after = text.slice(insertOffset);
  const prefix = before && !/(?:\r\n|\n|\r){2}$/.test(before) ? fresh.eol : '';
  const suffix = after && !/^(?:\r\n|\n|\r)/.test(after) ? fresh.eol : '';
  return before + prefix + cardText.replace(/\s+$/, '') + fresh.eol + suffix + after;
}

function moveCard(text, cardId, targetColumnId, targetIndex) {
  const board = parseBoard(text);
  const found = findCard(board, cardId);
  if (!found) {
    throw new Error('The card no longer exists.');
  }
  const rawCard = text.slice(found.card.startOffset, found.card.endOffset).trim();
  const without = text.slice(0, found.card.startOffset) + text.slice(found.card.endOffset);
  // The drop index counts the cards remaining after the dragged card is removed.
  if (found.column.id === targetColumnId && found.index === targetIndex) {
    return text;
  }
  return insertAtColumn(without, targetColumnId, rawCard, targetIndex);
}

function createStarterColumns(text, eol = parseBoard(text).eol) {
  if (parseBoard(text).columns.length) return text;
  const headings = ['Ready', 'In Progress', 'Done'].map(title => '## ' + title);
  const separator = text && !text.endsWith(eol) ? eol + eol : text ? eol : '';
  const updated = text + separator + headings.join(eol + eol) + eol;
  if (parseBoard(updated).columns.length !== headings.length) {
    throw new Error('Close the Markdown code fence before adding columns.');
  }
  return updated;
}

function addCard(text, columnId, title, body) {
  const board = parseBoard(text);
  return insertAtColumn(text, columnId, normalizeCard(title, body, board.eol), Number.MAX_SAFE_INTEGER);
}

function updateCard(text, cardId, title, body) {
  const board = parseBoard(text);
  const found = findCard(board, cardId);
  if (!found) {
    throw new Error('The card no longer exists.');
  }
  const replacement = normalizeCard(title, body, board.eol);
  return text.slice(0, found.card.startOffset) + replacement + text.slice(found.card.endOffset);
}

function deleteCard(text, cardId) {
  const board = parseBoard(text);
  const found = findCard(board, cardId);
  if (!found) {
    throw new Error('The card no longer exists.');
  }
  return text.slice(0, found.card.startOffset) + text.slice(found.card.endOffset);
}

module.exports = {
  createStarterColumns,
  addCard,
  deleteCard,
  moveCard,
  parseBoard,
  updateCard
};
