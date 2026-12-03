import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences } from '../context/PreferencesContext';

interface ConnectionErrorProps {
  onRetry: () => void;
}

export function ConnectionError({ onRetry }: ConnectionErrorProps) {
  const { colors, t } = usePreferences();

  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.card,
          {
            borderColor: colors.border,
            backgroundColor: colors.card,
          },
        ]}
      >
        <View style={[styles.iconBox, { backgroundColor: colors.surface }]}>
          <Ionicons name="cloud-offline-outline" size={32} color={colors.text} />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>{t.connectionErrorTitle}</Text>
        <Text style={[styles.subtitle, { color: colors.subtext }]}>{t.connectionErrorSub}</Text>

        <Pressable
          style={[styles.retryBtn, { backgroundColor: colors.btnBg }]}
          onPress={onRetry}
        >
          <Ionicons name="refresh-outline" size={17} color={colors.btnText} />
          <Text style={[styles.retryText, { color: colors.btnText }]}>{t.retryBtn}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderRadius: 26,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  iconBox: {
    width: 72,
    height: 72,
    borderRadius: 999,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
    marginBottom: 24,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 999,
  },
  retryText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
});