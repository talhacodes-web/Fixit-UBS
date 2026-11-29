import {
  BarChart3,
  Building2,
  ClipboardList,
  Clock3,
  FileText,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Target,
} from 'lucide-react'

export const benefits = [
  {
    title: 'Easy Complaint Submission',
    text: 'Report department-related problems through one centralized portal.',
    icon: Plus,
  },
  {
    title: 'Transparent Tracking',
    text: 'Check complaint status without repeatedly asking for updates.',
    icon: Search,
  },
  {
    title: 'Organized Administration',
    text: 'Help administrators review, prioritize, and manage student concerns.',
    icon: ShieldCheck,
  },
]

export const features = [
  {
    title: 'Simple Complaint Submission',
    text: 'Submit department-related complaints with a clear description, category, and relevant details.',
    icon: ClipboardList,
  },
  {
    title: 'Complaint Status Tracking',
    text: 'Follow the progress of your complaint through clear status updates.',
    icon: Clock3,
  },
  {
    title: 'Complaint Categorization',
    text: 'Organize complaints by issue type so administrators can review them efficiently.',
    icon: FileText,
  },
  {
    title: 'Priority Management',
    text: 'Help administrators identify urgent concerns and prioritize their response.',
    icon: Target,
  },
  {
    title: 'Centralized Complaint Management',
    text: 'Provide administrators with one place to review, organize, and manage student complaints.',
    icon: LayoutDashboard,
  },
  {
    title: 'Complaint Insights',
    text: 'Help identify recurring complaint categories and patterns that may require departmental attention.',
    icon: BarChart3,
  },
]

export const complaintCategories = [
  {
    title: 'Bathroom / Cleanliness',
    text: 'Bathroom cleanliness and sanitary concerns.',
    icon: Building2,
  },
  {
    title: 'Electrical Problems',
    text: 'Electrical faults and classroom power concerns.',
    icon: Settings,
  },
  {
    title: 'Furniture Problems',
    text: 'Damaged furniture and maintenance requests.',
    icon: Target,
  },
  {
    title: 'Internet / Computer Issues',
    text: 'Computer, network, and internet access concerns.',
    icon: Search,
  },
  {
    title: 'Classroom Infrastructure',
    text: 'Classroom equipment and infrastructure concerns.',
    icon: FlaskConical,
  },
]

export const audiences = [
  {
    title: 'For UBS Students',
    icon: GraduationCap,
    items: [
      'Report academic and departmental concerns.',
      'Submit complaints through a centralized portal.',
      'Track complaint progress.',
      'View relevant status updates.',
    ],
  },
  {
    title: 'For Supervisors, Staff and Admins',
    icon: ShieldCheck,
    items: [
      'Supervisors review complaints routed to their team and assign members.',
      'Staff Members manage only complaints assigned to their account.',
      'Admins monitor all teams, accounts, assignments, and progress.',
      'Record status updates and resolution notes in the shared workflow.',
    ],
  },
]
