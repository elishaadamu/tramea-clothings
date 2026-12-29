import nodemailer from "nodemailer";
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

/**
 * Real SMTP Email Adapter (e.g. Gmail SMTP with App Password, Resend SMTP, Postmark SMTP).
 * Enabled automatically when EMAIL_MODE=smtp and SMTP_HOST/SMTP_USER/SMTP_PASS are set.
 */
export class SmtpEmailAdapter implements EmailAdapter {
  private readonly host: string;
  private readonly port: number;
  private readonly user: string;
  private readonly pass: string;
  private readonly from: string;

  constructor(cfg: { host: string; port: number; user: string; pass: string; from: string }) {
    this.host = cfg.host;
    this.port = cfg.port;
    this.user = cfg.user;
    this.pass = cfg.pass;
    this.from = cfg.from;
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    try {
      const transporter = nodemailer.createTransport({
        host: this.host,
        port: this.port,
        secure: this.port === 465,
        auth: {
          user: this.user,
          pass: this.pass,
        },
      });
      const info = await transporter.sendMail({
        from: this.from,
        to: message.to,
        subject: message.subject,
        html: message.html,
      });
      return {
        status: "SENT",
        messageId: info.messageId,
        provider: "smtp",
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "SMTP send failed";
      logger.error("SMTP email send failed", {
        to: message.to,
        templateKey: message.templateKey,
        error: errorMsg,
      });
      return {
        status: "FAILED",
        messageId: `failed-${Date.now()}`,
        provider: "smtp",
        error: errorMsg,
      };
    }
  }
}

export function getEmailAdapter(): EmailAdapter {
  const mode = (process.env.EMAIL_MODE ?? "").toLowerCase();
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT ?? "587") || 587;
  const from = process.env.EMAIL_FROM?.trim() || (user ? `TRAMÉA <${user}>` : "shop.trameaclothings@gmail.com");

  if ((mode === "smtp" || mode === "") && host && user && pass) {
    return new SmtpEmailAdapter({ host, port, user, pass, from });
  }
  return new ConsoleEmailAdapter();
}
