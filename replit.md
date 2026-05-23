# Discord Ticket Bot Store

بوت ديسكورد متكامل لإدارة متجر رقمي عبر نظام التيكت، مع لوحة تحكم للمالك وصفحة خاصة لكل معلن.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — تشغيل الـ API server والبوت (port 5000)
- `pnpm --filter @workspace/store-panel run dev` — تشغيل لوحة التحكم
- `pnpm run typecheck` — فحص كامل لـ TypeScript
- `pnpm run build` — بناء كامل
- `pnpm --filter @workspace/api-spec run codegen` — إعادة توليد الـ hooks من OpenAPI
- `pnpm --filter @workspace/db run push` — تحديث schema قاعدة البيانات

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Discord: discord.js v14
- Frontend: React + Vite + Tailwind CSS + shadcn/ui
- Validation: Zod (zod/v4), drizzle-zod
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — مصدر الـ API contract
- `lib/db/src/schema/` — Drizzle schema (categories, products, discount_codes, sales)
- `artifacts/api-server/src/routes/` — Express routes
- `artifacts/api-server/src/lib/discord-bot.ts` — كود البوت
- `artifacts/api-server/src/middlewares/admin-auth.ts` — حماية routes بـ x-admin-key
- `artifacts/store-panel/src/pages/` — صفحات الـ frontend
- `lib/api-client-react/src/generated/` — hooks مولّدة تلقائياً (لا تعدّل)

## Architecture decisions

- البوت يكتب مباشرة في قاعدة البيانات (Drizzle) بدون HTTP — أسرع وأبسط
- Admin auth: header `x-admin-key` يُرسل من localStorage في كل request
- Public routes: `/affiliate/:code*` و `/validate-discount` بدون auth
- الـ admin routes كلها محمية بـ adminAuth middleware
- الـ affiliate page تدعم Arabic RTL بشكل كامل

## Product

### لوحة تحكم المالك (`/`)
- تسجيل دخول بـ ADMIN_SECRET_KEY
- Dashboard: إحصائيات المبيعات، الإيرادات، الأرباح
- `/products` — إضافة/تعديل/حذف منتجات مع تصفية بالفئة
- `/categories` — شجرة فئات متعددة المستويات
- `/discounts` — أكواد خصم المعلنين مع الإحصائيات
- `/sales` — سجل كامل للمبيعات مع تصفية بالحالة

### صفحة المعلن (`/affiliate/:code`)
- عرض إحصائيات المعلن (المبيعات، الإيرادات، الأرباح)
- تغيير اسم الكود (2-4 أحرف)
- سجل المبيعات المرتبطة بالكود

### بوت الديسكورد
- `/store` — عرض المنتجات مع أزرار شراء
- زر الشراء → نافذة popup لإدخال كود الخصم
- فتح تيكت تلقائي مع embed يحتوي تفاصيل الطلب
- `/done` — تأكيد البيعة (للمالك)
- `/cancelled` — إلغاء البيعة (للمالك)

## User preferences

- الأسعار بالريال السعودي (SAR)
- صفحة المعلن بالعربية RTL
- لوحة التحكم بالإنجليزية LTR

## Gotchas

- بعد تعديل `lib/db/src/schema/` يجب تشغيل `pnpm --filter @workspace/db run push`
- بعد تعديل `lib/api-spec/openapi.yaml` يجب تشغيل codegen ثم `typecheck:libs`
- `ADMIN_SECRET_KEY` مطلوب في secrets لحماية لوحة التحكم
- `DISCORD_BOT_TOKEN` مطلوب لتشغيل البوت

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
