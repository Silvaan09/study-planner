import { useRef, useState } from 'react';
import { api } from '../api';
import { backupNameError } from '../../shared/backupName';
import { Modal, useUi } from '../ui';
import { Field, Footer, saveOnEnter } from './fields';

/**
 * Settings → Create backup now: asks for an optional name (so you later know why you made it), then makes the backup.
 * Closes with the name used ('' = none) once the backup exists; undefined = cancelled.
 */
export function CreateBackupDialog({ close }: { close: (name?: string) => void }) {
  const ui = useUi();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const creating = useRef(false);
  const error = backupNameError(name);

  const create = async () => {
    if (error || creating.current) return;
    creating.current = true;
    setBusy(true);
    const file = await ui.run(() => api.createBackup(name.trim()));
    creating.current = false;
    setBusy(false);
    if (file) close(name.trim());
  };

  return (
    <Modal
      title="Create backup"
      onClose={() => close()}
      width={440}
      footer={<Footer onCancel={() => close()} onSave={create} disabled={!!error || busy} saveLabel="Create backup" />}
    >
      <Field label="Name (optional)" error={error} hint="Shown in the list of backups, so you know later why you made it.">
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={saveOnEnter(create)}
          placeholder="e.g. Before deleting old subjects"
          autoFocus
        />
      </Field>
    </Modal>
  );
}
