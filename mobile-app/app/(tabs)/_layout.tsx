import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MotiView } from 'moti';
import { COLORS, FONTS } from '../../src/theme';
import MiniPlayer from '../../src/components/MiniPlayer';

function TabIcon({ name, focused }: { name: keyof typeof Ionicons.glyphMap; focused: boolean }) {
  return (
    <MotiView animate={{ scale: focused ? 1.12 : 1, translateY: focused ? -2 : 0 }} transition={{ type: 'spring', stiffness: 320, damping: 16 }}>
      <Ionicons name={name} size={24} color={focused ? COLORS.forest : COLORS.muted} />
    </MotiView>
  );
}

export default function TabsLayout() {
  return (
    <View style={styles.flex}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.forest,
          tabBarInactiveTintColor: COLORS.muted,
          tabBarLabelStyle: { fontFamily: FONTS.medium, fontSize: 11 },
          tabBarStyle: {
            backgroundColor: COLORS.sand,
            borderTopColor: COLORS.sageLight,
            height: 64,
            paddingBottom: 8,
            paddingTop: 6,
          },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: 'Rhythm',
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'sunny' : 'sunny-outline'} focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="vitality"
          options={{
            title: 'Vitality',
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'pulse' : 'pulse-outline'} focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="herbs"
          options={{
            title: 'Herbs',
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'leaf' : 'leaf-outline'} focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="studio"
          options={{
            title: 'Studio',
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'headset' : 'headset-outline'} focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'You',
            tabBarIcon: ({ focused }) => <TabIcon name={focused ? 'person' : 'person-outline'} focused={focused} />,
          }}
        />
      </Tabs>
      {/* Persistent mini-player floats above the tab bar (hidden on non-tab routes). */}
      <MiniPlayer />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});
