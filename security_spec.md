# ThinkLab Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Private Workspace)**: Every document under `/users/{userId}` and its subcollections (`sessions`, `assessments`, `exercises`, `skillProfiles`, `roadmapItems`, `motionSources`) must only be readable and writable by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Identity Integrity**: Every created or updated document containing `uid` or `userId` must match `request.auth.uid` and remain immutable across updates.
3. **Append-Only Assessments**: Documents in `/users/{userId}/assessments/{assessmentId}` cannot be mutated to alter `skill`, `weaknessLabel`, `evidenceQuote`, `explanation`, `severity`, `confidence`, `gapType`, `promptVersion`, `model`, or `createdAt`. Updates are strictly limited to contesting a finding (`isDisputed` transitioning from `false` to `true` with a bounded `disputeReason`).
4. **Parent Verification (Master Gate)**: Subcollection document creation verifies that the parent `/users/{userId}` profile exists (or is created atomically alongside it), preventing orphaned writes.
5. **Path ID & Size Hardening**: Every document ID path variable matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string and list field has explicit upper bounds to prevent resource exhaustion.
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Cross-User Profile Read/Write**: User A (`uidA`) attempts `get`/`update` on `/users/uidB` or `/users/uidB/sessions/s1`.
2. **Unauthenticated Access**: Unauthenticated caller (`request.auth == null`) attempts to read or write any `/users/{userId}/...` document.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a session or profile.
4. **UID Spoofing on Create**: User A creates `/users/uidA/sessions/s1` with payload `userId: "uidB"`.
5. **Shadow / Ghost Field Injection**: User A creates `/users/uidA` with an unexpected extra key `isAdmin: true` or `role: "admin"`.
6. **ID Poisoning**: User A attempts to create `/users/uidA/sessions/invalid..id$$` or a 500-char document ID.
7. **Timestamp Spoofing**: User A creates a session with backdated `createdAt: Timestamp(2020-01-01)`.
8. **Assessment Score / Quote Tampering**: User A attempts to `update` an existing `/users/uidA/assessments/a1` to rewrite `weaknessLabel` or `evidenceQuote`.
9. **Assessment Double-Contest / Un-Contest**: User A attempts to `update` an already disputed assessment to set `isDisputed: false`.
10. **Immutable Owner Mutation**: User A attempts to `update` a session changing `userId` or `createdAt`.
11. **Unbounded Array / String DoS**: User A submits `arguments` with 100 items or `motionText` of 10,000 characters.
12. **Blanket Collection Listing by Non-Owner**: User A runs a `list` query on `/users/uidB/assessments` or `/users`.
