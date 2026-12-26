# Optional: host the website on Vercel

You do not need this. Cloudflare Pages already hosts the site for free. Use Vercel only if you want a second home for it (Pro is $20 a month).

1. Build the site as usual (`bash desk/tools/rebuild_all.sh`).
2. From the project folder: `cp deploy/vercel/vercel.json vercel.json && npx vercel --prod`.
3. Remove the copied `vercel.json` afterwards if you do not want it in the repo root.

The file repeats the rules in `cf/owestar-site/_headers` (security headers, the microphone allowed only inside /app/, long caching for fonts and images, no caching for the service worker).
Not tested on a real Vercel account.
