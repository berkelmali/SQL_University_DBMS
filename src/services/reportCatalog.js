/**
 * Catalog of the 15 University Analytical SQL Reports
 * Keeps SQL definitions, categories, and controller mappings in one place.
 */

export const REPORT_CATALOG = [
  {
    id: 'q1',
    code: 'RPT-01',
    category: 'Academic',
    title: 'Top 5 Highest Credit Courses',
    description: 'Lists the 5 courses carrying the highest credit weight across all departments.',
    handler: 'getTop5HighestCreditCourses',
    sql: `SELECT Course_Name, Credit\nFROM Course\nORDER BY Credit DESC\nLIMIT 5;`
  },
  {
    id: 'q2',
    code: 'RPT-02',
    category: 'Enrollment',
    title: 'Course Load per Student',
    description: 'Counts how many courses each student is currently enrolled in (including 0).',
    handler: 'getCourseCountPerStudent',
    sql: `SELECT s.S_Name, s.S_Surname, COUNT(e.Enrollment_ID) AS Total_Courses\nFROM Student s\nLEFT JOIN Enrollment e ON s.Student_ID = e.Student_ID\nGROUP BY s.Student_ID;`
  },
  {
    id: 'q3',
    code: 'RPT-03',
    category: 'Academic',
    title: 'Student Headcount by Department',
    description: 'Displays total enrolled student counts across every university department.',
    handler: 'getStudentCountPerDepartment',
    sql: `SELECT d.Department_Name, COUNT(s.Student_ID) AS Student_Count\nFROM Department d\nLEFT JOIN Student s ON d.Department_No = s.Department_No\nGROUP BY d.Department_No;`
  },
  {
    id: 'q4',
    code: 'RPT-04',
    category: 'Financial',
    title: 'Total Tuition Payments per Student',
    description: 'Aggregates total payment volume recorded for each paying student.',
    handler: 'getTotalPaymentPerStudent',
    sql: `SELECT s.S_Name, s.S_Surname, SUM(p.Payment_Amount) AS Total_Paid\nFROM Student s\nJOIN Payments p ON s.Student_ID = p.Student_ID\nGROUP BY s.Student_ID;`
  },
  {
    id: 'q5',
    code: 'RPT-05',
    category: 'Academic',
    title: 'Courses Above Average Credit',
    description: 'Subquery filtering courses whose credit value exceeds the institutional average.',
    handler: 'getCoursesAboveAvgCredit',
    sql: `SELECT Course_Name, Credit\nFROM Course\nWHERE Credit > (SELECT AVG(Credit) FROM Course);`
  },
  {
    id: 'q6',
    code: 'RPT-06',
    category: 'Enrollment',
    title: 'Most Enrolled Course',
    description: 'Identifies the single course with the highest total student enrollment.',
    handler: 'getMostEnrolledCourse',
    sql: `SELECT c.Course_Name, COUNT(e.Enrollment_ID) AS Total_Enrollments\nFROM Course c\nJOIN Enrollment e ON c.Course_ID = e.Course_ID\nGROUP BY c.Course_ID\nORDER BY Total_Enrollments DESC\nLIMIT 1;`
  },
  {
    id: 'q7',
    code: 'RPT-07',
    category: 'Financial',
    title: 'Payments in the Last 30 Days',
    description: 'Lists all student payments dated within the rolling 30-day window.',
    handler: 'getRecentPayments30Days',
    sql: `SELECT p.Payment_ID, s.S_Name, s.S_Surname, p.Payment_Date, p.Payment_Amount\nFROM Payments p\nJOIN Student s ON p.Student_ID = s.Student_ID\nWHERE p.Payment_Date >= CURRENT_DATE - INTERVAL '30 days';`
  },
  {
    id: 'q8',
    code: 'RPT-08',
    category: 'Academic',
    title: 'Average Course Credit by Department',
    description: 'Computes the mean credit value of courses offered by each department.',
    handler: 'getAverageCourseCreditPerDepartment',
    sql: `SELECT d.Department_Name, AVG(c.Credit) AS Average_Credit\nFROM Department d\nJOIN Course c ON d.Department_No = c.Department_No\nGROUP BY d.Department_No;`
  },
  {
    id: 'q9',
    code: 'RPT-09',
    category: 'Academic',
    title: 'Students with Surname Ending in "son"',
    description: 'Case-insensitive character pattern query on student surname records.',
    handler: 'getStudentsSurnameEndsWithSon',
    sql: `SELECT *\nFROM Student\nWHERE LOWER(S_Surname) LIKE '%son';`
  },
  {
    id: 'q10',
    code: 'RPT-10',
    category: 'Enrollment',
    title: 'Enrollment Count per Course',
    description: 'Reports total student registrations for every course in the catalog.',
    handler: 'getEnrollmentCountPerCourse',
    sql: `SELECT c.Course_Name, COUNT(e.Student_ID) AS Student_Count\nFROM Course c\nLEFT JOIN Enrollment e ON c.Course_ID = e.Course_ID\nGROUP BY c.Course_ID;`
  },
  {
    id: 'q11',
    code: 'RPT-11',
    category: 'Enrollment',
    title: 'Students Without Active Enrollments',
    description: 'Finds students who have not yet registered for any course (NOT IN subquery).',
    handler: 'getStudentsNotEnrolled',
    sql: `SELECT S_Name, S_Surname\nFROM Student\nWHERE Student_ID NOT IN (SELECT Student_ID FROM Enrollment);`
  },
  {
    id: 'q12',
    code: 'RPT-12',
    category: 'Faculty',
    title: 'Highest-Paid Instructor',
    description: 'Retrieves the faculty member with the highest recorded salary.',
    handler: 'getHighestSalaryInstructor',
    sql: `SELECT I_Name, I_Surname, Salary\nFROM Instructor\nORDER BY Salary DESC\nLIMIT 1;`
  },
  {
    id: 'q13',
    code: 'RPT-13',
    category: 'Faculty',
    title: 'Average Faculty Salary by Department',
    description: 'Calculates average instructor compensation grouped by academic department.',
    handler: 'getAvgSalaryPerDepartment',
    sql: `SELECT d.Department_Name, AVG(i.Salary) AS Average_Salary\nFROM Department d\nJOIN Instructor i ON d.Department_No = i.Department_No\nGROUP BY d.Department_No;`
  },
  {
    id: 'q14',
    code: 'RPT-14',
    category: 'Financial',
    title: 'Students Paying Over 5,000 Total',
    description: 'Identifies high-balance student accounts using SUM aggregation and HAVING.',
    handler: 'getStudentsPaidMoreThan5000',
    sql: `SELECT s.S_Name, s.S_Surname, SUM(p.Payment_Amount) AS Total_Payment\nFROM Student s\nJOIN Payments p ON s.Student_ID = p.Student_ID\nGROUP BY s.Student_ID\nHAVING SUM(p.Payment_Amount) > 5000;`
  },
  {
    id: 'q15',
    code: 'RPT-15',
    category: 'Enrollment',
    title: 'Formatted Enrollment Dates',
    description: 'Formats student course registration timestamps using PostgreSQL TO_CHAR.',
    handler: 'getEnrollmentFormattedDates',
    sql: `SELECT s.S_Name, s.S_Surname,\n       TO_CHAR(e.Enrollment_Date, 'DD Mon YYYY') AS Formatted_Date\nFROM Student s\nJOIN Enrollment e ON s.Student_ID = e.Student_ID;`
  }
];
