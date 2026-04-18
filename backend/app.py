"""
ClinicOS v3 – Flask Backend
Oracle + Python  |  REST API
"""
import os
import oracledb
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()
app = Flask(__name__)
CORS(app)

def get_db():
    return oracledb.connect(
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        dsn=os.getenv("DB_DSN")
    )

# ─── LOGIN ─────────────────────────────────────────────────────────────────────
@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT u.Role, u.Username, u.UserID,
                   CASE WHEN u.Role='Doctor' THEN (SELECT Name FROM Doctors WHERE DoctorID=u.RefID)
                        WHEN u.Role='Staff'  THEN (SELECT Name FROM Staff  WHERE StaffID =u.RefID)
                        ELSE 'Administrator' END AS RealName
            FROM Users u
            WHERE u.Username=:1 AND u.PasswordHash=:2
        """, (data['username'], data['password']))
        user = cur.fetchone()
        if user:
            return jsonify({"success": True, "user": {
                "role": user[0], "username": user[1], "userId": user[2], "realName": user[3]
            }}), 200
        return jsonify({"success": False, "error": "Invalid credentials"}), 401
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── PATIENTS ──────────────────────────────────────────────────────────────────
@app.route('/api/register-patient', methods=['POST'])
def register_patient():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT PatientID, Name FROM Patients WHERE Email=:1", (data['email'],))
        dup = cur.fetchone()
        if dup:
            return jsonify({"error": f"Email already in use (ID:{dup[0]}, Name:{dup[1]})"}), 409
        if data.get('phone'):
            cur.execute("SELECT PatientID, Name FROM Patients WHERE Phone=:1", (data['phone'],))
            dup2 = cur.fetchone()
            if dup2:
                return jsonify({"error": f"Phone already in use (ID:{dup2[0]}, Name:{dup2[1]})"}), 409
        cur.execute("SELECT patient_seq.NEXTVAL FROM DUAL")
        new_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO Patients (PatientID, Name, DOB, Gender, Phone, Email)
            VALUES (:1,:2,TO_DATE(:3,'YYYY-MM-DD'),:4,:5,:6)
        """, (new_id, data['name'], data['dob'], data['gender'],
              data.get('phone',''), data['email']))
        conn.commit()
        return jsonify({"message": "Registered!", "patient_id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/patients', methods=['GET'])
def get_patients():
    search = request.args.get('search','').strip(); conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        if search:
            like = f'%{search.upper()}%'
            cur.execute("""
                SELECT PatientID, Name, TO_CHAR(DOB,'YYYY-MM-DD'), Gender, Phone, Email
                FROM Patients
                WHERE UPPER(Name) LIKE :1 OR TO_CHAR(PatientID) LIKE :2
                   OR UPPER(Phone) LIKE :3 OR UPPER(Email) LIKE :4
                ORDER BY PatientID DESC
            """, (like, like, like, like))
        else:
            cur.execute("SELECT PatientID, Name, TO_CHAR(DOB,'YYYY-MM-DD'), Gender, Phone, Email FROM Patients ORDER BY PatientID DESC")
        return jsonify([{"id":r[0],"name":r[1],"dob":r[2],"gender":r[3],"phone":r[4],"email":r[5]} for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/patients/<int:pid>', methods=['GET'])
def get_patient(pid):
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT PatientID,Name,TO_CHAR(DOB,'YYYY-MM-DD'),Gender,Phone,Email FROM Patients WHERE PatientID=:1", (pid,))
        p = cur.fetchone()
        if not p: return jsonify({"error": "Not found"}), 404
        cur.execute("""
            SELECT a.ApptID, d.Name, TO_CHAR(a.ApptDate,'YYYY-MM-DD'),
                   a.TimeSlot, a.Status, a.CancelReason,
                   b.Amount, b.PaymentStatus, b.PaymentMode
            FROM Appointments a
            JOIN Doctors d ON a.DoctorID=d.DoctorID
            LEFT JOIN Billing b ON a.ApptID=b.ApptID
            WHERE a.PatientID=:1
            ORDER BY a.ApptDate DESC
        """, (pid,))
        appts = [{"apptId":r[0],"doctor":r[1],"date":r[2],"slot":r[3],"status":r[4],
                  "cancelReason":r[5],"amount":float(r[6]) if r[6] else None,
                  "payStatus":r[7],"payMode":r[8]} for r in cur.fetchall()]
        return jsonify({"id":p[0],"name":p[1],"dob":p[2],"gender":p[3],"phone":p[4],"email":p[5],"appointments":appts})
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── DOCTORS ───────────────────────────────────────────────────────────────────
@app.route('/api/doctors', methods=['GET'])
def get_doctors():
    search = request.args.get('search','').strip(); conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        if search:
            like = f'%{search.upper()}%'
            cur.execute("""
                SELECT d.DoctorID, d.Name, d.Specialization, dep.DeptName, dep.DeptID
                FROM Doctors d LEFT JOIN Departments dep ON d.DeptID=dep.DeptID
                WHERE UPPER(d.Name) LIKE :1 OR UPPER(d.Specialization) LIKE :2
                ORDER BY d.Name
            """, (like, like))
        else:
            cur.execute("""
                SELECT d.DoctorID, d.Name, d.Specialization, dep.DeptName, dep.DeptID
                FROM Doctors d LEFT JOIN Departments dep ON d.DeptID=dep.DeptID
                ORDER BY d.Name
            """)
        return jsonify([{"id":r[0],"name":r[1],"specialization":r[2],"dept":r[3],"deptId":r[4]} for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/doctors', methods=['POST'])
def add_doctor():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        # Get the max DoctorID and add 1 (or use a sequence if available)
        cur.execute("SELECT NVL(MAX(DoctorID),100)+1 FROM Doctors")
        new_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO Doctors (DoctorID, Name, Specialization, DeptID)
            VALUES (:1,:2,:3,:4)
        """, (new_id, data['name'], data.get('specialization',''), data.get('dept_id') or None))
        conn.commit()
        return jsonify({"message": "Doctor added!", "doctor_id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── DEPARTMENTS ───────────────────────────────────────────────────────────────
@app.route('/api/departments', methods=['GET'])
def get_departments():
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT d.DeptID, d.DeptName, doc.Name AS HeadDoctor
            FROM Departments d LEFT JOIN Doctors doc ON d.HeadDoctorID=doc.DoctorID
            ORDER BY d.DeptName
        """)
        return jsonify([{"id":r[0],"name":r[1],"headDoctor":r[2]} for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── STAFF ─────────────────────────────────────────────────────────────────────
@app.route('/api/staff', methods=['GET'])
def get_staff():
    search = request.args.get('search','').strip(); conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        if search:
            like = f'%{search.upper()}%'
            cur.execute("""
                SELECT s.StaffID, s.Name, s.Role, dep.DeptName,
                       s.Phone, s.Email, TO_CHAR(s.JoinDate,'YYYY-MM-DD')
                FROM Staff s LEFT JOIN Departments dep ON s.DeptID=dep.DeptID
                WHERE UPPER(s.Name) LIKE :1 OR UPPER(s.Role) LIKE :2 OR UPPER(dep.DeptName) LIKE :3
                ORDER BY s.Name
            """, (like, like, like))
        else:
            cur.execute("""
                SELECT s.StaffID, s.Name, s.Role, dep.DeptName,
                       s.Phone, s.Email, TO_CHAR(s.JoinDate,'YYYY-MM-DD')
                FROM Staff s LEFT JOIN Departments dep ON s.DeptID=dep.DeptID
                ORDER BY s.Name
            """)
        return jsonify([{"id":r[0],"name":r[1],"role":r[2],"dept":r[3],"phone":r[4],"email":r[5],"joinDate":r[6]} for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/staff', methods=['POST'])
def add_staff():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT staff_seq.NEXTVAL FROM DUAL")
        new_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO Staff (StaffID, Name, Role, DeptID, Phone, Email, JoinDate)
            VALUES (:1,:2,:3,:4,:5,:6,SYSDATE)
        """, (new_id, data['name'], data['role'], data.get('dept_id') or None,
              data.get('phone',''), data.get('email','')))
        conn.commit()
        return jsonify({"message": "Staff added!", "staff_id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── APPOINTMENTS ──────────────────────────────────────────────────────────────
@app.route('/api/book-appointment', methods=['POST'])
def book_appointment():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT appt_seq.NEXTVAL FROM DUAL")
        new_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO Appointments (ApptID, PatientID, DoctorID, ApptDate, TimeSlot)
            VALUES (:1,:2,:3,TO_DATE(:4,'YYYY-MM-DD'),:5)
        """, (new_id, data['patient_id'], data['doctor_id'], data['date'], data['slot']))
        conn.commit()
        return jsonify({"message": "Booked!", "appt_id": new_id}), 201
    except oracledb.DatabaseError as e:
        err, = e.args
        return jsonify({"error": err.message}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/cancel-appointment', methods=['PUT'])
def cancel_appointment():
    """
    Cancel a Scheduled appointment.
    - Cannot cancel Completed or already-Cancelled appointments.
    - Stores cancellation reason.
    - Oracle trigger (refund_on_cancellation) auto-refunds if already Paid.
    """
    data = request.json
    appt_id = data.get('appt_id')
    reason  = data.get('reason', 'Cancelled by staff').strip() or 'Cancelled by staff'
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT Status FROM Appointments WHERE ApptID=:1", (appt_id,))
        row = cur.fetchone()
        if not row:
            return jsonify({"error": f"Appointment #{appt_id} not found"}), 404
        if row[0] == 'Cancelled':
            return jsonify({"error": "Appointment is already cancelled"}), 400
        if row[0] == 'Completed':
            return jsonify({"error": "Cannot cancel a completed appointment"}), 400

        cur.execute("""
            UPDATE Appointments
            SET Status='Cancelled', CancelReason=:1
            WHERE ApptID=:2
        """, (reason, appt_id))
        conn.commit()

        # Check if Oracle trigger fired a refund
        cur.execute("SELECT PaymentStatus FROM Billing WHERE ApptID=:1", (appt_id,))
        bill = cur.fetchone()
        msg = f"Appointment #{appt_id} cancelled."
        if bill and bill[0] == 'Refunded':
            msg += " Payment was auto-refunded via Oracle trigger."

        return jsonify({"message": msg}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/appointments', methods=['GET'])
def get_appointments():
    search = request.args.get('search','').strip()
    status = request.args.get('status','').strip()
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        conditions, params = [], {}
        if search:
            conditions.append("(UPPER(p.Name) LIKE :srch OR UPPER(d.Name) LIKE :srch2 OR TO_CHAR(a.ApptID) LIKE :srch3)")
            like = f'%{search.upper()}%'
            params.update({'srch': like, 'srch2': like, 'srch3': like})
        if status:
            conditions.append("a.Status=:status")
            params['status'] = status
        where = ("WHERE " + " AND ".join(conditions)) if conditions else ""
        cur.execute(f"""
            SELECT a.ApptID, p.Name, d.Name, TO_CHAR(a.ApptDate,'YYYY-MM-DD'),
                   a.TimeSlot, a.Status, a.CancelReason,
                   b.Amount, b.PaymentStatus, b.PaymentMode,
                   p.PatientID, d.DoctorID
            FROM Appointments a
            JOIN Patients p ON a.PatientID=p.PatientID
            JOIN Doctors d ON a.DoctorID=d.DoctorID
            LEFT JOIN Billing b ON a.ApptID=b.ApptID
            {where}
            ORDER BY a.ApptDate DESC
        """, params)
        return jsonify([{
            "id":r[0],"patient":r[1],"doctor":r[2],"date":r[3],
            "slot":r[4],"status":r[5],"cancelReason":r[6],
            "amount":float(r[7]) if r[7] else None,
            "payStatus":r[8],"payMode":r[9],
            "patientId":r[10],"doctorId":r[11]
        } for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/upcoming-appointments', methods=['GET'])
def upcoming_appointments():
    """Top 3 upcoming Scheduled appointments on or after today, ordered by date."""
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT a.ApptID, p.Name, d.Name, dep.DeptName,
                   TO_CHAR(a.ApptDate,'YYYY-MM-DD'), a.TimeSlot
            FROM Appointments a
            JOIN Patients p    ON a.PatientID=p.PatientID
            JOIN Doctors d     ON a.DoctorID =d.DoctorID
            LEFT JOIN Departments dep ON d.DeptID=dep.DeptID
            WHERE a.Status='Scheduled'
              AND a.ApptDate >= TRUNC(SYSDATE)
            ORDER BY a.ApptDate ASC, a.TimeSlot ASC
            FETCH FIRST 3 ROWS ONLY
        """)
        return jsonify([{
            "id":r[0],"patient":r[1],"doctor":r[2],"dept":r[3],
            "date":r[4],"slot":r[5]
        } for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

def _appt_select_rows(cur):
    """Helper: build rich appointment select items with structured fields."""
    rows = cur.fetchall()
    return [{
        "id": r[0],
        "patientName": r[1],
        "patientId": r[2],
        "doctorName": r[3],
        "date": r[4],
        "slot": r[5],
        # kept for backward-compat search
        "label": f"#{r[0]} {r[1]} → Dr.{r[3]} {r[4]} {r[5]}"
    } for r in rows]

@app.route('/api/appointments-for-prescription', methods=['GET'])
def appts_for_prescription():
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT a.ApptID, p.Name, p.PatientID, d.Name,
                   TO_CHAR(a.ApptDate,'YYYY-MM-DD'), a.TimeSlot
            FROM Appointments a
            JOIN Patients p ON a.PatientID=p.PatientID
            JOIN Doctors  d ON a.DoctorID =d.DoctorID
            WHERE a.Status IN ('Scheduled','Completed')
            ORDER BY a.ApptDate DESC
        """)
        return jsonify(_appt_select_rows(cur))
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/appointments-for-billing', methods=['GET'])
def appts_for_billing():
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT a.ApptID, p.Name, p.PatientID, d.Name,
                   TO_CHAR(a.ApptDate,'YYYY-MM-DD'), a.TimeSlot
            FROM Appointments a
            JOIN Patients p ON a.PatientID=p.PatientID
            JOIN Doctors  d ON a.DoctorID =d.DoctorID
            WHERE a.Status != 'Cancelled'
              AND a.ApptID NOT IN (SELECT ApptID FROM Billing)
            ORDER BY a.ApptDate DESC
        """)
        return jsonify(_appt_select_rows(cur))
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── PRESCRIPTIONS — GET ALL ───────────────────────────────────────────────────
@app.route('/api/prescriptions', methods=['GET'])
def get_all_prescriptions():
    """Return every prescription across all patients, ordered by date desc."""
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT pr.PrescID, pr.ApptID,
                   p.Name  AS PatientName, p.PatientID,
                   d.Name  AS DoctorName,  d.DoctorID,
                   TO_CHAR(a.ApptDate,'YYYY-MM-DD') AS ApptDate,
                   pr.Medication, pr.Dosage, pr.Frequency, pr.Duration
            FROM   Prescriptions pr
            JOIN   Appointments  a  ON pr.ApptID  = a.ApptID
            JOIN   Patients      p  ON a.PatientID = p.PatientID
            JOIN   Doctors       d  ON a.DoctorID  = d.DoctorID
            ORDER  BY a.ApptDate DESC, pr.PrescID DESC
        """)
        return jsonify([{
            "prescId":     r[0],
            "apptId":      r[1],
            "patientName": r[2],
            "patientId":   r[3],
            "doctorName":  r[4],
            "doctorId":    r[5],
            "apptDate":    r[6],
            "medication":  r[7],
            "dosage":      r[8],
            "frequency":   r[9],
            "duration":    r[10]
        } for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── MEDICAL RECORDS — GET ALL ─────────────────────────────────────────────────
@app.route('/api/medical-records', methods=['GET'])
def get_all_medical_records():
    """Return every medical record across all patients, ordered by date desc."""
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT mr.RecordID, mr.ApptID,
                   p.Name  AS PatientName, p.PatientID,
                   d.Name  AS DoctorName,  d.DoctorID,
                   TO_CHAR(a.ApptDate,'YYYY-MM-DD') AS ApptDate,
                   mr.Symptoms, mr.Diagnosis, mr.Treatment
            FROM   Medical_Records mr
            JOIN   Appointments    a  ON mr.ApptID   = a.ApptID
            JOIN   Patients        p  ON a.PatientID  = p.PatientID
            JOIN   Doctors         d  ON a.DoctorID   = d.DoctorID
            ORDER  BY a.ApptDate DESC, mr.RecordID DESC
        """)
        rows = cur.fetchall()
        result = []
        for r in rows:
            # CLOB columns must be read before cursor is reused
            symptoms  = r[7].read()  if r[7]  and hasattr(r[7],  'read') else (r[7]  or '')
            diagnosis = r[8].read()  if r[8]  and hasattr(r[8],  'read') else (r[8]  or '')
            treatment = r[9].read()  if r[9]  and hasattr(r[9],  'read') else (r[9]  or '')
            result.append({
                "recordId":    r[0],
                "apptId":      r[1],
                "patientName": r[2],
                "patientId":   r[3],
                "doctorName":  r[4],
                "doctorId":    r[5],
                "apptDate":    r[6],
                "symptoms":    symptoms,
                "diagnosis":   diagnosis,
                "treatment":   treatment
            })
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── PRESCRIPTIONS — POST ──────────────────────────────────────────────────────
@app.route('/api/add-prescription', methods=['POST'])
def add_prescription():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT presc_seq.NEXTVAL FROM DUAL")
        new_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO Prescriptions (PrescID, ApptID, Medication, Dosage, Frequency, Duration)
            VALUES (:1,:2,:3,:4,:5,:6)
        """, (new_id, data['appt_id'], data['medication'],
              data['dosage'], data['frequency'], data['duration']))
        conn.commit()
        return jsonify({"message": "Prescription saved!", "presc_id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── MEDICAL RECORDS ───────────────────────────────────────────────────────────
@app.route('/api/add-record', methods=['POST'])
def add_record():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT record_seq.NEXTVAL FROM DUAL")
        new_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO Medical_Records (RecordID, ApptID, Symptoms, Diagnosis, Treatment)
            VALUES (:1,:2,:3,:4,:5)
        """, (new_id, data['appt_id'], data['symptoms'], data['diagnosis'], data['treatment']))
        conn.commit()
        return jsonify({"message": "Record saved!", "record_id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── BILLING ───────────────────────────────────────────────────────────────────
@app.route('/api/add-bill', methods=['POST'])
def add_bill():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT bill_seq.NEXTVAL FROM DUAL")
        new_id = cur.fetchone()[0]
        cur.execute("""
            INSERT INTO Billing (BillID, ApptID, Amount, PaymentMode, PaymentStatus)
            VALUES (:1,:2,:3,:4,'Pending')
        """, (new_id, data['appt_id'], data['amount'], data['payment_mode']))
        conn.commit()
        return jsonify({"message": "Bill created!", "bill_id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/pay-bill', methods=['PUT'])
def pay_bill():
    data = request.json; conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT PaymentStatus FROM Billing WHERE BillID=:1", (data['bill_id'],))
        row = cur.fetchone()
        if not row: return jsonify({"error": "Bill not found"}), 404
        if row[0] == 'Paid': return jsonify({"error": "Already Paid"}), 400
        cur.execute("UPDATE Billing SET PaymentStatus='Paid' WHERE BillID=:1", (data['bill_id'],))
        conn.commit()
        return jsonify({"message": "Marked Paid. Oracle trigger auto-completed the appointment."}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/pending-bills', methods=['GET'])
def pending_bills():
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("""
            SELECT b.BillID, p.Name, b.Amount, b.PaymentMode,
                   TO_CHAR(a.ApptDate,'YYYY-MM-DD')
            FROM Billing b
            JOIN Appointments a ON b.ApptID=a.ApptID
            JOIN Patients    p ON a.PatientID=p.PatientID
            WHERE b.PaymentStatus='Pending'
            ORDER BY b.BillID DESC
        """)
        return jsonify([{
            "id": r[0],
            "label": f"Bill #{r[0]} — {r[1]}, ₹{float(r[2]):,.2f} ({r[3]}) on {r[4]}"
        } for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

@app.route('/api/billing-report', methods=['GET'])
def billing_report():
    search     = request.args.get('search','').strip()
    pay_status = request.args.get('pay_status','').strip()
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        conditions, params = [], {}
        if search:
            conditions.append("UPPER(p.Name) LIKE :srch")
            params['srch'] = f'%{search.upper()}%'
        if pay_status:
            conditions.append("b.PaymentStatus=:ps")
            params['ps'] = pay_status
        where = ("WHERE " + " AND ".join(conditions)) if conditions else ""
        cur.execute(f"""
            SELECT b.BillID, p.PatientID, p.Name,
                   b.Amount, b.PaymentMode, b.PaymentStatus,
                   TO_CHAR(a.ApptDate,'YYYY-MM-DD'),
                   d.Name, d.DoctorID, a.TimeSlot, a.Status, a.ApptID
            FROM Billing b
            JOIN Appointments a ON b.ApptID=a.ApptID
            JOIN Patients    p ON a.PatientID=p.PatientID
            JOIN Doctors     d ON a.DoctorID =d.DoctorID
            {where}
            ORDER BY a.ApptDate DESC
        """, params)
        return jsonify([{
            "billId":r[0],"patientId":r[1],"patient":r[2],
            "amount":float(r[3]),"mode":r[4],"status":r[5],
            "date":r[6],"doctor":r[7],"doctorId":r[8],
            "slot":r[9],"apptStatus":r[10],"apptId":r[11]
        } for r in cur.fetchall()])
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

# ─── STATS ─────────────────────────────────────────────────────────────────────
@app.route('/api/stats', methods=['GET'])
def get_stats():
    conn = None
    try:
        conn = get_db(); cur = conn.cursor()
        cur.execute("SELECT COUNT(*) FROM Patients")
        total_patients = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM Appointments WHERE Status='Scheduled'")
        scheduled = cur.fetchone()[0]
        cur.execute("SELECT NVL(SUM(Amount),0) FROM Billing WHERE PaymentStatus='Paid'")
        revenue = float(cur.fetchone()[0])
        cur.execute("SELECT COUNT(*) FROM Appointments WHERE ApptDate=TRUNC(SYSDATE)")
        today = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM Staff")
        total_staff = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM Appointments WHERE Status='Cancelled'")
        cancelled = cur.fetchone()[0]
        return jsonify({
            "total_patients": total_patients,
            "scheduled_appointments": scheduled,
            "total_revenue": revenue,
            "today_appointments": today,
            "total_staff": total_staff,
            "cancelled_appointments": cancelled
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if conn: conn.close()

if __name__ == '__main__':
    app.run(debug=True, port=int(os.getenv("PORT", 5000)))