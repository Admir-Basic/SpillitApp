import * as ImagePicker from 'expo-image-picker';

import { CameraPermissionDenied } from '@/features/settings/avatar';

/** A photo picked for the challenge, before upload. */
export type PickedPhoto = {
  uri: string;
  width: number;
  height: number;
  /**
   * The backend takes JPEG / PNG / WebP only. `false` = the picker handed us something else (HEIC, GIF, BMP…) and the
   * preview re-encodes it as JPEG before upload (see `PhotoPreviewSheet`).
   */
  uploadable: boolean;
};

/**
 * No crop (the grid keeps the photo's own shape). JPEG output:
 * - `quality` < 1 makes both platforms re-encode instead of copying the original file — Android writes JPEG (PNG stays
 *   PNG), the iOS camera always gives JPEG;
 * - iOS gallery: `Compatible` asks the system picker for the most compatible representation, so HEIC photos arrive
 *   transcoded to JPEG instead of as the original file.
 */
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: false,
  allowsMultipleSelection: false,
  quality: 0.8,
  exif: false,
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

const UPLOADABLE_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const UPLOADABLE_EXT = /\.(jpe?g|png|webp)$/i;

function toPicked(result: ImagePicker.ImagePickerResult): PickedPhoto | null {
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  // The file is sent as `new File(uri)`, whose type comes from the file itself — so the extension has to be right too.
  const path = asset.uri.split('?')[0] ?? asset.uri;
  const mimeOk = !asset.mimeType || UPLOADABLE_MIME.includes(asset.mimeType.toLowerCase());
  return {
    uri: asset.uri,
    width: asset.width,
    height: asset.height,
    uploadable: mimeOk && UPLOADABLE_EXT.test(path),
  };
}

/** Gallery (system photo picker — no media permission needed). null = cancelled. */
export async function pickPhotoFromLibrary(): Promise<PickedPhoto | null> {
  return toPicked(await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS));
}

/** Back camera (asks for permission first; denial → `CameraPermissionDenied`). null = cancelled. */
export async function takePhotoWithCamera(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new CameraPermissionDenied();
  return toPicked(await ImagePicker.launchCameraAsync({ ...PICKER_OPTIONS, cameraType: ImagePicker.CameraType.back }));
}
