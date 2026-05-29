# Buildlish HRMS — Architecture

This document explains how the HRMS suite is organised, what each
sub-module owns, and the integration points other modules can hook into.

## 1. Umbrella + sub-modules (same pattern as `operations`)

The HRMS root manifest declares `submodules: true`, which tells the
`ModuleLoader` to recurse into `./modules/` and treat each child as a
first-class module. Child code is namespaced `hrms.{child}` so it never
collides with sibling umbrellas.

```
modules/hrms/
  manifest.json   { submodules: true }
  modules/
    employees/      → hrms.employees    (foundation — others depend on it)
    attendance/     → hrms.attendance
    leaves/         → hrms.leaves
    payroll/        → hrms.payroll
    recruitment/    → hrms.recruitment
```

Load order is dependency-resolved automatically:

1. `hrms.employees` — Department, JobPosition, Employee, EmploymentContract, EmployeeSkill
2. `hrms.attendance` (depends on employees) — Shift, Attendance, ShiftRoster
3. `hrms.leaves` (depends on employees) — LeaveType, LeaveAllocation, LeaveRequest, PublicHoliday
4. `hrms.payroll` (depends on employees + leaves + attendance) — SalaryComponent, SalaryStructure, StructureLine, PayrollRun, Payslip, PayslipLine
5. `hrms.recruitment` (depends on employees) — RecruitmentStage, JobOpening, Applicant, Interview

## 2. Employees — the system of record

### Three-way linkage
An `Employee` is bound to:
- **`users`** — the system login (nullable; not every employee logs in)
- **`contacts`** — the partner record (so expense reimbursements / payments resolve normally)
- **`hr_job_positions`** — the role they fill
- **`hr_departments`** — their org placement

### Departments are a tree, not a flat list
Self-FK plus materialised `path` column for fast subtree queries. Manager
of the dept is itself an Employee — so the leave-approval chain walks
`Employee.managerId` until it hits the dept manager.

### Contracts are versioned, salary lives on the contract
`Employee.workEmail / jobPositionId / departmentId` are the *current*
truth, but historical payslips must remain reproducible after a salary
change. So `salaryStructureId`, `wageAmount`, `noticePeriodDays`,
`annualLeaveDays` live on `hr_employment_contracts` — Payslip
references the contract id, not the employee's *now* state.

### Lifecycle state machine
`draft → onboarding → active → on_leave → notice → terminated`
(plus `retired`). Server actions emit on `eventBus`:
`employee:onboarding_started / activated / notice / terminated`.

## 3. Attendance — sessions, not punches

Each row in `hr_attendances` is one (check-in, check-out) pair. A day
with a lunch break out-and-in is two rows. Payroll aggregates by
`(employeeId, workDate)` so the row layout doesn't matter to downstream.

### Source field is open
`source` enum: `manual | web | mobile | biometric | badge | kiosk | integration`.
Biometric / badge devices push via the integration module to the same
table — there is no separate "device events" table to reconcile.

### Shift > Roster > Contract
Expected shift for a day is resolved in priority order:
1. Most-specific published `ShiftRoster` row covering the date
2. Else, `EmploymentContract.shiftId`
3. Else, no expectation (the day isn't a working day)

### Lateness / overtime
Computed from the shift's `startTime/endTime` + grace minutes +
`overtimeAfterMinutes`. The OT minutes feed payroll's `OT` component
via `Payslip.overtimeHours`.

## 4. Leaves — three-table model

| Table | What it represents |
|---|---|
| **`hr_leave_types`**         | Policy (accrual, max days, approval requirements, paid/unpaid) |
| **`hr_leave_allocations`**   | What the employee is entitled to in a period |
| **`hr_leave_requests`**      | An actual ask, draining an allocation |
| **`hr_public_holidays`**     | Non-working days for a country/region/company |

### Allocation modes
`fixed` (HR allocates at year start) · `accrual` (monthly job adds days) ·
`unlimited` (no balance check) · `on_demand` (request creates allocation
inline — useful for maternity/hajj where you don't pre-allocate).

### Approval workflow
`draft → submitted → manager_approved → approved` with optional HR
approval. Driven by `LeaveType.requiresManagerApproval` /
`requiresHrApproval` / `autoApprove`. Each transition emits on `eventBus`.

### Why request, allocation, and type are separate
- A type change (Annual → Annual+Carryover) should not touch existing requests
- A consumed request points to *which* allocation it drained (for audit)
- Carryover rolls last-year allocations into a new "carryover" allocation
  rather than mutating the original — full history is preserved

## 5. Payroll — formula-driven payslip computation

### Six tables, three layers

```
SalaryComponent  (BASIC, HRA, GOSI, TAX...) ─┐
                                              ├── StructureLine ── SalaryStructure
                                              ┘                    (KSA-Senior, US-W2…)

PayrollRun  ──→  Payslip  ──→  PayslipLine  (snapshot of each component's amount)
```

### Why snapshot lines on the payslip
A `PayslipLine` carries `code`, `name`, `componentType`, `rate`, `base`,
and the final `amount`. Even if the component is renamed or its rate
changes, the historical payslip stays interpretable forever.

### Compute methods
- `fixed`             — flat amount
- `percent_of_basic`  — `BASIC.amount * rate`
- `percent_of_gross`  — `gross_so_far * rate`
- `percent_of_component` — `<otherComponent>.amount * rate`
- `per_day`           — `amount * workedDays`
- `per_hour`          — `amount * workedHours` (or `overtimeHours` for OT)
- `formula`           — sandboxed JS expression with access to
  `{ employee, contract, basic, gross, taxable, workedDays, leaveDays, ... }`

### Run state machine
`draft → computed → verified → paid → posted`. On `paid`, the accounting
posting engine listens for `payroll_run:paid` and emits balanced
journal entries from each PayslipLine's `debitAccountCode` /
`creditAccountCode`.

### Statutory contributions (KSA GOSI example)
Two components per contribution: `GOSI_EMP` (`appearsOnPayslip: true`,
deducts from net) and `GOSI_COMP` (`appearsOnPayslip: false`, employer
share — feeds GL but isn't shown to the employee).

## 6. Recruitment — applicant pipeline

### Four tables
- **`hr_recruitment_stages`** — kanban columns, seeded with a 9-stage default (`New → Screen → Phone → Tech → Onsite → Offer → Hired / Rejected / Withdrawn`)
- **`hr_job_openings`** — recruitable instance of a JobPosition (re-opens get new openings)
- **`hr_applicants`** — candidate row, scored by humans and (optionally) AI
- **`hr_interviews`** — N per applicant, structured feedback + recommendation enum

### On-hire automation
`actionHire` flips Applicant to `hired` and emits `applicant:hired`.
Listeners in `hrms.employees` create the matching `Employee` +
`EmploymentContract` records (linkage stored on `Applicant.employeeId`).

### AI hooks (filled by agents in the `ai` module)
- `Applicant.aiMatchScore` (0..100)
- `Applicant.aiSummary` (one-paragraph LLM résumé summary)
- `Interview.score` is human; AI doesn't write it
- UTM tracking on Applicant for source attribution dashboards

## 7. Cross-cutting integration points

| Producer | Consumer | Event / Field |
|---|---|---|
| `hrms.attendance` | `hrms.payroll` | `Payslip.workedDays / overtimeHours` (aggregated from `hr_attendances`) |
| `hrms.leaves`     | `hrms.payroll` | `Payslip.leaveDays / unpaidLeaveDays` + `LeaveType.payrollCode` triggers `UNPAID_LEAVE` component |
| `hrms.leaves`     | `hrms.employees` | `Employee.leaveBalanceDays` recomputed on request approve/refuse |
| `hrms.recruitment`| `hrms.employees` | `applicant:hired` event → create Employee + Contract |
| `hrms.payroll`    | `accounting`     | `payroll_run:paid` → posting engine emits Journal Entry per PayslipLine |
| `hrms.employees`  | `operations.sales` | `Employee.partnerId` resolves the salesperson's partner for expense reimbursement |

## 8. What's not in v1 (next phases)

| Phase | Scope |
|---|---|
| 1 ✓ | All five sub-modules with comprehensive schemas, views, menus, i18n (en + ar), demo seeds |
| 2   | Payroll compute engine — listens for `payroll_run:compute_requested`, walks the StructureLine sequence, writes PayslipLines |
| 3   | Leave accrual cron — monthly job posts `LeaveAllocation` rows per `LeaveType.accrualPerMonth` |
| 4   | Attendance device adapters (Suprema, ZKTeco, badge readers) under the integrations module |
| 5   | Performance management sub-module — `hrms.performance` (goals, OKRs, review cycles, 360° feedback) |
| 6   | Expense claims sub-module — `hrms.expenses` (mileage, per-diem, reimbursement against payroll) |
| 7   | Self-service portal — employee-facing UI for leave, payslips, profile, recruitment referrals |
| 8   | AI hooks — applicant résumé summarisation, leave-fraud anomaly detection, payroll auto-reconciliation |

Each phase is additive — the schemas above are the contract everything else builds against.
