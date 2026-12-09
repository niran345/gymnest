# GymNest API

Both servers share one contract: the Spring Boot API in `backend/` (Java 21) and the zero-dependency Node API in `mock-api/`.

Every call except `/api/health` needs the header `X-API-Key: <GYMNEST_API_KEY>` when a key is set.

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/health` | – | `{ "status": "UP", "app": "GymNest" }` |
| GET | `/api/workspace` | – | The whole gym (`gym`, `plans`, `members`, `payments`, `checkins`, `classes`, `bookings`, `leads`, `staff`), or 404 |
| PUT | `/api/workspace` | The whole gym | `{ ok, savedAt, members }`. 400 unless it has `gym` and `members` |
| GET | `/api/summary` | – | `{ activeMembers, frozen, checkinsToday, overdue, overdueAmount, dueSoon, mrr, revenueThisMonth, … }` |
| POST | `/api/checkins` | `{ "code": "GN-1001" }` | 200 `{ ok: true, member, status, reasons }`, 403 when refused (frozen, cancelled, no credits, overdue past grace days), 404 for an unknown code |

## Door scanners and turnstiles
`POST /api/checkins` follows the same rules as the front desk, so a QR door reader, turnstile or a second kiosk can call it directly. Open the door on HTTP 200 and show `reasons` on 403.

```bash
curl -X POST https://api.your-gym.com/api/checkins \
  -H "X-API-Key: $KEY" -H "Content-Type: application/json" -d '{"code":"GN-1001"}'
```

## Data model (short)
- **member**: `id, code, first, last, email, phone, planId, start, status (active|frozen|cancelled), renewal (YYYY-MM-DD), credits, waiver, birthday, emergency, goal, notes`
- **plan**: `id, name, price, period (week|month|quarter|year|pack), credits`
- **payment**: `id, memberId, planId, amount, date, method, covers, note`
- **checkin**: `id, memberId, at (local YYYY-MM-DDTHH:mm:ss)`
- **class**: `id, name, day (0 = Sunday), time, duration, capacity, coach, room`
- **booking**: `id, session ("classId@YYYY-MM-DD"), memberId, status (booked|waitlist|attended|no_show|cancelled)`
