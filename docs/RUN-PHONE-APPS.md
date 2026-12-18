# Run and test the iPhone and Android apps yourself

The phone apps now run **the real Owestar app** (the same one as your artifacts and the desktop app) inside a native shell, so they look identical. After you change anything in `desk/app`, run `npm run native:build` once so the phone apps pick it up.

You are on Asahi Linux, so the easiest ways to test are these two. Neither needs Xcode.

## A. In your browser (fastest, 1 minute)
1. In the project folder: `npm install` (first time only).
2. `npm run web`
3. Chrome opens (or go to the address it prints, usually http://localhost:8081).
4. Press **F12**, then **Ctrl+Shift+M** (phone view) and pick "iPhone 14 Pro". Errors show in the Console tab.

Works in the browser: every screen, adding expenses, splitting, Owe & pay, Insights, Pip, Settings, light/dark, the paywall (while testing, the trial button just unlocks the plan).
Does not work in the browser: Face ID, haptics, real notifications, the camera. Test those on a phone (B).

## B. On your real phone (everything works)
1. Install **Expo Go** from the App Store or Google Play.
2. `npm run phone` (this uses a tunnel, so the laptop and phone don't need the same wifi).
3. Scan the QR code with the phone camera (iPhone) or inside Expo Go (Android).
4. Edit a file, save, and the phone updates in about a second. Shake the phone for the developer menu.

Not available in Expo Go: real purchases (RevenueCat needs a "development build"). Everything else is testable.

## When something breaks
- A red or "Something broke" screen shows the message. Copy it and send it to me.
- The terminal where you ran the command prints the full error. Copy the last 20 lines.
- `npm run doctor` checks your computer is set up.
- To start over with empty data: Settings > Delete my data (or clear the browser's site data).
