import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell, Legend
} from 'recharts';

const API = 'http://localhost:5000/api';

// ── Toast System ──────────────────────────────────────────────────────────────
function useToast() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type = 'success') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
  }, []);
  return { toasts, add };
}

function ToastContainer({ toasts }) {
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span>{t.type === 'success' ? '✓' : '✕'}</span>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ── Reusable Components ───────────────────────────────────────────────────────
function StatCard({ label, value, icon, colorClass, prefix = '' }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{prefix}{value ?? <span className="skeleton" style={{ display: 'inline-block', width: 60, height: 28 }} />}</div>
      </div>
      <div className={`stat-icon-wrap ${colorClass}`}>{icon}</div>
    </div>
  );
}

function Badge({ status }) {
  const map = {
    Scheduled: 'badge-scheduled',
    Completed: 'badge-completed',
    Cancelled: 'badge-cancelled',
    Paid: 'badge-paid',
    Pending: 'badge-pending',
  };
  return <span className={`badge ${map[status] || 'badge-scheduled'}`}>{status}</span>;
}

// ── Register Patient ──────────────────────────────────────────────────────────
function RegisterPatient({ toast }) {
  const [form, setForm] = useState({ id: '', name: '', dob: '', gender: 'Male', phone: '', email: '' });
  const [loading, setLoading] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/register-patient`, form);
      toast('Patient registered successfully!', 'success');
      setForm({ id: '', name: '', dob: '', gender: 'Male', phone: '', email: '' });
    } catch (err) {
      toast(err.response?.data?.error || 'Registration failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="card" style={{ maxWidth: 660 }}>
        <div className="card-header">
          <div>
            <div className="card-title">New Patient Enrollment</div>
            <div className="text-muted">Register a patient into the system</div>
          </div>
          <span style={{ fontSize: 28 }}>👤</span>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Patient ID</label>
                <input type="number" placeholder="e.g. 1001" value={form.id} onChange={set('id')} required />
              </div>
              <div className="form-group">
                <label>Full Name</label>
                <input type="text" placeholder="Priya Sharma" value={form.name} onChange={set('name')} required />
              </div>
              <div className="form-group">
                <label>Date of Birth</label>
                <input type="date" value={form.dob} onChange={set('dob')} required />
              </div>
              <div className="form-group">
                <label>Gender</label>
                <select value={form.gender} onChange={set('gender')}>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input type="email" placeholder="priya@email.com" value={form.email} onChange={set('email')} required />
              </div>
            </div>
            <div className="mt-20">
              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? <><div className="spinner" />Registering…</> : '＋ Create Patient Record'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Book Appointment ──────────────────────────────────────────────────────────
function BookAppointment({ toast }) {
  const [form, setForm] = useState({ appt_id: '', patient_id: '', doctor_id: '', date: '', slot: '' });
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    axios.get(`${API}/doctors`).then(r => setDoctors(r.data)).catch(() => {});
  }, []);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/book-appointment`, form);
      toast('Appointment booked successfully!', 'success');
      setForm({ appt_id: '', patient_id: '', doctor_id: '', date: '', slot: '' });
    } catch (err) {
      toast(err.response?.data?.error || 'Booking failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const SLOTS = ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM', '04:00 PM'];

  return (
    <div>
      <div className="card" style={{ maxWidth: 660 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Schedule Appointment</div>
            <div className="text-muted">Book a slot with a doctor</div>
          </div>
          <span style={{ fontSize: 28 }}>🗓️</span>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Appointment ID</label>
                <input type="number" placeholder="e.g. 5001" value={form.appt_id} onChange={set('appt_id')} required />
              </div>
              <div className="form-group">
                <label>Patient ID</label>
                <input type="number" placeholder="e.g. 1001" value={form.patient_id} onChange={set('patient_id')} required />
              </div>
              <div className="form-group">
                <label>Doctor</label>
                {doctors.length > 0 ? (
                  <select value={form.doctor_id} onChange={set('doctor_id')} required>
                    <option value="">Select doctor…</option>
                    {doctors.map(d => (
                      <option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>
                    ))}
                  </select>
                ) : (
                  <input type="number" placeholder="Doctor ID" value={form.doctor_id} onChange={set('doctor_id')} required />
                )}
              </div>
              <div className="form-group">
                <label>Date</label>
                <input type="date" value={form.date} onChange={set('date')} required />
              </div>
              <div className="form-group full">
                <label>Time Slot</label>
                <select value={form.slot} onChange={set('slot')} required>
                  <option value="">Choose a time slot…</option>
                  {SLOTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-20">
              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? <><div className="spinner" />Booking…</> : '✓ Confirm Appointment'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Prescription ──────────────────────────────────────────────────────────────
function AddPrescription({ toast }) {
  const [form, setForm] = useState({ presc_id: '', appt_id: '', medication: '', dosage: '', frequency: '', duration: '' });
  const [loading, setLoading] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/add-prescription`, form);
      toast('Prescription added!', 'success');
      setForm({ presc_id: '', appt_id: '', medication: '', dosage: '', frequency: '', duration: '' });
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to add prescription', 'error');
    } finally {
      setLoading(false);
    }
  };

  const FREQ = ['Once daily', 'Twice daily', 'Three times daily', 'Every 8 hours', 'As needed', 'Before meals', 'After meals'];

  return (
    <div>
      <div className="card" style={{ maxWidth: 660 }}>
        <div className="card-header">
          <div>
            <div className="card-title">Write Prescription</div>
            <div className="text-muted">Add medication to an appointment</div>
          </div>
          <span style={{ fontSize: 28 }}>💊</span>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Prescription ID</label>
                <input type="number" placeholder="e.g. 3001" value={form.presc_id} onChange={set('presc_id')} required />
              </div>
              <div className="form-group">
                <label>Appointment ID</label>
                <input type="number" placeholder="e.g. 5001" value={form.appt_id} onChange={set('appt_id')} required />
              </div>
              <div className="form-group full">
                <label>Medication Name</label>
                <input type="text" placeholder="e.g. Paracetamol 500mg" value={form.medication} onChange={set('medication')} required />
              </div>
              <div className="form-group">
                <label>Dosage</label>
                <input type="text" placeholder="e.g. 1 tablet" value={form.dosage} onChange={set('dosage')} />
              </div>
              <div className="form-group">
                <label>Frequency</label>
                <select value={form.frequency} onChange={set('frequency')}>
                  <option value="">Select…</option>
                  {FREQ.map(f => <option key={f}>{f}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Duration</label>
                <input type="text" placeholder="e.g. 5 days" value={form.duration} onChange={set('duration')} />
              </div>
            </div>
            <div className="mt-20">
              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? <><div className="spinner" />Saving…</> : '+ Add Prescription'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Billing ───────────────────────────────────────────────────────────────────
function BillingView({ toast }) {
  const [form, setForm] = useState({ bill_id: '', appt_id: '', amount: '', payment_mode: 'Cash' });
  const [payBillId, setPayBillId] = useState('');
  const [loading, setLoading] = useState(false);
  const [payLoading, setPayLoading] = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleCreate = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/add-bill`, form);
      toast('Bill created!', 'success');
      setForm({ bill_id: '', appt_id: '', amount: '', payment_mode: 'Cash' });
    } catch (err) {
      toast(err.response?.data?.error || 'Failed', 'error');
    } finally { setLoading(false); }
  };

  const handlePay = async e => {
    e.preventDefault();
    setPayLoading(true);
    try {
      await axios.put(`${API}/pay-bill`, { bill_id: payBillId });
      toast('Payment marked as Paid! Appointment status updated via trigger.', 'success');
      setPayBillId('');
    } catch (err) {
      toast(err.response?.data?.error || 'Failed', 'error');
    } finally { setPayLoading(false); }
  };

  return (
    <div className="two-col">
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Create Bill</div>
            <div className="text-muted">Generate billing for an appointment</div>
          </div>
          <span style={{ fontSize: 24 }}>🧾</span>
        </div>
        <div className="card-body">
          <form onSubmit={handleCreate}>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label>Bill ID</label>
              <input type="number" placeholder="e.g. 7001" value={form.bill_id} onChange={set('bill_id')} required />
            </div>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label>Appointment ID</label>
              <input type="number" placeholder="e.g. 5001" value={form.appt_id} onChange={set('appt_id')} required />
            </div>
            <div className="form-group" style={{ marginBottom: 12 }}>
              <label>Amount (₹)</label>
              <input type="number" step="0.01" placeholder="e.g. 500.00" value={form.amount} onChange={set('amount')} required />
            </div>
            <div className="form-group" style={{ marginBottom: 20 }}>
              <label>Payment Mode</label>
              <select value={form.payment_mode} onChange={set('payment_mode')}>
                <option>Cash</option>
                <option>Card</option>
                <option>UPI</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? <><div className="spinner" />Creating…</> : '+ Create Bill'}
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Mark as Paid</div>
            <div className="text-muted">Trigger auto-updates appointment status</div>
          </div>
          <span style={{ fontSize: 24 }}>✅</span>
        </div>
        <div className="card-body">
          <div className="alert alert-info">
            <span>ℹ️</span>
            <span>When payment is marked <strong>Paid</strong>, the Oracle trigger automatically sets Appointment Status → <strong>Completed</strong>.</span>
          </div>
          <form onSubmit={handlePay}>
            <div className="form-group" style={{ marginBottom: 20 }}>
              <label>Bill ID to Mark Paid</label>
              <input type="number" placeholder="Enter Bill ID" value={payBillId} onChange={e => setPayBillId(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-success btn-full" disabled={payLoading}>
              {payLoading ? <><div className="spinner" style={{ borderTopColor: 'var(--teal-dark)' }} />Processing…</> : '💳 Mark as Paid'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Analytics Dashboard ───────────────────────────────────────────────────────
function Dashboard({ toast }) {
  const [patients, setPatients] = useState([]);
  const [billing, setBilling] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [p, b, a, s] = await Promise.all([
        axios.get(`${API}/patients`),
        axios.get(`${API}/billing-report`),
        axios.get(`${API}/appointments`),
        axios.get(`${API}/stats`),
      ]);
      setPatients(p.data);
      setBilling(b.data);
      setAppointments(a.data);
      setStats(s.data);
    } catch (err) {
      toast('Error loading dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Compute pie data for payment modes
  const modeCounts = billing.reduce((acc, b) => {
    acc[b.mode] = (acc[b.mode] || 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(modeCounts).map(([name, value]) => ({ name, value }));
  const PIE_COLORS = ['#00b4a6', '#7c3aed', '#f59e0b', '#f43f5e'];

  // Last 10 billing entries for chart
  const chartData = [...billing].slice(0, 10).reverse();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Stat Row */}
      <div className="stat-grid">
        <StatCard label="Total Patients" value={stats?.total_patients} icon="👥" colorClass="icon-teal" />
        <StatCard label="Scheduled Appts" value={stats?.scheduled_appointments} icon="🗓️" colorClass="icon-violet" />
        <StatCard label="Total Revenue" value={stats?.total_revenue?.toLocaleString('en-IN')} icon="₹" colorClass="icon-amber" prefix="₹" />
        <StatCard label="Today's Visits" value={stats?.today_appointments} icon="🏥" colorClass="icon-green" />
      </div>

      {/* Charts Row */}
      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Revenue Trend</div>
            <button className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: 12 }} onClick={load}>↻ Refresh</button>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="tealGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00b4a6" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#00b4a6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eaeef8" />
                  <XAxis dataKey="patient" tick={{ fontSize: 11, fill: '#8891ab' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#8891ab' }} />
                  <Tooltip contentStyle={{ fontSize: 13, borderRadius: 8, border: '1px solid #eaeef8' }} formatter={v => `₹${v}`} />
                  <Area type="monotone" dataKey="amount" stroke="#00b4a6" strokeWidth={2} fill="url(#tealGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Payment Methods</div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {pieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Appointments Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Appointment Log</div>
          <span className="text-muted" style={{ fontSize: 13 }}>{appointments.length} records</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Appt ID</th>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Date</th>
                <th>Slot</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr className="empty-row"><td colSpan={6}>No appointments found</td></tr>
              ) : appointments.slice(0, 15).map(a => (
                <tr key={a.id}>
                  <td>#{a.id}</td>
                  <td>{a.patient}</td>
                  <td>{a.doctor}</td>
                  <td>{a.date}</td>
                  <td>{a.slot}</td>
                  <td><Badge status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Patients Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Patient Census</div>
          <span className="text-muted" style={{ fontSize: 13 }}>{patients.length} registered</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>DOB</th>
                <th>Gender</th>
                <th>Phone</th>
                <th>Email</th>
              </tr>
            </thead>
            <tbody>
              {patients.length === 0 ? (
                <tr className="empty-row"><td colSpan={6}>No patients registered yet</td></tr>
              ) : patients.map(p => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>{p.name}</td>
                  <td>{p.dob}</td>
                  <td>{p.gender}</td>
                  <td>{p.phone}</td>
                  <td>{p.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Billing Table */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Billing Report</div>
          <span className="text-muted" style={{ fontSize: 13 }}>
            Total: ₹{billing.reduce((s, b) => s + b.amount, 0).toLocaleString('en-IN')}
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Patient</th>
                <th>Amount</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {billing.length === 0 ? (
                <tr className="empty-row"><td colSpan={5}>No billing records yet</td></tr>
              ) : billing.map((b, i) => (
                <tr key={i}>
                  <td>{b.patient}</td>
                  <td>₹{b.amount.toLocaleString('en-IN')}</td>
                  <td>
                    <span className="pay-mode">
                      {b.mode === 'UPI' ? '📱' : b.mode === 'Card' ? '💳' : '💵'} {b.mode}
                    </span>
                  </td>
                  <td><Badge status={b.status} /></td>
                  <td>{b.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── NAV CONFIG ────────────────────────────────────────────────────────────────
const NAVS = [
  { id: 'dashboard', label: 'Analytics Hub', icon: '📊', section: 'Overview' },
  { id: 'register', label: 'Register Patient', icon: '👤', section: 'Patients' },
  { id: 'book', label: 'Book Appointment', icon: '🗓️', section: 'Appointments' },
  { id: 'prescription', label: 'Prescriptions', icon: '💊', section: 'Clinical' },
  { id: 'billing', label: 'Billing', icon: '🧾', section: 'Finance' },
];

const PAGE_TITLES = {
  dashboard: { title: 'Analytics Hub', subtitle: 'Overview of clinic operations' },
  register: { title: 'Patient Registration', subtitle: 'Enroll new patients into the system' },
  book: { title: 'Appointment Booking', subtitle: 'Schedule patient visits' },
  prescription: { title: 'Prescriptions', subtitle: 'Write and manage medications' },
  billing: { title: 'Billing & Payments', subtitle: 'Manage invoices and collections' },
};

// ── APP ROOT ──────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { toasts, add: toast } = useToast();

  const navigate = v => {
    setView(v);
    setSidebarOpen(false);
  };

  const sections = [...new Set(NAVS.map(n => n.section))];

  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="app-shell">
      {/* Mobile overlay */}
      <div className={`overlay ${sidebarOpen ? 'show' : ''}`} onClick={() => setSidebarOpen(false)} />

      {/* Mobile hamburger */}
      <button className="hamburger" onClick={() => setSidebarOpen(o => !o)} aria-label="Menu">
        <span /><span /><span />
      </button>

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <div className="logo-mark">
            <div className="logo-icon">🏥</div>
            <div>
              <div className="logo-text">ClinicOS</div>
              <div className="logo-sub">Management System</div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {sections.map(section => (
            <div key={section}>
              <div className="nav-section-label">{section}</div>
              {NAVS.filter(n => n.section === section).map(n => (
                <button
                  key={n.id}
                  className={`nav-btn ${view === n.id ? 'active' : ''}`}
                  onClick={() => navigate(n.id)}
                >
                  <span className="nav-icon">{n.icon}</span>
                  {n.label}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sys-badge">
            <div className="sys-dot" />
            <div className="sys-text">System Online</div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="main-content">
        <div className="top-bar">
          <div>
            <div className="page-title">{PAGE_TITLES[view]?.title}</div>
            <div className="page-subtitle">{PAGE_TITLES[view]?.subtitle}</div>
          </div>
          <div className="top-bar-right">
            <span className="date-chip">📅 {today}</span>
          </div>
        </div>

        <div className="page-body">
          {view === 'dashboard' && <Dashboard toast={toast} />}
          {view === 'register' && <RegisterPatient toast={toast} />}
          {view === 'book' && <BookAppointment toast={toast} />}
          {view === 'prescription' && <AddPrescription toast={toast} />}
          {view === 'billing' && <BillingView toast={toast} />}
        </div>
      </div>

      <ToastContainer toasts={toasts} />
    </div>
  );
}