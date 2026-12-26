import React, { useMemo } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Ionicons } from '@expo/vector-icons';
import { DirectionalIcon } from '@/ui/DirectionalIcon';
import type { Words } from '@/platforms/driver';
import type { AccountInfo } from '@/store/progressStore';
import { useApp } from '@/state/AppState';
import { cleanHandle, ltr } from '@/strings/direction';
import { useDirection, useTexts } from '@/strings';
import { PRIVACY_POLICY_NAME, PRIVACY_POLICY_URL } from '@/strings/names';
import { useTheme, type Colors } from '@/theme/theme';
import { TOUCH_TARGET } from '@/ui/layout';
import { SignInCodeBox } from '@/ui/SignInCodeBox';

type IconName = keyof typeof Ionicons.glyphMap;

type Props = {
  role: 'old' | 'new';
  title: string;
  words: Words;
  hint: string;
  account: AccountInfo | null;
  // handle: what the user typed, when the platform asks for a handle (handleInput).
  onSignIn: (handle?: string) => void;
  // The platform asks for the account's handle in a box above the sign-in button.
  handleInput?: boolean;
  // The box may be left empty.
  handleOptional?: boolean;
  // The signed-in button says this instead of Switch or Sign out (the old account holds no sign-in).
  changeLabel?: string;
  // The code a sign-in is waiting on. Shown in place of the Sign in button.
  code?: { role: 'old' | 'new'; code: string; showHint: boolean; seconds: number } | null;
  onCancel?: () => void;
  // The Switch button signs out instead (the platform cannot switch in place).
  signsOut?: boolean;
  onSwitch?: () => void;
  disabled?: boolean;
};

export function AccountCard({ role, title, words, hint, account, onSignIn, handleInput, handleOptional, changeLabel, code, onCancel, signsOut, onSwitch, disabled }: Props) {
  const { colors } = useTheme();
  const strings = useTexts();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { state, dispatch } = useApp();
  const handle = state.drafts[role];
  const rtl = useDirection() === 'rtl';
  const empty = handleInput && !handleOptional && handle.trim() === '';
  const signIn = () => !empty && onSignIn(handleInput ? handle : undefined);
  if (account) {
    return (
      <View style={styles.card}>
        {account.photoUrl ? (
          <Image source={{ uri: account.photoUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.fallback]}>
            <Text style={styles.text}>{Array.from(account.handle)[0]?.toUpperCase()}</Text>
          </View>
        )}
        <View style={styles.flex}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.hint}>{rtl ? ltr(account.handle) : account.handle}</Text>
        </View>
        <Pressable
          style={[styles.button, disabled && styles.off]}
          accessibilityRole="button"
          accessibilityLabel={strings.accountAction(changeLabel ?? (signsOut ? strings.signOut : strings.switchAccount), title)}
          accessibilityState={{ disabled: !!disabled }}
          disabled={disabled}
          onPress={onSwitch ?? (() => onSignIn())}
        >
          <DirectionalIcon name={changeLabel ? 'create-outline' : signsOut ? 'log-out-outline' : 'swap-horizontal'} size={18} color={colors.text} />
          <Text style={styles.buttonText}>{changeLabel ?? (signsOut ? strings.signOut : strings.switchAccount)}</Text>
        </Pressable>
      </View>
    );
  }
  if (code) {
    return (
      <View style={styles.card}>
        <SignInCodeBox title={title} code={code} onCancel={onCancel} />
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
        {handleInput && (
          <TextInput
            style={[styles.input, { textAlign: rtl ? 'right' : 'left' }]}
            value={handle}
            onChangeText={(value) => dispatch({ type: 'setDraft', field: role, value: cleanHandle(value) })}
            onSubmitEditing={signIn}
            editable={!disabled}
            placeholder={words.handlePlaceholder}
            placeholderTextColor={colors.muted}
            accessibilityLabel={words.handleLabel}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
          />
        )}
        <Pressable
          style={[styles.signIn, (disabled || empty) && styles.off]}
          accessibilityRole="button"
          accessibilityLabel={strings.signInFor(words.signIn, title)}
          accessibilityState={{ disabled: !!(disabled || empty) }}
          disabled={disabled || empty}
          onPress={signIn}
        >
          <DirectionalIcon name={words.signInIcon as IconName} size={18} color={colors.onPrimary} />
          <Text style={styles.signInText}>{words.signIn}</Text>
        </Pressable>
        {words.terms && (
          <View style={styles.agree}>
            {strings.agree.split(/(\{\w+\})/).map((part, i) => {
              const link = { '{terms}': words.terms, '{privacy}': { name: PRIVACY_POLICY_NAME, url: PRIVACY_POLICY_URL } }[part];
              if (link) return <Link key={part} label={link.name} url={link.url} style={styles.link} />;
              return part.trim() ? <Text key={i} style={styles.agreeText}>{part.trim()}</Text> : null;
            })}
          </View>
        )}
      </View>
    </View>
  );
}

function Link({ label, url, style }: { label: string; url: string; style: object }) {
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={label} onPress={() => void Linking.openURL(url)} style={{ minHeight: TOUCH_TARGET, justifyContent: 'center' }}>
      <Text style={style}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    card: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
    flex: { flex: 1 },
    text: { color: c.text },
    title: { fontSize: 15, fontWeight: '500', color: c.text },
    hint: { fontSize: 13, color: c.muted, marginTop: 2 },
    avatar: { width: 36, height: 36, borderRadius: 18 },
    fallback: { backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' },
    button: { maxWidth: '50%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 8, minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET, borderWidth: 1, borderColor: c.border, borderRadius: 8 },
    buttonText: { flexShrink: 1, fontSize: 13, color: c.text },
    signIn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, minHeight: TOUCH_TARGET, paddingVertical: 8, borderRadius: 8, backgroundColor: c.primary },
    signInText: { flexShrink: 1, color: c.onPrimary, fontSize: 15 },
    off: { opacity: 0.4 },
    input: { marginTop: 10, minHeight: TOUCH_TARGET, paddingHorizontal: 10, borderWidth: 1, borderColor: c.border, borderRadius: 8, fontSize: 15, color: c.text },
    agree: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 4, marginTop: 4 },
    agreeText: { fontSize: 12, color: c.muted },
    link: { fontSize: 12, color: c.text, textDecorationLine: 'underline' },
  });
