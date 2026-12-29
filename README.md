# SolarCare – Preventive Maintenance Management Mobile Application

SolarCare is an Android-based preventive maintenance management mobile application designed to help manage maintenance activities, personnel assignments, task submissions, photo evidence, and reported maintenance issues.

## Project Information

| Details | Description |
|---|---|
| Project Name | SolarCare |
| Course | IT 313 – Mobile Programming |
| Developer | Jannah Rodynn Elbambo |
| Development Type | Individual Project |
| Platform | Android |

## Features

### Site Engineer

- **Dashboard** – View maintenance task statistics and reported issues.
- **Maintenance Scheduling** – Create and manage maintenance schedules.
- **Task Assignment** – Assign maintenance activities to Utility Personnel.
- **Submission Review** – Review completed checklists and submitted photo evidence.
- **Issue Management** – Review reported issues and update their status.
- **Maintenance Monitoring** – Monitor task completion and maintenance progress across designated areas.

### Utility Personnel

- **Dashboard** – View assigned maintenance tasks and their progress.
- **Assigned Tasks** – View task instructions, areas, deadlines, and statuses.
- **Digital Checklist** – Complete maintenance activity checklists.
- **Photo Evidence** – Capture photos or select images from the gallery.
- **Task Submission** – Submit completed maintenance activities for review.
- **Issue Reporting** – Report maintenance problems with descriptions and photo attachments.

## Technology Stack

| Technology | Purpose |
|---|---|
| React Native | Mobile application development |
| Expo | Development and application building |
| TypeScript | Programming language |
| Supabase | Backend services |
| PostgreSQL | Database |
| Supabase Authentication | User authentication |
| Supabase Storage | Maintenance photo storage |
| React Navigation | Screen navigation |
| Expo Image Picker | Camera and gallery access |
| Git and GitHub | Version control and source code hosting |
| EAS Build | Android application build |

## Application Architecture

```text
React Native + Expo + TypeScript
              |
              v
     Supabase Backend Services
              |
              v
 Supabase Authentication and
    PostgreSQL Database
              |
              v
       Supabase Storage
```

## Installation and Setup

### Prerequisites

- Node.js
- npm
- Git
- Android device or emulator
- Supabase project

### 1. Clone the Repository

```bash
git clone https://github.com/elbambojannahrodynn0-stack/IT313_Elbambo_Jannah_SolarCare.git
```

### 2. Open the Project Folder

```bash
cd IT313_Elbambo_Jannah_SolarCare
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root using `.env.example` as your reference.

Add your own Supabase project credentials:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

**Important:** Do not upload your `.env` file or expose your private credentials.

### 5. Start the Application

```bash
npx expo start
```

Follow the Expo instructions to run the application on an Android device or emulator.

## Testing

The application was tested using an Android emulator with the following functional tests:

- User login and invalid login validation
- User registration and form validation
- Role-based navigation
- Maintenance scheduling
- Task assignment and synchronization
- Digital checklist completion
- Photo capture and gallery selection
- Photo evidence upload and retrieval
- Maintenance task submission
- Submission review and revision
- Task resubmission
- Issue reporting and status updates
- Dashboard statistics and maintenance monitoring

## Application Screenshots

### Site Engineer Interface

**1. Dashboard**

![Site Engineer Dashboard](./screenshots/engineer-dashboard.webp)

**2. Maintenance Scheduling**

![Maintenance Scheduling](./screenshots/engineer-maintenance-scheduling.webp)

**3. Task Assignment**

![Task Assignment](./screenshots/engineer-task-assignment.webp)

**4. Submission Review**

![Submission Review](./screenshots/engineer-submission-review.webp)

**5. Issue Management**

![Issue Management](./screenshots/engineer-issue-management.webp)

**6. Maintenance Monitoring**

![Maintenance Monitoring](./screenshots/engineer-maintenance-monitoring.webp)

### Utility Personnel Interface

**1. Dashboard**

![Utility Personnel Dashboard](./screenshots/utility-dashboard.webp)

**2. Assigned Maintenance Tasks**

![Assigned Maintenance Tasks](./screenshots/utility-assigned-tasks.webp)

**3. Digital Checklist**

![Digital Checklist](./screenshots/utility-digital-checklist.webp)

**4. Photo Evidence**

![Photo Evidence](./screenshots/utility-photo-evidence.webp)

**5. Task Submission**

![Task Submission](./screenshots/utility-task-submission.webp)

**6. Issue Reporting**

![Issue Reporting](./screenshots/utility-issue-reporting.webp)

## Android Build

The Android application was built using Expo Application Services (EAS).

**EAS Project:**

https://expo.dev/accounts/rodynn/projects/SolarCare

**Latest Successful APK Build:**

https://expo.dev/accounts/rodynn/projects/SolarCare/builds/78be42ea-032e-4950-91a3-5687803c4eab

## GitHub Repository

https://github.com/elbambojannahrodynn0-stack/IT313_Elbambo_Jannah_SolarCare

## Data Privacy and Security

SolarCare uses Supabase Authentication for account management and Supabase services for application data and photo storage.

Environment variables containing project credentials are excluded from the Git repository. Users should not share account passwords or private access keys.

---

**Developed by Jannah Rodynn Elbambo**

*SolarCare – Preventive Maintenance Management System*