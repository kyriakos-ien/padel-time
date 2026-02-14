import { Resend } from 'resend';
import { logger } from '../utils/logger';

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM_EMAIL = process.env.FROM_EMAIL || 'PadelTime <noreply@padeltime.com>';
const EMAIL_LOGO_URL = process.env.EMAIL_LOGO_URL || '';

interface SendEmailParams {
    to: string;
    subject: string;
    html: string;
    text?: string;
}

export async function sendEmail(params: SendEmailParams): Promise<boolean> {
    // Skip if no API key configured (dev mode)
    if (!process.env.RESEND_API_KEY) {
        logger.warn('RESEND_API_KEY not configured, skipping email send', {
            to: params.to,
            subject: params.subject
        });
        return false;
    }

    try {
        logger.info('Attempting to send email', { from: FROM_EMAIL, to: params.to, subject: params.subject });

        const response = await resend.emails.send({
            from: FROM_EMAIL,
            to: params.to,
            subject: params.subject,
            html: params.html,
            text: params.text,
        });

        logger.info('Resend API response', { response });

        if (response.error) {
            logger.error('Failed to send email', { error: response.error, to: params.to, subject: params.subject });
            return false;
        }

        logger.info('Email sent successfully', { to: params.to, subject: params.subject, emailId: response.data?.id });
        return true;
    } catch (error) {
        logger.error('Email service error', { error, to: params.to, subject: params.subject });
        return false;
    }
}

// ============================================
// Staff Invite Email
// ============================================

interface StaffInviteEmailParams {
    to: string;
    clubName: string;
    inviterName: string;
    inviteUrl: string;
    expiresInDays: number;
}

// Helper to render the email header with logo or text fallback
function getEmailHeader(): string {
    if (EMAIL_LOGO_URL) {
        return `<img src="${EMAIL_LOGO_URL}" alt="PadelTime" style="height: 40px; width: auto;" />`;
    }
    return `<h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700;">PadelTime</h1>`;
}

export async function sendStaffInviteEmail(params: StaffInviteEmailParams): Promise<boolean> {
    const { to, clubName, inviterName, inviteUrl, expiresInDays } = params;

    const subject = `You've been invited to join ${clubName} on PadelTime`;

    const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Staff Invitation</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header -->
                    <tr>
                        <td style="background-color: #2563EB; padding: 32px; text-align: center;">
                            ${getEmailHeader()}
                        </td>
                    </tr>

                    <!-- Content -->
                    <tr>
                        <td style="padding: 40px 32px;">
                            <h2 style="margin: 0 0 16px; color: #1f2937; font-size: 24px; font-weight: 600;">You're Invited!</h2>

                            <p style="margin: 0 0 24px; color: #4b5563; font-size: 16px; line-height: 1.6;">
                                <strong>${inviterName}</strong> has invited you to join <strong>${clubName}</strong> as a staff member on PadelTime.
                            </p>

                            <p style="margin: 0 0 32px; color: #4b5563; font-size: 16px; line-height: 1.6;">
                                As a staff member, you'll be able to manage bookings, view schedules, and help run the club.
                            </p>

                            <!-- CTA Button -->
                            <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding: 0 0 32px;">
                                        <a href="${inviteUrl}" style="display: inline-block; background-color: #2563EB; color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                                            Accept Invitation
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin: 0 0 16px; color: #6b7280; font-size: 14px; line-height: 1.5;">
                                This invitation will expire in <strong>${expiresInDays} days</strong>.
                            </p>

                            <p style="margin: 0; color: #6b7280; font-size: 14px; line-height: 1.5;">
                                If you can't click the button, copy and paste this link into your browser:<br>
                                <a href="${inviteUrl}" style="color: #2563EB; word-break: break-all;">${inviteUrl}</a>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f9fafb; padding: 24px 32px; border-top: 1px solid #e5e7eb;">
                            <p style="margin: 0; color: #9ca3af; font-size: 12px; text-align: center;">
                                This email was sent by PadelTime. If you didn't expect this invitation, you can safely ignore it.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
    `.trim();

    const text = `
You've been invited to join ${clubName} on PadelTime!

${inviterName} has invited you to join ${clubName} as a staff member.

As a staff member, you'll be able to manage bookings, view schedules, and help run the club.

Accept your invitation here: ${inviteUrl}

This invitation will expire in ${expiresInDays} days.

If you didn't expect this invitation, you can safely ignore this email.
    `.trim();

    return sendEmail({ to, subject, html, text });
}

// ============================================
// Club Invite Email (for new club owners)
// ============================================

interface ClubInviteEmailParams {
    to: string;
    inviteUrl: string;
    expiresInDays: number;
}

export async function sendClubInviteEmail(params: ClubInviteEmailParams): Promise<boolean> {
    const { to, inviteUrl, expiresInDays } = params;

    const subject = `You've been invited to join PadelTime as a Club Owner`;

    const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Club Owner Invitation</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
        <tr>
            <td align="center">
                <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header -->
                    <tr>
                        <td style="background-color: #2563EB; padding: 32px; text-align: center;">
                            ${getEmailHeader()}
                        </td>
                    </tr>

                    <!-- Content -->
                    <tr>
                        <td style="padding: 40px 32px;">
                            <h2 style="margin: 0 0 16px; color: #1f2937; font-size: 24px; font-weight: 600;">Welcome!</h2>

                            <p style="margin: 0 0 24px; color: #4b5563; font-size: 16px; line-height: 1.6;">
                                You've been invited to register your club on PadelTime, the platform for padel court management and bookings.
                            </p>

                            <p style="margin: 0 0 32px; color: #4b5563; font-size: 16px; line-height: 1.6;">
                                Click the button below to set up your club and start accepting online bookings.
                            </p>

                            <!-- CTA Button -->
                            <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                    <td align="center" style="padding: 0 0 32px;">
                                        <a href="${inviteUrl}" style="display: inline-block; background-color: #2563EB; color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 8px; font-size: 16px; font-weight: 600;">
                                            Set Up Your Club
                                        </a>
                                    </td>
                                </tr>
                            </table>

                            <p style="margin: 0 0 16px; color: #6b7280; font-size: 14px; line-height: 1.5;">
                                This invitation will expire in <strong>${expiresInDays} days</strong>.
                            </p>

                            <p style="margin: 0; color: #6b7280; font-size: 14px; line-height: 1.5;">
                                If you can't click the button, copy and paste this link into your browser:<br>
                                <a href="${inviteUrl}" style="color: #2563EB; word-break: break-all;">${inviteUrl}</a>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f9fafb; padding: 24px 32px; border-top: 1px solid #e5e7eb;">
                            <p style="margin: 0; color: #9ca3af; font-size: 12px; text-align: center;">
                                This email was sent by PadelTime. If you didn't expect this invitation, you can safely ignore it.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
    `.trim();

    const text = `
Welcome to PadelTime!

You've been invited to register your club on PadelTime, the platform for padel court management and bookings.

Click the link below to set up your club and start accepting online bookings:
${inviteUrl}

This invitation will expire in ${expiresInDays} days.

If you didn't expect this invitation, you can safely ignore this email.
    `.trim();

    return sendEmail({ to, subject, html, text });
}
