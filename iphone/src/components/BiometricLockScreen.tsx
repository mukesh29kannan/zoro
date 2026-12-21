import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import * as LocalAuthentication from 'expo-local-authentication';
import { Fingerprint, Lock } from 'lucide-react-native';
import { triggerHaptic } from '../lib/native-files';
import { colors } from '../theme';

type Props = {
  userName?: string;
  onUnlock: () => void;
};

export async function authenticateBiometric(promptMessage = 'Unlock FORM'): Promise<boolean> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !enrolled) return true;
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: 'Cancel',
      fallbackLabel: 'Use Passcode',
      disableDeviceFallback: false,
    });
    return res.success;
  } catch {
    return true;
  }
}

export default function BiometricLockScreen({ userName, onUnlock }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const attemptUnlock = useCallback(async () => {
    setBusy(true);
    setError('');
    const ok = await authenticateBiometric('Unlock your FORM training space');
    setBusy(false);
    if (ok) {
      triggerHaptic('success');
      onUnlock();
    } else {
      setError('Authentication cancelled. Tap below to unlock.');
    }
  }, [onUnlock]);

  useEffect(() => {
    void attemptUnlock();
  }, [attemptUnlock]);

  return (
    <View style={styles.overlay}>
      <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Lock size={34} color={colors.lime} />
        </View>
        <Text style={styles.brand}>
          f<Text style={{ color: colors.lime }}>o</Text>rm<Text style={styles.sup}>®</Text>
        </Text>
        <Text style={styles.title}>{userName ? `Welcome back, ${userName}` : 'Training space locked'}</Text>
        <Text style={styles.sub}>Use Face ID, Touch ID, or device passcode to continue.</Text>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          style={[styles.primaryBtn, busy && styles.disabled]}
          disabled={busy}
          onPress={() => void attemptUnlock()}
        >
          <Fingerprint size={19} color={colors.limeInk} />
          <Text style={styles.primaryText}>{busy ? 'Authenticating…' : 'Unlock FORM'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 30,
    backgroundColor: 'rgba(28, 28, 30, 0.88)',
    borderWidth: 1,
    borderColor: colors.limeBorder,
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  brand: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -2,
  },
  sup: {
    fontSize: 12,
    color: colors.lime,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  sub: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  errorText: {
    fontSize: 12,
    color: colors.errorText,
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: colors.lime,
    marginTop: 6,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
  },
});
