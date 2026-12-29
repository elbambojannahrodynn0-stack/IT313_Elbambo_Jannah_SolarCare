
import React, { useRef, useState } from 'react';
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
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { supabase } from '../../services/supabase';
import { useMyTasks } from './MyTasksContext';

type SelectedPhoto = {
  uri: string;
  mimeType: string;
  extension: string;
};

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);

  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return bytes.buffer;
}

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

export default function PhotoEvidenceScreen() {
  const { selectedTask } = useMyTasks();

  const [photo, setPhoto] = useState<SelectedPhoto | null>(null);
  const [uploading, setUploading] = useState(false);

  const uploadLock = useRef(false);

  const saveSelectedPhoto = (
    asset: ImagePicker.ImagePickerAsset
  ) => {
    if (!asset.uri) {
      Alert.alert(
        'Invalid Photo',
        'Unable to access the selected image. Please select another photo.'
      );
      return;
    }

    const mimeType = asset.mimeType ?? 'image/jpeg';

    if (!mimeType.startsWith('image/')) {
      Alert.alert(
        'Invalid File',
        'Please select a valid image.'
      );
      return;
    }

    const extensionFromMime = mimeType.split('/')[1]?.toLowerCase();

    const extension =
      extensionFromMime === 'jpeg' || extensionFromMime === 'jpg'
        ? 'jpg'
        : extensionFromMime || 'jpg';

    setPhoto({
      uri: asset.uri,
      mimeType,
      extension,
    });
  };

  const takePhoto = async () => {
    if (uploadLock.current) return;

    try {
      const permission =
        await ImagePicker.requestCameraPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Camera Permission Required',
          'Please allow camera access to take photo evidence.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
        base64: false,
      });

      if (!result.canceled && result.assets.length > 0) {
        saveSelectedPhoto(result.assets[0]);
      }
    } catch (error: unknown) {
      console.error('Camera error:', error);

      Alert.alert(
        'Camera Error',
        error instanceof Error
          ? error.message
          : 'Unable to open the camera.'
      );
    }
  };

  const chooseFromGallery = async () => {
    if (uploadLock.current) return;

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Gallery Permission Required',
          'Please allow gallery access to select photo evidence.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.7,
        base64: false,
      });

      if (!result.canceled && result.assets.length > 0) {
        saveSelectedPhoto(result.assets[0]);
      }
    } catch (error: unknown) {
      console.error('Gallery error:', error);

      Alert.alert(
        'Gallery Error',
        error instanceof Error
          ? error.message
          : 'Unable to open your photo gallery.'
      );
    }
  };

  const uploadPhoto = async () => {
    if (uploadLock.current) return;

    if (!selectedTask) {
      Alert.alert(
        'No Task Selected',
        'Please select a maintenance task in Assigned Tasks first.'
      );
      return;
    }

    if (!photo) {
      Alert.alert(
        'No Photo Selected',
        'Please capture or select a photo.'
      );
      return;
    }

    try {
      uploadLock.current = true;
      setUploading(true);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        throw new Error('Your session has expired. Please log in again.');
      }

      if (!photo.uri) {
        throw new Error(
          'The selected photo is invalid. Please select it again.'
        );
      }

      const base64 = await FileSystem.readAsStringAsync(photo.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      if (!base64) {
        throw new Error(
          'Unable to read the selected photo. Please try again.'
        );
      }

      const fileData = base64ToArrayBuffer(base64);

      if (fileData.byteLength === 0) {
        throw new Error('The selected photo is empty.');
      }

      const fileName = `${Date.now()}.${photo.extension}`;
      const storagePath = `${user.id}/${selectedTask.id}/${fileName}`;

      const { data, error: storageError } = await supabase.storage
        .from('maintenance-evidence')
        .upload(storagePath, fileData, {
          contentType: photo.mimeType,
          upsert: false,
        });

      if (storageError) throw storageError;

      if (!data?.path) {
        throw new Error(
          'The upload could not be verified. Please try again.'
        );
      }

      setPhoto(null);

      Alert.alert(
        'Photo Uploaded',
        'Your photo evidence has been uploaded successfully.'
      );
    } catch (error: unknown) {
      console.error('Photo upload error:', error);

      const message =
        error instanceof Error
          ? error.message
          : 'Unable to upload photo evidence. Please try again.';

      Alert.alert('Upload Failed', message);
    } finally {
      uploadLock.current = false;
      setUploading(false);
    }
  };

  if (!selectedTask) {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIcon}>
          <Ionicons
            name="camera-outline"
            size={34}
            color="#166534"
          />
        </View>

        <Text style={styles.emptyTitle}>
          No Maintenance Task Selected
        </Text>

        <Text style={styles.emptyText}>
          Go to Assigned Tasks and select a maintenance task
          before attaching photo evidence.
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
        {/* PAGE HEADER */}
        <View style={styles.pageHeader}>
          <View style={styles.headerText}>
            <Text style={styles.title}>
              Photo Evidence
            </Text>

            <Text style={styles.subtitle}>
              Capture or attach photos as proof of completed
              maintenance activities.
            </Text>
          </View>

          <View style={styles.headerIcon}>
            <Ionicons
              name="camera-outline"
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
                name="clipboard-outline"
                size={21}
                color="#166534"
              />
            </View>

            <View style={styles.taskHeading}>
              <Text style={styles.taskLabel}>
                SELECTED MAINTENANCE TASK
              </Text>

              <Text style={styles.taskTitle}>
                {selectedTask.activity}
              </Text>

              <Text style={styles.taskArea}>
                {selectedTask.area}
              </Text>
            </View>

            <Ionicons
              name="checkmark-circle"
              size={22}
              color="#15803D"
            />
          </View>

          <View style={styles.taskDivider} />

          <View style={styles.taskDetailRow}>
            <Ionicons
              name="calendar-outline"
              size={15}
              color="#64748B"
            />

            <Text style={styles.taskDetailLabel}>
              Deadline
            </Text>

            <Text style={styles.taskDetailValue}>
              {formatDeadline(selectedTask.deadline)}
            </Text>
          </View>

          <View style={styles.selectedLabel}>
            <Ionicons
              name="checkmark-circle"
              size={13}
              color="#15803D"
            />

            <Text style={styles.selectedLabelText}>
              Using your selected task
            </Text>
          </View>
        </View>

        {/* PHOTO ATTACHMENT */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Attach Photo Evidence
            </Text>

            <Text style={styles.sectionSubtitle}>
              Choose how you want to add your photo.
            </Text>
          </View>

          <View style={styles.sectionIcon}>
            <Ionicons
              name="images-outline"
              size={20}
              color="#166534"
            />
          </View>
        </View>

        <View style={styles.evidenceCard}>
          {/* CAMERA AND GALLERY OPTIONS */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={takePhoto}
              disabled={uploading}
              activeOpacity={0.8}
            >
              <View style={styles.actionIcon}>
                <Ionicons
                  name="camera-outline"
                  size={25}
                  color="#166534"
                />
              </View>

              <Text style={styles.actionTitle}>
                Take Photo
              </Text>

              <Text style={styles.actionDescription}>
                Use camera
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={chooseFromGallery}
              disabled={uploading}
              activeOpacity={0.8}
            >
              <View style={styles.actionIcon}>
                <Ionicons
                  name="image-outline"
                  size={25}
                  color="#166534"
                />
              </View>

              <Text style={styles.actionTitle}>
                Gallery
              </Text>

              <Text style={styles.actionDescription}>
                Choose an image
              </Text>
            </TouchableOpacity>
          </View>

          {/* PHOTO PREVIEW */}
          <View style={styles.previewHeader}>
            <View>
              <Text style={styles.previewTitle}>
                Photo Preview
              </Text>

              <Text style={styles.previewSubtitle}>
                Review your selected image before uploading.
              </Text>
            </View>

            {photo && (
              <View style={styles.attachedBadge}>
                <Ionicons
                  name="checkmark-circle"
                  size={12}
                  color="#15803D"
                />

                <Text style={styles.attachedText}>
                  Attached
                </Text>
              </View>
            )}
          </View>

          {photo ? (
            <View style={styles.previewContainer}>
              <Image
                source={{ uri: photo.uri }}
                style={styles.previewImage}
                resizeMode="cover"
              />

              <View style={styles.photoInfoRow}>
                <View style={styles.photoInfoIcon}>
                  <Ionicons
                    name="image-outline"
                    size={17}
                    color="#166534"
                  />
                </View>

                <View style={styles.photoInfoContent}>
                  <Text style={styles.photoInfoTitle}>
                    Selected Photo
                  </Text>

                  <Text style={styles.photoInfo}>
                    Image format: {photo.extension.toUpperCase()}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => setPhoto(null)}
                  disabled={uploading}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color="#DC2626"
                  />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.noPhotoBox}>
              <View style={styles.noPhotoIcon}>
                <Ionicons
                  name="cloud-upload-outline"
                  size={33}
                  color="#94A3B8"
                />
              </View>

              <Text style={styles.noPhotoTitle}>
                No Photo Attached
              </Text>

              <Text style={styles.noPhotoText}>
                Take a photo or choose an image from your gallery
                to attach evidence.
              </Text>
            </View>
          )}

          {/* UPLOAD BUTTON */}
          <TouchableOpacity
            style={[
              styles.uploadButton,
              (!photo || uploading) && styles.disabledButton,
            ]}
            onPress={uploadPhoto}
            disabled={!photo || uploading}
            activeOpacity={0.85}
          >
            {uploading ? (
              <>
                <ActivityIndicator color="#FFFFFF" />

                <Text style={styles.uploadButtonText}>
                  Uploading Photo...
                </Text>
              </>
            ) : (
              <>
                <Ionicons
                  name="cloud-upload-outline"
                  size={19}
                  color="#FFFFFF"
                />

                <Text style={styles.uploadButtonText}>
                  Upload Photo Evidence
                </Text>

                <Ionicons
                  name="arrow-forward"
                  size={17}
                  color="#FFFFFF"
                />
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* INFORMATION CARD */}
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
              Photo Evidence Reminder
            </Text>

            <Text style={styles.infoText}>
              Make sure your photo clearly shows the completed
              maintenance activity. Your uploaded image will be
              stored under the selected maintenance task.
            </Text>
          </View>
        </View>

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
    marginBottom: 24,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  taskIcon: {
    width: 43,
    height: 43,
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
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  taskTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  taskArea: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 4,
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
    flex: 1,
    fontSize: 10,
    color: '#64748B',
  },
  taskDetailValue: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
  selectedLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  selectedLabelText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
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

  // EVIDENCE CARD
  evidenceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
  },

  // CAMERA AND GALLERY
  actionRow: {
    flexDirection: 'row',
    gap: 11,
    marginBottom: 23,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  actionIcon: {
    width: 45,
    height: 45,
    borderRadius: 13,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 9,
  },
  actionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  actionDescription: {
    fontSize: 9,
    color: '#64748B',
    marginTop: 4,
  },

  // PREVIEW
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  previewTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewSubtitle: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 4,
  },
  attachedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  attachedText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#15803D',
  },
  previewContainer: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 230,
    backgroundColor: '#F1F5F9',
  },
  photoInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    gap: 9,
  },
  photoInfoIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoInfoContent: {
    flex: 1,
  },
  photoInfoTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#334155',
  },
  photoInfo: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 3,
  },
  removeButton: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // EMPTY PHOTO PREVIEW
  noPhotoBox: {
    minHeight: 190,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  noPhotoIcon: {
    width: 59,
    height: 59,
    borderRadius: 17,
    backgroundColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  noPhotoTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
  },
  noPhotoText: {
    fontSize: 10,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 6,
  },

  // UPLOAD BUTTON
  uploadButton: {
    minHeight: 51,
    backgroundColor: '#166534',
    borderRadius: 11,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 9,
    marginTop: 17,
  },
  disabledButton: {
    backgroundColor: '#94A3B8',
  },
  uploadButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
    textAlign: 'center',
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
    marginTop: 16,
  },
  infoIcon: {
    width: 31,
    height: 31,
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

  // EMPTY TASK STATE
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
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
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
