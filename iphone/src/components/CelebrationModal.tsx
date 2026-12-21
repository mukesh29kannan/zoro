import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Share2, Trophy } from 'lucide-react-native';
import type { SessionPRBadge } from '../lib/records';
import { formatWeight, type WeightUnit } from '../lib/units';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  userName?: string;
  sessionCount: number;
  prs: SessionPRBadge[];
  unit: WeightUnit;
  onShare3D?: () => void;
  onClose: () => void;
};

export default function CelebrationModal({
  visible,
  userName,
  sessionCount,
  prs,
  unit,
  onShare3D,
  onClose,
}: Props) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Trophy size={44} color={colors.lime} />
          </View>
          <Text style={styles.eyebrow}>YOU SHOWED UP. YOU DID THE WORK.</Text>
          <Text style={styles.title}>Stronger than yesterday.</Text>
          {userName ? <Text style={styles.personal}>Nice work, {userName}.</Text> : null}
          <Text style={styles.body}>
            Workout saved. That’s {sessionCount} session{sessionCount === 1 ? '' : 's'} of investing in yourself.
          </Text>

          {prs.length > 0 ? (
            <View style={styles.prBox}>
              <Text style={styles.prTitle}>
                {prs.length} NEW PERSONAL RECORD{prs.length === 1 ? '' : 'S'}
              </Text>
              {prs.slice(0, 3).map((pr, idx) => (
                <Text key={`${pr.exercise}-${idx}`} style={styles.prItem} numberOfLines={1}>
                  • {pr.exercise}: {formatWeight(pr.valueKg, unit)} ({pr.kind === 'weight' ? 'Load' : 'Est. 1RM'})
                </Text>
              ))}
            </View>
          ) : null}

          {onShare3D ? (
            <Pressable style={styles.shareBtn} onPress={onShare3D}>
              <Share2 size={17} color={colors.lime} />
              <Text style={styles.shareText}>View & Share 3D Summary Card</Text>
            </Pressable>
          ) : null}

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
    backgroundColor: 'rgba(0,0,0,0.80)',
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
    padding: 26,
    alignItems: 'center',
    gap: 11,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#a4aa9d',
    textAlign: 'center',
  },
  title: {
    fontSize: 27,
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
    lineHeight: 21,
    textAlign: 'center',
  },
  prBox: {
    width: '100%',
    padding: 13,
    borderRadius: 15,
    backgroundColor: colors.limeSoft,
    borderWidth: 1,
    borderColor: colors.limeBorder,
    gap: 4,
    marginTop: 2,
  },
  prTitle: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.lime,
  },
  prItem: {
    fontSize: 12,
    color: colors.text,
  },
  shareBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 15,
    backgroundColor: 'rgba(199,250,101,0.10)',
    borderWidth: 1,
    borderColor: colors.limeBorder,
    marginTop: 4,
  },
  shareText: {
    color: colors.lime,
    fontSize: 13,
    fontWeight: '700',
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
  },
  primaryText: {
    color: colors.limeInk,
    fontSize: 14,
    fontWeight: '700',
  },
});
