# TsPyZeroMq

Node.js (TypeScript) gateway talking to a Python ZeroMQ service via DEALER/ROUTER sockets.

## Project Layout

- `myapp/`: Express backend (TypeScript) exposing HTTP API and forwarding messages over ZeroMQ DEALER socket.
- `numberService/`: Async Python ROUTER service responding to requests.
- `docker-compose.yml`: Spins up both services for local integration tests.
- `requirements.txt`: Python dependencies for NumberService.

## Prerequisites

- Node.js 20+
- Python 3.12+
- `pip` and `virtualenv` (for local Python work)
- Docker + Docker Compose (optional, for container workflow)

## Setup

### MyApp (TypeScript)

```bash
cd myapp
npm install
npm run dev
```

Environment variables:

| Name | Default | Description |
| --- | --- | --- |
| `SESSION_ID` | `session-1` | Session identifier passed to NumberService |
| `HTTP_PORT` | `8001` | Port for Express server |
| `NUMBER_SERVICE_ENDPOINT` | `tcp://numberservice:5555` | ZeroMQ endpoint for NumberService |

### NumberService (Python)

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python numberService/src/main.py
```

Set `ROUTER_ENDPOINT` (default `tcp://*:5555`) to change the bind address.

### Docker Compose

```bash
docker compose up --build
```

This starts NumberService and one MyApp instance (session 1, port 8001).

## API Contract

**Endpoint:** `POST /api/number-service/test`

**Request body:**

```json
{
  "transactionId": "abc-123"
}
```

**Response body:**

```json
{
  "sessionId": "session-1",
  "transactionId": "abc-123",
  "timestamp": "2024-09-18T12:34:56.000Z"
}
```

Timestamp is produced by NumberService using UTC ISO-8601 format.
