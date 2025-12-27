import { randomUUID } from "crypto";
import { Dealer } from "zeromq";
import { NumberServiceRequest, NumberServiceResponse } from "./types/messages";

// Tracks callbacks waiting for a specific transaction response from NumberService.
interface PendingRequest {
    resolve: (response: NumberServiceResponse) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
}

export interface NumberServiceClientOptions {
    endpoint: string;
    sessionId: string;
    requestTimeoutMs?: number;
}

// Async Dealer client that multiplexes NumberService requests over ZeroMQ.
export class NumberServiceClient {
    private readonly _socket: Dealer;
    private _connected = false;
    private readonly _timeoutMs: number;
    private _receiverLoop?: Promise<void>;
    private readonly _pendingRequests = new Map<string, PendingRequest>();
    private _shuttingDown = false;

    constructor(private readonly _options: NumberServiceClientOptions) {
        this._socket = new Dealer({ linger: 0 });
        this._timeoutMs = _options.requestTimeoutMs ?? 5_000;
        this._socket.routingId = _options.sessionId;
    }

    async connect(): Promise<void> {
        if (this._connected) {
            return;
        }
        console.log(`Connecting to NumberService at ${this._options.endpoint}...`);
        this._shuttingDown = false;
        await this._socket.connect(this._options.endpoint);
        this._connected = true;
        console.log("Connected to NumberService");
        this.startReceiverLoop();
    }

    async close(): Promise<void> {
        if (!this._connected) {
            return;
        }

        this._connected = false;
        this._shuttingDown = true;
        await this._socket.close();
        await this._receiverLoop?.catch(() => undefined);
        this._receiverLoop = undefined;
        this.rejectAllPending(new Error("ZeroMQ client closed"));
    }

    async send(request: NumberServiceRequest): Promise<NumberServiceResponse> {
        if (!this._connected) {
            throw new Error("ZeroMQ client not connected");
        }

        const transactionId = request.transactionId ?? randomUUID();
        const payload = Buffer.from(
            JSON.stringify({ ...request, transactionId })
        );
        console.log(`Sending request ${JSON.stringify({ ...request, transactionId })}`);
        await this._socket.send(payload);

        return await new Promise<NumberServiceResponse>((resolve, reject) => {
            const timeout = setTimeout(() => {
                this._pendingRequests.delete(transactionId);
                reject(new Error("ZeroMQ response timed out"));
                // Allow process to exit naturally if only this timer remains.
            }, this._timeoutMs).unref();

            this._pendingRequests.set(transactionId, {
                resolve,
                reject,
                timeout,
            });
        });
    }

    // Boots a single long-lived receive loop that dispatches responses.
    private startReceiverLoop(): void {
        if (this._receiverLoop) {
            return;
        }

        this._receiverLoop = (async () => {
            while (this._connected && !this._shuttingDown) {
                try {
                    const frames = await this._socket.receive();
                    if (!frames.length) {
                        continue;
                    }

                    const message = frames[frames.length - 1];
                    this.handleIncomingMessage(message);
                } catch (error) {
                    if (this._shuttingDown) {
                        break;
                    }
                    this.rejectAllPending(
                        error instanceof Error
                            ? error
                            : new Error("ZeroMQ receive failed")
                    );
                    break;
                }
            }
        })();
    }

    // Routes an inbound ZeroMQ frame to the matching pending request.
    private handleIncomingMessage(message: Buffer): void {
        let response: NumberServiceResponse;
        try {
            response = JSON.parse(message.toString("utf-8"));
        } catch (error) {
            console.error("Failed to parse NumberService response", error);
            return;
        }

        const pending = this._pendingRequests.get(response.transactionId);
        if (!pending) {
            return;
        }

        clearTimeout(pending.timeout);
        this._pendingRequests.delete(response.transactionId);
        pending.resolve(response);
        console.log(`Received response ${JSON.stringify(response)}`);
    }

    private rejectAllPending(error: Error): void {
        for (const [transactionId, pending] of this._pendingRequests.entries()) {
            clearTimeout(pending.timeout);
            pending.reject(error);
            this._pendingRequests.delete(transactionId);
        }
    }
}
