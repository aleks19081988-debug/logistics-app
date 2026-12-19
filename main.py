import io
import datetime
import pandas as pd
import requests
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Logistics App API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SPREADSHEET_URL = "https://docs.google.com/spreadsheets/d/1nGRnER-mQj81NugFTaR1rBP87w8a00riPXBFqZDU1dI/edit?gid=0#gid=0"
DETAILS_GID = "1361088490"
ARCHIVE_GID = "89786043"
SCHEDULE_GID = "1663850532"
STAFF_GID = "2037633890"
TT_CONTACTS_GID = "2000504995"
MONTH_SCHEDULE_GID = "981949435"      # Вкладка с водителями
EXPEDITOR_SCHEDULE_GID = "983262069"  # Вкладка с экспедиторами

TELEGRAM_BOT_TOKEN = "8981440107:AAGVTEmTGsk5j0_paOxxUa0EuWwQY_pSvIc"
APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyDzUce63R419DyS9aQflRkHFvfrTd_-gtZ9MchVZkqAOIrEt6I4VtBqQnY_4gegspmCg/exec"


def send_telegram_message(chat_id: int, text: str):
    url = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": chat_id,
        "text": text,
        "parse_mode": "HTML",
        "disable_web_page_preview": False
    }
    try:
        requests.post(url, json=payload, timeout=5)
    except Exception as e:
        print("❌ Ошибка отправки Telegram сообщения:", e)


def get_sheet_data(gid="0", spreadsheet_id=None):
    try:
        sheet_id = spreadsheet_id if spreadsheet_id else SPREADSHEET_URL.split("/d/")[1].split("/")[0]
        export_url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/gviz/tq?tqx=out:csv&gid={gid}"
        response = requests.get(export_url, timeout=10)
        response.encoding = "utf-8"
        if response.status_code != 200:
            return []
        df = pd.read_csv(io.StringIO(response.text), header=None, dtype=str)
        df = df.fillna("")
        return df.values.tolist()
    except Exception as e:
        print(f"❌ Ошибка чтения таблицы (gid: {gid}):", e)
        return []


def get_sheet_data_dict(gid="0", spreadsheet_id=None):
    try:
        sheet_id = spreadsheet_id if spreadsheet_id else SPREADSHEET_URL.split("/d/")[1].split("/")[0]
        export_url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/gviz/tq?tqx=out:csv&gid={gid}"
        response = requests.get(export_url, timeout=10)
        response.encoding = "utf-8"
        if response.status_code != 200:
            return []
        df = pd.read_csv(io.StringIO(response.text), dtype=str)
        df = df.fillna("")
        return df.to_dict(orient="records")
    except Exception as e:
        print(f"❌ Ошибка чтения словарем (gid: {gid}):", e)
        return []


def load_telegram_users_from_sheet():
    data = get_sheet_data(gid=STAFF_GID)
    users = {}
    for row in data[1:]:
        if len(row) > 1:
            surname = str(row[0]).strip().lower()
            chat_id_val = str(row[1]).strip()
            if surname and chat_id_val and chat_id_val.lower() not in ["nan", "none", "null", ""]:
                try:
                    users[surname] = int(float(chat_id_val))
                except Exception:
                    pass
    return users


def save_user_to_sheet(surname: str, chat_id: int):
    try:
        payload = {"action": "save_staff", "surname": surname, "chat_id": chat_id}
        requests.post(APPS_SCRIPT_URL, json=payload, timeout=10)
    except Exception as e:
        print("❌ Ошибка сохранения сотрудника:", e)


def clean_doc(val):
    s = str(val).strip()
    if s.endswith(".0"):
        s = s[:-2]
    return s


def get_val_from_row(row, possible_names):
    for name in possible_names:
        target = name.lower()
        for key in row.keys():
            clean_key = str(key).strip().lower()
            if clean_key == target or target in clean_key:
                val = str(row[key]).strip()
                if val and val.lower() not in ["nan", "none", "null"]:
                    return clean_doc(val) if "док" in target else val
    return ""


@app.get("/")
def home():
    return {"status": "online"}


@app.get("/api/telegram-users")
def get_telegram_users():
    users = load_telegram_users_from_sheet()
    return {"total_registered": len(users), "users": users}


@app.get("/api/routes-by-vehicle")
def get_routes_by_vehicle():
    data = get_sheet_data_dict(gid="0")
    if not data:
        return {}
    sample_row = data[0]
    vehicle_column = None
    target_names = ["№ авто", "авто", "машина", "автомобіль", "транспорт", "водій", "водитель"]
    for col_name in sample_row.keys():
        clean_col = str(col_name).strip().lower()
        if any(t in clean_col for t in target_names):
            vehicle_column = col_name
            break
    if not vehicle_column:
        cols = list(sample_row.keys())
        vehicle_column = cols[1] if len(cols) > 1 else cols[0]

    grouped = {}
    for row in data:
        raw_val = str(row.get(vehicle_column, "")).strip()
        vehicle_key = (
            clean_doc(raw_val)
            if raw_val and raw_val.lower() not in ["nan", "none", "null"]
            else "Без номера авто"
        )
        if vehicle_key not in grouped:
            grouped[vehicle_key] = []
        grouped[vehicle_key].append(row)
    return grouped


@app.get("/api/delivery-details/{doc_id}")
def get_delivery_details(doc_id: str):
    details_data = get_sheet_data_dict(gid=DETAILS_GID)
    doc_id_clean = clean_doc(doc_id)
    matched_items = []
    for row in details_data:
        row_doc = ""
        for k, v in row.items():
            if "док" in str(k).lower():
                row_doc = clean_doc(v)
                break
        if row_doc == doc_id_clean:
            matched_items.append({
                "doc_id": row_doc,
                "name": row.get("Найменування", ""),
                "quantity": row.get("Кіль- кість", 1),
                "price": row.get("Сума, грн", 0),
                "delivery_point": row.get("Пункт доставки", ""),
                "recipient": row.get("П.І.Б. отримувача", "")
            })
    return {"doc_id": doc_id_clean, "count": len(matched_items), "items": matched_items}


@app.get("/api/search-archive/{query}")
def search_archive(query: str):
    archive_data = get_sheet_data_dict(gid=ARCHIVE_GID)
    if not archive_data:
        return {"results": []}
    clean_query = query.strip().lower()
    matched = []
    for row in archive_data:
        row_str = " ".join([str(v).lower() for v in row.values()])
        if clean_query in row_str:
            matched.append({
                "date": row.get("Дата", ""),
                "doc_num": clean_doc(row.get("№ док-ту", "")),
                "driver": row.get("Водій / Авто", ""),
                "from": row.get("Звідки", ""),
                "to": row.get("Куди", ""),
                "items": row.get("Товар", "")
            })
    return {"results": matched}


@app.get("/api/tt-contacts")
def get_tt_contacts():
    """Считывает вкладку 'Актуальна база контактів' (gid=2000504995)"""
    contacts_data = get_sheet_data_dict(gid=TT_CONTACTS_GID)
    if not contacts_data:
        return {"contacts": []}

    contacts = []
    for row in contacts_data:
        address = get_val_from_row(row, ["адреса тт", "адреса", "адрес"])
        tt_name = get_val_from_row(row, ["назва тт з т2.2", "назва тт", "название тт", "тт"])
        name = get_val_from_row(row, ["піб", "пiб", "фио"])
        position = get_val_from_row(row, ["посада", "должность"])
        email = get_val_from_row(row, ["e-mail", "email", "пошта"])
        phone = get_val_from_row(row, ["контактний номер телефону", "номер телефону", "телефон", "тел"])
        store_phone = get_val_from_row(row, [
            "міський (стаціонарний) / корпоративний (безлімітний) номер телефону магазину",
            "міський",
            "стаціонарний",
            "корпоративний",
            "номер телефону магазину"
        ])

        if tt_name or name or phone or store_phone:
            contacts.append({
                "address": address,
                "ttName": tt_name,
                "name": name,
                "position": position,
                "email": email,
                "phone": phone,
                "storePhone": store_phone
            })

    return {"contacts": contacts}


@app.get("/api/month-schedule")
def get_month_schedule():
    """Считывает график водителей (gid=981949435) и экспедиторов (gid=983262069) с двух разных вкладок"""
    try:
        tomorrow = datetime.date.today() + datetime.timedelta(days=1)
        target_day_str = str(tomorrow.day)

        drivers_list = []
        expeditors_list = []

        # --- 1. СКАНИРУЕМ ВОДИТЕЛЕЙ ---
        data_drivers = get_sheet_data(gid=MONTH_SCHEDULE_GID)
        if data_drivers and len(data_drivers) >= 4:
            day_col_drv = -1
            header_row_drv = -1

            for r_idx, row in enumerate(data_drivers[:6]):
                for c_idx, cell in enumerate(row):
                    val_clean = str(cell).strip()
                    if val_clean.endswith(".0"):
                        val_clean = val_clean[:-2]
                    if val_clean == target_day_str:
                        day_col_drv = c_idx
                        header_row_drv = r_idx
                        break
                if day_col_drv != -1:
                    break

            if day_col_drv != -1:
                start_row = header_row_drv + 1 if header_row_drv != -1 else 4
                for row in data_drivers[start_row:]:
                    if len(row) > day_col_drv:
                        fio = str(row[1]).strip() if len(row) > 1 else ""
                        if fio and fio.lower() not in ["nan", "none", "ф.и.о.", "п.і.о."]:
                            status = str(row[day_col_drv]).strip()
                            if status == "" or status.lower() in ["nan", "none"]:
                                auto = str(row[2]).strip() if len(row) > 2 else ""
                                drivers_list.append({
                                    "fio": fio,
                                    "auto": auto if auto and auto.lower() not in ["nan", "none"] else ""
                                })

        # --- 2. СКАНИРУЕМ ЭКСПЕДИТОРОВ ---
        data_expeditors = get_sheet_data(gid=EXPEDITOR_SCHEDULE_GID)
        if data_expeditors and len(data_expeditors) >= 4:
            day_col_exp = -1
            header_row_exp = -1

            for r_idx, row in enumerate(data_expeditors[:6]):
                for c_idx, cell in enumerate(row):
                    val_clean = str(cell).strip()
                    if val_clean.endswith(".0"):
                        val_clean = val_clean[:-2]
                    if val_clean == target_day_str:
                        day_col_exp = c_idx
                        header_row_exp = r_idx
                        break
                if day_col_exp != -1:
                    break

            if day_col_exp != -1:
                start_row_exp = header_row_exp + 1 if header_row_exp != -1 else 4
                for row in data_expeditors[start_row_exp:]:
                    if len(row) > day_col_exp:
                        fio_exp = ""
                        for idx in [1, 0, 2]:
                            if len(row) > idx and str(row[idx]).strip():
                                val = str(row[idx]).strip()
                                if val and not val.isdigit() and val.lower() not in [
                                    "nan", "none", "ф.и.о.", "п.і.о.", "листопад", "грудень", "січень"
                                ]:
                                    fio_exp = val
                                    break

                        if fio_exp:
                            status_exp = str(row[day_col_exp]).strip()
                            if status_exp == "" or status_exp.lower() in ["nan", "none"]:
                                if not any(e["fio"] == fio_exp for e in expeditors_list):
                                    expeditors_list.append({
                                        "fio": fio_exp
                                    })

        return {
            "status": "success",
            "date": tomorrow.strftime("%d.%m.%Y"),
            "drivers": drivers_list,
            "expeditors": expeditors_list
        }
    except Exception as e:
        print("❌ Ошибка получения раздельного графика:", e)
        return {"status": "error", "message": str(e), "drivers": [], "expeditors": []}


@app.get("/api/statistics/deliveries-by-vehicle")
def get_deliveries_statistics():
    """Считает статистику доставок по автомобилям и месяцам из вкладки Архива (ARCHIVE_GID)"""
    try:
        archive_data = get_sheet_data_dict(gid=ARCHIVE_GID)
        if not archive_data:
            return {"status": "success", "stats": {}}

        stats = {}

        for row in archive_data:
            date_str = str(row.get("Дата", "")).strip()
            driver_field = str(row.get("Водій / Авто", "")).strip()

            if not date_str or not driver_field:
                continue

            parts = date_str.split(".")
            if len(parts) == 3:
                month_year = f"{parts[1]}.{parts[2]}"
            else:
                month_year = "Другое"

            vehicle_key = driver_field
            if "/" in driver_field:
                parts_dv = [p.strip() for p in driver_field.split("/")]
                vehicle_key = parts_dv[-1]

            if not vehicle_key or vehicle_key.lower() in ["nan", "none"]:
                vehicle_key = "Без авто"

            if vehicle_key not in stats:
                stats[vehicle_key] = {}

            if month_year not in stats[vehicle_key]:
                stats[vehicle_key][month_year] = 0

            stats[vehicle_key][month_year] += 1

        return {
            "status": "success",
            "stats": stats
        }
    except Exception as e:
        print("❌ Ошибка расчета статистики:", e)
        return {"status": "error", "message": str(e), "stats": {}}


@app.get("/api/notify-new-feature")
def notify_new_feature():
    """Рассылает всем зарегистрированным в боте пользователям уведомление о новом функционале"""
    try:
        telegram_users = load_telegram_users_from_sheet()
        if not telegram_users:
            return {"status": "error", "message": "В базе нет зарегистрированных пользователей"}

        app_link = "https://logistics-app-livid.vercel.app"
        message_text = (
            "📇 <b>Оновлення у VEGTAM LOGISTICS!</b>\n\n"
            "Додано новий корисний функціонал — <b>Довідник контактів ТТ</b> та <b>Графік роботи</b>!\n\n"
            "Тепер у верхній панелі додатку доступні кнопки для швидкого пошуку контактів та перевірки графіку зміни.\n\n"
            f"🔗 <a href='{app_link}'>Відкрити додаток VEGTAM</a>"
        )

        sent_count = 0
        sent_to_chats = set()

        for surname, chat_id in telegram_users.items():
            if chat_id and chat_id not in sent_to_chats:
                send_telegram_message(chat_id, message_text)
                sent_to_chats.add(chat_id)
                sent_count += 1

        return {
            "status": "success",
            "message": f"Успешно отправлено уведомление для {sent_count} пользователей."
        }
    except Exception as e:
        print("❌ Ошибка в notify_new_feature:", e)
        return {"status": "error", "message": str(e)}


@app.post("/api/archive-day")
def archive_current_day():
    today_str = datetime.date.today().strftime("%d.%m.%Y")

    archive_existing = get_sheet_data(gid=ARCHIVE_GID)
    if archive_existing:
        for row in archive_existing:
            if len(row) > 0 and str(row[0]).strip() == today_str:
                return {
                    "status": "error",
                    "message": f"Архив за сегодня ({today_str}) уже создан! Повторная архивация заблокирована."
                }

    routes_data = get_sheet_data_dict(gid="0")
    details_data = get_sheet_data_dict(gid=DETAILS_GID)

    if not routes_data:
        return {"status": "error", "message": "Маршруты не найдены"}

    details_by_doc = {}
    for item in details_data:
        doc = ""
        for k, v in item.items():
            if "док" in str(k).lower():
                doc = clean_doc(v)
                break
        if not doc:
            continue

        name = str(item.get("Найменування", "")).strip()
        qty = str(item.get("Кіль- кість", "")).strip()
        item_str = f"{name} ({qty} шт.)" if qty else name

        if doc not in details_by_doc:
            details_by_doc[doc] = []
        if item_str and item_str not in details_by_doc[doc]:
            details_by_doc[doc].append(item_str)

    archive_rows = []

    for row in routes_data:
        doc_num = get_val_from_row(row, ["№ док-ту", "№ док", "док-ту", "номер док"])
        if not doc_num:
            continue

        driver = get_val_from_row(row, ["водій", "водитель", "№ авто", "авто"])
        warehouse = get_val_from_row(row, ["склад", "звідки", "откуда"])

        city = get_val_from_row(row, ["факт.місто доставки", "місто", "город"])
        street = get_val_from_row(row, ["вулиця", "улица"])
        house = get_val_from_row(row, ["№ будинку", "будинок", "дом"])
        destination = ", ".join(filter(None, [city, street, f"д. {house}" if house else ""]))

        items_list = details_by_doc.get(doc_num, [])
        items_summary = "; ".join(items_list) if items_list else "—"

        archive_rows.append([
            today_str,
            doc_num,
            driver,
            warehouse,
            destination,
            items_summary
        ])

    if not archive_rows:
        return {"status": "error", "message": "Нет валидных записей для архивации"}

    try:
        res = requests.post(APPS_SCRIPT_URL, json={"rows": archive_rows}, timeout=45)
        return {"status": "success", "archived_count": len(archive_rows), "script_response": res.json()}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/webhook/telegram")
async def telegram_webhook(request: Request):
    data = await request.json()
    if "message" in data:
        message = data["message"]
        chat_id = message["chat"]["id"]
        text = message.get("text", "").strip()

        if text.startswith("/start"):
            send_telegram_message(
                chat_id,
                "<b>Вітаємо у VEGTAM LOGISTICS BOT!</b> 🚚\n\nБудь ласка, введіть ваше <b>Прізвище</b> (наприклад: <code>Кравченко</code>), щоб отримувати сповіщення про маршрути."
            )
        else:
            text_clean = text.lower()
            save_user_to_sheet(text_clean, chat_id)
            send_telegram_message(
                chat_id,
                f"✅ Дякуємо! Дані <b>{text.title()}</b> успішно прив'язано до цього акаунту в базі.\n\nВи будете отримувати сповіщення при кожній розсилці маршруту!"
            )
    return {"status": "ok"}


@app.post("/api/notify-drivers")
def notify_drivers():
    """Сканирует колонки C (Водій) и D (Експедитор) по всей таблице графика"""
    try:
        found_crews_count = 0

        raw_schedule = get_sheet_data(gid=SCHEDULE_GID)
        if not raw_schedule:
            return {"status": "error", "message": "Не удалось подключиться к вкладке 'Графік КД'"}

        telegram_users = load_telegram_users_from_sheet()
        if not telegram_users:
            return {"status": "error", "message": "В базе нет зарегистрированных пользователей"}

        notified_list = []
        sent_to_chats = set()

        app_link = "https://logistics-app-livid.vercel.app"

        for row in raw_schedule[1:]:
            if len(row) > 3:
                vehicle_no = str(row[1]).strip() if len(row) > 1 else "Без номера"
                driver = str(row[2]).strip() if len(row) > 2 else ""
                expeditor = str(row[3]).strip() if len(row) > 3 else ""

                if driver or expeditor:
                    found_crews_count += 1
                    driver_lower = driver.lower()
                    expeditor_lower = expeditor.lower()

                    message_text = (
                        "🚚 <b>Ваш маршрут на завтра готовий!</b>\n\n"
                        f"🚗 <b>Авто:</b> <code>{vehicle_no}</code>\n"
                        f"👥 <b>Екіпаж:</b> {driver} / {expeditor}\n\n"
                        f"🔗 <a href='{app_link}'>Натисніть тут, щоб відкрити маршрут в VEGTAM</a>"
                    )

                    for reg_name, chat_id in telegram_users.items():
                        if not reg_name:
                            continue

                        if (
                            reg_name in driver_lower
                            or reg_name in expeditor_lower
                            or (driver_lower and driver_lower in reg_name)
                            or (expeditor_lower and expeditor_lower in reg_name)
                        ):
                            if chat_id not in sent_to_chats:
                                send_telegram_message(chat_id, message_text)
                                sent_to_chats.add(chat_id)
                                if reg_name not in notified_list:
                                    notified_list.append(reg_name)

        return {
            "status": "success",
            "found_crews": found_crews_count,
            "notified_count": len(notified_list),
            "notified_users": notified_list,
            "registered_telegram_users": len(telegram_users)
        }
    except Exception as e:
        print("❌ Ошибка в notify_drivers:", e)
        return {"status": "error", "message": f"Ошибка сервера: {str(e)}"}
