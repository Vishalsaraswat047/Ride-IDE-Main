/**
 * RIDE menu system — every menu item, palette entry and keybinding flows
 * through the @ride/ide-core command registry. Nothing is hard-coded in the
 * MenuBar; menus only reference command ids. Entries whose command is not
 * registered render as disabled "coming soon" items.
 */
import { commands, type CommandCategory } from "@ride/ide-core";
import { workspace, newFileAndLoad, openFileInWorkspace, saveActiveFileAs, UNTITLED_PATH } from "./hooks";

export interface MenuContext {
  openSettings: (section?: string) => void;
  openCommandPalette: () => void;
  openQuickOpen: () => void;
  notify: (text: string) => void;
}

export type MenuEntry =
  | { type: "cmd"; id: string }
  | { type: "sep" }
  | { type: "label"; label: string }
  | { type: "submenu"; label: string; entries: MenuEntry[] }
  | { type: "recent" }
  | { type: "autosave" }
  | { type: "themes" }
  | { type: "layout" };

export interface MenuDef {
  id: string;
  label: string;
  entries: MenuEntry[];
}

/** Fire an action inside the active Monaco editor (see EditorPane listener). */
export function editorAction(actionId: string, args?: unknown): () => void {
  return () => {
    window.dispatchEvent(new CustomEvent("ride:editor-command", { detail: { actionId, args } }));
  };
}

export function activity(id: string): () => void {
  return () => window.dispatchEvent(new CustomEvent("ride:activity", { detail: { id } }));
}

export function bottomView(id: string): () => void {
  return () => window.dispatchEvent(new CustomEvent("ride:bottom-view", { detail: { id } }));
}

export function layoutMode(mode: "code" | "preview" | "split"): () => void {
  return () => window.dispatchEvent(new CustomEvent("ride:layout-mode", { detail: { mode } }));
}

export function openExternal(url: string): () => void {
  return () => void window.ride.app.openExternal(url);
}

const MENU_STRUCTURE: MenuDef[] = [
  {
    id: "file",
    label: "File",
    entries: [
      { type: "cmd", id: "file.newTextFile" },
      { type: "cmd", id: "file.newFile" },
      { type: "cmd", id: "file.openFile" },
      { type: "cmd", id: "file.openFolder" },
      { type: "submenu", label: "Open Recent", entries: [{ type: "recent" }] },
      { type: "sep" },
      { type: "cmd", id: "file.save" },
      { type: "cmd", id: "file.saveAs" },
      { type: "cmd", id: "file.saveAll" },
      { type: "submenu", label: "Auto Save", entries: [{ type: "autosave" }] },
      { type: "submenu", label: "Preferences", entries: [{ type: "cmd", id: "settings.open" }, { type: "cmd", id: "settings.account" }, { type: "cmd", id: "settings.plans" }, { type: "cmd", id: "settings.about" }] },
      { type: "sep" },
      { type: "cmd", id: "file.revert" },
      { type: "cmd", id: "file.closeEditor" },
      { type: "cmd", id: "file.closeWindow" },
      { type: "cmd", id: "file.exit" },
    ],
  },
  {
    id: "edit",
    label: "Edit",
    entries: [
      { type: "cmd", id: "edit.undo" },
      { type: "cmd", id: "edit.redo" },
      { type: "sep" },
      { type: "cmd", id: "edit.cut" },
      { type: "cmd", id: "edit.copy" },
      { type: "cmd", id: "edit.paste" },
      { type: "sep" },
      { type: "cmd", id: "edit.find" },
      { type: "cmd", id: "edit.replace" },
      { type: "cmd", id: "edit.findInFiles" },
      { type: "sep" },
      { type: "cmd", id: "edit.toggleLineComment" },
      { type: "cmd", id: "edit.toggleBlockComment" },
      { type: "cmd", id: "edit.emmet" },
    ],
  },
  {
    id: "selection",
    label: "Selection",
    entries: [
      { type: "cmd", id: "selection.selectAll" },
      { type: "cmd", id: "selection.expand" },
      { type: "cmd", id: "selection.shrink" },
      { type: "sep" },
      { type: "cmd", id: "selection.copyLineUp" },
      { type: "cmd", id: "selection.copyLineDown" },
      { type: "cmd", id: "selection.moveLineUp" },
      { type: "cmd", id: "selection.moveLineDown" },
      { type: "sep" },
      { type: "cmd", id: "selection.addCursorAbove" },
      { type: "cmd", id: "selection.addCursorBelow" },
      { type: "cmd", id: "selection.addCursorsToLineEnds" },
      { type: "sep" },
      { type: "cmd", id: "selection.addNextOccurrence" },
      { type: "cmd", id: "selection.addPreviousOccurrence" },
      { type: "cmd", id: "selection.selectAllOccurrences" },
      { type: "sep" },
      { type: "cmd", id: "selection.columnMode" },
    ],
  },
  {
    id: "view",
    label: "View",
    entries: [
      { type: "cmd", id: "view.commandPalette" },
      { type: "cmd", id: "view.quickOpen" },
      { type: "submenu", label: "Open View…", entries: [
        { type: "cmd", id: "view.explorer" },
        { type: "cmd", id: "view.search" },
        { type: "cmd", id: "view.sourceControl" },
        { type: "cmd", id: "view.runDebug" },
        { type: "cmd", id: "view.extensions" },
        { type: "sep" },
        { type: "cmd", id: "view.chat" },
        { type: "cmd", id: "view.templates" },
        { type: "cmd", id: "view.marketplace" },
        { type: "cmd", id: "view.plugins" },
        { type: "cmd", id: "view.browser" },
        { type: "cmd", id: "view.dashboard" },
        { type: "cmd", id: "view.deployment" },
        { type: "sep" },
        { type: "cmd", id: "view.terminal" },
        { type: "cmd", id: "view.output" },
        { type: "cmd", id: "view.problems" },
        { type: "cmd", id: "view.debugConsole" },
      ]},
      { type: "submenu", label: "Appearance", entries: [{ type: "themes" }, { type: "sep" }, { type: "cmd", id: "view.fullScreen" }, { type: "cmd", id: "view.zenMode" }, { type: "cmd", id: "view.centeredLayout" }, { type: "cmd", id: "view.activityBar" }] },
      { type: "submenu", label: "Editor Layout", entries: [{ type: "layout" }] },
      { type: "sep" },
      { type: "cmd", id: "view.wordWrap" },
    ],
  },
  {
    id: "go",
    label: "Go",
    entries: [
      { type: "cmd", id: "go.back" },
      { type: "cmd", id: "go.forward" },
      { type: "cmd", id: "go.lastEdit" },
      { type: "sep" },
      { type: "cmd", id: "go.file" },
      { type: "cmd", id: "go.line" },
      { type: "cmd", id: "go.symbol" },
      { type: "sep" },
      { type: "cmd", id: "go.definition" },
      { type: "cmd", id: "go.typeDefinition" },
      { type: "cmd", id: "go.implementation" },
      { type: "cmd", id: "go.references" },
      { type: "sep" },
      { type: "cmd", id: "go.nextProblem" },
      { type: "cmd", id: "go.previousProblem" },
    ],
  },
  {
    id: "run",
    label: "Run",
    entries: [
      { type: "cmd", id: "run.run" },
      { type: "cmd", id: "run.startPreview" },
      { type: "cmd", id: "run.restart" },
      { type: "cmd", id: "run.stop" },
      { type: "sep" },
      { type: "cmd", id: "run.deploy" },
      { type: "cmd", id: "run.test" },
      { type: "cmd", id: "run.buildTask" },
      { type: "sep" },
      { type: "cmd", id: "run.configure" },
    ],
  },
  {
    id: "terminal",
    label: "Terminal",
    entries: [
      { type: "cmd", id: "terminal.new" },
      { type: "cmd", id: "terminal.split" },
      { type: "cmd", id: "terminal.runTask" },
      { type: "cmd", id: "terminal.clear" },
      { type: "cmd", id: "terminal.kill" },
      { type: "sep" },
      { type: "cmd", id: "terminal.configureTasks" },
    ],
  },
  {
    id: "help",
    label: "Help",
    entries: [
      { type: "cmd", id: "help.welcome" },
      { type: "cmd", id: "help.documentation" },
      { type: "cmd", id: "help.askRide" },
      { type: "cmd", id: "help.shortcuts" },
      { type: "sep" },
      { type: "cmd", id: "help.github" },
      { type: "cmd", id: "help.discord" },
      { type: "cmd", id: "help.reportIssue" },
      { type: "sep" },
      { type: "cmd", id: "help.checkUpdates" },
      { type: "cmd", id: "help.toggleDevTools" },
      { type: "cmd", id: "help.about" },
    ],
  },
];

export function getMenus(): MenuDef[] {
  return MENU_STRUCTURE;
}

/** Resolve an entry's command metadata for rendering. */
export function resolveCommand(id: string): { title: string; shortcut?: string; available: boolean } {
  const cmd = commands.get(id);
  if (!cmd) return { title: id, available: false };
  return { title: cmd.title, shortcut: cmd.keybinding, available: true };
}

type CmdDef = {
  id: string;
  title: string;
  category: CommandCategory;
  keybinding?: string;
  description?: string;
  run?: () => void | Promise<void>;
};

function reg(ctx: MenuContext, def: CmdDef): void {
  commands.register({
    id: def.id,
    title: def.title,
    category: def.category,
    keybinding: def.keybinding,
    description: def.description,
    run: def.run
      ? def.run
      : () => {
          ctx.notify(`"${def.title}" is coming soon.`);
        },
  });
}

/** Register every menu command once. Safe to call repeatedly. */
export function registerMenuCommands(ctx: MenuContext): void {
  const runProject = () => {
    const root = workspace.state.root;
    if (!root) return;
    void window.ride.preview.start(root).catch(() => {});
  };

  // ── File ────────────────────────────────────────────────────────────────
  reg(ctx, { id: "file.newTextFile", title: "New Text File", category: "file", keybinding: "Ctrl+N", description: "Create a new unsaved text tab", run: () => void newFileAndLoad(workspace) });
  reg(ctx, { id: "file.newFile", title: "New File…", category: "file", description: "Create a new file (save as chooses location)", run: () => void newFileAndLoad(workspace) });
  reg(ctx, {
    id: "file.openFile",
    title: "Open File…",
    category: "file",
    keybinding: "Ctrl+O",
    description: "Open any file from disk",
    run: async () => {
      const path = await window.ride.app.openFileDialog();
      if (!path) return;
      if (!workspace.state.root) {
        const idx = Math.max(path.lastIndexOf("\\"), path.lastIndexOf("/"));
        const dir = idx > 0 ? path.slice(0, idx) : path;
        const w = await window.ride.workspace.open(dir);
        workspace.setWorkspace(w);
        const tree = await window.ride.workspace.listFiles();
        workspace.setTree(tree);
      }
      await openFileInWorkspace(workspace, path);
    },
  });
  reg(ctx, { id: "file.openFolder", title: "Open Folder…", category: "file", keybinding: "Ctrl+Shift+O", description: "Choose a project directory", run: () => void window.ride.workspace.openProjectDialog() });
  reg(ctx, { id: "file.save", title: "Save", category: "file", keybinding: "Ctrl+S", description: "Save the active tab", run: () => void saveActiveFileAs(workspace) });
  reg(ctx, { id: "file.saveAs", title: "Save As…", category: "file", keybinding: "Ctrl+Shift+S", description: "Save the active tab under a new name", run: () => void saveActiveFileAs(workspace) });
  reg(ctx, {
    id: "file.saveAll",
    title: "Save All",
    category: "file",
    keybinding: "Ctrl+Alt+S",
    description: "Save every modified tab",
    run: async () => {
      for (const tab of [...workspace.tabs]) {
        if (!tab.dirty) continue;
        const content = workspace.contentFor(tab.path);
        if (tab.path === UNTITLED_PATH) {
          const r = await window.ride.editor.saveFileAs(content);
          if (r.ok && r.path) workspace.markSaved(tab.path);
        } else {
          await window.ride.editor.saveFile(tab.path, content);
          workspace.markSaved(tab.path);
        }
      }
    },
  });
  reg(ctx, {
    id: "file.revert",
    title: "Revert File",
    category: "file",
    description: "Discard local edits and re-read from disk",
    run: () => {
      if (!workspace.activeTab) return;
      void openFileInWorkspace(workspace, workspace.activeTab.path);
    },
  });
  reg(ctx, {
    id: "file.closeEditor",
    title: "Close Editor",
    category: "file",
    keybinding: "Ctrl+W",
    description: "Close the active tab",
    run: () => {
      if (workspace.activeTabId) workspace.closeTab(workspace.activeTabId);
    },
  });
  reg(ctx, { id: "file.closeWindow", title: "Close Window", category: "file", description: "Close the RIDE window", run: () => void window.ride.app.quit() });
  reg(ctx, { id: "file.exit", title: "Exit", category: "file", description: "Quit RIDE", run: () => void window.ride.app.quit() });

  // ── Edit (Monaco editor actions) ────────────────────────────────────────
  reg(ctx, { id: "edit.undo", title: "Undo", category: "edit", keybinding: "Ctrl+Z", description: "Undo the last edit", run: editorAction("undo") });
  reg(ctx, { id: "edit.redo", title: "Redo", category: "edit", keybinding: "Ctrl+Y", description: "Redo the last undone edit", run: editorAction("redo") });
  reg(ctx, { id: "edit.cut", title: "Cut", category: "edit", keybinding: "Ctrl+X", description: "Cut the selection", run: editorAction("editor.action.clipboardCutAction") });
  reg(ctx, { id: "edit.copy", title: "Copy", category: "edit", keybinding: "Ctrl+C", description: "Copy the selection", run: editorAction("editor.action.clipboardCopyAction") });
  reg(ctx, { id: "edit.paste", title: "Paste", category: "edit", keybinding: "Ctrl+V", description: "Paste from the clipboard", run: editorAction("editor.action.clipboardPasteAction") });
  reg(ctx, { id: "edit.find", title: "Find", category: "edit", keybinding: "Ctrl+F", description: "Find in the active file", run: editorAction("actions.find") });
  reg(ctx, { id: "edit.replace", title: "Replace", category: "edit", keybinding: "Ctrl+H", description: "Find and replace in the active file", run: editorAction("editor.action.startFindReplaceAction") });
  reg(ctx, { id: "edit.findInFiles", title: "Find in Files", category: "edit", keybinding: "Ctrl+Shift+F", description: "Search the whole project", run: activity("search") });
  reg(ctx, { id: "edit.toggleLineComment", title: "Toggle Line Comment", category: "edit", keybinding: "Ctrl+/", description: "Comment or uncomment the current lines", run: editorAction("editor.action.commentLine") });
  reg(ctx, { id: "edit.toggleBlockComment", title: "Toggle Block Comment", category: "edit", keybinding: "Shift+Alt+A", description: "Comment or uncomment a block", run: editorAction("editor.action.blockComment") });
  reg(ctx, { id: "edit.emmet", title: "Emmet: Expand Abbreviation", category: "edit", description: "Expand an Emmet abbreviation", run: editorAction("editor.emmet.action.expandAbbreviation") });

  // ── Selection ───────────────────────────────────────────────────────────
  reg(ctx, { id: "selection.selectAll", title: "Select All", category: "selection", keybinding: "Ctrl+A", description: "Select the whole file", run: editorAction("editor.action.selectAll") });
  reg(ctx, { id: "selection.expand", title: "Expand Selection", category: "selection", keybinding: "Shift+Alt+Right", description: "Grow the selection outward", run: editorAction("editor.action.smartSelect.expand") });
  reg(ctx, { id: "selection.shrink", title: "Shrink Selection", category: "selection", keybinding: "Shift+Alt+Left", description: "Shrink the selection inward", run: editorAction("editor.action.smartSelect.shrink") });
  reg(ctx, { id: "selection.copyLineUp", title: "Copy Line Up", category: "selection", keybinding: "Shift+Alt+Up", description: "Duplicate the current line above", run: editorAction("editor.action.copyLinesUpAction") });
  reg(ctx, { id: "selection.copyLineDown", title: "Copy Line Down", category: "selection", keybinding: "Shift+Alt+Down", description: "Duplicate the current line below", run: editorAction("editor.action.copyLinesDownAction") });
  reg(ctx, { id: "selection.moveLineUp", title: "Move Line Up", category: "selection", keybinding: "Alt+Up", description: "Move the current line up", run: editorAction("editor.action.moveLinesUpAction") });
  reg(ctx, { id: "selection.moveLineDown", title: "Move Line Down", category: "selection", keybinding: "Alt+Down", description: "Move the current line down", run: editorAction("editor.action.moveLinesDownAction") });
  reg(ctx, { id: "selection.addCursorAbove", title: "Add Cursor Above", category: "selection", keybinding: "Ctrl+Alt+Up", description: "Add a cursor on the line above", run: editorAction("editor.action.insertCursorAbove") });
  reg(ctx, { id: "selection.addCursorBelow", title: "Add Cursor Below", category: "selection", keybinding: "Ctrl+Alt+Down", description: "Add a cursor on the line below", run: editorAction("editor.action.insertCursorBelow") });
  reg(ctx, { id: "selection.addCursorsToLineEnds", title: "Add Cursors to Line Ends", category: "selection", keybinding: "Shift+Alt+I", description: "Add a cursor at the end of every selected line", run: editorAction("editor.action.insertCursorAtEndOfEachLineSelected") });
  reg(ctx, { id: "selection.addNextOccurrence", title: "Add Next Occurrence", category: "selection", keybinding: "Ctrl+D", description: "Select the next occurrence of the selection", run: editorAction("editor.action.addSelectionToNextFindMatch") });
  reg(ctx, { id: "selection.addPreviousOccurrence", title: "Add Previous Occurrence", category: "selection", keybinding: "Ctrl+Shift+D", description: "Select the previous occurrence", run: editorAction("editor.action.addSelectionToPreviousFindMatch") });
  reg(ctx, { id: "selection.selectAllOccurrences", title: "Select All Occurrences", category: "selection", keybinding: "Ctrl+Shift+L", description: "Select every occurrence of the selection", run: editorAction("editor.action.selectHighlights") });
  reg(ctx, { id: "selection.columnMode", title: "Column Selection Mode", category: "selection", keybinding: "Shift+Alt+C", description: "Toggle column (box) selection", run: editorAction("editor.action.columnSelection") });

  // ── View ────────────────────────────────────────────────────────────────
  reg(ctx, { id: "view.commandPalette", title: "Command Palette…", category: "view", keybinding: "Ctrl+Shift+P", description: "Search every RIDE command", run: ctx.openCommandPalette });
  reg(ctx, { id: "view.quickOpen", title: "Quick Open…", category: "view", keybinding: "Ctrl+P", description: "Jump to a file, command or line", run: ctx.openQuickOpen });
  reg(ctx, { id: "view.explorer", title: "Explorer", category: "view", keybinding: "Ctrl+Shift+E", description: "Show the project file browser", run: activity("explorer") });
  reg(ctx, { id: "view.search", title: "Search", category: "view", keybinding: "Ctrl+Shift+F", description: "Search across project files", run: activity("search") });
  reg(ctx, { id: "view.sourceControl", title: "Source Control", category: "view", keybinding: "Ctrl+Shift+G", description: "Stage, commit and push changes", run: activity("git") });
  reg(ctx, { id: "view.runDebug", title: "Run and Debug", category: "view", keybinding: "Ctrl+Shift+D", description: "Run configurations and debugging", run: activity("run-debug") });
  reg(ctx, { id: "view.extensions", title: "Extensions", category: "view", keybinding: "Ctrl+Shift+X", description: "Manage installed extensions", run: activity("extensions") });
  reg(ctx, { id: "view.chat", title: "Chat", category: "view", description: "Open the RIDE AI chat", run: () => void window.dispatchEvent(new CustomEvent("ride:open-agent")) });
  reg(ctx, { id: "view.templates", title: "Templates", category: "view", keybinding: "Ctrl+Shift+T", description: "Open the Template Studio", run: () => void window.dispatchEvent(new CustomEvent("ride:open-templates")) });
  reg(ctx, { id: "view.marketplace", title: "Marketplace", category: "view", description: "Browse and buy templates", run: () => void window.dispatchEvent(new CustomEvent("ride:open-marketplace")) });
  reg(ctx, { id: "view.plugins", title: "Plugins", category: "view", description: "Manage plugins", run: activity("plugins") });
  reg(ctx, { id: "view.browser", title: "Browser Preview", category: "view", description: "Open the live preview", run: () => void window.dispatchEvent(new CustomEvent("ride:open-preview")) });
  reg(ctx, { id: "view.dashboard", title: "My Dashboard", category: "view", description: "Live websites, deployments and domains", run: () => void window.dispatchEvent(new CustomEvent("ride:open-dashboard")) });
  reg(ctx, { id: "view.deployment", title: "Deployment Center", category: "view", description: "Ship, hosting and domain management", run: () => void window.dispatchEvent(new CustomEvent("ride:open-deployment")) });
  reg(ctx, { id: "view.terminal", title: "Terminal", category: "view", keybinding: "Ctrl+`", description: "Focus the terminal panel", run: bottomView("terminal") });
  reg(ctx, { id: "view.output", title: "Output", category: "view", description: "Output channels for RIDE services", run: bottomView("output") });
  reg(ctx, { id: "view.problems", title: "Problems", category: "view", keybinding: "Ctrl+Shift+M", description: "Errors, warnings and info", run: bottomView("problems") });
  reg(ctx, { id: "view.debugConsole", title: "Debug Console", category: "view", description: "Inspect the active debug session", run: bottomView("debug") });
  reg(ctx, { id: "view.fullScreen", title: "Toggle Full Screen", category: "view", keybinding: "F11", description: "Enter or leave full screen", run: () => void window.ride.app.toggleFullScreen() });
  reg(ctx, { id: "view.zenMode", title: "Zen Mode", category: "view", description: "Focus the editor — hides side and bottom panels" });
  reg(ctx, { id: "view.centeredLayout", title: "Centered Layout", category: "view", description: "Center the editor column" });
  reg(ctx, { id: "view.activityBar", title: "Toggle Activity Bar", category: "view", description: "Show or hide the activity bar" });
  reg(ctx, {
    id: "view.wordWrap",
    title: "Toggle Word Wrap",
    category: "view",
    keybinding: "Alt+Z",
    description: "Wrap long lines in the editor",
    run: async () => {
      const s = await window.ride.settings.get();
      void window.ride.settings.set({ editor: { ...s.editor, wordWrap: s.editor.wordWrap === "on" ? "off" : "on" } });
    },
  });

  // ── Go ──────────────────────────────────────────────────────────────────
  reg(ctx, { id: "go.back", title: "Back", category: "go", keybinding: "Ctrl+Alt+-", description: "Go to the previous cursor location", run: editorAction("cursorUndo") });
  reg(ctx, { id: "go.forward", title: "Forward", category: "go", keybinding: "Ctrl+Shift+-", description: "Go to the next cursor location", run: editorAction("cursorRedo") });
  reg(ctx, { id: "go.lastEdit", title: "Last Edit Location", category: "go", description: "Jump to the last edit position", run: editorAction("editor.action.navigateToLastEditLocation") });
  reg(ctx, { id: "go.file", title: "Go to File…", category: "go", description: "Quick open any project file", run: ctx.openQuickOpen });
  reg(ctx, { id: "go.line", title: "Go to Line/Column…", category: "go", keybinding: "Ctrl+G", description: "Jump to a line", run: editorAction("actions.gotoLine") });
  reg(ctx, { id: "go.symbol", title: "Go to Symbol…", category: "go", description: "Jump to a symbol in the file" });
  reg(ctx, { id: "go.definition", title: "Go to Definition", category: "go", keybinding: "F12", description: "Jump to the definition", run: editorAction("editor.action.revealDefinition") });
  reg(ctx, { id: "go.typeDefinition", title: "Go to Type Definition", category: "go", description: "Jump to the type definition", run: editorAction("editor.action.goToTypeDefinition") });
  reg(ctx, { id: "go.implementation", title: "Go to Implementation", category: "go", description: "Jump to implementations", run: editorAction("editor.action.goToImplementation") });
  reg(ctx, { id: "go.references", title: "Find All References", category: "go", keybinding: "Shift+F12", description: "List every reference", run: editorAction("editor.action.references.trigger") });
  reg(ctx, { id: "go.nextProblem", title: "Next Problem", category: "go", keybinding: "F8", description: "Jump to the next error or warning" });
  reg(ctx, { id: "go.previousProblem", title: "Previous Problem", category: "go", keybinding: "Shift+F8", description: "Jump to the previous error or warning" });

  // ── Run ─────────────────────────────────────────────────────────────────
  reg(ctx, { id: "run.run", title: "Run Project", category: "run", keybinding: "Ctrl+R", description: "Start the project dev server", run: runProject });
  reg(ctx, { id: "run.startPreview", title: "Start Preview", category: "run", description: "Open the live preview pane", run: () => void window.dispatchEvent(new CustomEvent("ride:open-preview")) });
  reg(ctx, {
    id: "run.restart",
    title: "Restart",
    category: "run",
    description: "Restart the dev server",
    run: async () => {
      const root = workspace.state.root;
      if (!root) return;
      await window.ride.preview.stop();
      void window.ride.preview.start(root).catch(() => {});
    },
  });
  reg(ctx, { id: "run.stop", title: "Stop", category: "run", description: "Stop the dev server", run: () => void window.ride.preview.stop() });
  reg(ctx, { id: "run.deploy", title: "Deploy Project", category: "run", description: "Ship this project to production", run: () => void window.dispatchEvent(new CustomEvent("ride:open-deployment")) });
  reg(ctx, { id: "run.test", title: "Run Test", category: "run", description: "Run the project test suite" });
  reg(ctx, { id: "run.buildTask", title: "Run Build Task", category: "run", description: "Build the project" });
  reg(ctx, { id: "run.configure", title: "Configure Run Settings…", category: "run", description: "Open run-related settings", run: () => ctx.openSettings() });

  // ── Terminal ────────────────────────────────────────────────────────────
  reg(ctx, { id: "terminal.new", title: "New Terminal", category: "terminal", keybinding: "Ctrl+Shift+`", description: "Open the terminal panel", run: bottomView("terminal") });
  reg(ctx, { id: "terminal.split", title: "Split Terminal", category: "terminal", description: "Split the terminal pane" });
  reg(ctx, { id: "terminal.runTask", title: "Run Task…", category: "terminal", description: "Run a configured task" });
  reg(ctx, { id: "terminal.clear", title: "Clear Terminal", category: "terminal", description: "Clear the active terminal" });
  reg(ctx, { id: "terminal.kill", title: "Kill Terminal", category: "terminal", description: "Terminate the active session" });
  reg(ctx, { id: "terminal.configureTasks", title: "Configure Tasks…", category: "terminal", description: "Edit task definitions" });

  // ── Help ────────────────────────────────────────────────────────────────
  reg(ctx, { id: "help.welcome", title: "Welcome", category: "help", description: "Open the welcome screen" });
  reg(ctx, { id: "help.documentation", title: "Documentation", category: "help", description: "RIDE docs in your browser", run: openExternal("https://ride.dev/docs") });
  reg(ctx, { id: "help.askRide", title: "Ask RIDE", category: "help", description: "Open the AI chat", run: () => void window.dispatchEvent(new CustomEvent("ride:open-agent")) });
  reg(ctx, { id: "help.shortcuts", title: "Keyboard Shortcuts Reference", category: "help", description: "Open the shortcuts list", run: () => ctx.openSettings("keyboard") });
  reg(ctx, { id: "help.github", title: "GitHub", category: "help", description: "Open the RIDE repository", run: openExternal("https://github.com/Vishalsaraswat047/Ride-IDE-Main") });
  reg(ctx, { id: "help.discord", title: "Discord", category: "help", description: "Join the RIDE community", run: openExternal("https://ride.dev/discord") });
  reg(ctx, { id: "help.reportIssue", title: "Report Issue", category: "help", description: "Open the issue tracker", run: openExternal("https://github.com/Vishalsaraswat047/Ride-IDE-Main/issues") });
  reg(ctx, {
    id: "help.checkUpdates",
    title: "Check for Updates",
    category: "help",
    description: "Check the current release channel",
    run: async () => {
      const r = await window.ride.app.checkForUpdates();
      ctx.notify(r.available ? `Update available: v${r.version ?? ""}` : "You're on the latest version.");
    },
  });
  reg(ctx, { id: "help.toggleDevTools", title: "Toggle Developer Tools", category: "help", description: "Open the DevTools inspector", run: () => void window.ride.app.toggleDevTools() });
  reg(ctx, { id: "help.about", title: "About RIDE", category: "help", description: "Version, license and release info", run: () => ctx.openSettings("about") });

  // ── Settings shortcuts ──────────────────────────────────────────────────
  reg(ctx, { id: "settings.open", title: "Open Settings", category: "settings", keybinding: "Ctrl+,", description: "Open the settings dialog", run: () => ctx.openSettings() });
  reg(ctx, { id: "settings.account", title: "Account & Profile", category: "settings", description: "Sign in, profile and security", run: () => ctx.openSettings("account") });
  reg(ctx, { id: "settings.plans", title: "Plans & Billing", category: "settings", description: "Account type, student verification, team seats", run: () => ctx.openSettings("plans") });
  reg(ctx, { id: "settings.about", title: "About RIDE", category: "settings", description: "Version and licensing", run: () => ctx.openSettings("about") });
}
