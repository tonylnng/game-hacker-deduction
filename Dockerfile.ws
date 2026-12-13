# hacker-deduct-ws: Authoritative multiplayer game engine & world-event service over internal TLS/HTTPS
FROM node:22-alpine

RUN apk add --no-cache openssl && \
    mkdir -p /certs && \
    openssl req -x509 -newkey rsa:2048 -nodes \
      -keyout /certs/hacker-deduct-ws.key \
      -out /certs/hacker-deduct-ws.crt \
      -days 3650 \
      -subj "/CN=hacker-deduct-ws"

WORKDIR /app
COPY server ./server

ENV TLS_CERT=/certs/hacker-deduct-ws.crt
ENV TLS_KEY=/certs/hacker-deduct-ws.key
ENV WS_TLS_PORT=8444
ENV HEALTH_PORT=8081

EXPOSE 8444 8081
CMD ["node", "server/wsServer.mjs"]
