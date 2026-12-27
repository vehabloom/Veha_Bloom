import React, { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { loginWithPassword, loginWithPin } from '../services/auth';
import { useApp } from '../context/AppContext';
import { Button, Input, Segmented, message } from '../components/antd';

const DEMO_ACCOUNTS = [
  { label: 'Owner', email: 'owner@veha', password: 'admin123', pin: '1234' },
  { label: 'Cashier', email: 'cashier@veha', password: 'cash123', pin: '2233' },
];

const BRAND_FEATURES = [
  { icon: 'flash-outline', label: 'Fast Billing' },
  { icon: 'layers-outline', label: 'Live Stock' },
  { icon: 'cloud-done-outline', label: 'Offline & Sync' },
];

const CARD_SHADOW =
  Platform.OS === 'web'
    ? { boxShadow: '0 10px 30px rgba(15, 23, 42, 0.08)' }
    : {
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 20,
        elevation: 4,
      };

export default function LoginScreen() {
  const { setUser, theme } = useApp();
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [mode, setMode] = useState('password'); // 'password' | 'pin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pinDigits, setPinDigits] = useState(['', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pinRefs = [useRef(null), useRef(null), useRef(null), useRef(null)];

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
  };

  const handlePasswordLogin = async () => {
    if (loading) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      const msg = 'Enter email and password';
      setError(msg);
      message.warning(msg);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const u = await loginWithPassword(trimmedEmail, password);
      setUser(u);
      message.success('Welcome, ' + u.name);
    } catch (e) {
      const errMsg = e?.message || 'Invalid credentials';
      setError(errMsg);
      message.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const submitPin = async (pinString) => {
    if (loading) return;
    if (pinString.length !== 4) {
      const msg = 'Enter 4-digit PIN';
      setError(msg);
      message.warning(msg);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const u = await loginWithPin(pinString);
      setUser(u);
      message.success('Welcome, ' + u.name);
    } catch (e) {
      const errMsg = e?.message || 'Invalid credentials';
      setError(errMsg);
      message.error(errMsg);
      setPinDigits(['', '', '', '']);
      setTimeout(() => pinRefs[0].current?.focus(), 50);
    } finally {
      setLoading(false);
    }
  };

  const handlePinChange = (index, rawText) => {
    setError('');
    const digitsOnly = String(rawText || '').replace(/\D/g, '');

    if (digitsOnly.length > 1) {
      const next = ['', '', '', ''];
      for (let i = 0; i < 4; i += 1) {
        next[i] = digitsOnly[i] || '';
      }
      setPinDigits(next);
      const joined = next.join('');
      if (joined.length === 4) {
        submitPin(joined);
      } else {
        const focusIdx = Math.min(digitsOnly.length, 3);
        pinRefs[focusIdx].current?.focus();
      }
      return;
    }

    const next = [...pinDigits];
    next[index] = digitsOnly;
    setPinDigits(next);

    if (digitsOnly && index < 3) {
      pinRefs[index + 1].current?.focus();
    }

    const joined = next.join('');
    if (digitsOnly && joined.length === 4 && next.every((d) => d.length === 1)) {
      submitPin(joined);
    }
  };

  const handlePinKeyPress = (index, e) => {
    if (e.nativeEvent.key === 'Backspace' && !pinDigits[index] && index > 0) {
      const next = [...pinDigits];
      next[index - 1] = '';
      setPinDigits(next);
      pinRefs[index - 1].current?.focus();
    }
  };

  const fillDemo = (acct) => {
    setError('');
    if (mode === 'password') {
      setEmail(acct.email);
      setPassword(acct.password);
    } else {
      setPinDigits(acct.pin.split(''));
      submitPin(acct.pin);
    }
  };

  const renderFormContent = () => (
    <View style={styles.formPanelInner}>
      {!isWide ? (
        <View style={styles.narrowHeader}>
          <View
            style={[
              styles.narrowLogoWrap,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <Image
              source={require('../../assets/logo.png')}
              style={styles.narrowLogo}
              resizeMode="contain"
            />
          </View>
          <View style={styles.narrowTitleWrap}>
            <Text
              style={[
                styles.narrowBrandTitle,
                { color: theme.text, fontFamily: theme.brandFontFamily },
              ]}
            >
              Veha
            </Text>
            <Text style={[styles.narrowBrandSub, { color: theme.muted }]}>
              Nursery &amp; Fancy POS
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.formHeader}>
        <Text
          style={[
            styles.welcomeTitle,
            { color: theme.text, fontFamily: theme.brandFontFamily },
          ]}
        >
          Sign In
        </Text>
      </View>

      <Segmented
        block
        value={mode}
        onChange={switchMode}
        options={[
          { label: 'Password', value: 'password' },
          { label: 'PIN', value: 'pin' },
        ]}
        style={styles.segmented}
      />

      {error ? (
        <View style={styles.errorBox}>
          <Ionicons name="close-circle" size={16} color="#b91c1c" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {mode === 'password' ? (
        <View style={styles.form}>
          <Input
            label="Email"
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              if (error) setError('');
            }}
            placeholder="owner@veha"
            prefix={<Ionicons name="mail-outline" size={16} color={theme.muted} />}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="next"
          />

          <Input
            label="Password"
            value={password}
            onChangeText={(t) => {
              setPassword(t);
              if (error) setError('');
            }}
            placeholder="Password"
            prefix={<Ionicons name="lock-closed-outline" size={16} color={theme.muted} />}
            suffix={
              <Pressable
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={8}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={theme.muted}
                />
              </Pressable>
            }
            secureTextEntry={!showPassword}
            returnKeyType="done"
            onSubmitEditing={handlePasswordLogin}
          />

          <Button
            type="primary"
            size="large"
            loading={loading}
            onPress={handlePasswordLogin}
            style={styles.primaryBtn}
          >
            Sign In
          </Button>
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.pinPromptRow}>
            <Ionicons name="keypad-outline" size={15} color={theme.muted} />
            <Text style={[styles.pinPrompt, { color: theme.muted }]}>
              Enter 4-digit PIN
            </Text>
          </View>

          <View style={styles.pinRow}>
            {pinDigits.map((digit, idx) => (
              <Input
                key={idx}
                ref={pinRefs[idx]}
                style={styles.pinBoxWrapper}
                containerStyle={styles.pinBoxContainer}
                inputStyle={[styles.pinBoxInput, { color: theme.text }]}
                value={digit}
                onChangeText={(t) => handlePinChange(idx, t)}
                onKeyPress={(e) => handlePinKeyPress(idx, e)}
                keyboardType="number-pad"
                maxLength={idx === 0 ? 4 : 1}
                secureTextEntry
                textAlign="center"
                selectTextOnFocus
              />
            ))}
          </View>

          <Button
            type="primary"
            size="large"
            loading={loading}
            onPress={() => submitPin(pinDigits.join(''))}
            style={styles.primaryBtn}
          >
            Sign In
          </Button>
        </View>
      )}

      <View style={[styles.demoFooter, { borderTopColor: theme.border }]}>
        <Text style={[styles.demoTitle, { color: theme.muted }]}>
          Demo Accounts
        </Text>
        <View style={styles.demoRow}>
          {DEMO_ACCOUNTS.map((acct) => (
            <Pressable
              key={acct.email}
              onPress={() => fillDemo(acct)}
              style={({ pressed }) => [
                styles.demoChip,
                {
                  backgroundColor: pressed ? theme.primaryLight : theme.bg,
                  borderColor: theme.border,
                },
              ]}
            >
              <Text style={[styles.demoChipText, { color: theme.text }]}>
                {acct.label} <Text style={{ color: theme.muted }}>•</Text>{' '}
                <Text style={{ color: theme.primary }}>{acct.pin}</Text>
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {isWide ? (
            <View
              style={[
                styles.splitCard,
                CARD_SHADOW,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                },
              ]}
            >
              <View style={[styles.brandPanel, { backgroundColor: theme.primary }]}>
                <View>
                  <View style={styles.brandLogoBox}>
                    <Image
                      source={require('../../assets/logo.png')}
                      style={styles.brandLogo}
                      resizeMode="contain"
                    />
                  </View>
                  <Text
                    style={[
                      styles.brandTitle,
                      { fontFamily: theme.brandFontFamily },
                    ]}
                  >
                    Veha
                  </Text>
                  <Text style={styles.brandSubtitle}>Nursery &amp; Fancy POS</Text>
                </View>

                <View style={styles.featureList}>
                  {BRAND_FEATURES.map((item) => (
                    <View key={item.label} style={styles.featureRow}>
                      <View style={styles.featureIconWrap}>
                        <Ionicons name={item.icon} size={18} color="#ffffff" />
                      </View>
                      <Text style={styles.featureText}>{item.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View
                style={[
                  styles.formPanel,
                  { backgroundColor: theme.surface },
                ]}
              >
                {renderFormContent()}
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.narrowCard,
                CARD_SHADOW,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.surface,
                },
              ]}
            >
              {renderFormContent()}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  splitCard: {
    flexDirection: 'row',
    maxWidth: 820,
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  brandPanel: {
    width: 320,
    flexShrink: 0,
    padding: 32,
    justifyContent: 'space-between',
    gap: 32,
  },
  brandLogoBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    flexShrink: 0,
  },
  brandLogo: {
    width: 42,
    height: 42,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    marginTop: 18,
    letterSpacing: 0.4,
  },
  brandSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 4,
  },
  featureList: {
    gap: 14,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  featureText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#ffffff',
    flex: 1,
    minWidth: 0,
  },
  formPanel: {
    flex: 1,
    minWidth: 0,
    padding: 32,
    justifyContent: 'center',
  },
  narrowCard: {
    maxWidth: 420,
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 24,
    overflow: 'hidden',
  },
  formPanelInner: {
    width: '100%',
  },
  narrowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  narrowLogoWrap: {
    width: 46,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 5,
    flexShrink: 0,
  },
  narrowLogo: {
    width: 34,
    height: 34,
  },
  narrowTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  narrowBrandTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  narrowBrandSub: {
    fontSize: 12,
    marginTop: 1,
  },
  formHeader: {
    marginBottom: 18,
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  welcomeSubtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  segmented: {
    marginBottom: 16,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
  form: {
    gap: 14,
  },
  pinPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 2,
  },
  pinPrompt: {
    fontSize: 13,
    textAlign: 'center',
  },
  pinRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginVertical: 4,
  },
  pinBoxWrapper: {
    width: 48,
  },
  pinBoxContainer: {
    height: 54,
    borderRadius: 8,
    paddingHorizontal: 0,
    justifyContent: 'center',
  },
  pinBoxInput: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 0,
  },
  primaryBtn: {
    width: '100%',
    marginTop: 4,
  },
  demoFooter: {
    marginTop: 22,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  demoTitle: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  demoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  demoChip: {
    flex: 1,
    minWidth: 120,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  demoChipText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
