import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Maximize2, Minimize2 } from 'lucide-react-native';
import { exerciseCatalog } from '../lib/exercise-catalog';
import { exerciseImages } from '../lib/exercise-images';
import { colors } from '../theme';

const THUMB_WIDTH = 88;
const THUMB_HEIGHT = 60;
const PAIR_GAP = 10;

export function ExercisePhotos({ name, compact = false }: { name: string; compact?: boolean }) {
  const { width: windowWidth } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState(0);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  useEffect(() => {
    setExpandedIndex(null);
  }, [name]);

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
          <Image
            source={src}
            style={styles.thumbImg}
            resizeMode="contain"
            accessibilityLabel={`${name} demonstration`}
          />
        ) : (
          <View style={styles.thumbFallback} />
        )}
      </View>
    );
  }

  const effectiveWidth = containerWidth > 0 ? containerWidth : Math.max(240, windowWidth - 40);
  const pairCardWidth = Math.max(110, Math.floor((effectiveWidth - PAIR_GAP) / 2));
  const pairImgHeight = Math.round(pairCardWidth / 1.45);
  const fullImgWidth = Math.max(220, Math.floor(effectiveWidth) - 2);
  const fullImgHeight = Math.round(fullImgWidth / 1.45);

  return (
    <View
      style={styles.wrap}
      onLayout={e => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && w !== containerWidth) setContainerWidth(w);
      }}
    >
      {expandedIndex !== null && guide.images[expandedIndex] ? (
        <Pressable
          style={[styles.expandedFigure, { width: effectiveWidth }]}
          onPress={() => setExpandedIndex(null)}
          accessibilityLabel={`Minimize ${name} photo`}
        >
          <View style={[styles.imgStage, { width: fullImgWidth, height: fullImgHeight }]}>
            <Image
              source={exerciseImages[guide.images[expandedIndex]]}
              style={{ width: fullImgWidth, height: fullImgHeight }}
              resizeMode="contain"
              accessibilityLabel={`${name} demonstration, position ${expandedIndex + 1}`}
            />
          </View>
          <View style={styles.caption}>
            <Text style={styles.captionIdx}>0{expandedIndex + 1}</Text>
            <Text style={styles.captionLabel} numberOfLines={1}>
              {expandedIndex === 0 ? 'Set up' : 'Movement position'}
            </Text>
            <View style={styles.captionSpacer} />
            <Minimize2 size={13} color={colors.muted} />
          </View>
        </Pressable>
      ) : null}

      <View style={styles.pairRow}>
        {guide.images.map((imgPath, i) => {
          const src = exerciseImages[imgPath];
          const isSelected = expandedIndex === i;
          return (
            <Pressable
              key={imgPath}
              style={[
                styles.figure,
                { width: pairCardWidth },
                isSelected && styles.figureSelected,
              ]}
              onPress={() => setExpandedIndex(isSelected ? null : i)}
              accessibilityLabel={`${name} demonstration, position ${i + 1}. Tap to zoom.`}
            >
              <View style={[styles.imgStage, { width: pairCardWidth - 2, height: pairImgHeight }]}>
                {src ? (
                  <Image
                    source={src}
                    style={{ width: pairCardWidth - 2, height: pairImgHeight }}
                    resizeMode="contain"
                  />
                ) : null}
              </View>
              <View style={styles.caption}>
                <Text style={styles.captionIdx}>0{i + 1}</Text>
                <Text style={styles.captionLabel} numberOfLines={1}>
                  {i === 0 ? 'Set up' : 'Movement'}
                </Text>
                <View style={styles.captionSpacer} />
                <Maximize2 size={11} color="#7c8773" />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    gap: 10,
    marginVertical: 6,
  },
  thumbWrap: {
    width: THUMB_WIDTH,
    height: THUMB_HEIGHT,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#0b0d0a',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: THUMB_WIDTH - 2,
    height: THUMB_HEIGHT - 2,
  },
  thumbFallback: {
    flex: 1,
    width: '100%',
    backgroundColor: '#1a1d17',
  },
  pairRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: PAIR_GAP,
    width: '100%',
  },
  figure: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#262628',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  figureSelected: {
    borderColor: colors.limeBorder,
  },
  expandedFigure: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#262628',
    borderWidth: 1,
    borderColor: colors.limeBorder,
  },
  imgStage: {
    backgroundColor: '#0b0d0a',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  caption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 34,
  },
  captionIdx: {
    color: colors.lime,
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  captionLabel: {
    color: '#c0cdb2',
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  captionSpacer: {
    flex: 1,
  },
  unavailable: {
    padding: 16,
    backgroundColor: '#25301e',
    borderRadius: 12,
  },
  thumbUnavailable: {
    width: THUMB_WIDTH,
    height: THUMB_HEIGHT,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailableText: {
    color: '#b7c7a8',
    fontSize: 11,
  },
});
