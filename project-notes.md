# Project Notes: TsPyZeroMq

NodeJs (TypeScript) app connecting to python service using async ZeroMQ

## Project Overview

This projects consists of:
- MyApp, a nodejs app which will communicate with python service using async zeromq (DEALER)
- NumberService, python async service with zeromq (ROUTER)


## Recent Work
- Switched MyApp to CLI-driven configuration so session ID, HTTP port, and router endpoint are always passed explicitly (used by VS Code launch configs, Docker Compose, and npm scripts).
- Docker Compose now spins up NumberService plus two MyApp instances (`session-1` on 8001, `session-2` on 8002) to exercise concurrency.
- Added `concurrency_test.py` to call both `/health` endpoints and fire five `/api/number-service/test` requests concurrently for quick regression checks.
- Introduced a Makefile with `make install`, `make compose-build-run`, and `make compose-down` to simplify environment setup and rebuild/run workflows.

## Experiments & Lessons Learned
- **ZeroMQ monitoring attempt:** tried enabling `Dealer.monitor()` (with rebuilt libzmq and the `zeromq/v5-compat` shim) so MyApp could trace connect/disconnect events. The v6 binding used in production containers lacks that API and the compat shim no longer exposes a `Dealer` constructor, so containers crashed. Result: removed all monitoring hooks and reverted Dockerfile changes; timeout-based error handling remains the detection mechanism.


## Design decisions
- node version: 20+
- python version: 3.12+
- **MyApp:**
	- use async epxress for server api, zeromq (DEALER) for communicating with NumberService
	- encapsulate express app in typescript class Main. This is the entry point for the backend app
    - pass session id and http port to app (this will be used when running multiple instances in docker compose)
	- structure:
		- `myapp/src/main.ts`
	- cleanly handle SIGTERM    
    - add launch config for run and debug MyApp
    - add api for testing connection to numberservice, the request should include session and a transaction id, the response should include session, transaction id, timestamp
        - the message from MyApp should be a defined interface
        - the returned message should be a defined interface
- **NumberService**
	- use ZeroMQ (ROUTER), run async, handle concurrent requests from multiple clients
	- structure:
		- `numberService/src/main.py`
	- cleanly handle SIGTERM
    - add launch config for run and debyg NumberService
    - handle test api message from client, define dataclass for request and response
        - serialize as json
- **Docker Compose**
    - create compose file which
        - instantiate NumberService
		- instantiate 2 instances MyApp (session 1 @ 8001, session 2 @ 8002) after NumberService is healthy


## Coding Guidelines
- **TypeScript:**
	- Strict mode enabled
	- use express for API
	- follow typescript naming conversion for files, classes and variables
	- all variables, parameters and return values must be typed
- **Python:**
	- use async zeromq for service
	- follow python naming convention for files, classes and variables
	- all variables, parameters and return values must be typed