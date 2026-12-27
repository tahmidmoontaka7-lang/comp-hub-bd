# Project Rules: Bangladesh Competition & Olympiad Platform

- Stack: Next.js (App Router), TypeScript (strict), Tailwind CSS, PostgreSQL, Prisma, Zod.
- Architecture: Modular monolith under `src/modules/<feature>` (schema, service, repository). Keep route handlers thin.
- Scale rules:
  - Never use OFFSET pagination on public lists; always use cursor-based pagination (`registrationDeadline`, `id`).
  - Always validate API inputs with Zod and return consistent JSON errors (`{ error: { code, message } }`).
  - Store all timestamps in UTC in PostgreSQL; display and parse user-entered deadlines in `Asia/Dhaka` (+06:00).
- Moderation & Trust:
  - Community submissions always start with `status = 'PENDING'`. Only `ADMIN`, `MODERATOR`, or verified `ORGANIZER` posts can become `APPROVED`.
  - Log moderation actions (`APPROVE`, `REJECT`, `EDIT`) in `AuditLog`.
- Reminders:
  - Every reminder job must use a unique `idempotencyKey` (`reminderId:windowType`) to prevent duplicate alerts.
