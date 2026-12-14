# ---- Stage 1: install production dependencies ----
FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---- Stage 2: runtime image ----
FROM node:24-alpine
LABEL org.opencontainers.image.title="student-management-system" \
      org.opencontainers.image.description="Student Management System (DevOps SEN-429 Assignment 2)" \
      org.opencontainers.image.authors="Syed Mughees Ali (02-131232-017)"

ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

# The app never runs npm at runtime. Removing the npm/npx/corepack CLIs that ship with the
# base image drops their bundled dependencies (e.g. tar), which Trivy reported as HIGH.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public

# Run as the unprivileged "node" user that ships with the official image
USER node
EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
