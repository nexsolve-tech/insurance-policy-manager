# AutoSure - Intelligent Vehicle Insurance Management & Policy Ingestion Platform

A responsive, multi-device web application and extraction pipeline designed for vehicle insurance brokers and MIS teams. The system automatically ingests policy schedules from diverse insurance company PDFs into a structured database, tracks policy renewals through urgency buckets and date range filters, provides instant WhatsApp CRM messaging, and supports two-way live editing with Google Sheets.

**Live Multi-Device Access**: [https://autosure.nexsolve.in/](https://autosure.nexsolve.in/)  
*Accessible on any Mobile Phone, Tablet, Laptop, or Desktop PC with zero installation.*

---

## Key Features

- **Multi-Insurer Intelligent PDF Ingestion**:
  - Automatically identifies providers: **ICICI Lombard, HDFC ERGO, Go Digit, Bajaj General (Bajaj Allianz), Tata AIG, Zurich Kotak, Universal Sompo, Zuno, Cholamandalam MS, Royal Sundaram, United India, National Insurance, Generali Central (Future Generali), Kiwi General Insurance, Shriram General**, plus SBI General, Oriental, and universal fallback formats.
  - Extracts **15 core operational fields**:
    1. Date (Issue/Booking Date)
    2. Customer Name
    3. Mobile Number (with quick unmasking and verification)
    4. Policy Number
    5. Vehicle Number (e.g. `GJ06DQ5297`)
    6. Vehicle (Make / Model / Variant)
    7. Chassis Number (VIN)
    8. Engine Number
    9. HP Bank (Hypothecation / Financed Bank, e.g. HDFC Bank Ltd, Kogta Financial, or None)
    10. Insurance Type (Comprehensive, Standalone OD, Third Party / Liability, Bundled, Endorsement)
    11. Insurance Company
    12. Policy Start Date
    13. Policy End Date
    14. Gross Final Premium
    15. OD / Net Premium

- **Responsive Multi-Device UI (Mobile, Tablet, Desktop)**:
  - Collapsible desktop view and touch-friendly mobile layout.
  - **Dark Theme & Light Theme Switcher** (persisted in local storage).
  - KPI Metric cards (Total Policies, Due in 7 Days, Due in 30 Days, Expired, Gross Premium Booked).

- **Actionable Expiry & Renewal Pipeline**:
  - Urgency buckets: **Expired**, **Next 7 Days**, **15 Days**, **30 Days**, **60 Days**.
  - **Custom Expiry Date Range Filter** (`Start Date` $\rightarrow$ `End Date`).
  - Company and search query filters.
  - **Filter-Aware CSV Export**: Download a CSV of exactly the currently filtered/displayed records with one click.

- **One-Click WhatsApp CRM Integration**:
  - Generates pre-filled WhatsApp renewal reminder messages with vehicle registration, customer name, expiry date, and insurer.

- **Two-Way Live Sync with Google Sheets**:
  - Edits made on any policy in the web app update the matching line item in Google Sheet directly via `Policy_ID`.

---

## Quick Start (Run Locally)

1. **Clone the repository**:
   ```bash
   git clone https://github.com/nexsolve-tech/insurance-policy-manager.git
   cd insurance-policy-manager
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment (`.env`)**:
   Create a `.env` file with your settings (see `.env.example`):
   ```env
   PORT=3000
   GOOGLE_SHEET_WEB_APP_URL=https://script.google.com/macros/s/AKfycbwkfXp1qmZqANX7HccuoQUreLl_N1jha73jvetr9UI83y03Ia346g9q9-ncvQrayq3GPQ/exec
   ```

4. **Start the application**:
   ```bash
   npm start
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

5. **Demo Logins**:
   - **Admin**: `admin@autosure.com` / `admin123`
   - **Manager**: `mehul@mirgroup.com` / `password123`
   - **Agent**: `agent@autosure.com` / `agent123`

---

## Client Handover & Migration Guide

When development is finalized and ready to transfer to the client:

### 1. Transferring GitHub Repository Ownership
1. Go to **Settings** in this GitHub repository.
2. Scroll down to the **Danger Zone** section at the bottom.
3. Click **Transfer ownership**.
4. Enter the client's GitHub username or organization name and confirm.

### 2. Transferring Google Sheet Ownership
1. Open the Google Sheet in Google Drive.
2. Click **Share** $\rightarrow$ add client's Google account email.
3. In the dropdown next to their email, select **Transfer ownership** (Make Owner).

### 3. Deploying to Hostinger (Future Step)
1. In Hostinger hPanel, create a Node.js web application or VPS container.
2. Connect Hostinger to the client's GitHub repository.
3. Set the environment variable `GOOGLE_SHEET_WEB_APP_URL` (or configure MySQL database credentials).
4. Run `npm install && npm start`.
