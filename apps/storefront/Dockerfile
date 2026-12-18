# The website. Built from the project's top folder: docker build -f apps/storefront/Dockerfile .
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json turbo.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/storefront/package.json apps/storefront/
RUN npm ci --workspace apps/storefront --include-workspace-root --no-audit --no-fund
COPY apps/storefront apps/storefront
WORKDIR /app/apps/storefront
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
EXPOSE 8000
# Pages read the shop server while they are built, so the build runs when the container starts, once the shop server is up.
CMD ["sh", "-c", "npx next build && npx next start -p 8000"]
