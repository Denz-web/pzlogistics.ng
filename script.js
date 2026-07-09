// =========================================================
// PZ LOGISTICS — frontend behaviour
// Talks to the backend at /api/orders (see backend/server.js)
// =========================================================

document.getElementById('year').textContent = new Date().getFullYear();

// ---- mobile nav ----
const navBurger = document.getElementById('navBurger');
const navLinks = document.querySelector('.nav-links');
navBurger.addEventListener('click', () => {
  const open = navLinks.style.display === 'flex';
  navLinks.style.display = open ? 'none' : 'flex';
  navLinks.style.flexDirection = 'column';
  navLinks.style.position = 'absolute';
  navLinks.style.top = '64px';
  navLinks.style.left = '0';
  navLinks.style.right = '0';
  navLinks.style.background = '#0a0a0a';
  navLinks.style.padding = '1rem 1.5rem';
  navLinks.style.borderBottom = '1px solid rgba(255,255,255,0.12)';
});

// ---- multi-step manifest form ----
const form = document.getElementById('orderForm');
const steps = Array.from(form.querySelectorAll('.form-step'));
const progressSteps = Array.from(document.querySelectorAll('.progress-step'));
const manifest = document.getElementById('manifest');
const confirmation = document.getElementById('confirmation');
const formError = document.getElementById('formError');
let currentStep = 1;

function showStep(n) {
  steps.forEach(s => s.classList.toggle('active', Number(s.dataset.step) === n));
  progressSteps.forEach(p => {
    const step = Number(p.dataset.step);
    p.classList.toggle('active', step === n);
    p.classList.toggle('done', step < n);
  });
  currentStep = n;
  if (n === 4) buildReview();
}

function validateStep(n) {
  const fieldset = steps.find(s => Number(s.dataset.step) === n);
  const inputs = fieldset.querySelectorAll('input[required], select[required], textarea[required]');
  for (const el of inputs) {
    if (!el.checkValidity()) {
      el.reportValidity();
      return false;
    }
  }
  return true;
}

form.querySelectorAll('.btn-next').forEach(btn => {
  btn.addEventListener('click', () => {
    if (!validateStep(currentStep)) return;
    showStep(Math.min(currentStep + 1, 4));
    manifest.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

form.querySelectorAll('.btn-back').forEach(btn => {
  btn.addEventListener('click', () => {
    showStep(Math.max(currentStep - 1, 1));
  });
});

function getFormData() {
  const fd = new FormData(form);
  const handling = fd.getAll('handling');
  return {
    pickup: fd.get('pickup') || '',
    delivery: fd.get('delivery') || '',
    pickupDate: fd.get('pickupDate') || '',
    serviceLevel: fd.get('serviceLevel') || '',
    description: fd.get('description') || '',
    weight: fd.get('weight') || '',
    quantity: fd.get('quantity') || '',
    dimensions: fd.get('dimensions') || '',
    handling: handling.join(', ') || 'None',
    fullName: fd.get('fullName') || '',
    phone1: fd.get('phone1') || '',
    phone2: fd.get('phone2') || '',
    email: fd.get('email') || '',
    notes: fd.get('notes') || ''
  };
}

function buildReview() {
  const data = getFormData();
  const rows = [
    ['Pickup address', data.pickup],
    ['Delivery address', data.delivery],
    ['Pickup date', data.pickupDate],
    ['Service level', data.serviceLevel],
    ['Package description', data.description],
    ['Weight (kg)', data.weight],
    ['Quantity', data.quantity],
    ['Dimensions', data.dimensions || '—'],
    ['Special handling', data.handling],
    ['Full name', data.fullName],
    ['Pickup phone', data.phone1],
    ['Reciever phone', data.phone2],
    ['Email', data.email],
    ['Notes', data.notes || '—'],
  ];
  const grid = document.getElementById('reviewGrid');
  grid.innerHTML = rows.map(([label, value]) => `
    <div class="review-item">
      <span class="rlabel">${label}</span>
      <span class="rvalue">${escapeHtml(String(value))}</span>
    </div>
  `).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function generateTrackingNumber() {
  const digits = Math.floor(100000 + Math.random() * 900000);
  return `PZ-${digits}`;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validateStep(3)) { showStep(3); return; }

  const submitBtn = form.querySelector('.btn-submit');
  submitBtn.classList.add('loading');
  submitBtn.disabled = true;
  formError.classList.remove('active');

  const data = getFormData();
  const trackingNumber = generateTrackingNumber();

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, trackingNumber })
    });

    if (!res.ok) throw new Error('Server responded with an error');

    document.getElementById('trackingNumber').textContent = trackingNumber;
    form.style.display = 'none';
    document.getElementById('manifestProgress').style.display = 'none';
    confirmation.classList.add('active');
  } catch (err) {
    formError.textContent = "We couldn't submit your manifest — check your connection and try again. If this keeps happening, call our dispatch desk directly.";
    formError.classList.add('active');
  } finally {
    submitBtn.classList.remove('loading');
    submitBtn.disabled = false;
  }
});

document.getElementById('bookAnother').addEventListener('click', () => {
  form.reset();
  form.style.display = 'block';
  document.getElementById('manifestProgress').style.display = 'flex';
  confirmation.classList.remove('active');
  showStep(1);
});

// ---- track shipment ----
document.getElementById('trackForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = document.getElementById('trackInput');
  const value = input.value.trim();
  if (!value) return;
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(value)}`);
    if (res.status === 404) {
      alert("We couldn't find that tracking number. Double-check it and try again.");
      return;
    }
    if (!res.ok) throw new Error('lookup failed');
    const order = await res.json();
    alert(`Status for ${order.trackingNumber}: ${order.status || 'Received — awaiting dispatch confirmation'}`);
  } catch (err) {
    alert("We couldn't reach the tracking service right now. Please try again shortly.");
  }
});

showStep(1);
