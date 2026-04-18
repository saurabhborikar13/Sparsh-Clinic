 -- 1. DEPARTMENTS TABLE
CREATE TABLE Departments (
    DeptID INT PRIMARY KEY,
    DeptName VARCHAR2(100) NOT NULL,
    HeadDoctorID INT -- Will be linked after Doctors table is created
);


-- 2. DOCTORS TABLE
CREATE TABLE Doctors (
    DoctorID INT PRIMARY KEY,
    Name VARCHAR2(100) NOT NULL,
    Specialization VARCHAR2(100),
    DeptID INT,
    CONSTRAINT fk_dept FOREIGN KEY (DeptID) REFERENCES Departments(DeptID)
);


-- Add the Foreign Key to Departments for the Head Doctor
ALTER TABLE Departments ADD CONSTRAINT fk_head_doc 
FOREIGN KEY (HeadDoctorID) REFERENCES Doctors(DoctorID);


-- 3. PATIENTS TABLE
CREATE TABLE Patients (
    PatientID INT PRIMARY KEY,
    Name VARCHAR2(100) NOT NULL,
    DOB DATE,
    Gender VARCHAR2(10),
    Phone VARCHAR2(15),
    Email VARCHAR2(100) UNIQUE
);



-- 4. APPOINTMENTS TABLE
CREATE TABLE Appointments (
    ApptID INT PRIMARY KEY,
    PatientID INT NOT NULL,
    DoctorID INT NOT NULL,
    ApptDate DATE NOT NULL,
    TimeSlot VARCHAR2(20) NOT NULL, -- e.g., '10:00-10:30'
    Status VARCHAR2(20) DEFAULT 'Scheduled',
    CONSTRAINT fk_patient FOREIGN KEY (PatientID) REFERENCES Patients(PatientID),
    CONSTRAINT fk_doc_appt FOREIGN KEY (DoctorID) REFERENCES Doctors(DoctorID)
);



-- 5. MEDICAL RECORDS
CREATE TABLE Medical_Records (
    RecordID INT PRIMARY KEY,
    ApptID INT UNIQUE,
    Symptoms CLOB,
    Diagnosis CLOB,
    Treatment CLOB,
    CONSTRAINT fk_appt_rec FOREIGN KEY (ApptID) REFERENCES Appointments(ApptID)
);


-- 6. PRESCRIPTIONS
CREATE TABLE Prescriptions (
    PrescID INT PRIMARY KEY,
    ApptID INT,
    Medication VARCHAR2(255) NOT NULL,
    Dosage VARCHAR2(50),
    Frequency VARCHAR2(50),
    Duration VARCHAR2(50),
    CONSTRAINT fk_appt_presc FOREIGN KEY (ApptID) REFERENCES Appointments(ApptID)
);


-- 7. BILLING
CREATE TABLE Billing (
    BillID INT PRIMARY KEY,
    ApptID INT UNIQUE,
    Amount NUMBER(10, 2) NOT NULL,
    PaymentMode VARCHAR2(20), -- 'Cash', 'Card', 'UPI'
    PaymentStatus VARCHAR2(20) DEFAULT 'Pending',
    CONSTRAINT fk_appt_bill FOREIGN KEY (ApptID) REFERENCES Appointments(ApptID)
);


-- 8. NON-CLINICAL STAFF
CREATE TABLE Staff (
    StaffID INT PRIMARY KEY,
    Name VARCHAR2(100) NOT NULL,
    Role VARCHAR2(50),
    DeptID INT,
    CONSTRAINT fk_staff_dept FOREIGN KEY (DeptID) REFERENCES Departments(DeptID)
);


-- 9. USERS TABLE FOR AUTHENTICATION
CREATE TABLE Users (
    UserID INT PRIMARY KEY,
    Username VARCHAR2(50) UNIQUE NOT NULL,
    PasswordHash VARCHAR2(255) NOT NULL, -- In production, use hashed passwords
    Role VARCHAR2(20) CHECK (Role IN ('Doctor', 'Staff', 'Admin')),
    RefID INT -- Links to DoctorID or StaffID
);

-- Link to the Doctors table
ALTER TABLE Users 
ADD CONSTRAINT fk_user_doctor FOREIGN KEY (RefID) REFERENCES Doctors(DoctorID);

-- Link to the Non-Clinical Staff table
ALTER TABLE Users 
ADD CONSTRAINT fk_user_staff FOREIGN KEY (RefID) REFERENCES Staff(StaffID);










create or replace NONEDITIONABLE TRIGGER prevent_double_booking
BEFORE INSERT ON Appointments
FOR EACH ROW
DECLARE
    v_count NUMBER;
BEGIN
    SELECT COUNT(*)
    INTO v_count
    FROM Appointments
    WHERE DoctorID = :NEW.DoctorID
      AND ApptDate = :NEW.ApptDate
      AND TimeSlot = :NEW.TimeSlot;

    IF v_count > 0 THEN
        RAISE_APPLICATION_ERROR(-20001, 'Doctor is already booked for this slot.');
    END IF;
END;











create or replace NONEDITIONABLE TRIGGER update_appt_on_payment
AFTER UPDATE OF PaymentStatus ON Billing
FOR EACH ROW
WHEN (NEW.PaymentStatus = 'Paid')
BEGIN
    UPDATE Appointments
    SET Status = 'Completed'
    WHERE ApptID = :NEW.ApptID;
END;



-- ============================================================
-- Oracle Sequences for Auto-Generated IDs
-- Run this script ONCE in Oracle SQL Developer or SQL*Plus
-- ============================================================

-- Patient ID sequence (starts at 1001)
CREATE SEQUENCE patient_seq
    START WITH 1001
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

-- Appointment ID sequence (starts at 5001)
CREATE SEQUENCE appt_seq
    START WITH 5001
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

-- Prescription ID sequence (starts at 3001)
CREATE SEQUENCE presc_seq
    START WITH 3001
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

-- Bill ID sequence (starts at 7001)
CREATE SEQUENCE bill_seq
    START WITH 7001
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

-- Medical Record ID sequence (starts at 2001)
CREATE SEQUENCE record_seq
    START WITH 2001
    INCREMENT BY 1
    NOCACHE
    NOCYCLE;

-- ============================================================
-- Verify sequences were created
-- ============================================================
SELECT SEQUENCE_NAME, MIN_VALUE, MAX_VALUE, INCREMENT_BY, LAST_NUMBER
FROM USER_SEQUENCES
ORDER BY SEQUENCE_NAME;

