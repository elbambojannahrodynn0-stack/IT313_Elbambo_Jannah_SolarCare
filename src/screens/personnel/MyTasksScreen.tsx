
import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import AssignedTasksScreen from './AssignedTasksScreen';
import DigitalChecklistScreen from './DigitalChecklistScreen';
import PhotoEvidenceScreen from './PhotoEvidenceScreen';
import TaskSubmissionScreen from './TaskSubmissionScreen';

import { MyTasksProvider } from './MyTasksContext';

type TaskSection = 'assigned' | 'checklist' | 'photos' | 'submission';

const SECTIONS: { key: TaskSection; label: string }[] = [
  { key: 'assigned', label: 'Assigned Tasks' },
  { key: 'checklist', label: 'Checklist' },
  { key: 'photos', label: 'Photo Evidence' },
  { key: 'submission', label: 'Submission' },
];

export default function MyTasksScreen() {
  const [activeSection, setActiveSection] =
    useState<TaskSection>('assigned');

  const renderSection = () => {
    switch (activeSection) {
      case 'assigned':
        return <AssignedTasksScreen />;

      case 'checklist':
        return <DigitalChecklistScreen />;

      case 'photos':
        return <PhotoEvidenceScreen />;

      case 'submission':
        return <TaskSubmissionScreen />;

      default:
        return <AssignedTasksScreen />;
    }
  };

  return (
    <MyTasksProvider>
      <View style={styles.container}>
        {/* FIXED PAGE HEADER */}
        <View style={styles.header}>
          <Text style={styles.title}>My Tasks</Text>
          <Text style={styles.subtitle}>
            Manage your assigned maintenance activities.
          </Text>
        </View>

        {/* FIXED HORIZONTAL NAVIGATION */}
        <View style={styles.navigationWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.navigation}
            contentContainerStyle={styles.navigationContent}
            keyboardShouldPersistTaps="handled"
          >
            {SECTIONS.map((section) => {
              const isActive = activeSection === section.key;

              return (
                <TouchableOpacity
                  key={section.key}
                  style={[
                    styles.tabButton,
                    isActive && styles.activeTabButton,
                  ]}
                  onPress={() => setActiveSection(section.key)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.tabText,
                      isActive && styles.activeTabText,
                    ]}
                  >
                    {section.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* SCROLLABLE SECTION CONTENT */}
        <View
          style={styles.screenContainer}
          key={activeSection}
        >
          {renderSection()}
        </View>
      </View>
    </MyTasksProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 10,
    backgroundColor: '#F8FAFC',
    zIndex: 2,
    elevation: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 5,
  },
  navigationWrapper: {
    height: 48,
    backgroundColor: '#F8FAFC',
    zIndex: 2,
    elevation: 2,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  navigation: {
    flex: 1,
  },
  navigationContent: {
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  tabButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: '#E2E8F0',
  },
  activeTabButton: {
    backgroundColor: '#166534',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  activeTabText: {
    color: '#FFFFFF',
  },
  screenContainer: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#F8FAFC',
  },
});
