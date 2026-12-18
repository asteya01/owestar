# Owestar in VS Code

Open **`Owestar.code-workspace`** (File > Open Workspace from File). You get six folders in the sidebar: the laptop app, the iPhone app, the Android app, and the shared screens and logic.

```
desk/            Laptop app (Windows, Mac, Linux) and the web app
apps/ios/        iPhone app (React Native + Expo)
apps/android/    Android app (React Native + Expo)
packages/mobile/ The screens both phone apps share
packages/core/   Money maths, splitting, Pip, wording, prices (tested)
config/          permissions.config.json: the permission text, in one place
docs/EDIT-GUIDE.md   How to change things yourself  <- start here
docs/STORE-LAUNCH.md How to publish
```

**First time:** open the terminal in VS Code (Ctrl+`), run `npm install`, then `npm run web` to test in your browser. Full steps: `docs/RUN-PHONE-APPS.md`.

**Every day:** Terminal > Run Task > *Run iPhone app*, *Run Android app* or *Run desktop app*. For the phones, scan the QR code with the Expo Go app.

The iPhone and Android apps share one code base on purpose, so a fix lands in both. Anything that must differ lives in `apps/ios` or `apps/android` (icons, store settings).
