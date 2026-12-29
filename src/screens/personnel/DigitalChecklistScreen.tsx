
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { supabase } from '../../services/supabase';
import { useMyTasks } from './MyTasksContext';

const CHECKLISTS: Record<string, string[]> = {
  'Solar Module Cleaning': [
    'Remove dirt and debris from the solar module surfaces.',
    'Clean the solar module surfaces.',
    'Check for remaining visible dirt or debris.',
  ],
  'Grass Cutting': [
    'Cut overgrown grass in the assigned area.',
    'Clear grass around the designated maintenance area.',
    'Collect and dispose of grass waste properly.',
  ],
  'Under-table Cleaning': [
    'Remove weeds and debris underneath the solar tables.',
    'Clean the area beneath the solar tables.',
    'Clear the surrounding area of remaining debris.',
  ],
};

const ACTIVITY_ICONS: Record<
  string,
  React.ComponentProps<typeof Ionicons>['name']
> = {
  'Solar Module Cleaning': 'sunny-outline',
  'Grass Cutting': 'leaf-outline',
  'Under-table Cleaning': 'cut-outline',
};

export default function DigitalChecklistScreen() {
  const {
    selectedTask,
    completedItems,
    setCompletedItems,
  } = useMyTasks();

  const [loading, setLoading] = useState(false);

  const checklistItems = selectedTask
    ? CHECKLISTS[selectedTask.activity] ?? []
    : [];

  const completedCount = useMemo(
    () =>
      checklistItems.filter(
        (_, index) => completedItems[index]
      ).length,
    [checklistItems, completedItems]
  );

  const progressPercentage =
    checklistItems.length > 0
      ? Math.round(
          (completedCount / checklistItems.length) * 100
        )
      : 0;

  const allCompleted =
    checklistItems.length > 0 &&
    completedCount === checklistItems.length;

  const toggleItem = (index: number) => {
    setCompletedItems((previous) => ({
      ...previous,
      [index]: !previous[index],
    }));
  };

  const handleContinue = async () => {
    if (!selectedTask) {
      Alert.alert(
        'Select a Task',
        'Please select a task from Assigned Tasks first.'
      );
      return;
    }

    if (checklistItems.length === 0) {
      Alert.alert(
        'Checklist Unavailable',
        'No checklist items are configured for this activity.'
      );
      return;
    }

    if (!allCompleted) {
      Alert.alert(
        'Incomplete Checklist',
        'Please complete all checklist items before continuing.'
      );
      return;
    }

    try {
      setLoading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error('Please log in again.');

      Alert.alert(
        'Checklist Completed',
        `The checklist for ${selectedTask.activity} in ${selectedTask.area} is complete. You can now proceed to Photo Evidence.`
      );
    } catch (error) {
      Alert.alert(
        'Checklist Error',
        error instanceof Error
          ? error.message
          : 'Unable to verify your session.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (!selectedTask) {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name="clipboard-outline"
            size={34}
            color="#166534"
          />
        </View>

        <Text style={styles.emptyTitle}>
          No Task Selected
        </Text>

        <Text style={styles.emptyDescription}>
          Please go to Assigned Tasks and select a maintenance task
          before completing your checklist.
        </Text>
      </View>
    );
  }

  const activityIcon =
    ACTIVITY_ICONS[selectedTask.activity] ?? 'clipboard-outline';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* PAGE HEADER */}
        <View style={styles.pageHeader}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              Digital Checklist
            </Text>

            <Text style={styles.subtitle}>
              Complete each maintenance activity and track your
              progress before submission.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="checkbox-outline"
              size={24}
              color="#FFFFFF"
            />
          </View>
        </View>

        {/* SELECTED TASK */}
        <View style={styles.taskCard}>
          <View style={styles.taskHeader}>
            <View style={styles.taskIcon}>
              <Ionicons
                name={activityIcon}
                size={22}
                color="#166534"
              />
            </View>

            <View style={styles.taskHeading}>
              <Text style={styles.taskLabel}>
                SELECTED MAINTENANCE TASK
              </Text>

              <Text style={styles.activity}>
                {selectedTask.activity}
              </Text>

              <Text style={styles.area}>
                {selectedTask.area}
              </Text>
            </View>

            <Ionicons
              name="checkmark-circle"
              size={22}
              color="#15803D"
            />
          </View>
        </View>

        {/* PROGRESS CARD */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View>
              <Text style={styles.progressTitle}>
                Checklist Progress
              </Text>

              <Text style={styles.progressSubtitle}>
                Track your completed activities.
              </Text>
            </View>

            <View style={styles.progressCountBadge}>
              <Text style={styles.progressCount}>
                {completedCount}/{checklistItems.length}
              </Text>
            </View>
          </View>

          <View style={styles.progressValueRow}>
            <Text style={styles.progressPercentage}>
              {progressPercentage}%
            </Text>

            <Text style={styles.progressStatus}>
              {allCompleted ? 'All tasks completed' : 'In progress'}
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${progressPercentage}%` },
              ]}
            />
          </View>

          <View style={styles.progressFooter}>
            <Text style={styles.progressFooterText}>
              {completedCount} completed
            </Text>

            <Text style={styles.progressFooterText}>
              {checklistItems.length - completedCount} remaining
            </Text>
          </View>
        </View>

        {/* CHECKLIST */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Maintenance Checklist
            </Text>

            <Text style={styles.sectionSubtitle}>
              Tap each item after completing the activity.
            </Text>
          </View>

          <View style={styles.sectionIcon}>
            <Ionicons
              name="list-outline"
              size={19}
              color="#166534"
            />
          </View>
        </View>

        {checklistItems.length === 0 ? (
          <View style={styles.unavailableCard}>
            <Ionicons
              name="alert-circle-outline"
              size={27}
              color="#D97706"
            />

            <Text style={styles.unavailableTitle}>
              Checklist Unavailable
            </Text>

            <Text style={styles.unavailableText}>
              No checklist items are configured for this activity.
            </Text>
          </View>
        ) : (
          <View style={styles.checklistCard}>
            {checklistItems.map((item, index) => {
              const isCompleted = !!completedItems[index];

              return (
                <TouchableOpacity
                  key={`${selectedTask.id}-${index}`}
                  style={[
                    styles.checklistItem,
                    isCompleted && styles.completedItem,
                  ]}
                  onPress={() => toggleItem(index)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isCompleted && styles.checkedBox,
                    ]}
                  >
                    {isCompleted && (
                      <Ionicons
                        name="checkmark"
                        size={16}
                        color="#FFFFFF"
                      />
                    )}
                  </View>

                  <View style={styles.itemContent}>
                    <Text style={styles.itemNumber}>
                      ACTIVITY {index + 1}
                    </Text>

                    <Text
                      style={[
                        styles.itemText,
                        isCompleted && styles.completedText,
                      ]}
                    >
                      {item}
                    </Text>

                    {isCompleted && (
                      <View style={styles.completedLabel}>
                        <Ionicons
                          name="checkmark-circle"
                          size={12}
                          color="#15803D"
                        />

                        <Text style={styles.completedLabelText}>
                          Completed
                        </Text>
                      </View>
                    )}
                  </View>

                  <Ionicons
                    name={
                      isCompleted
                        ? 'checkmark-circle'
                        : 'ellipse-outline'
                    }
                    size={19}
                    color={isCompleted ? '#15803D' : '#CBD5E1'}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* COMPLETION MESSAGE */}
        {allCompleted && (
          <View style={styles.successCard}>
            <View style={styles.successIcon}>
              <Ionicons
                name="checkmark-circle"
                size={23}
                color="#15803D"
              />
            </View>

            <View style={styles.successContent}>
              <Text style={styles.successTitle}>
                Checklist Completed!
              </Text>

              <Text style={styles.successDescription}>
                All maintenance activities have been checked.
                You can now proceed to Photo Evidence.
              </Text>
            </View>
          </View>
        )}

        {/* CONTINUE BUTTON */}
        <TouchableOpacity
          style={[
            styles.continueButton,
            (!allCompleted || loading) && styles.disabledButton,
          ]}
          onPress={handleContinue}
          disabled={loading || checklistItems.length === 0}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons
                name="checkmark-circle-outline"
                size={19}
                color="#FFFFFF"
              />

              <Text style={styles.continueText}>
                Complete Checklist
              </Text>

              <Ionicons
                name="arrow-forward"
                size={17}
                color="#FFFFFF"
              />
            </>
          )}
        </TouchableOpacity>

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

  // PAGE HEADER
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
    fontSize: 22,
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

  // SELECTED TASK
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    marginBottom: 15,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  taskIcon: {
    width: 45,
    height: 45,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskHeading: {
    flex: 1,
  },
  taskLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.7,
    marginBottom: 4,
  },
  activity: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  area: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 4,
  },

  // PROGRESS CARD
  progressCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 24,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  progressSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  progressCountBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  progressCount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  progressValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 17,
    marginBottom: 10,
  },
  progressPercentage: {
    fontSize: 31,
    fontWeight: '800',
    color: '#166534',
  },
  progressStatus: {
    fontSize: 10,
    color: '#64748B',
    marginBottom: 6,
  },
  progressTrack: {
    height: 9,
    backgroundColor: '#E2E8F0',
    borderRadius: 9,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#15803D',
    borderRadius: 9,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  progressFooterText: {
    fontSize: 9,
    color: '#94A3B8',
  },

  // SECTION HEADER
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // CHECKLIST CARD
  checklistCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 11,
  },
  completedItem: {
    backgroundColor: '#F7FEF9',
  },
  checkbox: {
    width: 25,
    height: 25,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkedBox: {
    backgroundColor: '#15803D',
    borderColor: '#15803D',
  },
  itemContent: {
    flex: 1,
  },
  itemNumber: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  itemText: {
    fontSize: 12,
    lineHeight: 19,
    color: '#334155',
    fontWeight: '500',
  },
  completedText: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  completedLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  completedLabelText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#15803D',
  },

  // SUCCESS MESSAGE
  successCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 12,
    padding: 13,
    marginTop: 15,
  },
  successIcon: {
    width: 33,
    height: 33,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  successContent: {
    flex: 1,
  },
  successTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  successDescription: {
    fontSize: 10,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 4,
  },

  // CONTINUE BUTTON
  continueButton: {
    minHeight: 51,
    backgroundColor: '#166534',
    borderRadius: 11,
    paddingHorizontal: 15,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 9,
    marginTop: 20,
  },
  disabledButton: {
    backgroundColor: '#94A3B8',
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
    textAlign: 'center',
  },

  // UNAVAILABLE CHECKLIST
  unavailableCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 13,
    padding: 22,
    alignItems: 'center',
  },
  unavailableTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E',
    marginTop: 9,
  },
  unavailableText: {
    fontSize: 11,
    color: '#A16207',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 6,
  },

  // NO TASK SELECTED
  emptyContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  emptyIcon: {
    width: 65,
    height: 65,
    borderRadius: 19,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyDescription: {
    color: '#64748B',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
  },

  // FOOTER
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 22,
  },
});
