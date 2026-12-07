/*
 * TEAM CONFIGURATION
 *
 * Team and course information shown on the About page and in the footer.
 * Every place on the website that shows this information reads from this
 * single file, so you never have to hunt through components.
 */

export const team = {
  members: [
    {
      name: "Gnanendra V",
      rollNo: "1BM26CS572-T",
      role: "Team Lead, UI/UX & front-end architecture",
      contribution:
        "Designed wireframes, built the workspace layout, chat & flashcard modules.",
    },
    {
      name: "Chaithanya J",
      rollNo: "1BM26CS408-T",
      role: "Front-end developer, study tools",
      contribution:
        "Implemented quiz, exam-prep and study-notes modules with the demo engine.",
    },
    {
      name: "Navyashree C",
      rollNo: "1BM26CS411-T",
      role: "Front-end developer, dashboard & auth",
      contribution:
        "Built the study dashboard, focus timer and sign-in / sign-up flows.",
    },
    {
      name: "Preetish Asthana",
      rollNo: "1BF25CS192",
      role: "Documentation & testing",
      contribution:
        "Prepared project documentation, test plan and presentation slides.",
    },
  ],

  guide: "Prof. Fouzia Anjum S",
  department: "Department of Computer Science & Engineering",
  college: "BMS College of Engineering (BMSCE)",
  course: {
    title: "Full Stack Development",
    code: "26CS3AEFSD",
    semester: "Semester 3",
  },
} as const;

export type TeamMember = (typeof team.members)[number];
