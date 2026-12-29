
import React, { useCallback, useMemo, useState } from 'react';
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

type TaskStatus = 'pending' | 'in_progress' | 'submitted' | 'completed';

type MaintenanceTask = {
  id: string;
  activity: string;
  area: string;
  description: string;
  deadline: string;
  status: TaskStatus;
};

const STATUS_CONFIG: Record<
  TaskStatus,
  {
    label: string;
    color: string;
    background: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
  }
> = {
  pending: {
    label: 'Pending',
    color: '#DC2626',
    background: '#FEE2E2',
    icon: 'time-outline',
  },
  in_progress: {
    label: 'In Progress',
    color: '#D97706',
    background: '#FEF3C7',
    icon: 'sync-outline',
  },
  submitted: {
    label: 'Submitted',
    color: '#2563EB',
    background: '#DBEAFE',
    icon: 'document-text-outline',
  },
  completed: {
    label: 'Completed',
    color: '#15803D',
    background: '#DCFCE7',
    icon: 'checkmark-circle-outline',
  },
};

const formatDeadline = (dateString: string) => {
  if (!dateString) return 'No deadline specified';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return dateString;
  }

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export default function PersonnelDashboardScreen() {
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      setError('');

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error('User session not found. Please log in again.');
      }

      const { data, error: fetchError } = await supabase
        .from('maintenance_tasks')
        .select('id, activity, area, description, deadline, status')
        .eq('assigned_to', user.id)
        .order('deadline', { ascending: true });

      if (fetchError) throw fetchError;

      setTasks((data ?? []) as MaintenanceTask[]);
    } catch (err: unknown) {
      console.error('Dashboard loading error:', err);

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

  const refreshDashboard = () => {
    setRefreshing(true);
    void loadDashboard();
  };

  const counts = useMemo(
    () => ({
      total: tasks.length,
      pending: tasks.filter((task) => task.status === 'pending').length,
      inProgress: tasks.filter(
        (task) => task.status === 'in_progress'
      ).length,
      submitted: tasks.filter(
        (task) => task.status === 'submitted'
      ).length,
      completed: tasks.filter(
        (task) => task.status === 'completed'
      ).length,
    }),
    [tasks]
  );

  const completionPercentage =
    counts.total > 0
      ? Math.round((counts.completed / counts.total) * 100)
      : 0;

  const renderStatCard = (
    label: string,
    value: number,
    color: string,
    background: string,
    icon: React.ComponentProps<typeof Ionicons>['name']
  ) => (
    <View style={styles.statCard} key={label}>
      <View style={[styles.statIcon, { backgroundColor: background }]}>
        <Ionicons name={icon} size={19} color={color} />
      </View>

      <Text style={[styles.statNumber, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const renderTaskCard = (task: MaintenanceTask) => {
    const status = STATUS_CONFIG[task.status];

    return (
      <View key={task.id} style={styles.taskCard}>
        <View style={styles.taskHeader}>
          <View style={styles.taskIcon}>
            <Ionicons
              name="sunny-outline"
              size={20}
              color="#166534"
            />
          </View>

          <View style={styles.taskHeading}>
            <Text style={styles.taskTitle}>{task.activity}</Text>
            <Text style={styles.taskArea}>{task.area}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: status.background },
            ]}
          >
            <Ionicons
              name={status.icon}
              size={12}
              color={status.color}
            />

            <Text style={[styles.statusText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>
        </View>

        <View style={styles.taskDivider} />

        <View style={styles.taskDetailRow}>
          <Ionicons
            name="calendar-outline"
            size={15}
            color="#64748B"
          />

          <Text style={styles.taskDetailLabel}>Deadline</Text>

          <Text style={styles.taskDetailValue}>
            {formatDeadline(task.deadline)}
          </Text>
        </View>

        <View style={styles.taskDescriptionContainer}>
          <Text style={styles.taskDescriptionLabel}>
            Instructions
          </Text>

          <Text style={styles.taskDescription} numberOfLines={3}>
            {task.description || 'No additional instructions provided.'}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#166534" />
        <Text style={styles.loadingText}>
          Loading your dashboard...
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
            onRefresh={refreshDashboard}
            colors={['#166534']}
            tintColor="#166534"
          />
        }
      >
        {/* PAGE HEADER */}
        <View style={styles.pageHeader}>
          <View style={styles.headerText}>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.title}>Utility Personnel</Text>
            <Text style={styles.subtitle}>
              Here's an overview of your assigned maintenance tasks.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons name="sunny" size={23} color="#FFFFFF" />
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons
              name="alert-circle-outline"
              size={22}
              color="#DC2626"
            />

            <View style={styles.errorContent}>
              <Text style={styles.errorTitle}>
                Unable to Load Dashboard
              </Text>

              <Text style={styles.errorText}>{error}</Text>

              <TouchableOpacity
                onPress={refreshDashboard}
                activeOpacity={0.7}
              >
                <Text style={styles.retryText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            {/* TOTAL ASSIGNED TASKS */}
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <View style={styles.summaryIcon}>
                  <Ionicons
                    name="clipboard-outline"
                    size={21}
                    color="#166534"
                  />
                </View>

                <View style={styles.summaryHeading}>
                  <Text style={styles.summaryTitle}>
                    Total Assigned Tasks
                  </Text>

                  <Text style={styles.summarySubtitle}>
                    Maintenance activities assigned to you
                  </Text>
                </View>
              </View>

              <View style={styles.summaryBottom}>
                <Text style={styles.summaryNumber}>
                  {counts.total}
                </Text>

                <Text style={styles.summaryCaption}>
                  {counts.completed} completed
                </Text>
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${completionPercentage}%` },
                  ]}
                />
              </View>

              <View style={styles.progressFooter}>
                <Text style={styles.progressLabel}>
                  Overall completion
                </Text>

                <Text style={styles.progressPercentage}>
                  {completionPercentage}%
                </Text>
              </View>
            </View>

            {/* TASK STATUS SUMMARY */}
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>Task Overview</Text>
                <Text style={styles.sectionSubtitle}>
                  Current status of your assigned tasks.
                </Text>
              </View>
            </View>

            <View style={styles.statsGrid}>
              {renderStatCard(
                'Pending',
                counts.pending,
                '#DC2626',
                '#FEE2E2',
                'time-outline'
              )}

              {renderStatCard(
                'In Progress',
                counts.inProgress,
                '#D97706',
                '#FEF3C7',
                'sync-outline'
              )}

              {renderStatCard(
                'Submitted',
                counts.submitted,
                '#2563EB',
                '#DBEAFE',
                'document-text-outline'
              )}

              {renderStatCard(
                'Completed',
                counts.completed,
                '#15803D',
                '#DCFCE7',
                'checkmark-circle-outline'
              )}
            </View>

            {/* ASSIGNED TASKS */}
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>
                  Assigned Maintenance Tasks
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Your latest assigned activities.
                </Text>
              </View>

              <View style={styles.taskCountBadge}>
                <Text style={styles.taskCountText}>
                  {tasks.length}
                </Text>
              </View>
            </View>

            {tasks.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons
                    name="clipboard-outline"
                    size={31}
                    color="#166534"
                  />
                </View>

                <Text style={styles.emptyTitle}>
                  No Assigned Tasks
                </Text>

                <Text style={styles.emptyText}>
                  Your assigned maintenance tasks will appear here
                  once the Site Engineer assigns them.
                </Text>
              </View>
            ) : (
              tasks.slice(0, 5).map(renderTaskCard)
            )}

            {/* REMINDER */}
            <View style={styles.infoCard}>
              <View style={styles.infoIcon}>
                <Ionicons
                  name="information-circle-outline"
                  size={20}
                  color="#166534"
                />
              </View>

              <View style={styles.infoContent}>
                <Text style={styles.infoTitle}>
                  Maintenance Reminder
                </Text>

                <Text style={styles.infoText}>
                  Check your assigned tasks and deadlines regularly.
                  Complete the checklist and submit the required
                  photo evidence when finished.
                </Text>
              </View>
            </View>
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
    fontSize: 12,
    color: '#64748B',
  },

  // PAGE HEADER
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  headerText: {
    flex: 1,
  },
  welcomeText: {
    fontSize: 11,
    color: '#94A3B8',
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 17,
    marginTop: 5,
  },
  headerIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: '#166534',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },

  // TOTAL TASKS SUMMARY
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 24,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
  },
  summaryHeading: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  summarySubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  summaryBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 15,
    marginBottom: 12,
  },
  summaryNumber: {
    fontSize: 35,
    fontWeight: '800',
    color: '#166534',
  },
  summaryCaption: {
    fontSize: 10,
    color: '#64748B',
    marginBottom: 7,
  },
  progressTrack: {
    height: 8,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#15803D',
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressLabel: {
    fontSize: 9,
    color: '#94A3B8',
  },
  progressPercentage: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
  },

  // SECTION HEADINGS
  sectionHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },

  // STATUS CARDS
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 25,
  },
  statCard: {
    flexGrow: 1,
    flexBasis: '45%',
    minWidth: '45%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 13,
    padding: 13,
    minHeight: 105,
  },
  statIcon: {
    width: 33,
    height: 33,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 9,
  },
  statNumber: {
    fontSize: 23,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 3,
  },

  // TASK LIST
  taskCountBadge: {
    minWidth: 34,
    height: 34,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  taskIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskHeading: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  taskArea: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '800',
  },
  taskDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 13,
  },
  taskDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  taskDetailLabel: {
    fontSize: 10,
    color: '#94A3B8',
    flex: 1,
  },
  taskDetailValue: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
  taskDescriptionContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 9,
    padding: 11,
    marginTop: 12,
  },
  taskDescriptionLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 5,
  },
  taskDescription: {
    fontSize: 11,
    color: '#475569',
    lineHeight: 17,
  },

  // INFORMATION CARD
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 12,
    padding: 13,
    marginTop: 8,
  },
  infoIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
  },
  infoText: {
    fontSize: 10,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 4,
  },

  // EMPTY STATE
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 25,
    alignItems: 'center',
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
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 7,
  },

  // ERROR STATE
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 15,
    gap: 10,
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
  retryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
    marginTop: 10,
  },

  // FOOTER
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 22,
  },
});
