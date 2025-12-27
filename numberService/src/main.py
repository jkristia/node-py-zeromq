"""Application entry-point for the NumberService."""

from __future__ import annotations

import argparse
import asyncio
import signal
from typing import Final

from number_service import NumberService, ServiceConfig


class CmdArgs:
    def __init__(self, router_endpoint: str) -> None:
        self.router_endpoint = router_endpoint

    @classmethod
    def parse(cls) -> "CmdArgs":
        parser = argparse.ArgumentParser(
            description="Run the NumberService ROUTER endpoint."
        )
        parser.add_argument(
            "--router-endpoint",
            default="tcp://*:5555",
            help="ZeroMQ endpoint to bind for ROUTER socket (default: %(default)s)",
        )
        args = parser.parse_args()
        return cls(router_endpoint=args.router_endpoint)


class Main:
    def __init__(self, args: CmdArgs) -> None:
        self._args = args
        self._config = self._load_config()
        self._service = NumberService(self._config)
        self._stop_event: Final[asyncio.Event] = asyncio.Event()

    async def run(self) -> None:
        loop = asyncio.get_running_loop()
        self._register_signal_handlers(loop)
        await self._service.start()
        await self._stop_event.wait()
        await self._service.stop()

    def request_shutdown(self) -> None:
        if not self._stop_event.is_set():
            self._stop_event.set()

    def _register_signal_handlers(self, loop: asyncio.AbstractEventLoop) -> None:
        for sig in (signal.SIGTERM, signal.SIGINT):
            try:
                loop.add_signal_handler(sig, self.request_shutdown)
            except NotImplementedError:
                signal.signal(sig, lambda _s, _f: self.request_shutdown())

    def _load_config(self) -> ServiceConfig:
        return ServiceConfig(router_endpoint=self._args.router_endpoint)


async def run_app() -> None:
    args = CmdArgs.parse()
    app = Main(args)
    await app.run()


if __name__ == "__main__":
    try:
        asyncio.run(run_app())
    except KeyboardInterrupt:
        pass
