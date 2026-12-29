
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../../services/supabase';

type DashboardCounts = {
  totalTasks: number;
  pendingTasks: number;
  completedTasks: number;
  reportedIssues: number;
};

type StatCardProps = {
  title: string;
  value: number;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  backgroundColor: string;
};

const initialCounts: DashboardCounts = {
  totalTasks: 0,
  pendingTasks: 0,
  completedTasks: 0,
  reportedIssues: 0,
};

function StatCard({
  title,
  value,
  description,
  icon,
  color,
  backgroundColor,
}: StatCardProps) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statTopRow}>
        <View style={[styles.statIcon, { backgroundColor }]}>
          <Ionicons name={icon} size={21} color={color} />
        </View>
        <View style={styles.statValueContainer}>
          <Text style={[styles.statValue, { color }]}>{value}</Text>
        </View>
      </View>

      <Text style={styles.statTitle}>{title}</Text>
      <Text style={styles.statDescription}>{description}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const [counts, setCounts] = useState<DashboardCounts>(initialCounts);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setError('');

      const [
        totalResult,
        pendingResult,
        completedResult,
        issuesResult,
      ] = await Promise.all([
        supabase
          .from('maintenance_tasks')
          .select('*', { count: 'exact', head: true }),

        supabase
          .from('maintenance_tasks')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'pending'),

        supabase
          .from('maintenance_tasks')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'completed'),

        supabase
          .from('maintenance_issues')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'reported'),
      ]);

      const queryError =
        totalResult.error ||
        pendingResult.error ||
        completedResult.error ||
        issuesResult.error;

      if (queryError) throw queryError;

      setCounts({
        totalTasks: totalResult.count ?? 0,
        pendingTasks: pendingResult.count ?? 0,
        completedTasks: completedResult.count ?? 0,
        reportedIssues: issuesResult.count ?? 0,
      });
    } catch (err: unknown) {
      console.error('ENGINEER DASHBOARD ERROR:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load dashboard information.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard])
  );

  const handleRefresh = () => {
    if (refreshing) return;

    setRefreshing(true);
    void loadDashboard();
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#166534" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={['#166534']}
          tintColor="#166534"
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerTextContainer}>
          <Text style={styles.greeting}>WELCOME BACK</Text>
          <Text style={styles.title}>Site Engineer</Text>
          <Text style={styles.subtitle}>
            Here's your maintenance overview.
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Ionicons name="sunny" size={25} color="#FFFFFF" />
        </View>
      </View>

      {!!error && (
        <View style={styles.errorBox}>
          <View style={styles.errorHeader}>
            <Ionicons
              name="alert-circle-outline"
              size={21}
              color="#DC2626"
            />
            <Text style={styles.errorTitle}>
              Unable to Load Dashboard
            </Text>
          </View>

          <Text style={styles.errorText}>{error}</Text>

          <TouchableOpacity
            onPress={handleRefresh}
            style={styles.retryButton}
            disabled={refreshing}
          >
            <Text style={styles.retryText}>
              {refreshing ? 'Retrying...' : 'Try Again'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {!error && (
        <>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>
                Maintenance Overview
              </Text>
              <Text style={styles.sectionSubtitle}>
                Current system activity and task statistics
              </Text>
            </View>

            <View style={styles.sectionIcon}>
              <Ionicons
                name="stats-chart-outline"
                size={20}
                color="#166534"
              />
            </View>
          </View>

          <View style={styles.statsGrid}>
            <StatCard
              title="Total Tasks"
              value={counts.totalTasks}
              description="All maintenance tasks"
              icon="clipboard-outline"
              color="#166534"
              backgroundColor="#DCFCE7"
            />

            <StatCard
              title="Pending Tasks"
              value={counts.pendingTasks}
              description="Awaiting action"
              icon="time-outline"
              color="#D97706"
              backgroundColor="#FEF3C7"
            />

            <StatCard
              title="Completed Tasks"
              value={counts.completedTasks}
              description="Successfully completed"
              icon="checkmark-circle-outline"
              color="#15803D"
              backgroundColor="#DCFCE7"
            />

            <StatCard
              title="Reported Issues"
              value={counts.reportedIssues}
              description="Awaiting attention"
              icon="alert-circle-outline"
              color="#DC2626"
              backgroundColor="#FEE2E2"
            />
          </View>

          <View style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="leaf-outline"
                  size={23}
                  color="#166534"
                />
              </View>

              <View style={styles.infoHeading}>
                <Text style={styles.infoTitle}>
                  SolarCare Maintenance
                </Text>
                <Text style={styles.infoSubtitle}>
                  Maintenance Management System
                </Text>
              </View>
            </View>

            <Text style={styles.infoDescription}>
              Monitor preventive maintenance activities,
              assigned tasks, submitted checklists, and
              reported maintenance issues in one place.
            </Text>

            <View style={styles.infoDivider} />

            <View style={styles.infoFooter}>
              <Ionicons
                name="shield-checkmark-outline"
                size={17}
                color="#166534"
              />
              <Text style={styles.infoFooterText}>
                Keep maintenance activities on track.
              </Text>
            </View>
          </View>
        </>
      )}

      <Text style={styles.footer}>
        SolarCare Maintenance Management System
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 35,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    marginTop: 12,
    color: '#64748B',
    fontSize: 13,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },
  headerTextContainer: {
    flex: 1,
  },
  greeting: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#94A3B8',
    marginBottom: 5,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 6,
  },
  headerIcon: {
    width: 49,
    height: 49,
    borderRadius: 15,
    backgroundColor: '#166534',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 5,
  },
  sectionIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  statCard: {
    width: '48.3%',
    minHeight: 137,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 14,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.025,
    shadowRadius: 5,
    elevation: 1,
  },
  statTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValueContainer: {
    alignItems: 'flex-end',
  },
  statValue: {
    fontSize: 25,
    fontWeight: '800',
  },
  statTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginTop: 12,
  },
  statDescription: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 17,
    marginTop: 23,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  infoIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  infoHeading: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#166534',
  },
  infoSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  infoDescription: {
    fontSize: 12,
    lineHeight: 19,
    color: '#64748B',
  },
  infoDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  infoFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  infoFooterText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#166534',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 16,
    marginBottom: 20,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  errorTitle: {
    color: '#991B1B',
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 12,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingVertical: 5,
  },
  retryText: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '700',
  },
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 26,
  },
});
