# InnoLab Firestore Security Specification

## 1. Data Invariants
1. **Identity & PII Isolation**: A student profile in `/users/{uid}` (containing `email` and `phone`) may only be read by the owning user (`request.auth.uid == uid`) or verified staff/admin.
2. **No Self-Assigned Privileges**: A user cannot create or modify `/staff/{uid}` or set `status: 'blocked'` / admin flags on `/users/{uid}`.
3. **One Concurrent Open Visit**: An attendance log cannot be created without atomically creating `/openVisits/{studentId}` pointing to `logId`, and `/openVisits/{studentId}` cannot be deleted unless the corresponding `/attendance/{logId}` has `checkOut == request.time`.
4. **Immutable Audit Fields & Server Timestamps**: On `/attendance/{logId}`, `studentId`, `checkIn`, and `createdAt` are immutable after creation, and `checkIn`, `checkOut`, and `createdAt` must equal `request.time`.
5. **Bounded Payloads & Valid IDs**: All document IDs (`uid`, `logId`, `phoneKey`, `docId`, `noticeId`, `sectionId`, `slotId`) must pass `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`), and all strings/arrays have explicit `.size()` bounds.

## 2. The "Dirty Dozen" Payloads (Expected `PERMISSION_DENIED`)
1. Unauthenticated read on `/users/{uid}` -> `PERMISSION_DENIED`
2. Student A reading Student B's `/users/{otherUid}` PII -> `PERMISSION_DENIED`
3. Student self-registering with `status: "blocked"` or extra shadow field `isAdmin: true` -> `PERMISSION_DENIED`
4. Student updating `/users/{uid}` to change `email`, `status`, or `createdAt` -> `PERMISSION_DENIED`
5. Unverified email account attempting write on `/users/{uid}` -> `PERMISSION_DENIED`
6. Path variable ID poisoning (1,500-char document ID or invalid characters) on `/users/{uid}` -> `PERMISSION_DENIED`
7. Student creating `/attendance/{logId}` with `studentId` set to another student's UID -> `PERMISSION_DENIED`
8. Student creating `/attendance/{logId}` without atomic `/openVisits/{uid}` batch write -> `PERMISSION_DENIED`
9. Student creating `/attendance/{logId}` with spoofed client timestamp `checkIn` != `request.time` -> `PERMISSION_DENIED`
10. Student updating `/attendance/{logId}` after `checkOut` is already set (terminal state bypass) -> `PERMISSION_DENIED`
11. Student writing to `/staff/{uid}`, `/settings/lab`, `/sections/{id}`, `/timeSlots/{id}`, or `/notices/{id}` -> `PERMISSION_DENIED`
12. Student running an unscoped `list` query on `/attendance` without filtering `studentId == request.auth.uid` -> `PERMISSION_DENIED`
