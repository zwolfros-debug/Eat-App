# OUR TABLE — Two people. One kitchen. Better dinners.

Приватний застосунок для двох (Ros & Idana): рецепти, вибір вечері в реальному часі, меню на тиждень, список покупок, холодильник. Українська та російська, iPhone-first PWA.

## Стек
- **Frontend:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · Framer Motion · Lucide
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Storage, Row Level Security) — проєкт `our-table`, регіон Frankfurt
- **PWA:** manifest, service worker (офлайн-кеш), іконка, заставки iPhone, Web Push (iOS 16.4+ після додавання на початковий екран)

## Запуск на Vercel (≈10 хвилин)
1. Завантажте цю папку в новий репозиторій GitHub (наприклад `our-table`, приватний).
2. На https://vercel.com → **Add New → Project** → виберіть репозиторій → **Deploy**. Налаштування за замовчуванням підходять.
3. **Settings → Environment Variables** — додайте (значення у файлі `vercel-env.txt`, який надіслано окремо):
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
   - `VAPID_PRIVATE_KEY` (секрет — нікому не показуйте)
   - `VAPID_SUBJECT`
   Потім **Deployments → Redeploy**.
   *(Адреса Supabase і публічний ключ уже вшиті в `src/lib/config.ts` — вони безпечні для браузера, доступ захищає RLS.)*
4. **Supabase → Authentication → URL Configuration → Site URL** = ваша адреса Vercel (наприклад `https://our-table.vercel.app`). Додайте її ж у **Redirect URLs**.

## Створення двох акаунтів
1. Ros відкриває адресу в Safari → **Створити акаунт** (ім'я, пошта, пароль ≥ 8 символів, мова) → підтверджує пошту → входить.
2. Ros натискає **«Створити нашу кухню»**. У **Профілі** з'являється 6-значний **код запрошення**.
3. Idana реєструється так само (мова «Русский») і вводить код → **«Приєднатися за кодом»**.
4. Після першого входу застосунок сам завантажує 42 рецепти в базу (≈5 секунд).
5. Порада: після цього в **Supabase → Authentication → Sign In / Providers** вимкніть «Allow new users to sign up». Навіть без цього сторонній не побачить жодних даних: кухня одна, і третій учасник приєднатися не може.

## Встановлення на iPhone
Safari → адреса застосунку → кнопка **«Поділитися»** → **«На початковий екран»** → **«Додати»**. Далі відкривайте з іконки — повноекранний режим без панелей браузера. Сповіщення: **Профіль → Сповіщення → Увімкнути**.

## Архітектура бази
`profiles` (мова, тема) · `households` + `household_members` (рівно 2 учасники) · `recipes` + `recipe_translations` (uk/ru) + `recipe_ingredients` + `recipe_steps` + `recipe_videos` · `ingredients` (ціни-орієнтири, відділи магазину) · `recipe_categories` · `favorites` · `ratings` · `comments` (коментарі й особисті нотатки) · `meal_selections` (вечеря на сьогодні, статуси) · `weekly_plans` · `shopping_lists` + `shopping_list_items` · `pantry_items` · `notifications` · `cooking_history` · `push_subscriptions` · `prohibited_terms` · view `recipe_costs`.

- **RLS** на всіх таблицях: доступ лише для учасників своєї кухні.
- **No-pork тригер** на інгредієнтах, назвах, описах і кроках: блокує свинину, бекон, шинку, сало, смалець, желатин, ковбаси тощо (UA/RU/EN/DE). Та сама перевірка є в клієнті (`src/lib/noPork.mjs`) і під час збирання каталогу.
- **Тригери сповіщень**: вибір вечері, пропозиція іншої страви, статуси (погоджено/готуємо/готово), зміни меню, нові покупки. Після «Готово» вечеря автоматично записується в історію.
- **Realtime** для вечері, меню, покупок, холодильника, улюблених і оцінок.

## Каталог рецептів
Джерело правди — `seed/*.mjs` (рецепти), `seed/ingredients.mjs` (ціни), `seed/media.json` (фото й відео). `npm run catalog` перевіряє дублікати, обидві мови й no-pork і збирає `src/data/catalog.json`. Застосунок оновлює базу автоматично, коли версія каталогу змінюється. Фото, завантажені в застосунку, ніколи не перезаписуються.

## Ключі
| Ключ | Де | Обов'язковий |
|---|---|---|
| Supabase URL + publishable key | уже в коді | так (вже є) |
| VAPID public/private/subject | Vercel env | для push-сповіщень |
| Зовнішні AI API | — | ні, застосунок працює без них |

## Нативна iOS-версія (за бажанням)
PWA повністю готова. Для App Store/TestFlight потрібен Apple Developer акаунт ($99/рік): `npm i @capacitor/core @capacitor/ios && npx cap init "OUR TABLE" app.ourtable && npx cap add ios` → `server.url` = адреса Vercel → Xcode → підпис → TestFlight. Публікацію в App Store не виконано.
