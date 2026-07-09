// =========================================================
// PZ LOGISTICS — backend
// Receives shipment manifests from the frontend, saves them,
// and emails the full order details to your business inbox.
// =========================================================

require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const ORDERS_FILE = path.join(__dirname, 'orders', 'orders.json');

app.use(express.json());

// Serve the frontend (index.html, style.css, script.js, logo)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// ---------------------------------------------------------
// Local order storage (simple JSON file — swap for a real
// database later if your order volume grows).
// ---------------------------------------------------------
function readOrders() {
  if (!fs.existsSync(ORDERS_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(ORDERS_FILE, 'utf-8'));
  } catch {
    return [];
  }
}

function writeOrders(orders) {
  fs.mkdirSync(path.dirname(ORDERS_FILE), { recursive: true });
  fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2));
}

// ---------------------------------------------------------
// Mailer — configure with your real SMTP details in .env
// Works out of the box with Gmail (using an App Password),
// SendGrid, Mailgun, or any standard SMTP provider.
// ---------------------------------------------------------
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

function buildOrderEmailHtml(order) {
  const rows = [
    ['Tracking number', order.trackingNumber],
    ['Full name', order.fullName],
    ['Company', order.company || '—'],
    ['Phone', order.phone],
    ['Email', order.email],
    ['Pickup address', order.pickup],
    ['Delivery address', order.delivery],
    ['Pickup date', order.pickupDate],
    ['Service level', order.serviceLevel],
    ['Cargo description', order.description],
    ['Weight (kg)', order.weight],
    ['Quantity', order.quantity],
    ['Dimensions', order.dimensions || '—'],
    ['Special handling', order.handling],
    ['Notes', order.notes || '—'],
    ['Submitted at', order.createdAt]
  ];
  const rowsHtml = rows.map(([label, value]) => `
    <tr>
      <td style="padding:6px 12px;color:#9a9a9a;font-family:monospace;font-size:12px;text-transform:uppercase;white-space:nowrap;">${label}</td>
      <td style="padding:6px 12px;color:#111;">${value}</td>
    </tr>
  `).join('');
  return `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;">
      <div style="background:#0a0a0a;padding:20px;text-align:center;">
        <span style="color:#ff6a1a;font-weight:bold;font-size:20px;letter-spacing:1px;">PZ LOGISTICS</span>
      </div>
      <div style="padding:20px;">
        <h2 style="margin-top:0;">New shipment manifest received</h2>
        <table style="width:100%;border-collapse:collapse;">${rowsHtml}</table>
      </div>
    </div>
  `;
}

// ---------------------------------------------------------
// POST /api/orders — create a new order, save it, email it
// ---------------------------------------------------------
app.post('/api/orders', async (req, res) => {
  const body = req.body || {};
  const required = ['pickup', 'delivery', 'pickupDate', 'serviceLevel', 'description', 'weight', 'quantity', 'fullName', 'phone', 'email', 'trackingNumber'];
  const missing = required.filter(field => !body[field]);
  if (missing.length) {
    return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
  }

  const order = {
    id: uuidv4(),
    trackingNumber: body.trackingNumber,
    status: 'Received — awaiting dispatch confirmation',
    pickup: body.pickup,
    delivery: body.delivery,
    pickupDate: body.pickupDate,
    serviceLevel: body.serviceLevel,
    description: body.description,
    weight: body.weight,
    quantity: body.quantity,
    dimensions: body.dimensions || '',
    handling: body.handling || 'None',
    fullName: body.fullName,
    company: body.company || '',
    phone: body.phone,
    email: body.email,
    notes: body.notes || '',
    createdAt: new Date().toISOString()
  };

  // 1. Save the order locally first, so nothing is lost even
  //    if the email step below fails.
  const orders = readOrders();
  orders.push(order);
  writeOrders(orders);

  // 2. Email the full order to the business inbox.
  try {
    await transporter.sendMail({
      from: `"PZ Logistics Website" <${process.env.SMTP_USER}>`,
      to: process.env.NOTIFY_EMAIL,
      subject: `New shipment manifest — ${order.trackingNumber}`,
      html: buildOrderEmailHtml(order)
    });
  } catch (err) {
    console.error('Email send failed (order was still saved):', err.message);
    // We don't fail the request just because email delivery had trouble —
    // the order is safely stored and visible in orders.json / your DB.
  }

  res.status(201).json({ trackingNumber: order.trackingNumber, status: order.status });
});

// ---------------------------------------------------------
// GET /api/orders/:trackingNumber — look up a shipment
// ---------------------------------------------------------
app.get('/api/orders/:trackingNumber', (req, res) => {
  const orders = readOrders();
  const order = orders.find(o => o.trackingNumber === req.params.trackingNumber);
  if (!order) return res.status(404).json({ error: 'Tracking number not found' });
  res.json({ trackingNumber: order.trackingNumber, status: order.status });
});

// ---------------------------------------------------------
// GET /api/orders — list all orders (protect this in production!)
// ---------------------------------------------------------
app.get('/api/orders', (req, res) => {
  const key = req.query.key;
  if (!process.env.ADMIN_KEY || key !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  res.json(readOrders());
});

app.listen(PORT, () => {
  console.log(`PZ Logistics server running at http://localhost:${PORT}`);
});
