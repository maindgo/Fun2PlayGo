# Fun2PlayGo Admin Control Center — Security Specification

## Data Invariants
1. Only a verified Google account matching `milanacharya9999224925@gmail.com` (or an explicitly created `/admins/{uid}` document) satisfies `isAdmin()`.
2. Anonymous players never register, never provide names/emails, and cannot read/list other players, sessions, clicks, restrictions, APK version history, or admin logs.
3. Remote config documents (`/config/game`, `/config/apk`) are publicly readable via single-document `get`, and writable strictly by verified admins.
4. Announcements are publicly readable only when `status == 'published'`.
5. `/restrictions/{anonId}` is writable strictly by admins so restricted anonymous players cannot lift their own restrictions.
6. `/adminLogs/{logId}` is append-only by admins (`update` and `delete` permanently denied).
7. `/apkClicks/{clickId}` is append-only by anonymous players (`update` denied; read/list/delete admin-only).
8. Every write validates strict keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly()` on update), field types, string `.size()` bounds, ID regexes (`^[a-zA-Z0-9_\-]+$`), and server timestamps (`request.time`).

## Dirty Dozen Adversarial Payloads
1. Unauthenticated write to `/config/game` setting `maintenanceMode: true`.
2. Non-admin verified Google user writing to `/config/apk` with an attacker APK URL.
3. Spoofed admin email token where `email == 'milanacharya9999224925@gmail.com'` and `email_verified == false`.
4. Authenticated non-admin attempting self-promotion by writing `/admins/{uid}`.
5. Anonymous player attempting `list` on `/players`, `/sessions`, `/apkClicks`, or `/adminLogs`.
6. Anonymous player injecting a shadow field (`isAdmin: true`) into `/players/{anonId}`.
7. Anonymous player forging `firstSeenAt` or `lastSeenAt` with a backdated client timestamp.
8. Anonymous player trying to create or delete `/restrictions/{anonId}` to unban themselves.
9. Anonymous player attempting to mutate `/players/{anonId}` with `deviceType: "hacked"` or 100KB `browser` string.
10. Anonymous player updating `/apkClicks/{clickId}` or admin deleting `/adminLogs/{logId}`.
11. Unauthenticated user reading a `draft` or `scheduled` document from `/announcements/{id}`.
12. Poisoned document ID (`../../bad id` or 500-char string) on `/players/{anonId}`.
