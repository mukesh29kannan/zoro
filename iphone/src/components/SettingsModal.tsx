import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Bell, Check, Lock, Timer } from 'lucide-react-native';
import { triggerHaptic } from '../lib/native-files';
import type { Program } from '../lib/programs';
import { syncTrainingReminders } from '../lib/reminders';
import type { AppSettings, WeightUnit } from '../lib/units';
import { authenticateBiometric } from './BiometricLockScreen';
import SheetModal from './SheetModal';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  settings: AppSettings;
  program: Program;
  userName?: string;
  onClose: () => void;
  onSave: (next: AppSettings) => void;
};

const stepPresets = [6000, 8000, 10000, 12000, 15000];
const restPresets = [60, 90, 120, 180];
const timePresets = [
  { label: '6:30 AM', hour: 6, minute: 30 },
  { label: '7:30 AM', hour: 7, minute: 30 },
  { label: '12:00 PM', hour: 12, minute: 0 },
  { label: '5:30 PM', hour: 17, minute: 30 },
  { label: '6:30 PM', hour: 18, minute: 30 },
  { label: '8:00 PM', hour: 20, minute: 0 },
];

function formatTime(hour: number, minute: number) {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 || 12;
  return `${h}:${String(minute).padStart(2, '0')} ${suffix}`;
}

export default function SettingsModal({ visible, settings, program, userName, onClose, onSave }: Props) {
  const [unit, setUnit] = useState<WeightUnit>(settings.weightUnit);
  const [stepGoalText, setStepGoalText] = useState(String(settings.stepGoal));
  const [restSec, setRestSec] = useState(settings.defaultRestSeconds);
  const [autoRest, setAutoRest] = useState(settings.autoStartRestTimer);
  const [restSound, setRestSound] = useState(settings.restTimerSound ?? true);
  const [skipWarmups, setSkipWarmups] = useState(settings.skipWarmups ?? false);
  const [bioLock, setBioLock] = useState(settings.biometricLock ?? false);
  const [barKg, setBarKg] = useState(settings.barbellWeightKg);
  const [remEnabled, setRemEnabled] = useState(settings.reminders?.enabled ?? false);
  const [remHour, setRemHour] = useState(settings.reminders?.hour ?? 18);
  const [remMinute, setRemMinute] = useState(settings.reminders?.minute ?? 0);
  const [statusMsg, setStatusMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setUnit(settings.weightUnit);
      setStepGoalText(String(settings.stepGoal));
      setRestSec(settings.defaultRestSeconds);
      setAutoRest(settings.autoStartRestTimer);
      setRestSound(settings.restTimerSound ?? true);
      setSkipWarmups(settings.skipWarmups ?? false);
      setBioLock(settings.biometricLock ?? false);
      setBarKg(settings.barbellWeightKg);
      setRemEnabled(settings.reminders?.enabled ?? false);
      setRemHour(settings.reminders?.hour ?? 18);
      setRemMinute(settings.reminders?.minute ?? 0);
      setStatusMsg('');
    }
  }, [visible, settings]);

  async function handleSave() {
    const parsedSteps = Math.floor(Number(stepGoalText));
    const clampedSteps =
      Number.isFinite(parsedSteps) && parsedSteps >= 1000 && parsedSteps <= 100000
        ? parsedSteps
        : settings.stepGoal;

    const nextSettings: AppSettings = {
      weightUnit: unit,
      stepGoal: clampedSteps,
      defaultRestSeconds: restSec,
      autoStartRestTimer: autoRest,
      restTimerSound: restSound,
      skipWarmups,
      biometricLock: bioLock,
      barbellWeightKg: barKg,
      reminders: {
        enabled: remEnabled,
        hour: remHour,
        minute: remMinute,
      },
    };

    setSaving(true);
    setStatusMsg('');
    try {
      const res = await syncTrainingReminders(program, nextSettings.reminders!, userName);
      if (remEnabled && !res.granted) {
        setStatusMsg('Notifications permission was denied in device settings. Other preferences were saved.');
        nextSettings.reminders!.enabled = false;
      }
      triggerHaptic('success');
      onSave(nextSettings);
      if (!remEnabled || res.granted) {
        onClose();
      }
    } catch {
      onSave(nextSettings);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <SheetModal visible={visible} title="Preferences & reminders" eyebrow="CUSTOMIZE FORM" onClose={onClose}>
      <View style={styles.wrap}>
        {/* Weight Units */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weight unit</Text>
          <Text style={styles.muted}>All history converts automatically without losing precision.</Text>
          <View style={styles.segRow}>
            {(['kg', 'lbs'] as const).map(u => (
              <Pressable
                key={u}
                style={[styles.segBtn, unit === u && styles.segBtnActive]}
                onPress={() => setUnit(u)}
              >
                <Text style={[styles.segText, unit === u && styles.segTextActive]}>
                  {u === 'kg' ? 'Kilograms (kg)' : 'Pounds (lbs)'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Daily Step Goal */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Daily step goal</Text>
          <View style={styles.chipRow}>
            {stepPresets.map(g => {
              const active = Number(stepGoalText) === g;
              return (
                <Pressable
                  key={g}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setStepGoalText(String(g))}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{(g / 1000).toFixed(0)}k</Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={stepGoalText}
            onChangeText={setStepGoalText}
            placeholder="10000"
            placeholderTextColor="#6e6e75"
          />
        </View>

        {/* Rest Timer */}
        <View style={styles.section}>
          <View style={styles.iconHeading}>
            <Timer size={16} color={colors.lime} />
            <Text style={styles.sectionTitle}>Rest timer</Text>
          </View>
          <View style={styles.chipRow}>
            {restPresets.map(sec => (
              <Pressable
                key={sec}
                style={[styles.chip, restSec === sec && styles.chipActive]}
                onPress={() => setRestSec(sec)}
              >
                <Text style={[styles.chipText, restSec === sec && styles.chipTextActive]}>
                  {sec >= 120 ? `${sec / 60} min` : `${sec} sec`}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Auto-start when checking off a set</Text>
            <Switch
              value={autoRest}
              onValueChange={setAutoRest}
              trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
              thumbColor={autoRest ? colors.lime : '#a0a0a6'}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Play gym bell chime when rest ends</Text>
            <Switch
              value={restSound}
              onValueChange={setRestSound}
              trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
              thumbColor={restSound ? colors.lime : '#a0a0a6'}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Skip warm-up steps (start at Exercise 1)</Text>
            <Switch
              value={skipWarmups}
              onValueChange={setSkipWarmups}
              trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
              thumbColor={skipWarmups ? colors.lime : '#a0a0a6'}
            />
          </View>
        </View>

        {/* Privacy / Biometric Lock */}
        <View style={styles.section}>
          <View style={styles.iconHeading}>
            <Lock size={16} color={colors.lime} />
            <Text style={styles.sectionTitle}>Privacy lock</Text>
          </View>
          <Text style={styles.muted}>
            Require Face ID, Touch ID, fingerprint, or device passcode when opening FORM.
          </Text>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Lock app with Face ID / Biometrics</Text>
            <Switch
              value={bioLock}
              onValueChange={async val => {
                if (val) {
                  const ok = await authenticateBiometric('Confirm to enable FORM privacy lock');
                  if (!ok) {
                    setStatusMsg('Biometric authentication was not completed.');
                    return;
                  }
                }
                setBioLock(val);
              }}
              trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
              thumbColor={bioLock ? colors.lime : '#a0a0a6'}
            />
          </View>
        </View>

        {/* Barbell Weight */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Standard barbell (for Plate Calculator)</Text>
          <View style={styles.segRow}>
            {[
              { kg: 20, label: unit === 'kg' ? '20 kg (Olympic)' : '45 lbs (Olympic)' },
              { kg: 15, label: unit === 'kg' ? '15 kg (Light)' : '35 lbs (Light)' },
            ].map(opt => (
              <Pressable
                key={opt.kg}
                style={[styles.segBtn, barKg === opt.kg && styles.segBtnActive]}
                onPress={() => setBarKg(opt.kg)}
              >
                <Text style={[styles.segText, barKg === opt.kg && styles.segTextActive]}>{opt.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Local Training Reminders */}
        <View style={styles.section}>
          <View style={styles.iconHeading}>
            <Bell size={16} color={colors.lime} />
            <Text style={styles.sectionTitle}>Local training reminders</Text>
          </View>
          <Text style={styles.muted}>
            100% local on-device alerts for your {program.days.filter(Boolean).length} active training days ({program.name}).
          </Text>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Enable weekly workout reminders</Text>
            <Switch
              value={remEnabled}
              onValueChange={setRemEnabled}
              trackColor={{ false: '#3a3a3d', true: 'rgba(199,250,101,0.4)' }}
              thumbColor={remEnabled ? colors.lime : '#a0a0a6'}
            />
          </View>

          {remEnabled ? (
            <View style={styles.reminderPanel}>
              <Text style={styles.selectedTime}>Reminder time: {formatTime(remHour, remMinute)}</Text>
              <View style={styles.timeGrid}>
                {timePresets.map(tp => {
                  const active = remHour === tp.hour && remMinute === tp.minute;
                  return (
                    <Pressable
                      key={tp.label}
                      style={[styles.timeChip, active && styles.chipActive]}
                      onPress={() => {
                        setRemHour(tp.hour);
                        setRemMinute(tp.minute);
                      }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{tp.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        {statusMsg ? (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>{statusMsg}</Text>
          </View>
        ) : null}

        <Pressable style={[styles.primaryBtn, saving && styles.disabled]} disabled={saving} onPress={handleSave}>
          <Check size={18} color={colors.limeInk} />
          <Text style={styles.primaryText}>{saving ? 'Saving…' : 'Save preferences'}</Text>
        </Pressable>
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 18,
  },
  section: {
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  muted: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 18,
  },
  segRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segBtnActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  segText: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
  },
  segTextActive: {
    color: colors.lime,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    flex: 1,
    minHeight: 40,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.limeSoft,
    borderColor: colors.limeBorder,
  },
  chipText: {
    fontSize: 12,
    color: colors.textSoft,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.lime,
    fontWeight: '700',
  },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  switchLabel: {
    flex: 1,
    fontSize: 13,
    color: colors.textSoft,
  },
  reminderPanel: {
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectedTime: {
    fontSize: 13,
    color: colors.lime,
    fontWeight: '700',
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  timeChip: {
    width: '31.5%',
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warnBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.warnBg,
  },
  warnText: {
    fontSize: 12,
    color: '#e6deb8',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.lime,
    minHeight: 52,
    borderRadius: 16,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
  },
});
