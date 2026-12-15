# Sprint 1 Backlog — Group 8

**Project:** Smart Time & Leave Assistant  
**Client:** Surge Global  
**Module:** COMP50074  
**Sprint goal:** Build the core employee-to-manager time and leave workflow with role-based access.

> **Important:** This is a planning backlog, not evidence that the features were implemented. Mark an item Done only after review, tests, and actual proof.

| ID | Task | MoSCoW | Evidence needed |
| --- | --- | --- | --- |
| S1-01 | Set up Git repository, React frontend and Express backend | Must | Repository, working local start and health check |
| S1-02 | Implement PostgreSQL schema and demo data | Must | Schema, constraints, successful migration |
| S1-03 | Implement secure login and role permissions | Must | Valid/invalid login and forbidden-access tests |
| S1-04 | Implement manual timesheet recording and editing | Must | Create and update own draft entries |
| S1-05 | Implement timesheet submission and manager approval | Must | Submission/approval flow, persisted decisions |
| S1-06 | Implement leave request and leave balance checking | Must | Valid requests and invalid/over-balance cases |
| S1-07 | Implement manager leave approval and rejection | Must | Status changes recorded and employee notified in UI |
| S1-08 | Implement basic security and validation tests | Must | Test case list and real run results |
| S1-09 | Build employee dashboard | Should | Personal summary with correct data |
| S1-10 | Build team availability calendar | Should | Approved leave appears by team |
| S1-11 | Build basic projects and assigned-task view | Should | User only sees permitted assignments |
| S1-12 | Prepare Sprint 1 demo and Agile evidence | Must | Demo script, real stand-up notes and screenshots |

## Acceptance criteria for Sprint 1

- A permitted employee can log in and view their own records.
- Employee can create/edit draft timesheet entries and submit for review.
- Only the correct manager can approve/reject assigned employee submissions.
- Employee can request leave with valid dates and an available balance.
- Leave requests move through appropriate pending/approved/rejected states.
- The application validates fields and prevents unauthorized actions.
- Basic team availability, personal dashboard and project assignment views are included where capacity permits.
- Tests and demonstrations use fabricated or explicitly authorized data.

## Earlier design work already prepared

- Submitted original Group 8 project plan.
- SRS draft v0.1 with FR-01 through FR-10; still pending client decisions.
- Challenge map / long-term goal and Crazy 4s sketches.
- Overall five-role UML use case diagram (notation review needed).
- Core, Leave, and Smart database ERDs and data dictionary.
- 22 role-specific low-fidelity wireframes and corresponding Figma layouts.

These are **planning/design artifacts**, not evidence of finished frontend/backend features.

## Sprint 2 (not in Sprint 1 scope)

AI-assisted timesheet suggestions from authorized tool activities; natural-language leave parsing; advanced capacity balancing and handovers; optional integrations; advanced HR/project/leadership reporting.

## Definition of Done (proposed)

Implementation committed to GitHub, functionality works with permitted demo data, relevant tests pass, role permissions are checked, and evidence and task state are updated.

## Team and Scrum process

- Feature-design responsibilities: AbdurRahman — timesheets; Rashma — leave; Parakrama — manager approvals; Adithya — capacity.
- Scrum Master and Product Owner: **not confirmed**.
- Team members must confirm code-task owners, sprint dates, actual stand-up minutes and client-approved business rules.
