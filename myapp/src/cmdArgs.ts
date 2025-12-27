import { parseArgs } from "node:util";

export interface MainConfig {
    sessionId: string;
    httpPort: number;
    routerEndpoint: string;
}

interface CliArgValues {
    "session-id"?: string;
    "http-port"?: string;
    "router-endpoint"?: string;
    [key: string]: string | undefined;
}

export class CmdArgs {
    readonly sessionId: string;
    readonly httpPort: number;
    readonly routerEndpoint: string;

    private constructor(params: MainConfig) {
        this.sessionId = params.sessionId;
        this.httpPort = params.httpPort;
        this.routerEndpoint = params.routerEndpoint;
    }

    static parse(): CmdArgs {
        const result = parseArgs({
            strict: false,
        });
        const values = result.values as CliArgValues;

        const sessionId = values["session-id"] ?? "session-1";
        const httpPortValue = values["http-port"] ?? "8001";
        const routerEndpoint = values["router-endpoint"] ?? "tcp://numberservice:5555";

        const httpPort = Number(httpPortValue);
        if (!Number.isFinite(httpPort)) {
            throw new Error("--http-port must be a number");
        }

        return new CmdArgs({ sessionId, httpPort, routerEndpoint });
    }

    toConfig(): MainConfig {
        return {
            sessionId: this.sessionId,
            httpPort: this.httpPort,
            routerEndpoint: this.routerEndpoint,
        };
    }
}
