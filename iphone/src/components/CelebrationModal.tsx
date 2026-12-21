import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Trophy } from 'lucide-react-native';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  userName?: string;
  sessionCount: number;
  onClose: () => void;
};

export default function CelebrationModal({ visible, userName, sessionCount, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Trophy size={46} color={colors.lime} />
          </View>
          <Text style={styles.eyebrow}>YOU SHOWED UP. YOU DID THE WORK.</Text>
          <Text style={styles.title}>Stronger than yesterday.</Text>
          {userName ? <Text style={styles.personal}>Nice work, {userName}.</Text> : null}
          <Text style={styles.body}>
            Workout saved. That’s {sessionCount} session{sessionCount === 1 ? '' : 's'} of investing in yourself.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={onClose}>
            <Text style={styles.primaryText}>Keep the good energy</Text>
            <ArrowRight size={18} color={colors.limeInk} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 30,
    padding: 28,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#a4aa9d',
    textAlign: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.9,
    textAlign: 'center',
  },
  personal: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.lime,
    textAlign: 'center',
  },
  body: {
    fontSize: 14,
    color: colors.muted,
    lineHeight: 22,
    textAlign: 'center',
  },
  primaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: colors.lime,
    minHeight: 52,
    borderRadius: 16,
    marginTop: 8,
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
});
