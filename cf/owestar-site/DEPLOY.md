# Putting the Owestar site online (no terminal needed)

The site is plain files, so Cloudflare Pages can host it from a drag and drop.

## First time
1. dash.cloudflare.com > Workers & Pages > Create application > Pages > Drag and drop your files.
2. Name the project `owestar` and drop in the zip. You get a web address like https://owestar.pages.dev.

## Every update after that
Workers & Pages > owestar > Create deployment > drop in the new zip > Save and deploy. The address stays the same.

## Your own domain (optional)
Pages project > Custom domains > Set up a domain. Then send the address to Claude so the links in the site and apps match.
