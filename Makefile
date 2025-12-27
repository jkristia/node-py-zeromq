help: ## show available make targets
	@awk -F ':|##' '/^[^\t].+:.*##/ { printf "\033[36mmake %-28s\033[0m %s\n", $$1, $$NF }' $(MAKEFILE_LIST) | sort

compose-build-run: ## build and run all services
	docker compose build numberservice myapp-session-1 myapp-session-2
	docker compose up

compose-down: ## stop all services
	docker compose down

install: ## install python and npm dependencies
	test -d .venv || python3 -m venv .venv
	./.venv/bin/pip install -r requirements.txt
	cd myapp && npm install