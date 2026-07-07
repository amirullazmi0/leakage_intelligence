Flow

Request masuk dari /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/whatsapp/whatsapp.controller.ts ke POST /whatsapp/
webhook.

Dari situ alurnya:

1. whatsapp.controller.ts
    - terima payload webhook
    - verify header token
    - normalize payload

2. whatsapp-inbound-adapter.service.ts
3. message-ingestion.service.ts
    - simpan ke tabel raw_whatsapp_messages
    - dedupe by message_id
    - enqueue proses async ke queue
    - kalau Redis mati, fallback proses inline

4. queue.service.ts
    - proses job process-raw-message
    - ambil raw message dari DB
    - panggil extractor AI
    - kalau ada sales, simpan ke daily_reports
    - kalau ada issue, simpan ke operational_issues
    - juga register scheduler recap jam 17:00

5. ai-processing.service.ts
    - baca text/image raw message
    - classify sales | issue | mixed | unknown
    - hasilkan confidenceScore + requiresReview

6. reports.service.ts
    - create daily_reports
    - aggregate total harian

7. issues.service.ts
    - create operational_issues
    - query issue yang belum resolved

8. recap.service.ts
    - ambil total sales hari ini
    - ambil unresolved issues
    - format pesan recap
    - kirim ke outbound WhatsApp

9. whatsapp-outbound.service.ts
    - kirim message keluar ke provider outbound

File Penting Buat Maintenance

Kalau mau maintain cepat, fokus ke file ini dulu:

- Schema DB:
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/prisma/schema.prisma
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/prisma/migrations/20260707_init_automated_operational_hub/migration.sql

- Entry & wiring:
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/app.module.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/main.ts

- Inbound WhatsApp:
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/whatsapp/whatsapp.controller.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/whatsapp/whatsapp-inbound-adapter.service.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/whatsapp/dto/generic-whatsapp-webhook.dto.ts

- Core processing:
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/message-ingestion/message-ingestion.service.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/queue/queue.service.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/ai-processing/ai-processing.service.ts

- Domain save/query:
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/reports/reports.service.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/issues/issues.service.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/recap/recap.service.ts
    - /C:/Users/amirull.azmi/Documents/Amirull Azmi/web-app/leakage_intelligence/src/whatsapp-outbound/whatsapp-outbound.service.ts

Cara mikir maintain-nya

Kalau ada perubahan format webhook:

- edit adapter + DTO

Kalau ada perubahan logic baca pesan:

- edit ai-processing.service.ts

Kalau ada perubahan tabel/field:

- edit schema.prisma lalu migration

Kalau ada perubahan rekap:

- edit reports.service.ts, issues.service.ts, recap.service.ts

Kalau ada perubahan delivery WhatsApp:

- edit whatsapp-outbound.service.ts

Kalau mau, next gue bisa bantu rapihin lagi jadi lebih slim:

- hapus module yang terlalu pecah
- gabung beberapa service
- bikin versi “maintenance-friendly” buat solo dev.
