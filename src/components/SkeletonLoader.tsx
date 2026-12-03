import React, { useEffect, useRef } from 'react';
import {
  View,
  Animated,
  StyleSheet,
  Platform,
  useWindowDimensions,
  ViewStyle,
  DimensionValue,
} from 'react-native';
import { usePreferences } from '../context/PreferencesContext';

interface SkeletonBlockProps {
  width: DimensionValue;
  height: number;
  style?: ViewStyle;
}

export function SkeletonBlock({ width, height, style }: SkeletonBlockProps) {
  const { colors } = usePreferences();
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.8, duration: 750, useNativeDriver: useNative }),
        Animated.timing(opacity, { toValue: 0.35, duration: 750, useNativeDriver: useNative }),
      ])
    );
    animacion.start();
    return () => animacion.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: 10, backgroundColor: colors.skeleton, opacity },
        style,
      ]}
    />
  );
}

export function HomeScreenSkeleton() {
  const { width } = useWindowDimensions();
  const { colors } = usePreferences();
  const cardWidth = (width - 44) / 2;
  const heroWidth = Math.min(width * 0.66, 275);

  return (
    <View style={styles.homeSkeletonContainer}>
      {/* Cabecera de recién agregados */}
      <View style={styles.sectionHeaderRow}>
        <View style={styles.titleBadgeRow}>
          <SkeletonBlock width={46} height={20} style={{ borderRadius: 999 }} />
          <SkeletonBlock width={140} height={18} style={{ borderRadius: 8 }} />
        </View>
        <SkeletonBlock width={60} height={14} style={{ borderRadius: 999 }} />
      </View>

      {/* Carrusel Hero */}
      <View style={styles.heroRow}>
        {[0, 1].map((idx) => (
          <View
            key={idx}
            style={[
              styles.heroCardSkeleton,
              { width: heroWidth, borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <SkeletonBlock width="100%" height={230} style={{ borderRadius: 0 }} />
            <View style={styles.heroTextArea}>
              <SkeletonBlock width="38%" height={10} style={{ marginBottom: 6, borderRadius: 6 }} />
              <SkeletonBlock width="82%" height={15} style={{ marginBottom: 10, borderRadius: 8 }} />
              <View style={styles.heroBottomRow}>
                <SkeletonBlock width="42%" height={14} style={{ borderRadius: 8 }} />
                <SkeletonBlock width={28} height={28} style={{ borderRadius: 999 }} />
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* Cabecera del catálogo + selector de página */}
      <View style={styles.catalogHeaderRow}>
        <SkeletonBlock width={150} height={18} style={{ borderRadius: 8 }} />
        <View style={styles.pageSizeRow}>
          {[0, 1, 2].map((i) => (
            <SkeletonBlock key={i} width={32} height={24} style={{ borderRadius: 999 }} />
          ))}
        </View>
      </View>

      {/* Grid de productos */}
      <View style={styles.gridRow}>
        {[0, 1, 2, 3].map((item) => (
          <View
            key={item}
            style={[
              styles.cardMinimal,
              { width: cardWidth, borderColor: colors.border, backgroundColor: colors.card },
            ]}
          >
            <SkeletonBlock width="100%" height={170} style={{ borderRadius: 0 }} />
            <View style={styles.textArea}>
              <SkeletonBlock width="78%" height={13} style={{ marginBottom: 6, borderRadius: 6 }} />
              <SkeletonBlock width="48%" height={12} style={{ marginBottom: 10, borderRadius: 6 }} />
              <SkeletonBlock width="100%" height={30} style={{ borderRadius: 999 }} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function ProductGridSkeleton({
  count = 4,
}: {
  count?: number;
  variant?: 'home' | 'brutalist';
}) {
  const { width } = useWindowDimensions();
  const { colors } = usePreferences();
  const cardWidth = (width - 44) / 2;
  const items = Array.from({ length: count }, (_, i) => i);

  return (
    <View style={styles.gridContainer}>
      {items.map((item) => (
        <View
          key={item}
          style={[
            styles.cardMinimal,
            { width: cardWidth, borderColor: colors.border, backgroundColor: colors.card },
          ]}
        >
          <SkeletonBlock width="100%" height={170} style={{ borderRadius: 0 }} />
          <View style={styles.textArea}>
            <SkeletonBlock width="78%" height={13} style={{ marginBottom: 6, borderRadius: 6 }} />
            <SkeletonBlock width="48%" height={12} style={{ marginBottom: 10, borderRadius: 6 }} />
            <SkeletonBlock width="100%" height={30} style={{ borderRadius: 999 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ProductDetailSkeleton() {
  const { colors } = usePreferences();

  return (
    <View style={[styles.detailContainer, { backgroundColor: colors.bg }]}>
      <View style={[styles.detailHeader, { borderBottomColor: colors.border }]}>
        <SkeletonBlock width={92} height={36} style={{ borderRadius: 999 }} />
        <SkeletonBlock width={40} height={40} style={{ borderRadius: 999 }} />
      </View>

      <View
        style={[
          styles.detailImageBox,
          { borderColor: colors.border, backgroundColor: colors.card },
        ]}
      >
        <SkeletonBlock width="100%" height={370} style={{ borderRadius: 0 }} />
      </View>

      <View style={styles.detailInfo}>
        <SkeletonBlock width={90} height={11} style={{ marginBottom: 8, borderRadius: 6 }} />
        <SkeletonBlock width="75%" height={26} style={{ marginBottom: 8, borderRadius: 8 }} />
        <SkeletonBlock width="38%" height={20} style={{ borderRadius: 8 }} />

        <View style={[styles.detailDivider, { backgroundColor: colors.border }]} />

        <SkeletonBlock width={140} height={12} style={{ marginBottom: 12, borderRadius: 6 }} />
        <View style={styles.sizesRow}>
          {[0, 1, 2, 3].map((idx) => (
            <SkeletonBlock
              key={idx}
              width={56}
              height={48}
              style={{ borderRadius: 16 }}
            />
          ))}
        </View>

        <SkeletonBlock width={135} height={32} style={{ borderRadius: 999, marginBottom: 20 }} />

        <View
          style={[
            styles.descCardSkeleton,
            { borderColor: colors.border, backgroundColor: colors.card },
          ]}
        >
          <SkeletonBlock width={110} height={11} style={{ marginBottom: 10, borderRadius: 6 }} />
          <SkeletonBlock width="100%" height={13} style={{ marginBottom: 6, borderRadius: 6 }} />
          <SkeletonBlock width="85%" height={13} style={{ borderRadius: 6 }} />
        </View>

        <SkeletonBlock width="100%" height={50} style={{ borderRadius: 999, marginTop: 22 }} />
        <SkeletonBlock width="100%" height={50} style={{ borderRadius: 999, marginTop: 10 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  homeSkeletonContainer: { padding: 16 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroRow: { flexDirection: 'row', gap: 14, marginBottom: 20 },
  heroCardSkeleton: {
    borderWidth: 1,
    borderRadius: 22,
    overflow: 'hidden',
  },
  heroTextArea: { padding: 14 },
  heroBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catalogHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  pageSizeRow: { flexDirection: 'row', gap: 6 },
  gridRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    padding: 16,
  },
  cardMinimal: {
    marginBottom: 14,
    borderWidth: 1,
    borderRadius: 20,
    overflow: 'hidden',
  },
  textArea: { padding: 11 },
  detailContainer: { flex: 1 },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 42,
    borderBottomWidth: 1,
  },
  detailImageBox: {
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  detailInfo: { padding: 18 },
  detailDivider: { height: 1, marginVertical: 18 },
  sizesRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  descCardSkeleton: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
});