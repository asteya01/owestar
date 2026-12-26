// GENERATED from config/permissions.config.json by desk/tools/sync_permissions.py. Edit the JSON, not this file.
const PERMS = {
 "app": {
  "name": "Owestar",
  "privacyUrl": "https://owestar.asteya.workers.dev/privacy.html",
  "supportEmail": "hello@owestar.app"
 },
 "permissions": {
  "camera": {
   "title": "Camera",
   "icon": "photo_camera",
   "required": false,
   "why": "Scan a receipt to add an expense in seconds. The photo is read on your device and is never uploaded.",
   "ifDenied": "You can still type any expense by hand."
  },
  "microphone": {
   "title": "Microphone",
   "icon": "mic",
   "required": false,
   "why": "Say an expense out loud, like \"Dinner 45 with Sam, I paid\". Audio is sent for transcription only when you tap the mic, and is not kept.",
   "ifDenied": "You can still type every expense."
  },
  "photos": {
   "title": "Photos",
   "icon": "image",
   "required": false,
   "why": "Pick a receipt or a profile picture from your library. Owestar only sees the photos you choose.",
   "ifDenied": "You can still take a new photo with the camera or skip the picture."
  },
  "notifications": {
   "title": "Notifications",
   "icon": "notifications",
   "required": false,
   "why": "Get a nudge when a bill is due, when a friend adds an expense to a shared group, or when someone pays you back.",
   "ifDenied": "Nothing is lost. Open Owestar to see what is due."
  },
  "faceid": {
   "title": "Face ID and fingerprint",
   "icon": "lock",
   "required": false,
   "why": "Lock Owestar with your face or fingerprint so only you can see your balances.",
   "ifDenied": "You can use a PIN instead."
  },
  "contacts": {
   "title": "Contacts",
   "icon": "contacts",
   "required": false,
   "why": "Pick friends from your contacts instead of typing their names. Contacts are never uploaded.",
   "ifDenied": "You can add friends by typing a name or sharing an invite link."
  },
  "internet": {
   "title": "Internet",
   "icon": "wifi",
   "required": true,
   "why": "Syncs shared groups and chat between you and your friends. Everything is end-to-end encrypted. Owestar also works offline.",
   "ifDenied": "Owestar keeps working on this device and syncs when you are back online."
  }
 }
};
