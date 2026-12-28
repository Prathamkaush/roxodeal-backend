import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
@Catch()
export class ApiErrors implements ExceptionFilter {
  private readonly logger = new Logger(ApiErrors.name);
  private logFailure(error: any, host: ArgumentsHost, status: number) {
    const req = host.switchToHttp().getRequest();
    // Never log request bodies, headers, URLs/queries, or exception messages.
    // ORM messages can include query arguments and connection credentials.
    const symbol = (value: unknown) =>
      typeof value === "string" && /^[a-zA-Z0-9_.:$ /-]{1,160}$/.test(value)
        ? value
        : undefined;
    const frames =
      typeof error?.stack === "string"
        ? error.stack
            .split("\n")
            .filter((line: string) => /^\s+at\s/.test(line))
            .slice(0, 8)
            .join("\n")
        : undefined;
    this.logger.error(
      JSON.stringify({
        status,
        method: symbol(req?.method),
        route: symbol(req?.route?.path) || "unmatched",
        errorType: symbol(error?.name) || "UnknownError",
        code: symbol(error?.code),
        model: symbol(error?.meta?.modelName),
        column: symbol(error?.meta?.column),
      }),
      frames,
    );
  }
  catch(error: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    res.setHeader("Cache-Control", "no-store");
    if (error instanceof HttpException) {
      if (error.getStatus() >= 500)
        this.logFailure(error, host, error.getStatus());
      const detail = error.getResponse();
      if (
        error.getStatus() === 429 &&
        typeof detail === "object" &&
        "retryAfter" in detail
      )
        res.setHeader("Retry-After", String(detail.retryAfter));
      return res.status(error.getStatus()).json(error.getResponse());
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      const status =
        error.code === "P2002" ? 409 : error.code === "P2025" ? 404 : 400;
      this.logFailure(error, host, status);
      return res.status(status).json({
        statusCode: status,
        message:
          status === 409
            ? "This record already exists"
            : status === 404
              ? "Record not found"
              : "Invalid record reference or value",
      });
    }
    this.logFailure(error, host, 500);
    return res.status(500).json({
      statusCode: 500,
      message: "An unexpected server error occurred",
    });
  }
}
