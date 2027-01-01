FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl fontconfig fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
# Non-routable build values. Supply the actual secrets only to the running services.
RUN DATABASE_URL=postgresql://localhost/build npm ci --include=dev --no-audit --no-fund
COPY . .
RUN chmod -R a+rX src public prisma && chmod a+r *.json *.ts *.traineddata
RUN DATABASE_URL=postgresql://localhost/build SUPABASE_URL=https://build.invalid SUPABASE_SERVICE_ROLE_KEY=build-placeholder npm run build && chown -R node:node /app/.next
RUN install -d -m 700 -o node -g node /state
USER node
ENV NODE_ENV=production FORCE_HTTPS=true ALLOW_HTTP_SESSION=false PORT=3000
EXPOSE 3000
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0"]
