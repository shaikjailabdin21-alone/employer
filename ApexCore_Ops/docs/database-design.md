# MongoDB Database Design

Database: `apexcore_ops` (automated tests use isolated in-memory MongoDB via `mongodb-memory-server`).

## Core Design Principles
- **Internal foreign keys** always reference MongoDB `ObjectId` (e.g., `Employee.user` → `User._id`).
- **Employee ID** (`FL-0001`, etc.) is a unique uppercase business identifier — never used as the internal join key.
- **No duplicate employee profiles**: Assessment metadata (Academy & Startup interest, Visit / Joining schedule) lives as optional subdocuments directly on the existing `Employee` record.
- **Null vs Zero semantics**: Optional numeric percentages and dates default to `null` so "Not recorded" is strictly distinguished from an explicit `0%`.
- **Historical record preservation**: No cascading deletes on employees, former team memberships, former leaders, former project memberships, policy version acknowledgements, exam results, or audit logs.

## All 16 Collections & Indexes

1. **`users`**: unique `email` (lowercase), unique `username` (lowercase), `role`, `isOwner`, `approvalStatus`, `isApproved`, `isActive`, `accountStatus`, `mustChangePassword`, `isTempPassword`, `sessionVersion`, hidden hashes (`passwordHash`, `refreshTokenHash`, `stepUpPasswordHash`), Step-up lockout fields.
2. **`employees`**: unique `user` (`ObjectId` ref `User`), unique `employeeId`, `fullName`, `email`, `phone`, `department`, `designation`, `joiningDate`, `employmentStatus`, `resignationDate`, `resignationReason`, `primaryTeam`, `teamHistory[]`, `address`, `emergencyContact`, `skills[]`, `notes`, optional **`academyStartupInterest`** (`academyInterestPercent` default `null`, `startupInterestPercent` default `null`, `interestLevel`, `careerPreferences`, `areasOfInterest[]`, `notes`, `updatedBy`, `updatedAt`), optional **`visitJoiningSchedule`** (`expectedVisitDate` default `null`, `expectedArrivalTime`, `actualArrivalDate` default `null`, `actualArrivalTime`, `status`, `notes`, `updatedBy`, `updatedAt`). Compound index `{ employmentStatus: 1, department: 1 }` and text index across name/ID/designation/email.
3. **`departments`**: unique `name`, unique `code`, `head` (ref `Employee`), `status`.
4. **`teams`**: unique `name`, unique `code`, `department`, `teamLeader`, `members[]`, `historicalMembers[]`, `formerLeaders[]`, `status`.
5. **`projects`**: unique `code`, `name`, `description`, `projectRole`, `purpose`, `technologies[]`, `githubUrl`, `projectUrl`, `owners[]`, `teams[]`, `status`, `progress`, `dueDate`, `documents[]` metadata.
6. **`projectmemberships`**: `project`, `employee`, `user`, `roleInProject`, `status` (`active`|`removed`|`former`), partial unique index on `{ project: 1, employee: 1 }` where `status: 'active'`.
7. **`certificates`**: `employee` (ref `Employee`), `user` (ref `User`), `title` (Certificate Name*), `issuer` (Issued By*), `notes` (optional Description), `file` metadata (`originalName`, `storedName`, `mimeType`, `sizeBytes`). Indexes `{ user: 1, createdAt: -1 }` and `{ createdAt: -1 }`. *(Legacy fields on existing documents remain untouched in MongoDB without data loss.)*
8. **`tests`**: unique `code`, `weekNumber`, `year`, `testDate`, `subjects[]` (`name`, `isEditableOther`, `topics[]`, `maxMarks`, `passingMarks`), `status`. Index `{ year: -1, weekNumber: -1 }`.
9. **`results`**: unique compound `{ test: 1, employee: 1 }`, `user`, `selectedSubjects[]`, `subjectScores[]` (`subjectId`, `subjectName`, `customSubjectLabel`, `topic`, `marksObtained`, `maxMarks`, `percentage`, `passingMarks`, `remarks`), `totalObtained`, `totalMax`, `percentage`, `grade`, `passed`, `status`, `overallRemarks`, `gradedBy`, `gradedAt`, `publishedAt`.
10. **`policies`**: unique `code`, `version`, `versionHistory[]`, `requiresAcknowledgement`, `status`.
11. **`policyacknowledgements`**: unique compound `{ policy: 1, policyVersion: 1, user: 1 }`.
12. **`requests`**: unique `ticketNumber`, `requester`, `category`, `priority`, `status`, `adminResponse`, `history[]`.
13. **`feedbacks`**: unique `referenceCode`, `submittedBy`, `isConfidential`, `status`, `adminResponse`.
14. **`notifications`**: partial unique unread deduplication index `{ recipient: 1, category: 1, title: 1, targetType: 1, targetId: 1 }` where `isRead: false`.
15. **`auditlogs`**: immutable append-only log, Mongoose pre-hooks throwing `AUDIT_LOG_IMMUTABLE` on update/delete operations, unique `entryHash`, `previousHash`, `timestamp`.
16. **`backups`**: unique `backupId`, unique `filename`, `algorithm`, `iv`, `authTag`, `ciphertextChecksum`, `plaintextChecksum`, `retentionProtected`, `status`.
