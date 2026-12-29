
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

import DashboardScreen from '../screens/engineer/DashboardScreen';
import SchedulingScreen from '../screens/engineer/SchedulingScreen';
import AssignmentScreen from '../screens/engineer/AssignmentScreen';
import SubmissionReviewScreen from '../screens/engineer/SubmissionReviewScreen';
import IssueManagementScreen from '../screens/engineer/IssueManagementScreen';
import MaintenanceMonitoringScreen from '../screens/engineer/MaintenanceMonitoringScreen';

import { supabase } from '../services/supabase';
import type { EngineerTabParamList } from './types';

const Drawer = createDrawerNavigator<EngineerTabParamList>();

function EngineerDrawerContent(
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
        contentContainerStyle={styles.scrollContent}
      >
        {/* BRAND HEADER */}
        <View style={styles.brandHeader}>
          <View style={styles.logoContainer}>
            <Ionicons
              name="sunny"
              size={27}
              color="#FFFFFF"
            />
          </View>

          <Text style={styles.brandName}>SolarCare</Text>

          <Text style={styles.brandSubtitle}>
            MAINTENANCE MANAGEMENT
          </Text>
        </View>

        {/* USER PROFILE */}
        <View style={styles.profileContainer}>
          <View style={styles.profileIcon}>
            <Ionicons
              name="person"
              size={23}
              color="#166534"
            />
          </View>

          <View style={styles.profileTextContainer}>
            <Text style={styles.profileName}>
              Site Engineer
            </Text>

            <Text style={styles.profileRole}>
              Maintenance Supervisor
            </Text>
          </View>
        </View>

        {/* MENU */}
        <View style={styles.menuContainer}>
          <Text style={styles.menuLabel}>MAIN MENU</Text>

          <DrawerItemList {...props} />
        </View>
      </DrawerContentScrollView>

      {/* LOGOUT */}
      <View style={styles.logoutContainer}>
        <DrawerItem
          label="Logout"
          icon={({ size }) => (
            <Ionicons
              name="log-out-outline"
              size={size}
              color="#DC2626"
            />
          )}
          labelStyle={styles.logoutText}
          onPress={handleLogout}
          style={styles.logoutItem}
        />
      </View>

      <Text style={styles.footerText}>
        SolarCare Mobile Application
      </Text>
    </View>
  );
}

export default function EngineerTabNavigator() {
  return (
    <Drawer.Navigator
      drawerContent={(props) => (
        <EngineerDrawerContent {...props} />
      )}
      screenOptions={{
        headerShown: true,
        headerTitleAlign: 'left',
        headerTintColor: '#166534',
        headerTitleStyle: {
          fontSize: 17,
          fontWeight: '700',
          color: '#0F172A',
        },
        headerStyle: {
          backgroundColor: '#FFFFFF',
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: '#E2E8F0',
        },
        drawerPosition: 'left',
        drawerType: 'front',
        drawerStyle: {
          width: 285,
          backgroundColor: '#FFFFFF',
        },
        overlayColor: 'rgba(15, 23, 42, 0.40)',
        drawerActiveTintColor: '#166534',
        drawerInactiveTintColor: '#475569',
        drawerActiveBackgroundColor: '#DCFCE7',
        drawerItemStyle: {
          borderRadius: 10,
          marginHorizontal: 10,
          marginVertical: 3,
        },
        drawerLabelStyle: {
          fontSize: 13,
          fontWeight: '600',
          marginLeft: -12,
        },
      }}
    >
      <Drawer.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: 'Dashboard',
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Drawer.Screen
        name="Scheduling"
        component={SchedulingScreen}
        options={{
          title: 'Scheduling',
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'calendar' : 'calendar-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Drawer.Screen
        name="Assignments"
        component={AssignmentScreen}
        options={{
          title: 'Assignments',
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'clipboard' : 'clipboard-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Drawer.Screen
        name="Submissions"
        component={SubmissionReviewScreen}
        options={{
          title: 'Submissions',
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons
              name={
                focused
                  ? 'document-text'
                  : 'document-text-outline'
              }
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Drawer.Screen
        name="Issues"
        component={IssueManagementScreen}
        options={{
          title: 'Issues',
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons
              name={
                focused
                  ? 'alert-circle'
                  : 'alert-circle-outline'
              }
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Drawer.Screen
        name="Monitoring"
        component={MaintenanceMonitoringScreen}
        options={{
          title: 'Monitoring',
          drawerIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'analytics' : 'analytics-outline'}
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
  scrollContent: {
    paddingTop: 0,
    paddingBottom: 10,
  },
  brandHeader: {
    backgroundColor: '#166534',
    paddingHorizontal: 24,
    paddingTop: 34,
    paddingBottom: 20,
    minHeight: 172,
    justifyContent: 'center',
  },
  logoContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 3,
  },
  brandSubtitle: {
    color: '#DCFCE7',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  profileContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  profileIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  profileTextContainer: {
    flex: 1,
  },
  profileName: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '700',
  },
  profileRole: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 3,
  },
  menuContainer: {
    paddingTop: 15,
  },
  menuLabel: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginLeft: 23,
    marginBottom: 5,
  },
  logoutContainer: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 5,
  },
  logoutItem: {
    marginHorizontal: 10,
    borderRadius: 10,
  },
  logoutText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
    marginLeft: -12,
  },
  footerText: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 9,
    paddingBottom: 10,
  },
});
