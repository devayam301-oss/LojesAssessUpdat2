# Security Specification — DevAMathLab Cloud Sync & Team Collaboration

## 1. Data Invariants
1. **Owner Sovereignty**: Only verified email `devayam301@gmail.com` (`request.auth.token.email_verified == true`) is Owner/Admin. Only Owner may invite/revoke collaborators in `/teamMembers`, delete `/lessons`, change lesson `drawScript`, or toggle `isTeamEditable` / `collaboratorEmails`.
2. **Invite-Only Collaborator Access**: An authenticated user who is not Owner MUST have an active document at `/teamMembers/{sanitizedEmail}` (`active == true`, `role == 'collaborator'`, `email == request.auth.token.email.lower()`) to create new storyboards or update team-editable lessons.
3. **PII Isolation**: `/users/{userId}` and `/teamMembers/{memberId}` do not permit blanket `isSignedIn()` reads or lists. Collaborators may only `get` their own `/teamMembers/{selfMemberId}` document.
4. **Tiered Updates & Immutable Ownership**: Collaborator updates to `/lessons/{lessonId}` are restricted via `affectedKeys().hasOnly(['title', 'steps', 'fontStyle', 'boardTheme', 'stepFontSize', 'autoHideQuestion', 'lastEditedByEmail', 'lastEditedByName', 'updatedAt'])`. `ownerUid`, `ownerEmail`, `createdAt`, `drawScript`, `isTeamEditable`, and `collaboratorEmails` remain untouched.
5. **Server Timestamps & Bounded Payloads**: `createdAt == request.time`, `updatedAt == request.time`, `steps` bounded `1..150` with map entry validation, `collaboratorEmails` bounded `<= 30`, `drawScript <= 60000`, `title <= 500`, and IDs constrained to `^[a-zA-Z0-9_\-]+$`.

## 2. "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Auth token `{ email: 'devayam301@gmail.com', email_verified: false }` attempts read/write on `/teamMembers` or `/lessons`.
2. **Self-Invite Privilege Escalation**: Non-owner authenticated user writes `/teamMembers/attacker_gmail_com` with `{ role: 'collaborator', active: true }`.
3. **Cross-User PII Read**: Collaborator A calls `get('/users/<ownerUid>')` or `list('/teamMembers')`.
4. **Collaborator Modifying `drawScript`**: Active collaborator runs `update` on `/lessons/{id}` modifying `drawScript` alongside `steps`.
5. **Collaborator Deleting Master Lesson**: Active collaborator calls `delete` on `/lessons/{id}`.
6. **Shadow Ghost Field Injection**: User includes `isAdmin: true` or `extraField: 'x'` in `/users/{uid}` or `/lessons/{id}` create/update.
7. **Timestamp Forgery**: Client sends `createdAt: Timestamp(2020-01-01)` or backdated `updatedAt`.
8. **ID Poisoning**: Client writes `/lessons/../../../etc/passwd` or 500-char doc ID.
9. **Owner Spoofing**: Collaborator creates `/lessons/{id}` setting `ownerUid` to someone else's UID or `ownerEmail` to Owner's email.
10. **Blanket Query Scraping**: Non-invited user calls `list('/lessons')` or collaborator lists lessons where `resource.data.isTeamEditable == false` or their email is not in `resource.data.collaboratorEmails`.
11. **Denial of Wallet Oversized Payload**: Client writes `steps` with 200 items or `drawScript` > 60KB or `title` > 500 chars.
12. **Unassigned Collaborator Write**: Removed collaborator (`active: false`) attempts `create` or `update` on `/lessons/{id}`.
