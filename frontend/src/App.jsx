import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend
} from 'recharts';

const API = 'http://localhost:5000/api';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${d} ${months[+m - 1]} ${y}`;
}

// ─── Live Clock ───────────────────────────────────────────────────────────────
function LiveClock() {
  const [t, setT] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setT(new Date()), 1000); return () => clearInterval(id); }, []);
  return (
    <span className="time-display">
      {t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      &nbsp;·&nbsp;
      {t.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
    </span>
  );
}

// ─── ECG Pulse ────────────────────────────────────────────────────────────────
function PulseLine() {
  return (
    <div className="pulse-line">
      <svg className="pulse-svg" viewBox="0 0 180 28" preserveAspectRatio="none">
        <polyline
          points="0,14 20,14 28,14 32,4 36,24 40,10 44,18 48,14 80,14 88,14 92,2 96,26 100,8 104,20 108,14 140,14 148,14 152,4 156,24 160,10 164,18 168,14 180,14"
          fill="none" stroke="#0891b2" strokeWidth="1.4"
          strokeLinecap="round" strokeLinejoin="round" opacity="0.8"
        />
      </svg>
    </div>
  );
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function useToast() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type = 'success') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4200);
  }, []);
  return { toasts, add };
}
function ToastContainer({ toasts }) {
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span className="toast-icon">{t.type === 'success' ? '✓' : '✕'}</span>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────
function Badge({ status }) {
  const map = {
    Scheduled:'badge-scheduled', Completed:'badge-completed',
    Cancelled:'badge-cancelled', Paid:'badge-paid',
    Pending:'badge-pending', Refunded:'badge-refunded'
  };
  return <span className={`badge ${map[status] || 'badge-scheduled'}`}>{status}</span>;
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon, color, prefix='', sub='' }) {
  const cMap = { cyan:'c-cyan', green:'c-green', amber:'c-amber', violet:'c-violet', red:'c-red' };
  const iMap = { cyan:'ind-cyan', green:'ind-green', amber:'ind-amber', violet:'ind-violet', red:'ind-red' };
  return (
    <div className={`stat-card ${cMap[color]}`}>
      <div className="stat-top">
        <div className="stat-label">{label}</div>
        <div className={`stat-ind ${iMap[color]}`}>{icon}</div>
      </div>
      <div className="stat-value">
        {value !== undefined && value !== null
          ? `${prefix}${typeof value === 'number' ? value.toLocaleString('en-IN') : value}`
          : <span className="skel" style={{ display:'inline-block', width:56, height:24 }} />}
      </div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

// ─── Search Bar ───────────────────────────────────────────────────────────────
function SearchBar({ value, onChange, placeholder='Search…' }) {
  return (
    <div className="search-bar-wrap">
      <span className="search-icon">⌕</span>
      <input className="search-bar" type="text"
        placeholder={placeholder} value={value}
        onChange={e => onChange(e.target.value)} />
      {value && <button className="search-clear" onClick={() => onChange('')}>✕</button>}
    </div>
  );
}

// ─── Searchable Patient Select ─────────────────────────────────────────────────
function PatientSelect({ value, onChange, label='Patient', required=true }) {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => { axios.get(`${API}/patients`).then(r => setPatients(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const selected = patients.find(p => String(p.id) === String(value));
  const filtered = patients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    String(p.id).includes(search) ||
    (p.phone && p.phone.includes(search))
  );

  return (
    <div className="form-group" ref={ref} style={{ position:'relative' }}>
      <label>{label}</label>
      <div className="custom-select-trigger"
        onClick={() => setOpen(o => !o)} tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && setOpen(o => !o)}>
        {selected
          ? <span><strong>#{selected.id}</strong> — {selected.name}</span>
          : <span style={{ color:'var(--text-muted)' }}>Search patient…</span>}
        <span className="select-arrow">▾</span>
      </div>
      {open && (
        <div className="custom-select-dropdown">
          <div className="custom-select-search">
            <input autoFocus type="text" placeholder="Name, ID or phone…"
              value={search} onChange={e => setSearch(e.target.value)}
              onClick={e => e.stopPropagation()} />
          </div>
          <div className="custom-select-list">
            {filtered.length === 0
              ? <div className="custom-select-empty">No patients found</div>
              : filtered.map(p => (
                <div key={p.id}
                  className={`custom-select-item ${String(value)===String(p.id)?'selected':''}`}
                  onClick={() => { onChange(p.id); setOpen(false); setSearch(''); }}>
                  <div className="select-item-main">
                    <span className="select-item-id">#{p.id}</span>
                    <span className="select-item-name">{p.name}</span>
                  </div>
                  <div className="select-item-sub">{p.gender} · {p.phone||'No phone'} · {p.dob||''}</div>
                </div>
              ))}
          </div>
        </div>
      )}
      <input type="hidden" value={value||''} required={required} />
    </div>
  );
}

// ─── Appointment Select (rich labels) ─────────────────────────────────────────
function AppointmentSelect({ value, onChange, endpoint, label='Appointment' }) {
  const [appts, setAppts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  const load = () => {
    setLoading(true);
    axios.get(`${API}/${endpoint}`).then(r => setAppts(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [endpoint]);
  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const selected = appts.find(a => String(a.id) === String(value));
  const filtered = appts.filter(a =>
    a.label?.toLowerCase().includes(search.toLowerCase()) ||
    String(a.id).includes(search)
  );

  return (
    <div className="form-group" ref={ref} style={{ position:'relative' }}>
      <label>{label}</label>
      <div className="custom-select-trigger"
        onClick={() => { setOpen(o => !o); if (!open) load(); }} tabIndex={0}>
        {selected
          ? <div className="appt-selected-preview">
              <span className="appt-tag-id">#{selected.id}</span>
              <span className="appt-tag-patient">{selected.patientName}</span>
              <span className="appt-tag-sep">→</span>
              <span className="appt-tag-doctor"> {selected.doctorName}</span>
              <span className="appt-tag-sep">·</span>
              <span className="appt-tag-date">{fmtDate(selected.date)}</span>
              <span className="appt-tag-slot">{selected.slot}</span>
            </div>
          : loading
            ? <span style={{ color:'var(--text-muted)' }}>Loading…</span>
            : <span style={{ color:'var(--text-muted)' }}>Select appointment…</span>}
        <span className="select-arrow">▾</span>
      </div>
      {open && (
        <div className="custom-select-dropdown appt-dropdown">
          <div className="custom-select-search">
            <input autoFocus type="text" placeholder="Search patient, doctor, date…"
              value={search} onChange={e => setSearch(e.target.value)}
              onClick={e => e.stopPropagation()} />
          </div>
          <div className="custom-select-list">
            {filtered.length === 0
              ? <div className="custom-select-empty">No appointments available</div>
              : filtered.map(a => (
                <div key={a.id}
                  className={`custom-select-item appt-item ${String(value)===String(a.id)?'selected':''}`}
                  onClick={() => { onChange(a.id); setOpen(false); setSearch(''); }}>
                  <div className="appt-item-row1">
                    <span className="appt-pill-id">Appt #{a.id}</span>
                    <span className="appt-pill-patient">👤 {a.patientName}</span>
                    <span className="appt-pill-doctor">🩺  {a.doctorName}</span>
                  </div>
                  <div className="appt-item-row2">
                    <span className="appt-pill-date">📅 {fmtDate(a.date)}</span>
                    <span className="appt-pill-slot">🕐 {a.slot}</span>
                    {a.patientId && <span className="appt-pill-pid">PID #{a.patientId}</span>}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
      <input type="hidden" value={value||''} required />
    </div>
  );
}

// ─── Confirm Modal ────────────────────────────────────────────────────────────
function ConfirmModal({ open, title, children, onConfirm, onCancel, confirmLabel='Confirm', danger=false }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-title">{title}</div>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Custom Chart Tooltip ─────────────────────────────────────────────────────
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{label}</div>
      <div className="chart-tooltip-value">₹{payload[0].value?.toLocaleString('en-IN')}</div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Register Patient
// ══════════════════════════════════════════════════════════════════════════════
function RegisterPatient({ toast }) {
  const [form, setForm] = useState({ name:'', dob:'', gender:'Male', phone:'', email:'' });
  const [loading, setLoading] = useState(false);
  const [lastId, setLastId] = useState(null);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault(); setLoading(true); setLastId(null);
    try {
      const res = await axios.post(`${API}/register-patient`, form);
      setLastId(res.data.patient_id);
      toast(`Patient registered successfully — ID #${res.data.patient_id}`, 'success');
      setForm({ name:'', dob:'', gender:'Male', phone:'', email:'' });
    } catch (err) { toast(err.response?.data?.error || 'Registration failed', 'error'); }
    finally { setLoading(false); }
  };

  return (
    <div style={{ maxWidth:640 }}>
      <div className="card">
        <div className="card-header">
          <div className="card-title">New Patient Enrollment <span className="card-tag">POST /register</span></div>
          <span style={{ fontSize:22 }}>🧑‍⚕️</span>
        </div>
        <div className="card-body">
          {lastId && (
            <div className="alert alert-success">
              ✓ Patient registered. System-assigned ID: <strong>#{lastId}</strong>
            </div>
          )}
          <div className="info-banner">
            ℹ Patient ID is automatically assigned by the database. Duplicate email or phone numbers are rejected.
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group full">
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
                  <option>Male</option><option>Female</option><option>Other</option>
                </select>
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')} />
              </div>
              <div className="form-group">
                <label>Email <span className="required-star">★ Unique</span></label>
                <input type="email" placeholder="priya@example.com" value={form.email} onChange={set('email')} required />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setForm({ name:'', dob:'', gender:'Male', phone:'', email:'' })}>Clear</button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <><div className="spinner" /> Registering…</> : '+ Register Patient'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Book Appointment
// ══════════════════════════════════════════════════════════════════════════════
function BookAppointment({ toast }) {
  const [form, setForm] = useState({ patient_id:'', doctor_id:'', date:'', slot:'' });
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [lastId, setLastId] = useState(null);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => { axios.get(`${API}/doctors`).then(r => setDoctors(r.data)).catch(() => {}); }, []);

  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.patient_id) { toast('Please select a patient', 'error'); return; }
    setLoading(true); setLastId(null);
    try {
      const res = await axios.post(`${API}/book-appointment`, form);
      setLastId(res.data.appt_id);
      toast(`Appointment confirmed — ID #${res.data.appt_id}`, 'success');
      setForm({ patient_id:'', doctor_id:'', date:'', slot:'' });
    } catch (err) { toast(err.response?.data?.error || 'Booking failed', 'error'); }
    finally { setLoading(false); }
  };

  const SLOTS = ['08:30 AM','09:00 AM','09:30 AM','10:00 AM','10:30 AM','11:00 AM','11:30 AM','12:00 PM','02:00 PM','02:30 PM','03:00 PM','03:30 PM','04:00 PM','04:30 PM'];

  return (
    <div style={{ maxWidth:640 }}>
      <div className="card">
        <div className="card-header">
          <div className="card-title">Schedule Appointment <span className="card-tag">POST /book</span></div>
          <span style={{ fontSize:22 }}>📅</span>
        </div>
        <div className="card-body">
          {lastId && <div className="alert alert-success">✓ Appointment booked — ID #{lastId}</div>}
          <div className="info-banner">
            ℹ Appointment ID is auto-assigned. Oracle trigger prevents double-booking on same doctor + date + slot.
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <PatientSelect value={form.patient_id} onChange={id => setForm(f => ({ ...f, patient_id:id }))} />
              <div className="form-group">
                <label>Doctor</label>
                <select value={form.doctor_id} onChange={set('doctor_id')} required className="doctor-select">
                  <option value="">Select doctor…</option>
                  {doctors.map(d => (
                    <option key={d.id} value={d.id}>
                      #{d.id} · {d.name} · {d.specialization}{d.dept ? ` (${d.dept})` : ''}
                    </option>
                  ))}
                </select>
                {form.doctor_id && (() => {
                  const sel = doctors.find(d => String(d.id) === String(form.doctor_id));
                  return sel ? (
                    <div className="doctor-preview-card">
                      <div className="doctor-preview-avatar">{sel.name.split(' ').pop().charAt(0)}</div>
                      <div>
                        <div className="doctor-preview-name">{sel.name}</div>
                        <div className="doctor-preview-meta">
                          <span className="appt-pill-id">#{sel.id}</span>
                          <span className="role-tag">{sel.specialization}</span>
                          {sel.dept && <span style={{ color:'var(--text-muted)', fontSize:11 }}>{sel.dept}</span>}
                        </div>
                      </div>
                    </div>
                  ) : null;
                })()}
              </div>
              <div className="form-group">
                <label>Date</label>
                <input type="date" value={form.date} onChange={set('date')} required />
              </div>
              <div className="form-group">
                <label>Time Slot</label>
                <select value={form.slot} onChange={set('slot')} required>
                  <option value="">Choose slot…</option>
                  {SLOTS.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setForm({ patient_id:'', doctor_id:'', date:'', slot:'' })}>Clear</button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <><div className="spinner" /> Booking…</> : '✓ Confirm Appointment'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Appointment Log (with proper cancel logic)
// ══════════════════════════════════════════════════════════════════════════════
function AppointmentLog({ toast }) {
  const [appts, setAppts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [cancelModal, setCancelModal] = useState({ open:false, apptId:null, reason:'' });
  const [cancelling, setCancelling] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res = await axios.get(`${API}/appointments`, { params });
      setAppts(res.data);
    } catch { toast('Failed to load', 'error'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [search, statusFilter]);

  const confirmCancel = async () => {
    setCancelling(true);
    try {
      const res = await axios.put(`${API}/cancel-appointment`, {
        appt_id: cancelModal.apptId,
        reason: cancelModal.reason.trim() || 'Cancelled by staff'
      });
      toast(res.data.message, 'success');
      setCancelModal({ open:false, apptId:null, reason:'' });
      load();
    } catch (err) {
      toast(err.response?.data?.error || 'Cancellation failed', 'error');
      setCancelModal({ open:false, apptId:null, reason:'' });
    } finally { setCancelling(false); }
  };

  return (
    <div className="content-col">
      <ConfirmModal
        open={cancelModal.open}
        title="Cancel Appointment"
        danger
        confirmLabel={cancelling ? 'Cancelling…' : 'Yes, Cancel It'}
        onConfirm={confirmCancel}
        onCancel={() => setCancelModal({ open:false, apptId:null, reason:'' })}
      >
        <p style={{ marginBottom:12 }}>
          You are about to cancel appointment <strong>#{cancelModal.apptId}</strong>.
          This action cannot be undone.
        </p>
        <div className="form-group">
          <label>Reason for Cancellation</label>
          <input type="text"
            placeholder="e.g. Patient request, Doctor unavailable, Emergency…"
            value={cancelModal.reason}
            onChange={e => setCancelModal(m => ({ ...m, reason:e.target.value }))} />
        </div>
        <div className="info-banner" style={{ marginTop:10, marginBottom:0 }}>
          ⚡ If payment was already made, Oracle trigger will auto-mark it as Refunded.
        </div>
      </ConfirmModal>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Appointment Log <span className="card-tag">{appts.length} records</span></div>
          <button className="btn btn-ghost" style={{ padding:'4px 10px', fontSize:11 }} onClick={load}>↻ Refresh</button>
        </div>
        <div className="card-body" style={{ paddingBottom:0 }}>
          <div className="filter-row">
            <SearchBar value={search} onChange={setSearch} placeholder="Search patient, doctor, appointment ID…" />
            <select className="filter-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option>Scheduled</option>
              <option>Completed</option>
              <option>Cancelled</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Appt ID</th><th>Patient</th><th>Pt. ID</th><th>Doctor</th><th>Dr. ID</th><th>Date</th><th>Slot</th><th>Status</th><th>Payment</th><th>Action</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="empty-row"><td colSpan={10}>Loading…</td></tr>
              ) : appts.length === 0 ? (
                <tr className="empty-row"><td colSpan={10}>No appointments found</td></tr>
              ) : appts.map(a => (
                <tr key={a.id} className={a.status === 'Cancelled' ? 'row-cancelled' : ''}>
                  <td><span className="mono-id">#{a.id}</span></td>
                  <td style={{ fontWeight:500 }}>{a.patient}</td>
                  <td><span className="id-pill">#{a.patientId}</span></td>
                  <td style={{ color:'var(--text-secondary)' }}> {a.doctor}</td>
                  <td><span className="id-pill">#{a.doctorId}</span></td>
                  <td style={{ color:'var(--text-muted)', fontFamily:'var(--mono)', fontSize:12 }}>{fmtDate(a.date)}</td>
                  <td><span className="slot-tag">{a.slot}</span></td>
                  <td>
                    <Badge status={a.status} />
                    {a.cancelReason && (
                      <div className="cancel-reason-text">{a.cancelReason}</div>
                    )}
                  </td>
                  <td>
                    {a.payStatus
                      ? <div style={{ display:'flex', flexDirection:'column', gap:2 }}>
                          <Badge status={a.payStatus} />
                          {a.amount && <span style={{ fontSize:11, color:'var(--amber)', fontFamily:'var(--mono)' }}>₹{a.amount.toLocaleString('en-IN')}</span>}
                        </div>
                      : <span style={{ color:'var(--text-muted)', fontSize:11 }}>Not billed</span>}
                  </td>
                  <td>
                    {a.status === 'Scheduled' && (
                      <button className="btn btn-danger btn-sm"
                        onClick={() => setCancelModal({ open:true, apptId:a.id, reason:'' })}>
                        Cancel
                      </button>
                    )}
                    {a.status === 'Cancelled' && <span className="text-muted-sm">—</span>}
                    {a.status === 'Completed' && <span className="text-muted-sm">Done</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Prescriptions — Write (left) + View (right)
// ══════════════════════════════════════════════════════════════════════════════
const EMPTY_MED = { medication:'', dosage:'', frequency:'', duration:'' };

function AddPrescription({ toast }) {
  // ── Write panel ────────────────────────────────────────────────────────────
  const [apptId, setApptId]       = useState('');
  const [meds, setMeds]           = useState([{ ...EMPTY_MED }]);
  const [loading, setLoading]     = useState(false);
  const [savedCount, setSavedCount] = useState(null);

  // ── View panel ─────────────────────────────────────────────────────────────
  const [viewSearch, setViewSearch]   = useState('');
  const [prescriptions, setPrescriptions] = useState([]);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewFetched, setViewFetched] = useState(false);

  const FREQ = ['Once daily','Twice daily','Three times daily','Every 6 hours','Every 8 hours','Before meals','After meals','As needed'];
  const setMed = (i, k) => e => setMeds(ms => ms.map((m, idx) => idx === i ? { ...m, [k]: e.target.value } : m));
  const addMed    = () => setMeds(ms => [...ms, { ...EMPTY_MED }]);
  const removeMed = i  => setMeds(ms => ms.filter((_, idx) => idx !== i));

  const fetchPrescriptions = async () => {
    setViewLoading(true);
    try {
      const res = await axios.get(`${API}/prescriptions`);
      setPrescriptions(res.data);
      setViewFetched(true);
    } catch { toast('Failed to load prescriptions', 'error'); }
    finally { setViewLoading(false); }
  };

  useEffect(() => { fetchPrescriptions(); }, []);

  const handleSubmit = async e => {
    e.preventDefault();
    if (!apptId) { toast('Please select an appointment', 'error'); return; }
    const filled = meds.filter(m => m.medication.trim());
    if (!filled.length) { toast('Enter at least one medication', 'error'); return; }
    setLoading(true); setSavedCount(null);
    try {
      await Promise.all(filled.map(m => axios.post(`${API}/add-prescription`, { appt_id: apptId, ...m })));
      setSavedCount(filled.length);
      toast(`${filled.length} prescription${filled.length > 1 ? 's' : ''} saved`, 'success');
      setApptId(''); setMeds([{ ...EMPTY_MED }]);
      fetchPrescriptions(); // refresh viewer
    } catch (err) { toast(err.response?.data?.error || 'Failed', 'error'); }
    finally { setLoading(false); }
  };

  // Filter by: medication, patient name, doctor name, appt ID, presc ID
  const q = viewSearch.toLowerCase().trim();
  const filtered = prescriptions.filter(p =>
    !q ||
    p.medication.toLowerCase().includes(q) ||
    (p.patientName && p.patientName.toLowerCase().includes(q)) ||
    (p.doctorName  && p.doctorName.toLowerCase().includes(q)) ||
    String(p.apptId).includes(q) ||
    String(p.prescId).includes(q)
  );

  return (
    <div className="clinical-split">
      {/* ── LEFT: Write ──────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Write Prescription <span className="card-tag">POST /prescription</span></div>
          <span style={{ fontSize:20 }}>💊</span>
        </div>
        <div className="card-body">
          {savedCount !== null && (
            <div className="alert alert-success">
              ✓ {savedCount} medication{savedCount > 1 ? 's' : ''} saved and linked to the appointment.
            </div>
          )}
          <div className="info-banner">
            ℹ One or more medications per appointment. Use <strong>+ Add Medication</strong> for multiple drugs.
          </div>
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom:16 }}>
              <AppointmentSelect value={apptId} onChange={setApptId} endpoint="appointments-for-prescription" label="Select Appointment" />
            </div>
            <div className="section-sub-label" style={{ marginBottom:10 }}>
              Medications — {meds.length} item{meds.length > 1 ? 's' : ''}
            </div>
            {meds.map((m, i) => (
              <div key={i} className="med-row-card">
                <div className="med-row-header">
                  <span className="med-row-num">Medication {i + 1}</span>
                  {meds.length > 1 && (
                    <button type="button" className="btn-icon-remove" onClick={() => removeMed(i)} title="Remove">✕</button>
                  )}
                </div>
                <div className="form-grid">
                  <div className="form-group full">
                    <label>Medication Name</label>
                    <input type="text" placeholder="e.g. Paracetamol 500mg" value={m.medication} onChange={setMed(i,'medication')} required={i===0} />
                  </div>
                  <div className="form-group">
                    <label>Dosage</label>
                    <input type="text" placeholder="e.g. 1 tablet" value={m.dosage} onChange={setMed(i,'dosage')} />
                  </div>
                  <div className="form-group">
                    <label>Frequency</label>
                    <select value={m.frequency} onChange={setMed(i,'frequency')}>
                      <option value="">Select…</option>
                      {FREQ.map(f => <option key={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Duration</label>
                    <input type="text" placeholder="e.g. 5 days" value={m.duration} onChange={setMed(i,'duration')} />
                  </div>
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-add-med" onClick={addMed}>+ Add Another Medication</button>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => { setApptId(''); setMeds([{ ...EMPTY_MED }]); setSavedCount(null); }}>Clear</button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <><div className="spinner" /> Saving…</> : `💾 Save ${meds.filter(m=>m.medication).length||''} Prescription${meds.filter(m=>m.medication).length!==1?'s':''}`}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ── RIGHT: View ──────────────────────────────────────────────────── */}
      <div className="card clinical-viewer">
        <div className="card-header">
          <div className="card-title">
            All Prescriptions
            <span className="card-tag">{filtered.length} shown</span>
          </div>
          <button className="btn btn-ghost" style={{ padding:'3px 9px', fontSize:11 }} onClick={fetchPrescriptions}>↻</button>
        </div>
        <div className="card-body" style={{ paddingBottom:8 }}>
          <SearchBar value={viewSearch} onChange={setViewSearch} placeholder="Search by patient, doctor, medication, appt ID, presc ID…" />
        </div>

        {viewLoading && <div className="viewer-state"><div className="viewer-state-text">Loading…</div></div>}

        {!viewLoading && viewFetched && filtered.length === 0 && (
          <div className="viewer-state">
            <div className="viewer-state-icon">💊</div>
            <div className="viewer-state-text">{prescriptions.length === 0 ? 'No prescriptions recorded yet.' : 'No prescriptions match your search.'}</div>
          </div>
        )}

        {!viewLoading && filtered.length > 0 && (
          <div className="viewer-scroll">
            {filtered.map((p, idx) => (
              <div key={p.prescId} className={`presc-row ${idx % 2 === 0 ? '' : 'presc-row-alt'}`}>
                <div className="presc-row-top">
                  <span className="mono-id">#{p.prescId}</span>
                  <span className="presc-appt-pill">Appt #{p.apptId}</span>
                  <span style={{ fontSize:12, color:'var(--text-secondary)', fontWeight:500 }}>{p.patientName}</span>
                  <span style={{ fontSize:11, color:'var(--text-muted)' }}>· Dr. {p.doctorName}</span>
                  <span style={{ fontSize:11, color:'var(--text-muted)', fontFamily:'var(--mono)', marginLeft:'auto' }}>{fmtDate(p.apptDate)}</span>
                </div>
                <div className="presc-row-drug">{p.medication}</div>
                <div className="presc-row-chips">
                  {p.dosage    && <span className="presc-chip chip-dosage">💊 {p.dosage}</span>}
                  {p.frequency && <span className="presc-chip chip-freq">🕐 {p.frequency}</span>}
                  {p.duration  && <span className="presc-chip chip-dur">📅 {p.duration}</span>}
                </div>
              </div>
            ))}
          </div>
        )}

        {!viewLoading && filtered.length > 0 && (
          <div className="viewer-footer">
            Showing {filtered.length} of {prescriptions.length} prescription{prescriptions.length !== 1 ? 's' : ''}
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Billing (no Bill ID shown in UI)
// ══════════════════════════════════════════════════════════════════════════════
function BillingView({ toast }) {
  const [form, setForm] = useState({ appt_id:'', amount:'', payment_mode:'Cash' });
  const [pendingBill, setPendingBill] = useState('');
  const [pendingBills, setPendingBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [payLoading, setPayLoading] = useState(false);
  const [billCreated, setBillCreated] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const loadPending = () => { axios.get(`${API}/pending-bills`).then(r => setPendingBills(r.data)).catch(() => {}); };
  useEffect(() => { loadPending(); }, []);

  const handleCreate = async e => {
    e.preventDefault();
    if (!form.appt_id) { toast('Please select an appointment', 'error'); return; }
    setLoading(true); setBillCreated(false);
    try {
      await axios.post(`${API}/add-bill`, form);
      setBillCreated(true);
      toast('Bill created successfully', 'success');
      setForm({ appt_id:'', amount:'', payment_mode:'Cash' });
      loadPending();
    } catch (err) { toast(err.response?.data?.error || 'Failed', 'error'); }
    finally { setLoading(false); }
  };

  const handlePay = async e => {
    e.preventDefault();
    if (!pendingBill) { toast('Select a bill', 'error'); return; }
    setPayLoading(true);
    try {
      await axios.put(`${API}/pay-bill`, { bill_id: pendingBill });
      toast('Payment recorded — appointment auto-completed via Oracle trigger', 'success');
      setPendingBill(''); loadPending();
    } catch (err) { toast(err.response?.data?.error || 'Failed', 'error'); }
    finally { setPayLoading(false); }
  };

  return (
    <div className="two-col">
      <div className="card">
        <div className="card-header">
          <div className="card-title">Generate Bill <span className="card-tag">POST /bill</span></div>
          <span style={{ fontSize:18 }}>🧾</span>
        </div>
        <div className="card-body">
          {billCreated && <div className="alert alert-success">✓ Bill created and linked to appointment.</div>}
          <div className="info-banner">ℹ Bill ID is auto-assigned by the database.</div>
          <form onSubmit={handleCreate}>
            <div className="form-grid">
              <div className="form-group full">
                <AppointmentSelect
                  value={form.appt_id}
                  onChange={id => setForm(f => ({ ...f, appt_id:id }))}
                  endpoint="appointments-for-billing"
                  label="Appointment (unbilled)"
                />
              </div>
              <div className="form-group">
                <label>Amount (₹)</label>
                <input type="number" step="0.01" placeholder="500.00" value={form.amount} onChange={set('amount')} required />
              </div>
              <div className="form-group">
                <label>Payment Mode</label>
                <select value={form.payment_mode} onChange={set('payment_mode')}>
                  <option>Cash</option><option>Card</option><option>UPI</option>
                </select>
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
                {loading ? <><div className="spinner" /> Creating…</> : '+ Create Bill'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Mark Payment Paid <span className="card-tag">PUT /pay</span></div>
          <span style={{ fontSize:18 }}>⚡</span>
        </div>
        <div className="card-body">
          <div className="info-banner" style={{ borderColor:'var(--amber-border)', background:'var(--amber-light)', color:'var(--amber)' }}>
            ⚡ On marking Paid, Oracle trigger auto-sets Appointment Status → Completed.
          </div>
          <form onSubmit={handlePay}>
            <div className="form-group" style={{ marginBottom:16 }}>
              <label>Select Pending Bill</label>
              <select value={pendingBill} onChange={e => setPendingBill(e.target.value)} required>
                <option value="">Choose a pending bill…</option>
                {pendingBills.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
              </select>
              {pendingBills.length === 0 && (
                <div style={{ fontSize:11, color:'var(--text-muted)', marginTop:5, fontFamily:'var(--mono)' }}>No pending bills at this time</div>
              )}
            </div>
            <button type="submit" className="btn btn-success btn-full" disabled={payLoading || !pendingBill}>
              {payLoading ? <><div className="spinner" style={{ borderTopColor:'var(--green)' }} /> Processing…</> : '✓ Mark as Paid'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Billing History
// ══════════════════════════════════════════════════════════════════════════════
function BillingHistory({ toast }) {
  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (payFilter) params.pay_status = payFilter;
      const res = await axios.get(`${API}/billing-report`, { params });
      setBills(res.data);
    } catch { toast('Failed to load', 'error'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [search, payFilter]);

  const revenue = bills.filter(b => b.status==='Paid').reduce((s,b) => s+b.amount, 0);

  return (
    <div className="content-col">
      <div className="card">
        <div className="card-header">
          <div className="card-title">Billing History <span className="card-tag">{bills.length} records</span></div>
          <span style={{ fontFamily:'var(--mono)', fontSize:12, color:'var(--amber)', fontWeight:600 }}>₹{revenue.toLocaleString('en-IN')} collected</span>
        </div>
        <div className="card-body" style={{ paddingBottom:0 }}>
          <div className="filter-row">
            <SearchBar value={search} onChange={setSearch} placeholder="Search by patient name…" />
            <select className="filter-select" value={payFilter} onChange={e => setPayFilter(e.target.value)}>
              <option value="">All Payments</option>
              <option>Paid</option><option>Pending</option><option>Refunded</option>
            </select>
            <button className="btn btn-ghost" style={{ padding:'6px 12px', fontSize:11 }} onClick={load}>↻</button>
          </div>
          <div className="bill-summary-row">
            {[
              { label:'Total', val:bills.length, color:'var(--text-primary)' },
              { label:'Paid', val:bills.filter(b=>b.status==='Paid').length, color:'var(--green)' },
              { label:'Pending', val:bills.filter(b=>b.status==='Pending').length, color:'var(--amber)' },
              { label:'Refunded', val:bills.filter(b=>b.status==='Refunded').length, color:'var(--red)' },
              { label:'Revenue', val:`₹${revenue.toLocaleString('en-IN')}`, color:'var(--cyan)' },
            ].map(s => (
              <div key={s.label} className="bill-stat">
                <span>{s.label}</span>
                <strong style={{ color:s.color }}>{s.val}</strong>
              </div>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Patient</th><th>Pt. ID</th><th>Doctor</th><th>Dr. ID</th><th>Appt Date</th><th>Slot</th><th>Amount</th><th>Mode</th><th>Payment</th><th>Appt Status</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr className="empty-row"><td colSpan={10}>Loading…</td></tr>
              ) : bills.length === 0 ? (
                <tr className="empty-row"><td colSpan={10}>No records found</td></tr>
              ) : bills.map((b, i) => (
                <tr key={i}>
                  <td style={{ fontWeight:600 }}>{b.patient}</td>
                  <td><span className="id-pill">#{b.patientId}</span></td>
                  <td style={{ color:'var(--text-secondary)' }}> {b.doctor}</td>
                  <td><span className="id-pill">#{b.doctorId}</span></td>
                  <td style={{ fontFamily:'var(--mono)', fontSize:12, color:'var(--text-muted)' }}>{fmtDate(b.date)}</td>
                  <td><span className="slot-tag">{b.slot}</span></td>
                  <td style={{ color:'var(--amber)', fontFamily:'var(--mono)', fontWeight:600 }}>₹{b.amount.toLocaleString('en-IN')}</td>
                  <td>{b.mode==='UPI'?'📱':b.mode==='Card'?'💳':'💵'} {b.mode}</td>
                  <td><Badge status={b.status} /></td>
                  <td><Badge status={b.apptStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Patient Profiles
// ══════════════════════════════════════════════════════════════════════════════
function PatientProfiles({ toast }) {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    axios.get(`${API}/patients`, { params: search ? { search } : {} })
      .then(r => setPatients(r.data)).catch(() => {});
  }, [search]);

  useEffect(() => {
    if (!selected) return;
    setLoading(true); setProfile(null);
    axios.get(`${API}/patients/${selected}`)
      .then(r => setProfile(r.data))
      .catch(() => toast('Failed to load profile', 'error'))
      .finally(() => setLoading(false));
  }, [selected]);

  return (
    <div className="two-col" style={{ alignItems:'flex-start' }}>
      <div className="card">
        <div className="card-header">
          <div className="card-title">Patient Registry <span className="card-tag">{patients.length}</span></div>
        </div>
        <div className="card-body" style={{ paddingBottom:0 }}>
          <SearchBar value={search} onChange={setSearch} placeholder="Name, ID, phone, email…" />
        </div>
        <div className="table-wrap" style={{ maxHeight:520, overflowY:'auto' }}>
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Gender</th><th>Phone</th></tr></thead>
            <tbody>
              {patients.length === 0
                ? <tr className="empty-row"><td colSpan={4}>No patients</td></tr>
                : patients.map(p => (
                  <tr key={p.id} className={`clickable-row ${selected===p.id?'row-selected':''}`}
                    onClick={() => setSelected(p.id)}>
                    <td><span className="mono-id">#{p.id}</span></td>
                    <td style={{ fontWeight:selected===p.id?600:400 }}>{p.name}</td>
                    <td style={{ color:'var(--text-muted)' }}>{p.gender}</td>
                    <td style={{ color:'var(--text-muted)', fontFamily:'var(--mono)', fontSize:12 }}>{p.phone}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ minHeight:300 }}>
        <div className="card-header">
          <div className="card-title">Patient Profile & History</div>
        </div>
        <div className="card-body">
          {!selected && <div className="empty-hint">← Select a patient to view their full history</div>}
          {loading && <div className="empty-hint">Loading…</div>}
          {profile && !loading && (
            <>
              <div className="profile-info">
                <div className="profile-avatar">{profile.name.charAt(0)}</div>
                <div>
                  <div style={{ fontWeight:700, fontSize:16 }}>{profile.name}</div>
                  <div style={{ color:'var(--text-muted)', fontFamily:'var(--mono)', fontSize:11, marginTop:2 }}>
                    #{profile.id} · {profile.gender} · DOB: {fmtDate(profile.dob)}
                  </div>
                  <div style={{ color:'var(--cyan)', fontSize:12, marginTop:3 }}>{profile.email}</div>
                  <div style={{ color:'var(--text-secondary)', fontSize:12 }}>{profile.phone}</div>
                </div>
              </div>
              <div className="divider" />
              <div className="section-sub-label">Appointment & Payment History</div>
              {profile.appointments.length === 0
                ? <div className="empty-hint">No appointments yet</div>
                : profile.appointments.map(a => (
                  <div key={a.apptId} className="appt-history-row">
                    <div className="appt-history-top">
                      <span className="mono-id">#{a.apptId}</span>
                      <span style={{ fontWeight:500 }}>{a.doctor}</span>
                      <span style={{ color:'var(--text-muted)', fontFamily:'var(--mono)', fontSize:11 }}>{fmtDate(a.date)} · {a.slot}</span>
                    </div>
                    <div className="appt-history-bottom">
                      <Badge status={a.status} />
                      {a.payStatus
                        ? <><Badge status={a.payStatus} /><span style={{ color:'var(--amber)', fontFamily:'var(--mono)', fontSize:11, marginLeft:4 }}>₹{a.amount?.toLocaleString('en-IN')}</span></>
                        : <span style={{ color:'var(--text-muted)', fontSize:11 }}>Not billed</span>}
                      {a.cancelReason && <span style={{ color:'var(--red)', fontSize:10, fontFamily:'var(--mono)' }}>• {a.cancelReason}</span>}
                    </div>
                  </div>
                ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Doctor Directory (with Add Doctor + Head of Dept)
// ══════════════════════════════════════════════════════════════════════════════
function DoctorsDirectory({ toast }) {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name:'', specialization:'', dept_id:'' });
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]:e.target.value }));

  const load = async () => {
    try {
      const [d, dep] = await Promise.all([
        axios.get(`${API}/doctors`, { params:search ? { search } : {} }),
        axios.get(`${API}/departments`)
      ]);
      setDoctors(d.data); setDepartments(dep.data);
    } catch { toast('Failed to load', 'error'); }
  };

  useEffect(() => { load(); }, [search]);

  const handleAdd = async e => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await axios.post(`${API}/doctors`, form);
      toast(`Doctor added — ID #${res.data.doctor_id}`, 'success');
      setForm({ name:'', specialization:'', dept_id:'' });
      setShowForm(false); load();
    } catch (err) { toast(err.response?.data?.error || 'Failed', 'error'); }
    finally { setLoading(false); }
  };

  // map deptId → headDoctor name
  const headMap = {};
  departments.forEach(d => { headMap[d.id] = d.headDoctor; });

  return (
    <div className="content-col">
      <div className="card">
        <div className="card-header">
          <div className="card-title">Doctor Directory <span className="card-tag">{doctors.length} doctors</span></div>
          <button className="btn btn-primary" style={{ padding:'5px 14px', fontSize:12 }} onClick={() => setShowForm(s => !s)}>
            {showForm ? '✕ Close' : '+ Add Doctor'}
          </button>
        </div>

        {showForm && (
          <div className="card-body" style={{ borderBottom:'1px solid var(--border)' }}>
            <div className="section-sub-label">New Doctor</div>
            <div className="info-banner">ℹ Doctor ID is auto-assigned by the database.</div>
            <form onSubmit={handleAdd}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Full Name</label>
                  <input type="text" placeholder="Dr. Priya Mehta" value={form.name} onChange={set('name')} required />
                </div>
                <div className="form-group">
                  <label>Specialization</label>
                  <input type="text" placeholder="Cardiologist" value={form.specialization} onChange={set('specialization')} />
                </div>
                <div className="form-group">
                  <label>Department</label>
                  <select value={form.dept_id} onChange={set('dept_id')}>
                    <option value="">Select department…</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Saving…' : '+ Add Doctor'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="card-body" style={{ paddingBottom:0 }}>
          <SearchBar value={search} onChange={setSearch} placeholder="Search name or specialization…" />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Doctor ID</th><th>Name</th><th>Specialization</th><th>Department</th><th>Dept Head?</th></tr></thead>
            <tbody>
              {doctors.length === 0
                ? <tr className="empty-row"><td colSpan={5}>No doctors found</td></tr>
                : doctors.map(d => {
                  const deptHead = headMap[d.deptId];
                  const isHead = deptHead === d.name;
                  return (
                    <tr key={d.id}>
                      <td><span className="mono-id">#{d.id}</span></td>
                      <td style={{ fontWeight:600 }}>{d.name}</td>
                      <td><span className="role-tag">{d.specialization}</span></td>
                      <td style={{ color:'var(--text-muted)' }}>{d.dept || '—'}</td>
                      <td>
                        {isHead
                          ? <span className="head-badge">👑 Head</span>
                          : <span style={{ color:'var(--text-muted)', fontSize:12 }}>—</span>}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Staff Directory
// ══════════════════════════════════════════════════════════════════════════════
function StaffDirectory({ toast }) {
  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name:'', role:'', dept_id:'', phone:'', email:'' });
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]:e.target.value }));

  const load = async () => {
    try {
      const [s, d] = await Promise.all([
        axios.get(`${API}/staff`, { params:search ? { search } : {} }),
        axios.get(`${API}/departments`)
      ]);
      setStaff(s.data); setDepartments(d.data);
    } catch { toast('Failed', 'error'); }
  };
  useEffect(() => { load(); }, [search]);

  const handleAdd = async e => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await axios.post(`${API}/staff`, form);
      toast(`Staff member added — ID #${res.data.staff_id}`, 'success');
      setForm({ name:'', role:'', dept_id:'', phone:'', email:'' });
      setShowForm(false); load();
    } catch (err) { toast(err.response?.data?.error || 'Failed', 'error'); }
    finally { setLoading(false); }
  };

  const ROLES = ['Receptionist','Nurse','Lab Technician','Pharmacist','Billing Executive','Ward Boy','Administrator'];

  return (
    <div className="content-col">
      <div className="card">
        <div className="card-header">
          <div className="card-title">Staff Directory <span className="card-tag">{staff.length} members</span></div>
          <button className="btn btn-primary" style={{ padding:'5px 14px', fontSize:12 }} onClick={() => setShowForm(s => !s)}>
            {showForm ? '✕ Close' : '+ Add Staff'}
          </button>
        </div>
        {showForm && (
          <div className="card-body" style={{ borderBottom:'1px solid var(--border)' }}>
            <div className="section-sub-label">New Staff Member</div>
            <div className="info-banner">ℹ Staff ID is auto-assigned by the database.</div>
            <form onSubmit={handleAdd}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Full Name</label>
                  <input type="text" placeholder="Ritu Desai" value={form.name} onChange={set('name')} required />
                </div>
                <div className="form-group">
                  <label>Role</label>
                  <select value={form.role} onChange={set('role')} required>
                    <option value="">Select role…</option>
                    {ROLES.map(r => <option key={r}>{r}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Department</label>
                  <select value={form.dept_id} onChange={set('dept_id')}>
                    <option value="">Select dept…</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input type="tel" placeholder="+91…" value={form.phone} onChange={set('phone')} />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" value={form.email} onChange={set('email')} />
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving…' : '+ Add'}</button>
              </div>
            </form>
          </div>
        )}
        <div className="card-body" style={{ paddingBottom:0 }}>
          <SearchBar value={search} onChange={setSearch} placeholder="Name, role, department…" />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Staff ID</th><th>Name</th><th>Role</th><th>Department</th><th>Phone</th><th>Email</th><th>Joined</th></tr></thead>
            <tbody>
              {staff.length === 0
                ? <tr className="empty-row"><td colSpan={7}>No staff found</td></tr>
                : staff.map(s => (
                  <tr key={s.id}>
                    <td><span className="mono-id">#{s.id}</span></td>
                    <td style={{ fontWeight:600 }}>{s.name}</td>
                    <td><span className="role-tag">{s.role}</span></td>
                    <td style={{ color:'var(--text-muted)' }}>{s.dept||'—'}</td>
                    <td style={{ fontFamily:'var(--mono)', fontSize:12, color:'var(--text-secondary)' }}>{s.phone}</td>
                    <td style={{ color:'var(--cyan)', fontSize:12 }}>{s.email}</td>
                    <td style={{ fontFamily:'var(--mono)', fontSize:12, color:'var(--text-muted)' }}>{fmtDate(s.joinDate)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Medical Records — Write (left) + View (right, collapsible rows)
// ══════════════════════════════════════════════════════════════════════════════
function MedicalRecords({ toast }) {
  // ── Write panel ────────────────────────────────────────────────────────────
  const [form, setForm] = useState({ appt_id:'', symptoms:'', diagnosis:'', treatment:'' });
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  // ── View panel ─────────────────────────────────────────────────────────────
  const [viewSearch, setViewSearch]   = useState('');
  const [records, setRecords]         = useState([]);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewFetched, setViewFetched] = useState(false);
  const [expandedId, setExpandedId]   = useState(null);

  const fetchRecords = async () => {
    setViewLoading(true);
    try {
      const res = await axios.get(`${API}/medical-records`);
      setRecords(res.data);
      setViewFetched(true);
    } catch { toast('Failed to load medical records', 'error'); }
    finally { setViewLoading(false); }
  };

  useEffect(() => { fetchRecords(); }, []);

  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.appt_id) { toast('Please select an appointment', 'error'); return; }
    setLoading(true); setSaved(false);
    try {
      await axios.post(`${API}/add-record`, form);
      setSaved(true);
      toast('Medical record saved successfully', 'success');
      setForm({ appt_id:'', symptoms:'', diagnosis:'', treatment:'' });
      fetchRecords(); // refresh viewer
    } catch (err) { toast(err.response?.data?.error || 'Record already exists or failed', 'error'); }
    finally { setLoading(false); }
  };

  // Filter by: patient name, doctor name, appt ID, record ID, symptoms, diagnosis
  const q = viewSearch.toLowerCase().trim();
  const filtered = records.filter(r =>
    !q ||
    (r.patientName && r.patientName.toLowerCase().includes(q)) ||
    (r.doctorName  && r.doctorName.toLowerCase().includes(q)) ||
    String(r.apptId).includes(q) ||
    String(r.recordId).includes(q) ||
    (r.symptoms  && r.symptoms.toLowerCase().includes(q)) ||
    (r.diagnosis && r.diagnosis.toLowerCase().includes(q)) ||
    (r.treatment && r.treatment.toLowerCase().includes(q))
  );

  return (
    <div className="clinical-split">
      {/* ── LEFT: Write ──────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Add Medical Record <span className="card-tag">POST /record</span></div>
          <span style={{ fontSize:20 }}>🗒️</span>
        </div>
        <div className="card-body">
          {saved && <div className="alert alert-success">✓ Medical record saved and linked to appointment.</div>}
          <div className="info-banner">
            ℹ Documents <strong>symptoms, diagnosis &amp; treatment</strong> per visit.
            Each appointment has at most one record (UNIQUE on ApptID).
          </div>
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom:16 }}>
              <AppointmentSelect
                value={form.appt_id}
                onChange={id => setForm(f => ({ ...f, appt_id: id }))}
                endpoint="appointments-for-prescription"
                label="Select Appointment"
              />
            </div>
            <div className="form-group" style={{ marginBottom:12 }}>
              <label>Symptoms</label>
              <textarea
                placeholder="e.g. Fever (102°F), dry cough for 4 days, fatigue"
                value={form.symptoms} onChange={set('symptoms')} rows={3} required />
            </div>
            <div className="form-group" style={{ marginBottom:12 }}>
              <label>Diagnosis</label>
              <textarea
                placeholder="e.g. Acute Viral Pharyngitis, ICD-10: J02.9"
                value={form.diagnosis} onChange={set('diagnosis')} rows={3} required />
            </div>
            <div className="form-group" style={{ marginBottom:12 }}>
              <label>Treatment / Plan</label>
              <textarea
                placeholder="e.g. Rest, hydration, antipyretics. Follow up in 5 days."
                value={form.treatment} onChange={set('treatment')} rows={3} required />
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => { setForm({ appt_id:'', symptoms:'', diagnosis:'', treatment:'' }); setSaved(false); }}>Clear</button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? <><div className="spinner" /> Saving…</> : '💾 Save Medical Record'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* ── RIGHT: View ──────────────────────────────────────────────────── */}
      <div className="card clinical-viewer">
        <div className="card-header">
          <div className="card-title">
            All Medical Records
            <span className="card-tag">{filtered.length} shown</span>
          </div>
          <button className="btn btn-ghost" style={{ padding:'3px 9px', fontSize:11 }} onClick={fetchRecords}>↻</button>
        </div>
        <div className="card-body" style={{ paddingBottom:8 }}>
          <SearchBar value={viewSearch} onChange={v => { setViewSearch(v); setExpandedId(null); }}
            placeholder="Search by patient, doctor, symptoms, diagnosis, appt ID, record ID…" />
        </div>

        {viewLoading && <div className="viewer-state"><div className="viewer-state-text">Loading…</div></div>}

        {!viewLoading && viewFetched && filtered.length === 0 && (
          <div className="viewer-state">
            <div className="viewer-state-icon">🗒️</div>
            <div className="viewer-state-text">{records.length === 0 ? 'No medical records recorded yet.' : 'No records match your search.'}</div>
          </div>
        )}

        {!viewLoading && filtered.length > 0 && (
          <div className="viewer-scroll">
            {filtered.map(r => {
              const expanded = expandedId === r.recordId;
              return (
                <div key={r.recordId} className="rec-row">
                  {/* Collapsed header — always visible, click to expand */}
                  <div className="rec-row-header" onClick={() => setExpandedId(expanded ? null : r.recordId)}>
                    <div className="rec-row-ids">
                      <span className="mono-id">Rec #{r.recordId}</span>
                      <span className="presc-appt-pill">Appt #{r.apptId}</span>
                    </div>
                    <div className="rec-row-who">
                      <span style={{ fontSize:12, fontWeight:500, color:'var(--text-secondary)' }}>{r.patientName}</span>
                      <span style={{ fontSize:11, color:'var(--text-muted)' }}> · {r.doctorName}</span>
                    </div>
                    <div className="rec-row-meta">
                      <span style={{ fontSize:11, fontFamily:'var(--mono)', color:'var(--text-muted)' }}>{fmtDate(r.apptDate)}</span>
                      <span className="rec-expand-chevron">{expanded ? '▲' : '▼'}</span>
                    </div>
                    {/* One-line diagnosis preview when collapsed */}
                    {!expanded && r.diagnosis && (
                      <div className="rec-diagnosis-preview">🔬 {r.diagnosis.length > 70 ? r.diagnosis.slice(0, 70) + '…' : r.diagnosis}</div>
                    )}
                  </div>

                  {/* Expanded detail */}
                  {expanded && (
                    <div className="rec-detail">
                      <div className="rec-detail-block">
                        <div className="rec-detail-label">🤒 Symptoms</div>
                        <div className="rec-detail-text">{r.symptoms || '—'}</div>
                      </div>
                      <div className="rec-detail-block">
                        <div className="rec-detail-label">🔬 Diagnosis</div>
                        <div className="rec-detail-text">{r.diagnosis || '—'}</div>
                      </div>
                      <div className="rec-detail-block" style={{ borderBottom:'none' }}>
                        <div className="rec-detail-label">💉 Treatment / Plan</div>
                        <div className="rec-detail-text">{r.treatment || '—'}</div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {!viewLoading && filtered.length > 0 && (
          <div className="viewer-footer">
            Showing {filtered.length} of {records.length} record{records.length !== 1 ? 's' : ''} — click a row to expand
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGE: Dashboard
// ══════════════════════════════════════════════════════════════════════════════
function Dashboard({ toast }) {
  const [billing, setBilling] = useState([]);
  const [appts, setAppts] = useState([]);
  const [stats, setStats] = useState(null);
  const [upcoming, setUpcoming] = useState([]);

  const load = useCallback(async () => {
    try {
      const [b, a, s, u] = await Promise.all([
        axios.get(`${API}/billing-report`),
        axios.get(`${API}/appointments`),
        axios.get(`${API}/stats`),
        axios.get(`${API}/upcoming-appointments`),
      ]);
      setBilling(b.data); setAppts(a.data); setStats(s.data); setUpcoming(u.data);
    } catch { toast('Dashboard load error', 'error'); }
  }, []);

  useEffect(() => { load(); }, []);

  const modeCounts = billing.reduce((acc, b) => { acc[b.mode] = (acc[b.mode]||0)+1; return acc; }, {});
  const pieData = Object.entries(modeCounts).map(([name, value]) => ({ name, value }));
  const PIE_COLORS = ['#0891b2','#7c3aed','#d97706','#059669'];

  const statusCounts = { Scheduled:0, Completed:0, Cancelled:0 };
  appts.forEach(a => { if (statusCounts[a.status] !== undefined) statusCounts[a.status]++; });
  const barData = Object.entries(statusCounts).map(([name, count]) => ({ name, count }));
  const chartData = [...billing].slice(0,12).reverse();
  const revenue = billing.filter(b=>b.status==='Paid').reduce((s,b)=>s+b.amount,0);

  // Days until appointment
  const daysUntil = iso => {
    if (!iso) return null;
    const diff = new Date(iso) - new Date(new Date().toDateString());
    const d = Math.round(diff / 86400000);
    if (d === 0) return 'Today';
    if (d === 1) return 'Tomorrow';
    return `In ${d} days`;
  };

  return (
    <div className="content-col">
      {/* Stat grid */}
      <div className="stat-grid">
        <StatCard label="Total Patients"    value={stats?.total_patients}         icon="👥" color="cyan"   sub="registered" />
        <StatCard label="Scheduled"         value={stats?.scheduled_appointments} icon="📅" color="violet" sub="upcoming" />
        <StatCard label="Revenue Collected" value={stats?.total_revenue}          icon="₹"  color="amber"  prefix="₹" sub="paid bills" />
        <StatCard label="Today's Visits"    value={stats?.today_appointments}     icon="🏥" color="green"  sub="appointments" />
        <StatCard label="Staff Members"     value={stats?.total_staff}            icon="👤" color="cyan"   sub="non-clinical" />
        <StatCard label="Cancellations"     value={stats?.cancelled_appointments} icon="✕"  color="red"    sub="total" />
      </div>

      {/* Upcoming appointments widget */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Upcoming Appointments <span className="card-tag">next 3</span></div>
          <button className="btn btn-ghost" style={{ padding:'4px 10px', fontSize:11 }} onClick={load}>↻</button>
        </div>
        <div className="card-body">
          {upcoming.length === 0
            ? <div className="empty-hint">No upcoming scheduled appointments</div>
            : (
              <div className="upcoming-grid">
                {upcoming.map((u, i) => (
                  <div key={i} className={`upcoming-card upcoming-card-${i}`}>
                    <div className="upcoming-badge-day">{daysUntil(u.date)}</div>
                    <div className="upcoming-date">{fmtDate(u.date)}</div>
                    <div className="upcoming-slot">{u.slot}</div>
                    <div className="upcoming-divider" />
                    <div className="upcoming-patient">
                      <span className="upcoming-label">Patient</span>
                      <span className="upcoming-value">{u.patient}</span>
                    </div>
                    <div className="upcoming-patient">
                      <span className="upcoming-label">Doctor</span>
                      <span className="upcoming-value"> {u.doctor}</span>
                    </div>
                    <div className="upcoming-patient">
                      <span className="upcoming-label">Department</span>
                      <span className="upcoming-value">{u.dept || '—'}</span>
                    </div>
                    <div className="upcoming-patient">
                      <span className="upcoming-label">Appt ID</span>
                      <span className="upcoming-value mono-id">#{u.id}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
        </div>
      </div>

      {/* Charts */}
      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Revenue Trend <span className="card-tag">paid bills</span></div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top:4, right:4, bottom:0, left:-10 }}>
                  <defs>
                    <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0891b2" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#0891b2" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="patient" tick={{ fontSize:10, fill:'#94a3b8', fontFamily:'var(--mono)' }} />
                  <YAxis tick={{ fontSize:10, fill:'#94a3b8', fontFamily:'var(--mono)' }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="amount" stroke="#0891b2" strokeWidth={1.8} fill="url(#cg)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <div className="card-title">Appointment Status <span className="card-tag">breakdown</span></div>
          </div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top:4, right:4, bottom:0, left:-10 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize:10, fill:'#94a3b8', fontFamily:'var(--mono)' }} />
                  <YAxis tick={{ fontSize:10, fill:'#94a3b8', fontFamily:'var(--mono)' }} />
                  <Tooltip contentStyle={{ background:'var(--bg-elevated)', border:'1px solid var(--border-md)', borderRadius:8, fontFamily:'var(--mono)', fontSize:12 }} />
                  <Bar dataKey="count" radius={[4,4,0,0]}>
                    {barData.map((_,i) => <Cell key={i} fill={i===0?'#7c3aed':i===1?'#059669':'#dc2626'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header"><div className="card-title">Payment Methods <span className="card-tag">distribution</span></div></div>
          <div className="card-body">
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={40}>
                    {pieData.map((_,i) => <Cell key={i} fill={PIE_COLORS[i%PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background:'var(--bg-elevated)', border:'1px solid var(--border-md)', borderRadius:8, fontFamily:'var(--mono)', fontSize:12 }} />
                  <Legend wrapperStyle={{ fontSize:11, fontFamily:'var(--mono)' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><div className="card-title">Billing Summary <span className="card-tag">totals</span></div></div>
          <div className="card-body">
            {[
              { label:'Total Bills',   val: billing.length },
              { label:'Paid',          val: billing.filter(b=>b.status==='Paid').length },
              { label:'Pending',       val: billing.filter(b=>b.status==='Pending').length },
              { label:'Refunded',      val: billing.filter(b=>b.status==='Refunded').length },
              { label:'Net Revenue',   val:`₹${revenue.toLocaleString('en-IN')}` },
            ].map(row => (
              <div key={row.label} className="summary-row">
                <span className="summary-label">{row.label}</span>
                <span className="summary-value">{row.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── NAV ──────────────────────────────────────────────────────────────────────
const NAVS = [
  { id:'dashboard',       label:'Overview',        icon:'▦',  group:'Monitor' },
  { id:'patients',        label:'Patients',        icon:'👥', group:'Patients' },
  { id:'register',        label:'Register Patient',icon:'＋', group:'Patients' },
  { id:'appointments',    label:'Appointments',    icon:'◷',  group:'Appointments' },
  { id:'book',            label:'Book Appointment',icon:'📅', group:'Appointments' },
  { id:'prescription',    label:'Prescriptions',   icon:'💊', group:'Clinical' },
  { id:'medical-records', label:'Medical Records', icon:'🗒️', group:'Clinical' },
  { id:'billing',         label:'Billing',         icon:'🧾', group:'Finance' },
  { id:'billing-hist',    label:'Billing History', icon:'◈',  group:'Finance' },
  { id:'doctors',         label:'Doctors',         icon:'🩺', group:'Directory' },
  { id:'staff',           label:'Staff',           icon:'👤', group:'Directory' },
];

const PAGE_INFO = {
  dashboard:        { title:'System',        accent:'Overview',      desc:'Real-time clinic operations dashboard' },
  patients:         { title:'Patient',       accent:'Registry',      desc:'Search patients and view complete appointment history' },
  register:         { title:'Patient',       accent:'Enrollment',    desc:'Register new patients — ID auto-assigned by database' },
  appointments:     { title:'Appointment',   accent:'Log',           desc:'View, search, filter and cancel appointments' },
  book:             { title:'Appointment',   accent:'Scheduler',     desc:'Book appointments — ID auto-assigned by database' },
  prescription:     { title:'Prescription',  accent:'Writer',        desc:'Write one or more medication prescriptions per appointment' },
  'medical-records':{ title:'Medical',       accent:'Records',       desc:'Document symptoms, diagnosis and treatment per visit' },
  billing:          { title:'Billing &',     accent:'Payments',      desc:'Create bills and record payments' },
  'billing-hist':   { title:'Billing',       accent:'History',       desc:'Complete payment history with search and filter' },
  doctors:          { title:'Doctor',        accent:'Directory',     desc:'Manage doctors — add new, search by specialization' },
  staff:          { title:'Staff',        accent:'Directory',    desc:'Non-clinical staff — add and manage members' },
};

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState('dashboard');
  const [open, setOpen] = useState(false);
  const { toasts, add: toast } = useToast();
  const groups = [...new Set(NAVS.map(n => n.group))];
  const info = PAGE_INFO[view];
  const go = v => { setView(v); setOpen(false); };

  return (
    <div className="app-shell">
      <div className={`overlay ${open?'show':''}`} onClick={() => setOpen(false)} />
      <button className="hamburger" onClick={() => setOpen(o => !o)} aria-label="Menu">
        <span /><span /><span />
      </button>

      <aside className={`sidebar ${open?'open':''}`}>
        <div className="sidebar-logo">
          <div className="logo-wrap">
            <div className="logo-cross" />
            <div>
              <div className="logo-name">Sparsh Clinic</div>
              <div className="logo-ver">Multi Specialist Clinic</div>
            </div>
          </div>
        </div>
        <PulseLine />
        <nav className="sidebar-nav">
          {groups.map(g => (
            <div key={g}>
              <div className="nav-group-label">{g}</div>
              {NAVS.filter(n => n.group===g).map(n => (
                <button key={n.id} className={`nav-btn ${view===n.id?'active':''}`} onClick={() => go(n.id)}>
                  <div className="nav-icon">{n.icon}</div>
                  {n.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          {/* <div className="sys-status"><div className="sys-dot" /><span className="sys-label">DB connected</span></div> */}
        </div>
      </aside>

      <div className="main-content">
        <div className="top-bar">
          <div className="breadcrumb">
            <span className="breadcrumb-root">Sparsh Clinic</span>
            <span className="breadcrumb-sep">/</span>
            <span className="breadcrumb-current">{view}</span>
          </div>
          <LiveClock />
        </div>
        <div className="page-body">
          <div className="page-header">
            <div>
              <div className="page-title-lg">{info.title} <span>{info.accent}</span></div>
              <div className="page-desc">{info.desc}</div>
            </div>
          </div>
          {view==='dashboard'    && <Dashboard toast={toast} />}
          {view==='patients'     && <PatientProfiles toast={toast} />}
          {view==='register'     && <RegisterPatient toast={toast} />}
          {view==='appointments' && <AppointmentLog toast={toast} />}
          {view==='book'         && <BookAppointment toast={toast} />}
          {view==='prescription' && <AddPrescription toast={toast} />}
          {view==='medical-records' && <MedicalRecords toast={toast} />}
          {view==='billing'      && <BillingView toast={toast} />}
          {view==='billing-hist' && <BillingHistory toast={toast} />}
          {view==='doctors'      && <DoctorsDirectory toast={toast} />}
          {view==='staff'        && <StaffDirectory toast={toast} />}
        </div>
      </div>
      <ToastContainer toasts={toasts} />
    </div>
  );
}