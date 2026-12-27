FROM node:26 AS build

ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY

WORKDIR /app

COPY ./package*.json ./

RUN npm ci --ignore-scripts

COPY . .

RUN npm run build

FROM node:26-slim AS frontend

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

WORKDIR /app

COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# The app code stays owned by root, so a compromised server process cannot rewrite it.
RUN mkdir -p .next/cache && chown node:node .next/cache

USER node

EXPOSE 3000

CMD ["node", "server.js"]

FROM caddy:2 AS reverse_proxy

COPY caddy/Caddyfile /etc/caddy/Caddyfile
COPY caddy/down.html /srv/public/down.html
COPY caddy/closed.html /srv/public/closed.html
