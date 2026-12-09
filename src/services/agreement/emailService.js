import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import logger from "../../utils/logger.js";

dotenv.config();

let transporterCache = new Map();
const TRANSPORTER_MAX_AGE = 1000 * 60 * 30;

const getTransporter = (smtp = {}) => {
  const cacheKey = smtp.user || 'default';
  const now = Date.now();
  const cached = transporterCache.get(cacheKey);

  if (cached && (now - cached.createdAt) < TRANSPORTER_MAX_AGE) {
    return cached.instance;
  }

  const config = {
    host: smtp.host || process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(smtp.port || process.env.EMAIL_PORT || '587', 10),
    secure: smtp.secure != null ? smtp.secure : process.env.EMAIL_SECURE === 'true',
    auth: {
      user: smtp.user || process.env.EMAIL_USER,
      pass: smtp.pass || process.env.EMAIL_PASSWORD,
    },
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    rateDelta: 1000,
    rateLimit: 10,
    tls: {}
  };

  if (process.env.EMAIL_TLS_REJECT_UNAUTHORIZED === 'false') {
    config.tls.rejectUnauthorized = false;
  }

  if (!smtp.host && process.env.EMAIL_SERVICE) {
    config.service = process.env.EMAIL_SERVICE;
  }

  logger.debug('⚡ [EMAIL-SERVICE] Creating pooled transporter with config:', {
    host: config.host,
    port: config.port,
    secure: config.secure,
    service: config.service || 'custom',
    pool: true,
    maxConnections: config.maxConnections,
    user: config.auth.user ? config.auth.user.substring(0, 3) + '***' : 'not set'
  });

  const instance = nodemailer.createTransport(config);
  transporterCache.set(cacheKey, { instance, createdAt: now });

  return instance;
};

const createTransporter = getTransporter;

export async function sendEmail({ to, from, subject, body, attachment, fireAndForget = false, smtp }) {
  try {
    const smtpUser = smtp?.user || process.env.EMAIL_USER;
    const smtpPass = smtp?.pass || process.env.EMAIL_PASSWORD;
    const fromAddress = from || smtp?.fromAddress || process.env.EMAIL_FROM_ADDRESS;
    const fromName = smtp?.fromName || process.env.EMAIL_FROM_NAME || 'EnviroMaster';

    logger.debug('⚡ [EMAIL-SERVICE] Preparing to send email:', {
      to,
      from: fromAddress,
      subject,
      hasAttachment: !!attachment,
      fireAndForget
    });

    if (!to || !subject) {
      throw new Error('Missing required fields: to and subject are required');
    }

    if (!smtpUser || !smtpPass) {
      throw new Error('Email configuration not set. Please configure EMAIL_USER and EMAIL_PASSWORD in .env file');
    }

    const transporter = getTransporter(smtp || {});

    const mailOptions = {
      from: `${fromName} <${fromAddress}>`,
      to,
      subject,
      html: body || '',
      text: body ? body.replace(/<[^>]*>/g, '') : '',
    };

    if (attachment && attachment.buffer) {
      mailOptions.attachments = [
        {
          filename: attachment.filename || 'document.pdf',
          content: attachment.buffer,
          contentType: attachment.contentType || 'application/pdf',
        },
      ];
      logger.debug('📎 [EMAIL-SERVICE] Attachment added:', {
        filename: attachment.filename,
        size: `${(attachment.buffer.length / 1024 / 1024).toFixed(2)} MB`
      });
    }

    if (fireAndForget) {
      logger.debug('🚀 [EMAIL-SERVICE] ULTRA-FAST: Sending email in background (fire-and-forget)...');

      transporter.sendMail(mailOptions).then(info => {
        logger.debug('✅ [EMAIL-SERVICE] Background email sent successfully:', {
          messageId: info.messageId,
          response: info.response
        });
      }).catch(error => {
        logger.error('❌ [EMAIL-SERVICE] Background email failed:', {
          error: error.message,
          to,
          subject
        });
      });

      return {
        success: true,
        messageId: 'queued',
        message: 'Email queued for sending',
        queued: true
      };
    }

    logger.debug('📤 [EMAIL-SERVICE] Sending email (waiting for completion)...');
    const info = await transporter.sendMail(mailOptions);

    logger.debug('✅ [EMAIL-SERVICE] Email sent successfully:', {
      messageId: info.messageId,
      response: info.response,
      accepted: info.accepted,
      rejected: info.rejected
    });

    return {
      success: true,
      messageId: info.messageId,
      response: info.response,
      message: 'Email sent successfully'
    };

  } catch (error) {
    logger.error('❌ [EMAIL-SERVICE] Error sending email:', {
      error: error.message,
      code: error.code,
      command: error.command
    });

    let errorMessage = error.message;
    if (error.code === 'EAUTH') {
      errorMessage = 'Email authentication failed. Please check your email credentials in .env file';
    } else if (error.code === 'ECONNECTION') {
      errorMessage = 'Failed to connect to email server. Please check your network connection and SMTP settings';
    } else if (error.code === 'ETIMEDOUT') {
      errorMessage = 'Email server connection timed out. Please try again';
    }

    return {
      success: false,
      error: errorMessage,
      code: error.code
    };
  }
}

export async function verifyEmailConfig(smtp) {
  try {
    logger.debug('🔍 [EMAIL-SERVICE] Verifying email configuration...');

    const smtpUser = smtp?.user || process.env.EMAIL_USER;
    const smtpPass = smtp?.pass || process.env.EMAIL_PASSWORD;

    if (!smtpUser || !smtpPass) {
      return {
        success: false,
        error: 'Email credentials not configured. Please set EMAIL_USER and EMAIL_PASSWORD in .env file'
      };
    }

    const transporter = createTransporter(smtp || {});
    await transporter.verify();

    logger.debug('✅ [EMAIL-SERVICE] Email configuration verified successfully');
    return {
      success: true,
      message: 'Email configuration is valid and ready to send emails',
      config: {
        host: smtp?.host || process.env.EMAIL_HOST,
        port: smtp?.port || process.env.EMAIL_PORT,
        service: process.env.EMAIL_SERVICE,
        from: smtp?.fromAddress || process.env.EMAIL_FROM_ADDRESS
      }
    };

  } catch (error) {
    logger.error('❌ [EMAIL-SERVICE] Email configuration verification failed:', error.message);
    return {
      success: false,
      error: error.message,
      help: 'Please check your email configuration in .env file. For Gmail, you may need to use an app-specific password.'
    };
  }
}
