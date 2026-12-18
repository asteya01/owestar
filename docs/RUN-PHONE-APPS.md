# Run and test the iPhone and Android apps yourself

The phone apps now run **the real Owestar app** (the same one as your artifacts and the desktop app) inside a native shell, so they look identical. After you change anything in `desk/app`, run `npm run native:build` once so the phone apps pick it up.

You are on Asahi Linux, so there is no iPhone Simulator. These give you the same thing. None of them needs Xcode or an account.

## A. A phone window next to your editor (the usual way)
1. In the project folder: `npm install` (first time only).
2. `npm run phone`
3. After a minute (the first start only), a window opens with an iPhone 15 Pro in it, with a status bar, Dynamic Island and home bar. `npm run phone:android` gives a Pixel 8.
4. Put the editor on the left and the phone on the right: click Cursor and press **Super + Left**, click the phone and press **Super + Right**.
5. Save a file in `packages/mobile` and the phone updates by itself. After changing anything in `desk/app`, run `npm run native:build` in a second terminal.
6. The bar above the phone switches device (iPhone 15 Pro, iPhone SE, Pixel 8) and reloads. Press **R** to reload. **Ctrl+C** in the terminal stops everything.

In Cursor you can also run it from the Command Palette: **Tasks: Run Task > Phone window (next to the editor)**.

This is the same app code running in a browser engine. Face ID, haptics, real notifications and real store purchases only work on a real phone (B).

## B. On your real phone (everything works)
1. Install **Expo Go** from the App Store or Google Play.
2. `npm run phone:device` (laptop and phone on the same wifi). It prints a QR code.
3. Scan the QR code with the phone camera (iPhone) or inside Expo Go (Android).
4. Edit a file, save, and the phone updates in about a second. Shake the phone for the developer menu.
5. Not on the same wifi? `npm run phone:tunnel` works anywhere, but it needs a free Expo account first: run `npx expo login` once.

Not available in Expo Go: real purchases (RevenueCat needs a "development build"). Everything else is testable.

## C. In a normal browser tab
`npm run web`, then open the address it prints (usually http://localhost:8081). It fills the window, so press **F12** then **Ctrl+Shift+M** for phone size.

## When something breaks
- A red or "Something broke" screen shows the message. Copy it and send it to me.
- The terminal where you ran the command prints the full error. Copy the last 20 lines.
- `npm run doctor` checks your computer is set up.
- To start over with empty data: Settings > Delete my data (or clear the browser's site data).
