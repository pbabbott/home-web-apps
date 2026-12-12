FROM nginx:alpine
# Source repository, as an OCI label (also forces a rebuild of this image).
LABEL org.opencontainers.image.source="https://github.com/pbabbott/home-web-apps"
# COPY before the apk upgrade so this layer's cache key changes on every
# build (storybook-static's content hash differs each time) — otherwise the
# registry build cache serves a stale apk upgrade indefinitely, since
# nothing else in this Dockerfile varies between builds. The upgrade pulls
# base-image security fixes (for example libexpat 2.10.0), so an image published
# before a fix reaches the Alpine repositories stays vulnerable until rebuilt.
COPY ./storybook-static /usr/share/nginx/html
# Naming libexpat, busybox and openssl changes this layer's command, so a build cached from before
# their fixes (libexpat 2.10.0, busybox 1.37.0-r32, openssl 3.5.10) cannot be reused; the full upgrade still covers the rest.
RUN apk update && apk upgrade --no-cache libexpat busybox libcrypto3 libssl3 && apk upgrade --no-cache
