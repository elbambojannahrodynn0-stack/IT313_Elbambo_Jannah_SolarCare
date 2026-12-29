
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';

import { supabase } from '../../services/supabase';

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    const details = error as Record<string, unknown>;

    return [
      details.message,
      details.details,
      details.hint,
      details.code ? `Code: ${details.code}` : null,
    ]
      .filter(Boolean)
      .map(String)
      .join('\n');
  }

  return 'An unknown error occurred.';
}

export default function IssueReportingScreen() {
  const [area, setArea] = useState('');
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Prevent duplicate submissions before React updates the state.
  const submitLock = useRef(false);

  const selectPhoto = async (source: 'camera' | 'gallery') => {
    if (submitLock.current) return;

    try {
      let result: ImagePicker.ImagePickerResult;

      if (source === 'camera') {
        const permission =
          await ImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            'Permission Required',
            'Please allow camera access to capture an issue photo.'
          );
          return;
        }

        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.7,
        });
      } else {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            'Permission Required',
            'Please allow photo library access to select an image.'
          );
          return;
        }

        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.7,
        });
      }

      if (!result.canceled && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (error: unknown) {
      console.error('PHOTO SELECTION ERROR:', error);

      Alert.alert(
        'Photo Error',
        getErrorMessage(error)
      );
    }
  };

  const submitIssue = async () => {
    if (submitLock.current) return;

    // Clear spaces before validation.
    const trimmedArea = area.trim();
    const trimmedDescription = description.trim();

    // Validate affected area.
    if (!trimmedArea) {
      Alert.alert(
        'Missing Area',
        'Please enter the affected maintenance area.'
      );
      return;
    }

    // Validate description.
    if (!trimmedDescription) {
      Alert.alert(
        'Missing Description',
        'Please describe the maintenance problem.'
      );
      return;
    }

    if (trimmedArea.length > 100) {
      Alert.alert(
        'Invalid Area',
        'The maintenance area must not exceed 100 characters.'
      );
      return;
    }

    if (trimmedDescription.length > 1000) {
      Alert.alert(
        'Invalid Description',
        'The description must not exceed 1,000 characters.'
      );
      return;
    }

    let createdIssueId: string | null = null;
    let uploadedStoragePath: string | null = null;

    try {
      submitLock.current = true;
      setSubmitting(true);

      // STEP 1: Verify authenticated user.
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error('Please log in again.');
      }

      // STEP 2: Create issue record.
      const { data: issue, error: issueError } = await supabase
        .from('maintenance_issues')
        .insert({
          reported_by: user.id,
          area: trimmedArea,
          description: trimmedDescription,
          status: 'reported',
        })
        .select('id')
        .single();

      if (issueError) throw issueError;

      if (!issue?.id) {
        throw new Error('The issue record could not be created.');
      }

      createdIssueId = issue.id;

      // STEP 3: Upload optional photo evidence.
      if (photoUri) {
        const base64 = await FileSystem.readAsStringAsync(photoUri, {
          encoding: FileSystem.EncodingType.Base64,
        });

        if (!base64) {
          throw new Error('Unable to read the selected photo.');
        }

        const fileName = `${Date.now()}.jpg`;
        const storagePath =
          `${user.id}/issues/${issue.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('maintenance-evidence')
          .upload(storagePath, decode(base64), {
            contentType: 'image/jpeg',
            upsert: false,
          });

        if (uploadError) throw uploadError;

        uploadedStoragePath = storagePath;

        // STEP 4: Save photo database record.
        const { error: photoRecordError } = await supabase
          .from('issue_photos')
          .insert({
            issue_id: issue.id,
            storage_path: storagePath,
          });

        if (photoRecordError) throw photoRecordError;
      }

      // STEP 5: Clear form only after successful submission.
      setArea('');
      setDescription('');
      setPhotoUri(null);

      Alert.alert(
        'Issue Reported',
        'Your maintenance issue has been submitted to the Site Engineer.'
      );
    } catch (error: unknown) {
      const message = getErrorMessage(error);

      console.error('ISSUE REPORT SUBMISSION ERROR:', {
        issueId: createdIssueId,
        uploadedStoragePath,
        error,
      });

      let partialMessage = '';

      if (createdIssueId && uploadedStoragePath) {
        partialMessage =
          '\n\nYour issue record and photo upload may have been saved, but the photo record could not be completed. Please check My Reports before trying again.';
      } else if (createdIssueId) {
        partialMessage =
          '\n\nYour issue record was created, but a later step failed. Please check My Reports before submitting again to avoid duplicate reports.';
      }

      Alert.alert(
        'Submission Failed',
        `${message}${partialMessage}`
      );
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* PAGE HEADER */}
        <View style={styles.pageHeader}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Issue Reporting</Text>

            <Text style={styles.subtitle}>
              Report maintenance problems and attach photos
              to help the Site Engineer identify the issue.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={25}
              color="#FFFFFF"
            />
          </View>
        </View>

        {/* INFORMATION CARD */}
        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Ionicons
              name="information-circle-outline"
              size={21}
              color="#166534"
            />
          </View>

          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>
              Report a Maintenance Problem
            </Text>

            <Text style={styles.infoDescription}>
              Provide the affected area and a clear description
              so the Site Engineer can review your report.
            </Text>
          </View>
        </View>

        {/* ISSUE FORM */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="create-outline"
                size={20}
                color="#166534"
              />
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>
                Issue Details
              </Text>

              <Text style={styles.sectionSubtitle}>
                Enter the information about the problem.
              </Text>
            </View>
          </View>

          {/* AFFECTED AREA */}
          <Text style={styles.label}>
            Affected Maintenance Area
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
              placeholder="Enter the affected area"
              placeholderTextColor="#94A3B8"
              value={area}
              onChangeText={setArea}
              editable={!submitting}
              autoCapitalize="sentences"
              maxLength={100}
            />
          </View>

          {/* DESCRIPTION */}
          <Text style={styles.label}>
            Problem Description
            <Text style={styles.required}> *</Text>
          </Text>

          <View style={styles.descriptionContainer}>
            <TextInput
              style={styles.descriptionInput}
              placeholder="Describe the maintenance problem, its location, and any relevant details..."
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={5}
              textAlignVertical="top"
              value={description}
              onChangeText={setDescription}
              editable={!submitting}
              maxLength={1000}
            />
          </View>

          <Text style={styles.characterCount}>
            {description.length}/1000 characters
          </Text>

          {/* PHOTO EVIDENCE */}
          <View style={styles.photoSectionHeader}>
            <View style={styles.sectionIcon}>
              <Ionicons
                name="images-outline"
                size={20}
                color="#166534"
              />
            </View>

            <View style={styles.sectionHeading}>
              <Text style={styles.sectionTitle}>
                Photo Evidence
              </Text>

              <Text style={styles.sectionSubtitle}>
                Attach a photo to support your issue report.
              </Text>
            </View>

            <View style={styles.optionalBadge}>
              <Text style={styles.optionalText}>Optional</Text>
            </View>
          </View>

          {/* CAMERA AND GALLERY */}
          <View style={styles.photoActions}>
            <TouchableOpacity
              style={styles.photoOption}
              onPress={() => selectPhoto('camera')}
              disabled={submitting}
              activeOpacity={0.8}
            >
              <View style={styles.photoOptionIcon}>
                <Ionicons
                  name="camera-outline"
                  size={23}
                  color="#166534"
                />
              </View>

              <Text style={styles.photoOptionTitle}>
                Take Photo
              </Text>

              <Text style={styles.photoOptionSubtitle}>
                Use camera
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.photoOption}
              onPress={() => selectPhoto('gallery')}
              disabled={submitting}
              activeOpacity={0.8}
            >
              <View style={styles.photoOptionIcon}>
                <Ionicons
                  name="image-outline"
                  size={23}
                  color="#166534"
                />
              </View>

              <Text style={styles.photoOptionTitle}>
                Gallery
              </Text>

              <Text style={styles.photoOptionSubtitle}>
                Choose an image
              </Text>
            </TouchableOpacity>
          </View>

          {/* PHOTO PREVIEW */}
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle}>
              Photo Preview
            </Text>

            {photoUri ? (
              <View style={styles.attachedBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={13}
                  color="#15803D"
                />

                <Text style={styles.attachedText}>
                  Attached
                </Text>
              </View>
            ) : null}
          </View>

          {photoUri ? (
            <View style={styles.previewContainer}>
              <Image
                source={{ uri: photoUri }}
                style={styles.preview}
                resizeMode="cover"
              />

              <View style={styles.previewFooter}>
                <View style={styles.previewFileInfo}>
                  <View style={styles.previewFileIcon}>
                    <Ionicons
                      name="image-outline"
                      size={18}
                      color="#166534"
                    />
                  </View>

                  <View style={styles.previewFileText}>
                    <Text style={styles.previewFileTitle}>
                      Selected Photo
                    </Text>

                    <Text style={styles.previewFileSubtitle}>
                      Ready for issue report
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => setPhotoUri(null)}
                  disabled={submitting}
                  accessibilityLabel="Remove selected photo"
                >
                  <Ionicons
                    name="trash-outline"
                    size={19}
                    color="#DC2626"
                  />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.placeholder}>
              <View style={styles.placeholderIcon}>
                <Ionicons
                  name="image-outline"
                  size={28}
                  color="#94A3B8"
                />
              </View>

              <Text style={styles.placeholderTitle}>
                No Photo Attached
              </Text>

              <Text style={styles.placeholderText}>
                Take a photo or choose an image from your gallery.
              </Text>
            </View>
          )}

          {/* SUBMIT BUTTON */}
          <TouchableOpacity
            style={[
              styles.submitButton,
              submitting && styles.disabledButton,
            ]}
            disabled={submitting}
            onPress={submitIssue}
            activeOpacity={0.85}
          >
            {submitting ? (
              <>
                <ActivityIndicator color="#FFFFFF" />

                <Text style={styles.submitText}>
                  Submitting Issue...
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
                  Submit Issue Report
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

        {/* FOOTER */}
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
    marginBottom: 18,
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
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#166534',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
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
    marginBottom: 17,
  },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
  },
  infoDescription: {
    fontSize: 10,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 5,
  },

  // FORM CARD
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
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
  sectionHeading: {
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
    marginTop: 4,
  },

  // INPUT FIELDS
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
    marginTop: 13,
  },
  required: {
    color: '#DC2626',
  },
  inputContainer: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  input: {
    flex: 1,
    fontSize: 12,
    color: '#0F172A',
    paddingVertical: 11,
  },
  descriptionContainer: {
    minHeight: 125,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
  },
  descriptionInput: {
    minHeight: 120,
    fontSize: 12,
    color: '#0F172A',
    paddingTop: 12,
    lineHeight: 19,
  },
  characterCount: {
    textAlign: 'right',
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 6,
  },

  // PHOTO SECTION
  photoSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 25,
    marginBottom: 14,
  },
  optionalBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
  },
  optionalText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  photoActions: {
    flexDirection: 'row',
    gap: 10,
  },
  photoOption: {
    flex: 1,
    minHeight: 112,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  photoOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  photoOptionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
  },
  photoOptionSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 4,
  },

  // PREVIEW
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 10,
  },
  previewTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  attachedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 7,
  },
  attachedText: {
    fontSize: 9,
    color: '#15803D',
    fontWeight: '700',
  },
  previewContainer: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 11,
    overflow: 'hidden',
  },
  preview: {
    width: '100%',
    height: 205,
    backgroundColor: '#F1F5F9',
  },
  previewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  previewFileInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 9,
  },
  previewFileIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewFileText: {
    flex: 1,
  },
  previewFileTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#334155',
  },
  previewFileSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 4,
  },
  removeButton: {
    width: 35,
    height: 35,
    borderRadius: 9,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: {
    minHeight: 145,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 15,
  },
  placeholderIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    marginTop: 9,
  },
  placeholderText: {
    fontSize: 9,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 15,
    marginTop: 5,
  },

  // SUBMIT BUTTON
  submitButton: {
    minHeight: 52,
    backgroundColor: '#166534',
    borderRadius: 11,
    paddingHorizontal: 13,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 9,
    marginTop: 23,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitText: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  // FOOTER
  footer: {
    textAlign: 'center',
    color: '#94A3B8',
    fontSize: 10,
    marginTop: 23,
  },
});
