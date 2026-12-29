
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
import type { IssuePhoto, IssueStatus } from '../../types/database';

type IssuePhotoWithUrl = IssuePhoto & {
  signedUrl: string | null;
};

type Issue = {
  id: string;
  reported_by: string;
  description: string;
  area: string;
  status: IssueStatus;
  reported_at: string;
  updated_at: string;
  photos: IssuePhotoWithUrl[];
};

const STATUSES: IssueStatus[] = [
  'reported',
  'in_progress',
  'resolved',
];

function errorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null) {
    const e = error as Record<string, unknown>;

    return [
      e.message,
      e.details,
      e.hint,
      e.code ? `Code: ${e.code}` : null,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return error instanceof Error
    ? error.message
    : 'An unexpected error occurred.';
}

const getStatusInfo = (status: IssueStatus) => {
  switch (status) {
    case 'reported':
      return {
        label: 'Reported',
        color: '#DC2626',
        background: '#FEE2E2',
        icon: 'alert-circle-outline' as const,
      };

    case 'in_progress':
      return {
        label: 'In Progress',
        color: '#B45309',
        background: '#FEF3C7',
        icon: 'time-outline' as const,
      };

    case 'resolved':
      return {
        label: 'Resolved',
        color: '#15803D',
        background: '#DCFCE7',
        icon: 'checkmark-circle-outline' as const,
      };

    default:
      return {
        label: status,
        color: '#64748B',
        background: '#F1F5F9',
        icon: 'help-circle-outline' as const,
      };
  }
};

const formatDate = (dateString: string) => {
  if (!dateString) return 'Date unavailable';

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export default function IssueManagementScreen() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadIssues = useCallback(async () => {
    try {
      setError('');

      const { data: issueRows, error: issueError } = await supabase
        .from('maintenance_issues')
        .select('*')
        .order('reported_at', { ascending: false });

      if (issueError) {
        throw new Error(
          `Loading issues failed: ${errorMessage(issueError)}`
        );
      }

      const rows = issueRows ?? [];
      const issueIds = rows.map((issue) => issue.id);

      let photoRows: IssuePhoto[] = [];

      if (issueIds.length > 0) {
        const { data, error: photoError } = await supabase
          .from('issue_photos')
          .select('*')
          .in('issue_id', issueIds);

        if (photoError) {
          throw new Error(
            `Loading issue photos failed: ${errorMessage(photoError)}`
          );
        }

        photoRows = (data ?? []) as IssuePhoto[];
      }

      const result: Issue[] = await Promise.all(
        rows.map(async (issue) => {
          const matchingPhotos = photoRows.filter(
            (photo) => photo.issue_id === issue.id
          );

          const photos = await Promise.all(
            matchingPhotos.map(async (photo) => {
              const { data, error: signedError } =
                await supabase.storage
                  .from('maintenance-evidence')
                  .createSignedUrl(photo.storage_path, 3600);

              if (signedError) {
                console.error('PHOTO URL ERROR:', signedError);
              }

              return {
                ...photo,
                signedUrl: signedError
                  ? null
                  : data?.signedUrl ?? null,
              };
            })
          );

          return {
            ...issue,
            photos,
          } as Issue;
        })
      );

      setIssues(result);
    } catch (err) {
      const message = errorMessage(err);

      console.error('ISSUE MANAGEMENT LOAD ERROR:', message);
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadIssues();
    }, [loadIssues])
  );

  const refreshIssues = () => {
    setRefreshing(true);
    void loadIssues();
  };

  const updateStatus = async (
    issueId: string,
    newStatus: IssueStatus
  ) => {
    try {
      setUpdatingId(issueId);

      const { error: updateError } = await supabase
        .from('maintenance_issues')
        .update({
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', issueId);

      if (updateError) {
        throw updateError;
      }

      await loadIssues();

      Alert.alert(
        'Status Updated',
        `Issue status changed to ${getStatusInfo(newStatus).label}.`
      );
    } catch (err) {
      Alert.alert('Update Failed', errorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  };

  const confirmStatusUpdate = (
    issue: Issue,
    newStatus: IssueStatus
  ) => {
    const label = getStatusInfo(newStatus).label;

    Alert.alert(
      'Update Issue Status',
      `Are you sure you want to change this issue to "${label}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => {
            void updateStatus(issue.id, newStatus);
          },
        },
      ]
    );
  };

  const reportedCount = issues.filter(
    (issue) => issue.status === 'reported'
  ).length;

  const inProgressCount = issues.filter(
    (issue) => issue.status === 'in_progress'
  ).length;

  const resolvedCount = issues.filter(
    (issue) => issue.status === 'resolved'
  ).length;

  const renderIssue = (issue: Issue) => {
    const statusInfo = getStatusInfo(issue.status);
    const isUpdating = updatingId === issue.id;

    return (
      <View key={issue.id} style={styles.issueCard}>
        <View style={styles.issueHeader}>
          <View style={styles.issueIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={23}
              color="#166534"
            />
          </View>

          <View style={styles.issueHeading}>
            <Text style={styles.issueTitle}>Maintenance Issue</Text>
            <Text style={styles.issueId}>
              Report #{issue.id.slice(0, 8)}
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: statusInfo.background },
            ]}
          >
            <Ionicons
              name={statusInfo.icon}
              size={13}
              color={statusInfo.color}
            />
            <Text
              style={[
                styles.statusBadgeText,
                { color: statusInfo.color },
              ]}
            >
              {statusInfo.label}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.detailSection}>
          <View style={styles.detailIcon}>
            <Ionicons
              name="location-outline"
              size={17}
              color="#166534"
            />
          </View>

          <View style={styles.detailContent}>
            <Text style={styles.detailLabel}>Affected Area</Text>
            <Text style={styles.detailValue}>{issue.area}</Text>
          </View>
        </View>

        <View style={styles.descriptionContainer}>
          <Text style={styles.detailLabel}>Issue Description</Text>
          <Text style={styles.descriptionText}>
            {issue.description}
          </Text>
        </View>

        <View style={styles.detailSection}>
          <View style={styles.detailIcon}>
            <Ionicons
              name="calendar-outline"
              size={17}
              color="#166534"
            />
          </View>

          <View style={styles.detailContent}>
            <Text style={styles.detailLabel}>Reported Date</Text>
            <Text style={styles.detailValue}>
              {formatDate(issue.reported_at)}
            </Text>
          </View>
        </View>

        <View style={styles.photoSection}>
          <View style={styles.photoHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="images-outline"
                size={18}
                color="#166534"
              />
            </View>

            <View style={styles.photoHeading}>
              <Text style={styles.sectionTitle}>Photo Evidence</Text>
              <Text style={styles.sectionSubtitle}>
                Attached images from Utility Personnel.
              </Text>
            </View>

            <View style={styles.photoCount}>
              <Text style={styles.photoCountText}>
                {issue.photos.length}
              </Text>
            </View>
          </View>

          {issue.photos.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoList}
            >
              {issue.photos.map((photo) => (
                <View key={photo.id} style={styles.photoWrapper}>
                  {photo.signedUrl ? (
                    <Image
                      source={{ uri: photo.signedUrl }}
                      style={styles.photo}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.photoPlaceholder}>
                      <Ionicons
                        name="image-outline"
                        size={25}
                        color="#94A3B8"
                      />
                      <Text style={styles.photoPlaceholderText}>
                        Photo unavailable
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.noPhotosBox}>
              <Ionicons
                name="image-outline"
                size={19}
                color="#94A3B8"
              />
              <Text style={styles.noPhotos}>
                No photos attached.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.statusManagement}>
          <Text style={styles.statusManagementTitle}>
            Update Issue Status
          </Text>

          <Text style={styles.statusManagementSubtitle}>
            Select the current progress of this maintenance issue.
          </Text>

          <View style={styles.statusOptions}>
            {STATUSES.map((status) => {
              const option = getStatusInfo(status);
              const selected = issue.status === status;

              return (
                <TouchableOpacity
                  key={status}
                  style={[
                    styles.statusOption,
                    selected && {
                      backgroundColor: option.background,
                      borderColor: option.color,
                    },
                  ]}
                  disabled={isUpdating || selected}
                  onPress={() => confirmStatusUpdate(issue, status)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={
                      selected
                        ? 'checkmark-circle'
                        : option.icon
                    }
                    size={16}
                    color={option.color}
                  />

                  <Text
                    style={[
                      styles.statusOptionText,
                      selected && {
                        color: option.color,
                        fontWeight: '800',
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {isUpdating && (
            <View style={styles.updatingContainer}>
              <ActivityIndicator color="#166534" size="small" />
              <Text style={styles.updatingText}>
                Updating issue status...
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#166534" />
        <Text style={styles.loadingText}>
          Loading reported issues...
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
            onRefresh={refreshIssues}
            colors={['#166534']}
            tintColor="#166534"
          />
        }
      >
        <View style={styles.pageHeader}>
          <View style={styles.pageHeadingContainer}>
            <Text style={styles.heading}>Issue Management</Text>
            <Text style={styles.subtitle}>
              Review and manage maintenance issues reported by
              Utility Personnel.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="warning-outline"
              size={24}
              color="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryIcon}>
              <Ionicons
                name="analytics-outline"
                size={22}
                color="#166534"
              />
            </View>

            <View style={styles.summaryTextContainer}>
              <Text style={styles.summaryTitle}>
                Maintenance Issues
              </Text>
              <Text style={styles.summarySubtitle}>
                Overview of reported maintenance concerns.
              </Text>
            </View>

            <Text style={styles.totalCount}>{issues.length}</Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryStats}>
            <View style={styles.summaryStat}>
              <View style={styles.statDotReported} />
              <Text style={styles.statValue}>{reportedCount}</Text>
              <Text style={styles.statLabel}>Reported</Text>
            </View>

            <View style={styles.summaryStat}>
              <View style={styles.statDotProgress} />
              <Text style={styles.statValue}>{inProgressCount}</Text>
              <Text style={styles.statLabel}>In Progress</Text>
            </View>

            <View style={styles.summaryStat}>
              <View style={styles.statDotResolved} />
              <Text style={styles.statValue}>{resolvedCount}</Text>
              <Text style={styles.statLabel}>Resolved</Text>
            </View>
          </View>
        </View>

        {!!error && (
          <View style={styles.errorBox}>
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color="#DC2626"
            />

            <View style={styles.errorContent}>
              <Text style={styles.errorTitle}>
                Unable to Load Issues
              </Text>
              <Text style={styles.errorText}>{error}</Text>

              <TouchableOpacity onPress={refreshIssues}>
                <Text style={styles.retryText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.listTitle}>Reported Issues</Text>
            <Text style={styles.listSubtitle}>
              Latest reports appear first.
            </Text>
          </View>

          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>
              {issues.length}
            </Text>
          </View>
        </View>

        {!error && issues.length === 0 ? (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="checkmark-circle-outline"
                size={32}
                color="#166534"
              />
            </View>

            <Text style={styles.emptyTitle}>
              No Reported Issues
            </Text>

            <Text style={styles.emptyText}>
              Maintenance issues reported by Utility Personnel
              will appear here.
            </Text>
          </View>
        ) : (
          !error && issues.map(renderIssue)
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
    borderRadius: 15,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
  summaryTextContainer: {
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
  totalCount: {
    fontSize: 23,
    fontWeight: '800',
    color: '#166534',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 15,
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
  },
  statDotReported: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DC2626',
    marginBottom: 6,
  },
  statDotProgress: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D97706',
    marginBottom: 6,
  },
  statDotResolved: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
    marginBottom: 6,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 3,
  },

  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  countBadge: {
    minWidth: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  countBadgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#166534',
  },

  issueCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
  },
  issueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  issueIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  issueHeading: {
    flex: 1,
  },
  issueTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  issueId: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 15,
  },

  detailSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 13,
    gap: 10,
  },
  detailIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '700',
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  descriptionContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  descriptionText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 19,
    marginTop: 4,
  },

  photoSection: {
    marginTop: 4,
    marginBottom: 15,
  },
  photoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 11,
  },
  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },
  photoHeading: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 3,
  },
  photoCount: {
    minWidth: 29,
    height: 27,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 7,
  },
  photoCountText: {
    fontSize: 10,
    color: '#166534',
    fontWeight: '800',
  },
  photoList: {
    gap: 9,
  },
  photoWrapper: {
    width: 112,
    height: 105,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 7,
    gap: 5,
  },
  photoPlaceholderText: {
    color: '#64748B',
    fontSize: 9,
    textAlign: 'center',
  },
  noPhotosBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
  },
  noPhotos: {
    fontSize: 11,
    color: '#94A3B8',
  },

  statusManagement: {
    backgroundColor: '#F8FAFC',
    borderRadius: 11,
    padding: 12,
  },
  statusManagementTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusManagementSubtitle: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
    lineHeight: 16,
  },
  statusOptions: {
    gap: 8,
    marginTop: 12,
  },
  statusOption: {
    minHeight: 41,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    gap: 8,
  },
  statusOptionText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  updatingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  updatingText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '600',
  },

  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 27,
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
    color: '#94A3B8',
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 7,
  },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    backgroundColor: '#FEF2F2',
    borderRadius: 11,
    marginBottom: 17,
  },
  errorContent: {
    flex: 1,
  },
  errorTitle: {
    color: '#991B1B',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 5,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 11,
    lineHeight: 17,
  },
  retryText: {
    color: '#166534',
    fontWeight: '800',
    fontSize: 12,
    marginTop: 10,
  },

  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 22,
  },
});
