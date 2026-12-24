import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, PixelRatio, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { PLATFORMS, readyBySection, type Platform } from '@/platforms/platforms';
import { useApp } from '@/state/AppState';
import { leaveFlowFor, openLimits, openProgress, purgeExpired } from '@/state/flows';
import { useTexts } from '@/strings';
import { useTheme, type Colors } from '@/theme/theme';
import { columnsFor } from '@/ui/gridColumns';
import { MAX_CONTENT_WIDTH } from '@/ui/layout';
import { PlatformCard } from '@/ui/PlatformCard';

type Unfinished = { left: number; ids: string[] };

// The platform picker: ready platforms in an Automatic and a Guided section.
export function HomeView({ platforms = PLATFORMS }: { platforms?: Platform[] }) {
  const { state, dispatch } = useApp();
  const { colors } = useTheme();
  const strings = useTexts();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const columns = columnsFor(Math.min(useWindowDimensions().width, MAX_CONTENT_WIDTH), PixelRatio.getFontScale());
  const [unfinished, setUnfinished] = useState<Record<string, Unfinished>>({});
  // Local, not state.notice: a move running in the background writes its own notices there (research R6).
  const [pageError, setPageError] = useState(false);
  const onInfo = (url: string) => void openLimits(url).then((ok) => setPageError(!ok));
  const [expired, setExpired] = useState(false);

  // Old saved moves go first (30-day limit), then read what is left after the card shows. No loading indicator (FR-019).
  useEffect(() => {
    let live = true;
    void purgeExpired(state.progressId)
      .then((gone) => {
        if (gone && live) setExpired(true);
        return Promise.all(platforms.map(async (p) => [p.id, await p.unfinished()] as const));
      })
      .then((all) => live && setUnfinished(Object.fromEntries(all)));
    return () => {
      live = false;
    };
  }, [platforms, state.platform, state.moveState, state.progressId, state.items]);

  // Another platform's unfinished flow asks to be saved first (FR-GH-022).
  const onOpen = async (p: Platform) => {
    if (await leaveFlowFor(state, dispatch, p.id)) p.open(dispatch);
  };

  const onContinue = async (p: Platform) => {
    if (!(await leaveFlowFor(state, dispatch, p.id))) return;
    const { ids = [] } = unfinished[p.id] ?? {};
    if (ids.length === 1) {
      await openProgress(dispatch, ids[0]);
    } else {
      p.open(dispatch);
      dispatch({ type: 'setStep', step: 'from' });
    }
  };

  const labels = { automatic: strings.sectionAutomatic, guided: strings.sectionGuided };
  return (
    <ScrollView contentContainerStyle={styles.content}>
      {expired && (
        <Text style={styles.note} accessibilityLiveRegion="polite">
          {strings.moveExpired}
        </Text>
      )}
      {readyBySection(platforms).map(({ section, platforms: list }) => (
        <View key={section}>
          <Text style={styles.header} accessibilityRole="header">
            {labels[section]}
          </Text>
          <FlatList
            key={columns}
            data={list}
            numColumns={columns}
            scrollEnabled={false}
            keyExtractor={(p) => p.id}
            renderItem={({ item }) => (
              <View testID={`cell-${item.id}`} style={{ width: `${100 / columns}%`, padding: 6 }}>
                <PlatformCard
                  platform={item}
                  left={unfinished[item.id]?.left}
                  onOpen={() => void onOpen(item)}
                  onContinue={() => void onContinue(item)}
                  onInfo={item.driver.limitsUrl ? () => onInfo(item.driver.limitsUrl!) : undefined}
                />
              </View>
            )}
          />
        </View>
      ))}
      {pageError && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {strings.couldntOpenPage}
        </Text>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    content: { padding: 10 },
    header: { color: c.text, fontSize: 18, fontWeight: '600', paddingHorizontal: 6, paddingVertical: 8 },
    note: { fontSize: 15, color: c.text, paddingHorizontal: 6, paddingVertical: 8 },
    error: { fontSize: 13, color: c.danger, paddingHorizontal: 6, paddingVertical: 8 },
  });
