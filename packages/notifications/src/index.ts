import { createLogger } from "@tramea/shared";

export * from "./templates";

const logger = createLogger("notifications");

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  templateKey: string;
  relatedOrderId?: string;
}

export interface EmailSendResult {
  status: "SENT" | "LOGGED_SANDBOX" | "FAILED";
  messageId: string;
  provider: string;
  error?: string;
}

export interface EmailAdapter {
  send(message: EmailMessage): Promise<EmailSendResult>;
}

/**
 * Console / Sandbox Email Adapter.
 * Persists messages via the caller into Notification table for admin preview instead of sending outbound SMTP in dev.
 */
export class ConsoleEmailAdapter implements EmailAdapter {
  async send(message: EmailMessage): Promise<EmailSendResult> {
    const messageId = `sandbox-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    logger.info("Sandbox email recorded (no live SMTP sent)", {
      messageId,
      to: message.to,
      subject: message.subject,
      templateKey: message.templateKey,
      relatedOrderId: message.relatedOrderId,
    });
    return {
      status: "LOGGED_SANDBOX",
      messageId,
      provider: "console-sandbox",
    };
  }
}

export function getEmailAdapter(): EmailAdapter {
  // SMTP transport can be wired in Phase 8 when SMTP_HOST/SMTP_USER/SMTP_PASS are configured.
  return new ConsoleEmailAdapter();
}
