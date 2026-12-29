
import React from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItem,
  DrawerItemList,
  type DrawerContentComponentProps,
} from '@react-navigation/drawer';

import { Ionicons } from '@expo/vector-icons';

import PersonnelDashboardScreen from '../screens/personnel/PersonnelDashboardScreen';
import MyTasksScreen from '../screens/personnel/MyTasksScreen';
import IssuesScreen from '../screens/personnel/IssuesScreen';

import { supabase } from '../services/supabase';
import type { PersonnelTabParamList } from './types';

const Drawer = createDrawerNavigator<PersonnelTabParamList>();

function PersonnelDrawerContent(
  props: DrawerContentComponentProps
) {
  const handleLogout = () => {
    Alert.alert(
      'Confirm Logout',
      'Are you sure you want to log out of SolarCare?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.auth.signOut();

            if (error) {
              Alert.alert('Logout Failed', error.message);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.drawerContainer}>
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={styles.drawerScroll}
      >
        <View style={styles.brandContainer}>
          <View style={styles.logoContainer}>
            <Ionicons
              name="sunny"
              size={30}
              color="#FFFFFF"
            />
          </View>

          <Text style={styles.brandName}>SolarCare</Text>

          <Text style={styles.brandSubtitle}>
            MAINTENANCE MANAGEMENT
          </Text>
        </View>

        <View style={styles.profileContainer}>
          <View style={styles.avatar}>
            <Ionicons
              name="person"
              size={24}
              color="#166534"
            />
          </View>

          <View style={styles.profileText}>
            <Text style={styles.profileName}>
              Utility Personnel
            </Text>
            <Text style={styles.profileRole}>
              Maintenance Staff
            </Text>
          </View>
        </View>

        <Text style={styles.menuLabel}>MAIN MENU</Text>

        <DrawerItemList {...props} />
      </DrawerContentScrollView>

      <View style={styles.drawerFooter}>
        <View style={styles.footerDivider} />

        <DrawerItem
          label="Logout"
          icon={({ color, size }) => (
            <Ionicons
              name="log-out-outline"
              size={size}
              color={color}
            />
          )}
          labelStyle={styles.logoutLabel}
          onPress={handleLogout}
        />

        <Text style={styles.versionText}>
          SolarCare Mobile Application
        </Text>
      </View>
    </View>
  );
}

export default function PersonnelTabNavigator() {
  return (
    <Drawer.Navigator
      drawerContent={(props) => (
        <PersonnelDrawerContent {...props} />
      )}
      screenOptions={{
        headerShown: true,
        headerTitleStyle: {
          fontSize: 17,
          fontWeight: '700',
          color: '#0F172A',
        },
        headerStyle: {
          backgroundColor: '#FFFFFF',
        },
        headerTintColor: '#166534',
        headerShadowVisible: false,

        drawerType: 'front',
        drawerPosition: 'left',
        drawerStyle: {
          width: 285,
          backgroundColor: '#FFFFFF',
        },
        overlayColor: 'rgba(15, 23, 42, 0.45)',

        drawerActiveTintColor: '#166534',
        drawerInactiveTintColor: '#64748B',
        drawerActiveBackgroundColor: '#DCFCE7',

        drawerLabelStyle: {
          fontSize: 14,
          fontWeight: '600',
          marginLeft: -12,
        },

        drawerItemStyle: {
          borderRadius: 10,
          marginHorizontal: 12,
          marginVertical: 3,
        },

        headerTitleAlign: 'left',
      }}
    >
      <Drawer.Screen
        name="Dashboard"
        component={PersonnelDashboardScreen}
        options={{
          title: 'Dashboard',
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="home-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Drawer.Screen
        name="MyTasks"
        component={MyTasksScreen}
        options={{
          title: 'My Tasks',
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="clipboard-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Drawer.Screen
        name="Issues"
        component={IssuesScreen}
        options={{
          title: 'Issues',
          drawerIcon: ({ color, size }) => (
            <Ionicons
              name="alert-circle-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Drawer.Navigator>
  );
}

const styles = StyleSheet.create({
  drawerContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  drawerScroll: {
    paddingBottom: 12,
  },
  brandContainer: {
    backgroundColor: '#166534',
    paddingHorizontal: 22,
    paddingTop: 45,
    paddingBottom: 26,
  },
  logoContainer: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: '800',
  },
  brandSubtitle: {
    color: '#DCFCE7',
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginTop: 5,
  },
  profileContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    marginBottom: 18,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileText: {
    marginLeft: 12,
  },
  profileName: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  profileRole: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 3,
  },
  menuLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  drawerFooter: {
    paddingBottom: 12,
  },
  footerDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 18,
  },
  logoutLabel: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '600',
  },
  versionText: {
    color: '#94A3B8',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 4,
  },
});
