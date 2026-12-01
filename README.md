# Lanay Restaurant System

The Lanay-New-UI entry page and role screens are the primary interface, backed by TeamBog's PHP API and MariaDB database.

Lanay is a restaurant ordering system with a PHP 8.2 and MariaDB backend for staff sign-in, menu management, table orders, kitchen order status, inventory, and payments.

## What has been added and changed

### Backend and database

- Added the MariaDB schema and starter menu/table data in [`database/schema.sql`](./database/schema.sql).
- Added PHP API endpoints for staff sign-in and sessions, menu management, tables, order creation, and order status.
- Added hashed staff PINs, role-based access, CSRF protection, and login rate limiting.
- Added a command-line tool to create staff accounts: `tools/create_staff.php`.
- Order creation checks current menu prices, item availability, portions, and table capacity in a database transaction. Portions are reduced when an order is placed.
- Added staff editing, PIN resets, deactivation/reactivation, and protection against deactivating the last active owner.
- Added ingredient stock, low-stock thresholds, recipe setup, restock/adjustment history, and transactional ingredient deductions when orders are submitted. Active menu items without a complete recipe are unavailable and rejected at order submission until an owner enters actual ingredient quantities.
- Added full-order payments by cash, GCash, or card. Cash change is calculated by the server; a paid order cannot be paid again.
- Added per-table QR codes for customer menu access and ordering. Customer orders go directly to the kitchen and can be tracked from the ordering device. QR encoding is served locally.
- Added an owner dashboard for today's sales and payment totals, order counts, measured order-to-ready prep times, stock warnings, and one-per-day cash reconciliation.
- Customer QR pages can request a bill or call a waiter. Pending requests appear in waiter, cashier, and owner alerts and can be marked handled.
- Added API/database connection status, last successful refresh, persistent failure messaging, and a retry action on staff screens.
- Added an owner first-run checklist, timestamped database backup and isolated restore-test helpers, cashier shift reconciliations, 30-day sales/prep history, and an audit log for payments, discounts, stock movements, recipe edits, closeouts, and delivery status changes.
- Added staff-entered takeout and delivery orders, manually entered delivery fees and addresses, owner-authorized discounts with a required reason, and anonymous 1–5-star customer feedback with optional comments.

### Connected screens

- Sign-in uses the staff account API and routes staff to the Lanay-New-UI role screens.
- Waiter ordering, kitchen status updates, cashier payments, menu and ingredient management, stock restocking, staff account creation/status, and table QR codes use live backend data.
- The main owner Inventory screen includes recipe coverage/setup, low-stock warnings, and stock movement history. Items without complete recipes are hidden from customer ordering and rejected by the transactional order API.
- Waiters can create dine-in, takeout, and delivery orders. Cashiers see delivery charges and owner-approved discounts on bills; owners can manage fulfillment status.
- Cashiers can open and reconcile shifts. Owners can review shift history and recent daily sales and prep-time reports; new metrics accrue only after the relevant migration.
- Customer QR orders use table tokens issued by the backend and can track their orders.
- Other TeamBog screens remain available under `core/` and `screens/`.
- Added visible keyboard focus indicators and subtle hover feedback; improved small-screen navigation, reports, and settings layouts.

### Fixes and current limits

- Fixed quick-note whitespace handling in the order screen.
- Removed the old “Clear this table” action because it implied an order was paid without recording a payment.
- Table moves, split bills, kitchen waste logs, and some legacy prototype screens remain unconnected.

## Run locally with XAMPP

1. Start **Apache** and **MySQL** in the XAMPP Control Panel.
2. For a brand-new demo database only, import [`database/schema.sql`](./database/schema.sql) in phpMyAdmin; it creates the `lanay_db` database and sample menu/table data. Do not import it into an existing installation.
3. Before applying migrations, verify the configured target database. The current local `config.local.php` points to the protected legacy `lanay_db`; do not migrate or otherwise modify it. Use a separate, intentionally created application database (for example `lanay_ui_dev`), configure the app to use it only as a deliberate setup step, and select that same database before applying migrations. Apply migration `001_add_staff_inventory_payment_and_qr_features.sql` only if not already applied, then run migrations 002, 003, and 004 in order. None of these migrations switches databases. Migration 003 allows `orders.table_id` to be null for off-premise orders and creates fulfillment, discount, feedback, and cashier-shift tables. Migration 004 creates catering bookings. From PowerShell, run each command below from the project directory; `cmd.exe` handles the input redirection:

   ```powershell
   cmd.exe /c ""C:\xampp\mysql\bin\mysql.exe" -D lanay_ui_dev < database\migrations\002_owner_service_and_audit_features.sql"
   cmd.exe /c ""C:\xampp\mysql\bin\mysql.exe" -D lanay_ui_dev < database\migrations\003_fulfillment_discounts_feedback_shifts.sql"
   cmd.exe /c ""C:\xampp\mysql\bin\mysql.exe" -D lanay_ui_dev < database\migrations\004_owner_catering_bookings.sql"
   ```
4. Preserve any existing `config.local.php`; never replace it just to apply these changes. This checkout currently points to the protected `lanay_db`, not `lanay_ui_dev`. Only when deliberately setting up a separate application database should you set the local config to that database. Only when setting up a brand-new installation with no local config, copy `config.local.example.php` to `config.local.php` and set the intended database name and credentials. The example uses the standard XAMPP `root` account with no password for local development only; use a dedicated database account and password outside a private development machine.
5. From the project folder, create the first staff account in a terminal:

   ```powershell
   C:\xampp\php\php.exe tools\create_staff.php owner "Store Owner"
   ```

   Enter a unique 4-digit PIN when prompted. Repeat for waiter, kitchen, or cashier accounts as needed. PINs are stored as password hashes. After five failed sign-in attempts, the app locks sign-in for two minutes and shows a countdown. Staff login remains PIN-based for now; stronger staff credentials were deferred. Do not replace the existing local database configuration as part of this setup.
6. Open `http://localhost/Lanay-New-UI/` in your browser and sign in with the staff role and PIN.

The Owner **Settings** screen repeats this checklist and shows the live API/database connection check. It does not expose or edit local database credentials.

Run the focused payment and frontend regression tests with:

```powershell
php tests\payment_helpers_test.php
node tests\owner_actions_test.js
node tests\menu_history_test.js
```

## Backups

After creating and configuring the intended application database (never `lanay_db`), run the setup helper once from the project directory to provision a restricted backup account, create a separate restore-test database, protect its credentials for the current Windows user with DPAPI, and register the requested Windows tasks:

```powershell
powershell -ExecutionPolicy Bypass -File tools\setup_scheduled_backups.ps1 -Database lanay_ui_dev
```

The intended schedule is a daily backup at 2:00 AM and a restore verification every Sunday at 3:00 AM, using `C:\LanayBackups`. Tasks run as the current Windows user when signed in and catch up when possible; the computer must be available. The restore tester drops/reloads objects only inside `lanay_ui_dev_restore_test`, never the source database. The backup account receives read-only database access plus trigger visibility; the restore account is limited to the isolated test database. These are backup-only accounts: the application's runtime DB account remains whatever is currently configured. If setup reports a MariaDB privilege-table error, stop and have an administrator repair the system grant table before retrying. Do not grant the scheduled task root access or modify `config.local.php`.

The standalone helper refuses to overwrite an existing timestamped dump and requires a DPAPI-protected credential file:

```powershell
powershell -ExecutionPolicy Bypass -File tools\backup_database.ps1 -Database lanay_ui_dev -CredentialFile "$env:APPDATA\LanayNewUI\credentials\backup-database.credential.xml" -OutputDirectory C:\LanayBackups
```

## New workflows

- **Staff:** Open the owner Staff screen to edit a name or role, reset a PIN, deactivate an account, or reactivate it. Deactivated users lose access immediately; the final active owner cannot be deactivated.
- **Inventory:** Create ingredients with units in g, mL, or each; add stock; enter the actual recipe per active menu item; and review low-stock warnings and stock movements. Items without a complete recipe cannot be ordered. The demo database currently has no ingredient quantities, so an owner must configure them before service; the system does not guess recipes.
- **Payments:** Cashiers and owners can collect payment once an order is served. Cash, GCash, and card are supported; cash payments record the amount received and server-calculated change. Cashiers must open a shift before recording cash payments so those transactions are included in shift reconciliation.
- **Delivery, takeout, and discounts:** Waiters can choose dine-in, takeout, or delivery when placing an order. Delivery requires an address and accepts a manually entered fee. Owners can move fulfillment through its allowed statuses and authorize a discount on a served, unpaid order with a reason; the cashier sees the final amount.
- **Catering:** Owners can create, edit, confirm, complete, or cancel bookings with customer contact, event time and address, guest count, and service notes. Booking changes appear in the audit log; migration 004 creates the booking table.
- **Owner management:** Menu items and ingredients can be archived and restored without erasing their history. Staff accounts can be edited, assigned a role, and have their PIN reset from the owner Staff screen.
- **Feedback:** Customers on a valid QR page can send an anonymous 1–5-star rating and optional comment. Owners can review responses without customer names or contact details.
- **Cashier shifts:** Cashiers can open a shift with an opening float and close it with a counted amount; expected cash uses that cashier's cash payments since shift opening. Owners can review recent shift history.
- **Customer QR orders:** Owners can print the codes from the Table QR screen. Customers scan a table's code, select menu items, and submit an order directly to the kitchen. The ordering browser keeps its order-tracking token locally; rotating a table code invalidates its previous code.
- **Customer service requests:** QR customers can submit one pending bill request and one pending waiter call per table. Staff resolve these from the alert panel; resolved requests remain visible to the requesting table for status feedback.
- **Owner reports and closeout:** Today's figures use recorded payments and orders; a 30-day history summarizes daily orders, payments, payment methods, and measured prep time. Prep-time averages begin after migration 002. Cash closeout records opening float, expected cash, counted cash, and variance; new payments are blocked after a day's closeout.
- **Audit log:** Owners can review payment, discount authorization, ingredient stock change, recipe save, customer service resolution, delivery status, shift, and cash-close events. Existing history is not retroactively reconstructed.

## Backend endpoints

- `POST /api/auth/login.php` and `POST /api/auth/logout.php`
- `GET /api/auth/session.php` reports the signed-in staff session and its CSRF token
- `GET /api/menu.php`; owner-only `POST /api/menu.php` creates, edits, archives, or changes availability
- Owner-only `GET` and `POST /api/staff.php` lists, creates, edits, deactivates, and reactivates staff accounts
- `GET /api/tables.php` returns table status for signed-in waiter, cashier, or owner accounts
- `GET` and `POST /api/orders.php` read and create orders; creation rechecks menu prices, availability, and portions in a database transaction
- `POST /api/orders/status.php` advances orders through kitchen and waiter status transitions
- `GET` and `POST /api/inventory.php` manage ingredients, stock movements, and recipes (owner only)
- `GET` and `POST /api/table-qr.php` list and rotate table QR tokens (owner only)
- `GET /api/customer-order.php` returns a menu for a valid table token; `POST /api/orders.php` accepts customer QR orders
- `GET /api/customer-order-status.php` returns order progress for its tracking token
- `GET` and `POST /api/payments.php` read and record payments (cashier or owner only)
- `GET /api/owner-dashboard.php` returns daily owner metrics; owner-only `POST` records the daily cash closeout
- Owner-only `GET` and `POST /api/delivery.php` manage off-premise fulfillment
- Owner-only `GET` and `POST /api/catering.php` manage catering bookings and status
- Owner-only `GET` and `POST /api/discounts.php` lists eligible orders and authorizes discounts
- `POST /api/customer-feedback.php` accepts anonymous QR feedback; owner-only `GET` lists recent responses
- Cashier/owner `GET` and `POST /api/cashier-shifts.php` record and review shift reconciliations
- `GET /api/service-requests.php` lists pending requests for signed-in staff; customer QR tokens can submit and view their table's requests
- `GET /api/audit.php` lists recent audit events for owners
- `GET /api/health.php` checks API and database connectivity without returning configuration details

The TeamBog order, kitchen, cashier, inventory, owner, and customer QR-ordering screens use these APIs. Some unrelated legacy screens remain prototypes.
