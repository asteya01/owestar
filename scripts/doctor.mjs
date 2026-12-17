// Run with: npm run doctor. Tells you in plain words if your computer is ready.
import { execSync } from 'node:child_process';
const check = (name, cmd, hint) => { try { const v = execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split('\n')[0]; console.log(`ok   ${name}: ${v}`); return true; } catch { console.log(`MISS ${name}. ${hint}`); return false; } };
console.log('Checking your computer for Owestar...\n');
const node = check('Node.js', 'node --version', 'Install from nodejs.org (version 20 or newer).');
check('npm', 'npm --version', 'Comes with Node.js.');
check('git', 'git --version', 'Install git.');
check('Python 3', 'python3 --version', 'Needed to rebuild the desktop app files.');
check('Android Studio emulator', 'emulator -version', 'Optional. Needed to see the Android app on your computer. Or install Expo Go on a real phone.');
check('Xcode (Mac only)', 'xcodebuild -version', 'Optional. Only on a Mac. Without it, use Expo Go on an iPhone or build in the cloud with EAS.');
if (node && Number(process.versions.node.split('.')[0]) < 20) console.log('\nYour Node.js is older than 20. Please update it.');
console.log('\nNext: npm install, then npm run ios or npm run android.');
