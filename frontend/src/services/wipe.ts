import * as FileSystem from 'expo-file-system';
import { WipeResult, TargetFile } from '../types';
import CryptoJS from 'crypto-js';

/**
 * Securely overwrite file content before deletion (best effort)
 * Only works for files in our app sandbox
 */
const secureOverwrite = async (uri: string): Promise<boolean> => {
  try {
    // Check if file exists and is accessible
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (!fileInfo.exists) {
      return false;
    }

    // Only attempt overwrite if it's in our document directory
    if (!uri.startsWith(FileSystem.documentDirectory || '')) {
      return false;
    }

    const size = (fileInfo as FileSystem.FileInfo).size || 1024;
    
    // Generate random data (limit to reasonable size)
    const overwriteSize = Math.min(size, 1024 * 1024); // Max 1MB
    const randomData = CryptoJS.lib.WordArray.random(overwriteSize / 4).toString();

    // Overwrite 3 times with different patterns
    await FileSystem.writeAsStringAsync(uri, randomData);
    await FileSystem.writeAsStringAsync(uri, '0'.repeat(Math.min(overwriteSize, 10000)));
    await FileSystem.writeAsStringAsync(uri, '1'.repeat(Math.min(overwriteSize, 10000)));

    return true;
  } catch (error) {
    console.error('Overwrite error:', error);
    return false;
  }
};

/**
 * Delete a single file with optional secure overwrite
 */
const deleteFile = async (uri: string): Promise<{ success: boolean; error?: string }> => {
  try {
    // Check if file exists
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (!fileInfo.exists) {
      return { success: false, error: 'File not found' };
    }

    // Attempt secure overwrite if in our sandbox
    if (uri.startsWith(FileSystem.documentDirectory || '')) {
      await secureOverwrite(uri);
    }

    // Delete the file
    await FileSystem.deleteAsync(uri, { idempotent: true });
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return { success: false, error: errorMessage };
  }
};

/**
 * Wipe all target files
 */
export const wipeTargets = async (targets: TargetFile[]): Promise<WipeResult> => {
  const result: WipeResult = {
    total: targets.length,
    deleted: 0,
    failed: 0,
    details: [],
  };

  for (const target of targets) {
    const deleteResult = await deleteFile(target.uri);
    
    result.details.push({
      uri: target.uri,
      success: deleteResult.success,
      error: deleteResult.error,
    });

    if (deleteResult.success) {
      result.deleted++;
    } else {
      result.failed++;
    }
  }

  return result;
};

/**
 * Wipe a single target
 */
export const wipeSingleTarget = async (target: TargetFile): Promise<WipeResult> => {
  return wipeTargets([target]);
};

/**
 * Delete directory contents recursively (for app sandbox only)
 */
export const wipeDirectory = async (dirUri: string): Promise<number> => {
  try {
    // Safety check: only allow deletion in our document directory
    if (!dirUri.startsWith(FileSystem.documentDirectory || '')) {
      throw new Error('Can only wipe directories in app sandbox');
    }

    const dirInfo = await FileSystem.getInfoAsync(dirUri);
    if (!dirInfo.exists) {
      return 0;
    }

    if ((dirInfo as FileSystem.FileInfo).isDirectory) {
      const contents = await FileSystem.readDirectoryAsync(dirUri);
      let deletedCount = 0;

      for (const item of contents) {
        const itemUri = `${dirUri}${dirUri.endsWith('/') ? '' : '/'}${item}`;
        const itemInfo = await FileSystem.getInfoAsync(itemUri);

        if ((itemInfo as FileSystem.FileInfo).isDirectory) {
          deletedCount += await wipeDirectory(itemUri);
        } else {
          const result = await deleteFile(itemUri);
          if (result.success) deletedCount++;
        }
      }

      // Delete the directory itself
      await FileSystem.deleteAsync(dirUri, { idempotent: true });
      return deletedCount;
    } else {
      const result = await deleteFile(dirUri);
      return result.success ? 1 : 0;
    }
  } catch (error) {
    console.error('Error wiping directory:', error);
    throw error;
  }
};