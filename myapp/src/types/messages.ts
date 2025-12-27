import { Request } from "express";

export interface NumberServiceRequest {
    sessionId: string;
    transactionId: string;
}

export interface NumberServiceResponse extends NumberServiceRequest {
    timestamp: string;
}

export interface NumberServiceHttpResponse extends NumberServiceResponse { }

export interface NumberServiceHttpErrorResponse extends NumberServiceHttpResponse {
    error: string;
}

export type HttpRequest<TBody> = Request<unknown, unknown, TBody>;
