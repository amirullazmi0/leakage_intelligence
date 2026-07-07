# Leakage Intelligence

Backend NestJS untuk **Automated Operational Hub** berbasis WhatsApp.

Sistem ini menerima pesan masuk dari webhook WhatsApp, menyimpan semua pesan sebagai audit log, mengekstrak data operasional dari teks atau gambar, lalu menyusun rekap penjualan dan kendala harian.

## What It Does

- menerima inbound webhook WhatsApp
- simpan semua pesan ke `raw_whatsapp_messages`
- parsing laporan penjualan dan kendala operasional
- simpan hasil ekstraksi ke `daily_reports` dan `operational_issues`
- tandai hasil low-confidence untuk review
- kirim rekap harian jam 17:00 lewat outbound WhatsApp adapter
- proses async via BullMQ + Redis

## Current Stack

- NestJS
- Prisma + PostgreSQL
- BullMQ + Redis
- Axios untuk outbound HTTP
- heuristic extractor dulu di service AI, belum OpenAI live call

## Request Flow

1. `POST /whatsapp/webhook` masuk ke controller.
2. Payload diverifikasi dan dinormalisasi.
3. Raw message disimpan ke database.
4. Message di-enqueue ke worker.
5. Worker classify message jadi `sales`, `issue`, `mixed`, atau `unknown`.
6. Hasil ekstraksi disimpan ke tabel domain.
7. Scheduler jam 17:00 bikin recap dan kirim ke target WhatsApp.

## Main Files

Kalau mau maintain cepat, fokus ke file-file ini:

- App wiring:
  - `src/app.module.ts`
  - `src/main.ts`
- Database:
  - `prisma/schema.prisma`
  - `prisma/migrations/20260707_init_automated_operational_hub/migration.sql`
- Inbound WhatsApp:
  - `src/whatsapp/whatsapp.controller.ts`
  - `src/whatsapp/whatsapp-inbound-adapter.service.ts`
  - `src/whatsapp/dto/generic-whatsapp-webhook.dto.ts`
- Core processing:
  - `src/message-ingestion/message-ingestion.service.ts`
  - `src/queue/queue.service.ts`
  - `src/ai-processing/ai-processing.service.ts`
- Domain:
  - `src/reports/reports.service.ts`
  - `src/issues/issues.service.ts`
  - `src/recap/recap.service.ts`
  - `src/whatsapp-outbound/whatsapp-outbound.service.ts`

## Database Tables

### `raw_whatsapp_messages`

Audit log semua pesan masuk.

### `daily_reports`

Satu row per pesan yang mengandung data penjualan.

### `operational_issues`

Satu row per kendala operasional yang berhasil diekstrak.

## Status and Audit Fields

### Review status

- `APPROVED`
- `PENDING_REVIEW`
- `CANCELED`

### Issue status

`operational_issues.status` disimpan sebagai string supaya fleksibel dan tidak ngunci lifecycle terlalu cepat.

### Audit fields

Tabel utama sudah punya field ini:

- `created_at`
- `created_by`
- `updated_at`
- `updated_by`
- `deleted_at`
- `deleted_by`

## Environment Variables

Copy dari `.env.example` lalu isi sesuai environment:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/db_leakage_intelligence?schema=public&sslmode=disable"
REDIS_URL="redis://localhost:6379"
BUSINESS_TIMEZONE="Asia/Jakarta"
OPENAI_API_KEY=""
OPENAI_MODEL="gpt-4.1-mini"
WHATSAPP_WEBHOOK_TOKEN=""
WHATSAPP_OUTBOUND_URL=""
WHATSAPP_OUTBOUND_TOKEN=""
WHATSAPP_RECAP_TARGET=""
```

Catatan:
- `REDIS_URL` kosong: queue worker tidak aktif, ingestion fallback ke inline processing.
- `WHATSAPP_OUTBOUND_URL` atau `WHATSAPP_RECAP_TARGET` kosong: recap tidak dikirim, hanya di-log.
- `OPENAI_API_KEY` belum dipakai live saat ini karena extractor masih heuristic.

## Setup

```bash
yarn install
yarn prisma generate
```

Kalau database masih kosong, jalankan migration sesuai environment PostgreSQL lo.

## Run

```bash
yarn start:dev
```

Default port:

```bash
3000
```

Webhook endpoint:

```bash
POST /whatsapp/webhook
```

Contoh payload generik:

```json
{
  "messageId": "wamid-123",
  "senderName": "Budi",
  "senderPhone": "6281234567890",
  "text": "Pemasukan hari ini: QRIS 100rb, cash 50rb",
  "imageUrl": "https://example.com/image.jpg",
  "receivedAt": "2026-07-07T10:00:00.000Z"
}
```

Kalau `WHATSAPP_WEBHOOK_TOKEN` diisi, request harus kirim header:

```http
x-webhook-token: <token>
```

## Testing

```bash
yarn test
yarn build
```

Untuk e2e di environment Windows tertentu, kalau `yarn test:e2e` kena `spawn EPERM`, pakai:

```bash
node node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand
```

## Current Limitations

- extractor AI masih heuristic, belum call OpenAI beneran
- belum ada provider-specific webhook adapter untuk Meta/Twilio
- belum ada dashboard review untuk `PENDING_REVIEW`
- belum ada auth untuk panel internal karena backend masih fokus ke ingestion pipeline

## Next Logical Steps

- ganti extractor heuristic dengan OpenAI multimodal
- tambahkan provider adapter WhatsApp yang real
- tambahkan endpoint review/update status issue dan report
- tambahkan soft-delete/update flows yang mengisi `updated_*` dan `deleted_*`