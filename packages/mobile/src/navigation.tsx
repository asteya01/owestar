import React from 'react';
import { Platform, View } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { dark, light } from '@owestar/core';
import { useTheme, FONT } from './theme';
import { Icon } from './components/Icon';
import { Home } from './screens/Home';
import { NewGroup } from './screens/Groups';
import { GroupDetail } from './screens/GroupDetail';
import { AddExpense } from './screens/AddExpense';
import { Owe } from './screens/Owe';
import { Insights } from './screens/Insights';
import { PipChat } from './screens/PipChat';
import { Settings } from './screens/Settings';
import { Permissions } from './screens/Permissions';
import { Paywall } from './screens/Paywall';
import { tap } from './native/haptics';

const Tab = createBottomTabNavigator(), Stack = createNativeStackNavigator();
function Tabs() {
  const { p } = useTheme();
  return <Tab.Navigator screenListeners={{ tabPress: () => tap() }} screenOptions={{ headerShown: false, tabBarActiveTintColor: p.accent, tabBarInactiveTintColor: p.text3,
    tabBarStyle: { backgroundColor: p.card, borderTopColor: p.line, height: Platform.OS === 'ios' ? 88 : 66, paddingTop: 6 }, tabBarLabelStyle: { fontFamily: FONT.medium, fontSize: 11 } }}>
    <Tab.Screen name="Home" component={Home} options={{ tabBarIcon: ({ color }) => <Icon name="home" color={color} /> }} />
    <Tab.Screen name="Owe" component={Owe} options={{ title: 'Owe & pay', tabBarIcon: ({ color }) => <Icon name="swap" color={color} /> }} />
    <Tab.Screen name="Add" component={AddExpense} options={{ title: 'Add', tabBarIcon: ({ color }) => <Icon name="plus" color={color} /> }} />
    <Tab.Screen name="Insights" component={Insights} options={{ tabBarIcon: ({ color }) => <Icon name="chart" color={color} /> }} />
    <Tab.Screen name="Pip" component={PipChat} options={{ tabBarIcon: ({ color }) => <Icon name="chat" color={color} /> }} />
    <Tab.Screen name="Settings" component={Settings} options={{ tabBarIcon: ({ color }) => <Icon name="settings" color={color} /> }} />
  </Tab.Navigator>;
}
export function Root() {
  const { p, isDark } = useTheme();
  const base = isDark ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background: p.bg, card: p.card, text: p.text, border: p.line, primary: p.accent } };
  const head = { headerStyle: { backgroundColor: p.bg }, headerTitleStyle: { fontFamily: FONT.bold, color: p.text }, headerTintColor: p.accent, headerShadowVisible: false, headerBackButtonDisplayMode: 'minimal' as const };
  return <NavigationContainer theme={theme}>
    <Stack.Navigator screenOptions={{ ...head, animation: 'slide_from_right' }}>
      <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
      <Stack.Screen name="NewGroup" component={NewGroup} options={{ title: '', presentation: 'modal' }} />
      <Stack.Screen name="Group" component={GroupDetail} options={{ title: '' }} />
      <Stack.Screen name="Permissions" component={Permissions} options={{ title: '' }} />
      <Stack.Screen name="Paywall" component={Paywall} options={{ title: '', presentation: 'modal' }} />
    </Stack.Navigator>
  </NavigationContainer>;
}
