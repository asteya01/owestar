# OPTIONAL: run the Owestar server on Fly.io instead of Cloudflare. Cloudflare is free and already works, so you do not need this yet.
# Not tested on Fly itself. It runs the same server code with Wrangler's local runtime and keeps its data on a Fly volume at /data.
FROM node:20-slim
WORKDIR /srv
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm install wrangler@4 --no-audit --no-fund
COPY wrangler.toml ./
COPY src ./src
ENV CLOUDFLARE_INCLUDE_PROCESS_ENV=true WRANGLER_SEND_METRICS=false
EXPOSE 8787
CMD ["npx","wrangler","dev","--ip","0.0.0.0","--port","8787","--persist-to","/data","--local"]
