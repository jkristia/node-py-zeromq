import http from "http";
import { CmdArgs, MainConfig } from "./cmdArgs";
import { Server } from "./server";
import { NumberServiceClient } from "./zeromqClient";

class Main {
    private server?: http.Server;
    private readonly client: NumberServiceClient;

    constructor(private readonly config: MainConfig) {
        this.client = new NumberServiceClient({
            endpoint: config.routerEndpoint,
            sessionId: config.sessionId,
        });
    }

    async start(): Promise<void> {
        await this.client.connect();
        const app = new Server({ sessionId: this.config.sessionId, client: this.client }).instance;

        await new Promise<void>((resolve) => {
            this.server = app.listen(this.config.httpPort, () => {
                console.log(`MyApp listening on port ${this.config.httpPort}`);
                resolve();
            });
        });

        this.registerSignalHandlers();
    }

    private registerSignalHandlers(): void {
        const stop = async () => {
            await this.shutdown();
            process.exit(0);
        };

        process.once("SIGTERM", stop);
        process.once("SIGINT", stop);
    }

    async shutdown(): Promise<void> {
        if (this.server) {
            await new Promise<void>((resolve, reject) => {
                this.server?.close((error) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve();
                    }
                });
            });
        }

        await this.client.close();
        console.log("MyApp shutdown complete");
    }

    static fromCli(): Main {
        return new Main(CmdArgs.parse().toConfig());
    }
}

const main = Main.fromCli();

main
    .start()
    .catch((error) => {
        console.error("Failed to start MyApp", error);
        process.exit(1);
    });
