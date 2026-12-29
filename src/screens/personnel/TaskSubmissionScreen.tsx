
import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../../services/supabase';
import { useMyTasks } from './MyTasksContext';

type EvidencePhoto = {
  name: string;
  storage_path: string;
  signedUrl: string | null;
};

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

function getErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error;

  if (error && typeof error === 'object') {
    const value = error as {
      message?: string;
      details?: string;
      hint?: string;
      code?: string;
    };

    return [
      value.message,
      value.details,
      value.hint ? `Hint: ${value.hint}` : '',
      value.code ? `Code: ${value.code}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return 'An unexpected error occurred.';
}

function formatDeadline(dateString: string) {
  if (!dateString) return 'No deadline specified';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return dateString;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function TaskSubmissionScreen() {
  const {
    selectedTask,
    setSelectedTask,
    completedItems,
    setCompletedItems,
  } = useMyTasks();

  const [photos, setPhotos] = useState<EvidencePhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const submissionLock = useRef(false);
  const photoLoadLock = useRef(false);
  const mountedRef = useRef(true);

  const checklistItems = selectedTask
    ? CHECKLISTS[selectedTask.activity] ?? []
    : [];

  const completedCount = useMemo(
    () =>
      checklistItems.filter(
        (_, index) => completedItems[index] === true
      ).length,
    [checklistItems, completedItems]
  );

  const allCompleted =
    checklistItems.length > 0 &&
    completedCount === checklistItems.length;

  const progressPercentage =
    checklistItems.length > 0
      ? Math.round(
          (completedCount / checklistItems.length) * 100
        )
      : 0;

  const loadPhotos = useCallback(async () => {
    if (!selectedTask) {
      setPhotos([]);
      setError('');
      return;
    }

    if (photoLoadLock.current) return;

    photoLoadLock.current = true;

    try {
      setLoadingPhotos(true);
      setError('');

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error('Please log in again.');

      const folderPath = `${user.id}/${selectedTask.id}`;

      const { data, error: listError } = await supabase.storage
        .from('maintenance-evidence')
        .list(folderPath);

      if (listError) throw listError;

      const imageFiles = (data ?? []).filter(
        (file) =>
          file.name &&
          !file.name.startsWith('.') &&
          /\.(jpg|jpeg|png|webp|gif|heic)$/i.test(file.name)
      );

      const photoResults = await Promise.all(
        imageFiles.map(async (file) => {
          const storagePath = `${folderPath}/${file.name}`;

          const {
            data: signedData,
            error: signedError,
          } = await supabase.storage
            .from('maintenance-evidence')
            .createSignedUrl(storagePath, 3600);

          if (signedError) {
            console.error('Signed URL error:', signedError);
          }

          return {
            name: file.name,
            storage_path: storagePath,
            signedUrl: signedData?.signedUrl ?? null,
          };
        })
      );

      if (mountedRef.current) {
        setPhotos(photoResults);
      }
    } catch (err: unknown) {
      console.error('Photo loading error:', err);

      if (mountedRef.current) {
        setError(getErrorMessage(err));
        setPhotos([]);
      }
    } finally {
      photoLoadLock.current = false;

      if (mountedRef.current) {
        setLoadingPhotos(false);
      }
    }
  }, [selectedTask]);

  useFocusEffect(
    useCallback(() => {
      mountedRef.current = true;
      void loadPhotos();

      return () => {
        mountedRef.current = false;
      };
    }, [loadPhotos])
  );

  const submitTask = async () => {
    if (submissionLock.current) return;

    if (!selectedTask) {
      Alert.alert(
        'No Task Selected',
        'Please select a maintenance task from Assigned Tasks first.'
      );
      return;
    }

    if (checklistItems.length === 0) {
      Alert.alert(
        'Checklist Unavailable',
        'No checklist is configured for this activity.'
      );
      return;
    }

    if (!allCompleted) {
      Alert.alert(
        'Incomplete Checklist',
        'Please complete all checklist items in Digital Checklist before submitting.'
      );
      return;
    }

    if (loadingPhotos) {
      Alert.alert(
        'Please Wait',
        'Uploaded photo evidence is still loading.'
      );
      return;
    }

    if (error) {
      Alert.alert(
        'Photo Evidence Error',
        'Please resolve the photo loading issue before submitting.'
      );
      return;
    }

    if (photos.length === 0) {
      Alert.alert(
        'Photo Evidence Required',
        'Please upload at least one photo using the Photo Evidence feature.'
      );
      return;
    }

    if (photos.some((photo) => !photo.storage_path)) {
      Alert.alert(
        'Invalid Photo Evidence',
        'One or more uploaded photos could not be verified. Please reload the photos.'
      );
      return;
    }

    submissionLock.current = true;

    let currentStep = 'Checking user session';
    let submissionId: string | null = null;
    let submissionCreated = false;

    try {
      setSubmitting(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error('Please log in again.');

      currentStep = 'Checking maintenance task status';

      const {
        data: latestTask,
        error: latestTaskError,
      } = await supabase
        .from('maintenance_tasks')
        .select('id, status')
        .eq('id', selectedTask.id)
        .eq('assigned_to', user.id)
        .maybeSingle();

      if (latestTaskError) throw latestTaskError;

      if (!latestTask) {
        throw new Error(
          'This task could not be found or is no longer assigned to your account.'
        );
      }

      if (
        latestTask.status !== 'pending' &&
        latestTask.status !== 'in_progress'
      ) {
        Alert.alert(
          'Task Cannot Be Submitted',
          latestTask.status === 'completed'
            ? 'This maintenance task has already been completed and reviewed.'
            : latestTask.status === 'submitted'
              ? 'This maintenance task has already been submitted and is awaiting review.'
              : `This task cannot be submitted because its current status is "${latestTask.status}".`
        );
        return;
      }

      currentStep = 'Creating maintenance submission';

      const {
        data: submission,
        error: submissionError,
      } = await supabase
        .from('maintenance_submissions')
        .insert({
          task_id: selectedTask.id,
          submitted_by: user.id,
          submission_status: 'submitted',
          submitted_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (submissionError) throw submissionError;

      if (!submission) {
        throw new Error('The submission record was not returned.');
      }

      submissionId = submission.id;
      submissionCreated = true;

      currentStep = 'Saving checklist responses';

      const checklistRows = checklistItems.map((item, index) => ({
        submission_id: submission.id,
        item_description: item,
        is_completed: completedItems[index] === true,
      }));

      const { error: checklistError } = await supabase
        .from('checklist_responses')
        .insert(checklistRows);

      if (checklistError) throw checklistError;

      currentStep = 'Saving photo evidence records';

      const photoRows = photos.map((photo) => ({
        submission_id: submission.id,
        storage_path: photo.storage_path,
      }));

      const { error: photoError } = await supabase
        .from('submission_photos')
        .insert(photoRows);

      if (photoError) throw photoError;

      currentStep = 'Updating maintenance task status';

      const {
        data: updatedTask,
        error: taskError,
      } = await supabase
        .from('maintenance_tasks')
        .update({ status: 'submitted' })
        .eq('id', selectedTask.id)
        .eq('assigned_to', user.id)
        .in('status', ['pending', 'in_progress'])
        .select('id')
        .maybeSingle();

      if (taskError) throw taskError;

      if (!updatedTask) {
        throw new Error(
          'The submission details were saved, but the task status could not be updated. Please contact the Site Engineer before submitting again.'
        );
      }

      setSelectedTask(null);
      setCompletedItems({});
      setPhotos([]);
      setError('');

      Alert.alert(
        'Submission Successful',
        'Your maintenance checklist and photo evidence have been submitted to the Site Engineer for review.'
      );
    } catch (err: unknown) {
      const details = getErrorMessage(err);

      console.error('TASK SUBMISSION ERROR:', {
        step: currentStep,
        submissionId,
        error: err,
      });

      const partialMessage = submissionCreated
        ? '\n\nA submission record may already exist. Do not submit again until its status has been checked.'
        : '';

      Alert.alert(
        `Submission Failed: ${currentStep}`,
        `${details}${partialMessage}`
      );
    } finally {
      submissionLock.current = false;

      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  if (!selectedTask) {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name="document-text-outline"
            size={35}
            color="#166534"
          />
        </View>

        <Text style={styles.emptyTitle}>
          No Task Selected
        </Text>

        <Text style={styles.emptyDescription}>
          Please go to Assigned Tasks and select a maintenance
          task before submitting your work.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Task Submission</Text>
            <Text style={styles.subtitle}>
              Review your completed maintenance activities and
              photo evidence before submitting them for review.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="document-text-outline"
              size={24}
              color="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="clipboard-outline"
                size={19}
                color="#166534"
              />
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>
                Submission Details
              </Text>
              <Text style={styles.sectionSubtitle}>
                Review your assigned maintenance task.
              </Text>
            </View>
          </View>

          <View style={styles.detailBlock}>
            <Text style={styles.detailLabel}>
              MAINTENANCE ACTIVITY
            </Text>
            <Text style={styles.detailValue}>
              {selectedTask.activity}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <View style={styles.detailItem}>
              <Ionicons
                name="location-outline"
                size={16}
                color="#64748B"
              />
              <View style={styles.detailItemText}>
                <Text style={styles.smallLabel}>Assigned Area</Text>
                <Text style={styles.smallValue}>
                  {selectedTask.area}
                </Text>
              </View>
            </View>

            <View style={styles.detailItem}>
              <Ionicons
                name="calendar-outline"
                size={16}
                color="#64748B"
              />
              <View style={styles.detailItemText}>
                <Text style={styles.smallLabel}>Deadline</Text>
                <Text style={styles.smallValue}>
                  {formatDeadline(selectedTask.deadline)}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.readyBadge}>
            <Ionicons
              name="checkmark-circle"
              size={14}
              color="#15803D"
            />
            <Text style={styles.readyText}>
              Selected maintenance task
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="checkbox-outline"
                size={20}
                color="#166534"
              />
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>
                Completed Checklist
              </Text>
              <Text style={styles.sectionSubtitle}>
                Review your completed maintenance activities.
              </Text>
            </View>

            <View style={styles.countBadge}>
              <Text style={styles.countText}>
                {completedCount}/{checklistItems.length}
              </Text>
            </View>
          </View>

          <View style={styles.progressValueRow}>
            <Text style={styles.progressPercentage}>
              {progressPercentage}%
            </Text>
            <Text style={styles.progressStatus}>
              {allCompleted
                ? 'All activities completed'
                : 'Incomplete'}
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

          {checklistItems.length === 0 ? (
            <Text style={styles.muted}>
              No checklist is configured for this activity.
            </Text>
          ) : (
            checklistItems.map((item, index) => {
              const isCompleted = completedItems[index] === true;

              return (
                <View
                  key={`${selectedTask.id}-${index}`}
                  style={styles.checkItem}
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
                        size={15}
                        color="#FFFFFF"
                      />
                    )}
                  </View>

                  <View style={styles.checkContent}>
                    <Text style={styles.checkNumber}>
                      ACTIVITY {index + 1}
                    </Text>
                    <Text style={styles.checkText}>{item}</Text>
                  </View>

                  <View
                    style={[
                      styles.statusIcon,
                      !isCompleted && styles.incompleteStatus,
                    ]}
                  >
                    <Ionicons
                      name={
                        isCompleted
                          ? 'checkmark-circle'
                          : 'alert-circle-outline'
                      }
                      size={17}
                      color={isCompleted ? '#15803D' : '#D97706'}
                    />
                  </View>
                </View>
              );
            })
          )}

          {allCompleted && (
            <View style={styles.checklistSuccess}>
              <Ionicons
                name="checkmark-circle"
                size={17}
                color="#15803D"
              />
              <Text style={styles.checklistSuccessText}>
                All checklist activities are completed.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="images-outline"
                size={20}
                color="#166534"
              />
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>Photo Evidence</Text>
              <Text style={styles.sectionSubtitle}>
                Photos attached to your maintenance task.
              </Text>
            </View>

            <View style={styles.countBadge}>
              <Text style={styles.countText}>{photos.length}</Text>
            </View>
          </View>

          {loadingPhotos ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator
                size="large"
                color="#166534"
              />
              <Text style={styles.muted}>
                Loading uploaded photos...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.errorBox}>
              <Ionicons
                name="alert-circle-outline"
                size={21}
                color="#DC2626"
              />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity
                onPress={() => void loadPhotos()}
                style={styles.retryButton}
                disabled={loadingPhotos || submitting}
              >
                <Text style={styles.retryText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : photos.length === 0 ? (
            <View style={styles.noPhotoBox}>
              <Ionicons
                name="image-outline"
                size={30}
                color="#94A3B8"
              />
              <Text style={styles.noPhotoTitle}>
                No Uploaded Photos
              </Text>
              <Text style={styles.noPhotoDescription}>
                Upload photo evidence first using the Photo Evidence
                section.
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.photoGrid}>
                {photos.map((photo) =>
                  photo.signedUrl ? (
                    <View
                      key={photo.storage_path}
                      style={styles.photoWrapper}
                    >
                      <Image
                        source={{ uri: photo.signedUrl }}
                        style={styles.photo}
                        resizeMode="cover"
                      />
                      <View style={styles.photoCheck}>
                        <Ionicons
                          name="checkmark-circle"
                          size={17}
                          color="#15803D"
                        />
                      </View>
                    </View>
                  ) : (
                    <View
                      key={photo.storage_path}
                      style={styles.photoUnavailable}
                    >
                      <Ionicons
                        name="image-outline"
                        size={23}
                        color="#94A3B8"
                      />
                      <Text style={styles.unavailableText}>
                        Preview unavailable
                      </Text>
                    </View>
                  )
                )}
              </View>

              <View style={styles.photoSuccess}>
                <Ionicons
                  name="checkmark-circle"
                  size={15}
                  color="#15803D"
                />
                <Text style={styles.photoSuccessText}>
                  {photos.length} uploaded photo(s) found.
                </Text>
              </View>
            </>
          )}
        </View>

        <View style={styles.reminderCard}>
          <View style={styles.reminderIcon}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color="#166534"
            />
          </View>

          <View style={styles.reminderContent}>
            <Text style={styles.reminderTitle}>
              Before You Submit
            </Text>
            <Text style={styles.reminderText}>
              Make sure all checklist activities are completed
              and at least one photo has been uploaded. Your
              submission will be sent to the Site Engineer for review.
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.submitButton,
            (submitting || loadingPhotos || !!error) &&
              styles.disabledButton,
          ]}
          disabled={submitting || loadingPhotos || !!error}
          onPress={() => void submitTask()}
          activeOpacity={0.85}
        >
          {submitting ? (
            <>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.submitText}>
                Submitting Maintenance Task...
              </Text>
            </>
          ) : (
            <>
              <Ionicons
                name="cloud-upload-outline"
                size={20}
                color="#FFFFFF"
              />
              <Text style={styles.submitText}>
                Submit Maintenance Task
              </Text>
              <Ionicons
                name="arrow-forward"
                size={18}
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
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 40 },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 21,
  },
  headerText: { flex: 1 },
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    marginBottom: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
    gap: 10,
  },
  sectionIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeading: { flex: 1 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 4,
  },
  countBadge: {
    minWidth: 35,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
  },
  countText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
  },
  detailBlock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
  },
  detailLabel: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.6,
    marginBottom: 5,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  detailRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  detailItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  detailItemText: { flex: 1 },
  smallLabel: { fontSize: 9, color: '#94A3B8' },
  smallValue: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 15,
  },
  readyText: {
    fontSize: 9,
    color: '#15803D',
    fontWeight: '700',
  },
  progressValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 9,
  },
  progressPercentage: {
    fontSize: 26,
    fontWeight: '800',
    color: '#166534',
  },
  progressStatus: {
    fontSize: 9,
    color: '#64748B',
    marginBottom: 5,
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#15803D',
    borderRadius: 8,
  },
  checkItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 10,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkedBox: {
    backgroundColor: '#15803D',
    borderColor: '#15803D',
  },
  checkContent: { flex: 1 },
  checkNumber: {
    fontSize: 8,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 5,
  },
  checkText: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 17,
  },
  statusIcon: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  incompleteStatus: { opacity: 0.8 },
  checklistSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    padding: 11,
    backgroundColor: '#F0FDF4',
    borderRadius: 9,
    marginTop: 10,
  },
  checklistSuccessText: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoWrapper: {
    width: '47%',
    aspectRatio: 1,
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
  },
  photoCheck: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoUnavailable: {
    width: '47%',
    aspectRatio: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  unavailableText: {
    fontSize: 9,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
  },
  photoSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    padding: 10,
    borderRadius: 9,
    marginTop: 12,
  },
  photoSuccessText: {
    fontSize: 10,
    color: '#166534',
    fontWeight: '700',
  },
  loadingContainer: {
    paddingVertical: 22,
    alignItems: 'center',
  },
  noPhotoBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 11,
    padding: 23,
    alignItems: 'center',
  },
  noPhotoTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
    marginTop: 9,
  },
  noPhotoDescription: {
    fontSize: 10,
    color: '#94A3B8',
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 5,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 12,
    padding: 13,
    marginBottom: 16,
  },
  reminderIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },
  reminderContent: { flex: 1 },
  reminderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
  },
  reminderText: {
    fontSize: 10,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 5,
  },
  submitButton: {
    minHeight: 52,
    backgroundColor: '#166534',
    borderRadius: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 9,
  },
  disabledButton: { opacity: 0.6 },
  submitText: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 11,
    padding: 13,
    alignItems: 'center',
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 10,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 7,
  },
  retryButton: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#DCFCE7',
    borderRadius: 8,
  },
  retryText: {
    color: '#166534',
    fontSize: 10,
    fontWeight: '800',
  },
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
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 8,
  },
  muted: {
    color: '#64748B',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 7,
  },
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 22,
  },
});
