import { ReactNode } from 'react';
import { 
  Users, BookOpen, FileText, CheckCircle, Upload, Award,
  Settings, UserPlus, Users2, Building2, Target, Phone,
  TrendingUp, ClipboardList, Briefcase, CalendarCheck,
  Calendar, CreditCard, Shield, MessageSquare, IndianRupee,
  Bell, CheckSquare, Clock, GraduationCap, Download, BarChart3,
  Layers, Scale, Send
} from 'lucide-react';

export interface HelpSection {
  title: string;
  icon: any; // Lucide icon
  colorClass: 'primary' | 'amber' | 'emerald' | 'blue' | 'violet' | 'rose';
  steps: {
    title: string;
    description: string;
    example?: string;
  }[];
}

export interface HelpConfig {
  moduleName: string;
  triggerLabel?: string;
  headerIcon: any;
  headerTitle: string;
  introText: string;
  introHighlight: string;
  sections: HelpSection[];
}

export const STUDENT_HELP_CONFIG: HelpConfig = {
  moduleName: 'Students',
  triggerLabel: 'How Student Profiles Work',
  headerIcon: Users,
  headerTitle: 'Student Data & Lifecyle',
  introText: 'The Students module gives you a 360° view of every enrolled student.',
  introHighlight: 'From admission to graduation, track academic performance, fee payments, attendance, and disciplinary records in one central hub.',
  sections: [
    {
      title: 'Phase 1: Profiles & Details',
      icon: UserPlus,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 1: Automatic Profile Creation',
          description: 'When an application is approved, a full student profile is automatically generated with a unique Roll Number.',
        },
        {
          title: 'Step 2: Unified Dashboard',
          description: 'View a student\'s complete history: their program details, semester progression, grades, and communication log.',
          example: 'Open Rahul\'s profile to instantly see that he is in Sem 2 of BEMS, has paid his current fees, but has 65% attendance.'
        }
      ]
    },
    {
      title: 'Phase 2: Academic Progression',
      icon: Award,
      colorClass: 'blue',
      steps: [
        {
          title: 'Step 3: Tracking Grades & Attendance',
          description: 'Marks from the Exams module and records from the Attendance module sync directly to the student profile.',
        },
        {
          title: 'Step 4: Managing Promotions',
          description: 'Move students to their next semester via Batch Promotion or handle individual year-drops manually.',
          example: 'Promote the entire "26BEMS" batch to Semester 2, instantly updating all 45 student profiles in that batch.'
        }
      ]
    }
  ]
};

export const APPLICATIONS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Applications',
  headerIcon: FileText,
  headerTitle: 'Application Review & Admissions Workflow',
  introText: 'The Applications module manages the entire admissions funnel: from new inquiries to finalized enrollments.',
  introHighlight: 'How it works: Applicants submit their details. Admins review their documents. Approved applicants are automatically converted into enrolled Students with auto-generated fee accounts.',
  sections: [
    {
      title: 'Phase 1: Submission & Verification',
      icon: ClipboardList,
      colorClass: 'blue',
      steps: [
        {
          title: 'Step 1: Receiving Applications',
          description: 'Prospective students submit their applications online, including personal details, academic history, and requested program.'
        },
        {
          title: 'Step 2: Document Verification',
          description: 'Admins review uploaded documents (mark sheets, ID proofs) to ensure the applicant meets eligibility criteria.',
          example: 'Check Rahul\'s 12th grade mark sheet. Once verified, move his application status from "Submitted" to "Under Review".'
        }
      ]
    },
    {
      title: 'Phase 2: Decision & Enrollment',
      icon: CheckCircle,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 3: Approval / Rejection',
          description: 'Make a final decision. Rejecting an application archives it. Approving it triggers the enrollment automation.'
        },
        {
          title: 'Step 4: Automated Setup',
          description: 'Upon approval, the system instantly sets up the student: creating their profile, assigning a roll number, placing them in a Batch, and generating all semester Fee Accounts.',
          example: 'You click "Approve" for Rahul. He is instantly added to the "26BEMS" batch resulting in his fee structure being entirely set up.'
        }
      ]
    }
  ]
};

export const EXAMS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Exams',
  headerIcon: Award,
  headerTitle: 'Examination & Grading System',
  introText: 'The Exams module streamlines the assessment process: from defining exam parameters to publishing final results.',
  introHighlight: 'How it works: Create an exam structure for a specific program/semester, upload student marks via CSV, and officially publish the results for students to view.',
  sections: [
    {
      title: 'Phase 1: Exam Configuration',
      icon: Settings,
      colorClass: 'amber',
      steps: [
        {
          title: 'Step 1: Define the Exam',
          description: 'Create an exam instance. Select the Program, Semester, passing criteria, and maximum marks.',
          example: 'Create "Mid-Term Examination 2026" for BEMS Semester 2.'
        }
      ]
    },
    {
      title: 'Phase 2: Data Entry & Publication',
      icon: Upload,
      colorClass: 'primary',
      steps: [
        {
          title: 'Step 2: Upload Marks',
          description: 'Download the empty CSV template containing all enrolled students for that semester. Fill in their obtained marks and upload it back to the system.',
        },
        {
          title: 'Step 3: Publish Results',
          description: 'Review the uploaded data. Once verified, click "Publish" to make the results immediately available on the students\' portal dashboards.',
          example: 'After double-checking the CSV upload, publish the Mid-Term results. Students instantly receive notifications and can view their grade cards.'
        }
      ]
    }
  ]
};

export const BATCHES_HELP_CONFIG: HelpConfig = {
  moduleName: 'Batches',
  headerIcon: Users2,
  headerTitle: 'Batch & Cohort Management',
  introText: 'Batches group students together based on their enrollment year and program, simplifying mass actions like promotions and messaging.',
  introHighlight: 'How it works: Create a batch linking to a core program. New admissions are assigned to an active batch. Manage semester progression for the entire group at once.',
  sections: [
    {
      title: 'Phase 1: Setup & Allocation',
      icon: Building2,
      colorClass: 'violet',
      steps: [
        {
          title: 'Step 1: Creating a Batch',
          description: 'Define a new batch (e.g., "Class of 2028") under a specific academic program, setting its start and expected completion dates.'
        },
        {
          title: 'Step 2: Student Assignment',
          description: 'Newly approved applications are assigned to the active batch for their chosen program.',
          example: 'Rahul is approved for BEMS and is automatically placed in the "26BEMS" batch.'
        }
      ]
    },
    {
      title: 'Phase 2: Progression',
      icon: TrendingUp,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 3: Semester Promotions',
          description: 'Use the Batch Promotion tool to simultaneously advance all active students in the batch to the next semester.',
          example: 'At the end of the year, promote the "26BEMS" batch from Semester 2 to Semester 3. All 45 student profiles update instantly.'
        }
      ]
    }
  ]
};

export const PROGRAMS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Programs',
  headerIcon: BookOpen,
  headerTitle: 'Academic Program Definitions',
  introText: 'Programs form the bedrock of the institution. Everything else—batches, exams, fees, and students—is connected to a Program.',
  introHighlight: 'How it works: Define the degrees, diplomas, or certificates offered. Specify their total duration and semester structure. These act as the blueprint for the entire system.',
  sections: [
    {
      title: 'Phase 1: Program Blueprinting',
      icon: Settings,
      colorClass: 'primary',
      steps: [
        {
          title: 'Step 1: Basic Information',
          description: 'Set the program name, abbreviation (e.g., BEMS), and description.'
        },
        {
          title: 'Step 2: Structural Rules',
          description: 'Define the total number of semesters/years. This structure dictates how fee templates and exam configurations are generated.',
          example: 'Create "Bachelor of Electropathy" (BEMS) as an 8-semester program. The system will now know to expect 8 fee installments and 8 exam cycles.'
        }
      ]
    }
  ]
};

export const LEADS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Leads',
  headerIcon: Target,
  headerTitle: 'Lead & Inquiry Tracking',
  introText: 'The Leads module acts as a mini-CRM to track prospective students before they formally apply.',
  introHighlight: 'How it works: Capture inquiries from the website or manual entry. Log communications, schedule follow-ups, and ultimately convert them into formal Applications.',
  sections: [
    {
      title: 'Phase 1: Capture & Nurture',
      icon: Phone,
      colorClass: 'blue',
      steps: [
        {
          title: 'Step 1: Lead Capture',
          description: 'Inquiries via the public website form automatically appear here. You can also manually add walk-in inquiries.'
        },
        {
          title: 'Step 2: Follow-ups',
          description: 'Log call summaries, emails, or meetings. Set a status (e.g., Hot, Cold) to organize your outreach.',
          example: 'Call Rahul to answer his questions about the BEMS curriculum. Log the call and schedule a follow-up for next week.'
        }
      ]
    },
    {
      title: 'Phase 2: Conversion',
      icon: CheckCircle,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 3: Convert to Application',
          description: 'When the prospective student is ready, click "Convert". This automatically generates a draft Application prepopulated with their data.',
          example: 'Rahul agrees to join! Convert his Lead record into a formal Application, saving data entry time and seamlessly moving him to the next phase.'
        }
      ]
    }
  ]
};

export const FACULTY_HELP_CONFIG: HelpConfig = {
  moduleName: 'Faculty',
  headerIcon: Briefcase,
  headerTitle: 'Faculty & Teacher Management',
  introText: 'The Faculty module centralizes the management of all teaching staff in the institution.',
  introHighlight: 'How it works: Add teachers, assign them to specific subjects and batches, and let the system automatically handle their timetable distribution.',
  sections: [
    {
      title: 'Phase 1: Profile Creation',
      icon: UserPlus,
      colorClass: 'blue',
      steps: [
        {
          title: 'Step 1: Adding a Teacher',
          description: 'Create a new faculty profile with their contact information, specialization, and unique employee ID.'
        }
      ]
    },
    {
      title: 'Phase 2: Subject Allocation',
      icon: BookOpen,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 2: Assigning Subjects',
          description: 'Map the faculty member to the specific Subjects they teach across various Batches so they appear correctly in the Timetable.'
        }
      ]
    }
  ]
};

export const ATTENDANCE_HELP_CONFIG: HelpConfig = {
  moduleName: 'Attendance',
  headerIcon: CalendarCheck,
  headerTitle: 'Student Attendance Tracking',
  introText: 'Track daily class attendance and monitor student participation across all batches and subjects.',
  introHighlight: 'How it works: Select a batch, date, and subject. The system lists all enrolled students for you to mark Present, Absent, or Late.',
  sections: [
    {
      title: 'Phase 1: Daily Marking',
      icon: CheckSquare,
      colorClass: 'primary',
      steps: [
        {
          title: 'Step 1: Taking Roll Call',
          description: 'Select the class details and visually mark students. The data is instantly saved and synced to their individual profiles.'
        }
      ]
    },
    {
      title: 'Phase 2: Monitoring',
      icon: TrendingUp,
      colorClass: 'amber',
      steps: [
        {
          title: 'Step 2: Low Attendance Alerts',
          description: 'Use the dashboard to monitor aggregate attendance percentages and quickly identify students who may require intervention.'
        }
      ]
    }
  ]
};

export const TIMETABLE_HELP_CONFIG: HelpConfig = {
  moduleName: 'Timetable',
  headerIcon: Calendar,
  headerTitle: 'Class Scheduling & Timetables',
  introText: 'Design and manage weekly class schedules for all active batches.',
  introHighlight: 'How it works: Pick a batch and define which Subjects are taught by which Faculty members at specific times throughout the week.',
  sections: [
    {
      title: 'Phase 1: Schedule Creation',
      icon: Clock,
      colorClass: 'violet',
      steps: [
        {
          title: 'Step 1: Adding Blocks',
          description: 'Create individual time blocks (e.g., Monday 9:00 AM) assigning a Subject and the designated Faculty member.'
        },
        {
          title: 'Step 2: Conflict Avoidance',
          description: 'The schedule ensures that students and teachers know exactly when and where they need to be.'
        }
      ]
    }
  ]
};

export const PAYMENTS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Payments',
  headerIcon: IndianRupee,
  headerTitle: 'Payment Gateway & Transactions',
  introText: 'A centralized ledger of all financial transactions flowing through the system.',
  introHighlight: 'How it works: View a real-time feed of all successful and failed payments from students, including automatic Razorpay reconciliations.',
  sections: [
    {
      title: 'Phase 1: Transaction Monitoring',
      icon: CreditCard,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 1: Verifying Payments',
          description: 'Check the status of online transactions. View exact amounts, timestamps, and the associated Razorpay Order IDs.',
          example: 'Filter by "Failed" to see if any students are experiencing issues with the payment gateway.'
        }
      ]
    },
    {
      title: 'Phase 2: Receipts & Export',
      icon: Download,
      colorClass: 'blue',
      steps: [
        {
          title: 'Step 2: Financial Reporting',
          description: 'Export transaction lists as CSV files for accounting and auditing purposes, filtered by specific date ranges.'
        }
      ]
    }
  ]
};

export const USERS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Users',
  triggerLabel: 'How Admin Users Work',
  headerIcon: Shield,
  headerTitle: 'Administrator & Role Management',
  introText: 'Control access to the admin portal by managing user accounts and their permissions.',
  introHighlight: 'How it works: Invite staff members and assign them roles (Admin vs Moderator) to dictate what they can see and do in the portal.',
  sections: [
    {
      title: 'Phase 1: Access Control',
      icon: Users,
      colorClass: 'primary',
      steps: [
        {
          title: 'Step 1: Inviting Staff',
          description: 'Create accounts for your team members. They will use their email and password to log securely into the admin portal.'
        },
        {
          title: 'Step 2: Role Assignment',
          description: 'Assign the "Admin" role for full access or the "Moderator" role for restricted viewing privileges depending on their responsibilities.'
        }
      ]
    }
  ]
};

export const NOTICES_HELP_CONFIG: HelpConfig = {
  moduleName: 'Notices',
  triggerLabel: 'How Notices Work',
  headerIcon: Bell,
  headerTitle: 'Announcements & Communications',
  introText: 'Publish rich-text announcements that appear directly on the dashboards of targeted users.',
  introHighlight: 'How it works: Write an update, select your audience (Everyone, Specific Batches, or Roles), and publish it instantly.',
  sections: [
    {
      title: 'Phase 1: Compose & Target',
      icon: MessageSquare,
      colorClass: 'amber',
      steps: [
        {
          title: 'Step 1: Writing the Notice',
          description: 'Use the rich-text editor to compose your message with proper formatting, links, and styling.'
        },
        {
          title: 'Step 2: Selecting the Audience',
          description: 'Broadcast it to the entire institution or restrict it to a specific Batch (e.g., only 2026 BEMS students).'
        }
      ]
    },
    {
      title: 'Phase 2: Analytics',
      icon: CheckCircle,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 3: Read Receipts',
          description: 'Once published, track exactly who has opened and read the notice with detailed, timestamped read receipts.'
        }
      ]
    }
  ]
};

export const RESULTS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Results',
  triggerLabel: 'How Results Work',
  headerIcon: BarChart3,
  headerTitle: 'Result Analytics & Academic Performance',
  introText: 'The Results module aggregates all published exam data into a single, filterable dashboard with analytics.',
  introHighlight: 'How it works: Browse individual results by batch, semester, or subject. View analytics like grade distribution, pass rates, and top performers. Grades and GPA are auto-calculated using the 10-point scale.',
  sections: [
    {
      title: 'Phase 1: Browsing Results',
      icon: FileText,
      colorClass: 'primary',
      steps: [
        {
          title: 'Step 1: Filter & Search',
          description: 'Use the Results Browser tab to view all published results. Filter by batch, semester, subject, or search by student name/roll number.',
          example: 'Filter by "BEMS Batch 2026" and "Semester 2" to see all exam results for that cohort.',
        },
        {
          title: 'Step 2: Student Profiles',
          description: 'Click a student\'s name to view their complete academic profile, including semester-wise results, SGPA, and CGPA.',
        }
      ]
    },
    {
      title: 'Phase 2: Analytics & Insights',
      icon: TrendingUp,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 3: Analytics Dashboard',
          description: 'Switch to the Analytics tab to see grade distribution, subject-wise averages, pass/fail rates, and top/bottom performers.',
        },
        {
          title: 'Step 4: Auto Grade Calculation',
          description: 'When exams are published, grades and grade points are automatically calculated using the standard 10-point GPA scale (O, A+, A, B+, B, C, D, F).',
          example: 'A student scoring 85/100 (85%) is automatically assigned grade "A+" with 9.0 grade points.',
        }
      ]
    }
  ]
};

export const EXAM_SESSIONS_HELP_CONFIG: HelpConfig = {
  moduleName: 'Exam Sessions',
  triggerLabel: 'How Exam Sessions Work',
  headerIcon: Layers,
  headerTitle: 'Exam Session Management',
  introText: 'Exam Sessions let you group related exams together for organized management and bulk publishing.',
  introHighlight: 'How it works: Create a session (e.g., "Semester 1 Final Exams"), link exams to it when creating them, then publish all exams in the session at once with automatic grade calculation.',
  sections: [
    {
      title: 'Phase 1: Session Setup',
      icon: Settings,
      colorClass: 'primary',
      steps: [
        {
          title: 'Step 1: Create Session',
          description: 'Create a session with a name, batch, semester, and date range. This acts as a container for related exams.',
          example: 'Create "Semester 2 Mid-Term — March 2026" for the 26BEMS batch.',
        },
        {
          title: 'Step 2: Link Exams',
          description: 'When creating exams, optionally assign them to a session. Exams can also exist independently.',
        }
      ]
    },
    {
      title: 'Phase 2: Bulk Publish',
      icon: Send,
      colorClass: 'emerald',
      steps: [
        {
          title: 'Step 3: Publish All',
          description: 'Click "Publish All" on a session to publish every linked exam at once, auto-calculating grades and notifying students.',
        }
      ]
    }
  ]
};

export const GRADE_SCALES_HELP_CONFIG: HelpConfig = {
  moduleName: 'Grade Scales',
  triggerLabel: 'How Grade Scales Work',
  headerIcon: Scale,
  headerTitle: 'Grade Scale Configuration',
  introText: 'Grade scales define the mapping between percentage marks, letter grades, and grade points used for GPA calculation.',
  introHighlight: 'How it works: The default 10-point scale maps percentages to grades (O, A+, A, B+, B, C, D, F). You can customize these or create new scales.',
  sections: [
    {
      title: 'Phase 1: Scale Configuration',
      icon: Settings,
      colorClass: 'amber',
      steps: [
        {
          title: 'Step 1: View or Create Scales',
          description: 'The system ships with a standard 10-point scale. You can create custom scales with different grade boundaries.',
          example: 'The default scale maps: 90-100% → O (10.0 GP), 80-89% → A+ (9.0 GP), etc.',
        },
        {
          title: 'Step 2: Set Default',
          description: 'The default scale is automatically applied when exams are published. Only one scale can be default at a time.',
        }
      ]
    }
  ]
};

export const HELP_CONFIGS: Record<string, HelpConfig> = {
  students: STUDENT_HELP_CONFIG,
  applications: APPLICATIONS_HELP_CONFIG,
  exams: EXAMS_HELP_CONFIG,
  batches: BATCHES_HELP_CONFIG,
  programs: PROGRAMS_HELP_CONFIG,
  leads: LEADS_HELP_CONFIG,
  faculty: FACULTY_HELP_CONFIG,
  attendance: ATTENDANCE_HELP_CONFIG,
  timetable: TIMETABLE_HELP_CONFIG,
  payments: PAYMENTS_HELP_CONFIG,
  users: USERS_HELP_CONFIG,
  notices: NOTICES_HELP_CONFIG,
  results: RESULTS_HELP_CONFIG,
  'exam-sessions': EXAM_SESSIONS_HELP_CONFIG,
  'grade-scales': GRADE_SCALES_HELP_CONFIG,
};
