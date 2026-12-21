import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { ArrowDownToLine, Check, ChevronDown, ChevronUp, FileUp, Heart, ShieldCheck, X } from 'lucide-react-native';
import { dateKey } from '../lib/training';
import {
  parseHealthChunked,
  parseHealthSummary,
  type HealthPreview,
  type HealthSnapshot,
} from '../lib/health-import';
import {
  createNativeChunkReader,
  pickDocument,
  readTextFile,
  shareJsonFile,
  triggerHaptic,
} from '../lib/native-files';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  health?: HealthSnapshot;
  ready: boolean;
  onImport: (incoming: HealthSnapshot, importSteps: boolean) => boolean;
};

export default function AppleHealth({ health, ready, onImport }: Props) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState<'7' | '30' | '90'>('30');
  const [preview, setPreview] = useState<HealthPreview | null>(null);
  const [source, setSource] = useState('');
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);
  const [replaceSteps, setReplaceSteps] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [shortcutOpen, setShortcutOpen] = useState(false);
  const [workoutsOpen, setWorkoutsOpen] = useState(false);

  const requestRef = useRef(0);
  const cancelledRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      requestRef.current++;
    };
  }, []);

  const today = dateKey();
  const summary = health?.days[today];
  const group = preview && source ? preview.sources[source] : undefined;
  const dates = Object.keys(group?.days ?? {}).sort();

  function reset() {
    cancelledRef.current = true;
    requestRef.current++;
    setPreview(null);
    setSource('');
    setError('');
    setMessage('');
    setBusy(false);
    setProgress(0);
  }

  async function handlePickFile() {
    const id = ++requestRef.current;
    cancelledRef.current = false;
    setProgress(0);
    setBusy(true);
    setError('');
    setMessage('');
    setPreview(null);
    setSource('');

    try {
      const picked = await pickDocument(['public.xml', 'application/xml', 'text/xml', 'application/json', 'public.json', '*/*']);
      if (!picked || id !== requestRef.current) return;

      if (/\.zip$/i.test(picked.name)) {
        throw new Error(
          'In Files, tap the exported ZIP to unzip it. Open apple_health_export, then select export.xml here.'
        );
      }
      if (!/\.(xml|json)$/i.test(picked.name)) {
        throw new Error('Choose export.xml or a daily-summary .json file.');
      }

      const start = new Date();
      start.setDate(start.getDate() - Number(range) + 1);
      const earliest = dateKey(start);

      let parsed: HealthPreview;
      if (/\.json$/i.test(picked.name)) {
        const text = await readTextFile(picked.uri);
        parsed = parseHealthSummary(text, earliest, today);
      } else {
        const reader = await createNativeChunkReader(picked.uri, picked.size);
        parsed = await parseHealthChunked(reader, earliest, today, {
          isCancelled: () => cancelledRef.current || id !== requestRef.current,
          onProgress: pct => {
            if (id === requestRef.current) setProgress(pct);
          },
        });
      }

      if (id !== requestRef.current) return;
      setPreview(parsed);
      const sources = Object.keys(parsed.sources);
      if (sources.length === 1) setSource(sources[0]);
    } catch (e) {
      if (id === requestRef.current) {
        setError(e instanceof Error ? e.message : 'The file could not be read.');
      }
    } finally {
      if (id === requestRef.current) setBusy(false);
    }
  }

  function handleSave() {
    if (!group) return;
    const ok = onImport(
      { source, importedAt: new Date().toISOString(), days: group.days, workouts: group.workouts },
      replaceSteps
    );
    if (ok) {
      triggerHaptic('success');
      setMessage('Apple Health activity imported and saved on this device.');
      setPreview(null);
      setSource('');
    } else {
      setError('Storage is full or unavailable. This import is in memory only; use Export all data to back it up.');
    }
  }

  async function handleDownloadSample() {
    try {
      const sample = JSON.stringify(
        { days: [{ date: today, steps: 6500, distanceKm: 4.2, activeEnergyKcal: 210 }] },
        null,
        2
      );
      await shareJsonFile(sample, 'form-health-summary-example.json');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not share example JSON.');
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.symbol}>
            <Heart size={22} color={colors.healthPink} fill={colors.healthPink} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.title}>Apple Health</Text>
            <Text style={styles.subtitle}>
              {health ? `Last imported ${new Date(health.importedAt).toLocaleDateString()}` : 'Your activity, together in one place.'}
            </Text>
          </View>
        </View>
        <View style={styles.modeTag}>
          <Text style={styles.modeText}>FILE IMPORT</Text>
        </View>
      </View>

      <Text style={styles.intro}>
        Bring in steps, walking/running distance, active energy and recorded workouts. Import again when you want to
        refresh your data.
      </Text>

      {health ? (
        <>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>IMPORTED STEPS · TODAY</Text>
              <Text style={styles.statVal}>{summary?.steps?.toLocaleString() ?? '—'}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>DISTANCE · TODAY</Text>
              <Text style={styles.statVal}>
                {summary?.distanceKm !== undefined ? `${summary.distanceKm.toFixed(2)} km` : '—'}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>ACTIVE ENERGY · TODAY</Text>
              <Text style={styles.statVal}>
                {summary?.activeEnergyKcal !== undefined ? `${Math.round(summary.activeEnergyKcal)} kcal` : '—'}
              </Text>
            </View>
          </View>
          <Text style={styles.smallText}>
            Latest import source: {health.source}. A dash means no imported value for today.
          </Text>
        </>
      ) : null}

      <Pressable
        style={[styles.openBtn, !ready && styles.disabled]}
        disabled={!ready}
        onPress={() => {
          if (open && busy) reset();
          setOpen(v => !v);
        }}
      >
        {open ? <X size={17} color={colors.textSoft} /> : <FileUp size={17} color={colors.textSoft} />}
        <Text style={styles.openBtnText}>{open ? 'Close import' : 'Import Apple Health'}</Text>
      </Pressable>

      {open ? (
        <View style={styles.importPanel}>
          <View style={styles.stepsList}>
            <Text style={styles.stepItem}>
              1. On your iPhone, open <Text style={styles.bold}>Health → profile picture → Export All Health Data</Text>.
              Save the archive to Files.
            </Text>
            <Text style={styles.stepItem}>
              2. In Files, tap the ZIP to unzip it. Inside <Text style={styles.bold}>apple_health_export</Text>, find{' '}
              <Text style={styles.bold}>export.xml</Text>.
            </Text>
            <Text style={styles.stepItem}>
              3. Choose a date range below, select that file, review one source, then confirm the import.
            </Text>
          </View>

          <View style={styles.noteBox}>
            <ShieldCheck size={16} color="#b9d2a3" />
            <Text style={styles.noteText}>
              The file is processed locally on your iPhone. FORM does not upload it. Only the selected activity
              summaries are saved.
            </Text>
          </View>

          <Pressable
            onPress={() =>
              void Linking.openURL('https://support.apple.com/guide/iphone/share-your-health-data-iph5ede58c3d/ios')
            }
          >
            <Text style={styles.linkText}>Apple’s export instructions ↗</Text>
          </Pressable>

          <Text style={styles.fieldLabel}>Date range</Text>
          <View style={styles.rangeRow}>
            {(['7', '30', '90'] as const).map(val => {
              const active = range === val;
              return (
                <Pressable
                  key={val}
                  style={[styles.rangeChip, active && styles.rangeChipActive]}
                  onPress={() => {
                    reset();
                    setRange(val);
                  }}
                >
                  <Text style={[styles.rangeChipText, active && styles.rangeChipTextActive]}>Last {val} days</Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            style={[styles.pickBtn, busy && styles.disabled]}
            disabled={busy}
            onPress={handlePickFile}
          >
            <FileUp size={17} color={colors.text} />
            <Text style={styles.pickBtnText}>Select export.xml or summary.json</Text>
          </Pressable>

          <Text style={styles.smallText}>
            No file-size cutoff. Large XML exports are read in 512 KB chunks; keep the app open while processing.
            Activity is grouped by the sample’s start date. Single-source totals may differ from Apple’s combined Health
            totals.
          </Text>

          {busy ? (
            <View style={styles.progressBox}>
              <Text style={styles.progressLabel}>Reading your activity… {progress}%</Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progress}%` }]} />
              </View>
              <Pressable
                style={styles.cancelBtn}
                onPress={() => {
                  reset();
                  setMessage('Import cancelled. Nothing was saved.');
                }}
              >
                <Text style={styles.openBtnText}>Cancel import</Text>
              </Pressable>
            </View>
          ) : null}

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {message ? (
            <View style={styles.successBox}>
              <Check size={16} color={colors.lime} />
              <Text style={styles.successText}>{message}</Text>
            </View>
          ) : null}

          {preview ? (
            <View style={styles.previewBox}>
              <Text style={styles.fieldLabel}>Choose one source</Text>
              <Pressable style={styles.sourceSelect} onPress={() => setSourcePickerOpen(true)}>
                <Text style={styles.sourceSelectText} numberOfLines={1}>
                  {source
                    ? `${source} · ${Object.keys(preview.sources[source]?.days ?? {}).length} days · ${preview.sources[source]?.workouts.length ?? 0} workouts`
                    : 'Select a source…'}
                </Text>
                <ChevronDown size={16} color={colors.muted} />
              </Pressable>
              <Text style={styles.smallText}>
                Choose your iPhone for phone-recorded activity. Sources are never summed together.
              </Text>

              {group ? (
                <View style={styles.previewDetails}>
                  <Text style={styles.previewHeading}>Review before saving</Text>
                  <Text style={styles.smallText}>
                    {dates.length
                      ? `${dates[0]} to ${dates[dates.length - 1]} · ${dates.length} activity days`
                      : 'No daily metrics for this source'}{' '}
                    · {group.workouts.length} workouts
                  </Text>

                  {dates.length > 0 ? (
                    <View style={styles.table}>
                      <View style={styles.tableHeader}>
                        <Text style={[styles.th, { flex: 1.3 }]}>Date</Text>
                        <Text style={[styles.th, { flex: 1, textAlign: 'right' }]}>Steps</Text>
                        <Text style={[styles.th, { flex: 0.8, textAlign: 'right' }]}>km</Text>
                        <Text style={[styles.th, { flex: 0.8, textAlign: 'right' }]}>kcal</Text>
                      </View>
                      {dates
                        .slice(-7)
                        .reverse()
                        .map(d => (
                          <View key={d} style={styles.tableRow}>
                            <Text style={[styles.td, { flex: 1.3 }]}>{d}</Text>
                            <Text style={[styles.td, { flex: 1, textAlign: 'right' }]}>
                              {group.days[d].steps?.toLocaleString() ?? '—'}
                            </Text>
                            <Text style={[styles.td, { flex: 0.8, textAlign: 'right' }]}>
                              {group.days[d].distanceKm?.toFixed(2) ?? '—'}
                            </Text>
                            <Text style={[styles.td, { flex: 0.8, textAlign: 'right' }]}>
                              {group.days[d].activeEnergyKcal !== undefined
                                ? Math.round(group.days[d].activeEnergyKcal!)
                                : '—'}
                            </Text>
                          </View>
                        ))}
                    </View>
                  ) : null}

                  <Text style={styles.smallText}>
                    Showing up to 7 latest days. All {dates.length} selected days will be imported.
                  </Text>

                  <View style={styles.switchRow}>
                    <Switch
                      value={replaceSteps}
                      onValueChange={setReplaceSteps}
                      trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
                      thumbColor={replaceSteps ? colors.lime : '#a0a0a6'}
                    />
                    <Text style={styles.switchText}>
                      Use imported steps in my dashboard. Replace existing step totals for matching dates.
                    </Text>
                  </View>

                  <Text style={styles.smallText}>
                    Daily summaries replace previous imports for the same dates. Recorded workouts are listed separately
                    from your gym logs and do not add to lifting volume.
                  </Text>

                  <Pressable style={styles.primaryBtn} onPress={handleSave}>
                    <Check size={17} color={colors.limeInk} />
                    <Text style={styles.primaryBtnText}>Confirm import</Text>
                  </Pressable>
                </View>
              ) : null}

              {preview.skipped > 0 ? (
                <Text style={styles.smallText}>
                  {preview.skipped} activity records with unsupported units or values were skipped.
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.accordion}>
            <Pressable style={styles.accordionTrigger} onPress={() => setShortcutOpen(v => !v)}>
              <Text style={styles.accordionTitle}>Use a smaller file from Apple Shortcuts</Text>
              {shortcutOpen ? (
                <ChevronUp size={16} color={colors.muted} />
              ) : (
                <ChevronDown size={16} color={colors.muted} />
              )}
            </Pressable>
            {shortcutOpen ? (
              <View style={styles.accordionBody}>
                <Text style={styles.smallText}>
                  In Shortcuts, use Find Health Samples filtered to Steps for a single calendar day. Sum their values,
                  format the date as yyyy-MM-dd, and save a JSON text file using this structure:
                </Text>
                <View style={styles.codeBox}>
                  <Text style={styles.codeText}>{'{"days":[{"date":"2026-10-29","steps":6500}]}'}</Text>
                </View>
                <Text style={styles.smallText}>
                  You may also include distanceKm and activeEnergyKcal as daily totals.
                </Text>
                <Pressable style={styles.sampleBtn} onPress={handleDownloadSample}>
                  <ArrowDownToLine size={15} color={colors.lime} />
                  <Text style={styles.sampleBtnText}>Share example JSON</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      {health && health.workouts.length > 0 ? (
        <View style={styles.accordion}>
          <Pressable style={styles.accordionTrigger} onPress={() => setWorkoutsOpen(v => !v)}>
            <Text style={styles.accordionTitle}>Imported workouts · {health.workouts.length}</Text>
            {workoutsOpen ? (
              <ChevronUp size={16} color={colors.muted} />
            ) : (
              <ChevronDown size={16} color={colors.muted} />
            )}
          </Pressable>
          {workoutsOpen ? (
            <View style={styles.workoutsList}>
              {health.workouts.slice(0, 20).map(w => (
                <View key={w.id} style={styles.workoutRow}>
                  <Text style={styles.workoutType}>{w.type}</Text>
                  <Text style={styles.workoutMeta}>
                    {w.date} · {w.minutes} min
                  </Text>
                </View>
              ))}
              {health.workouts.length > 20 ? (
                <Text style={styles.smallText}>
                  Showing the latest 20 of {health.workouts.length} saved workouts.
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      <SheetModal
        visible={sourcePickerOpen && !!preview}
        title="Choose one source"
        eyebrow="APPLE HEALTH"
        onClose={() => setSourcePickerOpen(false)}
      >
        <View style={{ gap: 6 }}>
          {Object.entries(preview?.sources ?? {}).map(([srcName, g]) => {
            const active = srcName === source;
            return (
              <Pressable
                key={srcName}
                style={[styles.sourceOption, active && styles.sourceOptionActive]}
                onPress={() => {
                  setSource(srcName);
                  setSourcePickerOpen(false);
                }}
              >
                <View style={styles.flex1}>
                  <Text style={[styles.sourceOptionTitle, active && { color: colors.lime }]}>{srcName}</Text>
                  <Text style={styles.smallText}>
                    {Object.keys(g.days).length} days · {g.workouts.length} workouts
                  </Text>
                </View>
                {active ? <Check size={18} color={colors.lime} /> : null}
              </Pressable>
            );
          })}
        </View>
      </SheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.healthBg,
    borderWidth: 1,
    borderColor: colors.healthBorder,
    borderRadius: 26,
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  symbol: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.healthPinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 11,
    color: '#b5b2b9',
    marginTop: 2,
  },
  modeTag: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  modeText: {
    fontSize: 8,
    letterSpacing: 0.7,
    color: '#b9adb4',
    fontWeight: '700',
  },
  intro: {
    fontSize: 13,
    lineHeight: 20,
    color: '#b5b2b9',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 7,
  },
  statBox: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 11,
  },
  statLabel: {
    fontSize: 7.5,
    letterSpacing: 0.4,
    color: '#b6a9b5',
    fontWeight: '700',
  },
  statVal: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginTop: 8,
    fontVariant: ['tabular-nums'],
  },
  smallText: {
    fontSize: 11,
    lineHeight: 17,
    color: '#a8a0ab',
  },
  openBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  openBtnText: {
    color: colors.textSoft,
    fontSize: 13,
    fontWeight: '600',
  },
  importPanel: {
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
    paddingTop: 16,
    gap: 12,
  },
  stepsList: {
    gap: 8,
  },
  stepItem: {
    fontSize: 13,
    lineHeight: 20,
    color: '#c7c5cb',
  },
  bold: {
    fontWeight: '700',
    color: colors.text,
  },
  noteBox: {
    flexDirection: 'row',
    gap: 9,
    padding: 13,
    borderRadius: 12,
    backgroundColor: 'rgba(199,250,101,0.08)',
  },
  noteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: '#b9d2a3',
  },
  linkText: {
    color: '#98af82',
    fontSize: 12,
  },
  fieldLabel: {
    fontSize: 12,
    color: '#d2ccd1',
    fontWeight: '600',
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rangeChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: '#2c292e',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeChipActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  rangeChipText: {
    fontSize: 12,
    color: '#d2ccd1',
    fontWeight: '600',
  },
  rangeChipTextActive: {
    color: colors.lime,
  },
  pickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#2c292e',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  pickBtnText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  progressBox: {
    padding: 15,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    gap: 10,
  },
  progressLabel: {
    fontSize: 13,
    color: '#d3c9d0',
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    borderRadius: 8,
    backgroundColor: '#39323c',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.lime,
  },
  cancelBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: 12,
    padding: 13,
  },
  errorText: {
    color: colors.errorText,
    fontSize: 12,
    lineHeight: 18,
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(199,250,101,0.09)',
    borderRadius: 12,
    padding: 13,
  },
  successText: {
    flex: 1,
    color: colors.lime,
    fontSize: 13,
  },
  previewBox: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#141116',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    gap: 10,
  },
  sourceSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2c292e',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 13,
    gap: 8,
  },
  sourceSelectText: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
  },
  previewDetails: {
    gap: 10,
    marginTop: 6,
  },
  previewHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  table: {
    marginVertical: 4,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  th: {
    fontSize: 10,
    color: '#a8a0ab',
    fontWeight: '600',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  td: {
    fontSize: 12,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchText: {
    flex: 1,
    fontSize: 12,
    color: '#d2ccd1',
    lineHeight: 18,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.lime,
    minHeight: 50,
    borderRadius: 15,
  },
  primaryBtnText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  accordion: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
  },
  accordionTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  accordionTitle: {
    fontSize: 13,
    color: '#d5c6d0',
    fontWeight: '600',
  },
  accordionBody: {
    gap: 10,
    paddingBottom: 8,
  },
  codeBox: {
    backgroundColor: '#100d12',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
  },
  codeText: {
    color: '#d6c5d1',
    fontSize: 11,
    fontFamily: 'Courier',
  },
  sampleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
  },
  sampleBtnText: {
    color: colors.lime,
    fontSize: 13,
    fontWeight: '600',
  },
  workoutsList: {
    gap: 4,
    paddingBottom: 6,
  },
  workoutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 10,
  },
  workoutType: {
    fontSize: 13,
    color: colors.text,
    fontWeight: '600',
    flex: 1,
  },
  workoutMeta: {
    fontSize: 11,
    color: '#aaa0ac',
  },
  sourceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
  },
  sourceOptionActive: {
    backgroundColor: colors.limeSoft,
  },
  sourceOptionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  flex1: {
    flex: 1,
  },
  disabled: {
    opacity: 0.45,
  },
});
