import * as FileSystem from 'expo-file-system';
import { encrypt, decrypt, generateMasterKey, hasMasterKey, destroyMasterKey } from './keyManager';
import { VaultFile } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VAULT_DIR = `${FileSystem.documentDirectory}vault/`;
const VAULT_INDEX_KEY = '@vanishkey:vault_index';

/**
 * Initialize vault directory
 */
export const initVault = async (): Promise<void> => {
  try {
    const dirInfo = await FileSystem.getInfoAsync(VAULT_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(VAULT_DIR, { intermediates: true });
    }

    // Ensure master key exists
    if (!(await hasMasterKey())) {
      await generateMasterKey();
    }
  } catch (error) {
    console.error('Error initializing vault:', error);
    throw error;
  }
};

/**
 * Get vault index (list of files)
 */
export const getVaultIndex = async (): Promise<VaultFile[]> => {
  try {
    const data = await AsyncStorage.getItem(VAULT_INDEX_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error loading vault index:', error);
    return [];
  }
};

/**
 * Save vault index
 */
const saveVaultIndex = async (index: VaultFile[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(VAULT_INDEX_KEY, JSON.stringify(index));
  } catch (error) {
    console.error('Error saving vault index:', error);
    throw error;
  }
};

/**
 * Import a file into the vault (encrypt and store)
 */
export const vaultImport = async (uri: string, fileName: string): Promise<VaultFile> => {
  try {
    await initVault();

    // Read the source file
    const content = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Encrypt the content
    const encrypted = await encrypt(content);

    // Generate unique filename
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const encryptedPath = `${VAULT_DIR}${id}.enc`;

    // Write encrypted file
    await FileSystem.writeAsStringAsync(encryptedPath, encrypted, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    // Get file size
    const fileInfo = await FileSystem.getInfoAsync(encryptedPath);
    const size = (fileInfo as FileSystem.FileInfo).size || 0;

    // Create vault entry
    const vaultFile: VaultFile = {
      id,
      name: fileName,
      encryptedPath,
      importedAt: Date.now(),
      size,
    };

    // Update index
    const index = await getVaultIndex();
    index.push(vaultFile);
    await saveVaultIndex(index);

    return vaultFile;
  } catch (error) {
    console.error('Error importing to vault:', error);
    throw new Error(`Failed to import file: ${error}`);
  }
};

/**
 * Export (decrypt) a file from the vault
 */
export const vaultExport = async (vaultFile: VaultFile): Promise<string> => {
  try {
    // Read encrypted file
    const encrypted = await FileSystem.readAsStringAsync(vaultFile.encryptedPath, {
      encoding: FileSystem.EncodingType.UTF8,
    });

    // Decrypt
    const decrypted = await decrypt(encrypted);

    return decrypted;
  } catch (error) {
    console.error('Error exporting from vault:', error);
    throw new Error(`Failed to decrypt file: ${error}`);
  }
};

/**
 * Delete a specific file from vault
 */
export const vaultDelete = async (vaultFile: VaultFile): Promise<void> => {
  try {
    // Delete the encrypted file
    await FileSystem.deleteAsync(vaultFile.encryptedPath, { idempotent: true });

    // Update index
    const index = await getVaultIndex();
    const filtered = index.filter(f => f.id !== vaultFile.id);
    await saveVaultIndex(filtered);
  } catch (error) {
    console.error('Error deleting from vault:', error);
    throw error;
  }
};

/**
 * Wipe all vault contents
 */
export const vaultWipeAll = async (): Promise<number> => {
  try {
    const index = await getVaultIndex();
    let deletedCount = 0;

    // Delete all encrypted files
    for (const file of index) {
      try {
        await FileSystem.deleteAsync(file.encryptedPath, { idempotent: true });
        deletedCount++;
      } catch (error) {
        console.error(`Error deleting ${file.name}:`, error);
      }
    }

    // Clear index
    await saveVaultIndex([]);

    // Destroy master key for extra security
    await destroyMasterKey();

    return deletedCount;
  } catch (error) {
    console.error('Error wiping vault:', error);
    throw error;
  }
};

/**
 * Fast wipe: Only destroy key (makes all encrypted data unreadable)
 */
export const vaultFastWipe = async (): Promise<void> => {
  try {
    await destroyMasterKey();
    console.log('Master key destroyed - all vault data is now permanently unreadable');
  } catch (error) {
    console.error('Error in fast wipe:', error);
    throw error;
  }
};