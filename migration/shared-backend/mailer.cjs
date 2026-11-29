'use strict';

function createMailer(env = process.env, transportFactory = null) {
  const host = env.SHAMA_SMTP_HOST;
  const username = env.SHAMA_SMTP_USERNAME;
  const password = env.SHAMA_SMTP_PASSWORD;
  const from = env.SHAMA_EMAIL_FROM || username;
  const origin = env.SHAMA_FRONTEND_BASE_URL;
  if (!host && !username && !password) return null;
  if (!host || !username || !password || !from || !origin) {
    throw new Error('Email configuration is incomplete');
  }
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('Email frontend origin must be a clean HTTPS URL');
  }
  const base = url.origin;
  const port = Number(env.SHAMA_SMTP_PORT || 465);
  if (![465, 587].includes(port)) throw new Error('SMTP requires port 465 or 587');
  const factory = transportFactory || require('nodemailer').createTransport;
  const transport = factory({
    host, port, secure: port === 465, requireTLS: port === 587,
    auth: { user: username, pass: password },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 20000,
  });
  const sender = { name: env.SHAMA_EMAIL_FROM_NAME || 'Shama.pk', address: from };
  const send = (to, subject, message) => transport.sendMail({ from: sender, to, subject, text: message });
  return {
    registration(user) {
      return send(user.email, 'Your Shama.pk account is ready',
        `Hello ${user.full_name},\n\nYour Shama.pk account has been created successfully.\n\nShama.pk`);
    },
    reset(user, token) {
      const link = base + '/reset-password?token=' + encodeURIComponent(token);
      return send(user.email, 'Reset your Shama.pk password',
        `Hello ${user.full_name},\n\nUse the link below to reset your password. It expires in 30 minutes and can be used once.\n\n${link}\n\nIf you did not request this, you can ignore this email.\n\nShama.pk`);
    },
    paymentReceived(user, course) {
      return send(user.email, 'Shama.pk payment proof received',
        `Hello ${user.full_name},\n\nWe received your payment proof for ${course.title}. It is pending manual review. We will email you after it is reviewed.\n\nShama.pk`);
    },
    paymentAlert(user, course) {
      if (!env.SHAMA_ADMIN_NOTIFICATION_EMAIL) return Promise.resolve();
      return send(env.SHAMA_ADMIN_NOTIFICATION_EMAIL, 'New Shama.pk payment proof',
        `A payment proof for ${course.title} is ready for review.\n\nStudent: ${user.full_name}\nEmail: ${user.email}\n\nReview it at ${base}/admin/payments`);
    },
    paymentApproved(payment, course) {
      return send(payment.user_email, 'Your Shama.pk course access is active',
        `Hello ${payment.user_name},\n\nYour payment for ${course.title} has been approved and your course access is now active.\n\n${base}/dashboard\n\nShama.pk`);
    },
    paymentRejected(payment, course) {
      const note = payment.review_note ? '\nReview note: ' + payment.review_note : '';
      return send(payment.user_email, 'Update about your Shama.pk payment proof',
        `Hello ${payment.user_name},\n\nWe could not approve your payment proof for ${course.title}.${note}\n\nYou may submit a new proof from the course page.\n\nShama.pk`);
    },
    accessGranted(user, course) {
      return send(user.email, 'Your Shama.pk course access is active',
        `Hello ${user.full_name},\n\nAccess to ${course.title} has been added to your Shama.pk account.\n\n${base}/dashboard\n\nShama.pk`);
    },
  };
}

module.exports = { createMailer };
