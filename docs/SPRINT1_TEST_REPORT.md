
# Sprint 1 — Manual Test Report

## Project Information

Project: Smart Time & Leave Assistant
Client: Surge Global
Group: Group 8
Module: COMP50074 — Professional Practice and Project Management
Test Date: 17 December 2026

## Testing Objective

Verify that the core Sprint 1 timesheet and leave management features work correctly for Employee and Manager users.

## Test Results

| ID | Test Case | Expected Result | Observed Result | Status |
|---|---|---|---|---|
| TC-01 | Employee timesheet approval | Approved timesheet is visible to the employee | Approved status and recorded hours displayed | Pass |
| TC-02 | Manager approval inbox | Manager can view employee submissions | Requests and approval statuses displayed | Pass |
| TC-03 | Leave request validation | Valid dates and balances pass checks | 29 Dec 2026 validated as one working day | Pass |
| TC-04 | Manager leave review | Submitted request appears for manager review | Pending request and decision controls displayed | Pass |
| TC-05 | Leave approval and balance update | Approved leave reduces remaining balance | Balance changed from 13 to 12 days | Pass |
| TC-06 | Team availability calendar | Approved leave appears on the relevant date | Approved leave displayed in team calendar | Pass |

## Screenshot Evidence

- TC-01: sprint1-evidence/01_employee_approved_timesheet.png
- TC-02: sprint1-evidence/02_manager_approval_inbox.png
- TC-03: sprint1-evidence/03_leave_request_validation.png
- TC-04: sprint1-evidence/04_manager_leave_decision.png
- TC-05: sprint1-evidence/05_employee_leave_history.png
- TC-06: sprint1-evidence/06_team_availability_calendar.png

## Additional Tests Performed

The following workflows were also manually exercised during development:

- Authentication and role-based access restrictions
- Incorrect password rejection
- Timesheet rejection, correction and resubmission
- Leave request rejection with manager comments
- Overlapping leave request validation
- Recorded public holiday validation

Additional screenshot evidence is not included for these tests.

## Known Limitations

- AI-assisted timesheet suggestions are not implemented.
- Natural-language leave interpretation is not implemented.
- External Jira and calendar integrations are not implemented.
- Advanced workload and handover planning remain incomplete.
- HR and Leadership functions remain incomplete.
- Demo leave policies require client confirmation.

## Conclusion

The six documented manual test cases passed during Sprint 1 development.

The core Employee-to-Manager timesheet and leave approval workflows are functioning in the local development environment.

Further automated testing, security review and client acceptance testing are required before production deployment.
