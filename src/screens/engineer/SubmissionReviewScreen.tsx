import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../../services/supabase';
import type {
  MaintenanceSubmission,
  ChecklistResponse,
  SubmissionPhoto,
} from '../../types/database';

interface SubmissionRecord extends MaintenanceSubmission {
  checklist_responses: ChecklistResponse[];
  submission_photos: SubmissionPhoto[];
}

interface SubmissionTaskDetails {
  activity: string;
  area: string;
  assignedPersonnel: string;
  status: string;
}

export default function SubmissionReviewScreen() {
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [taskDetails, setTaskDetails] = useState<
    Record<string, SubmissionTaskDetails>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchSubmissions = useCallback(async () => {
    try {
      setError('');

      const { data, error: fetchError } = await supabase
        .from('maintenance_submissions')
        .select(`
          *,
          checklist_responses (*),
          submission_photos (*)
        `)
        .order('submitted_at', { ascending: false });

      if (fetchError) throw fetchError;

      const records = (data ?? []) as SubmissionRecord[];

      const taskIds = [
        ...new Set(
          records
            .map((submission) => submission.task_id)
            .filter((id): id is string => Boolean(id))
        ),
      ];

      const details: Record<string, SubmissionTaskDetails> = {};

      if (taskIds.length > 0) {
        const { data: taskData, error: taskError } = await supabase
          .from('maintenance_tasks')
          .select('id, activity, area, assigned_to, status')
          .in('id', taskIds);

        if (taskError) throw taskError;

        const tasks = taskData ?? [];

        const personnelIds = [
          ...new Set(
            tasks
              .map((task) => task.assigned_to)
              .filter((id): id is string => Boolean(id))
          ),
        ];

        const personnelNames: Record<string, string> = {};

        if (personnelIds.length > 0) {
          const { data: profiles, error: profileError } = await supabase
            .from('profiles')
            .select('id, full_name')
            .in('id', personnelIds);

          if (profileError) throw profileError;

          for (const profile of profiles ?? []) {
            personnelNames[profile.id] =
              profile.full_name || 'Unavailable';
          }
        }

        for (const task of tasks) {
          details[task.id] = {
            activity: task.activity || 'Unavailable',
            area: task.area || 'Unavailable',
            assignedPersonnel:
              personnelNames[task.assigned_to] || 'Unavailable',
            status: task.status || 'pending',
          };
        }
      }

      // Keep only submissions whose maintenance tasks
      // have not yet been marked as completed.
      const activeSubmissions = records.filter(
        (submission) =>
          details[submission.task_id]?.status !== 'completed'
      );

      setTaskDetails(details);
      setSubmissions(activeSubmissions);

      // Load photos only for active submissions.
      const urls: Record<string, string> = {};

      for (const submission of activeSubmissions) {
        for (const photo of submission.submission_photos ?? []) {
          const { data: signedData, error: signedError } =
            await supabase.storage
              .from('maintenance-evidence')
              .createSignedUrl(photo.storage_path, 3600);

          if (signedError) {
            console.error(
              'Unable to create signed photo URL:',
              signedError.message
            );
            continue;
          }

          if (signedData?.signedUrl) {
            urls[photo.id] = signedData.signedUrl;
          }
        }
      }

      setPhotoUrls(urls);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to load submissions.';

      setError(message);
      console.error('SUBMISSION LOAD ERROR:', err);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchSubmissions();
    }, [fetchSubmissions])
  );

  // REVIEW OR REQUEST REVISION
  const updateSubmission = async (
    submission: SubmissionRecord,
    status: 'reviewed' | 'needs_revision'
  ) => {
    if (!submission.task_id) {
      Alert.alert(
        'Missing Task',
        'This submission has no linked maintenance task.'
      );
      return;
    }

    const isReview = status === 'reviewed';

    Alert.alert(
      isReview ? 'Confirm Review' : 'Request Revision',
      isReview
        ? 'Are you sure you want to approve this submission? You can mark the maintenance task completed separately.'
        : 'Are you sure you want to request a revision? The maintenance task will return to In Progress.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isReview ? 'Mark Reviewed' : 'Request Revision',
          style: isReview ? 'default' : 'destructive',
          onPress: async () => {
            if (updatingId !== null) return;

            setUpdatingId(submission.id);
            setError('');

            try {
              const { data: updatedSubmission, error: submissionError } =
                await supabase
                  .from('maintenance_submissions')
                  .update({
                    submission_status: status,
                    reviewed_at: new Date().toISOString(),
                  })
                  .eq('id', submission.id)
                  .eq('submission_status', 'submitted')
                  .select('id');

              if (submissionError) throw submissionError;

              if (!updatedSubmission || updatedSubmission.length === 0) {
                throw new Error(
                  'This submission has already been reviewed or updated. Please refresh the screen.'
                );
              }

              // A reviewed task remains submitted until the
              // Site Engineer explicitly marks it completed.
              const newTaskStatus = isReview
                ? 'submitted'
                : 'in_progress';

              const { error: taskError } = await supabase
                .from('maintenance_tasks')
                .update({
                  status: newTaskStatus,
                })
                .eq('id', submission.task_id);

              if (taskError) {
                throw new Error(
                  `Submission status was updated, but the task status could not be updated: ${taskError.message}`
                );
              }

              await fetchSubmissions();

              Alert.alert(
                isReview ? 'Submission Reviewed' : 'Revision Requested',
                isReview
                  ? 'The submission has been reviewed. You can now mark the maintenance task as completed.'
                  : 'The submission needs revision. The maintenance task has been returned to In Progress.'
              );
            } catch (err) {
              const message =
                err instanceof Error
                  ? err.message
                  : 'Unable to update submission.';

              setError(message);
              Alert.alert('Update Failed', message);
              console.error('SUBMISSION UPDATE ERROR:', err);
            } finally {
              setUpdatingId(null);
            }
          },
        },
      ]
    );
  };

  // MARK TASK COMPLETED
  const completePreviouslyReviewedTask = async (
    submission: SubmissionRecord
  ) => {
    if (!submission.task_id) {
      Alert.alert(
        'Missing Task',
        'This submission has no linked maintenance task.'
      );
      return;
    }

    Alert.alert(
      'Complete Maintenance Task',
      'Do you want to mark this maintenance task as completed? The submission will then disappear from the active review list, but its records will remain saved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Mark Completed',
          onPress: async () => {
            if (updatingId !== null) return;

            setUpdatingId(submission.id);
            setError('');

            try {
              const { data: updatedTask, error: taskError } =
                await supabase
                  .from('maintenance_tasks')
                  .update({ status: 'completed' })
                  .eq('id', submission.task_id)
                  .select('id');

              if (taskError) throw taskError;

              if (!updatedTask || updatedTask.length === 0) {
                throw new Error(
                  'The maintenance task could not be updated. Please check your permissions and try again.'
                );
              }

              await fetchSubmissions();

              Alert.alert(
                'Task Completed',
                'The maintenance task has been completed. Its submission and evidence remain saved in the database.'
              );
            } catch (err) {
              const message =
                err instanceof Error
                  ? err.message
                  : 'Unable to complete task.';

              setError(message);
              Alert.alert('Update Failed', message);
              console.error('TASK STATUS UPDATE ERROR:', err);
            } finally {
              setUpdatingId(null);
            }
          },
        },
      ]
    );
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'reviewed':
        return {
          backgroundColor: '#DCFCE7',
          color: '#15803D',
          icon: 'checkmark-circle' as const,
          label: 'Reviewed',
        };

      case 'needs_revision':
        return {
          backgroundColor: '#FEF3C7',
          color: '#B45309',
          icon: 'alert-circle' as const,
          label: 'Needs Revision',
        };

      default:
        return {
          backgroundColor: '#DBEAFE',
          color: '#2563EB',
          icon: 'time-outline' as const,
          label: 'Submitted',
        };
    }
  };

  const renderSubmission = (submission: SubmissionRecord) => {
    const checklist = submission.checklist_responses ?? [];
    const photos = submission.submission_photos ?? [];
    const isUpdating = updatingId === submission.id;
    const statusStyle = getStatusStyle(submission.submission_status);
    const taskInfo = taskDetails[submission.task_id];

    const completedCount = checklist.filter(
      (item) => item.is_completed
    ).length;

    return (
      <View key={submission.id} style={styles.submissionCard}>
        {/* SUBMISSION HEADER */}
        <View style={styles.submissionHeader}>
          <View style={styles.submissionIcon}>
            <Ionicons
              name="document-text-outline"
              size={22}
              color="#166534"
            />
          </View>

          <View style={styles.submissionTitleContainer}>
            <Text style={styles.submissionTitle}>
              Submission #{submission.id.slice(0, 8)}
            </Text>

            <Text style={styles.submissionDate}>
              {new Date(submission.submitted_at).toLocaleString()}
            </Text>
          </View>
        </View>

        {/* MAINTENANCE TASK DETAILS */}
        <View style={styles.taskDetailsCard}>
          <Text style={styles.taskDetailsHeading}>
            Maintenance Task Details
          </Text>

          <View style={styles.detailRow}>
            <Ionicons
              name="construct-outline"
              size={16}
              color="#166534"
            />
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>
                Maintenance Activity
              </Text>
              <Text style={styles.detailValue}>
                {taskInfo?.activity || 'Unavailable'}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons
              name="person-outline"
              size={16}
              color="#166534"
            />
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>
                Assigned Personnel
              </Text>
              <Text style={styles.detailValue}>
                {taskInfo?.assignedPersonnel || 'Unavailable'}
              </Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Ionicons
              name="location-outline"
              size={16}
              color="#166534"
            />
            <View style={styles.detailTextContainer}>
              <Text style={styles.detailLabel}>
                Designated Area
              </Text>
              <Text style={styles.detailValue}>
                {taskInfo?.area || 'Unavailable'}
              </Text>
            </View>
          </View>
        </View>

        {/* STATUS */}
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Submission Status</Text>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusStyle.backgroundColor },
            ]}
          >
            <Ionicons
              name={statusStyle.icon}
              size={14}
              color={statusStyle.color}
            />
            <Text
              style={[
                styles.statusText,
                { color: statusStyle.color },
              ]}
            >
              {statusStyle.label}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* CHECKLIST */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <Ionicons
              name="checkbox-outline"
              size={18}
              color="#166534"
            />
          </View>

          <View style={styles.sectionHeadingContainer}>
            <Text style={styles.sectionTitle}>
              Checklist Responses
            </Text>
            <Text style={styles.sectionSubtitle}>
              Review completed maintenance activities.
            </Text>
          </View>

          <View style={styles.progressBadge}>
            <Text style={styles.progressText}>
              {completedCount}/{checklist.length}
            </Text>
          </View>
        </View>

        {checklist.length === 0 ? (
          <View style={styles.emptySection}>
            <Text style={styles.emptySectionText}>
              No checklist responses found.
            </Text>
          </View>
        ) : (
          checklist.map((item) => (
            <View key={item.id} style={styles.checklistItem}>
              <Ionicons
                name={
                  item.is_completed
                    ? 'checkmark-circle'
                    : 'close-circle'
                }
                size={19}
                color={item.is_completed ? '#15803D' : '#DC2626'}
              />

              <Text style={styles.checklistText}>
                {item.item_description}
              </Text>

              <Text
                style={[
                  styles.checklistStatus,
                  item.is_completed
                    ? styles.completedText
                    : styles.incompleteText,
                ]}
              >
                {item.is_completed ? 'Done' : 'Incomplete'}
              </Text>
            </View>
          ))
        )}

        {/* PHOTO EVIDENCE */}
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <Ionicons
              name="images-outline"
              size={18}
              color="#166534"
            />
          </View>

          <View style={styles.sectionHeadingContainer}>
            <Text style={styles.sectionTitle}>Photo Evidence</Text>
            <Text style={styles.sectionSubtitle}>
              Photos submitted as proof of maintenance.
            </Text>
          </View>

          <View style={styles.progressBadge}>
            <Text style={styles.progressText}>
              {photos.length}
            </Text>
          </View>
        </View>

        {photos.length === 0 ? (
          <View style={styles.emptySection}>
            <Ionicons
              name="image-outline"
              size={22}
              color="#94A3B8"
            />
            <Text style={styles.emptySectionText}>
              No photo evidence found.
            </Text>
          </View>
        ) : (
          <View style={styles.photoContainer}>
            {photos.map((photo) => (
              <View key={photo.id} style={styles.photoWrapper}>
                {photoUrls[photo.id] ? (
                  <Image
                    source={{ uri: photoUrls[photo.id] }}
                    style={styles.evidencePhoto}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons
                      name="image-outline"
                      size={24}
                      color="#94A3B8"
                    />
                    <Text style={styles.placeholderText}>
                      Photo unavailable
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}

        {/* REVIEW ACTIONS */}
        {submission.submission_status === 'submitted' && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.reviewButton}
              onPress={() =>
                void updateSubmission(submission, 'reviewed')
              }
              disabled={updatingId !== null}
              activeOpacity={0.8}
            >
              {isUpdating ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={17}
                    color="#FFFFFF"
                  />
                  <Text style={styles.buttonText}>Mark Reviewed</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.revisionButton}
              onPress={() =>
                void updateSubmission(submission, 'needs_revision')
              }
              disabled={updatingId !== null}
              activeOpacity={0.8}
            >
              <Ionicons
                name="refresh-circle-outline"
                size={17}
                color="#FFFFFF"
              />
              <Text style={styles.buttonText}>Needs Revision</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* MARK TASK COMPLETED */}
        {submission.submission_status === 'reviewed' && (
          <TouchableOpacity
            style={styles.completeButton}
            onPress={() =>
              void completePreviouslyReviewedTask(submission)
            }
            disabled={updatingId !== null}
            activeOpacity={0.8}
          >
            {isUpdating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name="checkmark-done-circle-outline"
                  size={19}
                  color="#FFFFFF"
                />
                <Text style={styles.buttonText}>
                  Mark Task Completed
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {isUpdating && (
          <ActivityIndicator
            color="#166534"
            style={styles.updateLoader}
          />
        )}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#166534" />
        <Text style={styles.loadingText}>
          Loading submissions...
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void fetchSubmissions();
            }}
            colors={['#166534']}
            tintColor="#166534"
          />
        }
      >
        {/* PAGE HEADER */}
        <View style={styles.pageHeader}>
          <View style={styles.pageHeadingContainer}>
            <Text style={styles.heading}>Submission Review</Text>
            <Text style={styles.subtitle}>
              Review maintenance checklists and photo evidence.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="document-attach-outline"
              size={24}
              color="#FFFFFF"
            />
          </View>
        </View>

        {/* SUMMARY */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}>
            <Ionicons
              name="documents-outline"
              size={23}
              color="#166534"
            />
          </View>

          <View style={styles.summaryTextContainer}>
            <Text style={styles.summaryTitle}>
              Active Maintenance Submissions
            </Text>
            <Text style={styles.summaryDescription}>
              {submissions.length} active submission
              {submissions.length === 1 ? '' : 's'} available for review.
            </Text>
          </View>

          <Text style={styles.summaryCount}>
            {submissions.length}
          </Text>
        </View>

        {!!error && (
          <View style={styles.errorContainer}>
            <Ionicons
              name="alert-circle-outline"
              size={19}
              color="#DC2626"
            />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* SUBMISSION LIST */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Submitted Records</Text>
          <Text style={styles.listSubtitle}>
            Latest submissions appear first.
          </Text>
        </View>

        {submissions.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="checkmark-done-circle-outline"
                size={30}
                color="#166534"
              />
            </View>

            <Text style={styles.emptyTitle}>
              No Active Submissions
            </Text>

            <Text style={styles.emptyText}>
              New maintenance submissions from Utility Personnel will
              appear here. Completed tasks are no longer displayed in
              this active review list.
            </Text>
          </View>
        ) : (
          submissions.map(renderSubmission)
        )}

        <Text style={styles.footer}>
          SolarCare Maintenance Management System
        </Text>
      </ScrollView>
    </SafeAreaView>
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
  pageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  pageHeadingContainer: {
    flex: 1,
  },
  heading: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 6,
    lineHeight: 18,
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
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  summaryIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  summaryTextContainer: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  summaryDescription: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  summaryCount: {
    fontSize: 23,
    fontWeight: '800',
    color: '#166534',
    marginLeft: 8,
  },
  listHeader: {
    marginBottom: 14,
  },
  listTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  listSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  submissionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  submissionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  submissionIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  submissionTitleContainer: {
    flex: 1,
  },
  submissionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  submissionDate: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 5,
  },
  taskDetailsCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    padding: 13,
    marginBottom: 15,
  },
  taskDetailsHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 11,
    gap: 9,
  },
  detailTextContainer: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10,
    color: '#94A3B8',
    marginBottom: 3,
  },
  detailValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  sectionIcon: {
    width: 33,
    height: 33,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  sectionHeadingContainer: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 3,
  },
  progressBadge: {
    minWidth: 32,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 7,
  },
  progressText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#166534',
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  checklistText: {
    flex: 1,
    fontSize: 11,
    color: '#334155',
    lineHeight: 17,
  },
  checklistStatus: {
    fontSize: 9,
    fontWeight: '800',
  },
  completedText: {
    color: '#15803D',
  },
  incompleteText: {
    color: '#DC2626',
  },
  emptySection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 13,
    borderRadius: 9,
    marginBottom: 12,
  },
  emptySectionText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  photoContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 8,
  },
  photoWrapper: {
    width: '31%',
    aspectRatio: 1,
  },
  evidencePhoto: {
    width: '100%',
    height: '100%',
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  photoPlaceholder: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 5,
    gap: 5,
  },
  placeholderText: {
    fontSize: 9,
    color: '#64748B',
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 9,
    marginTop: 19,
  },
  reviewButton: {
    flex: 1,
    minHeight: 46,
    backgroundColor: '#166534',
    paddingHorizontal: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  revisionButton: {
    flex: 1,
    minHeight: 46,
    backgroundColor: '#B45309',
    paddingHorizontal: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  completeButton: {
    minHeight: 48,
    backgroundColor: '#166534',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    marginTop: 19,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
  },
  updateLoader: {
    marginTop: 12,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 27,
    borderRadius: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 17,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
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
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 11,
    flex: 1,
    lineHeight: 17,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    color: '#64748B',
    marginTop: 12,
    fontSize: 12,
  },
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 22,
  },
});