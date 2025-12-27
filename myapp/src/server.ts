import { StatusCodes } from "http-status-codes";
import express, { Express, NextFunction, Response } from "express";
import { NumberServiceClient } from "./zeromqClient";
import {
    HttpRequest,
    NumberServiceHttpErrorResponse,
    NumberServiceHttpResponse,
    NumberServiceResponse,
} from "./types/messages";

type TestRequestBody = Record<string, never>;

interface HealthResponse {
    status: "ok";
    session: string;
}

export interface ServerOptions {
    sessionId: string;
    client: NumberServiceClient;
}

export class Server {
    private readonly app: Express;
    private transactionCounter = 0;

    constructor(private readonly options: ServerOptions) {
        this.app = express();
        this.configureMiddleware();
        this.registerRoutes();
        this.registerErrorHandler();
    }

    get instance(): Express {
        return this.app;
    }

    private configureMiddleware(): void {
        this.app.use(express.json());
    }

    private registerRoutes(): void {
        this.app.get("/health", (_req: HttpRequest<unknown>, res: Response<HealthResponse>) => {
            const status = StatusCodes.OK;
            res.status(status).json({
                status: "ok",
                session: this.options.sessionId,
            });
        });

        this.app.post(
            "/api/number-service/test",
            async (
                _req: HttpRequest<TestRequestBody>,
                res: Response<NumberServiceHttpResponse | NumberServiceHttpErrorResponse>,
                next: NextFunction
            ) => {
                try {
                    const transactionId = this.getNextTransactionId();
                    const response = await this.options.client.send({
                        sessionId: this.options.sessionId,
                        transactionId,
                    });
                    const status = StatusCodes.OK;
                    res.status(status).json({
                        ...response,
                    });
                } catch (error) {
                    next(error);
                }
            }
        );
    }

    private registerErrorHandler(): void {
        this.app.use((error: unknown, _req: HttpRequest<unknown>, res: Response<NumberServiceHttpErrorResponse>, _next: NextFunction) => {
            const message = error instanceof Error ? error.message : "Unknown error";
            const status = StatusCodes.INTERNAL_SERVER_ERROR;
            res.status(status).json({
                sessionId: this.options.sessionId,
                transactionId: "",
                timestamp: new Date().toISOString(),
                error: message,
            });
        });
    }

    private getNextTransactionId(): string {
        this.transactionCounter += 1;
        return `${this.options.sessionId}-${this.transactionCounter}`;
    }
}
