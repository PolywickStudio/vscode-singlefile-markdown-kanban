'use strict';

const vscode = acquireVsCodeApi();
const boardElement = document.getElementById('board');
const fileNameElement = document.getElementById('file-name');
const dialog = document.getElementById('card-dialog');
const form = document.getElementById('card-form');
const titleInput = document.getElementById('card-title');
const bodyInput = document.getElementById('card-body');
const dialogTitle = document.getElementById('dialog-title');
const saveButton = form.querySelector('[type=submit]');
const cancelButton = document.getElementById('cancel-card');
const cardError = document.getElementById('card-error');
const latestCard = document.getElementById('latest-card');
let currentBoard;
let editState;

function button(label, className, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.className = className;
  element.addEventListener('click', action);
  return element;
}

function openCardDialog(state) {
  editState = { ...state, version: currentBoard.version };
  cardError.textContent = '';
  latestCard.hidden = true;
  saveButton.textContent = 'Save';
  saveButton.disabled = false;
  dialogTitle.textContent = state.card ? 'Edit card' : `Add card to ${state.column.title}`;
  titleInput.value = state.card?.title || '';
  bodyInput.value = state.card?.body || '';
  dialog.showModal();
  titleInput.focus();
}

function renderCard(card, column) {
  const element = document.createElement('article');
  element.className = 'card';
  element.draggable = true;
  element.dataset.cardId = card.id;
  element.tabIndex = 0;

  const title = document.createElement('h3');
  title.textContent = card.title;
  element.appendChild(title);
  if (card.body) {
    const body = document.createElement('pre');
    body.textContent = card.body;
    element.appendChild(body);
  }

  const actions = document.createElement('div');
  actions.className = 'card-actions';
  actions.appendChild(button('Edit', 'link-button', () => openCardDialog({ column, card })));
  actions.appendChild(button('Move to…', 'link-button', () => {
    vscode.postMessage({ type: 'chooseColumn', cardId: card.id, version: currentBoard.version });
  }));
  actions.appendChild(button('Delete', 'link-button danger', () => {
    vscode.postMessage({ type: 'deleteCard', cardId: card.id, version: currentBoard.version });
  }));
  element.appendChild(actions);

  element.addEventListener('dragstart', event => {
    event.dataTransfer.setData('text/polywick-card', card.id);
    event.dataTransfer.setData('text/polywick-version', String(currentBoard.version));
    event.dataTransfer.effectAllowed = 'move';
    element.classList.add('dragging');
  });
  element.addEventListener('dragend', () => element.classList.remove('dragging'));
  element.addEventListener('dblclick', () => openCardDialog({ column, card }));
  return element;
}

function renderColumn(column) {
  const section = document.createElement('section');
  section.className = 'column';
  section.dataset.columnId = column.id;

  const header = document.createElement('div');
  header.className = 'column-header';
  const title = document.createElement('h2');
  title.textContent = column.title;
  const count = document.createElement('span');
  count.className = 'count';
  count.textContent = String(column.cards.length);
  header.append(title, count, button('+', 'add-button', () => openCardDialog({ column })));
  section.appendChild(header);

  const list = document.createElement('div');
  list.className = 'card-list';
  list.dataset.columnId = column.id;
  column.cards.forEach(card => list.appendChild(renderCard(card, column)));

  list.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes('text/polywick-card')) {
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    list.classList.add('drop-target');
  });
  list.addEventListener('dragleave', event => {
    if (!list.contains(event.relatedTarget)) {
      list.classList.remove('drop-target');
    }
  });
  list.addEventListener('drop', event => {
    event.preventDefault();
    list.classList.remove('drop-target');
    const cardId = event.dataTransfer.getData('text/polywick-card');
    const cards = [...list.querySelectorAll('.card:not(.dragging)')];
    const index = cards.findIndex(card => event.clientY < card.getBoundingClientRect().top + card.offsetHeight / 2);
    vscode.postMessage({
      type: 'moveCard',
      version: Number(event.dataTransfer.getData('text/polywick-version')),
      cardId,
      columnId: column.id,
      index: index === -1 ? cards.length : index
    });
  });
  section.appendChild(list);
  return section;
}

function render(board) {
  currentBoard = board;
  fileNameElement.textContent = board.fileName;
  boardElement.replaceChildren();
  if (!board.columns.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-board';
    const hint = document.createElement('p');
    hint.textContent = 'Start this board with Ready, In Progress, and Done.';
    empty.append(hint, button('Create starter columns', '', () => {
      vscode.postMessage({ type: 'createColumns', version: board.version });
    }));
    boardElement.appendChild(empty);
    return;
  }
  board.columns.forEach(column => boardElement.appendChild(renderColumn(column)));
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (saveButton.disabled) return;
  saveButton.disabled = cancelButton.disabled = true;
  titleInput.readOnly = bodyInput.readOnly = true;
  const payload = {
    version: editState.version,
    title: titleInput.value,
    body: bodyInput.value
  };
  if (editState.card) {
    vscode.postMessage({ type: 'updateCard', cardId: editState.card.id, ...payload });
  } else {
    vscode.postMessage({ type: 'addCard', columnId: editState.column.id, ...payload });
  }
});

dialog.addEventListener('cancel', event => {
  if (cancelButton.disabled) event.preventDefault();
});
cancelButton.addEventListener('click', () => dialog.close());
document.getElementById('show-source').addEventListener('click', () => vscode.postMessage({ type: 'showSource' }));
window.addEventListener('message', event => {
  if (event.data.type === 'board') {
    render(event.data);
  } else if (event.data.type === 'cardSaved' || event.data.type === 'cardError') {
    saveButton.disabled = cancelButton.disabled = false;
    titleInput.readOnly = bodyInput.readOnly = false;
    if (event.data.type === 'cardSaved') {
      dialog.close();
      return;
    }
    const column = currentBoard.columns.find(item => item.id === editState.column.id);
    const card = column?.cards.find(item => item.id === editState.card?.id);
    if (!column || (editState.card && !card)) {
      cardError.textContent = 'The original card or column moved or was removed. Copy your draft before closing.';
      saveButton.disabled = true;
      return;
    }
    cardError.textContent = event.data.reason;
    latestCard.hidden = !card;
    latestCard.textContent = card ? `Current Markdown\n### ${card.title}\n${card.body}` : '';
    editState.version = currentBoard.version;
    saveButton.textContent = 'Save reviewed draft';
  }
});

vscode.postMessage({ type: 'ready' });
