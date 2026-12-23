# Настройка магазина чая Chinaleto (/tea/) на Cloudflare Pages (0 ₽/год)

В архиве уже готовы:
- `/tea/index.html` — страница магазина с корзиной, фильтрами и формой заказа;
- `/assets/tea-data.json` — единый файл с товарами, ценами, акциями и промокодами;
- `/assets/tea-shop.js` — логика корзины, полоска бесплатной доставки от `10 000 ₽` и авто-скидка **Сы Цзи Чунь** (`3 шт. / 300 г → −15% на 1 пачку`);
- `/functions/api/order.js` — серверная функция Cloudflare Pages, которая безопасно пересчитывает заказ и отправляет его в ваш закрытый Telegram-канал.

## 5 шагов для запуска

1. **Заполните товары в `/assets/tea-data.json`**
   Замените `"price": null` на актуальную цену в рублях (числом, например `1900`) и добавьте остальные 11 позиций из `chinaleto.ru/m/` в массив `products`.
2. **Создайте бота в `@BotFather`**
   Команда `/newbot` → скопируйте выданную строку `TELEGRAM_BOT_TOKEN`.
3. **Добавьте бота администратором в закрытый Telegram-канал для заказов**
   Узнайте числовой `TELEGRAM_CHAT_ID` канала (обычно начинается с `-100...`).
4. **Залейте проект на Cloudflare Pages (бесплатно)**
   В панели Cloudflare Pages откройте **Settings → Environment variables** и добавьте две секретные переменные:
   - `TELEGRAM_BOT_TOKEN`
   - `TELEGRAM_CHAT_ID`
5. **Проверьте тестовый заказ**
   Добавьте 3 пачки «Сы Цзи Чунь» → в корзине появится плашка **−15% на 1 пачку** → отправьте заказ → карточка прилетит в ваш канал.

## Как добавлять новые промокоды
В `/assets/tea-data.json` в массив `promo_codes`:
```json
{ "code": "SPRING10", "type": "percent", "value": 10, "min_subtotal": 3000, "active": true }
```
(или `"type": "fixed"` для скидки в рублях).


## Защита формы заказов от ботов (Cloudflare Turnstile, опционально)
В `functions/api/order.js` уже встроены проверка `Origin`, лимиты размера (16 КБ) и количества позиций (до 30), `honeypot`-поле и `Cache-Control: no-store`.
Чтобы включить невидимую капчу Turnstile:
1. Создайте бесплатный виджет в Cloudflare → **Turnstile** и получите `Site Key` и `Secret Key`.
2. В Cloudflare Pages → **Settings → Environment variables** добавьте секрет `TURNSTILE_SECRET_KEY`.
3. В `_headers` добавьте `https://challenges.cloudflare.com` в `script-src`, `connect-src` и `frame-src`.
