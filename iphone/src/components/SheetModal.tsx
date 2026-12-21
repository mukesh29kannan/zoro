import React, { type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, KeyboardAvoidingView, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { colors } from '../theme';

type Props = {
  visible: boolean;
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  fullScreen?: boolean;
  scrollable?: boolean;
};

export default function SheetModal({
  visible,
  title,
  eyebrow = 'YOUR PERSONAL TRAINING SPACE',
  onClose,
  children,
  fullScreen = false,
  scrollable = true,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={!fullScreen}
      presentationStyle={fullScreen ? 'fullScreen' : 'overFullScreen'}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, fullScreen && styles.fullBackdrop]}>
        {!fullScreen ? (
          <>
            <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
            <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
          </>
        ) : null}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.sheet,
            fullScreen ? styles.fullSheet : { maxHeight: '92%' },
            { paddingTop: fullScreen ? Math.max(insets.top, 12) : 8 },
          ]}
        >
          {!fullScreen && <View style={styles.handle} />}
          <BlurView intensity={45} tint="dark" style={styles.headerBlur}>
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.eyebrow} numberOfLines={1}>
                  {eyebrow}
                </Text>
                {!!title && (
                  <Text style={styles.title} numberOfLines={1}>
                    {title}
                  </Text>
                )}
              </View>
              <Pressable
                onPress={onClose}
                accessibilityLabel={`Close ${title || 'dialog'}`}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              >
                <X size={20} color={colors.text} />
              </Pressable>
            </View>
          </BlurView>
          {scrollable ? (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={styles.flexBody}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'flex-end',
  },
  fullBackdrop: {
    backgroundColor: colors.surface,
    justifyContent: 'flex-start',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    overflow: 'hidden',
    width: '100%',
  },
  fullSheet: {
    flex: 1,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderWidth: 0,
  },
  handle: {
    width: 38,
    height: 5,
    borderRadius: 99,
    backgroundColor: '#66666b',
    alignSelf: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  headerBlur: {
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: 'rgba(28,28,30,0.65)',
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#a4aa9d',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginTop: 3,
    letterSpacing: -0.4,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.96 }],
  },
  scroll: {
    width: '100%',
    flexGrow: 0,
  },
  content: {
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  flexBody: {
    flex: 1,
  },
});
