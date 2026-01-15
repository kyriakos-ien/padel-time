# Development Build Guide for Google OAuth

This guide will help you build a development build of PadelTime with proper Google OAuth support.

## Why Development Build?

- ✅ **Reliable OAuth**: No issues with Expo proxy callbacks
- ✅ **Custom Schemes**: Uses `padeltime://` deep links directly
- ✅ **Better Performance**: Native build with your custom configuration
- ✅ **Production-like**: Closer to your production build

## Prerequisites

### For iOS:
- macOS computer
- Xcode installed (from App Store)
- Apple Developer account (free is fine for testing)

### For Android:
- Android Studio installed
- Android SDK configured
- Android device or emulator

## Step 1: Install EAS CLI (if needed)

```bash
npm install -g eas-cli
```

## Step 2: Build for iOS

### Option A: Local Build (Recommended for development)

```bash
# Build and run on iOS simulator/device
npx expo run:ios

# To specify a device
npx expo run:ios --device

# To use a specific simulator
npx expo run:ios --simulator="iPhone 15 Pro"
```

This will:
1. Install CocoaPods dependencies
2. Build the native iOS project
3. Install on simulator/device
4. Start Metro bundler

### Option B: EAS Build (Cloud build)

```bash
# Install EAS CLI first
npm install -g eas-cli

# Login to Expo
eas login

# Configure EAS (first time only)
eas build:configure

# Build for iOS development
eas build --profile development --platform ios
```

Then install the `.ipa` file on your device via TestFlight or direct install.

## Step 3: Build for Android

### Option A: Local Build (Recommended for development)

```bash
# Build and run on Android device/emulator
npx expo run:android

# To use a specific device
npx expo run:android --device
```

This will:
1. Build the native Android project
2. Install APK on connected device/emulator
3. Start Metro bundler

### Option B: EAS Build (Cloud build)

```bash
# Build for Android development
eas build --profile development --platform android
```

Then install the `.apk` file on your device.

## Step 4: Update Google Console

After building, you need to add the redirect URI to Google Console:

### 1. Find Your Redirect URI

Check the console logs when you run the app. It will show:
```
Redirect URI: http://localhost:8081
```
(for development builds)

or
```
Redirect URI: https://auth.expo.io/@kyriakos_ien/PadelTime
```
(for Expo Go)

### 2. Add to Google Console

**Important**: Google Console's Web client only accepts `http://` or `https://` URLs. Custom schemes like `padeltime://` are NOT accepted.

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project
3. Go to **APIs & Services** → **Credentials**
4. Click on your **Web** OAuth 2.0 Client ID
5. Under **Authorized redirect URIs**, click **+ ADD URI** and add:
   - `http://localhost:8081` (for development builds)
   - `https://auth.expo.io/@kyriakos_ien/PadelTime` (if using Expo Go)
   - Use the EXACT URI shown in your console logs

### 3. Save Changes

Click **Save** after adding the URI(s).

## Step 5: Test Google OAuth

1. Run your development build:
   ```bash
   npx expo run:ios
   # or
   npx expo run:android
   ```

2. Tap "Continue with Google" in the app

3. Sign in with your Google account

4. The app should:
   - Receive the OAuth callback
   - Navigate to phone verification (new users)
   - Or navigate to main app (existing users)

## Troubleshooting

### Build Errors

**iOS:**
- If CocoaPods errors: `cd ios && pod install`
- If Xcode errors: Open `ios/PadelTime.xcworkspace` in Xcode and check errors
- If signing errors: Configure signing in Xcode

**Android:**
- If Gradle errors: `cd android && ./gradlew clean`
- If SDK errors: Open Android Studio and sync project

### OAuth Not Working

1. **Check redirect URI in logs**: Must match Google Console exactly
2. **Verify Google Console**: Ensure redirect URI is added and saved
3. **Check client ID**: Use Web client ID, not iOS/Android client
4. **Clear app data**: Uninstall and reinstall the app

### Redirect URI Issues

If you see "redirect_uri_mismatch" error:
1. Check console logs for exact redirect URI
2. Add that exact URI to Google Console
3. Wait a few minutes for Google to update
4. Try again

## Development Workflow

### After Code Changes

1. Save your code
2. Press `r` in the terminal (Metro bundler) to reload
3. Or shake device and tap "Reload"

### After Native Changes

If you change `app.json` or add native dependencies:
1. Rebuild: `npx expo run:ios` or `npx expo run:android`
2. This rebuilds the native project

### Hot Reload vs Full Rebuild

- **Hot Reload** (`r`): For JavaScript changes only
- **Full Rebuild**: For native changes (app.json, new packages, etc.)

## Next Steps

Once OAuth works in development build:
1. Test the full flow (sign in, phone verification, etc.)
2. Test on physical device
3. When ready for production, build production version:
   ```bash
   eas build --profile production --platform ios
   eas build --profile production --platform android
   ```

## Additional Resources

- [Expo Development Builds](https://docs.expo.dev/development/introduction/)
- [EAS Build Documentation](https://docs.expo.dev/build/introduction/)
- [Google OAuth Setup](https://developers.google.com/identity/protocols/oauth2)

## Quick Commands Reference

```bash
# iOS
npx expo run:ios                    # Build and run on iOS
npx expo run:ios --device          # Use physical device
npx expo run:ios --simulator="..." # Use specific simulator

# Android
npx expo run:android               # Build and run on Android
npx expo run:android --device     # Use physical device

# EAS Build
eas build --profile development --platform ios      # Cloud iOS build
eas build --profile development --platform android  # Cloud Android build

# General
npx expo start                      # Start Metro bundler
npx expo start --clear             # Clear cache and start
```

Good luck! 🚀
