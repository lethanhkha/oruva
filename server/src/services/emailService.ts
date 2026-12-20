export type EmailPayload = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type EmailSender = (payload: EmailPayload) => Promise<void>;

export type EmailServiceOptions = {
  resendApiKey?: string;
  emailFrom?: string;
  sender?: EmailSender;
};

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildEmailHtml(options: {
  title: string;
  greeting: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  footerNote: string;
}): string {
  const safeUrl = escapeHtml(options.ctaUrl);
  return `<!doctype html>
<html lang="vi">
  <body style="margin:0;padding:24px;background-color:#F7F8F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#181A18;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E6E8E4;border-radius:16px;padding:28px;">
      <tr>
        <td>
          <div style="font-size:18px;font-weight:700;color:#0F9D78;margin-bottom:16px;">Oruva</div>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#181A18;">${escapeHtml(options.title)}</h1>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#5C635E;">${escapeHtml(options.greeting)}</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#5C635E;">${escapeHtml(options.body)}</p>
          <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background-color:#0F9D78;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;border-radius:12px;">${escapeHtml(options.ctaLabel)}</a>
          <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#868E88;">${escapeHtml(options.footerNote)}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function createEmailService(options: EmailServiceOptions = {}) {
  const apiKey = (options.resendApiKey ?? '').trim();
  const from = (options.emailFrom ?? 'Oruva <noreply@oruva.app>').trim();
  const configured = Boolean(apiKey);

  const send: EmailSender =
    options.sender ??
    (async (payload) => {
      if (!apiKey) {
        if (process.env.NODE_ENV !== 'test') {
          console.log(`[oruva][email-dev] To: ${payload.to} | ${payload.subject}\n${payload.text}`);
        }
        return;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10_000);
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            from,
            to: [payload.to],
            subject: payload.subject,
            html: payload.html,
            text: payload.text,
          }),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          throw new Error(`Resend HTTP ${res.status}: ${errText}`);
        }
      } finally {
        clearTimeout(timeoutId);
      }
    });

  return {
    isConfigured(): boolean {
      return configured;
    },

    async sendPasswordResetEmail(to: string, displayName: string, resetUrl: string): Promise<void> {
      const subject = 'Oruva — Đặt lại mật khẩu tài khoản';
      const text = `Xin chào ${displayName},\n\nBạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Oruva. Mở liên kết sau (có hiệu lực 30 phút):\n${resetUrl}\n\nNếu không phải bạn yêu cầu, hãy bỏ qua email này.`;
      const html = buildEmailHtml({
        title: 'Đặt lại mật khẩu',
        greeting: `Xin chào ${displayName},`,
        body: 'Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản Oruva. Nhấn nút bên dưới để tạo mật khẩu mới (liên kết có hiệu lực trong 30 phút).',
        ctaLabel: 'Đặt lại mật khẩu',
        ctaUrl: resetUrl,
        footerNote: 'Nếu bạn không yêu cầu đặt lại mật khẩu, bạn có thể yên tâm bỏ qua email này.',
      });
      await send({ to, subject, html, text });
    },

    async sendVerificationEmail(to: string, displayName: string, verifyUrl: string): Promise<void> {
      const subject = 'Oruva — Xác thực địa chỉ email của bạn';
      const text = `Xin chào ${displayName},\n\nChào mừng bạn đến với Oruva! Hãy xác thực địa chỉ email qua liên kết sau (có hiệu lực 24 giờ):\n${verifyUrl}`;
      const html = buildEmailHtml({
        title: 'Xác thực địa chỉ email',
        greeting: `Xin chào ${displayName},`,
        body: 'Cảm ơn bạn đã đăng ký Oruva. Nhấn nút bên dưới để xác thực email và bảo vệ tài khoản của bạn (liên kết có hiệu lực trong 24 giờ).',
        ctaLabel: 'Xác thực email',
        ctaUrl: verifyUrl,
        footerNote: 'Nếu bạn không tạo tài khoản Oruva, vui lòng bỏ qua email này.',
      });
      await send({ to, subject, html, text });
    },
  };
}

export type EmailService = ReturnType<typeof createEmailService>;
