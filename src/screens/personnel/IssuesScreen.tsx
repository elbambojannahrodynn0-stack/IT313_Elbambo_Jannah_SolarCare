
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import IssueReportingScreen from './IssueReportingScreen';
import MyReportedIssuesScreen from './MyReportedIssuesScreen';

type IssueSection = 'report' | 'history';

export default function IssuesScreen() {
  const [activeSection, setActiveSection] =
    useState<IssueSection>('report');

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Issues</Text>
        <Text style={styles.subtitle}>
          Report maintenance problems and track their progress.
        </Text>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeSection === 'report' && styles.activeTab,
          ]}
          onPress={() => setActiveSection('report')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              activeSection === 'report' && styles.activeTabText,
            ]}
          >
            Report Issue
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabButton,
            activeSection === 'history' && styles.activeTab,
          ]}
          onPress={() => setActiveSection('history')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              activeSection === 'history' && styles.activeTabText,
            ]}
          >
            My Reports
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.screenContainer} key={activeSection}>
        {activeSection === 'report' ? (
          <IssueReportingScreen />
        ) : (
          <MyReportedIssuesScreen />
        )}
      </View>
    </View>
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
    paddingBottom: 12,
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
    lineHeight: 19,
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 18,
    marginBottom: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: '#166534',
  },
  tabText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
  },
  activeTabText: {
    color: '#FFFFFF',
  },
  screenContainer: {
    flex: 1,
  },
});
