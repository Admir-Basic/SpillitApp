import type { QueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { deleteMyAvatar, getGetMeQueryKey, uploadMyAvatar } from '@/api/generated/endpoints/me/me';
import type { Me } from '@/api/generated/model';
import { useSessionStore } from '@/stores/session';

/** Every query whose key starts with /v1/groups (member avatars live there). */
export function invalidateAllGroups(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    predicate: (q) => typeof q.queryKey[0] === 'string' && q.queryKey[0].startsWith('/v1/groups'),
  });
}

/** The user said no to camera access (the sheet explains how to turn it on in system settings). */
export class CameraPermissionDenied extends Error {
  constructor() {
    super('Camera permission denied');
  }
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.8,
};

function applyMe(queryClient: QueryClient, me: Me): Me {
  useSessionStore.getState().setUser(me);
  queryClient.setQueryData(getGetMeQueryKey(), me);
  invalidateAllGroups(queryClient);
  return me;
}

async function upload(queryClient: QueryClient, result: ImagePicker.ImagePickerResult): Promise<Me | null> {
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  // Expo's global fetch (expo/fetch) doesn't accept React Native's `{ uri, name, type }` FormData parts —
  // only real Blob/File objects. expo-file-system's File is one (name + type + bytes from the local file).
  const file = new File(asset.uri);
  return applyMe(queryClient, await uploadMyAvatar({ file }));
}

/** Pick a square-cropped photo from the library and upload it (server crops to 512px). null = cancelled. */
export async function pickAndUploadAvatar(queryClient: QueryClient): Promise<Me | null> {
  return upload(queryClient, await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS));
}

/** Take a selfie with the camera (asks for permission first). null = cancelled. */
export async function takeAndUploadAvatar(queryClient: QueryClient): Promise<Me | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new CameraPermissionDenied();
  return upload(
    queryClient,
    await ImagePicker.launchCameraAsync({ ...PICKER_OPTIONS, cameraType: ImagePicker.CameraType.front }),
  );
}

/** Back to the initial-letter avatar. */
export async function removeAvatar(queryClient: QueryClient): Promise<Me> {
  return applyMe(queryClient, await deleteMyAvatar());
}
