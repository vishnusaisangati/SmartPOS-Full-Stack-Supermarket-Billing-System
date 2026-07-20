# SmartPOS - Supermarket Billing (POS) Web Application

SmartPOS is a complete Point-of-Sale (POS) supermarket billing system featuring real-time barcode scanning directly through the device's webcam. Built with a Flask backend, a MySQL database, and a plain HTML/CSS/JS frontend powered by QuaggaJS.

---

## Technical Stack
- **Backend:** Python + Flask
- **Database:** MySQL
- **Frontend:** Plain HTML5, CSS3, JavaScript (ES6+)
- **Scanning Library:** QuaggaJS (webcam live barcode decoding)
- **Database Driver:** `mysql-connector-python`

---

## Project Structure
```text
/
├── app.py                  # Flask main backend server
├── config.py               # MySQL connection configuration
├── database/
│   └── schema.sql          # MySQL database schema setup & product seed data
├── static/
│   ├── index.html          # POS terminal web page
│   ├── style.css           # Modern dark-mode dashboard styling
│   └── script.js           # QuaggaJS camera config, cart math, & API calls
├── requirements.txt        # Python package dependencies
└── README.md               # Setup and usage instructions (this file)
```

---

## Setup Instructions

### 1. Database Configuration
Make sure you have a running MySQL server. 

1. Connect to your MySQL client (e.g. MySQL Workbench, command line, or phpMyAdmin).
2. Execute the setup script `/database/schema.sql`. You can do this via the MySQL Command Line:
   ```bash
   mysql -u root -p < database/schema.sql
   ```
   *Note: This creates a database called `supermarket_billing`, structures the `products` table, and seeds it with 15 test items.*

### 2. Configure Environment Variables
If your MySQL server does not run on `localhost` with user `root` and no password, you can configure the connection details by setting the following environment variables on your system:

- `DB_HOST` (Default: `localhost`)
- `DB_USER` (Default: `root`)
- `DB_PASSWORD` (Default: ``)
- `DB_NAME` (Default: `supermarket_billing`)
- `DB_PORT` (Default: `3306`)

Alternatively, you can edit the fallback values in `config.py` directly.

### 3. Install Python Dependencies
Install the required packages using pip:
```bash
pip install -r requirements.txt
```

### 4. Run the Flask Server
Start the development server:
```bash
python app.py
```
By default, the server runs on `http://localhost:5000`.

---

## How to Access and Test

1. Open your web browser and navigate to **`http://localhost:5000`**.
2. To test barcode scanning:
   - Click the **"Start Camera"** button on the live scanner panel.
   - Allow camera access permissions in your browser.
   - Hold a retail grocery product barcode (EAN-13/UPC-A) up to your webcam, or point a printed sheet of barcodes at it.
   - *Note: On mobile devices, the scanner will default to the rear-facing high-resolution camera for better focus.*
3. To test manually (or if you don't have physical barcodes handy):
   - Type or copy one of the seeded barcodes into the **Manual Barcode Entry** form on the left, choose a quantity, and click **"Find & Add Item"**.

---

## Seed Barcodes for Testing
Below is a list of sample products seeded in `database/schema.sql` that you can copy and paste into the manual entry field or print out as barcodes to test the live scanner:

| Barcode | Product Name | Unit Price | Initial Stock |
| :--- | :--- | :--- | :--- |
| **`4006381333931`** | Organic Whole Milk 1L | $2.49 | 50 |
| **`5012345678900`** | Sliced Sourdough Bread 500g | $1.89 | 30 |
| **`7613034947933`** | Greek Style Plain Yogurt 500g | $3.19 | 45 |
| **`3017230010064`** | Nutella Hazelnut Spread 400g | $4.49 | 25 |
| **`8000300192341`** | De Cecco Spaghetti Pasta 500g | $1.29 | 100 |
| **`8410014605007`** | Extra Virgin Olive Oil 750ml | $8.99 | 15 |
| **`4902505086050`** | Premium Jasmine Green Tea 20 Bags | $5.49 | 40 |
| **`9300601362845`** | Organic Clover Honey 500g | $6.79 | 20 |
| **`8801007038131`** | Shin Ramyun Spicy Instant Noodles | $1.49 | 150 |
| **`4890008100347`** | Premium Light Soy Sauce 500ml | $3.15 | 35 |
| **`0079100000025`** | Famous Amos Chocolate Chip Cookies | $2.99 | 60 |
| **`7312040017124`** | Premium Orange Juice 1L | $3.49 | 28 |
| **`8710400311029`** | Gouda Cheese Block 300g | $4.25 | 22 |
| **`6901234567892`** | Jasmine Rice 1kg Bag | $2.99 | 80 |
| **`9780201379624`** | Fresh Gala Apples (Bag of 5) | $3.99 | 50 |

---

## Core Application Behaviors
1. **Barcode Lookup (`GET /lookup/<barcode>`)**: Interacts with the database. If a barcode is found, its details are returned. If not, a `404 Not Found` JSON is returned, triggering a toast warning in the browser.
2. **Scanner Cooldown**: When QuaggaJS detects a barcode, the application displays a temporary visual cooldown (2 seconds) to avoid registering multiple duplicates of the same physical item.
3. **Beep Feedback**: When a product is successfully scanned or checkout is finished, a synthetic audio beep feedback tone triggers in the browser.
4. **Checkout API (`POST /checkout`)**: Sends the cart payload to Flask. The backend performs the operation inside a **MySQL Transaction (`SELECT FOR UPDATE`)** to guarantee thread safety. It verifies stock, decreases inventory, compiles subtotal + 5% tax, and commits.
5. **Printable Digital Receipt**: When checkout finishes, a simulated physical paper receipt displays as a modal, providing a "Print Receipt" function.
