
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../../services/supabase';
import type {
  MaintenanceTask,
  MaintenanceActivity,
  Profile,
} from '../../types/database';

const ACTIVITIES: MaintenanceActivity[] = [
  'Solar Module Cleaning',
  'Grass Cutting',
  'Under-table Cleaning',
];

const ACTIVITY_ICONS: Record<
  MaintenanceActivity,
  keyof typeof Ionicons.glyphMap
> = {
  'Solar Module Cleaning': 'sunny-outline',
  'Grass Cutting': 'leaf-outline',
  'Under-table Cleaning': 'construct-outline',
};

const getActivityIcon = (
  activity: string
): keyof typeof Ionicons.glyphMap => {
  if (activity in ACTIVITY_ICONS) {
    return ACTIVITY_ICONS[activity as MaintenanceActivity];
  }

  return 'construct-outline';
};

const formatDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const displayDate = (dateString: string) => {
  if (!dateString) return '';

  const [year, month, day] = dateString.split('-');

  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  ).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

const getStatusStyle = (status: string) => {
  switch (status.toLowerCase()) {
    case 'completed':
      return {
        backgroundColor: '#DCFCE7',
        color: '#15803D',
      };

    case 'in_progress':
      return {
        backgroundColor: '#DBEAFE',
        color: '#2563EB',
      };

    case 'submitted':
      return {
        backgroundColor: '#FEF3C7',
        color: '#B45309',
      };

    default:
      return {
        backgroundColor: '#F1F5F9',
        color: '#64748B',
      };
  }
};

export default function AssignmentScreen() {
  const [personnel, setPersonnel] = useState<Profile[]>([]);
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);

  const [selectedPersonnel, setSelectedPersonnel] = useState('');
  const [activity, setActivity] = useState<MaintenanceActivity>(
    ACTIVITIES[0]
  );
  const [description, setDescription] = useState('');
  const [area, setArea] = useState('');
  const [deadline, setDeadline] = useState('');

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date());

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const saveLock = useRef(false);
  const refreshLock = useRef(false);

  const fetchData = useCallback(async () => {
    try {
      setError('');

      const [personnelResult, tasksResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('role', 'utility_personnel')
          .order('full_name', { ascending: true }),

        supabase
          .from('maintenance_tasks')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      if (personnelResult.error) {
        throw personnelResult.error;
      }

      if (tasksResult.error) {
        throw tasksResult.error;
      }

      setPersonnel((personnelResult.data ?? []) as Profile[]);
      setTasks((tasksResult.data ?? []) as MaintenanceTask[]);
    } catch (err: unknown) {
      console.error('ASSIGNMENT SCREEN ERROR:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load assignment data.'
      );
    } finally {
      setIsLoading(false);
      setRefreshing(false);
      refreshLock.current = false;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchData();
    }, [fetchData])
  );

  const openDatePicker = () => {
    const initialDate = deadline
      ? new Date(`${deadline}T00:00:00`)
      : new Date();

    setPickerDate(
      Number.isNaN(initialDate.getTime())
        ? new Date()
        : initialDate
    );

    setShowDatePicker(true);
  };

  const handleDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }

    if (event.type === 'set' && selectedDate) {
      setDeadline(formatDate(selectedDate));
      setError('');
      setSuccess('');
    }
  };

  const handleAssignTask = async () => {
    if (saveLock.current) return;

    setError('');
    setSuccess('');

    if (!selectedPersonnel) {
      const message = 'Please select a Utility Personnel account.';
      setError(message);
      Alert.alert('Missing Personnel', message);
      return;
    }

    const personnelExists = personnel.some(
      (person) => person.id === selectedPersonnel
    );

    if (!personnelExists) {
      const message =
        'The selected Utility Personnel account is invalid. Please select again.';
      setError(message);
      Alert.alert('Invalid Selection', message);
      return;
    }

    if (!activity) {
      const message = 'Please select a maintenance activity.';
      setError(message);
      Alert.alert('Missing Activity', message);
      return;
    }

    if (!description.trim()) {
      const message = 'Please enter the task instructions.';
      setError(message);
      Alert.alert('Missing Description', message);
      return;
    }

    if (!area.trim()) {
      const message = 'Please enter the maintenance area.';
      setError(message);
      Alert.alert('Missing Area', message);
      return;
    }

    if (!deadline) {
      const message = 'Please select a task deadline.';
      setError(message);
      Alert.alert('Missing Deadline', message);
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      const message = 'Please select a valid deadline.';
      setError(message);
      Alert.alert('Invalid Deadline', message);
      return;
    }

    const parsedDate = new Date(`${deadline}T00:00:00`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      formatDate(parsedDate) !== deadline
    ) {
      const message = 'Please select a valid calendar date.';
      setError(message);
      Alert.alert('Invalid Date', message);
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (parsedDate < today) {
      const message = 'The task deadline cannot be in the past.';
      setError(message);
      Alert.alert('Invalid Deadline', message);
      return;
    }

    try {
      saveLock.current = true;
      setIsSaving(true);

      const {
        data: userData,
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!userData.user) {
        throw new Error('Please sign in again.');
      }

      const { error: insertError } = await supabase
        .from('maintenance_tasks')
        .insert({
          assigned_to: selectedPersonnel,
          assigned_by: userData.user.id,
          activity,
          description: description.trim(),
          area: area.trim(),
          deadline,
          status: 'pending',
        });

      if (insertError) throw insertError;

      setSelectedPersonnel('');
      setActivity(ACTIVITIES[0]);
      setDescription('');
      setArea('');
      setDeadline('');

      setSuccess('Maintenance task assigned successfully.');

      await fetchData();

      Alert.alert(
        'Success',
        'Maintenance task assigned successfully.'
      );
    } catch (err: unknown) {
      console.error('ASSIGN TASK ERROR:', err);

      const message =
        err instanceof Error
          ? err.message
          : 'Unable to assign maintenance task.';

      setError(message);
      Alert.alert('Assignment Failed', message);
    } finally {
      saveLock.current = false;
      setIsSaving(false);
    }
  };

  const handleRefresh = () => {
    if (refreshLock.current || saveLock.current) return;

    refreshLock.current = true;
    setRefreshing(true);

    void fetchData();
  };

  const renderTask = (task: MaintenanceTask) => {
    const assignedPerson = personnel.find(
      (person) => person.id === task.assigned_to
    );

    const statusStyle = getStatusStyle(task.status);

    return (
      <View key={task.id} style={styles.taskCard}>
        <View style={styles.taskHeader}>
          <View style={styles.taskIcon}>
            <Ionicons
              name={getActivityIcon(task.activity)}
              size={21}
              color="#166534"
            />
          </View>

          <View style={styles.taskTitleContainer}>
            <Text style={styles.taskTitle}>{task.activity}</Text>
            <Text style={styles.taskArea}>{task.area}</Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusStyle.backgroundColor },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: statusStyle.color },
              ]}
            >
              {task.status.replace('_', ' ')}
            </Text>
          </View>
        </View>

        <View style={styles.taskDivider} />

        <View style={styles.taskDetailRow}>
          <Ionicons
            name="person-outline"
            size={16}
            color="#64748B"
          />

          <Text style={styles.taskDetail}>
            Assigned to: {assignedPerson?.full_name ?? 'Personnel'}
          </Text>
        </View>

        <View style={styles.taskDetailRow}>
          <Ionicons
            name="calendar-outline"
            size={16}
            color="#64748B"
          />

          <Text style={styles.taskDetail}>
            Deadline: {task.deadline}
          </Text>
        </View>

        <View style={styles.taskDescriptionBox}>
          <Text style={styles.taskDescriptionLabel}>
            Task Instructions
          </Text>

          <Text style={styles.taskDescription}>
            {task.description}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#166534']}
            tintColor="#166534"
          />
        }
      >
        <View style={styles.pageHeader}>
          <View style={styles.pageHeadingContainer}>
            <Text style={styles.heading}>Task Assignment</Text>

            <Text style={styles.subtitle}>
              Assign maintenance activities to Utility Personnel.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="clipboard-outline"
              size={24}
              color="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.formCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderIcon}>
              <Ionicons
                name="person-add-outline"
                size={21}
                color="#166534"
              />
            </View>

            <View>
              <Text style={styles.sectionTitle}>
                Assign New Task
              </Text>

              <Text style={styles.cardSubtitle}>
                Provide the task details and select personnel.
              </Text>
            </View>
          </View>

          <Text style={styles.label}>
            Select Utility Personnel
            <Text style={styles.required}> *</Text>
          </Text>

          {personnel.length === 0 ? (
            <View style={styles.helperBox}>
              <Ionicons
                name="information-circle-outline"
                size={19}
                color="#64748B"
              />

              <Text style={styles.helperText}>
                No Utility Personnel accounts found.
              </Text>
            </View>
          ) : (
            <View style={styles.personnelList}>
              {personnel.map((person) => {
                const selected = selectedPersonnel === person.id;

                return (
                  <TouchableOpacity
                    key={person.id}
                    style={[
                      styles.personOption,
                      selected && styles.selectedPerson,
                    ]}
                    onPress={() => {
                      setSelectedPersonnel(person.id);
                      setError('');
                      setSuccess('');
                    }}
                    activeOpacity={0.8}
                    disabled={isSaving}
                  >
                    <View
                      style={[
                        styles.personIcon,
                        selected && styles.selectedPersonIcon,
                      ]}
                    >
                      <Ionicons
                        name="person"
                        size={18}
                        color={selected ? '#166534' : '#64748B'}
                      />
                    </View>

                    <View style={styles.personTextContainer}>
                      <Text
                        style={[
                          styles.personName,
                          selected && styles.selectedPersonText,
                        ]}
                      >
                        {person.full_name}
                      </Text>

                      <Text style={styles.personRole}>
                        Utility Personnel
                      </Text>
                    </View>

                    <Ionicons
                      name={
                        selected
                          ? 'checkmark-circle'
                          : 'ellipse-outline'
                      }
                      size={21}
                      color={selected ? '#166534' : '#CBD5E1'}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <Text style={styles.label}>
            Maintenance Activity
            <Text style={styles.required}> *</Text>
          </Text>

          <View style={styles.activityOptions}>
            {ACTIVITIES.map((item) => {
              const selected = activity === item;

              return (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.activityOption,
                    selected && styles.selectedActivity,
                  ]}
                  onPress={() => {
                    setActivity(item);
                    setError('');
                    setSuccess('');
                  }}
                  activeOpacity={0.8}
                  disabled={isSaving}
                >
                  <View
                    style={[
                      styles.activityIcon,
                      selected && styles.selectedActivityIcon,
                    ]}
                  >
                    <Ionicons
                      name={ACTIVITY_ICONS[item]}
                      size={19}
                      color={selected ? '#166534' : '#64748B'}
                    />
                  </View>

                  <Text
                    style={[
                      styles.activityOptionText,
                      selected && styles.selectedActivityText,
                    ]}
                  >
                    {item}
                  </Text>

                  {selected && (
                    <Ionicons
                      name="checkmark-circle"
                      size={19}
                      color="#166534"
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>
            Task Description
            <Text style={styles.required}> *</Text>
          </Text>

          <View
            style={[
              styles.inputContainer,
              styles.textAreaContainer,
            ]}
          >
            <Ionicons
              name="document-text-outline"
              size={19}
              color="#94A3B8"
              style={styles.textAreaIcon}
            />

            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Enter task instructions"
              placeholderTextColor="#94A3B8"
              multiline
              textAlignVertical="top"
              value={description}
              onChangeText={(value) => {
                setDescription(value);
                setError('');
                setSuccess('');
              }}
              editable={!isSaving}
              maxLength={1000}
            />
          </View>

          <Text style={styles.label}>
            Maintenance Area
            <Text style={styles.required}> *</Text>
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons
              name="location-outline"
              size={19}
              color="#94A3B8"
            />

            <TextInput
              style={styles.input}
              placeholder="Enter maintenance area"
              placeholderTextColor="#94A3B8"
              value={area}
              onChangeText={(value) => {
                setArea(value);
                setError('');
                setSuccess('');
              }}
              editable={!isSaving}
              maxLength={100}
            />
          </View>

          <Text style={styles.label}>
            Deadline
            <Text style={styles.required}> *</Text>
          </Text>

          <TouchableOpacity
            style={styles.datePickerButton}
            onPress={openDatePicker}
            activeOpacity={0.8}
            disabled={isSaving}
          >
            <Ionicons
              name="calendar-outline"
              size={19}
              color="#94A3B8"
            />

            <Text
              style={[
                styles.datePickerText,
                !deadline && styles.datePlaceholder,
              ]}
            >
              {deadline
                ? displayDate(deadline)
                : 'Select task deadline'}
            </Text>

            <Ionicons
              name="chevron-down"
              size={18}
              color="#64748B"
            />
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={pickerDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              minimumDate={new Date(
                new Date().getFullYear(),
                new Date().getMonth(),
                new Date().getDate()
              )}
              onChange={handleDateChange}
            />
          )}

          <Text style={styles.dateHint}>
            Select the date when this task should be completed.
          </Text>

          {!!error && (
            <View style={styles.messageBoxError}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color="#DC2626"
              />

              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {!!success && (
            <View style={styles.messageBoxSuccess}>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color="#15803D"
              />

              <Text style={styles.successText}>{success}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.assignButton,
              (isSaving || personnel.length === 0) &&
                styles.disabledButton,
            ]}
            onPress={handleAssignTask}
            disabled={isSaving || personnel.length === 0}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name="clipboard-outline"
                  size={20}
                  color="#FFFFFF"
                />

                <Text style={styles.assignButtonText}>
                  Assign Task
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.sectionTitle}>Assigned Tasks</Text>

            <Text style={styles.cardSubtitle}>
              View tasks assigned to Utility Personnel.
            </Text>
          </View>

          <View style={styles.countBadge}>
            <Text style={styles.countText}>{tasks.length}</Text>
          </View>
        </View>

        {isLoading ? (
          <ActivityIndicator
            size="large"
            color="#166534"
            style={styles.loader}
          />
        ) : error && tasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="alert-circle-outline"
              size={28}
              color="#DC2626"
            />

            <Text style={styles.emptyTitle}>
              Unable to Load Tasks
            </Text>

            <Text style={styles.emptyText}>
              Check your connection and pull down to try again.
            </Text>
          </View>
        ) : tasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="clipboard-outline"
                size={30}
                color="#166534"
              />
            </View>

            <Text style={styles.emptyTitle}>
              No Assigned Tasks Yet
            </Text>

            <Text style={styles.emptyText}>
              Tasks assigned to Utility Personnel will appear here.
            </Text>
          </View>
        ) : (
          <View>{tasks.map(renderTask)}</View>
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
    paddingBottom: 35,
  },
  pageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  pageHeadingContainer: {
    flex: 1,
  },
  heading: {
    fontSize: 25,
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
  formCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 27,
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
  },
  cardHeaderIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 9,
    marginTop: 10,
  },
  required: {
    color: '#DC2626',
  },
  personnelList: {
    gap: 9,
    marginBottom: 10,
  },
  personOption: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  selectedPerson: {
    backgroundColor: '#F0FDF4',
    borderColor: '#166534',
  },
  personIcon: {
    width: 37,
    height: 37,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedPersonIcon: {
    backgroundColor: '#DCFCE7',
  },
  personTextContainer: {
    flex: 1,
  },
  personName: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '700',
  },
  selectedPersonText: {
    color: '#166534',
    fontWeight: '800',
  },
  personRole: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  helperBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    marginBottom: 10,
  },
  helperText: {
    color: '#64748B',
    fontSize: 11,
    flex: 1,
  },
  activityOptions: {
    gap: 9,
    marginBottom: 10,
  },
  activityOption: {
    minHeight: 55,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 10,
  },
  selectedActivity: {
    backgroundColor: '#F0FDF4',
    borderColor: '#166534',
  },
  activityIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedActivityIcon: {
    backgroundColor: '#DCFCE7',
  },
  activityOptionText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  selectedActivityText: {
    color: '#166534',
    fontWeight: '800',
  },
  inputContainer: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 11,
    paddingHorizontal: 9,
  },
  textAreaContainer: {
    minHeight: 110,
    alignItems: 'flex-start',
    paddingTop: 13,
  },
  textAreaIcon: {
    marginTop: 2,
  },
  textArea: {
    minHeight: 90,
    paddingTop: 0,
  },
  datePickerButton: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  datePickerText: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
  datePlaceholder: {
    color: '#94A3B8',
  },
  dateHint: {
    color: '#94A3B8',
    fontSize: 10,
    marginTop: -10,
    marginBottom: 17,
  },
  messageBoxError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    padding: 11,
    borderRadius: 9,
    marginBottom: 12,
    gap: 8,
  },
  messageBoxSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 11,
    borderRadius: 9,
    marginBottom: 12,
    gap: 8,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    flex: 1,
  },
  successText: {
    color: '#15803D',
    fontSize: 12,
    flex: 1,
  },
  assignButton: {
    minHeight: 51,
    backgroundColor: '#166534',
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 5,
  },
  disabledButton: {
    opacity: 0.6,
  },
  assignButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  countBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  countText: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '800',
  },
  taskCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  taskIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskTitleContainer: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  taskArea: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  taskDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 13,
  },
  taskDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  taskDetail: {
    fontSize: 11,
    color: '#64748B',
    flex: 1,
  },
  taskDescriptionBox: {
    backgroundColor: '#F8FAFC',
    padding: 11,
    borderRadius: 9,
    marginTop: 3,
  },
  taskDescriptionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginBottom: 5,
  },
  taskDescription: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 18,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyIcon: {
    width: 55,
    height: 55,
    borderRadius: 17,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '800',
    marginTop: 10,
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
  },
  loader: {
    marginVertical: 25,
  },
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 25,
  },
});
