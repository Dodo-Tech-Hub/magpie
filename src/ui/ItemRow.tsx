import React, { memo, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Status, StoredItem } from '@/store/progressStore';
import { useTexts } from '@/strings';
import { reasonText } from '@/strings/reason';
import { useTheme, type Colors } from '@/theme/theme';

export const ROW_HEIGHT = 56;
// Rows keep a known height so the list stays fast, and grow with the system text size (spec 010, FR-010).
export const rowHeight = (fontScale: number, rtl = false) => (rtl ? 68 : ROW_HEIGHT) * Math.max(1, fontScale);

const TAGS: Partial<Record<Status, { text: 'moving' | 'moved' | 'alreadyThere' | 'couldntMove'; icon: keyof typeof Ionicons.glyphMap; color: keyof Colors }>> = {
  moving: { text: 'moving', icon: 'time-outline', color: 'muted' },
  moved: { text: 'moved', icon: 'checkmark', color: 'success' },
  already_there: { text: 'alreadyThere', icon: 'checkmark', color: 'success' },
  couldnt_move: { text: 'couldntMove', icon: 'alert-circle-outline', color: 'danger' },
};

// The text of the later row comes from the platform: "Tomorrow" for YouTube.
// note: the second line of the row, from the platform. Without it the line shows the reason of the outcome.
type Props = { item: StoredItem; laterLabel: string; height?: number; note?: string | null; greyed?: boolean; disabled?: boolean; onToggle: (id: string, picked: boolean) => void };

function Row({ item, laterLabel, height, note, greyed, disabled, onToggle }: Props) {
  const { colors } = useTheme();
  const strings = useTexts();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const known = TAGS[item.status];
  const tag =
    item.status === 'later'
      ? { text: laterLabel, icon: 'pause-outline' as const, color: 'warning' as const }
      : known && { ...known, text: strings[known.text] };
  // A picture that cannot be loaded gives the same first-letter circle as no picture.
  const [pictureFailed, setPictureFailed] = useState(false);
  const line = note ?? reasonText(strings, item.reason);
  const locked = greyed || disabled || item.status === 'already_there' || item.status === 'moved';
  return (
    <Pressable
      style={[styles.row, height ? { height } : styles.measured, greyed && styles.greyed]}
      accessibilityRole="checkbox"
      accessibilityLabel={note ? `${item.title}, ${note}` : item.title}
      accessibilityState={{ checked: item.picked, disabled: locked }}
      disabled={locked}
      onPress={() => onToggle(item.itemId, !item.picked)}
    >
      <Ionicons
        name={item.picked ? 'checkbox' : 'square-outline'}
        size={24}
        color={locked ? colors.disabled : colors.primary}
      />
      {item.thumbnailUrl && !pictureFailed ? (
        <Image testID="row-picture" source={{ uri: item.thumbnailUrl }} style={styles.avatar} onError={() => setPictureFailed(true)} />
      ) : (
        <View style={[styles.avatar, styles.fallback]}>
          <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>{Array.from(item.title)[0]?.toUpperCase()}</Text>
        </View>
      )}
      <View style={styles.flex}>
        <Text style={styles.name} numberOfLines={1}>
          {item.title}
        </Text>
        {!!line && (
          <Text style={styles.reason} numberOfLines={1}>
            {line}
          </Text>
        )}
      </View>
      {tag && (
        <View style={styles.tag}>
          <Ionicons name={tag.icon} size={14} color={colors[tag.color]} />
          <Text style={[styles.tagText, { color: colors[tag.color] }]} numberOfLines={1}>
            {tag.text}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export const ItemRow = memo(Row);

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border },
    measured: { minHeight: ROW_HEIGHT, paddingVertical: 8 },
    avatar: { width: 30, height: 30, borderRadius: 15 },
    fallback: { backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' },
    flex: { flex: 1 },
    greyed: { opacity: 0.5 },
    name: { writingDirection: 'auto', fontSize: 15, color: c.text },
    reason: { fontSize: 12, color: c.muted },
    tag: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: '40%' },
    tagText: { fontSize: 12, flexShrink: 1 },
  });
