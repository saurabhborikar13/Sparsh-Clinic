
-- ── DROP ORDER (children first) ──────────────────────────────
BEGIN
  FOR t IN (
    SELECT table_name FROM user_tables
    WHERE table_name IN (
      'USERS','BILLING','PRESCRIPTIONS','MEDICAL_RECORDS',
      'APPOINTMENTS','STAFF','PATIENTS','DOCTORS','DEPARTMENTS'
    )
  ) LOOP
    EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS';
  END LOOP;
END;
/

-- ── SEQUENCES ────────────────────────────────────────────────
DROP SEQUENCE patient_seq;
DROP SEQUENCE appt_seq;
DROP SEQUENCE presc_seq;
DROP SEQUENCE bill_seq;
DROP SEQUENCE record_seq;
DROP SEQUENCE staff_seq;












---------------------------------------------------------------------------------
---------------------------------------------------------------------------------

CREATE SEQUENCE patient_seq START WITH 1001 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE appt_seq   START WITH 5001 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE presc_seq  START WITH 3001 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE bill_seq   START WITH 7001 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE record_seq START WITH 2001 INCREMENT BY 1 NOCACHE NOCYCLE;
CREATE SEQUENCE staff_seq  START WITH 9001 INCREMENT BY 1 NOCACHE NOCYCLE;





-- ── 1. DEPARTMENTS ───────────────────────────────────────────
CREATE TABLE Departments (
    DeptID       INT PRIMARY KEY,
    DeptName     VARCHAR2(100) NOT NULL,
    HeadDoctorID INT                        -- FK added after Doctors
);


-- ── 2. DOCTORS ───────────────────────────────────────────────
CREATE TABLE Doctors (
    DoctorID       INT PRIMARY KEY,
    Name           VARCHAR2(100) NOT NULL,
    Specialization VARCHAR2(100),
    DeptID         INT,
    CONSTRAINT fk_doctor_dept FOREIGN KEY (DeptID) REFERENCES Departments(DeptID)
);

ALTER TABLE Departments
  ADD CONSTRAINT fk_dept_head FOREIGN KEY (HeadDoctorID) REFERENCES Doctors(DoctorID);

ALTER TABLE Doctors
  MODIFY DeptID INT NOT NULL;


-- ── 3. PATIENTS ──────────────────────────────────────────────
CREATE TABLE Patients (
    PatientID INT PRIMARY KEY,
    Name      VARCHAR2(100) NOT NULL,
    DOB       DATE,
    Gender    VARCHAR2(10),
    Phone     VARCHAR2(15),
    Email     VARCHAR2(100) UNIQUE
);

ALTER TABLE Patients
ADD CONSTRAINT uq_patients_identity 
UNIQUE (Name, DOB, Phone);


-- ── 4. APPOINTMENTS ──────────────────────────────────────────
CREATE TABLE Appointments (
    ApptID    INT PRIMARY KEY,
    PatientID INT NOT NULL,
    DoctorID  INT NOT NULL,
    ApptDate  DATE NOT NULL,
    TimeSlot  VARCHAR2(20) NOT NULL,
    Status    VARCHAR2(20) DEFAULT 'Scheduled'
              CONSTRAINT chk_appt_status CHECK (Status IN ('Scheduled','Completed','Cancelled')),
    CancelReason VARCHAR2(255),               -- NEW: reason for cancellation
    CONSTRAINT fk_appt_patient FOREIGN KEY (PatientID) REFERENCES Patients(PatientID),
    CONSTRAINT fk_appt_doctor  FOREIGN KEY (DoctorID)  REFERENCES Doctors(DoctorID)
);

-- ── 5. MEDICAL RECORDS ───────────────────────────────────────
CREATE TABLE Medical_Records (
    RecordID  INT PRIMARY KEY,
    ApptID    INT UNIQUE,
    Symptoms  CLOB,
    Diagnosis CLOB,
    Treatment CLOB,
    CONSTRAINT fk_rec_appt FOREIGN KEY (ApptID) REFERENCES Appointments(ApptID)
);

-- ── 6. PRESCRIPTIONS ─────────────────────────────────────────
CREATE TABLE Prescriptions (
    PrescID   INT PRIMARY KEY,
    ApptID    INT,
    Medication VARCHAR2(255) NOT NULL,
    Dosage    VARCHAR2(50),
    Frequency VARCHAR2(50),
    Duration  VARCHAR2(50),
    CONSTRAINT fk_presc_appt FOREIGN KEY (ApptID) REFERENCES Appointments(ApptID)
);

-- ── 7. BILLING ───────────────────────────────────────────────
CREATE TABLE Billing (
    BillID        INT PRIMARY KEY,
    ApptID        INT UNIQUE,
    Amount        NUMBER(10,2) NOT NULL,
    PaymentMode   VARCHAR2(20)
                  CONSTRAINT chk_pay_mode CHECK (PaymentMode IN ('Cash','Card','UPI')),
    PaymentStatus VARCHAR2(20) DEFAULT 'Pending'
                  CONSTRAINT chk_pay_status CHECK (PaymentStatus IN ('Pending','Paid','Refunded')),
    CONSTRAINT fk_bill_appt FOREIGN KEY (ApptID) REFERENCES Appointments(ApptID)
);

-- ── 8. STAFF (non-clinical) ───────────────────────────────────
CREATE TABLE Staff (
    StaffID INT PRIMARY KEY,
    Name    VARCHAR2(100) NOT NULL,
    Role    VARCHAR2(50)
            CONSTRAINT chk_staff_role CHECK (Role IN (
              'Receptionist','Nurse','Lab Technician','Pharmacist',
              'Billing Executive','Ward Boy','Administrator'
            )),
    DeptID  INT,
    Phone   VARCHAR2(15),
    Email   VARCHAR2(100),
    JoinDate DATE DEFAULT SYSDATE,
    CONSTRAINT fk_staff_dept FOREIGN KEY (DeptID) REFERENCES Departments(DeptID)
);

ALTER TABLE Staff ADD CONSTRAINT uk_staff_email UNIQUE (Email);

ALTER TABLE Staff ADD CONSTRAINT uk_staff_phone UNIQUE (Phone);

-- ── 9. USERS ──────────────────────────────────────────────────
CREATE TABLE Users (
    UserID       INT PRIMARY KEY,
    Username     VARCHAR2(50) UNIQUE NOT NULL,
    PasswordHash VARCHAR2(255) NOT NULL,
    Role         VARCHAR2(20) CHECK (Role IN ('Doctor','Staff','Admin')),
    RefID        INT
);





-- ── TRIGGERS ─────────────────────────────────────────────────

-- T1: Prevent double-booking
CREATE OR REPLACE TRIGGER prevent_double_booking
BEFORE INSERT ON Appointments
FOR EACH ROW
DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM Appointments
    WHERE DoctorID = :NEW.DoctorID
      AND ApptDate = :NEW.ApptDate
      AND TimeSlot = :NEW.TimeSlot
      AND Status  != 'Cancelled';          -- allow rebooking a cancelled slot

    IF v_count > 0 THEN
        RAISE_APPLICATION_ERROR(-20001,
            'Doctor is already booked for this date and time slot.');
    END IF;
END;
/

-- T2: Payment → auto-complete appointment
CREATE OR REPLACE TRIGGER update_appt_on_payment
AFTER UPDATE OF PaymentStatus ON Billing
FOR EACH ROW
WHEN (NEW.PaymentStatus = 'Paid')
BEGIN
    UPDATE Appointments
    SET Status = 'Completed'
    WHERE ApptID = :NEW.ApptID
      AND Status = 'Scheduled';
END;
/

-- T3: Cancellation → auto-refund if already billed and paid
CREATE OR REPLACE TRIGGER refund_on_cancellation
AFTER UPDATE OF Status ON Appointments
FOR EACH ROW
WHEN (NEW.Status = 'Cancelled')
BEGIN
    UPDATE Billing
    SET PaymentStatus = 'Refunded'
    WHERE ApptID = :NEW.ApptID
      AND PaymentStatus = 'Paid';
END;
/



CREATE OR REPLACE TRIGGER chk_head_doctor_dept
BEFORE INSERT OR UPDATE OF HeadDoctorID ON Departments
FOR EACH ROW
DECLARE
    v_doctor_dept INT;
BEGIN
    -- NULL head is allowed (department has no head yet)
    IF :NEW.HeadDoctorID IS NULL THEN
        RETURN;
    END IF;
 
    SELECT DeptID
    INTO   v_doctor_dept
    FROM   Doctors
    WHERE  DoctorID = :NEW.HeadDoctorID;
 
    IF v_doctor_dept != :NEW.DeptID THEN
        RAISE_APPLICATION_ERROR(-20002,
            'Head doctor (ID=' || :NEW.HeadDoctorID || ') belongs to dept ' ||
            v_doctor_dept || ', not to this dept (' || :NEW.DeptID || '). ' ||
            'A department head must be a member of that department.');
    END IF;
 
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        RAISE_APPLICATION_ERROR(-20003,
            'Doctor ID ' || :NEW.HeadDoctorID || ' does not exist in Doctors table.');
END;
/


-- ── SAMPLE DATA ──────────────────────────────────────────────

-- Departments
INSERT INTO Departments VALUES (1, 'Cardiology', NULL);
INSERT INTO Departments VALUES (2, 'Neurology', NULL);
INSERT INTO Departments VALUES (3, 'Orthopaedics', NULL);
INSERT INTO Departments VALUES (4, 'General Medicine', NULL);
INSERT INTO Departments VALUES (5, 'Administration', NULL);

-- Doctors
INSERT INTO Doctors VALUES (101, 'Dr. Priya Mehta',   'Cardiologist',     1);
INSERT INTO Doctors VALUES (102, 'Dr. Arjun Sharma',  'Neurologist',      2);
INSERT INTO Doctors VALUES (103, 'Dr. Sunita Rao',    'Orthopaedist',     3);
INSERT INTO Doctors VALUES (104, 'Dr. Karan Patel',   'General Physician',4);
INSERT INTO Doctors VALUES (105, 'Dr. Neha Kulkarni', 'Cardiologist',     1);

-- Set head doctors
UPDATE Departments SET HeadDoctorID = 101 WHERE DeptID = 1;
UPDATE Departments SET HeadDoctorID = 102 WHERE DeptID = 2;
UPDATE Departments SET HeadDoctorID = 103 WHERE DeptID = 3;
UPDATE Departments SET HeadDoctorID = 104 WHERE DeptID = 4;

-- Staff
INSERT INTO Staff VALUES (staff_seq.NEXTVAL, 'Ritu Desai',     'Receptionist',     1, '9876543210', 'ritu@clinic.in',  SYSDATE);
INSERT INTO Staff VALUES (staff_seq.NEXTVAL, 'Manoj Kumar',    'Billing Executive',5, '9876543211', 'manoj@clinic.in', SYSDATE);
INSERT INTO Staff VALUES (staff_seq.NEXTVAL, 'Anjali Singh',   'Nurse',            4, '9876543212', 'anjali@clinic.in',SYSDATE);
INSERT INTO Staff VALUES (staff_seq.NEXTVAL, 'Rahul Verma',    'Lab Technician',   2, '9876543213', 'rahul@clinic.in', SYSDATE);
INSERT INTO Staff VALUES (staff_seq.NEXTVAL, 'Pooja Nair',     'Pharmacist',       3, '9876543214', 'pooja@clinic.in', SYSDATE);

COMMIT;
