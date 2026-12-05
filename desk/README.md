# Owestar desktop app

Split bills, rent and subscriptions with anyone. Everyone square, every time.

Runs on Linux (x64 and ARM64, including Asahi), Windows and macOS.

## Install on Asahi Linux (ARM64)

Use the AppImage. Fedora Asahi and Arch-based systems can't install .deb files.

```bash
cd ~/Downloads
chmod +x Owestar-1.0.0-arm64.AppImage
./Owestar-1.0.0-arm64.AppImage
```

If it says FUSE is missing:

```bash
sudo pacman -S fuse2        # Arch / Asahi Alarm
# or: sudo dnf install fuse fuse-libs    (Fedora Asahi Remix)
```

Or use the tar.gz instead (no FUSE needed):

```bash
tar xzf owestar-1.0.0-arm64.tar.gz
./owestar-1.0.0-arm64/owestar
```

Or run the AppImage without FUSE:

```bash
./Owestar-1.0.0-arm64.AppImage --appimage-extract-and-run
```

To put it in your app menu:

```bash
mkdir -p ~/Applications && mv Owestar-1.0.0-arm64.AppImage ~/Applications/
cat > ~/.local/share/applications/owestar.desktop <<EOF2
[Desktop Entry]
Name=Owestar
Exec=$HOME/Applications/Owestar-1.0.0-arm64.AppImage
Icon=owestar
Type=Application
Categories=Office;Finance;
EOF2
```

## Other systems

| System | File | How |
|---|---|---|
| Ubuntu / Debian (x64) | `owestar_1.0.0_amd64.deb` | `sudo apt install ./owestar_1.0.0_amd64.deb`, then open Owestar from the app menu |
| Ubuntu / Debian (ARM64) | `owestar_1.0.0_arm64.deb` | `sudo apt install ./owestar_1.0.0_arm64.deb` |
| Any Linux x64 | `Owestar-1.0.0.AppImage` | `chmod +x` then run it |
| Windows | `Owestar-1.0.0-win.zip` | Unzip, double-click `Owestar.exe`. The installer (`Owestar Setup 1.0.0.exe`) comes from the GitHub build below. |
| macOS | `Owestar-1.0.0-universal.dmg` | From the GitHub build below. Open it, drag Owestar to Applications. |

## Camera permission

Owestar never turns the camera on by itself. On the Scan screen it first explains why it needs the camera, and only asks after you press **Allow camera**. The camera turns off as soon as you take the photo or leave the screen.

- **macOS** shows Apple's own prompt. To change it later: System Settings → Privacy & Security → Camera.
- **Windows**: Settings → Privacy & security → Camera → allow desktop apps.
- **Linux**: no system prompt. If no camera is found, check that it isn't in use by another app, and that your user is in the `video` group (`sudo usermod -aG video $USER`, then log out and in).

You can always say no and upload a photo or paste a screenshot (Ctrl+V / ⌘V) instead.

## Bill scanner

- **On this device** (default): free, private, works offline. Built-in text recognition reads items, tax/VAT/GST, tip, fees, discounts and the total.
- **Claude AI** (optional): Settings → Bill scanner → Claude AI. Paste your own Anthropic API key. It reads bills more accurately and understands "who had what" sentences. The key stays on your computer.

Type who had what in plain words, e.g. *"Sam had the burger, Alex and I shared the wine, everyone split the fries"*. Tax, tip and fees are shared in proportion to what each person had.

## Develop

```bash
npm install
npm start          # run the app
npm test           # money engine, categories and receipt reader tests
```

## Build installers

```bash
npm run dist:linux   # AppImage + deb, x64 and arm64
npm run dist:win     # Windows installer + zip (run on Windows, or use the GitHub build)
npm run dist:mac     # macOS dmg + zip (must run on a Mac)
npm run dist:mas     # Mac App Store build (needs Apple Developer certificates)
```

### All platforms at once with GitHub

Push this folder to a GitHub repo, then either push a tag (`git tag v1.0.0 && git push --tags`) or open **Actions → Build Owestar → Run workflow**. Download the installers from the finished run's **Artifacts**.

Signing is optional. To sign, add these repo secrets: `CSC_LINK` and `CSC_KEY_PASSWORD` (certificate), and for macOS notarization `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID`. Unsigned builds work but show a warning the first time they open.

## Store releases

- **Mac App Store**: needs an Apple Developer account ($99/year). Run `npm run dist:mas` on a Mac with your "Apple Distribution" and "Mac Installer Distribution" certificates, then upload the .pkg with Transporter. Camera entitlement and the camera message are already set.
- **Microsoft Store**: add `"appx"` to `build.win.target` and set `build.appx.publisher` to the value from Partner Center.
- **Snap Store (Ubuntu)**: add `"snap"` to `build.linux.target`, build, then `snapcraft upload`.
- **Google Play and the iOS App Store** need the phone app (the Flutter project), not this desktop app.
