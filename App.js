import 'react-native-gesture-handler';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  SafeAreaProvider,
  SafeAreaView as SafeAreaContextView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';

import { initDb } from './src/db';
import { getCurrentUser } from './src/services/auth';
import { subscribeRealtime } from './src/services/sync';
import { confirmAction } from './src/services/platform';
import { AppProvider, useApp } from './src/context/AppContext';
import { AntMessageHost, AntConfirmHost } from './src/components/antd';
import OnlineBadge from './src/components/OnlineBadge';

import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import NewBillScreen from './src/screens/NewBillScreen';
import BillHistoryScreen from './src/screens/BillHistoryScreen';
import BillDetailScreen from './src/screens/BillDetailScreen';
import CustomersScreen from './src/screens/CustomersScreen';
import ItemsScreen from './src/screens/ItemsScreen';
import StockEntryScreen from './src/screens/StockEntryScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const NAV_ITEMS = [
  { name: 'NewBill', label: 'POS Billing', tabLabel: 'POS', icon: 'storefront-outline' },
  { name: 'History', label: 'Order History', tabLabel: 'History', icon: 'receipt-outline' },
  { name: 'Home', label: 'Dashboard', tabLabel: 'Home', icon: 'grid-outline' },
  { name: 'Items', label: 'Products', tabLabel: 'Products', icon: 'cube-outline' },
  { name: 'StockEntry', label: 'Stock Entry', tabLabel: 'Stock', icon: 'layers-outline' },
  { name: 'Customers', label: 'Customers', tabLabel: 'Customers', icon: 'people-outline' },
  { name: 'Settings', label: 'Settings', tabLabel: 'Settings', icon: 'settings-outline' },
];

const SCREEN_MAP = {
  Home: HomeScreen,
  NewBill: NewBillScreen,
  History: BillHistoryScreen,
  BillDetail: BillDetailScreen,
  Customers: CustomersScreen,
  Items: ItemsScreen,
  StockEntry: StockEntryScreen,
  Settings: SettingsScreen,
};

const SCREEN_TITLES = {
  NewBill: 'POS Billing',
  History: 'Order History',
  Home: 'Dashboard',
  Items: 'Products',
  StockEntry: 'Stock Entry',
  Customers: 'Customers',
  Settings: 'Settings',
  BillDetail: 'Bill Detail',
};

function NarrowShell({ routeState, navigate, goBack }) {
  const { user, signOut, triggerRefresh, theme, themeId, setThemeId, THEMES } = useApp();
  const insets = useSafeAreaInsets();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSelectNav = (name) => {
    navigate(name);
    setDrawerOpen(false);
  };

  const handleSignOut = async () => {
    setDrawerOpen(false);
    const ok = await confirmAction('Sign Out', 'Are you sure you want to sign out?');
    if (ok) {
      await signOut();
    }
  };

  const handleRefresh = () => {
    setDrawerOpen(false);
    triggerRefresh();
  };

  const ActiveScreen = SCREEN_MAP[routeState.name] || NewBillScreen;
  const activeNavName = routeState.name === 'BillDetail' ? 'History' : routeState.name;
  const screenTitle = SCREEN_TITLES[routeState.name] || 'POS Billing';

  const displayName = user?.name || user?.email || 'Staff';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'V';
  const roleLabel = String(user?.role || 'staff').toUpperCase();

  return (
    <SafeAreaContextView
      edges={['top', 'left', 'right', 'bottom']}
      style={[styles.narrowRoot, { backgroundColor: theme.bg }]}
    >
      <View
        style={[
          styles.mobileHeader,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <Pressable
          accessibilityLabel="Open navigation menu"
          onPress={() => setDrawerOpen(true)}
          style={[
            styles.hamburgerBtn,
            {
              borderColor: theme.border,
              backgroundColor: theme.isDark ? theme.bg : '#ffffff',
            },
          ]}
        >
          <Ionicons name="menu-outline" size={20} color={theme.text} />
        </Pressable>

        <Image
          source={require('./assets/logo.png')}
          style={styles.mobileHeaderLogo}
          resizeMode="contain"
        />

        <Text
          style={[
            styles.mobileHeaderTitle,
            { color: theme.text, fontFamily: theme.brandFontFamily },
          ]}
          numberOfLines={1}
        >
          {screenTitle}
        </Text>

        <View style={styles.mobileHeaderBadge}>
          <OnlineBadge />
        </View>
      </View>

      <View style={[styles.mainContent, { backgroundColor: theme.bg }]}>
        <ActiveScreen
          navigation={{ navigate, goBack }}
          route={{ name: routeState.name, params: routeState.params || {} }}
        />
      </View>

      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <Pressable
            accessibilityLabel="Close navigation menu"
            style={styles.drawerBackdrop}
            onPress={() => setDrawerOpen(false)}
          />
          <View
            style={[
              styles.drawerPanel,
              {
                backgroundColor: theme.isDark ? theme.surface : '#f8f9fa',
                borderRightColor: theme.border,
                paddingTop: Math.max(12, insets.top),
                paddingBottom: Math.max(12, insets.bottom),
              },
            ]}
          >
            <ScrollView
              style={styles.drawerScroll}
              contentContainerStyle={styles.drawerScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.drawerHeader}>
                <View style={styles.brandRow}>
                  <Image
                    source={require('./assets/logo.png')}
                    style={{ width: 32, height: 32, borderRadius: 8 }}
                    resizeMode="contain"
                  />
                  <Text
                    style={[
                      styles.brandText,
                      { color: theme.text, fontFamily: theme.brandFontFamily },
                    ]}
                  >
                    Veha
                  </Text>
                </View>
              </View>

              <View style={styles.navList}>
                {NAV_ITEMS.map((item) => {
                  const active = activeNavName === item.name;
                  return (
                    <Pressable
                      key={item.name}
                      accessibilityLabel={item.label}
                      style={[
                        styles.navItem,
                        active && { backgroundColor: theme.primary },
                      ]}
                      onPress={() => handleSelectNav(item.name)}
                    >
                      <Ionicons
                        name={item.icon}
                        size={18}
                        color={active ? '#ffffff' : theme.muted}
                      />
                      <Text
                        style={[
                          styles.navLabel,
                          { color: active ? '#ffffff' : theme.muted, fontFamily: theme.fontFamily },
                          active && styles.navLabelActive,
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.sidebarFooter}>
              <View
                style={[
                  styles.themeCard,
                  {
                    backgroundColor: theme.isDark ? theme.bg : '#ffffff',
                    borderColor: theme.border,
                  },
                ]}
              >
                <Text style={[styles.themeLabel, { color: theme.muted, fontFamily: theme.fontFamily }]}>
                  Theme
                </Text>
                <View style={styles.themeDots}>
                  {Object.keys(THEMES).map((id) => {
                    const t = THEMES[id];
                    const selected = themeId === id;
                    return (
                      <Pressable
                        key={id}
                        accessibilityLabel={`Switch to ${t.name || t.label} theme`}
                        onPress={() => setThemeId(id)}
                        style={[
                          styles.themeDotRing,
                          {
                            borderColor: selected ? theme.primary : 'transparent',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.themeDot,
                            {
                              backgroundColor: t.primary,
                              borderColor: 'rgba(0,0,0,0.08)',
                            },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View
                style={[
                  styles.userCard,
                  {
                    backgroundColor: theme.isDark ? theme.bg : '#ffffff',
                    borderColor: theme.border,
                  },
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
                  <Text style={styles.avatarText}>{initial}</Text>
                </View>
                <View style={styles.userMeta}>
                  <Text
                    style={[styles.userName, { color: theme.text, fontFamily: theme.fontFamily }]}
                    numberOfLines={1}
                  >
                    {displayName}
                  </Text>
                  <Text
                    style={[styles.roleText, { color: theme.muted, fontFamily: theme.fontFamily }]}
                    numberOfLines={1}
                  >
                    {roleLabel}
                  </Text>
                </View>
                <View style={styles.userActions}>
                  <Pressable
                    accessibilityLabel="Sign Out"
                    style={[
                      styles.iconActionBtn,
                      {
                        backgroundColor: theme.isDark ? theme.surface : '#f8f9fa',
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={handleSignOut}
                  >
                    <Ionicons name="swap-horizontal-outline" size={14} color={theme.text} />
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Refresh"
                    style={[
                      styles.iconActionBtn,
                      {
                        backgroundColor: theme.isDark ? theme.surface : '#f8f9fa',
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={handleRefresh}
                  >
                    <Ionicons name="refresh-outline" size={14} color={theme.text} />
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaContextView>
  );
}

function WideShell({ routeState, navigate, goBack }) {
  const { user, signOut, triggerRefresh, theme, themeId, setThemeId, THEMES } = useApp();
  const [collapsed, setCollapsed] = useState(false);

  const handleSignOut = async () => {
    const ok = await confirmAction('Sign Out', 'Are you sure you want to sign out?');
    if (ok) {
      await signOut();
    }
  };

  const ActiveScreen = SCREEN_MAP[routeState.name] || NewBillScreen;
  const activeNavName = routeState.name === 'BillDetail' ? 'History' : routeState.name;

  const displayName = user?.name || user?.email || 'Staff';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'V';
  const roleLabel = String(user?.role || 'staff').toUpperCase();

  return (
    <SafeAreaView style={[styles.wideRoot, { backgroundColor: theme.bg }]}>
      <View
        style={[
          styles.sidebar,
          {
            width: collapsed ? 64 : 220,
            paddingHorizontal: collapsed ? 8 : 12,
            backgroundColor: theme.isDark ? theme.surface : '#f8f9fa',
            borderRightColor: theme.border,
          },
        ]}
      >
        <View style={styles.sidebarTop}>
          <View
            style={[
              styles.sidebarHeader,
              collapsed && styles.sidebarHeaderCollapsed,
            ]}
          >
            <View style={styles.brandRow}>
              <Image
                source={require('./assets/logo.png')}
                style={{ width: 32, height: 32, borderRadius: 8 }}
                resizeMode="contain"
              />
              {!collapsed && (
                <Text
                  style={[
                    styles.brandText,
                    { color: theme.text, fontFamily: theme.brandFontFamily },
                  ]}
                >
                  Veha
                </Text>
              )}
            </View>
            <Pressable
              accessibilityLabel={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onPress={() => setCollapsed((prev) => !prev)}
              style={[
                styles.collapseBtn,
                {
                  borderColor: theme.border,
                  backgroundColor: theme.isDark ? theme.bg : '#ffffff',
                },
              ]}
            >
              <Ionicons name="menu-outline" size={18} color={theme.text} />
            </Pressable>
          </View>

          <View style={styles.navList}>
            {NAV_ITEMS.map((item) => {
              const active = activeNavName === item.name;
              return (
                <Pressable
                  key={item.name}
                  accessibilityLabel={item.label}
                  style={[
                    styles.navItem,
                    collapsed && styles.navItemCollapsed,
                    active && { backgroundColor: theme.primary },
                  ]}
                  onPress={() => navigate(item.name)}
                >
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={active ? '#ffffff' : theme.muted}
                  />
                  {!collapsed && (
                    <Text
                      style={[
                        styles.navLabel,
                        { color: active ? '#ffffff' : theme.muted, fontFamily: theme.fontFamily },
                        active && styles.navLabelActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.sidebarFooter}>
          <View
            style={[
              styles.themeCard,
              collapsed && styles.themeCardCollapsed,
              {
                backgroundColor: theme.isDark ? theme.bg : '#ffffff',
                borderColor: theme.border,
              },
            ]}
          >
            {!collapsed && (
              <Text style={[styles.themeLabel, { color: theme.muted, fontFamily: theme.fontFamily }]}>
                Theme
              </Text>
            )}
            <View
              style={[
                styles.themeDots,
                collapsed && styles.themeDotsCollapsed,
              ]}
            >
              {Object.keys(THEMES).map((id) => {
                const t = THEMES[id];
                const selected = themeId === id;
                return (
                  <Pressable
                    key={id}
                    accessibilityLabel={`Switch to ${t.name || t.label} theme`}
                    onPress={() => setThemeId(id)}
                    style={[
                      styles.themeDotRing,
                      {
                        borderColor: selected ? theme.primary : 'transparent',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.themeDot,
                        {
                          backgroundColor: t.primary,
                          borderColor: 'rgba(0,0,0,0.08)',
                        },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View
            style={[
              styles.userCard,
              collapsed && styles.userCardCollapsed,
              {
                backgroundColor: theme.isDark ? theme.bg : '#ffffff',
                borderColor: theme.border,
              },
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            {!collapsed && (
              <View style={styles.userMeta}>
                <Text
                  style={[styles.userName, { color: theme.text, fontFamily: theme.fontFamily }]}
                  numberOfLines={1}
                >
                  {displayName}
                </Text>
                <Text
                  style={[styles.roleText, { color: theme.muted, fontFamily: theme.fontFamily }]}
                  numberOfLines={1}
                >
                  {roleLabel}
                </Text>
              </View>
            )}
            <View
              style={[
                styles.userActions,
                collapsed && styles.userActionsCollapsed,
              ]}
            >
              <Pressable
                accessibilityLabel="Sign Out"
                style={[
                  styles.iconActionBtn,
                  {
                    backgroundColor: theme.isDark ? theme.surface : '#f8f9fa',
                    borderColor: theme.border,
                  },
                ]}
                onPress={handleSignOut}
              >
                <Ionicons name="swap-horizontal-outline" size={14} color={theme.text} />
              </Pressable>
              <Pressable
                accessibilityLabel="Refresh"
                style={[
                  styles.iconActionBtn,
                  {
                    backgroundColor: theme.isDark ? theme.surface : '#f8f9fa',
                    borderColor: theme.border,
                  },
                ]}
                onPress={triggerRefresh}
              >
                <Ionicons name="refresh-outline" size={14} color={theme.text} />
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      <View style={[styles.mainContent, { backgroundColor: theme.bg }]}>
        <ActiveScreen
          navigation={{ navigate, goBack }}
          route={{ name: routeState.name, params: routeState.params || {} }}
        />
      </View>
    </SafeAreaView>
  );
}

function AppContent() {
  const { user, setUser, triggerRefresh, theme } = useApp();
  const { width } = useWindowDimensions();
  const [ready, setReady] = useState(false);
  const [routeState, setRouteState] = useState({ name: 'NewBill', params: {}, prev: null });

  const navigate = useCallback((name, params = {}) => {
    if (!SCREEN_MAP[name]) return;
    const isTopLevel = NAV_ITEMS.some((item) => item.name === name);
    setRouteState((current) => ({
      name,
      params,
      prev: isTopLevel ? null : current,
    }));
  }, []);

  const goBack = useCallback(() => {
    setRouteState((current) => {
      if (current.prev) {
        return current.prev;
      }
      return { name: 'History', params: {}, prev: null };
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    let unsub = null;

    (async () => {
      try {
        await initDb();
        const savedUser = await getCurrentUser();
        if (mounted && savedUser) {
          setUser(savedUser);
        }
      } finally {
        if (mounted) {
          setReady(true);
          unsub = subscribeRealtime(() => triggerRefresh());
        }
      }
    })();

    return () => {
      mounted = false;
      if (unsub) unsub();
    };
  }, [setUser, triggerRefresh]);

  if (!ready) {
    return (
      <View style={[styles.loadingWrap, { backgroundColor: theme.bg }]}>
        <View style={styles.brandRow}>
          <Image source={require('./assets/logo.png')} style={{ width: 32, height: 32, borderRadius: 8 }} resizeMode="contain" />
          <Text style={[styles.loadingText, { color: theme.text }]}>Loading VEHA...</Text>
        </View>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {width >= 768 ? (
        <WideShell routeState={routeState} navigate={navigate} goBack={goBack} />
      ) : (
        <NarrowShell routeState={routeState} navigate={navigate} goBack={goBack} />
      )}
    </>
  );
}

const FONT_LINK_ID = 'veha-google-fonts';
const FONT_STYLE_ID = 'veha-font-override';
const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Poppins:wght@500;600;700&display=swap';

export default function App() {
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      if (!document.getElementById(FONT_LINK_ID)) {
        const link = document.createElement('link');
        link.id = FONT_LINK_ID;
        link.rel = 'stylesheet';
        link.href = GOOGLE_FONTS_HREF;
        document.head.appendChild(link);
      }
      if (!document.getElementById(FONT_STYLE_ID)) {
        const style = document.createElement('style');
        style.id = FONT_STYLE_ID;
        style.textContent = `
html, body, input, textarea, select, button {
  font-family: "Plus Jakarta Sans", Poppins, -apple-system, BlinkMacSystemFont, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
div[dir="auto"]:not([style*="font-family"]) {
  font-family: "Plus Jakarta Sans", Poppins, -apple-system, BlinkMacSystemFont, sans-serif !important;
}
`.trim();
        document.head.appendChild(style);
      }
      if (document.body) {
        document.body.style.fontFamily =
          '"Plus Jakarta Sans", Poppins, -apple-system, BlinkMacSystemFont, sans-serif';
      }
    }
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <View style={styles.appRoot}>
          <AppContent />
          <AntConfirmHost />
          <AntMessageHost />
        </View>
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appRoot: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '600',
  },
  narrowRoot: {
    flex: 1,
  },
  mobileHeader: {
    height: 52,
    borderBottomWidth: 1,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  hamburgerBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  mobileHeaderLogo: {
    width: 28,
    height: 28,
    borderRadius: 7,
    flexShrink: 0,
  },
  mobileHeaderTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    fontWeight: '700',
  },
  mobileHeaderBadge: {
    marginRight: -8,
    flexShrink: 0,
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    position: 'relative',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  drawerPanel: {
    width: 260,
    maxWidth: '82%',
    height: '100%',
    padding: 12,
    borderRightWidth: 1,
    justifyContent: 'space-between',
  },
  drawerScroll: {
    flex: 1,
  },
  drawerScrollContent: {
    paddingBottom: 8,
  },
  drawerHeader: {
    paddingHorizontal: 2,
    marginBottom: 16,
  },
  wideRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 220,
    flexShrink: 0,
    borderRightWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    justifyContent: 'space-between',
  },
  sidebarTop: {
    flex: 1,
    minHeight: 0,
  },
  sidebarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
    marginBottom: 16,
  },
  sidebarHeaderCollapsed: {
    flexDirection: 'column',
    gap: 10,
    paddingHorizontal: 0,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    flexShrink: 1,
  },
  brandText: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  collapseBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  navList: {
    gap: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  navItemCollapsed: {
    justifyContent: 'center',
    paddingHorizontal: 0,
  },
  navLabel: {
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
    minWidth: 0,
  },
  navLabelActive: {
    fontWeight: '600',
  },
  sidebarFooter: {
    gap: 8,
    paddingTop: 10,
  },
  themeCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  themeCardCollapsed: {
    flexDirection: 'column',
    padding: 6,
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
  themeDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  themeDotsCollapsed: {
    flexDirection: 'column',
    gap: 4,
  },
  themeDotRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
  },
  userCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userCardCollapsed: {
    flexDirection: 'column',
    padding: 6,
    gap: 6,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
  userMeta: {
    flex: 1,
    minWidth: 0,
  },
  userName: {
    fontSize: 13,
    fontWeight: '500',
  },
  roleText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginTop: 1,
  },
  userActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  userActionsCollapsed: {
    flexDirection: 'column',
    gap: 4,
  },
  iconActionBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainContent: {
    flex: 1,
    minWidth: 0,
  },
});
