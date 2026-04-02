import os
import oracledb
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

def get_db_connection():
    return oracledb.connect(
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        dsn=os.getenv("DB_DSN")
    )

# ─── PATIENTS ──────────────────────────────────────────────────────────────────

@app.route('/api/register-patient', methods=['POST'])
def register_patient():
    data = request.json
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO Patients (PatientID, Name, DOB, Gender, Phone, Email)
               VALUES (:1, :2, TO_DATE(:3, 'YYYY-MM-DD'), :4, :5, :6)""",
            (data['id'], data['name'], data['dob'], data['gender'], data['phone'], data['email'])
        )
        conn.commit()
        return jsonify({"message": "Patient registered successfully!"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

@app.route('/api/patients', methods=['GET'])
def get_patients():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT PatientID, Name, TO_CHAR(DOB,'YYYY-MM-DD'), Gender, Phone, Email FROM Patients ORDER BY PatientID DESC")
        rows = cursor.fetchall()
        patients = [{"id": r[0], "name": r[1], "dob": r[2], "gender": r[3], "phone": r[4], "email": r[5]} for r in rows]
        return jsonify(patients), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

# ─── DOCTORS ───────────────────────────────────────────────────────────────────

@app.route('/api/doctors', methods=['GET'])
def get_doctors():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT DoctorID, Name, Specialization FROM Doctors ORDER BY Name")
        rows = cursor.fetchall()
        return jsonify([{"id": r[0], "name": r[1], "specialization": r[2]} for r in rows]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

# ─── APPOINTMENTS ──────────────────────────────────────────────────────────────

@app.route('/api/book-appointment', methods=['POST'])
def book_appointment():
    data = request.json
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO Appointments (ApptID, PatientID, DoctorID, ApptDate, TimeSlot)
               VALUES (:1, :2, :3, TO_DATE(:4, 'YYYY-MM-DD'), :5)""",
            (data['appt_id'], data['patient_id'], data['doctor_id'], data['date'], data['slot'])
        )
        conn.commit()
        return jsonify({"message": "Appointment booked!"}), 201
    except oracledb.DatabaseError as e:
        error_obj, = e.args
        return jsonify({"error": error_obj.message}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

@app.route('/api/appointments', methods=['GET'])
def get_appointments():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT a.ApptID, p.Name, d.Name, TO_CHAR(a.ApptDate,'YYYY-MM-DD'), a.TimeSlot, a.Status
            FROM Appointments a
            JOIN Patients p ON a.PatientID = p.PatientID
            JOIN Doctors d ON a.DoctorID = d.DoctorID
            ORDER BY a.ApptDate DESC
        """)
        rows = cursor.fetchall()
        return jsonify([{"id": r[0], "patient": r[1], "doctor": r[2], "date": r[3], "slot": r[4], "status": r[5]} for r in rows]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

# ─── PRESCRIPTIONS ─────────────────────────────────────────────────────────────

@app.route('/api/add-prescription', methods=['POST'])
def add_prescription():
    data = request.json
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO Prescriptions (PrescID, ApptID, Medication, Dosage, Frequency, Duration)
               VALUES (:1, :2, :3, :4, :5, :6)""",
            (data['presc_id'], data['appt_id'], data['medication'], data['dosage'], data['frequency'], data['duration'])
        )
        conn.commit()
        return jsonify({"message": "Prescription added!"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

# ─── MEDICAL RECORDS ───────────────────────────────────────────────────────────

@app.route('/api/add-record', methods=['POST'])
def add_record():
    data = request.json
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO Medical_Records (RecordID, ApptID, Symptoms, Diagnosis, Treatment)
               VALUES (:1, :2, :3, :4, :5)""",
            (data['record_id'], data['appt_id'], data['symptoms'], data['diagnosis'], data['treatment'])
        )
        conn.commit()
        return jsonify({"message": "Medical record saved!"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

# ─── BILLING ───────────────────────────────────────────────────────────────────

@app.route('/api/add-bill', methods=['POST'])
def add_bill():
    data = request.json
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """INSERT INTO Billing (BillID, ApptID, Amount, PaymentMode, PaymentStatus)
               VALUES (:1, :2, :3, :4, :5)""",
            (data['bill_id'], data['appt_id'], data['amount'], data['payment_mode'], data.get('status', 'Pending'))
        )
        conn.commit()
        return jsonify({"message": "Bill created!"}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

@app.route('/api/pay-bill', methods=['PUT'])
def pay_bill():
    data = request.json
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "UPDATE Billing SET PaymentStatus = 'Paid' WHERE BillID = :1",
            (data['bill_id'],)
        )
        conn.commit()
        return jsonify({"message": "Payment marked as Paid. Appointment status updated automatically via trigger."}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

@app.route('/api/billing-report', methods=['GET'])
def billing_report():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT p.Name, b.Amount, b.PaymentMode, b.PaymentStatus, TO_CHAR(a.ApptDate,'YYYY-MM-DD')
            FROM Billing b
            JOIN Appointments a ON b.ApptID = a.ApptID
            JOIN Patients p ON a.PatientID = p.PatientID
            ORDER BY a.ApptDate DESC
        """)
        rows = cursor.fetchall()
        return jsonify([{"patient": r[0], "amount": float(r[1]), "mode": r[2], "status": r[3], "date": r[4]} for r in rows]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

@app.route('/api/stats', methods=['GET'])
def get_stats():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM Patients")
        total_patients = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM Appointments WHERE Status = 'Scheduled'")
        scheduled = cursor.fetchone()[0]
        cursor.execute("SELECT NVL(SUM(Amount),0) FROM Billing WHERE PaymentStatus = 'Paid'")
        revenue = float(cursor.fetchone()[0])
        cursor.execute("SELECT COUNT(*) FROM Appointments WHERE ApptDate = TRUNC(SYSDATE)")
        today_appts = cursor.fetchone()[0]
        return jsonify({
            "total_patients": total_patients,
            "scheduled_appointments": scheduled,
            "total_revenue": revenue,
            "today_appointments": today_appts
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400
    finally:
        if 'conn' in locals(): conn.close()

if __name__ == '__main__':
    app.run(debug=True, port=int(os.getenv("PORT", 5000)))