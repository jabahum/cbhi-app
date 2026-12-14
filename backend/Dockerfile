FROM golang:1.26.12-alpine AS development

WORKDIR /app

RUN apk add --no-cache ca-certificates wget

COPY go.mod go.sum ./
RUN go mod download

COPY . .

EXPOSE 8080

CMD ["go", "run", "./cmd/api"]

FROM --platform=$BUILDPLATFORM golang:1.26.12-alpine AS build

WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG TARGETOS
ARG TARGETARCH
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM alpine:3.23 AS production

RUN apk add --no-cache ca-certificates wget && adduser -D -H -u 10001 app
COPY --from=build /out/api /usr/local/bin/api
USER app
ENV APP_ENV=production HTTP_ADDR=:8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD wget --quiet --tries=1 --spider http://127.0.0.1:8080/health || exit 1
CMD ["api"]

