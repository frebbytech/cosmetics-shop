import nodemailer from 'nodemailer';
import type { AlertDispatchStatus, OrderDTO } from './types';
import { formatCurrency } from './utils';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isGmailSmtpConfigured(): boolean {
  const user = process.env.GMAIL_SMTP_USER?.trim();
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.trim();
  return Boolean(user && pass && !user.includes('MY_') && !pass.includes('MY_'));
}

export function isArkeselSmsConfigured(): boolean {
  const key = process.env.ARKESEL_API_KEY?.trim();
  return Boolean(key && !key.includes('MY_'));
}

export function normalizeSmsRecipient(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return null;

  const digitsOnly = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (!/^\d{7,15}$/.test(digitsOnly)) return null;

  // Convert Ghana local 10-digit numbers (024xxxxxxx / 055xxxxxxx) to international 233xxxxxxxxx
  if (digitsOnly.startsWith('0') && digitsOnly.length === 10) {
    return `233${digitsOnly.slice(1)}`;
  }

  return digitsOnly;
}

export async function dispatchGmailCodAlertEmail(params: {
  enabled: boolean;
  recipients: string[];
  order: Pick<
    OrderDTO,
    | 'orderNumber'
    | 'customerName'
    | 'customerEmail'
    | 'customerPhone'
    | 'shippingAddress'
    | 'notes'
    | 'totalCents'
    | 'items'
  >;
  isTest?: boolean;
}): Promise<{ status: AlertDispatchStatus; detail: string }> {
  if (!params.enabled) {
    return { status: 'disabled', detail: 'Email alerts are turned off in Admin settings.' };
  }

  if (params.recipients.length === 0) {
    return { status: 'no_recipients', detail: 'No active admin or custom alert emails configured.' };
  }

  if (!isGmailSmtpConfigured()) {
    return {
      status: 'not_configured',
      detail: 'Set GMAIL_SMTP_USER and GMAIL_SMTP_APP_PASSWORD in server environment secrets.',
    };
  }

  const smtpUser = process.env.GMAIL_SMTP_USER!.trim();
  const smtpPass = process.env.GMAIL_SMTP_APP_PASSWORD!.trim();
  const fromName = process.env.GMAIL_FROM_NAME?.trim() || 'BeauTen Store Alerts';

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    const totalFormatted = formatCurrency(params.order.totalCents);
    const prefix = params.isTest ? '[TEST ALERT] ' : '';
    const subject = `${prefix}New COD Order ${params.order.orderNumber} · ${totalFormatted}`;

    const itemLinesPlain = params.order.items
      .map(
        (i) =>
          `- ${i.productName} (${i.shadeName}) x${i.quantity} = ${formatCurrency(i.lineTotalCents)}`
      )
      .join('\n');

    const textBody = [
      `${prefix}New Cash on Delivery Order on BeauTen Storefront`,
      `Order Number: ${params.order.orderNumber}`,
      `Payment Status: Cash on Delivery (Pending Collection)`,
      `Total Due on Delivery: ${totalFormatted}`,
      `Customer: ${params.order.customerName}`,
      `Phone: ${params.order.customerPhone || 'N/A'}`,
      `Email: ${params.order.customerEmail || 'N/A'}`,
      `Delivery Address: ${params.order.shippingAddress || 'N/A'}`,
      params.order.notes ? `Notes: ${params.order.notes}` : '',
      '',
      'Items Ordered:',
      itemLinesPlain,
    ]
      .filter(Boolean)
      .join('\n');

    const itemRowsHtml = params.order.items
      .map(
        (item) =>
          `<tr>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">
              <strong>${escapeHtml(item.productName)}</strong> (${escapeHtml(item.shadeName)})
            </td>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;text-align:right;color:#475569;">
              ${item.quantity}
            </td>
            <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;text-align:right;font-weight:700;color:#0f172a;">
              ${escapeHtml(formatCurrency(item.lineTotalCents))}
            </td>
          </tr>`
      )
      .join('');

    const htmlBody = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;">
        <div style="background:#0f172a;color:#ffffff;padding:18px 22px;">
          <p style="margin:0;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#f472b6;font-weight:700;">
            ${escapeHtml(prefix)}BeauTen Storefront · Cash on Delivery
          </p>
          <h2 style="margin:6px 0 0;font-size:20px;font-weight:700;">
            Order ${escapeHtml(params.order.orderNumber)} — ${escapeHtml(totalFormatted)}
          </h2>
        </div>
        <div style="padding:20px 22px;color:#0f172a;">
          <p style="margin:0 0 14px;font-size:13px;color:#475569;">
            A new <strong>Cash on Delivery</strong> order has been placed and is <strong>pending cash collection</strong> upon delivery.
          </p>
          <table style="width:100%;border-collapse:collapse;margin-bottom:16px;background:#f8fafc;border:1px solid #e2e8f0;">
            <tr>
              <td style="padding:8px 12px;font-size:12px;color:#64748b;width:140px;">Customer</td>
              <td style="padding:8px 12px;font-size:13px;font-weight:700;color:#0f172a;">${escapeHtml(params.order.customerName)}</td>
            </tr>
            <tr>
              <td style="padding:8px 12px;font-size:12px;color:#64748b;">Phone</td>
              <td style="padding:8px 12px;font-size:13px;font-weight:700;color:#0f172a;">${escapeHtml(params.order.customerPhone || 'N/A')}</td>
            </tr>
            <tr>
              <td style="padding:8px 12px;font-size:12px;color:#64748b;">Delivery Address</td>
              <td style="padding:8px 12px;font-size:13px;color:#0f172a;">${escapeHtml(params.order.shippingAddress || 'N/A')}</td>
            </tr>
            ${
              params.order.notes
                ? `<tr>
                    <td style="padding:8px 12px;font-size:12px;color:#64748b;">Notes</td>
                    <td style="padding:8px 12px;font-size:13px;color:#0f172a;">${escapeHtml(params.order.notes)}</td>
                  </tr>`
                : ''
            }
          </table>
          <table style="width:100%;border-collapse:collapse;">
            <thead>
              <tr style="background:#f1f5f9;">
                <th style="padding:8px 10px;text-align:left;font-size:11px;text-transform:uppercase;color:#64748b;">Item</th>
                <th style="padding:8px 10px;text-align:right;font-size:11px;text-transform:uppercase;color:#64748b;">Qty</th>
                <th style="padding:8px 10px;text-align:right;font-size:11px;text-transform:uppercase;color:#64748b;">Total</th>
              </tr>
            </thead>
            <tbody>${itemRowsHtml}</tbody>
          </table>
          <p style="margin:16px 0 0;font-size:15px;font-weight:700;text-align:right;color:#ee2d7a;">
            Collect on Delivery: ${escapeHtml(totalFormatted)}
          </p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"${fromName.replace(/"/g, '')}" <${smtpUser}>`,
      to: params.recipients.join(', '),
      subject,
      text: textBody,
      html: htmlBody,
    });

    return {
      status: 'sent',
      detail: `Sent via Gmail SMTP to ${params.recipients.length} recipient(s).`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gmail SMTP send failed.';
    return {
      status: 'failed',
      detail: message.slice(0, 220),
    };
  }
}

export async function dispatchArkeselCodAlertSms(params: {
  enabled: boolean;
  recipients: string[];
  order: Pick<
    OrderDTO,
    'orderNumber' | 'customerName' | 'customerPhone' | 'shippingAddress' | 'totalCents'
  >;
  isTest?: boolean;
}): Promise<{ status: AlertDispatchStatus; detail: string }> {
  if (!params.enabled) {
    return { status: 'disabled', detail: 'SMS alerts are turned off in Admin settings.' };
  }

  const normalizedPhones = Array.from(
    new Set(
      params.recipients
        .map((p) => normalizeSmsRecipient(p))
        .filter((p): p is string => Boolean(p))
    )
  );

  if (normalizedPhones.length === 0) {
    return {
      status: 'no_recipients',
      detail: 'No valid admin or custom phone numbers configured.',
    };
  }

  if (!isArkeselSmsConfigured()) {
    return {
      status: 'not_configured',
      detail: 'Set ARKESEL_API_KEY in server environment secrets.',
    };
  }

  const apiKey = process.env.ARKESEL_API_KEY!.trim();
  const sender = (process.env.ARKESEL_SENDER_ID?.trim() || 'BeauTen').slice(0, 11);
  const totalFormatted = formatCurrency(params.order.totalCents);
  const prefix = params.isTest ? '[TEST] ' : '';
  const smsBody =
    `${prefix}BeauTen COD Order ${params.order.orderNumber}: ${totalFormatted} due on delivery. ` +
    `Customer: ${params.order.customerName} (${params.order.customerPhone || 'No phone'}). ` +
    `Addr: ${(params.order.shippingAddress || 'N/A').slice(0, 70)}`;

  try {
    const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender,
        message: smsBody,
        recipients: normalizedPhones,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.status === 'error') {
      return {
        status: 'failed',
        detail:
          (typeof data?.message === 'string' && data.message) ||
          `Arkesel HTTP ${res.status}`,
      };
    }

    return {
      status: 'sent',
      detail: `Sent via Arkesel (${sender}) to ${normalizedPhones.length} number(s).`,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Arkesel SMS request failed.';
    return {
      status: 'failed',
      detail: message.slice(0, 220),
    };
  }
}

function formatDeliveryStageLabel(status: OrderDTO['status']): string {
  switch (status) {
    case 'pending':
      return 'Order Placed';
    case 'paid':
      return 'Order Confirmed & Paid';
    case 'processing':
      return 'Preparing Your Order';
    case 'shipped':
      return 'Out for Delivery';
    case 'completed':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
  }
}

export async function dispatchCustomerDeliveryUpdateNotifications(params: {
  order: OrderDTO;
  enabled?: boolean;
}): Promise<{
  emailStatus: AlertDispatchStatus;
  emailDetail: string;
  smsStatus: AlertDispatchStatus;
  smsDetail: string;
}> {
  if (params.enabled === false) {
    return {
      emailStatus: 'disabled',
      emailDetail: 'Customer notification skipped.',
      smsStatus: 'disabled',
      smsDetail: 'Customer notification skipped.',
    };
  }

  const stageLabel = formatDeliveryStageLabel(params.order.status);
  const totalFormatted = formatCurrency(params.order.totalCents);
  const courierLine = params.order.courierName
    ? `${params.order.courierName}${params.order.courierPhone ? ` (${params.order.courierPhone})` : ''}`
    : null;
  const etaLine = params.order.estimatedDelivery || null;
  const noteLine = params.order.trackingNote || null;

  let emailStatus: AlertDispatchStatus = 'no_recipients';
  let emailDetail = 'No customer email on order.';

  if (params.order.customerEmail?.trim()) {
    if (!isGmailSmtpConfigured()) {
      emailStatus = 'not_configured';
      emailDetail = 'Gmail SMTP credentials not configured.';
    } else {
      try {
        const smtpUser = process.env.GMAIL_SMTP_USER!.trim();
        const smtpPass = process.env.GMAIL_SMTP_APP_PASSWORD!.trim();
        const fromName = process.env.GMAIL_FROM_NAME?.trim() || 'BeauTen Store';
        const transporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: { user: smtpUser, pass: smtpPass },
        });

        const subject = `BeauTen Order ${params.order.orderNumber} · ${stageLabel}`;
        const textLines = [
          `Hello ${params.order.customerName},`,
          `Your BeauTen order ${params.order.orderNumber} status is now: ${stageLabel}.`,
          courierLine ? `Courier / Rider: ${courierLine}` : '',
          etaLine ? `Estimated Delivery: ${etaLine}` : '',
          noteLine ? `Delivery Note: ${noteLine}` : '',
          params.order.paymentStatus === 'pending'
            ? `Amount Due on Delivery: ${totalFormatted}`
            : `Order Total: ${totalFormatted} (Paid)`,
          '',
          'You can view live delivery updates anytime on your BeauTen Account page.',
        ].filter(Boolean);

        const htmlBody = `
          <div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:0 auto;border:1px solid #e5e2dc;border-radius:12px;overflow:hidden;background:#ffffff;">
            <div style="background:#0c0c0c;color:#ffffff;padding:18px 22px;">
              <p style="margin:0;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#f472b6;font-weight:700;">
                BeauTen Delivery Update
              </p>
              <h2 style="margin:6px 0 0;font-size:20px;font-weight:700;">
                ${escapeHtml(params.order.orderNumber)} — ${escapeHtml(stageLabel)}
              </h2>
            </div>
            <div style="padding:20px 22px;color:#0c0c0c;">
              <p style="margin:0 0 14px;font-size:14px;color:#475569;">
                Hello <strong>${escapeHtml(params.order.customerName)}</strong>, your order delivery status has been updated.
              </p>
              <table style="width:100%;border-collapse:collapse;background:#faf9f6;border:1px solid #e5e2dc;">
                <tr>
                  <td style="padding:8px 12px;font-size:12px;color:#5b5b5b;width:150px;">Current Stage</td>
                  <td style="padding:8px 12px;font-size:13px;font-weight:700;color:#ee2d7a;">${escapeHtml(stageLabel)}</td>
                </tr>
                ${
                  courierLine
                    ? `<tr>
                        <td style="padding:8px 12px;font-size:12px;color:#5b5b5b;">Courier / Rider</td>
                        <td style="padding:8px 12px;font-size:13px;font-weight:700;color:#0c0c0c;">${escapeHtml(courierLine)}</td>
                      </tr>`
                    : ''
                }
                ${
                  etaLine
                    ? `<tr>
                        <td style="padding:8px 12px;font-size:12px;color:#5b5b5b;">Estimated Delivery</td>
                        <td style="padding:8px 12px;font-size:13px;color:#0c0c0c;">${escapeHtml(etaLine)}</td>
                      </tr>`
                    : ''
                }
                ${
                  noteLine
                    ? `<tr>
                        <td style="padding:8px 12px;font-size:12px;color:#5b5b5b;">Delivery Note</td>
                        <td style="padding:8px 12px;font-size:13px;color:#0c0c0c;">${escapeHtml(noteLine)}</td>
                      </tr>`
                    : ''
                }
                <tr>
                  <td style="padding:8px 12px;font-size:12px;color:#5b5b5b;">Payment</td>
                  <td style="padding:8px 12px;font-size:13px;font-weight:700;color:#0c0c0c;">
                    ${escapeHtml(totalFormatted)} (${params.order.paymentStatus === 'pending' ? 'Cash on Delivery' : 'Paid'})
                  </td>
                </tr>
              </table>
              <p style="margin:16px 0 0;font-size:12px;color:#5b5b5b;">
                Track your delivery progress anytime from your BeauTen Account page.
              </p>
            </div>
          </div>
        `;

        await transporter.sendMail({
          from: `"${fromName.replace(/"/g, '')}" <${smtpUser}>`,
          to: params.order.customerEmail.trim(),
          subject,
          text: textLines.join('\n'),
          html: htmlBody,
        });

        emailStatus = 'sent';
        emailDetail = `Sent email update to ${params.order.customerEmail.trim()}.`;
      } catch (err) {
        emailStatus = 'failed';
        emailDetail = err instanceof Error ? err.message.slice(0, 180) : 'Email send failed.';
      }
    }
  }

  let smsStatus: AlertDispatchStatus = 'no_recipients';
  let smsDetail = 'No customer phone on order.';

  const normalizedPhone = params.order.customerPhone
    ? normalizeSmsRecipient(params.order.customerPhone)
    : null;

  if (normalizedPhone) {
    if (!isArkeselSmsConfigured()) {
      smsStatus = 'not_configured';
      smsDetail = 'Arkesel API key not configured.';
    } else {
      try {
        const apiKey = process.env.ARKESEL_API_KEY!.trim();
        const sender = (process.env.ARKESEL_SENDER_ID?.trim() || 'BeauTen').slice(0, 11);
        const smsParts = [
          `BeauTen Order ${params.order.orderNumber}: ${stageLabel}.`,
          courierLine ? `Courier: ${courierLine}.` : '',
          etaLine ? `ETA: ${etaLine}.` : '',
          noteLine ? noteLine.slice(0, 60) : '',
        ].filter(Boolean);

        const res = await fetch('https://sms.arkesel.com/api/v2/sms/send', {
          method: 'POST',
          headers: {
            'api-key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender,
            message: smsParts.join(' '),
            recipients: [normalizedPhone],
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.status === 'error') {
          smsStatus = 'failed';
          smsDetail =
            (typeof data?.message === 'string' && data.message) || `Arkesel HTTP ${res.status}`;
        } else {
          smsStatus = 'sent';
          smsDetail = `Sent SMS update to ${normalizedPhone}.`;
        }
      } catch (err) {
        smsStatus = 'failed';
        smsDetail = err instanceof Error ? err.message.slice(0, 180) : 'SMS send failed.';
      }
    }
  }

  return { emailStatus, emailDetail, smsStatus, smsDetail };
}

