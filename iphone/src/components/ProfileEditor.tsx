import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Calendar, Check, UserRound, X } from 'lucide-react-native';
import {
  cmToFeetInches,
  feetInchesToCm,
  isProfile,
  profileFacts,
  type HeightUnit,
  type Profile,
} from '../lib/profile';
import { dateKey, type Store } from '../lib/training';
import { displayToKg, kgToDisplay, type WeightUnit } from '../lib/units';
import { triggerHaptic } from '../lib/native-files';
import DataTransfer from './DataTransfer';
import { colors } from '../theme';

export function ProfileSummary({ profile }: { profile?: Profile }) {
  if (!profile) return null;
  return (
    <View style={styles.summary}>
      <View style={styles.summaryIcon}>
        <UserRound size={20} color={colors.lime} />
      </View>
      <View style={styles.summaryText}>
        <Text style={styles.summaryName}>{profile.name}</Text>
        <Text style={styles.summaryFacts}>{profileFacts(profile) || 'Your personal training space'}</Text>
      </View>
    </View>
  );
}

function parseDobToDate(dob: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    const [y, m, d] = dob.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date(1998, 0, 1);
}

function formatDobLabel(dob: string): string {
  if (!dob) return 'Select date of birth';
  const d = parseDobToDate(dob);
  return `${d.toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })} (${dob})`;
}

type Props = {
  profile?: Profile;
  defaultWeightUnit?: WeightUnit;
  onSave: (profile: Profile) => void;
  firstTime?: boolean;
  data?: Store;
  onRestore?: (data: Store) => Promise<boolean>;
};

export default function ProfileEditor({
  profile,
  defaultWeightUnit = 'kg',
  onSave,
  firstTime = false,
  data,
  onRestore,
}: Props) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(profile?.name ?? '');
  const [dob, setDob] = useState(profile?.dob ?? '');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [heightUnit, setHeightUnit] = useState<HeightUnit>(profile?.heightUnit ?? 'cm');
  const initialFtIn = profile?.heightCm !== undefined ? cmToFeetInches(profile.heightCm) : null;
  const [heightCmInput, setHeightCmInput] = useState(profile?.heightCm?.toString() ?? '');
  const [heightFeet, setHeightFeet] = useState(initialFtIn ? String(initialFtIn.feet) : '');
  const [heightInches, setHeightInches] = useState(initialFtIn ? String(initialFtIn.inches) : '');
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(defaultWeightUnit);
  const [weight, setWeight] = useState(
    profile?.weightKg !== undefined ? String(kgToDisplay(profile.weightKg, defaultWeightUnit)) : ''
  );
  const [error, setError] = useState('');

  function switchWeightUnit(nextUnit: WeightUnit) {
    if (nextUnit === weightUnit) return;
    triggerHaptic('light');
    const parsed = Number(weight.trim());
    if (weight.trim() && Number.isFinite(parsed) && parsed > 0) {
      const kg = displayToKg(parsed, weightUnit);
      setWeight(String(kgToDisplay(kg, nextUnit)));
    }
    setWeightUnit(nextUnit);
    setError('');
  }

  function switchHeightUnit(nextUnit: HeightUnit) {
    if (nextUnit === heightUnit) return;
    triggerHaptic('light');
    if (nextUnit === 'ft') {
      const cm = Number(heightCmInput.trim());
      if (heightCmInput.trim() && Number.isFinite(cm) && cm > 0) {
        const { feet, inches } = cmToFeetInches(cm);
        setHeightFeet(String(feet));
        setHeightInches(String(inches));
      }
    } else {
      const hasFt = heightFeet.trim().length > 0 || heightInches.trim().length > 0;
      if (hasFt) {
        const ft = Number(heightFeet.trim() || 0);
        const inch = Number(heightInches.trim() || 0);
        if (Number.isFinite(ft) && Number.isFinite(inch) && (ft > 0 || inch > 0)) {
          setHeightCmInput(String(feetInchesToCm(ft, inch)));
        }
      }
    }
    setHeightUnit(nextUnit);
    setError('');
  }

  function onDateChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (Platform.OS === 'android') {
      setPickerOpen(false);
    }
    if (event.type === 'dismissed' || !selectedDate) return;
    triggerHaptic('light');
    setDob(dateKey(selectedDate));
  }

  function handleSave() {
    const trimmedDob = dob.trim();
    const trimmedWeight = weight.trim();

    let resolvedHeightCm: number | undefined;
    if (heightUnit === 'cm') {
      const trimmedHeight = heightCmInput.trim();
      if (trimmedHeight) {
        resolvedHeightCm = Number(trimmedHeight);
      }
    } else {
      const hasFt = heightFeet.trim().length > 0;
      const hasIn = heightInches.trim().length > 0;
      if (hasFt || hasIn) {
        const ft = Number(heightFeet.trim() || 0);
        const inch = Number(heightInches.trim() || 0);
        if (!Number.isFinite(ft) || !Number.isFinite(inch) || ft < 1 || ft > 9 || inch < 0 || inch >= 12) {
          setError('Enter a valid height in feet (1–9 ft) and inches (0–11 in), or leave both blank.');
          return;
        }
        resolvedHeightCm = feetInchesToCm(ft, inch);
      }
    }

    const resolvedWeightKg = trimmedWeight
      ? Math.round(displayToKg(Number(trimmedWeight), weightUnit) * 10) / 10
      : undefined;

    const next: Profile = {
      name: name.trim(),
      ...(trimmedDob ? { dob: trimmedDob } : {}),
      ...(resolvedHeightCm !== undefined ? { heightCm: resolvedHeightCm } : {}),
      ...(heightUnit === 'ft' ? { heightUnit: 'ft' as const } : {}),
      ...(resolvedWeightKg !== undefined ? { weightKg: resolvedWeightKg } : {}),
    };
    if (!isProfile(next)) {
      setError(
        `Enter your name and check the optional details. Use a real birth date up to ${dateKey()}, height from 30–275 cm (1'0"–9'0") and weight from 2–700 kg.`
      );
      return;
    }
    setError('');
    triggerHaptic('success');
    onSave(next);
  }

  const body = (
    <View style={styles.inner}>
      <View style={[styles.mark, !firstTime && styles.markSmall]}>
        <UserRound size={firstTime ? 30 : 24} color={colors.lime} />
      </View>
      <Text style={styles.eyebrow}>
        {firstTime ? 'WELCOME TO FORM · FIRST, A LITTLE ABOUT YOU' : 'YOUR SPACE, MADE PERSONAL'}
      </Text>
      <Text style={[styles.heading, !firstTime && styles.headingSmall]}>
        {firstTime ? (
          <>
            Let’s make it{'\n'}
            <Text style={styles.headingLime}>personal.</Text>
          </>
        ) : (
          'Your profile.'
        )}
      </Text>
      <Text style={styles.muted}>
        {firstTime
          ? 'What should we call you? Add any details you’d like to keep with your training profile.'
          : 'Update your name and optional details whenever you like. Clear any optional field to remove it.'}
      </Text>

      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={styles.label}>Your name</Text>
          <TextInput
            style={styles.input}
            placeholder="What should we call you?"
            placeholderTextColor="#6e6e75"
            maxLength={60}
            value={name}
            onChangeText={setName}
            returnKeyType="next"
            autoCapitalize="words"
          />
        </View>

        <View style={styles.optHeading}>
          <Text style={styles.optTitle}>A little more about you</Text>
          <Text style={styles.optBadge}>ALL OPTIONAL</Text>
        </View>

        <View style={styles.field}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Date of birth</Text>
            <Text style={styles.optTag}>Optional</Text>
          </View>
          <View style={styles.dobRow}>
            <Pressable
              style={[styles.dobButton, pickerOpen && styles.dobButtonOpen]}
              onPress={() => {
                triggerHaptic('light');
                if (!dob) setDob('1998-01-01');
                setPickerOpen(v => !v);
              }}
            >
              <Calendar size={17} color={dob ? colors.lime : colors.muted} />
              <Text style={[styles.dobText, !dob && styles.dobPlaceholder]} numberOfLines={1}>
                {formatDobLabel(dob)}
              </Text>
            </Pressable>
            {dob ? (
              <Pressable
                style={styles.clearDobBtn}
                accessibilityLabel="Clear date of birth"
                onPress={() => {
                  setDob('');
                  setPickerOpen(false);
                }}
              >
                <X size={16} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          {pickerOpen ? (
            <View style={styles.pickerWrap}>
              <DateTimePicker
                value={parseDobToDate(dob)}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                themeVariant="dark"
                textColor={colors.text}
                maximumDate={new Date()}
                minimumDate={new Date(1900, 0, 1)}
                onChange={onDateChange}
              />
              {Platform.OS === 'ios' ? (
                <Pressable style={styles.donePickerBtn} onPress={() => setPickerOpen(false)}>
                  <Check size={15} color={colors.limeInk} />
                  <Text style={styles.donePickerText}>Done</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.field}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>
              Height ({heightUnit === 'cm' ? 'cm' : 'ft / in'}) · Optional
            </Text>
            <View style={styles.unitSwitch}>
              {(['cm', 'ft'] as const).map(u => (
                <Pressable
                  key={u}
                  style={[styles.unitSwitchBtn, heightUnit === u && styles.unitSwitchBtnActive]}
                  onPress={() => switchHeightUnit(u)}
                >
                  <Text style={[styles.unitSwitchText, heightUnit === u && styles.unitSwitchTextActive]}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          {heightUnit === 'cm' ? (
            <TextInput
              style={styles.input}
              placeholder="e.g. 170"
              placeholderTextColor="#6e6e75"
              value={heightCmInput}
              onChangeText={setHeightCmInput}
              keyboardType="decimal-pad"
            />
          ) : (
            <>
              <View style={styles.measureRow}>
                <View style={styles.ftInputWrap}>
                  <TextInput
                    style={[styles.input, styles.ftInput]}
                    placeholder="5"
                    placeholderTextColor="#6e6e75"
                    value={heightFeet}
                    onChangeText={setHeightFeet}
                    keyboardType="number-pad"
                    maxLength={1}
                  />
                  <Text style={styles.ftSuffix}>ft</Text>
                </View>
                <View style={styles.ftInputWrap}>
                  <TextInput
                    style={[styles.input, styles.ftInput]}
                    placeholder="9"
                    placeholderTextColor="#6e6e75"
                    value={heightInches}
                    onChangeText={setHeightInches}
                    keyboardType="decimal-pad"
                    maxLength={4}
                  />
                  <Text style={styles.ftSuffix}>in</Text>
                </View>
              </View>
              {heightFeet.trim() || heightInches.trim() ? (
                <Text style={styles.heightPreview}>
                  ≈ {feetInchesToCm(Number(heightFeet || 0), Number(heightInches || 0))} cm
                </Text>
              ) : null}
            </>
          )}
        </View>

        <View style={styles.field}>
          <View style={styles.labelRow}>
            <Text style={styles.label}>Weight ({weightUnit}) · Optional</Text>
            <View style={styles.unitSwitch}>
              {(['kg', 'lbs'] as const).map(u => (
                <Pressable
                  key={u}
                  style={[styles.unitSwitchBtn, weightUnit === u && styles.unitSwitchBtnActive]}
                  onPress={() => switchWeightUnit(u)}
                >
                  <Text style={[styles.unitSwitchText, weightUnit === u && styles.unitSwitchTextActive]}>
                    {u}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
          <TextInput
            style={styles.input}
            placeholder={weightUnit === 'kg' ? 'e.g. 70' : 'e.g. 155'}
            placeholderTextColor="#6e6e75"
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
          />
          {weightUnit === 'lbs' && weight.trim() && Number.isFinite(Number(weight)) && Number(weight) > 0 ? (
            <Text style={styles.heightPreview}>
              ≈ {Math.round(displayToKg(Number(weight), 'lbs') * 10) / 10} kg
            </Text>
          ) : null}
        </View>

        <View style={styles.privacyBox}>
          <Text style={styles.privacyText}>
            These details stay locally on your phone and travel with your backup. Your training experience, available
            days, goals and equipment guide the split suggestion; body measurements are optional profile references.
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Pressable style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]} onPress={handleSave}>
          <Text style={styles.primaryText}>{firstTime ? 'Continue to my plan' : 'Save profile'}</Text>
          {firstTime ? <ArrowRight size={18} color={colors.limeInk} /> : <Check size={18} color={colors.limeInk} />}
        </Pressable>
      </View>

      {firstTime && data && onRestore ? (
        <View style={styles.transferWrap}>
          <DataTransfer data={data} onRestore={onRestore} />
        </View>
      ) : null}

      <Text style={styles.credit}>FORM · Created by Mukesh Kannan for free</Text>
    </View>
  );

  if (firstTime) {
    return (
      <ScrollView
        style={styles.onboardingRoot}
        contentContainerStyle={[
          styles.onboardingContent,
          { paddingTop: Math.max(insets.top, 20) + 20, paddingBottom: Math.max(insets.bottom, 24) + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {body}
      </ScrollView>
    );
  }

  return body;
}

const styles = StyleSheet.create({
  onboardingRoot: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  onboardingContent: {
    paddingHorizontal: 20,
  },
  inner: {
    gap: 12,
  },
  mark: {
    width: 64,
    height: 64,
    borderRadius: 21,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  markSmall: {
    width: 52,
    height: 52,
    borderRadius: 17,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#a4aa9d',
  },
  heading: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1.8,
    lineHeight: 48,
    color: colors.text,
  },
  headingSmall: {
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.1,
  },
  headingLime: {
    color: colors.lime,
  },
  muted: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.muted,
  },
  form: {
    marginTop: 10,
    gap: 14,
  },
  field: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '500',
  },
  optTag: {
    fontSize: 10,
    color: '#818188',
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 16,
  },
  dobRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  dobButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  dobButtonOpen: {
    borderColor: colors.limeBorder,
  },
  dobText: {
    color: colors.text,
    fontSize: 15,
    flex: 1,
  },
  dobPlaceholder: {
    color: '#6e6e75',
  },
  clearDobBtn: {
    width: 44,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerWrap: {
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 10,
    gap: 8,
    overflow: 'hidden',
  },
  donePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: colors.lime,
  },
  donePickerText: {
    color: colors.limeInk,
    fontSize: 13,
    fontWeight: '700',
  },
  optHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 18,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  optTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  optBadge: {
    fontSize: 9,
    letterSpacing: 0.8,
    color: colors.muted,
    fontWeight: '700',
  },
  measureRow: {
    flexDirection: 'row',
    gap: 12,
  },
  measureCol: {
    flex: 1,
  },
  unitSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 9,
    padding: 2,
    gap: 2,
  },
  unitSwitchBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
  },
  unitSwitchBtnActive: {
    backgroundColor: colors.limeSoft,
  },
  unitSwitchText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  unitSwitchTextActive: {
    color: colors.lime,
  },
  ftInputWrap: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
  },
  ftInput: {
    paddingRight: 36,
  },
  ftSuffix: {
    position: 'absolute',
    right: 14,
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  heightPreview: {
    fontSize: 11,
    color: '#9db188',
    marginTop: -2,
  },
  privacyBox: {
    padding: 15,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  privacyText: {
    fontSize: 11,
    lineHeight: 18,
    color: colors.muted,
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
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.lime,
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 20,
    marginTop: 4,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  transferWrap: {
    marginTop: 22,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    marginVertical: 8,
  },
  summaryIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.limeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryText: {
    flex: 1,
  },
  summaryName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  summaryFacts: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  pressed: {
    opacity: 0.85,
  },
  credit: {
    fontSize: 11,
    color: '#8f9b83',
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '600',
  },
});
