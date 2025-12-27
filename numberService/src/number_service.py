"""ZeroMQ ROUTER service implementation."""

from __future__ import annotations

import asyncio
import json
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from random import uniform
from typing import Sequence

import zmq
import zmq.asyncio
from zmq.asyncio import Socket


@dataclass(slots=True)
class TestRequest:
    sessionId: str
    transactionId: str


@dataclass(slots=True)
class TestResponse(TestRequest):
    timestamp: str
    body: str = "This is a response from NumberService."


@dataclass(slots=True)
class ServiceConfig:
    router_endpoint: str


class NumberService:
    def __init__(self, config: ServiceConfig) -> None:
        """Initialize the ROUTER service with its configuration."""
        self._config = config
        self._context = zmq.asyncio.Context.instance()
        self._socket: Socket = self._context.socket(zmq.ROUTER)
        self._serve_task: asyncio.Task[None] | None = None
        self._inprogress_requests: set[asyncio.Task[None]] = set()

    async def start(self) -> None:
        """Bind the ROUTER socket and start receiving requests."""
        self._socket.bind(self._config.router_endpoint)
        self._serve_task = asyncio.create_task(self._serve(), name="router-serve")
        print(f"NumberService listening on {self._config.router_endpoint}")

    async def stop(self) -> None:
        """Stop serving requests, drain inflight handlers, and close resources."""
        if self._serve_task:
            self._serve_task.cancel()
            try:
                await self._serve_task
            except asyncio.CancelledError:
                pass
        await self._drain_inflight_requests()
        self._socket.close(linger=0)
        self._context.term()
        print("NumberService shutdown complete")

    async def _serve(self) -> None:
        """Main loop that receives ZeroMQ messages and dispatches handlers."""
        while True:
            try:
                frames = await self._socket.recv_multipart()
            except asyncio.CancelledError:
                raise

            if not frames:
                continue

            envelope, payload = frames[:-1], frames[-1]
            task = asyncio.create_task(self._handle_request(envelope, payload))
            self._inprogress_requests.add(task)
            task.add_done_callback(self._inprogress_requests.discard)

    async def _handle_request(self, envelope: Sequence[bytes], payload: bytes) -> None:
        """Decode a request, simulate processing delay, and send a response."""
        response_frames = list(envelope)

        try:
            request = TestRequest(**json.loads(payload.decode("utf-8")))
        except (json.JSONDecodeError, TypeError) as error:
            print(f"Failed to decode request: {error}")
            return

        await asyncio.sleep(uniform(0.1, 1.0))

        response = TestResponse(
            sessionId=request.sessionId,
            transactionId=request.transactionId,
            timestamp=datetime.now(tz=timezone.utc).isoformat(),
        )

        response_payload = json.dumps(asdict(response)).encode("utf-8")
        message: Sequence[bytes] = [*response_frames, response_payload]
        await self._socket.send_multipart(message)  # type: ignore

    async def _drain_inflight_requests(self) -> None:
        """Cancel and await any pending request handlers during shutdown."""
        while self._inprogress_requests:
            task = self._inprogress_requests.pop()
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
