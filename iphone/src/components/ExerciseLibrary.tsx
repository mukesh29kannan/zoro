import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, ChevronDown, ChevronRight, Plus, Search, Trash2, TrendingUp, X } from 'lucide-react-native';
import { exerciseCatalog, type ExerciseGuide } from '../lib/exercise-catalog';
import { exerciseInsights } from '../lib/programs';
import { exerciseRecords } from '../lib/records';
import type { CustomExercise, Session } from '../lib/training';
import { formatVolume, formatWeight, kgToDisplay, type WeightUnit } from '../lib/units';
import { ExercisePhotos } from './ExercisePhotos';
import { TrendAreaChart } from './Charts';
import SheetModal from './SheetModal';
import { colors } from '../theme';

export function buildMergedCatalog(customExercises: CustomExercise[] = []): Record<string, ExerciseGuide & { custom?: boolean }> {
  const merged: Record<string, ExerciseGuide & { custom?: boolean }> = { ...exerciseCatalog };
  for (const c of customExercises) {
    merged[c.name] = {
      id: `custom-${c.name}`,
      muscles: c.muscles,
      equipment: c.equipment,
      environments: c.environments ?? ['gym'],
      instructions: c.instructions?.length ? c.instructions : ['Custom exercise added by you.'],
      images: [],
      custom: true,
    };
  }
  return merged;
}

export function ExerciseDetails({
  name,
  sessions,
  customExercises = [],
  unit = 'kg',
  onDeleteCustom,
  onClose,
}: {
  name: string | null;
  sessions: Session[];
  customExercises?: CustomExercise[];
  unit?: WeightUnit;
  onDeleteCustom?: (name: string) => void;
  onClose: () => void;
}) {
  const mergedCatalog = useMemo(() => buildMergedCatalog(customExercises), [customExercises]);
  const guide = name ? mergedCatalog[name] : undefined;
  const insights = useMemo(() => (name ? exerciseInsights(name, sessions) : null), [name, sessions]);
  const records = useMemo(() => (name ? exerciseRecords(name, sessions) : null), [name, sessions]);

  if (!name) return null;

  return (
    <SheetModal visible={!!name} title={name} eyebrow="KNOW YOUR MOVEMENT" onClose={onClose}>
      <View style={styles.detailWrap}>
        <Text style={styles.detailTitle}>{name}</Text>

        <View style={styles.tagsRow}>
          <Text style={styles.tag}>{guide?.equipment ?? 'Saved exercise'}</Text>
          {guide?.muscles.map(m => (
            <Text key={m} style={styles.tag}>
              {m}
            </Text>
          ))}
          {guide?.environments?.includes('home') ? (
            <Text style={styles.tag}>Home-friendly · check equipment</Text>
          ) : null}
        </View>

        <ExercisePhotos name={name} />

        <View style={styles.detailSection}>
          <Text style={styles.sectionTitle}>How to do it</Text>
          <View style={styles.instructionList}>
            {(guide?.instructions ?? ['A technique guide is not available for this saved exercise.']).map((text, i) => (
              <View key={i} style={styles.instructionRow}>
                <Text style={styles.instructionNum}>{String(i + 1).padStart(2, '0')}</Text>
                <Text style={styles.instructionText}>{text}</Text>
              </View>
            ))}
          </View>
          {guide && !guide.custom ? (
            <Pressable
              style={styles.sourceLink}
              onPress={() =>
                void Linking.openURL(`https://github.com/yuhonas/free-exercise-db/blob/main/exercises/${guide.id}.json`)
              }
            >
              <Text style={styles.sourceLinkText}>Photo & technique source · Free Exercise DB ↗</Text>
            </Pressable>
          ) : null}
          {guide?.custom && onDeleteCustom && name ? (
            <Pressable
              style={styles.deleteCustomBtn}
              onPress={() => {
                onDeleteCustom(name);
                onClose();
              }}
            >
              <Trash2 size={14} color="#ff8e72" />
              <Text style={styles.deleteCustomText}>Delete custom exercise</Text>
            </Pressable>
          ) : null}
        </View>

        {insights ? (
          <View style={styles.detailSection}>
            <View style={styles.sectionHeader}>
              <View style={styles.flex1}>
                <Text style={styles.sectionTitle}>Your progress</Text>
                <Text style={styles.sectionSub}>Completed working sets only. Warm-ups are excluded.</Text>
              </View>
              <TrendingUp size={20} color={colors.lime} />
            </View>

            <View style={styles.insightGrid}>
              <InsightCard label="WORKOUTS" value={String(insights.sessions)} />
              <InsightCard label="TOTAL VOLUME" value={Math.round(kgToDisplay(insights.volume, unit)).toLocaleString()} unit={unit} />
              <InsightCard label="HEAVIEST SET" value={String(kgToDisplay(insights.best, unit))} unit={unit} />
              <InsightCard
                label="EST. 1RM (EPLEY)"
                value={records && records.best1RMKg > 0 ? String(kgToDisplay(records.best1RMKg, unit)) : '—'}
                unit={records && records.best1RMKg > 0 ? unit : ''}
              />
            </View>

            <Text style={styles.muted}>
              Volume = external weight × reps. A 0 {unit} bodyweight set counts toward workouts and reps, with no estimated
              bodyweight volume. Est. 1RM uses the Epley formula on completed weighted sets.
            </Text>

            {insights.history.length > 0 ? (
              <>
                <TrendAreaChart
                  data={insights.history.map(h => ({ label: h.date.slice(5), value: kgToDisplay(h.best, unit) }))}
                  unit={unit}
                />
                <View style={styles.historyBlock}>
                  <Text style={styles.historyCaption}>Exercise history</Text>
                  <View style={styles.tableHeader}>
                    <Text style={[styles.th, { flex: 1.2 }]}>Date</Text>
                    <Text style={[styles.th, { flex: 1 }]}>Sets/reps</Text>
                    <Text style={[styles.th, { flex: 0.9, textAlign: 'right' }]}>Best</Text>
                    <Text style={[styles.th, { flex: 1.1, textAlign: 'right' }]}>Volume</Text>
                  </View>
                  {[...insights.history].reverse().map(h => (
                    <View key={h.id} style={styles.tableRow}>
                      <Text style={[styles.td, { flex: 1.2 }]}>{h.date}</Text>
                      <Text style={[styles.td, { flex: 1 }]}>
                        {h.sets} / {h.reps}
                      </Text>
                      <Text style={[styles.td, { flex: 0.9, textAlign: 'right' }]}>{formatWeight(h.best, unit)}</Text>
                      <Text style={[styles.td, { flex: 1.1, textAlign: 'right', color: colors.lime }]}>
                        {formatVolume(h.volume, unit)}
                      </Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <View style={styles.emptyBox}>
                <TrendingUp size={24} color={colors.lime} />
                <Text style={styles.emptyTitle}>Your first session starts the story.</Text>
                <Text style={styles.emptyText}>
                  Complete a set of this exercise to see your history and progress here.
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>
    </SheetModal>
  );
}

function InsightCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <View style={styles.insightCard}>
      <Text style={styles.insightLabel}>{label}</Text>
      <Text style={styles.insightValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={styles.insightUnit}> {unit}</Text> : null}
      </Text>
    </View>
  );
}

export function ExerciseGallery({
  onView,
  selected,
  onToggle,
  customExercises = [],
  onCreateCustom,
}: {
  onView: (name: string) => void;
  selected?: string[];
  onToggle?: (name: string) => void;
  customExercises?: CustomExercise[];
  onCreateCustom?: () => void;
}) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('all');
  const [equipment, setEquipment] = useState('all');
  const [environment, setEnvironment] = useState<'all' | 'home' | 'gym'>('all');
  const [visibleCount, setVisibleCount] = useState(24);
  const [pickerKind, setPickerKind] = useState<'muscle' | 'equipment' | null>(null);

  const entries = useMemo(() => Object.entries(buildMergedCatalog(customExercises)), [customExercises]);
  const muscles = useMemo(() => [...new Set(entries.flatMap(([, g]) => g.muscles))].sort(), [entries]);
  const equipmentOptions = useMemo(() => [...new Set(entries.map(([, g]) => g.equipment))].sort(), [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      ([name, g]) =>
        (!q || `${name} ${g.muscles.join(' ')} ${g.equipment}`.toLowerCase().includes(q)) &&
        (muscle === 'all' || g.muscles.includes(muscle)) &&
        (equipment === 'all' || g.equipment === equipment) &&
        (environment === 'all' || g.environments?.includes(environment))
    );
  }, [entries, query, muscle, equipment, environment]);

  const pickerOptions = pickerKind === 'muscle' ? ['all', ...muscles] : ['all', ...equipmentOptions];
  const currentPickerVal = pickerKind === 'muscle' ? muscle : equipment;

  return (
    <View style={styles.galleryWrap}>
      <View style={styles.locationBar}>
        {(
          [
            ['all', 'All exercises'],
            ['home', 'Home-friendly'],
            ['gym', 'Gym'],
          ] as const
        ).map(([value, label]) => {
          const active = environment === value;
          return (
            <Pressable
              key={value}
              style={[styles.locationBtn, active && styles.locationBtnActive]}
              onPress={() => {
                setEnvironment(value);
                setVisibleCount(24);
              }}
            >
              <Text style={[styles.locationLabel, active && styles.locationLabelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.searchWrap}>
        <Search size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search exercises or muscles"
          placeholderTextColor="#7a7a82"
          value={query}
          onChangeText={t => {
            setQuery(t);
            setVisibleCount(24);
          }}
        />
        {query.length > 0 ? (
          <Pressable
            accessibilityLabel="Clear search"
            onPress={() => {
              setQuery('');
              setVisibleCount(24);
            }}
            style={{ padding: 4 }}
          >
            <X size={16} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.filterRow}>
        <Pressable style={styles.filterBtn} onPress={() => setPickerKind('muscle')}>
          <Text style={styles.filterText} numberOfLines={1}>
            {muscle === 'all' ? 'All muscles' : muscle}
          </Text>
          <ChevronDown size={15} color={colors.muted} />
        </Pressable>
        <Pressable style={styles.filterBtn} onPress={() => setPickerKind('equipment')}>
          <Text style={styles.filterText} numberOfLines={1}>
            {equipment === 'all' ? 'All equipment' : equipment}
          </Text>
          <ChevronDown size={15} color={colors.muted} />
        </Pressable>
      </View>

      <View style={styles.countRow}>
        <Text style={styles.countText}>
          {filtered.length} exercises · Tap a movement for photos, technique and progress.
        </Text>
        {onCreateCustom ? (
          <Pressable style={styles.newExBtn} onPress={onCreateCustom}>
            <Plus size={14} color={colors.limeInk} />
            <Text style={styles.newExBtnText}>New</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.cardsList}>
        {filtered.slice(0, visibleCount).map(([name, g]) => {
          const isSelected = selected?.includes(name) ?? false;
          return (
            <View key={name} style={styles.card}>
              <Pressable style={styles.cardMain} onPress={() => onView(name)}>
                <ExercisePhotos name={name} compact />
                <View style={styles.cardInfo}>
                  <Text style={styles.cardName}>{name}</Text>
                  <Text style={styles.cardMeta} numberOfLines={2}>
                    {g.muscles.join(' · ')} · {g.equipment}
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.muted} />
              </Pressable>
              {onToggle ? (
                <Pressable
                  style={[styles.addBtn, isSelected && styles.addBtnAdded]}
                  onPress={() => onToggle(name)}
                >
                  {isSelected ? <Check size={15} color={colors.lime} /> : null}
                  <Text style={styles.addBtnText}>{isSelected ? 'Selected' : 'Add to day'}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>

      {filtered.length > visibleCount ? (
        <Pressable style={styles.moreBtn} onPress={() => setVisibleCount(n => n + 24)}>
          <Text style={styles.moreBtnText}>
            Show more exercises · {Math.min(visibleCount, filtered.length)} of {filtered.length}
          </Text>
        </Pressable>
      ) : null}

      {filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No exercises match. Try another search or filter.</Text>
        </View>
      ) : null}

      <SheetModal
        visible={pickerKind !== null}
        title={pickerKind === 'muscle' ? 'Filter by muscle' : 'Filter by equipment'}
        eyebrow="EXERCISE FILTER"
        onClose={() => setPickerKind(null)}
      >
        <ScrollView style={{ maxHeight: 420 }}>
          {pickerOptions.map(opt => {
            const active = opt === currentPickerVal;
            const label = opt === 'all' ? (pickerKind === 'muscle' ? 'All muscles' : 'All equipment') : opt;
            return (
              <Pressable
                key={opt}
                style={[styles.pickerOption, active && styles.pickerOptionActive]}
                onPress={() => {
                  if (pickerKind === 'muscle') setMuscle(opt);
                  else setEquipment(opt);
                  setVisibleCount(24);
                  setPickerKind(null);
                }}
              >
                <Text style={[styles.pickerOptionText, active && styles.pickerOptionTextActive]}>{label}</Text>
                {active ? <Check size={18} color={colors.lime} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </SheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  galleryWrap: {
    gap: 12,
  },
  locationBar: {
    flexDirection: 'row',
    backgroundColor: '#28282b',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  locationBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  locationBtnActive: {
    backgroundColor: '#4b4c48',
  },
  locationLabel: {
    fontSize: 12,
    color: '#a9a9b0',
    fontWeight: '600',
  },
  locationLabelActive: {
    color: colors.text,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    paddingVertical: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 12,
    gap: 6,
  },
  filterText: {
    color: colors.text,
    fontSize: 13,
    textTransform: 'capitalize',
    flex: 1,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  countText: {
    flex: 1,
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  newExBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 11,
    backgroundColor: colors.lime,
  },
  newExBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.limeInk,
  },
  deleteCustomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  deleteCustomText: {
    fontSize: 12,
    color: '#ff8e72',
    fontWeight: '600',
  },
  cardsList: {
    gap: 10,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 18,
    overflow: 'hidden',
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
  },
  cardName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  cardMeta: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  addBtnAdded: {
    backgroundColor: colors.limeSoft,
  },
  addBtnText: {
    color: colors.lime,
    fontSize: 12,
    fontWeight: '600',
  },
  moreBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginTop: 6,
  },
  moreBtnText: {
    color: colors.textSoft,
    fontSize: 13,
    fontWeight: '600',
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 4,
  },
  pickerOptionActive: {
    backgroundColor: colors.limeSoft,
  },
  pickerOptionText: {
    color: colors.text,
    fontSize: 15,
    textTransform: 'capitalize',
  },
  pickerOptionTextActive: {
    color: colors.lime,
    fontWeight: '700',
  },
  detailWrap: {
    gap: 16,
  },
  detailTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.8,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 11,
    color: '#b4c2a4',
    textTransform: 'capitalize',
    overflow: 'hidden',
  },
  detailSection: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 18,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  sectionSub: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 3,
  },
  instructionList: {
    gap: 12,
  },
  instructionRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  instructionNum: {
    color: colors.lime,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    width: 22,
    marginTop: 2,
  },
  instructionText: {
    flex: 1,
    color: '#c8c8cd',
    fontSize: 14,
    lineHeight: 22,
  },
  sourceLink: {
    paddingVertical: 8,
  },
  sourceLinkText: {
    color: '#98af82',
    fontSize: 12,
  },
  insightGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  insightCard: {
    width: '48%',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
  },
  insightLabel: {
    fontSize: 9,
    letterSpacing: 0.5,
    color: colors.muted,
    fontWeight: '700',
  },
  insightValue: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginTop: 8,
    fontVariant: ['tabular-nums'],
  },
  insightUnit: {
    fontSize: 12,
    fontWeight: '400',
    color: colors.muted,
  },
  muted: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 19,
  },
  historyBlock: {
    marginTop: 8,
    gap: 6,
  },
  historyCaption: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 4,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  th: {
    fontSize: 10,
    color: colors.muted,
    fontWeight: '600',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  td: {
    fontSize: 12,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  emptyText: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
