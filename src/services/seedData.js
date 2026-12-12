/**
 * Realistic University Dataset Seeder
 * Designed so all 6 relational tables and all 15 analytical SQL queries
 * return meaningful, verifiable results immediately upon initialization.
 */

export const UNIVERSITY_SCHEMA_SQL = `
DROP TABLE IF EXISTS Payments;
DROP TABLE IF EXISTS Enrollment;
DROP TABLE IF EXISTS Course;
DROP TABLE IF EXISTS Student;
DROP TABLE IF EXISTS Instructor;
DROP TABLE IF EXISTS Department;

CREATE TABLE Department (
    Department_No INT PRIMARY KEY,
    Department_Name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE Instructor (
    Instructor_ID INT PRIMARY KEY,
    I_Name VARCHAR(50) NOT NULL,
    I_Surname VARCHAR(50) NOT NULL,
    Salary DECIMAL(10, 2) CHECK (Salary >= 0),
    I_Age INT CHECK (I_Age > 20),
    I_Mail VARCHAR(100) UNIQUE,
    Department_No INT NOT NULL,
    FOREIGN KEY (Department_No) REFERENCES Department(Department_No)
);

CREATE TABLE Student (
    Student_ID INT PRIMARY KEY,
    S_Name VARCHAR(50) NOT NULL,
    S_Surname VARCHAR(50) NOT NULL,
    S_Age INT CHECK (S_Age > 15),
    S_Email VARCHAR(100) UNIQUE,
    Registration_Year INT CHECK (Registration_Year >= 2000),
    Grade VARCHAR(10),
    Department_No INT NOT NULL,
    Advisor_ID INT,
    FOREIGN KEY (Department_No) REFERENCES Department(Department_No),
    FOREIGN KEY (Advisor_ID) REFERENCES Instructor(Instructor_ID)
);

CREATE TABLE Course (
    Course_ID INT PRIMARY KEY,
    Course_Name VARCHAR(100) NOT NULL,
    Credit INT CHECK (Credit BETWEEN 1 AND 10),
    Semester VARCHAR(20),
    Instructor_ID INT,
    Department_No INT NOT NULL,
    FOREIGN KEY (Instructor_ID) REFERENCES Instructor(Instructor_ID),
    FOREIGN KEY (Department_No) REFERENCES Department(Department_No)
);

CREATE TABLE Enrollment (
    Enrollment_ID INT PRIMARY KEY,
    Student_ID INT NOT NULL,
    Course_ID INT NOT NULL,
    Grade VARCHAR(5),
    Enrollment_Date DATE DEFAULT CURRENT_DATE,
    Semester VARCHAR(20),
    FOREIGN KEY (Student_ID) REFERENCES Student(Student_ID),
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID)
);

CREATE TABLE Payments (
    Payment_ID SERIAL PRIMARY KEY,
    Student_ID INT NOT NULL,
    Payment_Status VARCHAR(20) CHECK (Payment_Status IN ('Paid', 'Pending', 'Cancelled')),
    Payment_Method VARCHAR(50),
    Payment_Date DATE DEFAULT CURRENT_DATE,
    Payment_Amount DECIMAL(10, 2) CHECK (Payment_Amount >= 0),
    FOREIGN KEY (Student_ID) REFERENCES Student(Student_ID)
);
`;

export function buildSeedStatements() {
  const daysAgo = (n) => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };

  return [
    // Departments
    `INSERT INTO Department (Department_No, Department_Name) VALUES
      (101, 'Computer Engineering'),
      (102, 'Electrical & Electronics Engineering'),
      (103, 'Industrial Engineering'),
      (104, 'Mathematics & Data Science'),
      (105, 'Architecture & Urban Design'),
      (106, 'Economics & Finance')
    ON CONFLICT (Department_No) DO NOTHING;`,

    // Instructors
    `INSERT INTO Instructor (Instructor_ID, I_Name, I_Surname, Salary, I_Age, I_Mail, Department_No) VALUES
      (201, 'Ahmet', 'Yilmaz', 112500.00, 48, 'ahmet.yilmaz@uni.edu', 101),
      (202, 'Elif', 'Demir', 104000.00, 41, 'elif.demir@uni.edu', 101),
      (203, 'Marcus', 'Henderson', 124000.00, 54, 'marcus.henderson@uni.edu', 102),
      (204, 'Selin', 'Kaya', 96500.00, 37, 'selin.kaya@uni.edu', 103),
      (205, 'Can', 'Ozturk', 108000.00, 45, 'can.ozturk@uni.edu', 104),
      (206, 'Zeynep', 'Aydin', 91000.00, 39, 'zeynep.aydin@uni.edu', 105),
      (207, 'David', 'Carlson', 118500.00, 51, 'david.carlson@uni.edu', 106),
      (208, 'Murat', 'Sahin', 99000.00, 43, 'murat.sahin@uni.edu', 102)
    ON CONFLICT (Instructor_ID) DO NOTHING;`,

    // Students (includes surnames ending in 'son' for Query 9, and some unenrolled for Query 11)
    `INSERT INTO Student (Student_ID, S_Name, S_Surname, S_Age, S_Email, Registration_Year, Grade, Department_No, Advisor_ID) VALUES
      (1001, 'Deniz', 'Arslan', 21, 'deniz.arslan@std.uni.edu', 2023, '3', 101, 201),
      (1002, 'Ece', 'Kilic', 20, 'ece.kilic@std.uni.edu', 2024, '2', 101, 202),
      (1003, 'Liam', 'Anderson', 22, 'liam.anderson@std.uni.edu', 2022, '4', 101, 201),
      (1004, 'Mert', 'Celik', 21, 'mert.celik@std.uni.edu', 2023, '3', 102, 203),
      (1005, 'Clara', 'Johnson', 19, 'clara.johnson@std.uni.edu', 2025, '1', 102, 208),
      (1006, 'Bora', 'Yildiz', 22, 'bora.yildiz@std.uni.edu', 2022, '4', 103, 204),
      (1007, 'Nehir', 'Aksoy', 20, 'nehir.aksoy@std.uni.edu', 2024, '2', 104, 205),
      (1008, 'Noah', 'Wilson', 23, 'noah.wilson@std.uni.edu', 2021, '4', 104, 205),
      (1009, 'Irem', 'Koc', 21, 'irem.koc@std.uni.edu', 2023, '3', 105, 206),
      (1010, 'Kerem', 'Dogan', 20, 'kerem.dogan@std.uni.edu', 2024, '2', 106, 207),
      (1011, 'Sofia', 'Nelson', 19, 'sofia.nelson@std.uni.edu', 2025, '1', 101, 202),
      (1012, 'Arda', 'Gunes', 22, 'arda.gunes@std.uni.edu', 2022, '4', 103, 204),
      (1013, 'Yagmur', 'Polat', 19, 'yagmur.polat@std.uni.edu', 2025, '1', 105, 206),
      (1014, 'Emir', 'Kurt', 20, 'emir.kurt@std.uni.edu', 2024, '2', 106, 207)
    ON CONFLICT (Student_ID) DO NOTHING;`,

    // Courses
    `INSERT INTO Course (Course_ID, Course_Name, Credit, Semester, Instructor_ID, Department_No) VALUES
      (301, 'Database Management Systems', 6, 'Fall', 201, 101),
      (302, 'Operating Systems', 6, 'Spring', 201, 101),
      (303, 'Data Structures & Algorithms', 5, 'Fall', 202, 101),
      (304, 'Distributed Systems', 7, 'Spring', 202, 101),
      (305, 'Digital Signal Processing', 5, 'Fall', 203, 102),
      (306, 'Embedded Microcontrollers', 6, 'Spring', 208, 102),
      (307, 'Operations Research', 5, 'Fall', 204, 103),
      (308, 'Supply Chain Optimization', 4, 'Spring', 204, 103),
      (309, 'Linear Algebra & Matrix Theory', 4, 'Fall', 205, 104),
      (310, 'Statistical Learning', 6, 'Spring', 205, 104),
      (311, 'Architectural Studio III', 8, 'Fall', 206, 105),
      (312, 'Macroeconomic Policy', 4, 'Fall', 207, 106)
    ON CONFLICT (Course_ID) DO NOTHING;`,

    // Enrollments (Students 1013 and 1014 intentionally have 0 enrollments for Query 11)
    `INSERT INTO Enrollment (Enrollment_ID, Student_ID, Course_ID, Grade, Enrollment_Date, Semester) VALUES
      (5001, 1001, 301, 'AA', '${daysAgo(110)}', 'Fall'),
      (5002, 1001, 303, 'BA', '${daysAgo(108)}', 'Fall'),
      (5003, 1001, 304, 'AA', '${daysAgo(25)}', 'Spring'),
      (5004, 1002, 301, 'BB', '${daysAgo(105)}', 'Fall'),
      (5005, 1002, 303, 'AA', '${daysAgo(104)}', 'Fall'),
      (5006, 1003, 301, 'BA', '${daysAgo(112)}', 'Fall'),
      (5007, 1003, 302, 'AA', '${daysAgo(22)}', 'Spring'),
      (5008, 1003, 304, 'BB', '${daysAgo(21)}', 'Spring'),
      (5009, 1004, 305, 'CB', '${daysAgo(100)}', 'Fall'),
      (5010, 1004, 306, 'BA', '${daysAgo(18)}', 'Spring'),
      (5011, 1004, 301, 'BB', '${daysAgo(98)}', 'Fall'),
      (5012, 1005, 305, 'AA', '${daysAgo(95)}', 'Fall'),
      (5013, 1006, 307, 'BA', '${daysAgo(92)}', 'Fall'),
      (5014, 1006, 308, 'AA', '${daysAgo(15)}', 'Spring'),
      (5015, 1007, 309, 'AA', '${daysAgo(90)}', 'Fall'),
      (5016, 1007, 310, 'BA', '${daysAgo(14)}', 'Spring'),
      (5017, 1008, 301, 'AA', '${daysAgo(88)}', 'Fall'),
      (5018, 1008, 310, 'BB', '${daysAgo(12)}', 'Spring'),
      (5019, 1009, 311, 'AA', '${daysAgo(85)}', 'Fall'),
      (5020, 1010, 312, 'BA', '${daysAgo(80)}', 'Fall'),
      (5021, 1011, 303, 'BB', '${daysAgo(10)}', 'Spring'),
      (5022, 1012, 307, 'CB', '${daysAgo(78)}', 'Fall')
    ON CONFLICT (Enrollment_ID) DO NOTHING;`,

    // Payments (recent 30 days + >5000 totals + varied statuses)
    `INSERT INTO Payments (Student_ID, Payment_Status, Payment_Method, Payment_Date, Payment_Amount) VALUES
      (1001, 'Paid', 'Bank Transfer', '${daysAgo(90)}', 4200.00),
      (1001, 'Paid', 'Credit Card', '${daysAgo(12)}', 2850.00),
      (1002, 'Paid', 'Credit Card', '${daysAgo(85)}', 3600.00),
      (1002, 'Pending', 'Bank Transfer', '${daysAgo(5)}', 2400.00),
      (1003, 'Paid', 'Wire Transfer', '${daysAgo(70)}', 6500.00),
      (1004, 'Paid', 'Credit Card', '${daysAgo(20)}', 4100.00),
      (1005, 'Pending', 'Online Portal', '${daysAgo(8)}', 3200.00),
      (1006, 'Paid', 'Bank Transfer', '${daysAgo(60)}', 5400.00),
      (1007, 'Paid', 'Credit Card', '${daysAgo(15)}', 3900.00),
      (1008, 'Paid', 'Wire Transfer', '${daysAgo(45)}', 5800.00),
      (1008, 'Paid', 'Credit Card', '${daysAgo(4)}', 1750.00),
      (1009, 'Paid', 'Bank Transfer', '${daysAgo(19)}', 4800.00),
      (1010, 'Cancelled', 'Credit Card', '${daysAgo(28)}', 2100.00),
      (1010, 'Paid', 'Bank Transfer', '${daysAgo(2)}', 3300.00),
      (1011, 'Pending', 'Online Portal', '${daysAgo(6)}', 2950.00),
      (1012, 'Paid', 'Wire Transfer', '${daysAgo(55)}', 5150.00);`
  ];
}
