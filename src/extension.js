'use strict';

const vscode = require('vscode');
const model = require('./boardModel');

const VIEW_TYPE = 'polywickMarkdownKanban.board';

class BoardEditorProvider {
  constructor(context) {
    this.context = context;
  }

  async resolveCustomTextEditor(document, webviewPanel) {
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')]
    };
    webviewPanel.webview.html = this.html(webviewPanel.webview);

    const sendBoard = () => {
      const board = model.parseBoard(document.getText());
      webviewPanel.webview.postMessage({
        type: 'board',
        version: document.version,
        fileName: vscode.workspace.asRelativePath(document.uri),
        columns: board.columns.map(column => ({
          id: column.id,
          title: column.title,
          cards: column.cards.map(card => ({
            id: card.id,
            title: card.title,
            body: card.body
          }))
        }))
      });
    };

    const changeSubscription = vscode.workspace.onDidChangeTextDocument(event => {
      if (event.document.uri.toString() === document.uri.toString()) {
        sendBoard();
      }
    });

    webviewPanel.onDidDispose(() => changeSubscription.dispose());
    webviewPanel.webview.onDidReceiveMessage(async message => {
      try {
        if (message.type === 'ready') {
          sendBoard();
          return;
        }
        if (message.type === 'showSource') {
          await vscode.window.showTextDocument(document, { preview: false, viewColumn: vscode.ViewColumn.Beside });
          return;
        }

        if (message.type === 'chooseColumn' || message.type === 'deleteCard') {
          const board = model.parseBoard(document.getText());
          const card = board.columns.flatMap(column => column.cards).find(item => item.id === message.cardId);
          if (!card || message.version !== document.version) throw new Error('The board changed. Try again.');
          if (message.type === 'deleteCard') {
            const choice = await vscode.window.showWarningMessage(`Delete “${card.title}”?`, { modal: true }, 'Delete');
            if (choice !== 'Delete') return;
          } else {
            const choice = await vscode.window.showQuickPick(board.columns.map(column => ({
              label: column.title, columnId: column.id
            })), { title: `Move “${card.title}” to the end of a column` });
            if (!choice) return;
            message = { ...message, type: 'moveCard', columnId: choice.columnId, index: Number.MAX_SAFE_INTEGER };
          }
        }
        if (message.version !== document.version) {
          throw new Error('The Markdown changed. Review the latest board before saving.');
        }
        const current = document.getText();
        let updated;
        if (message.type === 'createColumns') {
          updated = model.createStarterColumns(current, document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n');
        } else if (message.type === 'moveCard') {
          updated = model.moveCard(current, message.cardId, message.columnId, message.index);
        } else if (message.type === 'addCard') {
          updated = model.addCard(current, message.columnId, message.title, message.body);
        } else if (message.type === 'updateCard') {
          updated = model.updateCard(current, message.cardId, message.title, message.body);
        } else if (message.type === 'deleteCard') {
          updated = model.deleteCard(current, message.cardId);
        } else {
          return;
        }
        if (updated !== current) await this.replaceDocument(document, updated);
        if (message.type === 'addCard' || message.type === 'updateCard') {
          webviewPanel.webview.postMessage({ type: 'cardSaved' });
        }
      } catch (error) {
        sendBoard();
        if (message.type === 'addCard' || message.type === 'updateCard') {
          webviewPanel.webview.postMessage({ type: 'cardError', reason: String(error.message || error) });
        } else {
          vscode.window.showErrorMessage(`Polywick Single-File Markdown Kanban: ${error.message || error}`);
        }
      }
    });
  }

  async replaceDocument(document, text) {
    const lastLine = document.lineAt(document.lineCount - 1);
    const range = new vscode.Range(new vscode.Position(0, 0), lastLine.rangeIncludingLineBreak.end);
    const edit = new vscode.WorkspaceEdit();
    edit.replace(document.uri, range, text);
    const applied = await vscode.workspace.applyEdit(edit);
    if (!applied) {
      throw new Error('VS Code could not apply the board edit.');
    }
  }

  html(webview) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'media', 'board.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'media', 'board.css'));
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${token}';">
  <link rel="stylesheet" href="${styleUri}">
  <title>Polywick Single-File Markdown Kanban</title>
</head>
<body>
  <header class="toolbar">
    <div>
      <strong>Polywick Single-File Markdown Kanban</strong>
      <span id="file-name"></span>
    </div>
    <button id="show-source" type="button">Open Markdown</button>
  </header>
  <main id="board" aria-live="polite"></main>
  <dialog id="card-dialog">
    <form method="dialog" id="card-form">
      <h2 id="dialog-title">Card</h2>
      <p id="card-error" role="alert"></p>
      <pre id="latest-card" hidden></pre>
      <label>Title<input id="card-title" required></label>
      <label>Markdown details<textarea id="card-body" rows="12"></textarea></label>
      <div class="dialog-actions">
        <button value="cancel" type="button" id="cancel-card">Cancel</button>
        <button value="save" type="submit">Save</button>
      </div>
    </form>
  </dialog>
  <script nonce="${token}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function activate(context) {
  const provider = new BoardEditorProvider(context);
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, provider, {
      webviewOptions: { retainContextWhenHidden: true },
      supportsMultipleEditorsPerDocument: true
    }),
    vscode.commands.registerCommand('polywickMarkdownKanban.createBoard', async () => {
      const document = await vscode.workspace.openTextDocument({
        language: 'markdown', content: model.createStarterColumns('')
      });
      await vscode.commands.executeCommand('vscode.openWith', document.uri, VIEW_TYPE);
    }),
    vscode.commands.registerCommand('polywickMarkdownKanban.openBoard', async uri => {
      const target = uri || vscode.window.activeTextEditor?.document.uri;
      if (!target) {
        return;
      }
      await vscode.commands.executeCommand('vscode.openWith', target, VIEW_TYPE);
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
