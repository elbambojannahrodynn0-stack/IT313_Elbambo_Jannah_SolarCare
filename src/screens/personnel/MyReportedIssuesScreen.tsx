
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { supabase } from '../../services/supabase';

type IssueStatus = 'reported' | 'in_progress' | 'resolved';

type MaintenanceIssue = {
  id: string;
  area: string;
  description: string;
  status: IssueStatus;
  reported_at: string;
  updated_at?: string;
};

type IssuePhoto = {
  issue_id: string;
  storage_path: string;
  signedUrl: string | null;
};

export default function MyReportedIssuesScreen() {
  const [issues, setIssues] = useState<MaintenanceIssue[]>([]);
  const [photos, setPhotos] = useState<IssuePhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadIssues = useCallback(async () => {
    try {
      setError('');

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) throw new Error('Please log in again.');

      const { data: issueData, error: issueError } = await supabase
        .from('maintenance_issues')
        .select('id, area, description, status, reported_at, updated_at')
        .eq('reported_by', user.id)
        .order('reported_at', { ascending: false });

      if (issueError) throw issueError;

      const loadedIssues = (issueData ?? []) as MaintenanceIssue[];

      setIssues(loadedIssues);

      if (loadedIssues.length === 0) {
        setPhotos([]);
        return;
      }

      const issueIds = loadedIssues.map((issue) => issue.id);

      const { data: photoData, error: photoError } = await supabase
        .from('issue_photos')
        .select('issue_id, storage_path')
        .in('issue_id', issueIds);

      if (photoError) throw photoError;

      const loadedPhotos = await Promise.all(
        (photoData ?? []).map(async (photo) => {
          const {
            data: signedData,
            error: signedError,
          } = await supabase.storage
            .from('maintenance-evidence')
            .createSignedUrl(photo.storage_path, 3600);

          if (signedError) {
            console.warn(
              'Unable to create issue photo URL:',
              signedError
            );
          }

          return {
            issue_id: photo.issue_id,
            storage_path: photo.storage_path,
            signedUrl: signedData?.signedUrl ?? null,
          };
        })
      );

      setPhotos(loadedPhotos);
    } catch (err) {
      console.error('My reported issues loading error:', err);

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your reported issues.'
      );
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

  const handleRefresh = () => {
    setRefreshing(true);
    void loadIssues();
  };

  const statusDetails = (status: IssueStatus) => {
    switch (status) {
      case 'reported':
        return {
          label: 'Reported',
          color: '#2563EB',
          background: '#EFF6FF',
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

  const formatDate = (date: string) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return date;
    }

    return parsedDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const summary = useMemo(
    () => ({
      reported: issues.filter((issue) => issue.status === 'reported').length,
      inProgress: issues.filter(
        (issue) => issue.status === 'in_progress'
      ).length,
      resolved: issues.filter((issue) => issue.status === 'resolved').length,
    }),
    [issues]
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#166534" />
        <Text style={styles.loadingText}>
          Loading your reported issues...
        </Text>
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
      {/* PAGE HEADER */}
      <View style={styles.pageHeader}>
        <View style={styles.headerText}>
          <Text style={styles.title}>My Reports</Text>

          <Text style={styles.subtitle}>
            Track the maintenance problems you have reported
            and monitor their current progress.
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

      {/* SUMMARY CARD */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryHeader}>
          <View style={styles.summaryIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={21}
              color="#166534"
            />
          </View>

          <View style={styles.summaryHeading}>
            <Text style={styles.summaryTitle}>
              Report Overview
            </Text>

            <Text style={styles.summarySubtitle}>
              Your submitted maintenance concerns
            </Text>
          </View>

          <Text style={styles.totalNumber}>
            {issues.length}
          </Text>
        </View>

        <View style={styles.summaryDivider} />

        <View style={styles.statusSummary}>
          <View style={styles.summaryStatusItem}>
            <View style={styles.statusDotBlue} />
            <Text style={styles.summaryStatusNumber}>
              {summary.reported}
            </Text>
            <Text style={styles.summaryStatusLabel}>
              Reported
            </Text>
          </View>

          <View style={styles.summaryStatusItem}>
            <View style={styles.statusDotOrange} />
            <Text style={styles.summaryStatusNumber}>
              {summary.inProgress}
            </Text>
            <Text style={styles.summaryStatusLabel}>
              In Progress
            </Text>
          </View>

          <View style={styles.summaryStatusItem}>
            <View style={styles.statusDotGreen} />
            <Text style={styles.summaryStatusNumber}>
              {summary.resolved}
            </Text>
            <Text style={styles.summaryStatusLabel}>
              Resolved
            </Text>
          </View>
        </View>
      </View>

      {/* REPORTED ISSUES HEADER */}
      <View style={styles.listHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            Reported Issues
          </Text>

          <Text style={styles.sectionSubtitle}>
            Your latest reports appear first.
          </Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>
            {issues.length}
          </Text>
        </View>
      </View>

      {/* ERROR STATE */}
      {error ? (
        <View style={styles.errorBox}>
          <Ionicons
            name="alert-circle-outline"
            size={23}
            color="#DC2626"
          />

          <Text style={styles.errorTitle}>
            Unable to Load Reports
          </Text>

          <Text style={styles.errorText}>
            {error}
          </Text>

          <Text
            style={styles.retryText}
            onPress={() => {
              setLoading(true);
              void loadIssues();
            }}
          >
            Try Again
          </Text>
        </View>
      ) : issues.length === 0 ? (
        /* EMPTY STATE */
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="file-tray-outline"
              size={35}
              color="#166534"
            />
          </View>

          <Text style={styles.emptyTitle}>
            No Reported Issues
          </Text>

          <Text style={styles.emptyDescription}>
            Your submitted maintenance concerns will appear
            here so you can monitor their status.
          </Text>
        </View>
      ) : (
        /* ISSUE CARDS */
        issues.map((issue, index) => {
          const issuePhotos = photos.filter(
            (photo) => photo.issue_id === issue.id
          );

          const status = statusDetails(issue.status);

          return (
            <View key={issue.id} style={styles.issueCard}>
              {/* CARD HEADER */}
              <View style={styles.cardHeader}>
                <View style={styles.issueIcon}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={21}
                    color="#166534"
                  />
                </View>

                <View style={styles.issueHeading}>
                  <Text style={styles.issueTitle}>
                    Maintenance Issue
                  </Text>

                  <Text style={styles.issueNumber}>
                    Report #{issue.id.slice(0, 8)}
                  </Text>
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

                  <Text
                    style={[
                      styles.statusText,
                      { color: status.color },
                    ]}
                  >
                    {status.label}
                  </Text>
                </View>
              </View>

              <View style={styles.cardDivider} />

              {/* AREA */}
              <View style={styles.detailRow}>
                <View style={styles.detailIcon}>
                  <Ionicons
                    name="location-outline"
                    size={17}
                    color="#64748B"
                  />
                </View>

                <View style={styles.detailContent}>
                  <Text style={styles.detailLabel}>
                    Affected Area
                  </Text>

                  <Text style={styles.detailValue}>
                    {issue.area}
                  </Text>
                </View>
              </View>

              {/* DESCRIPTION */}
              <View style={styles.descriptionBox}>
                <Text style={styles.detailLabel}>
                  Issue Description
                </Text>

                <Text style={styles.descriptionText}>
                  {issue.description}
                </Text>
              </View>

              {/* REPORTED DATE */}
              <View style={styles.detailRow}>
                <View style={styles.detailIcon}>
                  <Ionicons
                    name="calendar-outline"
                    size={17}
                    color="#64748B"
                  />
                </View>

                <View style={styles.detailContent}>
                  <Text style={styles.detailLabel}>
                    Reported Date
                  </Text>

                  <Text style={styles.detailValue}>
                    {formatDate(issue.reported_at)}
                  </Text>
                </View>
              </View>

              {/* UPDATED DATE */}
              {issue.updated_at ? (
                <View style={styles.detailRow}>
                  <View style={styles.detailIcon}>
                    <Ionicons
                      name="refresh-outline"
                      size={17}
                      color="#64748B"
                    />
                  </View>

                  <View style={styles.detailContent}>
                    <Text style={styles.detailLabel}>
                      Last Updated
                    </Text>

                    <Text style={styles.detailValue}>
                      {formatDate(issue.updated_at)}
                    </Text>
                  </View>
                </View>
              ) : null}

              {/* PHOTO EVIDENCE */}
              <View style={styles.photoSection}>
                <View style={styles.photoHeader}>
                  <View style={styles.detailIcon}>
                    <Ionicons
                      name="images-outline"
                      size={18}
                      color="#166534"
                    />
                  </View>

                  <View style={styles.detailContent}>
                    <Text style={styles.photoTitle}>
                      Photo Evidence
                    </Text>

                    <Text style={styles.detailLabel}>
                      Attached images from your report.
                    </Text>
                  </View>

                  <View style={styles.photoCount}>
                    <Text style={styles.photoCountText}>
                      {issuePhotos.length}
                    </Text>
                  </View>
                </View>

                {issuePhotos.length > 0 ? (
                  <View style={styles.photoGrid}>
                    {issuePhotos.map((photo) =>
                      photo.signedUrl ? (
                        <Image
                          key={photo.storage_path}
                          source={{ uri: photo.signedUrl }}
                          style={styles.photo}
                          resizeMode="cover"
                        />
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

                          <Text style={styles.photoUnavailableText}>
                            Preview unavailable
                          </Text>
                        </View>
                      )
                    )}
                  </View>
                ) : (
                  <Text style={styles.noPhotoText}>
                    No photo attached to this report.
                  </Text>
                )}
              </View>

              {/* STATUS FOOTER */}
              <View
                style={[
                  styles.statusFooter,
                  { backgroundColor: status.background },
                ]}
              >
                <Ionicons
                  name={status.icon}
                  size={16}
                  color={status.color}
                />

                <Text
                  style={[
                    styles.statusFooterText,
                    { color: status.color },
                  ]}
                >
                  {issue.status === 'reported'
                    ? 'Your report is awaiting attention from the Site Engineer.'
                    : issue.status === 'in_progress'
                    ? 'The Site Engineer is currently working on this issue.'
                    : 'This maintenance issue has been marked as resolved.'}
                </Text>
              </View>
            </View>
          );
        })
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
    fontSize: 11,
  },

  // PAGE HEADER
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 19,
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

  // SUMMARY CARD
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 15,
    padding: 15,
    marginBottom: 23,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryHeading: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  summarySubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 4,
  },
  totalNumber: {
    fontSize: 25,
    fontWeight: '800',
    color: '#166534',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  statusSummary: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  summaryStatusItem: {
    flex: 1,
    alignItems: 'center',
  },
  statusDotBlue: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563EB',
    marginBottom: 6,
  },
  statusDotOrange: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D97706',
    marginBottom: 6,
  },
  statusDotGreen: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
    marginBottom: 6,
  },
  summaryStatusNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  summaryStatusLabel: {
    fontSize: 9,
    color: '#64748B',
    marginTop: 3,
  },

  // LIST HEADER
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 13,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 4,
  },
  countBadge: {
    minWidth: 34,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
  },
  countText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
  },

  // ISSUE CARD
  issueCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    marginBottom: 15,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  issueIcon: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  issueHeading: {
    flex: 1,
  },
  issueTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  issueNumber: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 9,
    fontWeight: '800',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 13,
  },

  // ISSUE DETAILS
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 13,
  },
  detailIcon: {
    width: 31,
    height: 31,
    borderRadius: 9,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 9,
    color: '#94A3B8',
  },
  detailValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginTop: 4,
  },
  descriptionBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 11,
    marginBottom: 13,
  },
  descriptionText: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 18,
    marginTop: 6,
  },

  // PHOTO EVIDENCE
  photoSection: {
    marginTop: 2,
  },
  photoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 11,
  },
  photoTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  photoCount: {
    minWidth: 29,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 7,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  photoCountText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  photo: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  photoUnavailable: {
    width: 100,
    height: 100,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 6,
  },
  photoUnavailableText: {
    color: '#64748B',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 5,
  },
  noPhotoText: {
    fontSize: 10,
    color: '#94A3B8',
    paddingVertical: 9,
  },

  // STATUS FOOTER
  statusFooter: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 11,
    borderRadius: 9,
    marginTop: 14,
  },
  statusFooterText: {
    flex: 1,
    fontSize: 9,
    lineHeight: 15,
    fontWeight: '600',
  },

  // EMPTY AND ERROR STATES
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 25,
    alignItems: 'center',
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 13,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyDescription: {
    fontSize: 10,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 7,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 17,
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#991B1B',
    marginTop: 8,
  },
  errorText: {
    fontSize: 10,
    color: '#B91C1C',
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 6,
  },
  retryText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 12,
  },

  // FOOTER
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 15,
  },
});
