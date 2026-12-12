# Gym CRM Security Specification (Phase 0)

## 1. Data Invariants
1. **Role Integrity**: Non-admin users cannot self-assign `owner` or `trainer` roles in `/users/{userId}`; only an existing admin (`jarifhudaangon@gmail.com` with verified email or `/admins/{uid}`) may elevate roles or manage `/admins/{uid}`.
2. **PII Isolation**: Emails and phone numbers in `/users/{userId}/private/{docId}` are readable and writable only by the owning user or verified admin. `/members/{memberId}` contains PII and is restricted to the owner (`uid`), assigned trainer (`assignedTrainerId`), or verified admin.
3. **Class Booking Integrity**: A `/bookings/{bookingId}` document cannot exist without a valid parent `/classes/{classId}` document, and `memberUid` must equal `request.auth.uid`. Cancelled bookings are terminal for members.
4. **Workout & Diet Ownership**: Members can only create or update their own `/mealLogs/{mealLogId}` and update progress/notes on their own `/workouts/{workoutId}`. Trainers can manage workouts for assigned students.
5. **Temporal & ID Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds, all arrays enforce `.size() <= MAX`, and `createdAt`/`updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Role Escalation on Registration**: Member creates `/users/{uid}` with `role: "owner"`. -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Meal Log**: Member writes `/mealLogs/{id}` with extra ghost field `isVerified: true`. -> `PERMISSION_DENIED`.
3. **Spoofed Admin Email without Verification**: User with `email: "jarifhudaangon@gmail.com"` and `email_verified: false` tries to list `/members`. -> `PERMISSION_DENIED`.
4. **Cross-Tenant PII Read**: Member A calls `get` on `/members/{memberB}` or `/users/{memberB}/private/info`. -> `PERMISSION_DENIED`.
5. **Unscoped List Query on PII**: Non-admin queries `/attendance` without scoping to own `memberUid`. -> `PERMISSION_DENIED`.
6. **Orphan Class Booking**: Member creates `/bookings/{id}` referencing nonexistent `classId: "ghost_class"`. -> `PERMISSION_DENIED`.
7. **Terminal State Bypass**: Member updates a `'cancelled'` booking back to `'confirmed'`. -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Client writes to `/mealLogs/` with 200-char ID or `/` / spaces. -> `PERMISSION_DENIED`.
9. **Identity Spoofing on Review**: Member creates `/reviews/{id}` with `authorUid: "other_user"`. -> `PERMISSION_DENIED`.
10. **Immutable `createdAt` Tampering**: Member updates `/mealLogs/{id}` and mutates `createdAt`. -> `PERMISSION_DENIED`.
11. **Type/Value Poisoning on Update**: Member updates `/reviews/{id}` setting `rating: 99` or 2KB comment. -> `PERMISSION_DENIED`.
12. **Unbounded Array Flood**: Member creates `/mealLogs/{id}` with 50 `items` entries (max 20). -> `PERMISSION_DENIED`.
