import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowDownToLine, FileUp, ShieldCheck } from 'lucide-react-native';
import { parseBackup, serializeBackup } from '../lib/backup';
import { pickDocument, readTextFile, shareJsonFile, triggerHaptic } from '../lib/native-files';
import { activeProgram } from '../lib/programs';
import { dateKey, type Store } from '../lib/training';
import { colors } from '../theme';

type Props = {
  data: Store;
  onRestore: (data: Store) => Promise<boolean>;
  onExport?: () => Promise<void>;
  protectedRaw?: string | null;
};

export default function DataTransfer({ data, onRestore, onExport, protectedRaw }: Props) {
  const [preview, setPreview] = useState<Store | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const requestRef = useRef(0);

  async function handleExport() {
    setError('');
    setMessage('');
    try {
      triggerHaptic('light');
      if (onExport) {
        await onExport();
      } else {
        await shareJsonFile(serializeBackup(data), `form-backup-${dateKey()}.json`);
      }
      setMessage('Backup ready to save or share.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not export backup.');
    }
  }

  async function handleExportProtected() {
    if (!protectedRaw) return;
    setError('');
    try {
      await shareJsonFile(protectedRaw, `form-original-${dateKey()}.json`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not export original file.');
    }
  }

  async function handlePick() {
    const id = ++requestRef.current;
    setBusy(true);
    setError('');
    setMessage('');
    setPreview(null);
    try {
      const picked = await pickDocument(['application/json', 'public.json', '*/*']);
      if (!picked || id !== requestRef.current) return;
      const text = await readTextFile(picked.uri);
      const parsed = parseBackup(text);
      if (id === requestRef.current) setPreview(parsed);
    } catch (e) {
      if (id === requestRef.current) {
        setError(e instanceof Error ? e.message : 'The file could not be read.');
      }
    } finally {
      if (id === requestRef.current) setBusy(false);
    }
  }

  async function handleRestore() {
    if (!preview) return;
    setError('');
    const ok = await onRestore(preview);
    if (ok) {
      triggerHaptic('success');
      setPreview(null);
      setMessage('Backup restored. Your plan, history and unfinished workout are ready.');
    } else {
      setError('The backup could not be saved. Your current records have not been replaced.');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View style={styles.headingText}>
          <Text style={styles.eyebrow}>TAKE YOUR PROGRESS WITH YOU</Text>
          <Text style={styles.title}>Backup & transfer</Text>
        </View>
        <ShieldCheck size={22} color={colors.lime} />
      </View>

      <Text style={styles.muted}>
        Export on this iPhone, save or share the JSON file, then import it on another device or the FORM website. Your
        profile, split, custom routines, steps, Health imports and unfinished session travel together.
      </Text>

      <View style={styles.actionsRow}>
        <Pressable style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]} onPress={handleExport}>
          <ArrowDownToLine size={17} color={colors.textSoft} />
          <Text style={styles.secondaryText}>Export all data</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, busy && styles.disabled, pressed && styles.pressed]}
          disabled={busy}
          onPress={handlePick}
        >
          <FileUp size={17} color={colors.textSoft} />
          <Text style={styles.secondaryText}>{busy ? 'Reading…' : 'Import backup'}</Text>
        </Pressable>
      </View>

      {protectedRaw ? (
        <Pressable style={styles.textBtn} onPress={handleExportProtected}>
          <Text style={styles.textBtnLabel}>Download protected original file</Text>
          <ArrowDownToLine size={15} color={colors.lime} />
        </Pressable>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {message ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{message}</Text>
        </View>
      ) : null}

      {preview ? (
        <View style={styles.previewBox}>
          <Text style={styles.previewTitle}>Review your backup</Text>
          <View style={styles.dl}>
            {preview.profile ? <Row label="Profile" value={preview.profile.name} /> : null}
            <Row
              label="Training plan"
              value={preview.preferences ? activeProgram(preview.preferences).name : 'Not selected yet'}
            />
            <Row label="Completed workouts" value={String(preview.sessions.length)} />
            <Row label="Step records" value={`${Object.keys(preview.steps).length} days`} />
            <Row label="Custom splits" value={String(preview.preferences?.customPrograms.length ?? 0)} />
            <Row label="Unfinished workout" value={preview.draft?.name ?? 'None'} />
            <Row
              label="Health activity"
              value={`${Object.keys(preview.health?.days ?? {}).length} days · ${preview.health?.workouts.length ?? 0} workouts`}
            />
          </View>
          <Text style={styles.muted}>
            Restoring replaces the records on this device with this backup. Export your current data first if you want
            to keep both copies.
          </Text>
          <View style={styles.actionsRow}>
            <Pressable style={styles.secondaryBtn} onPress={() => setPreview(null)}>
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.primaryBtn} onPress={handleRestore}>
              <Text style={styles.primaryText}>Restore this backup</Text>
              <FileUp size={16} color={colors.limeInk} />
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.dlRow}>
      <Text style={styles.dt}>{label}</Text>
      <Text style={styles.dd} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headingText: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#a4aa9d',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    marginTop: 5,
    letterSpacing: -0.4,
  },
  muted: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  secondaryText: {
    color: colors.textSoft,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: colors.lime,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 13,
    fontWeight: '700',
  },
  textBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  textBtnLabel: {
    color: colors.lime,
    fontSize: 13,
    fontWeight: '600',
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: 12,
    padding: 13,
  },
  errorText: {
    color: colors.errorText,
    fontSize: 13,
    lineHeight: 19,
  },
  successBox: {
    backgroundColor: 'rgba(199,250,101,0.09)',
    borderRadius: 12,
    padding: 13,
  },
  successText: {
    color: colors.lime,
    fontSize: 13,
    lineHeight: 19,
  },
  previewBox: {
    marginTop: 8,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    backgroundColor: 'rgba(199,250,101,0.05)',
    gap: 12,
  },
  previewTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  dl: {
    gap: 10,
  },
  dlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 14,
  },
  dt: {
    fontSize: 12,
    color: colors.muted,
  },
  dd: {
    fontSize: 12,
    color: colors.text,
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.45,
  },
});
