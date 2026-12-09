# Build:  docker build -t idea-pipeline .
# Stage 1 tests and builds the app; stage 2 is the platform's static-site server. Both base images are pinned by digest.

FROM node@sha256:7cac8c49096be811e6fd4b965ace0998580f863837b09ad882cc236c461ac48a AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm test && npm run build
# The platform generates the policy pages at the repository root.
RUN for d in legal .well-known; do if [ -d "$d" ]; then cp -r "$d" dist/; fi; done

FROM nginxinc/nginx-unprivileged@sha256:a8cb0f33d51fa107c96fd2bd3a71aaf564ec131e9d2bdf8700944f0ed8b170d7
# The publisher rebuilds the base image only now and then: take the Alpine package fixes released since, so the image scan stays clean.
USER root
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
# The image's own unprivileged user (uid 101); stated last so the Dockerfile scan and the runtime agree.
USER 101:101
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3   CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
