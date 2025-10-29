# VanishKey - Panic Data Protection App

Offline-first Expo/React Native app with fall detection, panic deletion, and encrypted vault with key destruction.

---

## 📋 Overview

**VanishKey** is a security-focused mobile application that provides emergency data protection through:

- **Panic Wipe**: Instantly delete selected files
- **Fall Detection**: Automatic trigger via accelerometer (free fall + impact detection)
- **Encrypted Vault**: AES-256 encryption with key destruction capability
- **Simulation Mode**: Test trigger logic with deterministic sensor sequences
- **Activity Logs**: Track all security events

---

## 🏗 Architecture

```
VanishKey/
├─ src/
│  ├─ App.tsx                 # Main entry point
│  ├─ screens/                # UI screens
│  │  ├─ HomeScreen.tsx       # Main dashboard
│  │  ├─ SettingsScreen.tsx   # Configuration
│  │  ├─ LogScreen.tsx        # Activity logs
│  │  └─ SimulationScreen.tsx # Testing scenarios
│  ├─ services/               # Business logic
│  │  ├─ sensors.ts           # Accelerometer interface
│  │  ├─ trigger.ts           # Fall/impact detection algorithm
│  │  ├─ wipe.ts              # File deletion with overwrites
│  │  ├─ vault.ts             # Encrypted file storage
│  │  ├─ keyManager.ts        # AES key generation & destruction
│  │  ├─ storage.ts           # AsyncStorage persistence
│  │  ├─ simulation.ts        # Deterministic test sequences
│  │  └─ background.ts        # BackgroundFetch (limited)
│  ├─ context/                # React Context providers
│  ├─ components/             # Reusable UI components
│  ├─ types/                  # TypeScript definitions
│  └─ theme/                  # Colors & styling
└─ assets/                    # Icons & splash screen
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ & Yarn
- Expo CLI: `npm install -g expo-cli` or `yarn global add expo-cli`
- For testing: Expo Go app (iOS/Android) or development build

### Installation

```bash
# Install dependencies
yarn install

# Start development server
yarn start

# Run on specific platform
yarn android   # Android
yarn ios       # iOS (macOS only)
yarn web       # Web preview
```

### First Run

1. Open Expo Go on your device
2. Scan the QR code from terminal
3. App will load and initialize vault directory
4. Grant permissions when prompted (motion sensors, file access, notifications)

---

## 🧪 Testing & Acceptance Criteria

### 1. File Selection & Panic Wipe

**Test**: Select files and perform panic wipe

```
Steps:
1. Tap "Select Files"
2. Choose 2-3 test files from device
3. Verify files appear in "Target Files" list
4. Tap "PANIC — WIPE NOW"
5. Confirm deletion

Expected:
- Shows "Deleted: X/Y files" with counts
- Files are removed from device (check with file manager)
- Log entry created with timestamp
```

**Acceptance**: ✅ Targets persist across app restarts, wipe reports accurate counts

### 2. Fall Detection Trigger

**Test**: Start detection with default thresholds

```
Steps:
1. Ensure thresholds: freeFallG=0.2, impactG=1.5
2. Tap "Start Detection"
3. Physically drop phone onto soft surface (cushion) from ~30cm

Expected:
- Detection active badge turns green
- App detects free fall → impact sequence
- Alert: "Trigger Detected!"
- Log entry for trigger event
```

**Acceptance**: ✅ Reliably triggers on controlled drop, no false positives when stationary

### 3. Simulation Tests

**Test**: Run all simulation scenarios

```
Steps:
1. Go to Simulation screen
2. Run "Drop and Impact" → Should TRIGGER
3. Run "Sudden Stop" → Should TRIGGER
4. Run "Shake/Vibration" → Should NOT trigger
5. Run "Phone at Rest" → Should NOT trigger
6. Run "Walking" → Should NOT trigger

Expected:
- Each shows "Test Passed ✓" or "Test Failed ✗"
- Results match expected behavior
- Trigger time displayed for successful triggers
```

**Acceptance**: ✅ All 5 scenarios pass with default thresholds

### 4. Vault & Key Destruction

**Test**: Import file, destroy key, attempt decryption

```
Steps:
1. Create test file in device (e.g., text file)
2. Tap "Select Files" → choose test file
3. (In production, would import to vault via separate UI)
4. Go to Settings → "Destroy Master Key"
5. Confirm destruction
6. Attempt to decrypt any vault file

Expected:
- Key destruction succeeds
- Decryption fails with "Master key not found" error
- Vault files remain but are unreadable
```

**Acceptance**: ✅ Post-destruction decryption impossible, vault data permanently lost

### 5. Settings Persistence

**Test**: Adjust thresholds and verify persistence

```
Steps:
1. Go to Settings
2. Set freeFallG = 0.3, impactG = 2.0
3. Tap "Save Thresholds"
4. Close app completely (force quit)
5. Reopen app
6. Check Settings

Expected:
- Values persist: 0.3 and 2.0
- Next detection session uses new values
```

**Acceptance**: ✅ All settings survive app restart

### 6. Logs

**Test**: Verify comprehensive logging

```
Steps:
1. Perform: panic wipe, start/stop detection, run simulation
2. Go to Logs screen
3. Review entries

Expected:
- Each action logged with timestamp
- Log types: PANIC, TRIGGER, DETECTION_START, DETECTION_STOP, SIMULATION
- Item counts displayed where applicable
- Logs sorted newest first
```

**Acceptance**: ✅ All major actions logged, logs survive restart

---

## ⚙️ Configuration

### Trigger Thresholds (Settings Screen)

| Parameter | Default | Range | Description |
|-----------|---------|-------|-------------|
| `freeFallG` | 0.2g | 0.1 - 0.5 | Acceleration below this = free fall detected |
| `impactG` | 1.5g | 1.0 - 3.0 | Acceleration above this = impact detected |
| `windowMs` | 1500ms | Fixed | Max time between free fall and impact |

**Algorithm**: If `g < freeFallG` for any reading, then within `windowMs`, `g > impactG` → TRIGGER

### Adjusting Sensitivity

- **Too sensitive** (false positives): Increase `freeFallG` to 0.3-0.4
- **Not sensitive enough** (misses real falls): Decrease `freeFallG` to 0.15, decrease `impactG` to 1.2

---

## 🔒 Security & Limitations

### What We CAN Do

✅ Delete files in app's own document directory (full control)  
✅ Delete files user explicitly selects via SAF/Document Picker  
✅ Encrypt files in our vault with AES-256-CTR + HMAC-SHA256  
✅ Destroy master key → make vault data permanently unreadable  
✅ Best-effort secure overwrite (3-pass random data) for app files  

### What We CANNOT Do

❌ **Access other apps' sandboxed data** (WhatsApp, Signal, etc.) - platform restriction  
❌ **Delete files without user permission** - requires explicit file selection  
❌ **Guarantee physical media destruction** - overwrites are best-effort  
❌ **Continuous background sensor monitoring** - Expo managed workflow limits true background execution  

### Platform Constraints

#### Android
- Can delete files in app sandbox + user-selected external files
- Background fetch runs periodically (~15 min intervals), not continuous
- OEM battery optimizations may kill background tasks

#### iOS
- Stricter sandbox restrictions
- Background fetch less reliable
- User must grant file access permissions per file

### Sandbox & Data Access

**User-Selected Files**: ✅ Can delete (with permission)  
**App's Vault**: ✅ Full control  
**Other Apps**: ❌ No access (by design)  
**System Files**: ❌ No access (protected)

---

## 📱 Background Detection

### Current Implementation

- **Foreground**: ✅ Full accelerometer access, continuous monitoring
- **Background**: ⚠️ Limited via BackgroundFetch (15-min intervals)

### Limitations

Expo managed workflow doesn't support true background services. Options:

1. **Use Expo Go**: Foreground detection only
2. **Development Build** (`expo prebuild`): Enables more background capabilities
3. **Bare React Native**: Full native background service (requires ejecting)

### Improving Background Reliability

For production, consider:

```bash
# Create development build with native modules
expo prebuild
expo run:android  # or expo run:ios

# This allows:
# - Native background services (Android)
# - Better background fetch (iOS)
# - Persistent notifications
```

**Note**: Update `app.json` plugins and native config for foreground services.

---

## 🧩 Dependencies

### Core Expo Modules

- `expo-sensors`: Accelerometer access
- `expo-file-system`: File operations & deletion
- `expo-secure-store`: Encrypted key storage
- `expo-document-picker`: User file selection
- `expo-notifications`: Foreground service notifications
- `expo-background-fetch` / `expo-task-manager`: Background tasks

### Encryption

- `crypto-js`: AES-256-CTR encryption + HMAC-SHA256 integrity

### State Management

- React Context API (lightweight, no Redux)
- `@react-native-async-storage/async-storage`: Persistent storage

---

## 🏭 Production Build

### EAS Build (Recommended)

```bash
# Install EAS CLI
npm install -g eas-cli

# Configure project
eas build:configure

# Build Android AAB
eas build --platform android --profile production

# Build iOS IPA
eas build --platform ios --profile production
```

### Classic Expo Build

```bash
expo build:android -t app-bundle
expo build:ios -t archive
```

### Local Development Build

```bash
# Generate native projects
expo prebuild

# Run locally
expo run:android
expo run:ios
```

---

## 📊 Project Statistics

| Metric | Count |
|--------|-------|
| TypeScript Files | 20+ |
| Services Layer | 8 modules |
| React Components | 6 screens + 2 shared |
| Type Definitions | 50+ interfaces |
| Simulation Scenarios | 5 tests |

---

## 🐛 Troubleshooting

### "Accelerometer not available"

**Cause**: Device lacks sensors or permissions denied  
**Fix**: Test on physical device (not all simulators have sensors)

### "Master key not found"

**Cause**: Key was destroyed or never generated  
**Fix**: Re-initialize vault (key auto-generates on first use)

### Detection not triggering

**Cause**: Thresholds too strict or sensor update rate low  
**Fix**: 
- Adjust thresholds in Settings (try 0.25 / 1.3)
- Ensure app is foreground
- Test with Simulation first

### Files not deleting

**Cause**: Permission denied or protected path  
**Fix**: 
- Use Document Picker to explicitly grant access
- Check file is not in protected system directory
- Review wipe result details in alert

### Background task not running

**Cause**: Expo managed workflow limitations  
**Fix**: 
- Use foreground detection
- Or create development build with `expo prebuild`
- Check device battery optimization settings

---

## 🔬 Development Notes

### Testing Sensor Logic

Use **Simulation Screen** for deterministic testing:
- No need to physically move device
- Predefined sensor sequences
- Expected vs. actual results

### Debugging

```javascript
// Enable verbose logging in services
console.log('Processing reading:', data.g, 'at', data.timestamp);
```

Check Expo dev tools console for detailed sensor readings and trigger logic traces.

### Extending

#### Add New Simulation Scenario

Edit `src/services/simulation.ts`:

```typescript
export const myScenario: SimulationScenario = {
  id: 'my-test',
  name: 'My Test',
  description: 'Custom sensor sequence',
  sequence: [
    { tMs: 0, g: 1.0 },
    { tMs: 100, g: 0.1 },  // Free fall
    { tMs: 200, g: 2.5 },  // Impact
  ],
};
```

#### Customize Wipe Behavior

Edit `src/services/wipe.ts`:

```typescript
// Add more overwrite passes
await FileSystem.writeAsStringAsync(uri, randomData1);
await FileSystem.writeAsStringAsync(uri, randomData2);
await FileSystem.writeAsStringAsync(uri, randomData3);
// Then delete
await FileSystem.deleteAsync(uri);
```

---

## ⚖️ Legal & Safety

### Warnings

⚠️ **This app performs IRREVERSIBLE deletions**  
⚠️ **Always test with non-critical data first**  
⚠️ **Encryption key destruction is permanent**  
⚠️ **Platform sandboxes limit access to other apps' data**  

### User Consent

- App only operates on explicitly user-selected files
- Vault operates in app's own sandbox
- No access to other applications' data without platform permissions

### Intended Use

VanishKey is designed for:
- Personal data protection in emergency situations
- Educational demonstration of mobile security concepts
- Testing fall detection algorithms

**Not intended for**:
- Circumventing legal obligations
- Destroying evidence
- Unauthorized data access

---

## 📄 License

**Educational/Personal Use License**

This software is provided for educational and personal security purposes. Users are responsible for compliance with local laws regarding data deletion and encryption.

---

## 🙋 Support & Contributions

### Known Issues

- Background detection limited in Expo managed workflow
- File overwrite may not work on all file systems
- Some OEM Android builds aggressively kill background tasks

### Future Enhancements

- [ ] Vault UI for import/export
- [ ] Quick Settings Tile (Android)
- [ ] Widget for panic button
- [ ] Biometric unlock requirement
- [ ] Cloud backup of vault metadata (not encrypted files)
- [ ] Multi-device sync via encrypted channel

---

## 📚 Additional Resources

- [Expo Documentation](https://docs.expo.dev/)
- [Expo Sensors API](https://docs.expo.dev/versions/latest/sdk/sensors/)
- [React Native Security Best Practices](https://reactnative.dev/docs/security)
- [Android Data Storage](https://developer.android.com/training/data-storage)
- [iOS File System](https://developer.apple.com/library/archive/documentation/FileManagement/Conceptual/FileSystemProgrammingGuide/)

---

**Built with Expo SDK 51 • React Native 0.74 • TypeScript 5.1**

---

## Quick Reference Card

```
ACTION                          RESULT
═══════════════════════════════════════════════════════════
Start Detection                 Continuous foreground monitoring
PANIC — WIPE NOW                Deletes all targets + destroys vault key
Select Files                    Adds targets for panic deletion
Destroy Master Key              Makes vault data permanently unreadable
Wipe Vault                      Deletes all vault files + key
Run Simulation                  Tests trigger logic (no panic)
Clear Logs                      Removes all activity entries
═══════════════════════════════════════════════════════════
```

**Default Thresholds**: 0.2g free fall / 1.5g impact / 1500ms window  
**Update Interval**: 20ms (50 Hz)  
**Encryption**: AES-256-CTR + HMAC-SHA256  
**Storage**: AsyncStorage + FileSystem

---
