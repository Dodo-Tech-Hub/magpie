import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DirectionalIcon } from '@/ui/DirectionalIcon';
import { driverFor, PLATFORMS } from '@/platforms/platforms';
import { wordsFor } from '@/platforms/wordsFor';
import { useApp } from '@/state/AppState';
import type { StoredItem } from '@/store/progressStore';
import { allowKind, allowOld, cancelSignIn, isMovable, openLimits, startMove, togglePick } from '@/state/flows';
import { reloadKind, reloadOld } from '@/state/reloadFlow';
import { timeLeft } from '@/move/pacer';
import { useDirection, useTexts } from '@/strings';
import { useTheme, type Colors } from '@/theme/theme';
import { AccessNote } from '@/ui/AccessNote';
import { ItemRow, rowHeight } from '@/ui/ItemRow';
import { MAX_CONTENT_WIDTH, SIDE_PANE_WIDTH, TOUCH_TARGET, useTwoPane } from '@/ui/layout';
import { LimitNote } from '@/ui/LimitNote';
import { ReloadButton } from '@/ui/ReloadButton';
import { SignInCodeBox } from '@/ui/SignInCodeBox';

type Row =
  | { item: StoredItem }
  | { heading: string; key: string; kind: string; locked: boolean; again: boolean; count: number; pickable: string[]; allPicked: boolean };

const LOCKED_HEIGHT = 130;

export function PickStep() {
  const { state, dispatch } = useApp();
  const { items, moveState } = state;
  const driver = driverFor(state.platform!);
  const words = wordsFor(driver, items);
  const { colors } = useTheme();
  const strings = useTexts();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // Known heights that grow with the system text size (spec 010, FR-010).
  const { fontScale, width } = useWindowDimensions();
  const twoPane = useTwoPane();
  const rtl = useDirection() === 'rtl';
  const rowH = rowHeight(fontScale, rtl);
  const lockedH = LOCKED_HEIGHT * Math.max(1, fontScale);
  const paneWidth = Math.min(MAX_CONTENT_WIDTH, twoPane ? width - SIDE_PANE_WIDTH : width);
  // Reserve a second line for section actions when large text would squeeze out the heading.
  const narrow = (rtl || fontScale > 1) && paneWidth / Math.max(1, fontScale) < 400;
  const stackActions = (r: Extract<Row, { heading: string }>) => narrow && (r.again || (!r.locked && r.pickable.length > 0 && fontScale > 1));
  const heightOf = (r: Row) => {
    if ('item' in r) return rowH;
    if (r.locked) return lockedH;
    return stackActions(r) ? rowH + TOUCH_TARGET * Math.max(1, fontScale) : rowH;
  };
  const query = state.drafts.search;
  // Collapsed kinds. Not saved: every section is open each time Pick opens (FR-GH-023).
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const toggleKind = (kind: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(kind)) next.add(kind);
      return next;
    });

  const platformName = PLATFORMS.find((p) => p.id === state.platform)?.name ?? '';
  // Only a platform the app reads through its API has Reload (spec 020, FR-RL-001).
  const reloadable = PLATFORMS.find((p) => p.id === state.platform)?.section === 'automatic';
  const learnMore = (url: string) =>
    void openLimits(url).then((ok) => {
      if (!ok) dispatch({ type: 'setNotice', notice: strings.couldntOpenPage });
    });
  const onToggle = useCallback(
    (id: string, picked: boolean) => {
      dispatch({ type: 'setReloadNote', note: null });
      void togglePick(state, dispatch, [id], picked);
    },
    [state, dispatch],
  );

  const movable = items.filter(isMovable).length;
  const adds = driver.pace?.adds(items.filter(isMovable)) ?? 0;
  const moving = moveState === 'moving';
  // No Reload or Allow while a move runs, a reload runs, or a sign-in waits (spec 020, FR-RL-006).
  const busyAny = moving || state.reloading || state.loading || !!state.signingIn;
  const resume = moveState === 'limit' || moveState === 'offline' || moveState === 'auth' || moveState === 'stopped';
  const counts = {
    moved: items.filter((c) => c.status === 'moved').length,
    alreadyThere: items.filter((c) => c.status === 'already_there').length,
    couldntMove: items.filter((c) => c.status === 'couldnt_move').length,
    waiting: items.filter(isMovable).length,
  };
  const showSummary = moveState === 'done' || resume;
  // Movable items per kind, so a platform can name each kind on the button (spec 019, FR-PL-007).
  const byKind = items.filter(isMovable).reduce<Record<string, number>>((n, c) => ({ ...n, [c.kind]: (n[c.kind] ?? 0) + 1 }), {});
  const moveLabel = state.signingIn ? strings.signingIn : moving ? strings.moving : resume ? strings.continueMove : words.moveButton(movable, byKind);
  const pickable = items.filter((c) => c.status !== 'already_there');
  const shown = query
    ? items.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()))
    : items;
  // One section per kind when there is more than one kind. A kind with no items has none (FR-GH-003).
  // A kind the new account has no access for is greyed out with an Allow button (FR-GH-020).
  const noAccess = (kind: string) => !!state.newAccount && !state.granted.includes(kind);
  // A kind that needs the old account and was not read yet has no rows. It shows greyed with its own Allow (FR-BS-020).
  const oldLocked = (kind: string) =>
    !query &&
    !!driver.kinds.find((k) => k.id === kind)?.needsOld &&
    !state.oldRead.includes(kind) &&
    !items.some((c) => c.kind === kind);
  const kinds = driver.kinds.filter((k) => shown.some((c) => c.kind === k.id) || oldLocked(k.id));
  const rows: Row[] =
    kinds.length < 2 && !kinds.some((k) => noAccess(k.id) || oldLocked(k.id))
      ? shown.map((item) => ({ item }))
      : kinds.flatMap((k) => {
          const inKind = shown.filter((c) => c.kind === k.id);
          // A search shows every section that has a match (FR-GH-023).
          const hidden = !query && collapsed.has(k.id);
          // The section's own All covers the same rows as the list's All, for this kind only (FR-GH-024).
          const canPick = inKind.filter((c) => c.status !== 'already_there' && c.status !== 'moved');
          return [
            {
              heading: k.heading,
              key: `h:${k.id}`,
              kind: k.id,
              locked: noAccess(k.id) || oldLocked(k.id),
              // A kind that needs the old account and already has rows can be read again with its own Allow (spec 020, FR-RL-015).
              again: !!k.needsOld && items.some((c) => c.kind === k.id) && !noAccess(k.id),
              count: inKind.length,
              pickable: canPick.map((c) => c.itemId),
              allPicked: canPick.length > 0 && canPick.every((c) => c.picked),
            },
            ...(hidden ? [] : inKind.map((item) => ({ item }))),
          ];
        });
  const isOpen = (kind: string) => !!query || !collapsed.has(kind);
  // Measure large rows so wrapped access notices fit and one-line items leave room for the next row.
  const measureRows = narrow && fontScale > 1;
  const offsets = measureRows ? [] : rows.reduce<number[]>((acc, r, i) => [...acc, (acc[i] ?? 0) + heightOf(r)], [0]);
  const shownPickable = shown.filter((c) => c.status !== 'already_there' && c.status !== 'moved');
  const allPicked = shownPickable.length > 0 && shownPickable.every((c) => c.picked);

  if (!state.oldAccount) {
    return (
      <View style={styles.locked}>
        <Ionicons name="lock-closed-outline" size={28} color={colors.muted} />
        <Text style={styles.empty}>{strings.pickLocked}</Text>
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <View style={styles.tools}>
        <View style={styles.searchRow}>
          <View style={[styles.search, narrow && styles.fullWidth]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={[styles.input, { textAlign: rtl ? 'right' : 'left' }]}
              value={query}
              onChangeText={(text) => {
                dispatch({ type: 'setReloadNote', note: null });
                dispatch({ type: 'setDraft', field: 'search', value: text });
              }}
              accessibilityLabel={words.searchPlaceholder}
            />
            {!query && (
              <Text pointerEvents="none" accessible={false} importantForAccessibility="no" style={styles.placeholder} adjustsFontSizeToFit numberOfLines={2}>
                {words.searchPlaceholder}
              </Text>
            )}
          </View>
          {reloadable && (
            <ReloadButton
              busy={state.reloading}
              disabled={moving || state.loading || !!state.signingIn}
              hint={moving ? strings.reloadWaitHint : strings.reloadHint}
              onPress={() => {
                dispatch({ type: 'setReloadNote', note: null });
                void reloadOld(state, dispatch);
              }}
            />
          )}
        </View>
        <View style={styles.allRow}>
          <Pressable
            style={styles.all}
            accessibilityRole="checkbox"
            accessibilityLabel={strings.all}
            accessibilityState={{ checked: allPicked, disabled: state.reloading }}
            disabled={state.reloading}
            onPress={() => {
              dispatch({ type: 'setReloadNote', note: null });
              void togglePick(state, dispatch, shownPickable.map((c) => c.itemId), !allPicked);
            }}
          >
            <Ionicons name={allPicked ? 'checkbox' : 'square-outline'} size={24} color={state.reloading ? colors.disabled : colors.primary} />
            <Text style={styles.text}>{strings.all}</Text>
          </Pressable>
          <Text style={styles.counter} adjustsFontSizeToFit numberOfLines={2}>
            {strings.pickedCounter(pickable.filter((c) => c.picked).length, pickable.length)}
          </Text>
        </View>
      </View>
      {/* Only greyed sections are left to show: say that the public list is empty. */}
      {items.length === 0 && rows.length > 0 && <Text style={styles.empty}>{words.noItems}</Text>}
      {/* A device sign-in for Reload waits for its code to be typed on the platform's page. */}
      {state.reloading && state.signInCode?.role === 'old' && (
        <ScrollView style={styles.codeBox} keyboardShouldPersistTaps="handled">
          <SignInCodeBox code={state.signInCode} onCancel={cancelSignIn} />
        </ScrollView>
      )}
      <FlatList<Row>
        style={styles.flex}
        data={rows}
        keyExtractor={(r) => ('item' in r ? r.item.itemId : r.key)}
        getItemLayout={measureRows ? undefined : (_, i) => ({ length: rows[i] ? heightOf(rows[i]) : rowH, offset: offsets[i] ?? 0, index: i })}
        renderItem={({ item: r }) =>
          'item' in r ? (
            <ItemRow item={r.item} laterLabel={words.later} height={measureRows ? undefined : rowH} note={driver.rowNote?.(r.item) ?? null} greyed={noAccess(r.item.kind)} disabled={state.reloading} onToggle={onToggle} />
          ) : (
            <View style={[r.locked ? styles.lockedSection : styles.sectionBox, measureRows ? styles.measured : { height: heightOf(r) }]}>
              <View style={[styles.sectionLine, stackActions(r) && styles.wrap]}>
                <Pressable
                  style={[styles.sectionRow, stackActions(r) && styles.fullWidth]}
                  accessibilityRole="button"
                  accessibilityLabel={r.count > 0 ? `${r.heading}, ${r.count}` : r.heading}
                  accessibilityState={{ expanded: isOpen(r.kind) }}
                  onPress={() => toggleKind(r.kind)}
                >
                  <DirectionalIcon name={isOpen(r.kind) ? 'chevron-down' : 'chevron-forward'} size={20} color={colors.text} />
                  <Text style={styles.section} adjustsFontSizeToFit numberOfLines={1}>{r.heading}</Text>
                  {r.count > 0 && <Text style={styles.sectionCount}>{r.count}</Text>}
                </Pressable>
                {r.again && (
                  <Pressable
                    style={styles.sectionAllow}
                    accessibilityRole="button"
                    accessibilityLabel={strings.allowKind(r.heading)}
                    accessibilityHint={strings.allowAgainHint}
                    accessibilityState={{ disabled: busyAny }}
                    disabled={busyAny}
                    onPress={() => {
                      dispatch({ type: 'setReloadNote', note: null });
                      void reloadKind(state, dispatch, r.kind);
                    }}
                  >
                    <Ionicons name="key-outline" size={18} color={colors.text} />
                    <Text style={styles.sectionCount}>{strings.allow}</Text>
                  </Pressable>
                )}
                {!r.locked && r.pickable.length > 0 && (
                  <Pressable
                    style={styles.sectionAll}
                    accessibilityRole="checkbox"
                    accessibilityLabel={strings.allOfKind(r.heading)}
                    accessibilityState={{ checked: r.allPicked, disabled: state.reloading }}
                    disabled={state.reloading}
                    onPress={() => {
                      dispatch({ type: 'setReloadNote', note: null });
                      void togglePick(state, dispatch, r.pickable, !r.allPicked);
                    }}
                  >
                    <Text style={styles.sectionCount}>{strings.all}</Text>
                    <Ionicons name={r.allPicked ? 'checkbox' : 'square-outline'} size={24} color={state.reloading ? colors.disabled : colors.primary} />
                  </Pressable>
                )}
              </View>
              {r.locked && (
                <>
                  <Text style={styles.lockedText}>{oldLocked(r.kind) ? strings.needsOldLine : strings.needAccess(r.heading)}</Text>
                  <Pressable
                    style={styles.allow}
                    accessibilityRole="button"
                    accessibilityLabel={strings.allowKind(r.heading)}
                    accessibilityState={{ disabled: state.reloading }}
                    disabled={state.reloading}
                    onPress={() => {
                      dispatch({ type: 'setReloadNote', note: null });
                      void (oldLocked(r.kind) ? allowOld(state, dispatch) : allowKind(state, dispatch, r.kind));
                    }}
                  >
                    <Ionicons name="key-outline" size={18} color={colors.text} />
                    <Text style={styles.allowText}>{strings.allow}</Text>
                  </Pressable>
                </>
              )}
            </View>
          )
        }
        ListEmptyComponent={<Text style={styles.empty}>{words.noItems}</Text>}
      />
      <View style={styles.bar}>
        {/* Scroll long notices independently so the action stays visible. */}
        <ScrollView style={styles.messages} keyboardShouldPersistTaps="handled">
          {driver.pace && !moving && !showSummary && movable > 0 && (
            <Text style={styles.timeLeft}>{strings.timeLeftText(timeLeft(adds, driver.pace), adds, driver.pace.perHour)}</Text>
          )}
          {showSummary && <Text style={styles.summary}>{strings.summary(counts)}</Text>}
          {moveState === 'limit' && <LimitNote driver={driver} reason={words.limitReached} name={platformName} onLearnMore={learnMore} />}
          {moveState === 'done' && state.accessEnded && <AccessNote driver={driver} />}
          {state.reloadNote && (
            <Text style={styles.summary} accessibilityLiveRegion="polite">
              {state.reloadNote}
            </Text>
          )}
          {state.notice && state.step === 'pick' && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {state.notice}
            </Text>
          )}
        </ScrollView>
        {!(moveState === 'done' && movable === 0) && items.length > 0 && (
          <Pressable
            style={[styles.move, (moving || !!state.signingIn || state.reloading) && styles.off]}
            accessibilityRole="button"
            accessibilityLabel={moveLabel}
            accessibilityState={{ disabled: moving || !!state.signingIn || state.reloading }}
            disabled={moving || !!state.signingIn || state.reloading}
            onPress={() => {
              dispatch({ type: 'setReloadNote', note: null });
              void startMove(state, dispatch, twoPane);
            }}
          >
            <DirectionalIcon name="arrow-forward" size={18} color={colors.onPrimary} />
            <Text style={styles.moveText} adjustsFontSizeToFit numberOfLines={2} maxFontSizeMultiplier={rtl && narrow ? 1.6 : undefined}>
              {moveLabel}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    flex: { flex: 1 },
    text: { color: c.text },
    tools: { padding: 12, gap: 8 },
    searchRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    search: { flex: 1, minWidth: 160, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, minHeight: TOUCH_TARGET, borderWidth: 1, borderColor: c.border, borderRadius: 8 },
    placeholder: { position: 'absolute', start: 36, end: 10, maxHeight: 46, fontSize: 15, color: c.muted },
    input: { flex: 1, fontSize: 15, color: c.text },
    allRow: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'space-between' },
    all: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET },
    sectionBox: { justifyContent: 'center' },
    lockedSection: { justifyContent: 'center', gap: 6, opacity: 1 },
    wrap: { flexWrap: 'wrap' },
    fullWidth: { flex: 0, width: '100%' },
    sectionLine: { flexDirection: 'row', alignItems: 'center' },
    sectionRow: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10 },
    sectionAllow: { minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 8 },
    measured: { paddingVertical: 6 },
    codeBox: { flexGrow: 0, maxHeight: '30%', paddingHorizontal: 14, paddingBottom: 8 },
    sectionAll: { minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingHorizontal: 12 },
    // The same text style as the section headings on Home.
    section: { maxHeight: 52, flexShrink: 1, color: c.text, fontSize: 18, fontWeight: '600' },
    sectionCount: { fontSize: 13, color: c.muted },
    lockedText: { paddingHorizontal: 14, fontSize: 13, color: c.text },
    allow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginHorizontal: 14, padding: 8, minHeight: TOUCH_TARGET, borderWidth: 1, borderColor: c.border, borderRadius: 8 },
    allowText: { fontSize: 13, color: c.text },
    counter: { maxHeight: 56, flexShrink: 1, fontSize: 13, color: c.muted },
    locked: { alignItems: 'center', padding: 32, gap: 8 },
    empty: { padding: 24, textAlign: 'center', color: c.muted },
    messages: { flexGrow: 0 },
    bar: { maxHeight: '40%', padding: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border },
    summary: { fontSize: 14, marginBottom: 8, color: c.success },
    timeLeft: { fontSize: 13, color: c.muted, marginBottom: 8 },
    error: { fontSize: 13, color: c.danger, marginBottom: 8 },
    move: { paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: TOUCH_TARGET, paddingVertical: 8, borderRadius: 8, backgroundColor: c.primary },
    moveText: { flexShrink: 1, textAlign: 'center', color: c.onPrimary, fontSize: 15 },
    off: { opacity: 0.5 },
  });
