
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../../services/supabase';
import type {
  MaintenanceSchedule,
  MaintenanceActivity,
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

const formatDateForDatabase = (date: Date) => {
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

const formatScheduleDate = (dateString: string) => {
  const [year, month, day] = dateString.split('-');

  const parsedDate = new Date(
    Number(year),
    Number(month) - 1,
    Number(day)
  );

  if (Number.isNaN(parsedDate.getTime())) return dateString;

  return parsedDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export default function SchedulingScreen() {
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);

  const [activity, setActivity] = useState<MaintenanceActivity>(
    ACTIVITIES[0]
  );
  const [area, setArea] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [description, setDescription] = useState('');

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickerDate, setPickerDate] = useState(new Date());

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Synchronous protection against duplicate submissions.
  const saveLock = useRef(false);
  const refreshLock = useRef(false);

  // Load schedules from Supabase.
  const fetchSchedules = useCallback(async () => {
    try {
      setError('');

      const { data, error: fetchError } = await supabase
        .from('maintenance_schedules')
        .select('*')
        .order('scheduled_date', { ascending: true });

      if (fetchError) throw fetchError;

      setSchedules((data ?? []) as MaintenanceSchedule[]);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load maintenance schedules.'
      );
    } finally {
      setIsLoading(false);
      setRefreshing(false);
      refreshLock.current = false;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchSchedules();
    }, [fetchSchedules])
  );

  // Open the native calendar.
  const openDatePicker = () => {
    const initialDate = scheduledDate
      ? new Date(`${scheduledDate}T00:00:00`)
      : new Date();

    setPickerDate(
      Number.isNaN(initialDate.getTime()) ? new Date() : initialDate
    );

    setShowDatePicker(true);
  };

  // Handle selected calendar date.
  const handleDateChange = (
    event: DateTimePickerEvent,
    selectedDate?: Date
  ) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }

    if (event.type === 'set' && selectedDate) {
      setScheduledDate(formatDateForDatabase(selectedDate));
      setError('');
      setSuccess('');
    }
  };

  // Create a maintenance schedule.
  const handleCreateSchedule = async () => {
    if (saveLock.current) return;

    setError('');
    setSuccess('');

    // Validate required fields.
    if (!area.trim() || !scheduledDate || !description.trim()) {
      setError('Please complete all required fields.');
      return;
    }

    // Validate date format.
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      setError('Please select a valid scheduled date.');
      return;
    }

    // Validate actual calendar date.
    const parsedDate = new Date(`${scheduledDate}T00:00:00`);

    if (
      Number.isNaN(parsedDate.getTime()) ||
      formatDateForDatabase(parsedDate) !== scheduledDate
    ) {
      setError('Please select a valid calendar date.');
      return;
    }

    // Prevent past dates.
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (parsedDate < today) {
      setError('The scheduled date cannot be in the past.');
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
        .from('maintenance_schedules')
        .insert({
          activity,
          area: area.trim(),
          scheduled_date: scheduledDate,
          description: description.trim(),
          status: 'scheduled',
          created_by: userData.user.id,
        });

      if (insertError) throw insertError;

      setArea('');
      setScheduledDate('');
      setDescription('');
      setActivity(ACTIVITIES[0]);

      setSuccess('Maintenance schedule created successfully.');

      await fetchSchedules();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create maintenance schedule.'
      );
    } finally {
      saveLock.current = false;
      setIsSaving(false);
    }
  };

  // Pull-to-refresh with duplicate-refresh protection.
  const handleRefresh = () => {
    if (refreshLock.current || saveLock.current) return;

    refreshLock.current = true;
    setRefreshing(true);
    void fetchSchedules();
  };

  // Schedule card.
  const renderSchedule = (item: MaintenanceSchedule) => {
    const icon =
      ACTIVITY_ICONS[item.activity] ?? 'calendar-outline';

    return (
      <View key={item.id} style={styles.scheduleCard}>
        <View style={styles.scheduleHeader}>
          <View style={styles.scheduleIcon}>
            <Ionicons name={icon} size={21} color="#166534" />
          </View>

          <View style={styles.scheduleHeading}>
            <Text style={styles.activityText}>{item.activity}</Text>
            <Text style={styles.areaText}>{item.area}</Text>
          </View>

          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        </View>

        <View style={styles.scheduleDivider} />

        <View style={styles.detailRow}>
          <Ionicons
            name="calendar-outline"
            size={16}
            color="#64748B"
          />

          <Text style={styles.detailLabel}>Scheduled Date</Text>

          <Text style={styles.detailValue}>
            {formatScheduleDate(item.scheduled_date)}
          </Text>
        </View>

        <View style={styles.descriptionBox}>
          <Text style={styles.descriptionLabel}>Instructions</Text>
          <Text style={styles.descriptionText}>
            {item.description}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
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
      {/* PAGE HEADER */}
      <View style={styles.pageHeader}>
        <View style={styles.pageHeaderText}>
          <Text style={styles.greeting}>MANAGEMENT</Text>

          <Text style={styles.title}>
            Maintenance Scheduling
          </Text>

          <Text style={styles.subtitle}>
            Plan and organize preventive maintenance activities.
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Ionicons name="calendar" size={24} color="#FFFFFF" />
        </View>
      </View>

      {/* SCHEDULE SUMMARY */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryIcon}>
          <Ionicons
            name="calendar-outline"
            size={22}
            color="#166534"
          />
        </View>

        <View style={styles.summaryInfo}>
          <Text style={styles.summaryTitle}>
            Total Maintenance Schedules
          </Text>

          <Text style={styles.summarySubtitle}>
            Saved preventive maintenance activities
          </Text>
        </View>

        <Text style={styles.summaryCount}>{schedules.length}</Text>
      </View>

      {/* CREATE SCHEDULE FORM */}
      <View style={styles.formCard}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Create New Schedule
            </Text>

            <Text style={styles.sectionSubtitle}>
              Enter the maintenance details below.
            </Text>
          </View>

          <View style={styles.formIcon}>
            <Ionicons
              name="add-circle-outline"
              size={21}
              color="#166534"
            />
          </View>
        </View>

        {/* ACTIVITY */}
        <Text style={styles.label}>
          Maintenance Activity
          <Text style={styles.required}> *</Text>
        </Text>

        <View style={styles.activityGrid}>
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
                    styles.activityOptionIcon,
                    selected && styles.selectedActivityIcon,
                  ]}
                >
                  <Ionicons
                    name={ACTIVITY_ICONS[item]}
                    size={21}
                    color={selected ? '#FFFFFF' : '#166534'}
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
                    size={18}
                    color="#166534"
                    style={styles.selectedCheck}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* AREA */}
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
            placeholder="e.g. Area 1"
            placeholderTextColor="#94A3B8"
            value={area}
            onChangeText={(value) => {
              setArea(value);
              setError('');
              setSuccess('');
            }}
            editable={!isSaving}
          />
        </View>

        {/* SCHEDULED DATE */}
        <Text style={styles.label}>
          Scheduled Date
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
              !scheduledDate && styles.datePlaceholder,
            ]}
          >
            {scheduledDate
              ? displayDate(scheduledDate)
              : 'Select scheduled date'}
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
            minimumDate={
              new Date(
                new Date().getFullYear(),
                new Date().getMonth(),
                new Date().getDate()
              )
            }
            onChange={handleDateChange}
          />
        )}

        <Text style={styles.dateHint}>
          Select a date from the calendar.
        </Text>

        {/* INSTRUCTIONS */}
        <Text style={styles.label}>
          Instructions / Description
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
            placeholder="Enter maintenance instructions or activity details..."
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

        {/* ERROR MESSAGE */}
        {!!error && (
          <View style={styles.messageBoxError}>
            <Ionicons
              name="alert-circle-outline"
              size={19}
              color="#DC2626"
            />

            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* SUCCESS MESSAGE */}
        {!!success && (
          <View style={styles.messageBoxSuccess}>
            <Ionicons
              name="checkmark-circle-outline"
              size={19}
              color="#15803D"
            />

            <Text style={styles.successText}>{success}</Text>
          </View>
        )}

        {/* CREATE BUTTON */}
        <TouchableOpacity
          style={[
            styles.saveButton,
            isSaving && styles.disabledButton,
          ]}
          onPress={handleCreateSchedule}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          {isSaving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons
                name="add-circle-outline"
                size={20}
                color="#FFFFFF"
              />

              <Text style={styles.saveButtonText}>
                Create Schedule
              </Text>

              <Ionicons
                name="arrow-forward"
                size={18}
                color="#FFFFFF"
              />
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* SCHEDULE LIST */}
      <View style={styles.listHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            Scheduled Maintenance
          </Text>

          <Text style={styles.sectionSubtitle}>
            View your saved maintenance schedules.
          </Text>
        </View>

        <View style={styles.listCount}>
          <Text style={styles.listCountText}>
            {schedules.length}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color="#166534" />

          <Text style={styles.loadingText}>
            Loading schedules...
          </Text>
        </View>
      ) : schedules.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="calendar-clear-outline"
              size={30}
              color="#166534"
            />
          </View>

          <Text style={styles.emptyTitle}>No Schedules Yet</Text>

          <Text style={styles.emptyText}>
            Your created maintenance schedules will appear here.
          </Text>
        </View>
      ) : (
        <View>{schedules.map(renderSchedule)}</View>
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
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 35,
  },
  pageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  pageHeaderText: {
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
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 6,
    lineHeight: 18,
  },
  headerIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: '#166534',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    marginBottom: 22,
  },
  summaryIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  summaryInfo: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  summarySubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  summaryCount: {
    fontSize: 23,
    fontWeight: '800',
    color: '#166534',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 25,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 21,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 5,
  },
  formIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 9,
  },
  required: {
    color: '#DC2626',
  },
  activityGrid: {
    gap: 9,
    marginBottom: 21,
  },
  activityOption: {
    minHeight: 61,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  selectedActivity: {
    backgroundColor: '#F0FDF4',
    borderColor: '#16A34A',
  },
  activityOptionIcon: {
    width: 37,
    height: 37,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
  },
  selectedActivityIcon: {
    backgroundColor: '#166534',
  },
  activityOptionText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  selectedActivityText: {
    color: '#166534',
    fontWeight: '800',
  },
  selectedCheck: {
    marginLeft: 7,
  },
  inputContainer: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    marginBottom: 17,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 12,
  },
  datePickerButton: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    marginBottom: 16,
    gap: 10,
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
    fontSize: 10,
    color: '#94A3B8',
    marginTop: -10,
    marginBottom: 17,
  },
  textAreaContainer: {
    minHeight: 110,
    alignItems: 'flex-start',
    paddingTop: 12,
  },
  textAreaIcon: {
    marginTop: 2,
  },
  textArea: {
    minHeight: 90,
    paddingTop: 0,
  },
  messageBoxError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 12,
    marginBottom: 13,
  },
  errorText: {
    flex: 1,
    color: '#B91C1C',
    fontSize: 11,
    lineHeight: 17,
  },
  messageBoxSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    padding: 12,
    marginBottom: 13,
  },
  successText: {
    flex: 1,
    color: '#15803D',
    fontSize: 11,
    lineHeight: 17,
  },
  saveButton: {
    minHeight: 51,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#166534',
    paddingHorizontal: 16,
    borderRadius: 11,
    marginTop: 5,
  },
  disabledButton: {
    opacity: 0.7,
  },
  saveButtonText: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    marginHorizontal: 10,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  listCount: {
    minWidth: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  listCountText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#166534',
  },
  scheduleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    marginBottom: 12,
  },
  scheduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scheduleIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 11,
  },
  scheduleHeading: {
    flex: 1,
  },
  activityText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  areaText: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#15803D',
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
    textTransform: 'capitalize',
  },
  scheduleDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 13,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  detailLabel: {
    flex: 1,
    fontSize: 11,
    color: '#64748B',
  },
  detailValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  descriptionBox: {
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 10,
  },
  descriptionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  descriptionText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 18,
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    padding: 25,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 10,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 15,
    padding: 25,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 57,
    height: 57,
    borderRadius: 17,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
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
    marginTop: 6,
  },
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 20,
  },
});
