# Prompts for Claude Code (the `claude` CLI)

Start Claude Code inside the unzipped `owestar` folder (`cd ~/owestar && claude`). It reads CLAUDE.md
automatically. Paste these one at a time, waiting for each to finish.

## 1. First time: load everything into its head
```
Read CLAUDE.md, docs/design.md, docs/history.md and docs/launch-checklist.md fully. Then look through
desk/app (every .js file and index.html), cf/build/template.html, owestar-server/src and the build scripts in
desk/web and cf/build so you understand how everything fits together. Don't change anything yet. When you're
done, give me a short summary of the project, how to build it, how to test it, and what's left before launch,
so I know you've got it.
```

## 2. Set up this computer (once)
```
Set up this machine to build and test Owestar: run npm install in desk/ and owestar-server/, install
Playwright for Python with its Chromium, then run desk/test/dev-servers.sh and the main tests (demo_test,
max_test, pay_app, pay_server, social_test, chatx_test, undo_test, features13, landing_test). Fix anything that
fails because of this machine (paths, Chrome location; I'm on Asahi Linux ARM64) without changing app
behaviour. Tell me the results in plain words.
```

## 3. Rebuild everything
```
Rebuild everything as CLAUDE.md describes (web app, single-file app, iPhone/Android/Premium previews, the
website and its Cloudflare zip, and the Linux ARM64 desktop installers), then tell me where each file ended up.
```

## 4. Put it on GitHub
```
Make this folder a git repository if it isn't one, check that no secrets are in it (.dev.vars, .p8, Stripe or
webhook keys), and push everything to a new public GitHub repo called owestar on my account (asteya01). Use
gh if it's installed and logged in; otherwise walk me through creating the repo in the browser and then push.
```

## 5. Go live (server, payments, sign-in)
```
Help me put the Owestar server online. Walk me through owestar-server/deploy.sh step by step in plain words
(I have a Stripe account in test mode). After it prints the server address, run desk/tools/set_server.py with
it, rebuild everything, and test a Pro purchase and a Max upgrade with the 4242 test card.
```

## 6. Website on Cloudflare Pages (drag-and-drop updates)
```
I'm putting the website on Cloudflare Pages by drag and drop. When I give you the pages.dev address, replace
https://owestar.asteya.workers.dev with it everywhere (desk/app, desk/main.js, cf/build, owestar-server), rebuild
everything and give me the new site zip.
```

## Every time you ask for a change, end your message with this
```
Follow CLAUDE.md: keep every existing feature, keep the design original and on-theme (docs/design.md), work on
iPhone, Android, desktop and the web app, rebuild everything, run the related tests, check phone and desktop
sizes in light and dark mode, and tell me plainly what changed.
```
