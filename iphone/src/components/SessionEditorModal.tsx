import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Calendar, Check, Plus, Trash2 } from 'lucide-react-native';
import { validDay } from '../lib/health-import';
import { deepClone } from '../lib/id';
import { triggerHaptic } from '../lib/native-files';
import { dateKey, type Session, type SetLog, type SetTag } from '../lib/training';
import { displayToKg, kgToDisplay, type WeightUnit } from '../lib/units';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  session: Session | null;
  unit: WeightUnit;
  onClose: () => void;
  onSave: (updated: Session) => void;
  onDelete: (sessionId: string) => void;
};

export default function SessionEditorModal({ session, unit, onClose, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<Session | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  useEffect(() => {
    setDatePickerOpen(false);
    if (session) {
      setDraft(deepClone(session));
      setConfirmDelete(false);
      setError('');
    } else {
      setDraft(null);
    }
  }, [session]);

  if (!draft) return null;

  function updateSet(exIdx: number, setIdx: number, field: 'weight' | 'reps', raw: string) {
    if (!draft) return;
    const next = deepClone(draft);
    const cleaned = raw.replace(',', '.');
    const num = Number(cleaned);
    if (field === 'weight') {
      const kg = cleaned.trim() === '' ? 0 : Number.isFinite(num) ? Math.max(0, Math.min(2000, displayToKg(num, unit))) : next.exercises[exIdx].sets[setIdx].weight;
      next.exercises[exIdx].sets[setIdx].weight = kg;
    } else {
      const reps = cleaned.trim() === '' ? 0 : Number.isFinite(num) ? Math.max(0, Math.min(500, Math.floor(num))) : next.exercises[exIdx].sets[setIdx].reps;
      next.exercises[exIdx].sets[setIdx].reps = reps;
    }
    setDraft(next);
  }

  function addSet(exIdx: number) {
    if (!draft || draft.exercises[exIdx].sets.length >= 12) return;
    const next = deepClone(draft);
    const prev = next.exercises[exIdx].sets[next.exercises[exIdx].sets.length - 1];
    next.exercises[exIdx].sets.push({ weight: prev?.weight ?? 0, reps: prev?.reps ?? 10, done: true });
    setDraft(next);
  }

  function removeSet(exIdx: number, setIdx: number) {
    if (!draft || draft.exercises[exIdx].sets.length <= 1) return;
    const next = deepClone(draft);
    next.exercises[exIdx].sets.splice(setIdx, 1);
    setDraft(next);
  }

  function cycleTag(exIdx: number, setIdx: number) {
    if (!draft) return;
    const tagCycle: SetTag[] = ['normal', 'drop', 'failure'];
    const next = deepClone(draft);
    const cur = next.exercises[exIdx].sets[setIdx].tag ?? 'normal';
    const nextTag = tagCycle[(tagCycle.indexOf(cur) + 1) % tagCycle.length];
    next.exercises[exIdx].sets[setIdx].tag = nextTag === 'normal' ? undefined : nextTag;
    triggerHaptic('light');
    setDraft(next);
  }

  function handleSave() {
    if (!draft) return;
    if (!validDay(draft.date)) {
      setError('Choose a valid session date.');
      return;
    }
    if (!draft.name.trim()) {
      setError('Session name cannot be empty.');
      return;
    }
    const hasZeroRep = draft.exercises.some(ex => ex.sets.some(s => s.reps < 1));
    if (hasZeroRep) {
      setError('Every saved set must have at least 1 rep (or delete the set).');
      return;
    }
    triggerHaptic('success');
    onSave({
      ...draft,
      name: draft.name.trim(),
      note: draft.note?.trim() || undefined,
      exercises: draft.exercises.map(e => ({
        ...e,
        note: e.note?.trim() || undefined,
      })),
    });
  }

  return (
    <SheetModal visible={!!session} title="Edit workout" eyebrow="SESSION HISTORY" onClose={onClose}>
      <View style={styles.wrap}>
        <View style={styles.row2}>
          <View style={[styles.field, { flex: 1.3 }]}>
            <Text style={styles.label}>Session name</Text>
            <TextInput
              style={styles.input}
              value={draft.name}
              onChangeText={t => setDraft({ ...draft, name: t })}
              maxLength={100}
            />
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Date</Text>
            <Pressable
              style={[styles.input, styles.dateButton]}
              accessibilityRole="button"
              accessibilityLabel={`Session date, ${draft.date}. Choose date`}
              accessibilityState={{ expanded: datePickerOpen }}
              onPress={() => setDatePickerOpen(open => !open)}
            ><Text style={{ color: colors.text }}>{draft.date}</Text><Calendar size={16} color={colors.lime} /></Pressable>
          </View>
        </View>

        {datePickerOpen && <View>
          <DateTimePicker
            value={validDay(draft.date) ? new Date(`${draft.date}T12:00:00`) : new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            themeVariant="dark"
            textColor={colors.text}
            maximumDate={new Date()}
            onChange={(event, date) => {
              if (Platform.OS !== 'ios') setDatePickerOpen(false);
              if (event.type !== 'dismissed' && date) setDraft(current => current ? { ...current, date: dateKey(date) } : current);
            }}
          />
          {Platform.OS === 'ios' && <Pressable accessibilityRole="button" onPress={() => setDatePickerOpen(false)} style={styles.secondaryBtn}>
            <Text style={styles.secondaryText}>Done</Text>
          </Pressable>}
        </View>}

        <View style={styles.field}>
          <Text style={styles.label}>Session note</Text>
          <TextInput
            style={styles.input}
            placeholder="Optional session note…"
            placeholderTextColor="#6e6e75"
            value={draft.note ?? ''}
            onChangeText={t => setDraft({ ...draft, note: t })}
          />
        </View>

        {draft.exercises.map((ex, exIdx) => (
          <View key={`${ex.name}-${exIdx}`} style={styles.exCard}>
            <Text style={styles.exTitle}>{ex.name}</Text>
            <TextInput
              style={styles.exNoteInput}
              placeholder="Exercise note…"
              placeholderTextColor="#6e6e75"
              value={ex.note ?? ''}
              onChangeText={t => {
                const next = deepClone(draft);
                next.exercises[exIdx].note = t;
                setDraft(next);
              }}
            />

            <View style={styles.headerRow}>
              <Text style={[styles.colLabel, { width: 26 }]}>#</Text>
              <Text style={[styles.colLabel, { flex: 1 }]}>WEIGHT ({unit.toUpperCase()})</Text>
              <Text style={[styles.colLabel, { flex: 1 }]}>REPS</Text>
              <View style={{ width: 30 }} />
            </View>

            {ex.sets.map((s, setIdx) => (
              <EditorSetRow
                key={`${ex.name}-${setIdx}-${unit}`}
                index={setIdx}
                set={s}
                unit={unit}
                canRemove={ex.sets.length > 1}
                onCycleTag={() => cycleTag(exIdx, setIdx)}
                onChangeWeight={t => updateSet(exIdx, setIdx, 'weight', t)}
                onChangeReps={t => updateSet(exIdx, setIdx, 'reps', t)}
                onRemove={() => removeSet(exIdx, setIdx)}
              />
            ))}

            <Pressable style={styles.addBtn} onPress={() => addSet(exIdx)}>
              <Plus size={14} color={colors.lime} />
              <Text style={styles.addBtnText}>Add set</Text>
            </Pressable>
          </View>
        ))}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Pressable style={styles.primaryBtn} onPress={handleSave}>
          <Check size={17} color={colors.limeInk} />
          <Text style={styles.primaryText}>Save changes</Text>
        </Pressable>

        {confirmDelete ? (
          <View style={styles.deleteConfirm}>
            <Text style={styles.deleteWarn}>Delete this workout permanently?</Text>
            <View style={styles.row2}>
              <Pressable style={styles.secondaryBtn} onPress={() => setConfirmDelete(false)}>
                <Text style={styles.secondaryText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.dangerBtn}
                onPress={() => {
                  triggerHaptic('medium');
                  onDelete(draft.id);
                }}
              >
                <Trash2 size={15} color="#fff" />
                <Text style={styles.dangerText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable style={styles.deleteLink} onPress={() => setConfirmDelete(true)}>
            <Trash2 size={14} color="#ff8e72" />
            <Text style={styles.deleteLinkText}>Delete workout</Text>
          </Pressable>
        )}
      </View>
    </SheetModal>
  );
}

function EditorSetRow({
  index,
  set,
  unit,
  canRemove,
  onCycleTag,
  onChangeWeight,
  onChangeReps,
  onRemove,
}: {
  index: number;
  set: SetLog;
  unit: WeightUnit;
  canRemove: boolean;
  onCycleTag: () => void;
  onChangeWeight: (raw: string) => void;
  onChangeReps: (raw: string) => void;
  onRemove: () => void;
}) {
  const [weightText, setWeightText] = useState(String(kgToDisplay(set.weight, unit)));
  const [repsText, setRepsText] = useState(String(set.reps));
  const [wFocus, setWFocus] = useState(false);
  const [rFocus, setRFocus] = useState(false);

  useEffect(() => {
    if (!wFocus) setWeightText(String(kgToDisplay(set.weight, unit)));
  }, [set.weight, unit, wFocus]);

  useEffect(() => {
    if (!rFocus) setRepsText(String(set.reps));
  }, [set.reps, rFocus]);

  const tag = set.tag ?? 'normal';
  const tagLabel = tag === 'drop' ? 'D' : tag === 'failure' ? 'F' : String(index + 1);

  return (
    <View style={styles.setRow}>
      <Pressable
        style={[
          styles.tagBadge,
          tag === 'drop' && styles.tagDrop,
          tag === 'failure' && styles.tagFailure,
        ]}
        onPress={onCycleTag}
      >
        <Text
          style={[
            styles.setIdx,
            tag === 'drop' && { color: '#ffd166' },
            tag === 'failure' && { color: '#ff7b7b' },
          ]}
        >
          {tagLabel}
        </Text>
      </Pressable>
      <TextInput
        style={styles.numInput}
        keyboardType="decimal-pad"
        selectTextOnFocus
        value={weightText}
        onFocus={() => setWFocus(true)}
        onChangeText={t => {
          setWeightText(t);
          onChangeWeight(t);
        }}
        onBlur={() => {
          setWFocus(false);
          setWeightText(String(kgToDisplay(set.weight, unit)));
        }}
      />
      <TextInput
        style={styles.numInput}
        keyboardType="number-pad"
        selectTextOnFocus
        value={repsText}
        onFocus={() => setRFocus(true)}
        onChangeText={t => {
          setRepsText(t);
          onChangeReps(t);
        }}
        onBlur={() => {
          setRFocus(false);
          setRepsText(String(set.reps));
        }}
      />
      <Pressable
        style={[styles.trashBtn, !canRemove && styles.disabled]}
        disabled={!canRemove}
        onPress={onRemove}
      >
        <Trash2 size={14} color="#ff8e72" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 44,
    paddingHorizontal: 12,
    color: colors.text,
    fontSize: 14,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  exCard: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  tagBadge: {
    width: 30,
    height: 36,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagDrop: {
    backgroundColor: 'rgba(255,209,102,0.16)',
    borderColor: 'rgba(255,209,102,0.45)',
  },
  tagFailure: {
    backgroundColor: 'rgba(255,123,123,0.16)',
    borderColor: 'rgba(255,123,123,0.45)',
  },
  exTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  exNoteInput: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: colors.textSoft,
    fontSize: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  colLabel: {
    fontSize: 9,
    color: colors.muted,
    textAlign: 'center',
    fontWeight: '700',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setIdx: {
    width: 26,
    textAlign: 'center',
    color: colors.lime,
    fontWeight: '700',
    fontSize: 12,
  },
  numInput: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 10,
    minHeight: 42,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  trashBtn: {
    width: 30,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: colors.limeSoft,
  },
  addBtnText: {
    fontSize: 11,
    color: colors.lime,
    fontWeight: '700',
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
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  deleteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  deleteLinkText: {
    color: '#ff8e72',
    fontSize: 13,
    fontWeight: '600',
  },
  deleteConfirm: {
    padding: 14,
    borderRadius: 15,
    backgroundColor: colors.errorBg,
    gap: 10,
  },
  deleteWarn: {
    color: colors.errorText,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  dangerBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#b9382c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: colors.errorText,
    fontSize: 12,
  },
  disabled: {
    opacity: 0.3,
  },
});
