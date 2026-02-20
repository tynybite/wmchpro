export interface Course {
  id: string;
  title: string;
  shortTitle: string;
  degreeType: "BEMS" | "MD" | "PHD" | "DEMS" | "CEMS";
  department: "College" | "Hospital";
  durationMonths: number;
  tuitionINR: number;
  rating: number;
  reviewCount: number;
  tags: string[];
  specializations: string[];
  badges: string[];
  ctaLabel: string;
  description: string;
  eligibility: string[];
  outcomes: string[];
  featured: boolean;
  durationDisplay?: string;
  tuitionDisplay?: string;
  // Dynamic Content Fields
  syllabus?: { title: string; items: string[] }[];
  faqs?: { question: string; answer: string }[];
  benefits?: { title: string; description: string }[];
  fullOutcomes?: { title: string; description: string }[];
}

export const courses: Course[] = [
  {
    id: "bems",
    title: "Bachelor of Electro-Homeopathy Medicine & Surgery",
    shortTitle: "B.E.M.S.",
    degreeType: "BEMS",
    department: "College",
    durationMonths: 54,
    durationDisplay: "4.5 Years",
    tuitionINR: 1000000,
    tuitionDisplay: "10 Lakhs",
    rating: 4.7,
    reviewCount: 245,
    tags: ["Most Popular", "In-Demand"],
    specializations: ["Electro-Homeopathy", "Patient Care", "Community Health"],
    badges: ["UGC-entitled", "NAAC A+"],
    ctaLabel: "Apply Now",
    description: "Launch your healthcare career with a comprehensive 4.5-year undergraduate program combining traditional principles with modern medical science.",
    eligibility: ["10+2 with PCB (Physics, Chemistry, Biology)", "Minimum 50% aggregate marks", "Valid ID proof (Aadhar/Voter Card)"],
    outcomes: ["Licensed Practitioner", "Clinical Expertise", "Community Health", "Advanced Studies"],
    fullOutcomes: [
       { title: "Licensed Practitioner", description: "Become a certified Electro-Homeopathy practitioner with the authority to practice independently." },
       { title: "Clinical Expertise", description: "Master clinical treatment methods and patient care management skills." },
       { title: "Community Health", description: "Contribute to community health initiatives and public wellness programs." },
       { title: "Advanced Studies", description: "Pursue M.D. in Electro-Homeopathy or other advanced specializations." }
    ],
    featured: true,
    syllabus: [
      {
        title: "Year 1: Foundation Studies",
        items: ["Introduction to Electro-Homeopathy", "Human Anatomy & Physiology", "Basic Medical Sciences", "Health & Hygiene", "Communication Skills"]
      },
      {
        title: "Year 2: Core Medical Sciences",
        items: ["Pathology & Microbiology", "Materia Medica - Part I", "Clinical Methods & Diagnosis", "Pharmacy & Pharmacology", "First Aid & Emergency Care"]
      },
      {
        title: "Year 3: Clinical Training",
        items: ["Materia Medica - Part II", "Clinical Practice & Case Studies", "Therapeutics & Repertory", "Hospital Internship - Phase I", "Research Methodology"]
      },
      {
        title: "Year 4: Advanced Practice & Internship",
        items: ["Advanced Clinical Practice", "Community Medicine & Public Health", "Practice Management & Ethics", "Hospital Internship - Phase II (Full-time)", "Dissertation/Research Project"]
      }
    ],
    faqs: [
      {
        question: "Is B.E.M.S. a recognized degree?",
        answer: "Yes, B.E.M.S. is a comprehensive degree program designed to train students in Electro-Homeopathy. Graduates are eligible to practice as qualified practitioners."
      },
      {
         question: "What is the admission process?",
         answer: "Admissions are based on merit in the qualifying examination (10+2 with PCB). Candidates need to fill out the online application form and submit required documents."
      },
      {
         question: "Are there any scholarships available?",
         answer: "Yes, we offer merit-based scholarships and also have a stipend program for eligible students."
      },
      {
         question: "Can I pursue M.D. after B.E.M.S.?",
         answer: "Absolutely! B.E.M.S. graduates are eligible to pursue M.D. in Electro-Homeopathy or other postgraduate programs in allied health sciences."
      },
      {
         question: "What are the career opportunities?",
         answer: "Graduates can start their own clinic, work in hospitals, join research organizations, pursue teaching positions, or work in community health programs."
      }
    ]
  },
  {
    id: "md",
    title: "Master of Electro-Homeopathy Medicine",
    shortTitle: "M.D.",
    degreeType: "MD",
    department: "College",
    durationMonths: 24,
    durationDisplay: "2 Years",
    tuitionINR: 900000,
    tuitionDisplay: "9 Lakhs",
    rating: 4.8,
    reviewCount: 89,
    tags: ["Advanced", "Research Focus"],
    specializations: ["Advanced Therapeutics", "Research Methodology", "Clinical Leadership"],
    badges: ["UGC-entitled", "NAAC A+"],
    ctaLabel: "Apply for M.D.",
    description: "Advance your expertise with a 2-year postgraduate program focused on research, advanced therapeutics, and clinical leadership in Electro-Homeopathy.",
    eligibility: ["B.E.M.S. or equivalent degree", "Minimum 55% in undergraduate", "Clinical experience preferred", "Statement of purpose"],
    outcomes: ["Specialist Practitioner", "Research Leadership", "Academic Excellence", "Healthcare Innovation"],
    fullOutcomes: [
       { title: "Research Leadership", description: "Lead cutting-edge research projects and contribute to medical literature" },
       { title: "Academic Positions", description: "Become a faculty member at medical colleges and training institutions" },
       { title: "Specialist Practitioner", description: "Establish yourself as an advanced specialist in Electro-Homeopathy" },
       { title: "Healthcare Innovation", description: "Develop new treatment protocols and advance the field" }
    ],
    featured: true,
    syllabus: [
      {
         title: "Year 1: Advanced Theory & Research Foundation",
         items: ["Advanced Materia Medica & Therapeutics", "Research Methodology & Biostatistics", "Advanced Clinical Practice", "Specialized Treatment Protocols", "Literature Review & Evidence-Based Practice", "Teaching Methodology"]
      },
      {
         title: "Year 2: Research & Dissertation",
         items: ["Independent Research Project", "Clinical Trials & Case Studies", "Data Analysis & Interpretation", "Thesis Writing & Defense", "Advanced Seminars & Presentations", "Publication Preparation"]
      },
      {
         title: "Specialization Tracks",
         items: ["Clinical Research & Trials", "Advanced Therapeutics", "Pediatric Electro-Homeopathy", "Geriatric Care Specialization", "Chronic Disease Management", "Public Health & Epidemiology"]
      }
    ],
    faqs: [
       {
          question: "Who should pursue M.D. in Electro-Homeopathy?",
          answer: "M.D. is ideal for B.E.M.S. graduates who want to specialize, engage in research, pursue academic careers, or become advanced specialists in clinical practice."
       },
       {
          question: "Is clinical experience required for admission?",
          answer: "While clinical experience is preferred and valued, it is not mandatory. However, candidates with practical experience may have an advantage."
       },
       {
          question: "What research opportunities are available?",
          answer: "Students can engage in clinical trials, epidemiological studies, therapeutic research, and collaborative projects with hospitals and research institutions."
       },
       {
          question: "Can I practice while pursuing M.D.?",
          answer: "The M.D. program is full-time and requires dedicated commitment. However, students gain extensive clinical experience through the program's practical components."
       },
       {
          question: "Are there teaching opportunities after M.D.?",
          answer: "Yes! M.D. graduates are qualified to teach at medical colleges and institutions. We also provide teaching methodology training."
       }
    ]
  },
  {
    id: "phd",
    title: "Doctor of Philosophy in Electro-Homeopathy",
    shortTitle: "Ph.D.",
    degreeType: "PHD",
    department: "College",
    durationMonths: 36,
    durationDisplay: "3-5 Years",
    tuitionINR: 0,
    tuitionDisplay: "Contact Us",
    rating: 5.0,
    reviewCount: 42,
    tags: ["Doctoral", "Research"],
    specializations: ["Clinical Efficacy Studies", "Pharmacological Research", "Comparative Medicine"],
    badges: ["Doctorate", "Research Focused"],
    ctaLabel: "Submit Proposal",
    description: "The pinnacle of academic achievement in Electro-Homeopathy. Contribute to the field through groundbreaking research and scholarly excellence.",
    eligibility: ["Master's degree (M.D.) in Electro-Homeopathy", "Research Proposal", "Interview"],
    outcomes: ["Advance Knowledge", "Scientific Validation", "New Discoveries", "Academic Leadership"],
    fullOutcomes: [
       { title: "Advance Knowledge", description: "Expand the frontiers of Electro-Homeopathy through original research" },
       { title: "Scientific Validation", description: "Provide scientific evidence for Electro-Homeopathy principles" },
       { title: "New Discoveries", description: "Develop new remedies and treatment protocols" },
       { title: "Academic Leadership", description: "Prepare for leadership roles in universities and research institutes" }
    ],
    featured: true,
    syllabus: [
       { title: "Research Areas", items: ["Clinical Efficacy Studies", "Pharmacological Research", "Comparative Medicine", "Historical & Theoretical Research", "Standardization of Protocols", "Safety & Toxicity Studies"] }
    ],
    faqs: [
       { question: "What is the duration of the Ph.D. program?", answer: "The program duration is typically 3 to 5 years, depending on the research topic and progress." },
       { question: "What are the eligibility criteria?", answer: "Candidates must hold a Master's degree (M.D.) in Electro-Homeopathy or a relevant field with a strong academic record." },
       { question: "Is financial aid available?", answer: "Yes, we offer research grants and fellowships for meritorious scholars." },
       { question: "Can I do Ph.D. part-time?", answer: "Yes, we offer part-time options for working professionals, provided they can dedicate sufficient time." },
       { question: "What is the admission procedure?", answer: "Admission is based on an entrance examination followed by a personal interview and presentation of a research proposal." }
    ]
  },
  {
    id: "dems",
    title: "Diploma in Electro-Homeopathy Medicine & Surgery",
    shortTitle: "D.E.M.S.",
    degreeType: "DEMS",
    department: "College",
    durationMonths: 24,
    durationDisplay: "2 Years",
    tuitionINR: 180000,
    tuitionDisplay: "1.8 Lakhs",
    rating: 4.5,
    reviewCount: 156,
    tags: ["Quick Start", "Practical Focus"],
    specializations: ["Basic Therapeutics", "OPD Management", "Patient Counseling"],
    badges: ["Recognized Diploma"],
    ctaLabel: "Apply for D.E.M.S.",
    description: "Start your healthcare career faster with a 2-year diploma program focused on practical skills and foundational knowledge in Electro-Homeopathy.",
    eligibility: ["10+2 or equivalent", "Science background preferred", "Valid ID proof", "Minimum 17 years age"],
    outcomes: ["Certified Practitioner", "OPD Management", "Patient Counseling", "Further Studies"],
    fullOutcomes: [
       { title: "Certified Practitioner", description: "Start your own Electro-Homeopathy clinic or dispensary" },
       { title: "OPD Management", description: "Work in outpatient departments of hospitals and clinics" },
       { title: "Patient Counseling", description: "Provide health counseling and wellness guidance" },
       { title: "Further Studies", description: "Pursue B.E.M.S. or other advanced programs" }
    ],
    featured: true,
    benefits: [
       { title: "Faster Entry", description: "Start practicing sooner with a 2-year program instead of 4 years" },
       { title: "Practical Focus", description: "More hands-on training and less theoretical coursework" },
       { title: "Affordable", description: "Lower tuition fee makes quality education accessible" },
       { title: "Pathway to B.E.M.S.", description: "Can pursue B.E.M.S. with credit transfer opportunities" }
    ],
    syllabus: [
       { title: "Year 1: Foundation & Basic Sciences", items: ["Introduction to Electro-Homeopathy", "Basic Anatomy & Physiology", "Principles of Medicine", "Basic Materia Medica", "Health & Hygiene", "Patient Communication Skills", "First Aid & Emergency Care"] },
       { title: "Year 2: Clinical Practice & Application", items: ["Clinical Methods & Diagnosis", "Basic Therapeutics", "OPD Management", "Patient Care & Counseling", "Clinical Internship", "Practice Management", "Professional Ethics"] },
       { title: "Practical Training", items: ["Hands-on clinical sessions", "Patient interaction under supervision", "OPD observation and practice", "Case study analysis", "6-month clinical internship"] }
    ],
    faqs: [
       { question: "Is D.E.M.S. recognized for practice?", answer: "Yes, D.E.M.S. is a recognized diploma that qualifies you to practice as a certified Electro-Homeopathy practitioner." },
       { question: "Can I pursue B.E.M.S. after D.E.M.S.?", answer: "Absolutely! D.E.M.S. graduates can pursue B.E.M.S. Many institutions offer credit transfer or lateral entry options." },
       { question: "Do I need a science background?", answer: "While a science background is preferred, it is not mandatory. Students from any stream who have completed 10+2 can apply." },
       { question: "What is the difference between D.E.M.S. and B.E.M.S.?", answer: "D.E.M.S. is a 2-year diploma with practical focus, while B.E.M.S. is a 4-year degree with comprehensive training." },
       { question: "Are there internship opportunities?", answer: "Yes! The program includes a 6-month clinical internship where you'll gain hands-on experience." }
    ]
  },
  {
    id: "cems",
    title: "Certificate in Electro-Homeopathy Medicine",
    shortTitle: "C.E.M.S.",
    degreeType: "CEMS",
    department: "College",
    durationMonths: 6,
    durationDisplay: "6 Months",
    tuitionINR: 30000,
    tuitionDisplay: "30,000",
    rating: 4.4,
    reviewCount: 312,
    tags: ["Short Duration", "Entry Level"],
    specializations: ["Health Awareness", "Basic Treatment", "Wellness Fundamentals"],
    badges: ["Certificate Program"],
    ctaLabel: "Apply for C.E.M.S.",
    description: "Begin your journey in holistic healthcare with a 6-month certificate program introducing the fundamentals of Electro-Homeopathy.",
    eligibility: ["10th pass or equivalent", "Interest in alternative medicine", "No prior experience required", "Open to all ages"],
    outcomes: ["Foundation Knowledge", "Health Awareness", "Community Support", "Pathway to Diploma"],
    fullOutcomes: [
       { title: "Foundation Knowledge", description: "Gain essential understanding of Electro-Homeopathy principles" },
       { title: "Health Awareness", description: "Develop skills to promote wellness in your community" },
       { title: "Community Support", description: "Contribute to community health initiatives and awareness" },
       { title: "Further Education", description: "Pursue D.E.M.S., B.E.M.S., or other healthcare programs" }
    ],
    featured: false,
    benefits: [
       { title: "Explore the Field", description: "Perfect for those wanting to explore holistic healthcare before committing to longer programs" },
       { title: "Short Duration", description: "Complete the program in just 6 months and gain valuable knowledge" },
       { title: "Highly Affordable", description: "Most cost-effective way to enter the field of alternative medicine" },
       { title: "No Prerequisites", description: "No prior medical knowledge or experience required - open to all" }
    ],
    syllabus: [
       { title: "Module 1: Introduction (Months 1-2)", items: ["History and philosophy", "Basic principles and concepts", "Understanding holistic healthcare", "Introduction to remedies", "Basic medical terminology"] },
       { title: "Module 2: Health & Wellness (Months 3-4)", items: ["Basic human anatomy and physiology", "Common health conditions", "Health and hygiene practices", "Nutrition and wellness", "Preventive healthcare basics"] },
       { title: "Module 3: Practical Application (Months 5-6)", items: ["Basic treatment awareness", "First aid essentials", "Patient interaction basics", "Community health awareness", "Final assessment"] }
    ],
    faqs: [
       { question: "Can I practice after completing C.E.M.S.?", answer: "C.E.M.S. provides foundational knowledge but does not qualify you as a licensed practitioner." },
       { question: "Can I pursue higher studies after C.E.M.S.?", answer: "Absolutely! C.E.M.S. serves as an excellent foundation for pursuing D.E.M.S. or B.E.M.S. programs." },
       { question: "Is the program suitable for working professionals?", answer: "Yes! The 6-month duration and flexible learning options make C.E.M.S. suitable for working professionals." },
       { question: "Will I receive a certificate?", answer: "Yes, upon successful completion, you will receive an official Certificate in Electro-Homeopathy Medicine." },
       { question: "What is the class schedule like?", answer: "We offer flexible batches including weekday and weekend options. Exact schedules are shared during admission." }
    ]
  }
];

export const degreeTypes = [
  { id: "BEMS", label: "Bachelor's", description: "4.5-year undergraduate program" },
  { id: "MD", label: "Master's", description: "2-year postgraduate program" },
  { id: "DEMS", label: "Diploma", description: "2-year professional diploma" },
  { id: "CEMS", label: "Certificate", description: "6-month foundation course" },
  { id: "PHD", label: "PhD", description: "Doctoral research program" }
];
