FROM node:22-alpine AS frontend
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-fund --no-audit
COPY index.html vite.config.ts tsconfig*.json ./
COPY public ./public
COPY src ./src
RUN npm run build

FROM golang:1.26-alpine AS backend
WORKDIR /app
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server ./
RUN CGO_ENABLED=0 go build -trimpath -o /out/waimaobang .

FROM alpine:3.22 AS api
RUN apk add --no-cache ca-certificates tzdata && adduser -D app
COPY --from=backend /out/waimaobang /usr/local/bin/waimaobang
USER app
ENV ADDR=0.0.0.0:8080
EXPOSE 8080
ENTRYPOINT ["waimaobang"]

FROM nginx:stable-alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend /app/dist /usr/share/nginx/html
EXPOSE 80
