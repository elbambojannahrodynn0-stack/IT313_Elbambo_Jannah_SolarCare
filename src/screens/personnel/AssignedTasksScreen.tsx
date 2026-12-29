import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../../services/supabase';
import { MaintenanceTask, useMyTasks } from './MyTasksContext';

const STATUS_CONFIG = {
  pending: {
    label: 'Pending',
    color: '#DC2626',
    background: '#FEE2E2',
    icon: 'time-outline' as const,
  },
  in_progress: {
    label: 'In Progress',
    color: '#D97706',
    background: '#FEF3C7',
    icon: 'sync-outline' as const,
  },
  submitted: {
    label: 'Submitted',
    color: '#2563EB',
    background: '#DBEAFE',
    icon: 'document-text-outline' as const,
  },
  completed: {
    label: 'Completed',
    color: '#15803D',
    background: '#DCFCE7',
    icon: 'checkmark-circle-outline' as const,
  },
};

const ACTIVITY_ICONS: Record<
  string,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  'Solar Module Cleaning': 'sunny-outline',
  'Grass Cutting': 'leaf-outline',
  'Under-table Cleaning': 'cut-outline',
};

const formatDeadline = (dateString: string) => {
  if (!dateString) return 'No deadline specified';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return dateString;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export default function AssignedTasksScreen() {
  const {
    selectedTask,
    setSelectedTask,
    setCompletedItems,
  } = useMyTasks();

  const selectedTaskRef = useRef(selectedTask);
  selectedTaskRef.current = selectedTask;

  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [hiddenTaskIds, setHiddenTaskIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadTasks = useCallback(async () => {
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
        .select(
          'id, activity, area, description, deadline, status, created_at'
        )
        .eq('assigned_to', user.id)
        .order('deadline', { ascending: true });

      if (fetchError) throw fetchError;

      const loadedTasks = (data ?? []) as MaintenanceTask[];

      // Load hidden completed task IDs for this user.
      const storageKey = `solarcare_hidden_tasks_${user.id}`;
      const savedHiddenTasks = await AsyncStorage.getItem(storageKey);

      let hiddenIds: string[] = [];

      if (savedHiddenTasks) {
        try {
          const parsed: unknown = JSON.parse(savedHiddenTasks);

          if (Array.isArray(parsed)) {
            hiddenIds = parsed.filter(
              (id): id is string => typeof id === 'string'
            );
          }
        } catch {
          console.warn('Unable to read saved hidden task IDs.');
        }
      }

      setHiddenTaskIds(hiddenIds);

      // Hide only completed tasks previously hidden by the user.
      const visibleTasks = loadedTasks.filter(
        (task) =>
          task.status !== 'completed' ||
          !hiddenIds.includes(task.id)
      );

      setTasks(visibleTasks);

      // Keep the selected task synchronized.
      const currentSelectedTask = selectedTaskRef.current;

      if (currentSelectedTask) {
        const updatedSelectedTask = visibleTasks.find(
          (task) => task.id === currentSelectedTask.id
        );

        if (updatedSelectedTask) {
          setSelectedTask(updatedSelectedTask);
          selectedTaskRef.current = updatedSelectedTask;
        } else {
          setSelectedTask(null);
          selectedTaskRef.current = null;
          setCompletedItems({});
        }
      }
    } catch (err) {
      console.error('ASSIGNED TASKS ERROR:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load assigned maintenance tasks.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [setSelectedTask, setCompletedItems]);

  useFocusEffect(
    useCallback(() => {
      void loadTasks();
    }, [loadTasks])
  );

  const refreshTasks = () => {
    setRefreshing(true);
    void loadTasks();
  };

  const handleSelectTask = (task: MaintenanceTask) => {
    if (selectedTaskRef.current?.id !== task.id) {
      setCompletedItems({});
    }

    setSelectedTask(task);
    selectedTaskRef.current = task;
  };

  // Hide a completed task without deleting its database record.
  const handleHideCompletedTask = (task: MaintenanceTask) => {
    if (task.status !== 'completed') {
      return;
    }

    Alert.alert(
      'Hide Completed Task',
      'Are you sure you want to hide this completed task from your task list? Its records will remain saved in the system.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Hide Task',
          style: 'destructive',
          onPress: async () => {
            try {
              const {
                data: { user },
                error: userError,
              } = await supabase.auth.getUser();

              if (userError) throw userError;

              if (!user) {
                throw new Error('Please log in again.');
              }

              // Verify that the task is still completed.
              const { data: currentTask, error: verifyError } =
                await supabase
                  .from('maintenance_tasks')
                  .select('id, status')
                  .eq('id', task.id)
                  .eq('assigned_to', user.id)
                  .maybeSingle();

              if (verifyError) throw verifyError;

              if (!currentTask || currentTask.status !== 'completed') {
                throw new Error(
                  'This task is no longer completed. Please refresh your task list.'
                );
              }

              const storageKey = `solarcare_hidden_tasks_${user.id}`;

              const updatedHiddenIds = [
                ...new Set([...hiddenTaskIds, task.id]),
              ];

              // Save locally. No Supabase record is deleted.
              await AsyncStorage.setItem(
                storageKey,
                JSON.stringify(updatedHiddenIds)
              );

              setHiddenTaskIds(updatedHiddenIds);

              setTasks((previousTasks) =>
                previousTasks.filter((item) => item.id !== task.id)
              );

              if (selectedTaskRef.current?.id === task.id) {
                setSelectedTask(null);
                selectedTaskRef.current = null;
                setCompletedItems({});
              }

              Alert.alert(
                'Task Hidden',
                'The completed task has been removed from your task list. Its database records remain saved.'
              );
            } catch (err) {
              console.error('HIDE TASK ERROR:', err);

              Alert.alert(
                'Unable to Hide Task',
                err instanceof Error
                  ? err.message
                  : 'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  const counts = {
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
  };

  const completionPercentage =
    counts.total > 0
      ? Math.round((counts.completed / counts.total) * 100)
      : 0;

  const renderStatusBadge = (status: MaintenanceTask['status']) => {
    const config =
      STATUS_CONFIG[status] ?? {
        label: status,
        color: '#64748B',
        background: '#F1F5F9',
        icon: 'help-circle-outline' as const,
      };

    return (
      <View
        style={[
          styles.statusBadge,
          { backgroundColor: config.background },
        ]}
      >
        <Ionicons name={config.icon} size={12} color={config.color} />
        <Text style={[styles.statusText, { color: config.color }]}>
          {config.label}
        </Text>
      </View>
    );
  };

  const renderTaskCard = (task: MaintenanceTask, index: number) => {
    const isSelected = selectedTask?.id === task.id;
    const activityIcon =
      ACTIVITY_ICONS[task.activity] ?? 'clipboard-outline';

    return (
      <View
        key={task.id}
        style={[
          styles.taskCard,
          isSelected && styles.selectedCard,
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => handleSelectTask(task)}
        >
          <View style={styles.cardHeader}>
            <View
              style={[
                styles.activityIcon,
                isSelected && styles.selectedActivityIcon,
              ]}
            >
              <Ionicons
                name={activityIcon}
                size={21}
                color="#166534"
              />
            </View>

            <View style={styles.taskHeading}>
              <Text style={styles.taskNumber}>TASK {index + 1}</Text>
              <Text style={styles.activityName}>{task.activity}</Text>
              <Text style={styles.areaName}>{task.area}</Text>
            </View>

            {renderStatusBadge(task.status)}
          </View>

          <View style={styles.divider} />

          <View style={styles.detailHeading}>
            <Ionicons
              name="document-text-outline"
              size={15}
              color="#64748B"
            />
            <Text style={styles.detailLabel}>Task Instructions</Text>
          </View>

          <Text style={styles.description}>
            {task.description || 'No additional instructions provided.'}
          </Text>

          <View style={styles.deadlineRow}>
            <View style={styles.deadlineIcon}>
              <Ionicons
                name="calendar-outline"
                size={16}
                color="#166534"
              />
            </View>

            <View style={styles.deadlineContent}>
              <Text style={styles.deadlineLabel}>Deadline</Text>
              <Text style={styles.deadlineValue}>
                {formatDeadline(task.deadline)}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.selectionContainer,
              isSelected && styles.selectedSelectionContainer,
            ]}
          >
            <Ionicons
              name={
                isSelected
                  ? 'checkmark-circle'
                  : 'radio-button-off-outline'
              }
              size={17}
              color={isSelected ? '#15803D' : '#94A3B8'}
            />

            <Text
              style={[
                styles.selectionText,
                isSelected && styles.selectedSelectionText,
              ]}
            >
              {isSelected
                ? 'Selected for your maintenance workflow'
                : 'Tap to select this task'}
            </Text>

            <Ionicons
              name="chevron-forward"
              size={17}
              color={isSelected ? '#15803D' : '#94A3B8'}
            />
          </View>
        </TouchableOpacity>

        {/* DELETE BUTTON - COMPLETED TASKS ONLY */}
        {task.status === 'completed' && (
          <TouchableOpacity
            style={styles.deleteTaskButton}
            onPress={() => handleHideCompletedTask(task)}
            activeOpacity={0.8}
          >
            <Ionicons
              name="trash-outline"
              size={16}
              color="#DC2626"
            />
            <Text style={styles.deleteTaskButtonText}>
              Delete Completed Task
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#166534" />
        <Text style={styles.loadingText}>
          Loading assigned tasks...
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
            onRefresh={refreshTasks}
            colors={['#166534']}
            tintColor="#166534"
          />
        }
      >
        <View style={styles.pageHeader}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              Assigned Maintenance Tasks
            </Text>
            <Text style={styles.subtitle}>
              View your assigned activities, instructions, and deadlines.
              Select a task to begin your workflow.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="clipboard-outline"
              size={23}
              color="#FFFFFF"
            />
          </View>
        </View>

        {/* TASK SUMMARY */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryIcon}>
              <Ionicons
                name="layers-outline"
                size={21}
                color="#166534"
              />
            </View>

            <View style={styles.summaryHeading}>
              <Text style={styles.summaryTitle}>
                Total Assigned Tasks
              </Text>
              <Text style={styles.summarySubtitle}>
                Your current maintenance assignments
              </Text>
            </View>
          </View>

          <View style={styles.summaryBottom}>
            <Text style={styles.summaryNumber}>{counts.total}</Text>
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

          <View style={styles.summaryDivider} />

          <View style={styles.summaryStatusRow}>
            <SummaryStatus
              color="#DC2626"
              label={`${counts.pending} Pending`}
            />
            <SummaryStatus
              color="#D97706"
              label={`${counts.inProgress} In Progress`}
            />
            <SummaryStatus
              color="#2563EB"
              label={`${counts.submitted} Submitted`}
            />
          </View>
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Ionicons
              name="alert-circle-outline"
              size={22}
              color="#DC2626"
            />

            <View style={styles.errorContent}>
              <Text style={styles.errorTitle}>
                Unable to Load Tasks
              </Text>
              <Text style={styles.errorText}>{error}</Text>

              <TouchableOpacity
                onPress={refreshTasks}
                activeOpacity={0.7}
              >
                <Text style={styles.retryText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!error && (
          <>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeading}>
                <Text style={styles.sectionTitle}>
                  Your Maintenance Tasks
                </Text>
                <Text style={styles.sectionSubtitle}>
                  Select one task to continue.
                </Text>
              </View>

              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>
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
              tasks.map(renderTaskCard)
            )}
          </>
        )}

        {!error && tasks.length > 0 && (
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
                Maintenance Workflow
              </Text>
              <Text style={styles.infoText}>
                Select a task before completing its digital checklist,
                attaching photo evidence, and submitting your work
                for review.
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.footer}>
          SolarCare Maintenance Management System
        </Text>
      </ScrollView>
    </View>
  );
}

function SummaryStatus({
  color,
  label,
}: {
  color: string;
  label: string;
}) {
  return (
    <View style={styles.summaryStatusItem}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={styles.summaryStatusText}>{label}</Text>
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
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 21,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 17,
    marginTop: 6,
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
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 25,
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
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 13,
    marginBottom: 10,
  },
  summaryNumber: {
    fontSize: 34,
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
    marginTop: 7,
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
  summaryDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
  summaryStatusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  summaryStatusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  summaryStatusText: {
    fontSize: 9,
    color: '#64748B',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionHeading: {
    flex: 1,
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
  countBadge: {
    minWidth: 35,
    height: 35,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  countBadgeText: {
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
    marginBottom: 13,
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  selectedCard: {
    borderColor: '#15803D',
    borderWidth: 1.5,
    backgroundColor: '#F7FEF9',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  activityIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedActivityIcon: {
    backgroundColor: '#DCFCE7',
  },
  taskHeading: {
    flex: 1,
  },
  taskNumber: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.6,
    marginBottom: 3,
  },
  activityName: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  areaName: {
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
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  detailHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  description: {
    backgroundColor: '#F8FAFC',
    borderRadius: 9,
    padding: 11,
    fontSize: 11,
    color: '#475569',
    lineHeight: 17,
  },
  deadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 11,
  },
  deadlineIcon: {
    width: 31,
    height: 31,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deadlineContent: {
    flex: 1,
  },
  deadlineLabel: {
    fontSize: 9,
    color: '#94A3B8',
  },
  deadlineValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginTop: 3,
  },
  selectionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 9,
    padding: 11,
    marginTop: 5,
    gap: 8,
  },
  selectedSelectionContainer: {
    backgroundColor: '#DCFCE7',
  },
  selectionText: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  selectedSelectionText: {
    color: '#166534',
  },

  // HIDE COMPLETED TASK BUTTON
  deleteTaskButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 9,
    paddingVertical: 11,
    marginTop: 10,
  },
  deleteTaskButtonText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DC2626',
  },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    padding: 26,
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
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
    padding: 15,
    gap: 10,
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
  retryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
    marginTop: 10,
  },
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
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 20,
  },
});