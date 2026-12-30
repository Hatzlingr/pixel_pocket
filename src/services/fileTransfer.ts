import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function exportTextFile(options: {
  filename: string;
  content: string;
  mimeType: string;
  dialogTitle: string;
}): Promise<void> {
  const file = new File(Paths.cache, options.filename);
  if (file.exists) {
    file.delete();
  }
  file.create();
  file.write(options.content);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Fitur berbagi file tidak tersedia di perangkat ini.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: options.mimeType,
    dialogTitle: options.dialogTitle,
  });
}

const MAX_IMPORT_BYTES = 10 * 1024 * 1024; // 10 MB safety limit

export async function pickTextFile(): Promise<{ name: string; content: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const file = new File(asset.uri);
  try {
    const fileSize = typeof asset.size === 'number' ? asset.size : file.size;
    if (typeof fileSize === 'number' && fileSize > MAX_IMPORT_BYTES) {
      throw new Error('Ukuran file terlalu besar (maksimal 10 MB).');
    }
    const content = await file.text();
    if (content.length > MAX_IMPORT_BYTES) {
      throw new Error('Ukuran file terlalu besar (maksimal 10 MB).');
    }
    return { name: asset.name, content };
  } finally {
    try {
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore cache cleanup errors
    }
  }
}
