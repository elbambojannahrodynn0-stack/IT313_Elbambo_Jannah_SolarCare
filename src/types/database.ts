export type UserRole = 'site_engineer' | 'utility_personnel';

export type MaintenanceActivity =
  | 'Solar Module Cleaning'
  | 'Grass Cutting'
  | 'Under-table Cleaning';

export type TaskStatus =
  | 'pending'
  | 'in_progress'
  | 'submitted'
  | 'completed';

export type ScheduleStatus =
  | 'scheduled'
  | 'in_progress'
  | 'completed';

export type SubmissionStatus =
  | 'submitted'
  | 'reviewed'
  | 'needs_revision';

export type IssueStatus =
  | 'reported'
  | 'in_progress'
  | 'resolved';

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

export interface MaintenanceSchedule {
  id: string;
  activity: MaintenanceActivity;
  area: string;
  scheduled_date: string;
  description: string | null;
  status: ScheduleStatus;
  created_by: string;
  created_at: string;
}

export interface MaintenanceTask {
  id: string;
  schedule_id: string | null;
  assigned_to: string;
  assigned_by: string;
  activity: string;
  description: string | null;
  area: string;
  deadline: string;
  status: TaskStatus;
  created_at: string;
}

export interface MaintenanceSubmission {
  id: string;
  task_id: string;
  submitted_by: string;
  submission_status: SubmissionStatus;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface ChecklistResponse {
  id: string;
  submission_id: string;
  item_description: string;
  is_completed: boolean;
}

export interface SubmissionPhoto {
  id: string;
  submission_id: string;
  storage_path: string;
  uploaded_at: string;
}

export interface MaintenanceIssue {
  id: string;
  reported_by: string;
  description: string;
  area: string;
  status: IssueStatus;
  reported_at: string;
  updated_at: string;
}

export interface IssuePhoto {
  id: string;
  issue_id: string;
  storage_path: string;
  uploaded_at: string;
}
