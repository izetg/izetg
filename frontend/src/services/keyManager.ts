import * as SecureStore from 'expo-secure-store';
import CryptoJS from 'crypto-js';

const MASTER_KEY_NAME = 'VKEY_MASTER';

/**
 * Generate a random 256-bit key and store it securely
 */
export const generateMasterKey = async (): Promise<void> => {
  try {
    // Check if key already exists
    const existing = await SecureStore.getItemAsync(MASTER_KEY_NAME);
    if (existing) {
      console.log('Master key already exists');
      return;
    }

    // Generate random 256-bit key (32 bytes = 64 hex characters)
    const randomBytes = CryptoJS.lib.WordArray.random(32);
    const keyHex = randomBytes.toString(CryptoJS.enc.Hex);

    // Store in secure store
    await SecureStore.setItemAsync(MASTER_KEY_NAME, keyHex);
    console.log('Master key generated and stored');
  } catch (error) {
    console.error('Error generating master key:', error);
    throw new Error('Failed to generate master key');
  }
};

/**
 * Get the master key from secure storage
 */
export const getMasterKey = async (): Promise<string | null> => {
  try {
    const key = await SecureStore.getItemAsync(MASTER_KEY_NAME);
    return key;
  } catch (error) {
    console.error('Error retrieving master key:', error);
    return null;
  }
};

/**
 * Check if master key exists
 */
export const hasMasterKey = async (): Promise<boolean> => {
  try {
    const key = await getMasterKey();
    return key !== null;
  } catch (error) {
    return false;
  }
};

/**
 * Destroy the master key - this is irreversible!
 * All encrypted data becomes permanently unreadable
 */
export const destroyMasterKey = async (): Promise<void> => {
  try {
    await SecureStore.deleteItemAsync(MASTER_KEY_NAME);
    console.log('Master key destroyed - all encrypted data is now unreadable');
  } catch (error) {
    console.error('Error destroying master key:', error);
    throw new Error('Failed to destroy master key');
  }
};

/**
 * Encrypt data using AES-256-CTR with HMAC-SHA256 for integrity
 */
export const encrypt = async (data: string): Promise<string> => {
  const key = await getMasterKey();
  if (!key) {
    throw new Error('Master key not found. Generate key first.');
  }

  try {
    // Generate random IV
    const iv = CryptoJS.lib.WordArray.random(16);
    
    // Encrypt with AES-CTR
    const encrypted = CryptoJS.AES.encrypt(data, CryptoJS.enc.Hex.parse(key), {
      iv: iv,
      mode: CryptoJS.mode.CTR,
      padding: CryptoJS.pad.NoPadding,
    });

    // Generate HMAC for integrity
    const hmac = CryptoJS.HmacSHA256(
      iv.toString() + encrypted.ciphertext.toString(),
      key
    );

    // Combine: IV + Ciphertext + HMAC
    const combined = {
      iv: iv.toString(CryptoJS.enc.Hex),
      ct: encrypted.ciphertext.toString(CryptoJS.enc.Hex),
      hmac: hmac.toString(CryptoJS.enc.Hex),
    };

    return JSON.stringify(combined);
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Encryption failed');
  }
};

/**
 * Decrypt data encrypted with encrypt()
 */
export const decrypt = async (encryptedData: string): Promise<string> => {
  const key = await getMasterKey();
  if (!key) {
    throw new Error('Master key not found. Cannot decrypt.');
  }

  try {
    const combined = JSON.parse(encryptedData);
    const { iv, ct, hmac } = combined;

    // Verify HMAC
    const computedHmac = CryptoJS.HmacSHA256(iv + ct, key);
    if (computedHmac.toString(CryptoJS.enc.Hex) !== hmac) {
      throw new Error('HMAC verification failed - data may be corrupted');
    }

    // Decrypt
    const decrypted = CryptoJS.AES.decrypt(
      { ciphertext: CryptoJS.enc.Hex.parse(ct) } as CryptoJS.lib.CipherParams,
      CryptoJS.enc.Hex.parse(key),
      {
        iv: CryptoJS.enc.Hex.parse(iv),
        mode: CryptoJS.mode.CTR,
        padding: CryptoJS.pad.NoPadding,
      }
    );

    return decrypted.toString(CryptoJS.enc.Utf8);
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Decryption failed');
  }
};