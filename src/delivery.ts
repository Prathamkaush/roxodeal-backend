import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createTransport } from "nodemailer";
// Retry only temporary transport/provider errors, keeping the same message/code.
export async function retryDelivery<T>(
  send: () => Promise<T>,
  wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<T> {
  const retryDeadline = Date.now() + 6000;
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (error) {
      const failure = error as { code?: string; responseCode?: number };
      const temporary =
        ["ETIMEDOUT", "ECONNECTION", "ECONNRESET", "EAI_AGAIN"].includes(
          failure.code || "",
        ) ||
        (failure.responseCode != null &&
          failure.responseCode >= 400 &&
          failure.responseCode < 500);
      const delay = 500 * (attempt + 1);
      if (!temporary || attempt >= 2 || Date.now() + delay >= retryDeadline)
        throw error;
      await wait(delay);
    }
  }
}
@Injectable()
export class Delivery {
  private readonly logger = new Logger(Delivery.name);
  ensureSms() {
    if (!process.env.SMS_PROVIDER_URL || !process.env.SMS_PROVIDER_TOKEN)
      throw new ServiceUnavailableException(
        "SMS delivery is not configured. Contact support.",
      );
  }
  async sms(phone: string, message: string) {
    this.ensureSms();
    const r = await fetch(process.env.SMS_PROVIDER_URL!, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SMS_PROVIDER_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to: phone, message }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok)
      throw new ServiceUnavailableException(
        "SMS delivery failed. Please try again later.",
      );
  }
  async email(to: string, subject: string, text: string) {
    if (!process.env.SMTP_HOST || !process.env.SMTP_FROM)
      throw new ServiceUnavailableException(
        "Email delivery is not configured. Contact support.",
      );
    try {
      const transport = createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_PORT === "465",
        connectionTimeout: 3000,
        greetingTimeout: 3000,
        socketTimeout: 6000,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
          : undefined,
      });
      const result = await retryDelivery(() =>
        transport.sendMail({ from: process.env.SMTP_FROM, to, subject, text }),
      );
      if (!result.accepted?.length || result.rejected?.length)
        throw new Error("Recipient was not accepted by the mail server");
    } catch (error) {
      const failure = error as { code?: string; responseCode?: number };
      this.logger.error(
        `Email delivery failed (code=${failure.code || "REJECTED"}, response=${failure.responseCode || "unknown"})`,
      );
      throw new ServiceUnavailableException(
        "Email delivery failed. Please try again later.",
      );
    }
  }
}
