import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { exerciseCatalog } from '../lib/exercise-catalog';
import { exerciseImages } from '../lib/exercise-images';
import { colors } from '../theme';

export function ExercisePhotos({ name, compact = false }: { name: string; compact?: boolean }) {
  const guide = exerciseCatalog[name];
  if (!guide) {
    return (
      <View style={[styles.unavailable, compact && styles.thumbUnavailable]}>
        <Text style={styles.unavailableText}>
          {compact ? 'No photo' : 'Technique photos are not available for this saved exercise.'}
        </Text>
      </View>
    );
  }

  if (compact) {
    const src = exerciseImages[guide.images[0]];
    return (
      <View style={styles.thumbWrap}>
        {src ? (
          <Image source={src} style={styles.thumbImg} resizeMode="cover" accessibilityLabel={`${name} demonstration`} />
        ) : (
          <View style={styles.thumbFallback} />
        )}
      </View>
    );
  }

  return (
    <View style={styles.pairRow}>
      {guide.images.map((imgPath, i) => {
        const src = exerciseImages[imgPath];
        return (
          <View key={imgPath} style={styles.figure}>
            {src ? (
              <Image
                source={src}
                style={styles.pairImg}
                resizeMode="contain"
                accessibilityLabel={`${name} demonstration, position ${i + 1}`}
              />
            ) : (
              <View style={styles.pairImg} />
            )}
            <View style={styles.caption}>
              <Text style={styles.captionIdx}>0{i + 1}</Text>
              <Text style={styles.captionLabel}>{i === 0 ? 'Set up' : 'Movement position'}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  thumbWrap: {
    width: 86,
    height: 64,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0b0d0a',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbFallback: {
    flex: 1,
    backgroundColor: '#1a1d17',
  },
  pairRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 6,
  },
  figure: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#262628',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  pairImg: {
    width: '100%',
    aspectRatio: 1.5,
    backgroundColor: '#0b0d0a',
  },
  caption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  captionIdx: {
    color: colors.lime,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  captionLabel: {
    color: '#c0cdb2',
    fontSize: 10,
    fontWeight: '500',
  },
  unavailable: {
    padding: 16,
    backgroundColor: '#25301e',
    borderRadius: 12,
  },
  thumbUnavailable: {
    width: 86,
    height: 64,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableText: {
    color: '#b7c7a8',
    fontSize: 11,
  },
});
