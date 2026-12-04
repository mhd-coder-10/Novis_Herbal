import axios from 'axios';
import nodemailer from 'nodemailer';
import CMS from '../models/CMS.js';

/**
 * Novise Professional Transactional Email Service
 * Supports:
 * 1. Brevo Transactional Email HTTP API v3 (Recommended for Render / Cloud Hosting)
 * 2. Nodemailer SMTP Fallback (Local / Custom SMTP servers)
 *
 * Templates included:
 * 1. Customer OTP Email Verification
 * 2. Customer Order Confirmation
 * 3. Store Admin Order Alert
 * 4. Customer Order Status & Delivery Updates
 */

const PLACEHOLDER_EMAILS = ['support@novise.in', 'admin@novise.in', 'care@novise.in'];
const isRealEmail = (email) =>
  Boolean(email && email.includes('@') && !PLACEHOLDER_EMAILS.includes(email.trim().toLowerCase()));

/**
 * Helper to dynamically resolve Store Support Email from Admin Settings
 */
export const getDynamicSupportEmail = async () => {
  try {
    const cms = await CMS.findOne({ key: 'global_cms' }).lean();
    const sEmail = cms?.storeSettings?.supportEmail?.trim();
    if (isRealEmail(sEmail)) return sEmail;
    const cEmail = cms?.policies?.contactUs?.email?.trim();
    if (isRealEmail(cEmail)) return cEmail;
  } catch (err) {
    // fallback
  }
  return process.env.SUPPORT_EMAIL || parseSenderFromEnv().email;
};

/**
 * Helper to dynamically resolve Store Admin Alert Email from Admin Settings
 */
export const getDynamicAdminAlertEmail = async () => {
  try {
    const cms = await CMS.findOne({ key: 'global_cms' }).lean();
    const sEmail = cms?.storeSettings?.supportEmail?.trim();
    if (isRealEmail(sEmail)) return sEmail;
    const cEmail = cms?.policies?.contactUs?.email?.trim();
    if (isRealEmail(cEmail)) return cEmail;
  } catch (err) {
    // fallback
  }
  const envAdmin = process.env.ADMIN_EMAIL?.trim();
  if (isRealEmail(envAdmin)) return envAdmin;
  return parseSenderFromEnv().email;
};

const getTransporter = () => {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  // Verify whether SMTP credentials are valid and not placeholders
  if (user && pass && !user.includes('sample') && !pass.includes('sample')) {
    if (user.endsWith('@gmail.com') || host.includes('gmail')) {
      return nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass }
      });
    }
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  }
  return null;
};

/**
 * Parse EMAIL_FROM (e.g. "Novise Herbal <novisherbal@gmail.com>") into { name, email }
 */
const parseSenderFromEnv = () => {
  const fallbackEmail = process.env.SMTP_USER || 'novisherbal@gmail.com';
  const rawFrom = (process.env.EMAIL_FROM || '').trim().replace(/^["']|["']$/g, '');

  if (!rawFrom) {
    return { name: 'Novis Herbal', email: fallbackEmail };
  }

  const match = rawFrom.match(/^(.*)<([^>]+)>$/);
  if (match) {
    const parsedName = match[1].trim().replace(/^["']|["']$/g, '') || 'Novis Herbal';
    const parsedEmail = match[2].trim() || fallbackEmail;
    return { name: parsedName, email: parsedEmail };
  }

  if (rawFrom.includes('@')) {
    return { name: 'Novis Herbal', email: rawFrom };
  }

  return { name: 'Novis Herbal', email: fallbackEmail };
};

/**
 * Send email via Brevo Transactional Email API v3 (HTTPS port 443 - works on Render)
 */
const sendViaBrevoApi = async ({ to, subject, htmlContent, replyTo }) => {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  if (!apiKey || apiKey.includes('your_brevo')) {
    return null;
  }

  const sender = parseSenderFromEnv();
  const recipients = (Array.isArray(to) ? to : String(to || '').split(','))
    .map(addr => String(addr).trim())
    .filter(addr => addr.includes('@'))
    .map(email => ({ email }));

  if (recipients.length === 0) {
    return { success: false, error: 'No valid recipient email provided' };
  }

  const payload = {
    sender,
    to: recipients,
    subject,
    htmlContent
  };

  if (replyTo && String(replyTo).includes('@')) {
    payload.replyTo = { email: String(replyTo).trim() };
  }

  try {
    const response = await axios.post('https://api.brevo.com/v3/smtp/email', payload, {
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey
      },
      timeout: 15000
    });

    const messageId = response.data?.messageId || 'brevo-sent';
    console.log(`Email sent via Brevo: ID ${messageId} to ${recipients.map(r => r.email).join(', ')} (From: ${sender.email}, Reply-To: ${replyTo || 'N/A'})`);
    return { success: true, messageId, provider: 'brevo' };
  } catch (error) {
    const apiErr = error.response?.data ? JSON.stringify(error.response.data) : error.message;
    console.error(`Brevo email delivery failed to ${recipients.map(r => r.email).join(', ')}: ${apiErr}`);
    return { success: false, error: apiErr, provider: 'brevo' };
  }
};

// Generic mail sender: uses Brevo API first (works everywhere incl. Render), falls back to Nodemailer SMTP
export const sendEmail = async ({ to, subject, htmlContent, replyTo }) => {
  const from = process.env.EMAIL_FROM || '"Novis Herbal" <novisherbal@gmail.com>';
  const dynamicReplyTo = replyTo || await getDynamicSupportEmail();

  // 1. Use Brevo Transactional Email API v3 when BREVO_API_KEY is configured
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  if (brevoKey && !brevoKey.includes('your_brevo')) {
    return await sendViaBrevoApi({
      to,
      subject,
      htmlContent,
      replyTo: dynamicReplyTo
    });
  }

  // 2. Fallback to Nodemailer SMTP (when BREVO_API_KEY is not set)
  const transporter = getTransporter();
  if (!transporter) {
    console.log(`Email simulated: To=${to}, ReplyTo=${dynamicReplyTo}, Subject="${subject}"`);
    return { success: true, simulated: true };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      replyTo: dynamicReplyTo,
      subject,
      html: htmlContent
    });
    console.log(`Email sent via SMTP: ID ${info.messageId} to ${to} (Reply-To: ${dynamicReplyTo})`);
    return { success: true, messageId: info.messageId, provider: 'smtp' };
  } catch (error) {
    console.error(`Email delivery failed to ${to}: ${error.message}`);
    return { success: false, error: error.message };
  }
};

// 1. OTP Verification Email
export const sendOtpEmail = async (email, name, otp) => {
  console.log(`Signup OTP for ${email}: ${otp}`);

  const subject = `Your Novis Herbal Verification Code: ${otp}`;
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Novis Herbal Email Verification</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 20px; color: #2C3E50; }
        .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #ECE7E1; box-shadow: 0 4px 20px rgba(11, 59, 36, 0.05); }
        .header { background: #0B3B24; padding: 32px 24px; text-align: center; }
        .logo { font-size: 26px; font-weight: 800; letter-spacing: 4px; color: #D4AF37; margin: 0; }
        .tagline { color: #E0E7E2; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; margin-top: 4px; }
        .content { padding: 36px 32px; }
        .greeting { font-size: 18px; font-weight: 700; color: #0B3B24; margin-bottom: 12px; }
        .message { font-size: 14px; line-height: 1.6; color: #555555; margin-bottom: 24px; }
        .otp-box { background: #F6F4EE; border: 2px dashed #0B3B24; border-radius: 12px; padding: 20px; text-align: center; margin: 28px 0; }
        .otp-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #666666; font-weight: 600; margin-bottom: 8px; }
        .otp-code { font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #0B3B24; font-family: 'Courier New', monospace; }
        .validity { font-size: 12px; color: #888888; margin-top: 8px; }
        .security-note { background: #FFF8E7; border-left: 4px solid #D4AF37; padding: 12px 16px; font-size: 12px; color: #7A5E0B; border-radius: 4px; margin-top: 24px; }
        .footer { background: #FAF8F5; padding: 24px; text-align: center; border-top: 1px solid #ECE7E1; font-size: 12px; color: #888888; }
        .footer a { color: #0B3B24; text-decoration: none; font-weight: 600; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="logo">NOVIS</h1>
          <div class="tagline">Pure Botanical Scalp & Hair Care</div>
        </div>
        <div class="content">
          <div class="greeting">Hello ${name || 'Valued Customer'},</div>
          <p class="message">
            Thank you for choosing Novis Herbal. To verify your email address and secure your new account against unauthorized activity, please use the One-Time Password (OTP) below:
          </p>
          <div class="otp-box">
            <div class="otp-label">Your One-Time Verification Code</div>
            <div class="otp-code">${otp}</div>
            <div class="validity">⏳ Valid for 10 minutes only</div>
          </div>
          <div class="security-note">
            <strong>Security Notice:</strong> Please never share this OTP with anyone. Novis Herbal representatives will never ask for your password or verification code.
          </div>
          <p class="message" style="margin-top: 24px; font-size: 13px;">
            If you did not request this account creation, you can safely ignore this email.
          </p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} Novis Herbal. 100% Ayurvedic & Herbal Care.</p>
          <p>Need assistance? Contact us at <a href="mailto:support@novise.in">support@novise.in</a></p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({ to: email, subject, htmlContent });
};

// 1.1 Password Reset OTP Email
export const sendPasswordResetOtpEmail = async (email, name, otp) => {
  console.log(`Password Reset OTP for ${email}: ${otp}`);

  const subject = `Your Novis Herbal Password Reset Code: ${otp}`;
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Novis Herbal Password Recovery</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 20px; color: #2C3E50; }
        .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #ECE7E1; box-shadow: 0 4px 20px rgba(11, 59, 36, 0.05); }
        .header { background: #0B3B24; padding: 32px 24px; text-align: center; }
        .logo { font-size: 26px; font-weight: 800; letter-spacing: 4px; color: #D4AF37; margin: 0; }
        .tagline { color: #E0E7E2; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; margin-top: 4px; }
        .content { padding: 36px 32px; }
        .greeting { font-size: 18px; font-weight: 700; color: #0B3B24; margin-bottom: 12px; }
        .message { font-size: 14px; line-height: 1.6; color: #555555; margin-bottom: 24px; }
        .otp-box { background: #FFF9EE; border: 2px dashed #D4AF37; border-radius: 12px; padding: 20px; text-align: center; margin: 28px 0; }
        .otp-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #8C6D1F; font-weight: 700; margin-bottom: 8px; }
        .otp-code { font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #0B3B24; font-family: 'Courier New', monospace; }
        .validity { font-size: 12px; color: #888888; margin-top: 8px; }
        .security-note { background: #FFF8E7; border-left: 4px solid #D4AF37; padding: 12px 16px; font-size: 12px; color: #7A5E0B; border-radius: 4px; margin-top: 24px; }
        .footer { background: #FAF8F5; padding: 24px; text-align: center; border-top: 1px solid #ECE7E1; font-size: 12px; color: #888888; }
        .footer a { color: #0B3B24; text-decoration: none; font-weight: 600; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="logo">NOVIS</h1>
          <div class="tagline">Pure Botanical Scalp & Hair Care</div>
        </div>
        <div class="content">
          <div class="greeting">Hello ${name || 'Valued Customer'},</div>
          <p class="message">
            We received a request to reset the password for your Novis Herbal account. To create a new password, please use the One-Time Password (OTP) verification code below:
          </p>
          <div class="otp-box">
            <div class="otp-label">Password Reset Security Code</div>
            <div class="otp-code">${otp}</div>
            <div class="validity">⏳ Valid for 10 minutes only</div>
          </div>
          <div class="security-note">
            <strong>Security Notice:</strong> If you did not request a password reset, please ignore this email. Your existing password remains secure and unchanged.
          </div>
          <p class="message" style="margin-top: 24px; font-size: 13px;">
            For your security, never share this code with anyone.
          </p>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} Novis Herbal. 100% Ayurvedic & Herbal Care.</p>
          <p>Need assistance? Contact us at <a href="mailto:support@novise.in">support@novise.in</a></p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({ to: email, subject, htmlContent });
};

// 2. Customer Order Confirmation Email
export const sendOrderConfirmationEmail = async (order) => {
  const cms = await CMS.findOne({ key: 'global_cms' }).lean();
  if (cms?.storeSettings?.enableOrderEmails === false) {
    console.log('[EmailService] Order confirmation email skipped: disabled in Store Settings');
    return { success: true, skipped: true };
  }

  const storeName = cms?.storeSettings?.storeName || 'Novis Herbal';
  const supportEmail = cms?.storeSettings?.supportEmail || 'support@novise.in';
  const currencySymbol = cms?.storeSettings?.currencySymbol || '₹';
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const subject = `Order Confirmed: ${order.orderId} - ${storeName}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Novise Order Confirmation</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 20px; color: #2C3E50; }
        .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #ECE7E1; }
        .header { background: #0B3B24; padding: 32px 24px; text-align: center; }
        .logo { font-size: 26px; font-weight: 800; letter-spacing: 4px; color: #D4AF37; margin: 0; }
        .content { padding: 32px 28px; }
        .status-badge { display: inline-block; background: #E8F5E9; color: #1B5E20; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: bold; margin-bottom: 16px; }
        .card { background: #FAF8F5; border-radius: 12px; padding: 20px; margin: 20px 0; border: 1px solid #ECE7E1; }
        .item-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #EFEAE3; font-size: 13px; }
        .item-row:last-child { border-bottom: none; }
        .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 16px; color: #0B3B24; padding-top: 12px; border-top: 2px solid #0B3B24; margin-top: 8px; }
        .btn { display: inline-block; background: #0B3B24; color: #D4AF37; padding: 14px 28px; border-radius: 8px; font-weight: bold; text-decoration: none; text-align: center; font-size: 14px; margin-top: 20px; }
        .footer { background: #FAF8F5; padding: 20px; text-align: center; border-top: 1px solid #ECE7E1; font-size: 12px; color: #888888; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="logo">NOVISE</h1>
          <p style="color: #E0E7E2; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; margin: 4px 0 0 0;">Botanical Hair Care</p>
        </div>
        <div class="content">
          <div class="status-badge">✅ ORDER PLACED SUCCESSFULLY</div>
          <h2 style="color: #0B3B24; margin-top: 0;">Thank you for your order, ${order.customerDetails.fullName}!</h2>
          <p style="font-size: 14px; color: #555; line-height: 1.6;">
            We have received your order <strong>#${order.orderId}</strong>. Our ayurvedic master blenders are now preparing your fresh botanical batch.
          </p>

          <div class="card">
            <h3 style="margin-top: 0; color: #0B3B24; font-size: 15px; border-bottom: 1px solid #ECE7E1; padding-bottom: 8px;">Order Details (${order.orderId})</h3>
            <table width="100%" cellpadding="6" cellspacing="0" style="font-size: 13px;">
              ${order.items.map(item => `
                <tr>
                  <td><strong>${item.name}</strong> x ${item.quantity}</td>
                  <td align="right">₹${item.price * item.quantity}</td>
                </tr>
              `).join('')}
              <tr style="border-top: 1px dashed #ccc;">
                <td>Subtotal</td>
                <td align="right">₹${order.pricing.subtotal}</td>
              </tr>
              ${order.pricing.discountAmount > 0 ? `
                <tr style="color: #2E7D32;">
                  <td>Discount</td>
                  <td align="right">-₹${order.pricing.discountAmount}</td>
                </tr>
              ` : ''}
              <tr>
                <td>Express Shipping</td>
                <td align="right">${order.pricing.shippingFee === 0 ? '<span style="color:#2E7D32;">FREE</span>' : '₹' + order.pricing.shippingFee}</td>
              </tr>
              ${(order.pricing.taxAmount && order.pricing.taxAmount > 0) ? `
                <tr>
                  <td>GST (${cms?.storeSettings?.gstPercentage ?? 5}%)</td>
                  <td align="right">₹${order.pricing.taxAmount}</td>
                </tr>
              ` : ''}
              <tr style="font-weight: bold; font-size: 15px; color: #0B3B24; border-top: 2px solid #0B3B24;">
                <td>Total Amount</td>
                <td align="right">₹${order.pricing.totalAmount}</td>
              </tr>
            </table>
          </div>

          <div style="font-size: 13px; color: #555; background: #fff; padding: 15px; border-radius: 8px; border: 1px solid #ECE7E1;">
            <p style="margin: 0 0 6px 0;"><strong>Payment Method:</strong> ${order.paymentInfo.method} (${order.paymentInfo.status})</p>
            <p style="margin: 0;"><strong>Delivery Address:</strong> ${order.shippingAddress.addressLine1}, ${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.pincode}</p>
          </div>

          <div style="text-align: center; margin-top: 28px;">
            <a href="${clientUrl}/my-orders" class="btn" style="color: #D4AF37;">
              VIEW MY ORDERS ➔
            </a>
          </div>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} Novis Herbal. Pure Nature, Proven Results.</p>
          <p>Questions? Reach out directly via <a href="mailto:support@novise.in" style="color:#0B3B24; font-weight:bold;">support@novise.in</a></p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({ to: order.customerDetails.email, subject, htmlContent });
};

// 3. Admin New Order Notification Email
export const sendAdminOrderNotificationEmail = async (order) => {
  const cms = await CMS.findOne({ key: 'global_cms' }).lean();
  if (cms?.storeSettings?.enableAdminAlerts === false) {
    console.log('[EmailService] Admin order notification email skipped: disabled in Store Settings');
    return { success: true, skipped: true };
  }

  const storeName = cms?.storeSettings?.storeName || 'Novis Herbal';
  const currencySymbol = cms?.storeSettings?.currencySymbol || '₹';
  const adminEmail = await getDynamicAdminAlertEmail();
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const subject = `[New Order Alert] ${order.orderId} - ${currencySymbol}${order.pricing.totalAmount} (${order.paymentInfo.method})`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>New Order Alert - Novise Admin</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #F4F6F8; margin: 0; padding: 20px; color: #2C3E50; }
        .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #DCE2E6; }
        .header { background: #1A2530; padding: 20px 24px; color: #ffffff; }
        .title { font-size: 18px; font-weight: bold; margin: 0; }
        .content { padding: 24px; font-size: 14px; }
        .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 16px 0; }
        .btn { display: inline-block; background: #0B3B24; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: bold; text-decoration: none; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="title">NOVISE STORE ADMIN • NEW ORDER RECEIVED</div>
        </div>
        <div class="content">
          <h2 style="color: #0B3B24; margin-top: 0;">Order #${order.orderId}</h2>
          <p>A customer has just placed an order on the Novise Storefront.</p>
          
          <div class="box">
            <strong>Customer Information:</strong><br>
            Name: ${order.customerDetails.fullName}<br>
            Phone: ${order.customerDetails.phone}<br>
            Email: ${order.customerDetails.email}<br>
            Address: ${order.shippingAddress.addressLine1}, ${order.shippingAddress.city}, ${order.shippingAddress.pincode}
          </div>

          <div class="box">
            <strong>Payment & Total:</strong><br>
            Method: <strong>${order.paymentInfo.method}</strong><br>
            Payment Status: <strong>${order.paymentInfo.status}</strong><br>
            Total Order Value: <strong style="color: #0B3B24; font-size: 16px;">₹${order.pricing.totalAmount}</strong>
          </div>

          <div class="box">
            <strong>Items Ordered:</strong>
            <ul>
              ${order.items.map(item => `<li>${item.name} x ${item.quantity} (₹${item.price * item.quantity})</li>`).join('')}
            </ul>
          </div>

          <p style="text-align: center; margin-top: 24px;">
            <a href="${clientUrl}/admin" class="btn" style="color: #ffffff;">Open Admin Dashboard</a>
          </p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({ to: adminEmail, subject, htmlContent });
};

// 4. Customer Order Dispatched Email (Strictly only email sent after order placement)
export const sendOrderDispatchedEmail = async (order, note = '') => {
  const cms = await CMS.findOne({ key: 'global_cms' }).lean();
  if (cms?.storeSettings?.enableStatusUpdateEmails === false) {
    console.log('[EmailService] Order dispatch email skipped: disabled in Store Settings');
    return { success: true, skipped: true };
  }

  const storeName = cms?.storeSettings?.storeName || 'Novise Herbal';
  const supportEmail = cms?.storeSettings?.supportEmail || 'support@novise.in';
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const courier = order.shipment?.courierName || 'India Post';
  const trackingNumber = order.shipment?.trackingNumber || order.shipment?.awbCode || 'Assigned on Dispatch';
  const rawTrackingUrl = (order.shipment?.trackingUrl || '').trim();
  const isLegacyTrackingUrl =
    !rawTrackingUrl ||
    rawTrackingUrl.includes('track.novise.in') ||
    rawTrackingUrl.includes('_layouts/15') ||
    rawTrackingUrl.includes('/VAS/Pages/');
  const trackingUrl = isLegacyTrackingUrl
    ? (process.env.DEFAULT_TRACKING_PORTAL || 'https://www.indiapost.gov.in/')
    : rawTrackingUrl;
  const estimatedDelivery = cms?.storeSettings?.estimatedDeliveryText || '3-5 Business Days';

  const subject = `Your Order #${order.orderId} Has Been Dispatched via ${courier} - ${storeName}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Order Dispatched - ${storeName}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 20px; color: #2C3E50; }
        .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #ECE7E1; }
        .header { background: #0B3B24; padding: 30px 24px; text-align: center; }
        .logo { font-size: 26px; font-weight: 800; letter-spacing: 4px; color: #D4AF37; margin: 0; }
        .content { padding: 32px 28px; }
        .badge { display: inline-block; background: #E8F5E9; color: #1B5E20; padding: 7px 18px; border-radius: 20px; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px; border: 1px solid #C8E6C9; }
        .box { background: #FAF8F5; border-radius: 12px; padding: 20px; margin: 20px 0; border: 1px solid #ECE7E1; font-size: 14px; line-height: 1.6; }
        .btn { display: inline-block; background: #0B3B24; color: #D4AF37; padding: 14px 28px; border-radius: 8px; font-weight: bold; text-decoration: none; text-align: center; font-size: 14px; margin-top: 16px; }
        .footer { background: #FAF8F5; padding: 20px; text-align: center; border-top: 1px solid #ECE7E1; font-size: 12px; color: #888888; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="logo">NOVISE</h1>
          <p style="color: #E0E7E2; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; margin: 4px 0 0 0;">Botanical Hair Care</p>
        </div>
        <div class="content">
          <div class="badge">🚚 PARCEL DISPATCHED</div>
          <h2 style="color: #0B3B24; margin-top: 0;">Good news, ${order.customerDetails.fullName}!</h2>
          <p style="font-size: 15px; color: #333; line-height: 1.6;">
            Your order <strong>#${order.orderId}</strong> has been handed over to our courier partner and is on its way to you.
          </p>

          <div class="box">
            <h3 style="margin: 0 0 12px 0; font-size: 14px; color: #0B3B24; text-transform: uppercase; letter-spacing: 0.5px;">
              Courier & Consignment Tracking Details
            </h3>
            <table width="100%" cellpadding="6" cellspacing="0" style="font-size: 13.5px;">
              <tr>
                <td style="color: #64748b; width: 140px;">Courier Partner:</td>
                <td><strong>${courier}</strong></td>
              </tr>
              <tr>
                <td style="color: #64748b;">Consignment / Tracking:</td>
                <td><span style="font-family: monospace; font-size: 15px; font-weight: 800; color: #0B3B24; background: #e2e8f0; padding: 3px 8px; border-radius: 6px;">${trackingNumber}</span></td>
              </tr>
              <tr>
                <td style="color: #64748b;">Estimated Delivery:</td>
                <td><strong>${estimatedDelivery}</strong></td>
              </tr>
              <tr>
                <td style="color: #64748b;">Delivery Address:</td>
                <td>${order.shippingAddress?.addressLine1 || ''}, ${order.shippingAddress?.city || ''}, ${order.shippingAddress?.state || ''} - ${order.shippingAddress?.pincode || ''}</td>
              </tr>
            </table>
            ${note ? `<p style="margin: 12px 0 0 0; font-size: 12px; color: #64748b; font-style: italic; border-top: 1px dashed #cbd5e1; padding-top: 8px;">Delivery Note: "${note}"</p>` : ''}
          </div>

          <div style="text-align: center; margin: 24px 0;">
            <a href="${trackingUrl}" class="btn" style="color: #D4AF37;">
              TRACK CONSIGNMENT ON ${courier.toUpperCase()} ➔
            </a>
          </div>

          <div style="font-size: 13px; color: #555; background: #fff; padding: 14px; border-radius: 8px; border: 1px solid #ECE7E1;">
            <strong>Items in this shipment:</strong>
            <ul style="margin: 6px 0 0 0; padding-left: 20px;">
              ${(order.items || []).map(i => `<li>${i.name} (Qty: ${i.quantity})</li>`).join('')}
            </ul>
          </div>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} ${storeName}. All Rights Reserved.</p>
          <p>For support, reach out to <a href="mailto:${supportEmail}" style="color:#0B3B24; font-weight:bold;">${supportEmail}</a></p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({ to: order.customerDetails.email, subject, htmlContent });
};

// Backward-compatible router that ONLY sends email if status is DISPATCHED
export const sendOrderStatusUpdateEmail = async (order, newStatus, note = '') => {
  if (newStatus !== 'DISPATCHED') {
    // Strictly skip email for any status change other than DISPATCHED (CONFIRMED, PACKED, IN_TRANSIT, DELIVERED, CANCELLED, etc.)
    return { success: true, skipped: true, reason: 'Status update emails only sent for DISPATCHED' };
  }
  return await sendOrderDispatchedEmail(order, note);
};

// 5. Customer Order Cancellation Email
export const sendOrderCancelledEmail = async (order, cancelledBy = 'Customer') => {
  const cms = await CMS.findOne({ key: 'global_cms' }).lean();
  if (cms?.storeSettings?.enableOrderEmails === false) {
    console.log('[EmailService] Order cancellation email skipped: disabled in Store Settings');
    return { success: true, skipped: true };
  }

  const storeName = cms?.storeSettings?.storeName || 'Novis Herbal';
  const supportEmail = await getDynamicSupportEmail();
  const currencySymbol = cms?.storeSettings?.currencySymbol || '₹';
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '');
  const reason = order.cancellation?.reason || 'Order Cancelled';
  const isPaid = order.paymentInfo?.status === 'PAID';
  const subject = `Order Cancelled: #${order.orderId} - ${storeName}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Order Cancelled - ${storeName}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #FAF8F5; margin: 0; padding: 20px; color: #2C3E50; }
        .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #ECE7E1; }
        .header { background: #0B3B24; padding: 30px 24px; text-align: center; }
        .logo { font-size: 26px; font-weight: 800; letter-spacing: 4px; color: #D4AF37; margin: 0; }
        .content { padding: 32px 28px; }
        .badge { display: inline-block; background: #FEE2E2; color: #991B1B; padding: 7px 16px; border-radius: 20px; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 16px; }
        .box { background: #FAF8F5; border-radius: 12px; padding: 18px; margin: 20px 0; border: 1px solid #ECE7E1; font-size: 14px; line-height: 1.6; }
        .btn { display: inline-block; background: #0B3B24; color: #D4AF37; padding: 14px 28px; border-radius: 8px; font-weight: bold; text-decoration: none; text-align: center; font-size: 14px; margin-top: 16px; }
        .footer { background: #FAF8F5; padding: 20px; text-align: center; border-top: 1px solid #ECE7E1; font-size: 12px; color: #888888; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 class="logo">NOVIS</h1>
          <p style="color: #E0E7E2; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; margin: 4px 0 0 0;">Botanical Hair Care</p>
        </div>
        <div class="content">
          <div class="badge">ORDER CANCELLED</div>
          <h2 style="color: #0B3B24; margin-top: 0;">Hello ${order.customerDetails?.fullName || 'Valued Customer'},</h2>
          <p style="font-size: 15px; color: #333; line-height: 1.6;">
            Your order <strong>#${order.orderId}</strong> has been cancelled (${cancelledBy}).
          </p>
          <div class="box">
            <p style="margin: 0 0 8px 0;"><strong>Order Total:</strong> ${currencySymbol}${order.pricing?.totalAmount || 0} (${order.paymentInfo?.method || 'ONLINE'})</p>
            <p style="margin: 0 0 8px 0;"><strong>Cancellation Reason:</strong> ${reason}</p>
            <p style="margin: 0;"><strong>Refund Status:</strong> ${isPaid ? 'Refund initiated to your original payment method (3–5 business days).' : 'No payment was collected / Not applicable.'}</p>
          </div>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${clientUrl}/my-orders" class="btn" style="color: #D4AF37;">VIEW MY ORDERS ➔</a>
          </div>
        </div>
        <div class="footer">
          <p>© ${new Date().getFullYear()} ${storeName}. All Rights Reserved.</p>
          <p>Need help? Contact us at <a href="mailto:${supportEmail}" style="color:#0B3B24; font-weight:bold;">${supportEmail}</a></p>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({ to: order.customerDetails?.email, subject, htmlContent });
};

// 6. Admin Order Cancellation / Request Alert Email
export const sendAdminOrderCancelledEmail = async (order, cancelledBy = 'Customer', isRequest = false) => {
  const cms = await CMS.findOne({ key: 'global_cms' }).lean();
  if (cms?.storeSettings?.enableAdminAlerts === false) {
    console.log('[EmailService] Admin cancellation alert skipped: disabled in Store Settings');
    return { success: true, skipped: true };
  }

  const currencySymbol = cms?.storeSettings?.currencySymbol || '₹';
  const adminEmail = await getDynamicAdminAlertEmail();
  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '');
  const reason = order.cancellation?.reason || 'Not specified';
  const subject = isRequest
    ? `[Cancellation Requested] #${order.orderId} - ${currencySymbol}${order.pricing?.totalAmount || 0}`
    : `[Order Cancelled] #${order.orderId} - ${currencySymbol}${order.pricing?.totalAmount || 0} (${cancelledBy})`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><title>${subject}</title></head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #F4F6F8; margin: 0; padding: 20px; color: #2C3E50;">
      <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #DCE2E6;">
        <div style="background: #7F1D1D; padding: 20px 24px; color: #ffffff; font-size: 16px; font-weight: bold;">
          NOVISE STORE ADMIN • ${isRequest ? 'CANCELLATION REQUESTED' : 'ORDER CANCELLED'}
        </div>
        <div style="padding: 24px; font-size: 14px; line-height: 1.6;">
          <h2 style="color: #7F1D1D; margin-top: 0;">Order #${order.orderId}</h2>
          <p><strong>Action By:</strong> ${cancelledBy}</p>
          <p><strong>Customer:</strong> ${order.customerDetails?.fullName || 'Customer'} (${order.customerDetails?.email || 'N/A'}, ${order.customerDetails?.phone || 'N/A'})</p>
          <p><strong>Amount & Payment:</strong> ${currencySymbol}${order.pricing?.totalAmount || 0} (${order.paymentInfo?.method || 'N/A'} - ${order.paymentInfo?.status || 'N/A'})</p>
          <p><strong>Reason:</strong> ${reason}</p>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${clientUrl}/admin/orders" style="display: inline-block; background: #0B3B24; color: #ffffff; padding: 12px 24px; border-radius: 6px; font-weight: bold; text-decoration: none;">OPEN ADMIN ORDERS</a>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;

  return await sendEmail({ to: adminEmail, subject, htmlContent });
};
