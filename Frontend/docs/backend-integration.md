# Backend integration handoff

The student dashboard currently uses in-memory mock data only. No API calls,
authentication, database, local storage, or session storage are implemented.

## Current mock-data sources

| Area | Mock source | State boundary |
| --- | --- | --- |
| Complaints | `src/data/studentDashboard.js` | `src/context/ComplaintContext.jsx` |
| Notifications | `src/data/studentNotifications.js` | `src/context/NotificationContext.jsx` |
| Profile | `src/pages/student/ProfilePage.jsx` | `ProfilePage` local state |

Presentation components consume these boundaries through:

- `src/hooks/useComplaints.js`
- `src/hooks/useNotifications.js`

When backend services are introduced, page components should continue using
these hooks rather than importing API clients directly.

## Complaint contract

The API should provide or accept the following fields:

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Public complaint identifier, for example `CMP-1008`. |
| `title` | string | Student-provided complaint title. |
| `category` | string | Department complaint category. |
| `description` | string | Full complaint description. |
| `location` | string | Relevant room, building, or department location. |
| `attachmentUrl` | string or null | URL returned after secure file upload. |
| `status` | enum | `In review`, `In progress`, or `Resolved` for the current UI. |
| `priority` | enum | Backend-controlled priority such as `Low`, `Medium`, or `High`. |
| `createdAt` | ISO date string | Creation timestamp. |
| `updatedAt` | ISO date string | Latest status or content update. |
| `history` | array | Timeline entries with status, note, actor role, and timestamp. |

`statusTone`, display-formatted dates, and similar presentation values should
remain UI-derived values rather than database fields.

## Student contract

The profile UI currently needs:

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Authenticated student identifier. |
| `name` | string | Editable display name if allowed by policy. |
| `email` | string | Verified student or university email. |
| `department` | string | Department assigned by the backend. |
| `role` | enum | Backend-authorized role; public signup must remain student-only. |

The frontend must not infer or grant administrator permissions from client
state.

## Notification contract

Notifications should provide:

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | Notification identifier. |
| `complaintId` | string or null | Related complaint when applicable. |
| `title` | string | Short notification heading. |
| `message` | string | Notification body. |
| `createdAt` | ISO date string | Notification timestamp. |
| `readAt` | ISO date string or null | Null means unread. |

The current `read` boolean is a presentation-friendly mock equivalent.

## Replacement points

1. Replace the initial state and `addComplaint` implementation in
   `ComplaintContext.jsx` with complaint query and mutation services.
2. Keep `useComplaints` as the page-facing interface while adding loading,
   error, pagination, and refresh states.
3. Replace notification mutations in `NotificationContext.jsx` with
   authenticated read and mark-read requests.
4. Replace profile local state in `ProfilePage.jsx` with a profile query and
   update mutation.
5. Normalize API responses at the data boundary so tables, badges, and
   timelines do not depend on transport-specific field names.

The current mock implementation should remain usable for UI development until
these services are available.
