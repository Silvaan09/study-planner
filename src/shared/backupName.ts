/**
 * The optional name of a backup made in Settings. It becomes part of the file name ("manual-<name>-<stamp>.db"), so
 * it may not contain characters Windows refuses in file names. Shared by the dialog (inline error) and the main
 * process (which checks again).
 */
export const BACKUP_NAME_MAX = 60;

const FORBIDDEN = /[\\/:*?"<>|\u0000-\u001f]/;

/** Why `name` can't be used (shown under the field), or null. Surrounding spaces don't count; empty = no name. */
export function backupNameError(name: string): string | null {
  const n = name.trim();
  if (FORBIDDEN.test(n)) return 'Can\'t contain \\ / : * ? " < > |';
  if (n.length > BACKUP_NAME_MAX) return `At most ${BACKUP_NAME_MAX} characters`;
  return null;
}
