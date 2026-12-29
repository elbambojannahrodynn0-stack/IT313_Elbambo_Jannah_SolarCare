
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../../services/supabase';
import type { TaskStatus } from '../../types/database';

type Task = {
  id: string;
  area: string;
  activity: string;
  status: TaskStatus;
};

type AreaSummary = {
  area: string;
  total: number;
  pending: number;
  inProgress: number;
  submitted: number;
  completed: number;
};

const STATUS_CONFIG = [
  {
    key: 'pending',
    label: 'Pending',
    color: '#DC2626',
    background: '#FEE2E2',
    icon: 'time-outline' as const,
  },
  {
    key: 'inProgress',
    label: 'In Progress',
    color: '#D97706',
    background: '#FEF3C7',
    icon: 'sync-outline' as const,
  },
  {
    key: 'submitted',
    label: 'Submitted',
    color: '#2563EB',
    background: '#DBEAFE',
    icon: 'document-text-outline' as const,
  },
  {
    key: 'completed',
    label: 'Completed',
    color: '#15803D',
    background: '#DCFCE7',
    icon: 'checkmark-circle-outline' as const,
  },
] as const;

export default function MaintenanceMonitoringScreen() {
  const [summaries, setSummaries] = useState<AreaSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadMonitoring = useCallback(async () => {
    try {
      setError('');

      const { data, error: fetchError } = await supabase
        .from('maintenance_tasks')
        .select('id, area, activity, status')
        .order('area', { ascending: true });

      if (fetchError) throw fetchError;

      const tasks = (data ?? []) as Task[];
      const grouped: Record<string, AreaSummary> = {};

      tasks.forEach((task) => {
        const areaName = task.area.trim() || 'Unspecified Area';

        if (!grouped[areaName]) {
          grouped[areaName] = {
            area: areaName,
            total: 0,
            pending: 0,
            inProgress: 0,
            submitted: 0,
            completed: 0,
          };
        }

        const summary = grouped[areaName];
        summary.total += 1;

        switch (task.status) {
          case 'pending':
            summary.pending += 1;
            break;
          case 'in_progress':
            summary.inProgress += 1;
            break;
          case 'submitted':
            summary.submitted += 1;
            break;
          case 'completed':
            summary.completed += 1;
            break;
        }
      });

      setSummaries(
        Object.values(grouped).sort((a, b) =>
          a.area.localeCompare(b.area)
        )
      );
    } catch (err) {
      console.error('MAINTENANCE MONITORING ERROR:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load maintenance monitoring data.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadMonitoring();
    }, [loadMonitoring])
  );

  const refresh = () => {
    setRefreshing(true);
    void loadMonitoring();
  };

  const overall = useMemo(() => {
    return summaries.reduce(
      (result, item) => ({
        total: result.total + item.total,
        pending: result.pending + item.pending,
        inProgress: result.inProgress + item.inProgress,
        submitted: result.submitted + item.submitted,
        completed: result.completed + item.completed,
      }),
      {
        total: 0,
        pending: 0,
        inProgress: 0,
        submitted: 0,
        completed: 0,
      }
    );
  }, [summaries]);

  const overallProgress =
    overall.total > 0
      ? Math.round((overall.completed / overall.total) * 100)
      : 0;

  const renderStat = (
    label: string,
    value: number,
    color: string,
    background: string,
    icon: React.ComponentProps<typeof Ionicons>['name']
  ) => (
    <View style={styles.statCard} key={label}>
      <View style={[styles.statIcon, { backgroundColor: background }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>

      <Text style={[styles.statNumber, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const renderProgress = (
    label: string,
    count: number,
    total: number,
    color: string
  ) => {
    const percentage =
      total > 0 ? Math.round((count / total) * 100) : 0;

    return (
      <View style={styles.progressRow} key={label}>
        <View style={styles.progressTop}>
          <Text style={styles.progressLabel}>{label}</Text>

          <Text style={styles.progressValue}>
            {count} ({percentage}%)
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressBar,
              {
                width: `${percentage}%`,
                backgroundColor: color,
              },
            ]}
          />
        </View>
      </View>
    );
  };

  const renderAreaCard = (item: AreaSummary) => {
    const areaProgress =
      item.total > 0
        ? Math.round((item.completed / item.total) * 100)
        : 0;

    return (
      <View key={item.area} style={styles.areaCard}>
        {/* AREA HEADER */}
        <View style={styles.areaHeader}>
          <View style={styles.areaIcon}>
            <Ionicons
              name="location-outline"
              size={21}
              color="#166534"
            />
          </View>

          <View style={styles.areaHeading}>
            <Text style={styles.areaTitle}>{item.area}</Text>
            <Text style={styles.areaSubtitle}>
              Maintenance activity overview
            </Text>
          </View>

          <View style={styles.totalBadge}>
            <Text style={styles.totalBadgeText}>
              {item.total}
            </Text>
            <Text style={styles.totalBadgeLabel}>Tasks</Text>
          </View>
        </View>

        {/* AREA PROGRESS */}
        <View style={styles.areaProgressContainer}>
          <View style={styles.areaProgressHeader}>
            <Text style={styles.areaProgressLabel}>
              Completion Progress
            </Text>

            <Text style={styles.areaProgressValue}>
              {areaProgress}%
            </Text>
          </View>

          <View style={styles.areaProgressTrack}>
            <View
              style={[
                styles.areaProgressBar,
                { width: `${areaProgress}%` },
              ]}
            />
          </View>
        </View>

        {/* TASK COUNTS */}
        <Text style={styles.sectionTitle}>
          Task Status Overview
        </Text>

        <View style={styles.statsGrid}>
          {renderStat(
            'Pending',
            item.pending,
            '#DC2626',
            '#FEE2E2',
            'time-outline'
          )}

          {renderStat(
            'In Progress',
            item.inProgress,
            '#D97706',
            '#FEF3C7',
            'sync-outline'
          )}

          {renderStat(
            'Submitted',
            item.submitted,
            '#2563EB',
            '#DBEAFE',
            'document-text-outline'
          )}

          {renderStat(
            'Completed',
            item.completed,
            '#15803D',
            '#DCFCE7',
            'checkmark-circle-outline'
          )}
        </View>

        {/* STATUS BREAKDOWN */}
        <Text style={styles.sectionTitle}>
          Task Distribution
        </Text>

        {STATUS_CONFIG.map((status) => {
          const count =
            item[status.key as keyof AreaSummary] as number;

          return renderProgress(
            status.label,
            count,
            item.total,
            status.color
          );
        })}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#166534" />
        <Text style={styles.loadingText}>
          Loading maintenance progress...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={['#166534']}
            tintColor="#166534"
          />
        }
      >
        {/* PAGE HEADER */}
        <View style={styles.pageHeader}>
          <View style={styles.pageHeading}>
            <Text style={styles.heading}>
              Maintenance Monitoring
            </Text>

            <Text style={styles.subtitle}>
              Monitor maintenance activities and completion progress
              across designated areas.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="analytics-outline"
              size={24}
              color="#FFFFFF"
            />
          </View>
        </View>

        {/* OVERALL PROGRESS */}
        {!error && (
          <View style={styles.overallCard}>
            <View style={styles.overallHeader}>
              <View style={styles.overallIcon}>
                <Ionicons
                  name="speedometer-outline"
                  size={22}
                  color="#166534"
                />
              </View>

              <View style={styles.overallHeading}>
                <Text style={styles.overallTitle}>
                  Overall Maintenance Progress
                </Text>

                <Text style={styles.overallSubtitle}>
                  Completion across all areas
                </Text>
              </View>
            </View>

            <View style={styles.overallProgressRow}>
              <Text style={styles.overallPercentage}>
                {overallProgress}%
              </Text>

              <Text style={styles.overallTaskCount}>
                {overall.completed} of {overall.total} tasks completed
              </Text>
            </View>

            <View style={styles.overallProgressTrack}>
              <View
                style={[
                  styles.overallProgressBar,
                  { width: `${overallProgress}%` },
                ]}
              />
            </View>

            <View style={styles.overallFooter}>
              <Text style={styles.overallFooterText}>
                {summaries.length} maintenance areas monitored
              </Text>

              <Text style={styles.overallFooterText}>
                {overall.total} total tasks
              </Text>
            </View>
          </View>
        )}

        {/* SUMMARY */}
        {!error && (
          <>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionHeadingTitle}>
                Overall Task Summary
              </Text>

              <Text style={styles.sectionHeadingSubtitle}>
                Current status of all maintenance tasks.
              </Text>
            </View>

            <View style={styles.summaryGrid}>
              {renderStat(
                'Total Tasks',
                overall.total,
                '#166534',
                '#DCFCE7',
                'clipboard-outline'
              )}

              {renderStat(
                'Pending',
                overall.pending,
                '#DC2626',
                '#FEE2E2',
                'time-outline'
              )}

              {renderStat(
                'In Progress',
                overall.inProgress,
                '#D97706',
                '#FEF3C7',
                'sync-outline'
              )}

              {renderStat(
                'Submitted',
                overall.submitted,
                '#2563EB',
                '#DBEAFE',
                'document-text-outline'
              )}

              {renderStat(
                'Completed',
                overall.completed,
                '#15803D',
                '#DCFCE7',
                'checkmark-circle-outline'
              )}
            </View>
          </>
        )}

        {/* ERROR */}
        {!!error && (
          <View style={styles.errorBox}>
            <Ionicons
              name="alert-circle-outline"
              size={22}
              color="#DC2626"
            />

            <View style={styles.errorContent}>
              <Text style={styles.errorTitle}>
                Unable to Load Monitoring Data
              </Text>

              <Text style={styles.errorText}>{error}</Text>
            </View>
          </View>
        )}

        {/* AREA MONITORING */}
        {!error && (
          <>
            <View style={styles.sectionHeading}>
              <Text style={styles.sectionHeadingTitle}>
                Area Monitoring
              </Text>

              <Text style={styles.sectionHeadingSubtitle}>
                Detailed maintenance progress by area.
              </Text>
            </View>

            {summaries.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="analytics-outline"
                    size={30}
                    color="#166534"
                  />
                </View>

                <Text style={styles.emptyTitle}>
                  No Maintenance Tasks
                </Text>

                <Text style={styles.emptyText}>
                  Assigned maintenance tasks will appear here once
                  they are created.
                </Text>
              </View>
            ) : (
              summaries.map(renderAreaCard)
            )}
          </>
        )}

        <Text style={styles.footer}>
          SolarCare Maintenance Management System
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    marginTop: 12,
    color: '#64748B',
    fontSize: 12,
  },

  // PAGE HEADER
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  pageHeading: {
    flex: 1,
  },
  heading: {
    fontSize: 23,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    marginTop: 6,
  },
  headerIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#166534',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },

  // OVERALL PROGRESS
  overallCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 17,
    marginBottom: 25,
  },
  overallHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  overallIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
  },
  overallHeading: {
    flex: 1,
  },
  overallTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  overallSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  overallProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 22,
    marginBottom: 10,
  },
  overallPercentage: {
    fontSize: 34,
    fontWeight: '800',
    color: '#166534',
  },
  overallTaskCount: {
    fontSize: 10,
    color: '#64748B',
    marginBottom: 7,
  },
  overallProgressTrack: {
    height: 11,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    overflow: 'hidden',
  },
  overallProgressBar: {
    height: '100%',
    backgroundColor: '#15803D',
    borderRadius: 10,
  },
  overallFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  overallFooterText: {
    fontSize: 10,
    color: '#94A3B8',
  },

  // SECTION HEADINGS
  sectionHeading: {
    marginBottom: 14,
  },
  sectionHeadingTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionHeadingSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },

  // SUMMARY CARDS
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 25,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: '30%',
    minWidth: '30%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    minHeight: 112,
  },
  statIcon: {
    width: 31,
    height: 31,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 9,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 3,
  },

  // AREA CARDS
  areaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  areaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  areaIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  areaHeading: {
    flex: 1,
  },
  areaTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  areaSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  totalBadge: {
    minWidth: 43,
    height: 43,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  totalBadgeText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#166534',
  },
  totalBadgeLabel: {
    fontSize: 8,
    color: '#166534',
  },

  // AREA PROGRESS
  areaProgressContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    padding: 12,
    marginTop: 17,
  },
  areaProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 9,
  },
  areaProgressLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  areaProgressValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#166534',
  },
  areaProgressTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  areaProgressBar: {
    height: '100%',
    backgroundColor: '#15803D',
    borderRadius: 8,
  },

  // AREA STATUS GRID
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
    marginTop: 19,
    marginBottom: 11,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },

  // DISTRIBUTION
  progressRow: {
    marginBottom: 13,
  },
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  progressLabel: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
  },
  progressValue: {
    fontSize: 10,
    color: '#334155',
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 8,
  },

  // EMPTY STATE
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    padding: 28,
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 17,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 13,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyText: {
    fontSize: 11,
    color: '#94A3B8',
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 7,
  },

  // ERROR
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 15,
    borderRadius: 11,
    backgroundColor: '#FEF2F2',
    marginBottom: 20,
  },
  errorContent: {
    flex: 1,
  },
  errorTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991B1B',
    marginBottom: 5,
  },
  errorText: {
    fontSize: 11,
    color: '#B91C1C',
    lineHeight: 17,
  },

  // FOOTER
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 10,
  },
});
