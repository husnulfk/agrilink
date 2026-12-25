# syntax=docker/dockerfile:1

FROM golang:1.25-alpine AS builder
WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /app/bin/api ./cmd/api \
 && CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /app/bin/seed ./cmd/seed

FROM alpine:3.21
RUN apk --no-cache add ca-certificates tzdata
WORKDIR /app

COPY --from=builder /app/bin/api /app/api
COPY --from=builder /app/bin/seed /app/seed
RUN mkdir -p /app/uploads/avatars /app/uploads/evidence && chown -R 65534:65534 /app/uploads

EXPOSE 8080
USER 65534:65534
ENTRYPOINT ["/app/api"]
