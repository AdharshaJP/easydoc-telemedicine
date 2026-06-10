# EasyDoc — Telemedicine Appointment Booking Platform

A full-stack telemedicine platform for real-time doctor-patient appointment booking with distributed concurrency control, async event processing, and production observability.

---

## Features

- **Appointment Booking** — Patients browse available doctors by specialty and book 30-minute slots
- **Real-Time Updates** — Slot availability pushed live via WebSocket; no refresh needed
- **AI Doctor Recommendation** — FastAPI service recommends the best-fit doctor based on current load and queue length
- **Emergency Booking** — Patients raise emergency appointments; doctors receive instant WebSocket alerts
- **Video Consultations** — Jitsi meeting links auto-generated for every confirmed appointment
- **Slot Reservation** — Redis-backed 5-minute hold before confirming a booking, preventing phantom availability
- **Async Notifications** — Booking and cancellation events published to RabbitMQ and consumed by notification service

---

## Technical Highlights

### Concurrency Bug Discovery and Fix

During load testing, 3 out of 10 concurrent users successfully booked the same slot — a slot that should only allow 1 booking.

**Root cause:** Hibernate's L1 (session) cache was returning a stale `AVAILABLE` status to transactions that had already waited for a PostgreSQL `SELECT FOR UPDATE` row lock. The lock was acquired correctly at the DB level, but `findByIdForUpdate()` returned the in-memory cached entity instead of re-reading from the database — so all waiting transactions saw the pre-lock status and proceeded to book.

**Fix:** Replaced `slotRepo.findByIdForUpdate()` with `entityManager.refresh(slot, LockModeType.PESSIMISTIC_WRITE)`, which bypasses the L1 cache and forces a fresh database read atomically with lock acquisition.

**Result:** Exactly 1 booking succeeds, all concurrent attempts correctly blocked.

### Distributed Architecture

```
React Frontend
      │
   nginx (reverse proxy)
      │
Spring Boot Backend ──── PostgreSQL (appointments, slots, users)
      │                       │
      ├── Redis           SELECT FOR UPDATE (row-level locking)
      │   └── Slot reservations with TTL auto-expiry
      │
      ├── RabbitMQ
      │   └── Booking / cancellation event pipeline
      │
      └── FastAPI AI Service
          └── Doctor recommendation by load + queue score
```

---

## Load Test Results

| Metric | Result |
|---|---|
| Concurrent throughput | 42 req/sec (10 parallel clients) |
| Race condition prevention | 1 success, 9 blocked out of 10 simultaneous booking attempts |
| Duplicate bookings after fix | 0 |
| Async events published (RabbitMQ) | 7 published, 14 delivery operations |

---

## Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, nginx |
| Backend | Spring Boot 3.2, Hibernate 6, Spring Security (JWT) |
| AI Service | FastAPI, Python 3.11 |
| Database | PostgreSQL 16 |
| Cache | Redis 7 |
| Message Queue | RabbitMQ 3.13 |
| Observability | Prometheus, Grafana, Micrometer, cAdvisor |
| Infrastructure | Docker Compose |

---

## Running Locally

**Prerequisites:** Docker Desktop

```bash
git clone https://github.com/YOURUSERNAME/easydoc-telemedicine.git
cd easydoc-telemedicine
cp .env.example .env
docker compose up --build -d
```

| Service | URL |
|---|---|
| App | http://localhost:8081 |
| Grafana | http://localhost:3000 (admin / admin) |
| Prometheus | http://localhost:9090 |
| RabbitMQ Management | http://localhost:15672 |

---

## Project Structure

```
easydoc-production/
├── backend/          # Spring Boot API
├── frontend/         # React SPA
├── ai-service/       # FastAPI doctor recommendation
├── grafana/          # Provisioned Prometheus datasource
├── rabbitmq/         # Plugin config
├── docker-compose.yml
└── prometheus.yml
```

---

## API Overview

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register patient or doctor |
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/doctors` | List available doctors |
| GET | `/api/doctors/recommend?specialty=` | AI-recommended doctor |
| GET | `/api/doctors/{id}/slots?date=` | Available slots for a day |
| POST | `/api/appointments` | Book an appointment |
| POST | `/api/appointments/emergency` | Raise emergency booking |
| DELETE | `/api/appointments/{id}` | Cancel appointment |
| POST | `/api/slots/{id}/reserve` | Reserve slot (5-min TTL) |
