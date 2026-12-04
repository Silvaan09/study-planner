import { app, BrowserWindow, dialog, ipcMain, Menu, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { NewerDatabaseError, openDatabase, type OpenedDatabase } from './db/database';
import { BackupError, backupPath, createManualBackup, listBackups, restoreDatabase } from './db/backups';
import { StudyService, UserError } from './service';
import { parseWindowState, type WindowState } from './windowState';
import { checkForUpdates, getUpdateStatus, initUpdater, installUpdate } from './updater';
import { getReleaseNotes, getWhatsNew, markWhatsNewSeen } from './whatsNew';
import { applyNativeTheme, getTheme, setTheme, windowBackground } from './theme';
import type { ApiMethod, ApiResponse, AppInfo, AutostartState } from '../shared/types';

const APP_FOLDER = 'StudyPlanner';

/**
 * User data lives in %APPDATA%\StudyPlanner — outside the install and build folders,
 * so rebuilding or reinstalling the app always finds the same database.
 * Development runs (`npm run dev`) use a separate folder so experiments never touch real data.
 * STUDY_PLANNER_DATA_DIR overrides both.
 */
function resolveDataDir(): string {
  if (process.env.STUDY_PLANNER_DATA_DIR) return path.resolve(process.env.STUDY_PLANNER_DATA_DIR);
  return path.join(app.getPath('appData'), app.isPackaged ? APP_FOLDER : `${APP_FOLDER}-dev`);
}

const dataDir = resolveDataDir();
app.setPath('userData', path.join(dataDir, 'app-state'));
app.setAppUserModelId('ch.silvanmeier.studyplanner');
// en-GB: date pickers use day/month order, Monday-first calendars and 24-hour time.
app.commandLine.appendSwitch('lang', 'en-GB');

/** Windows starts the app with this argument when "Start with Windows" is on; it then opens minimized. */
const AUTOSTART_ARG = '--autostart';
const launchedAtLogin = process.argv.includes(AUTOSTART_ARG);

let opened: OpenedDatabase | null = null;
let service: StudyService | null = null;
let mainWindow: BrowserWindow | null = null;

function iconPath(): string | undefined {
  const candidates = [path.join(process.resourcesPath ?? '', 'icon.png'), path.join(__dirname, '../../build/icon.png')];
  return candidates.find((p) => fs.existsSync(p));
}

function appInfo(): AppInfo {
  return {
    version: app.getVersion(),
    dataDir,
    dbPath: opened!.dbPath,
    backupDir: opened!.backupDir,
    schemaVersion: opened!.schemaVersion,
    isDev: !app.isPackaged,
  };
}

/** Swaps in a backup, then the renderer reloads. On failure the previous data stays (or is put back). */
function restoreFrom(source: string): void {
  const before = opened;
  try {
    opened = restoreDatabase(opened!, dataDir, source).opened;
  } catch (err) {
    if (err instanceof BackupError && err.reopened) opened = err.reopened;
    throw err;
  } finally {
    if (opened !== before) service = new StudyService(opened!.db);
  }
}

async function restoreBackupFromFile(): Promise<boolean> {
  const options: Electron.OpenDialogOptions = {
    title: 'Restore a backup',
    defaultPath: opened!.backupDir,
    filters: [{ name: 'Study Planner database', extensions: ['db'] }],
    properties: ['openFile'],
  };
  const picked = mainWindow ? await dialog.showOpenDialog(mainWindow, options) : await dialog.showOpenDialog(options);
  if (picked.canceled || picked.filePaths.length === 0) return false;
  restoreFrom(picked.filePaths[0]);
  return true;
}

/** "Start with Windows" is a login item (registry Run key); only for the installed app. */
function getAutostart(): AutostartState {
  if (!app.isPackaged) return { available: false, enabled: false };
  return { available: true, enabled: app.getLoginItemSettings({ args: [AUTOSTART_ARG] }).openAtLogin };
}

function setAutostart(enabled: unknown): AutostartState {
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: enabled === true, args: [AUTOSTART_ARG] });
  return getAutostart();
}

// Methods implemented outside the service (need Electron APIs).
const appMethods: Partial<Record<ApiMethod, (...args: any[]) => unknown>> = {
  appInfo,
  createBackup: (name: unknown) => createManualBackup(opened!.db, opened!.backupDir, name),
  openDataFolder: () => void shell.openPath(dataDir),
  listBackups: () => listBackups(opened!.backupDir),
  restoreBackup: (file: unknown) => restoreFrom(backupPath(opened!.backupDir, file)),
  restoreBackupFromFile,
  getAutostart,
  setAutostart,
  getUpdateStatus,
  checkForUpdates,
  installUpdate,
  getWhatsNew,
  getReleaseNotes,
  markWhatsNewSeen,
  getTheme,
  setTheme: (theme: unknown) => setTheme(theme, mainWindow),
  openExternalLink: (url: unknown) => {
    // Links in release notes; only web pages, never files or other protocols.
    if (typeof url === 'string' && /^https:\/\//.test(url)) void shell.openExternal(url);
  },
};

// Service methods callable from the UI. Anything not listed here is rejected.
const serviceMethods: ApiMethod[] = [
  'listSemesters', 'createSemester', 'updateSemester', 'deleteSemester', 'listSemesterOverview', 'getSemesterActivity',
  'listSubjects', 'subjectOverview', 'createSubject', 'updateSubject', 'deleteSubject',
  'createLecture', 'updateLecture', 'getLecture', 'deleteLecture', 'setLectureCompleted',
  'getExercise', 'getSeries', 'createExercise', 'updateExercise', 'setExerciseStatus', 'setExerciseHandedIn', 'setSessionStatus', 'moveExercise',
  'deleteExercise', 'extendSeries', 'setChecklistItemDone',
  'listBreaks', 'createBreak', 'updateBreak', 'deleteBreak',
  'getExam', 'createExam', 'updateExam', 'deleteExam',
  'getWeek', 'getOutstanding', 'getSemesterProgress', 'getToday', 'getStudyPeriod',
  'listTrash', 'restoreTrash', 'purgeTrash', 'emptyTrash',
];

function registerIpc(): void {
  ipcMain.handle('api', async (_event, method: ApiMethod, args: unknown[]): Promise<ApiResponse<unknown>> => {
    try {
      let value: unknown;
      // App methods may be async (e.g. fetching release notes); service methods are synchronous.
      if (method in appMethods) value = await appMethods[method]!(...args);
      else if (serviceMethods.includes(method)) value = (service as any)[method](...args);
      else throw new Error(`Unknown API method: ${String(method)}`);
      return { ok: true, value };
    } catch (err) {
      const userError = err instanceof UserError || err instanceof BackupError;
      if (!userError) console.error(`[api] ${method} failed:`, err);
      return { ok: false, error: err instanceof Error ? err.message : String(err), userError };
    }
  });
}

const MIN_WINDOW = { width: 960, height: 640 };
const windowStateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadWindowState(): WindowState {
  let json: string | null = null;
  try {
    json = fs.readFileSync(windowStateFile(), 'utf8');
  } catch {
    // No saved state yet: start maximized.
  }
  return parseWindowState(json, screen.getAllDisplays().map((d) => d.workArea), MIN_WINDOW);
}

function saveWindowState(state: WindowState): void {
  try {
    fs.mkdirSync(path.dirname(windowStateFile()), { recursive: true });
    fs.writeFileSync(windowStateFile(), JSON.stringify(state));
  } catch (err) {
    console.error('[window] could not save the window state:', err);
  }
}

function createWindow(): void {
  const saved = loadWindowState();
  mainWindow = new BrowserWindow({
    ...(saved.bounds ?? { width: 1400, height: 900 }),
    minWidth: MIN_WINDOW.width,
    minHeight: MIN_WINDOW.height,
    show: false,
    title: 'Study Planner',
    icon: iconPath(),
    // The theme's background, so the window never flashes another colour before the page has painted.
    backgroundColor: windowBackground(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  // Tracked through events: a minimized window doesn't report whether it was maximized before.
  const state: WindowState = { ...saved };
  // getNormalBounds = the size the window returns to when un-maximized/restored.
  const rememberBounds = () => {
    if (mainWindow && !mainWindow.isDestroyed()) state.bounds = mainWindow.getNormalBounds();
  };
  mainWindow.on('maximize', () => (state.maximized = true));
  mainWindow.on('unmaximize', () => (state.maximized = false));
  mainWindow.on('enter-full-screen', () => (state.fullScreen = true));
  mainWindow.on('leave-full-screen', () => (state.fullScreen = false));
  mainWindow.on('resize', rememberBounds);
  mainWindow.on('move', rememberBounds);
  mainWindow.on('close', rememberBounds);
  // Saved on 'closed', which fires however the window goes away ('close' doesn't for window.close()).
  mainWindow.on('closed', () => saveWindowState(state));
  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    if (!state.bounds) rememberBounds();
    if (launchedAtLogin) {
      // Started by Windows: wait in the taskbar. Maximizing now would show the window, so that waits until it's opened.
      if (saved.fullScreen || saved.maximized) {
        mainWindow.once('restore', () => {
          if (saved.fullScreen) mainWindow?.setFullScreen(true);
          else mainWindow?.maximize();
        });
      }
      mainWindow.minimize();
      return;
    }
    if (saved.fullScreen) mainWindow.setFullScreen(true);
    else if (saved.maximized) mainWindow.maximize();
    mainWindow.show();
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  // The theme goes along in the URL so the renderer applies it before its first render (see src/renderer/theme.ts).
  const theme = getTheme();
  if (devUrl) void mainWindow.loadURL(`${devUrl}?theme=${theme}`);
  else void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'), { query: { theme } });
}

function openDb(): boolean {
  try {
    opened = openDatabase(dataDir, { dailyBackup: true });
    service = new StudyService(opened.db);
    if (opened.integrityProblem) {
      dialog.showMessageBoxSync({
        type: 'warning',
        title: 'Study Planner',
        message: 'The database integrity check reported a problem.',
        detail: `${opened.integrityProblem}\n\nYour data was not changed. Backups are in:\n${opened.backupDir}`,
      });
    }
    return true;
  } catch (err) {
    const detail =
      err instanceof NewerDatabaseError
        ? err.message
        : `${err instanceof Error ? err.message : String(err)}\n\nYour existing data was not modified. Database folder:\n${dataDir}`;
    dialog.showErrorBox('Study Planner could not open its database', detail);
    return false;
  }
}

if (!app.requestSingleInstanceLock()) {
  // Only one instance may write to the database.
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    // Light or dark title bar, dropdowns and scrollbars, matching the chosen theme.
    applyNativeTheme();
    if (!openDb()) {
      app.quit();
      return;
    }
    registerIpc();
    createWindow();
    initUpdater(() => mainWindow);
  });

  app.on('window-all-closed', () => app.quit());

  app.on('will-quit', () => {
    try {
      opened?.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      opened?.db.close();
    } catch {
      // Closing is best-effort; SQLite's WAL keeps committed data safe regardless.
    }
  });
}
