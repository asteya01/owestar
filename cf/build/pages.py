import os as _os
ROOT = _os.environ.get('OWESTAR_ROOT') or _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..'))
OUT = _os.environ.get('OWESTAR_OUT') or _os.path.join(ROOT, 'out'); _os.makedirs(OUT, exist_ok=True)
import html
S=ROOT + '/cf/owestar-site/'
d=open(ROOT + '/wordmark/d.txt').read(); vb=open(ROOT + '/wordmark/vb.txt').read()
SITE='https://owestar.asteya.workers.dev'; MAIL='hello@owestar.app'; UPDATED='December 18, 2026'
import json as _j
_P=_j.load(open(__import__('os').path.join(__import__('os').path.dirname(__file__),'brand_paths.json')))
SPRITE=('<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><linearGradient id="owg" gradientUnits="userSpaceOnUse" x1="510" y1="156" x2="1041" y2="555"><stop offset=".12" stop-color="#8A55FC"/><stop offset=".9" stop-color="#4DA8FE"/></linearGradient></defs><symbol id="ow-mark" viewBox="498 144 555 423"><g class="bs"><path fill="url(#owg)" d="'+_P['star']+'"/></g><g class="br"><path fill="url(#owg)" d="'+_P['ring']+'"/></g></symbol><symbol id="ow-word" viewBox="300 590 944 170"><path fill="currentColor" fill-rule="evenodd" d="'+_P['word']+'"/></symbol></svg>')
def page(fn,title,desc,body,cls=''):
  open(S+fn,'w').write(f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}"><meta name="theme-color" content="#050611">
<link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="stylesheet" href="fonts/fonts.css">
<style>
:root{{--g1:#050611;--mint:#c9f2df;--paper:#f3f1ea;--card:#fffdf7;--ink:#0d100e;--ink2:#4b524d;--ink3:#8a918b;--line:#d9d4c5}}
*{{box-sizing:border-box}}body{{margin:0;font:17px/1.65 Inter,system-ui,sans-serif;color:var(--ink);background:var(--paper);-webkit-font-smoothing:antialiased}}
a{{color:#17583f}}header{{background:var(--g1);color:#fff;padding:18px 0}}.w{{max-width:780px;margin:0 auto;padding:0 24px}}
header .w{{display:flex;align-items:center;justify-content:space-between;gap:12px}}header a.b{{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none}}header img{{width:34px;height:34px;border-radius:9px}}@font-face{{font-family:'DM Sans';src:url(fonts/dmsans.woff2) format('woff2');font-weight:100 1000}}.owm{{display:inline-flex;align-items:center;gap:.34em;font-size:21px;color:#fff;line-height:1}}.owm svg.m{{height:1.65em;width:2.17em;display:block;overflow:visible}}.owm svg.wd{{height:.64em;width:3.55em;display:block}}.owlive .bs{{transform-box:view-box;transform-origin:775px 356px;animation:owbs 5s ease-in-out infinite}}.owlive .br{{transform-box:view-box;transform-origin:775px 356px;animation:owbr 9s ease-in-out infinite}}@keyframes owbs{{0%,100%{{transform:scale(1)}}50%{{transform:scale(1.045)}}}}@keyframes owbr{{0%,100%{{transform:rotate(-5deg)}}50%{{transform:rotate(7deg)}}}}@media(prefers-reduced-motion:reduce){{.owlive .bs,.owlive .br{{animation:none}}}}
header nav a{{color:#cfe5da;text-decoration:none;font-size:14.5px;font-weight:600;margin-left:16px}}header nav a:hover{{color:#fff}}
main{{padding:56px 0 80px}}h1{{font-family:Fraunces,Georgia,serif;font-weight:500;font-size:clamp(38px,6vw,58px);letter-spacing:-.035em;line-height:1.02;margin:0 0 10px}}
.up{{color:var(--ink3);font-size:14px;margin:0 0 30px}}.sum{{background:var(--card);border-radius:18px;padding:22px 24px;box-shadow:0 20px 40px -32px #0b2a1f88;margin:0 0 36px}}
.sum ul{{margin:8px 0 0;padding-left:20px}}h2{{font-family:Fraunces,Georgia,serif;font-weight:600;font-size:26px;letter-spacing:-.02em;margin:40px 0 8px;scroll-margin-top:20px}}
h3{{font-size:17px;margin:22px 0 4px}}p,li{{color:#2a302c}}code{{background:#e8e4d8;padding:1px 6px;border-radius:5px;font-size:.9em}}ul{{padding-left:22px}}li{{margin:6px 0}}table{{width:100%;border-collapse:collapse;font-size:15px;margin:12px 0}}td,th{{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}}th{{font-size:12.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3)}}
h1,.up{{text-align:center}}.sum{{text-align:center}}.ctr h2,.ctr p,.ctr .sum{{text-align:center}}.ctr table{{max-width:640px;margin:12px auto}}.ctr td{{text-align:left}}.ctr ul{{list-style:none;padding:0;max-width:640px;margin:8px auto}}.ctr h2{{margin-top:44px}}
footer{{border-top:1px solid var(--line);padding:26px 0 40px;font-size:14px;color:var(--ink3)}}footer a{{margin-right:16px}}
.nf{{min-height:72vh;display:grid;place-items:center;text-align:center}}.nf b{{display:block;font-family:Fraunces,serif;font-size:140px;font-weight:300;font-style:italic;line-height:1;background:linear-gradient(90deg,#8A55FC,#4DA8FE);-webkit-background-clip:text;background-clip:text;color:transparent}}
.btn{{display:inline-block;margin-top:22px;background:var(--ink);color:#fff;text-decoration:none;padding:14px 24px;border-radius:999px;font-weight:700}}
</style></head><body class="{cls}">{SPRITE}
<header><div class="w"><a class="b" href="./"><span class="owm" role="img" aria-label="owestar"><svg class="m owlive" aria-hidden="true"><use href="#ow-mark"/></svg><svg class="wd" aria-hidden="true"><use href="#ow-word"/></svg></span></a><nav><a href="./">Home</a><a href="app/">Web app</a><a href="download.html">Download</a></nav></div></header>
<main><div class="w">{body}</div></main>
<footer><div class="w"><a href="./">Home</a><a href="help.html">Help</a><a href="privacy.html">Privacy policy</a><a href="terms.html">Terms of use</a><a href="mailto:{MAIL}">Contact</a><p>© 2026 Owestar</p></div></footer></body></html>''')

privacy=f'''<h1>Privacy policy</h1><p class="up">Last updated {UPDATED}</p>
<div class="sum"><b>The short version</b><ul>
<li>Your groups, expenses and receipt photos stay on your device. If you sign in on more than one device with a code, they sync end-to-end encrypted, so we can't read them. Continue with Apple or Google trades a little of that for convenience (see 3a).</li>
<li>Chat messages are end-to-end encrypted. Our server can't read them and deletes them after 90 days (Peeks within 7 days).</li>
<li>No ads, no analytics, no trackers, and we never sell your data.</li>
<li>This website never asks for your email address.</li></ul></div>
<h2 id="what">1. What Owestar stores, and where</h2>
<table><tr><th>Data</th><th>Where it lives</th><th>Who can see it</th></tr>
<tr><td>Groups, members, expenses, balances, settings</td><td>Your device only</td><td>You</td></tr>
<tr><td>Receipt photos and scanned text</td><td>Your device only. Scanning runs on your device.</td><td>You</td></tr>
<tr><td>Chat messages, payment requests, Peeks</td><td>Encrypted on your device, relayed and briefly stored by our server</td><td>People who have the group's invite link</td></tr>
<tr><td>Share links you send</td><td>Inside the link itself</td><td>Anyone you give the link to</td></tr>
<tr><td>Synced copy of your groups and expenses (only if you sign in on more than one device)</td><td>Encrypted on your device, stored on our server</td><td>Only your signed-in devices. We can't decrypt it.</td></tr>
<tr><td>Waitlist email</td><td>Our hosting provider (Cloudflare)</td><td>The Owestar team</td></tr></table>
<h2 id="security">2. How chats are protected</h2>
<p>Each group chat has a secret key that is created on your device and shared only inside the invite link. Messages are encrypted with AES-256-GCM before they leave your device. Our server stores only the encrypted text, a random device ID and a timestamp, and it can't decrypt any of it.</p>
<p>Ordinary messages are deleted from the server after 90 days. Peeks are deleted when they expire, and always within 7 days. You can also delete your own messages at any time. Anyone holding a group's invite link can read that group's chat, so only share it with the people in the group.</p>
<h3>Pip, the in-app helper</h3><p>Pip runs entirely on your device. What you type to Pip, and the balances and groups Pip reads to answer, are never sent to our server or to anyone else. Clear the conversation any time with the bin icon.</p>\n<h3>Shared groups and deleting your account</h3><p>When you invite people to a group, the group is stored on our server as one end-to-end encrypted blob that only people with the invite link can open. “Stop sharing” erases it. In Settings you can choose <b>Delete my account and data</b>: it erases your synced copy and any Apple or Google sign-in link from our server and then everything stored on your device. A paid plan is held by Stripe and is cancelled from <b>Manage plan</b>, not by deleting your account.</p>
<h2 id="sync">3. Signing in and sync</h2><p>Owestar has no passwords, and an email address is optional (see 3c). When you sign in on a second device, your first device creates a random account key that never leaves your devices unencrypted. The other device gets it by typing a one-time code that expires after 10 minutes.</p><p>Your groups, expenses, friends, bills and chat memberships are then encrypted with that key and stored on our server so your devices can stay in step. We can't read them. Receipt photos aren't synced. If you sign out and remove data from a device, or stop using sync, you can ask us to delete the encrypted copy. Keep your account key private: anyone who has it can sign in to your data.</p><h2 id="social">3a. Continue with Apple or Google</h2><p>This is optional. If you choose it, Apple or Google tells our server only an ID for your account there (and, briefly, a masked email that is shown back to you once and not stored). We keep a one-way hash of that ID and your account key, locked with a key only our server holds, so the same sign-in can bring your account back on any device. That means that, unlike with codes, our server could unlock your synced data if it were compromised or compelled to. We don't keep your name, email or any Apple or Google tokens. If you'd rather only your devices ever hold your account key, sign in with codes instead. Email us to remove a linked sign-in.</p>
<h2 id="cloud">3c. Optional cloud account</h2><p>If you choose to create a cloud account, we store your email address with our database provider (Supabase) so you can sign in with a one-time code, Apple or Google, and so we can recover your backup. You can add two-step sign-in with an authenticator app. Cloud backups and cloud chat messages are encrypted on your device before they are sent, so we store only unreadable ciphertext. We cannot read your expenses or your messages. Cloud chat also stores which account sent a message and when, so only people in the chat can read it and so we can limit spam. If you ask Owestar to email a reminder to a friend, we send that one email through our email provider (Brevo) using the address you typed; we do not keep a list of those addresses. Error reports are sent only if you switch them on.</p>
<h2 id="voice">3e. Voice, sharper receipts and anonymous usage</h2><p><b>Say it (voice).</b> When you tap the microphone, a short recording is sent to our speech-to-text provider (Deepgram) through our server and turned into text. We do not store the audio, and we ask the provider not to keep it or use it to train models. To get names right, the names of your friends in that group are sent with the recording as spelling hints. If the microphone is not available, your browser's own speech recognition may be used instead. <b>Read it sharper.</b> Receipts are read on your device by default. Only if you tap Read it sharper and agree, the photo is sent to our receipt reader (running on Modal) to read the items, and it is not kept. <b>Anonymous usage.</b> If you say yes when asked (you can change it any time in Settings), we count anonymous events such as which screens are used, through PostHog. We never send names, amounts, descriptions, messages or who owes whom, and the counts are not tied to you. <b>Subscriptions.</b> On phones, purchases go through the App Store or Google Play and are tracked by RevenueCat, using the random plan ID Owestar creates for you, not your name.</p>
<h2 id="moderation">3d. Reporting and hiding people</h2><p>Chats are private between people who were invited. You can hide anyone on your device and report any message from the message menu; the report opens an email to us with the text you choose to send. Because we cannot read messages, we act on what you report.</p>
<h2>3b. Payments</h2><p>Owestar never moves money and never sees your bank or card details. When you tap Pay, Owestar opens a payment app you choose (such as Venmo, PayPal or Cash App) with the amount filled in. That app's own privacy policy applies to the payment.</p>
<h2>4. Notifications</h2><p>Reminders are scheduled on your device. Message notifications come from your device's own connection to the group chat. We don't use third-party push or marketing services.</p>
<h2>5. This website</h2><p>The website doesn't use cookies, analytics or advertising tags, and our fonts are hosted on the site itself. Like any website, our hosting provider (Cloudflare) processes basic technical data such as your IP address to deliver the pages and protect them from abuse.</p>
<h2>6. Emails</h2><p>This website doesn't collect email addresses. If you email us at <a href="mailto:{MAIL}">{MAIL}</a>, we use your message only to reply to you.</p>
<h2 id="delete">7. Your choices and rights</h2><p>Because your data lives on your device, you control it directly: you can export it or delete it from the app's Settings, or remove the app. For anything we hold (emails you sent us, or encrypted messages on our server), you can ask us to access, correct or delete it by emailing <a href="mailto:{MAIL}">{MAIL}</a>. Depending on where you live, laws such as the GDPR or CCPA may give you further rights.</p>
<h2>8. Children</h2><p>Owestar is not directed to children under 13, and we don't knowingly collect their information.</p>
<h2>9. Changes</h2><p>If we change this policy, we'll update the date at the top. If a change is significant, we'll tell you in the app or by email first.</p>
<h2>10. Contact</h2><p>Questions? Email <a href="mailto:{MAIL}">{MAIL}</a>.</p>'''
terms=f'''<h1>Terms of use</h1><p class="up">Last updated {UPDATED}</p>
<div class="sum"><b>The short version</b><ul><li>Owestar helps you keep track of shared costs. It is not a bank and doesn't move money.</li><li>Double-check amounts before you pay anyone.</li><li>Be decent in group chats.</li></ul></div>
<h2>1. Using Owestar</h2><p>By using the Owestar apps or website, you agree to these terms. If you don't agree, please don't use Owestar.</p>
<h2>2. What Owestar is, and isn't</h2><p>Owestar is a tool for recording shared expenses and working out who owes whom. It is not a bank, payment service or financial adviser. Payments happen in third-party apps, under their own terms, and we aren't responsible for them.</p>
<h2>3. Accuracy</h2><p>We work hard to make the maths right, and every balance shows how it was worked out. Still, receipt scanning and exchange rates can be wrong, and you are responsible for checking amounts before you pay or request money.</p>
<h2>4. Your content</h2><p>You own what you put into Owestar. Most of it never leaves your device. For chats, you give us only the limited permission needed to relay and briefly store your encrypted messages.</p>
<h2>5. Acceptable use</h2><p>Don't use Owestar to harass people, break the law, send spam, or try to disrupt or break into our systems.</p>
<h2>6. Owestar Pro and Max</h2><p>Pro and Max are optional yearly subscriptions. A Max member can share Max with up to 5 people through Max Family; they keep Max only while the owner's Max is active. Prices are shown before you buy, and subscriptions bought through the App Store or Google Play follow those stores' billing and refund rules. You can cancel at any time, and it will stop renewing at the end of the current period.</p>
<h2>7. Beta software</h2><p>Some versions are labelled beta. They may have bugs or change without notice, so keep a backup export of anything important.</p>
<h2>8. Disclaimers and liability</h2><p>Owestar is provided "as is". To the extent the law allows, we aren't liable for indirect or consequential losses, or for payments made between users. Nothing in these terms limits rights you have under consumer law that can't be waived.</p>
<h2>9. Changes and ending</h2><p>We may update these terms, and we'll change the date above when we do. You can stop using Owestar at any time.</p>
<h2>10. Contact</h2><p>Email <a href="mailto:{MAIL}">{MAIL}</a>.</p>'''
page('privacy.html','Privacy policy · Owestar','How Owestar handles your data: on your device, end-to-end encrypted chats, no ads or trackers.',privacy)
page('terms.html','Terms of use · Owestar','The terms for using Owestar.',terms)
page('404.html','Page not found · Owestar','This page does not exist.','<div class="nf"><div><b>404</b><h1>This page owes us an explanation.</h1><p>It doesn\'t exist, or it moved. Everything else is square.</p><a class="btn" href="./">Back to Owestar</a></div></div>')
exec(open(ROOT + '/cf/build/pages_extra.py').read())
open(S+'robots.txt','w').write(f'User-agent: *\nAllow: /\nDisallow: /view.html\nDisallow: /join\nSitemap: {SITE}/sitemap.xml\n')
open(S+'sitemap.xml','w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{SITE}/{u}</loc><lastmod>2026-11-30</lastmod></url>' for u in ['','app/','download.html','changelog.html','privacy.html','terms.html','help.html'])+'</urlset>\n')
open(S+'_headers','w').write('''/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()
  X-Frame-Options: SAMEORIGIN
  Strict-Transport-Security: max-age=31536000; includeSubDomains
/app/*
  Permissions-Policy: camera=(self), microphone=(self), geolocation=(), interest-cohort=()
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/img/*
  Cache-Control: public, max-age=2592000
''')
import os, shutil
for f in ('worker.js','wrangler.jsonc','.assetsignore'):
  if os.path.exists(S+f): os.remove(S+f)
shutil.rmtree(S+'functions', ignore_errors=True)
open(S+'DEPLOY.md','w').write(f'''# Putting the Owestar site online (no terminal needed)

The site is plain files, so Cloudflare Pages can host it from a drag and drop.

## First time
1. dash.cloudflare.com > Workers & Pages > Create application > Pages > Drag and drop your files.
2. Name the project `owestar` and drop in the zip. You get a web address like https://owestar.pages.dev.

## Every update after that
Workers & Pages > owestar > Create deployment > drop in the new zip > Save and deploy. The address stays the same.

## Your own domain (optional)
Pages project > Custom domains > Set up a domain. Then send the address to Claude so the links in the site and apps match.
''')
print('ok')
