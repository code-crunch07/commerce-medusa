# The shop server and admin. Built from the project's top folder: docker build -f apps/backend/Dockerfile .
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json turbo.json ./
COPY apps/backend/package.json apps/backend/
COPY apps/storefront/package.json apps/storefront/
RUN npm ci --workspace apps/backend --include-workspace-root --no-audit --no-fund
COPY apps/backend apps/backend
RUN cd apps/backend && npx medusa build

FROM node:22-bookworm-slim
ENV NODE_ENV=production
# The same packages the build used, so versions never drift.
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/apps/backend/.medusa/server /app/server
WORKDIR /app/server
# Photos that were already uploaded. New uploads go to the same folder, which is kept in a Docker volume.
COPY apps/backend/static ./static
EXPOSE 9000
# Brings the database up to date, then starts.
CMD ["sh", "-c", "npx medusa db:migrate && npm run start"]
