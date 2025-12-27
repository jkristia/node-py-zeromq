#!/usr/bin/env python3
"""Exercise MyApp instances concurrently to stress NumberService."""

from __future__ import annotations

import asyncio
from typing import Dict, Iterable, List, Tuple

import httpx

SESSION_TARGETS: Dict[str, str] = {
    "session-1": "http://localhost:8001",
    "session-2": "http://localhost:8002",
}

HEALTH_PATH = "/health"
TEST_PATH = "/api/number-service/test"
TOTAL_TEST_REQUESTS = 5
REQUEST_BODY: Dict[str, object] = {}


async def check_health(client: httpx.AsyncClient, session: str, base_url: str) -> None:
    """Validate that a MyApp instance responds on its health endpoint."""
    response = await client.get(f"{base_url}{HEALTH_PATH}")
    response.raise_for_status()
    print(f"[health] {session} ok {response.status_code}")


async def hit_test_endpoint(
    client: httpx.AsyncClient,
    session: str,
    base_url: str,
    attempt: int,
) -> None:
    response = await client.post(f"{base_url}{TEST_PATH}", json=REQUEST_BODY)
    response.raise_for_status()
    payload = response.json()
    print(f"[test #{attempt}] {session} -> {payload}")


async def run_health_checks(client: httpx.AsyncClient) -> List[Exception]:
    tasks = [
        asyncio.create_task(check_health(client, session, base_url))
        for session, base_url in SESSION_TARGETS.items()
    ]
    return await _gather_with_exceptions(tasks)


async def run_test_requests(client: httpx.AsyncClient) -> List[Exception]:
    session_pairs: List[Tuple[str, str]] = list(SESSION_TARGETS.items())
    tasks = []
    for attempt in range(1, TOTAL_TEST_REQUESTS + 1):
        session, base_url = session_pairs[(attempt - 1) % len(session_pairs)]
        tasks.append(
            asyncio.create_task(
                hit_test_endpoint(client, session, base_url, attempt),
            ),
        )
    return await _gather_with_exceptions(tasks)


async def _gather_with_exceptions(
    tasks: Iterable[asyncio.Task[None]],
) -> List[Exception]:
    errors: List[Exception] = []
    for result in await asyncio.gather(*tasks, return_exceptions=True):
        if isinstance(result, Exception):
            errors.append(result)
    return errors


async def main() -> None:
    async with httpx.AsyncClient(timeout=10.0) as client:
        health_errors = await run_health_checks(client)
        test_errors = await run_test_requests(client)

    if health_errors or test_errors:
        for label, errors in ("health", health_errors), ("test", test_errors):
            for error in errors:
                print(f"[error] {label}: {error}")
        raise SystemExit(1)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        raise SystemExit(130)
