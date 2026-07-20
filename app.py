import logging
from functools import wraps
from flask import Flask, request, jsonify, session
import mysql.connector
from mysql.connector import Error as MySQLError
from decimal import Decimal
import random
import json
from werkzeug.security import check_password_hash

from config import Config

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

app = Flask(__name__, static_folder='static', static_url_path='')
app.secret_key = Config.SECRET_KEY

def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'username' not in session:
            return jsonify({"error": "Authentication required. Please log in."}), 401
        return f(*args, **kwargs)
    return decorated_function

def owner_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'username' not in session:
            return jsonify({"error": "Authentication required. Please log in."}), 401
        if session.get('role') != 'owner':
            return jsonify({"error": "Access denied. Owner permissions required."}), 403
        return f(*args, **kwargs)
    return decorated_function

def get_db_connection():
    """Establishes and returns a connection to the MySQL database using mysql-connector-python."""
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DB,
        port=Config.MYSQL_PORT
    )

def generate_txn_id(cursor):
    """Generates a unique transaction ID matching the TXN-XXXXXXXXXX format (10 random digits)."""
    while True:
        num = random.randint(1000000000, 9999999999)
        txn_id = f"TXN-{num}"
        # Check database for uniqueness
        cursor.execute("SELECT id FROM transactions WHERE txn_id = %s", (txn_id,))
        if not cursor.fetchone():
            return txn_id


@app.route('/')
def index():
    """Serves the main application page."""
    return app.send_static_file('index.html')

@app.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON request body"}), 400
    
    username = data.get('username')
    password = data.get('password')
    
    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400
        
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT id, username, password_hash, role FROM users WHERE username = %s", (username,))
        user = cursor.fetchone()
        
        if user and check_password_hash(user['password_hash'], password):
            session.clear()
            session['user_id'] = user['id']
            session['username'] = user['username']
            session['role'] = user['role']
            return jsonify({
                "status": "success",
                "username": user['username'],
                "role": user['role']
            })
        else:
            return jsonify({"error": "Invalid username or password"}), 401
    except MySQLError as db_err:
        logging.error(f"Database error during login: {db_err}")
        return jsonify({"error": "Database connection error"}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

@app.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({"status": "success", "message": "Logged out successfully"})

@app.route('/auth/status', methods=['GET'])
def auth_status():
    if 'username' in session:
        return jsonify({
            "logged_in": True,
            "username": session['username'],
            "role": session['role']
        })
    return jsonify({"logged_in": False})

@app.route('/forgot-password', methods=['POST'])
def forgot_password():
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON request body"}), 400
    
    username = data.get('username')
    if not username:
        return jsonify({"error": "Username is required"}), 400

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT id, email FROM users WHERE username = %s", (username,))
        user = cursor.fetchone()

        if user:
            import secrets
            from datetime import datetime, timedelta
            from email_alerts import send_reset_password_email
            
            token = secrets.token_urlsafe(32)
            expiry = datetime.now() + timedelta(minutes=15)
            
            cursor.execute(
                "UPDATE users SET reset_token = %s, reset_token_expiry = %s WHERE id = %s",
                (token, expiry, user['id'])
            )
            connection.commit()
            
            reset_link = f"http://localhost:5000/reset-password/{token}"
            
            import threading
            threading.Thread(
                target=send_reset_password_email, 
                args=(user['email'], reset_link), 
                daemon=True
            ).start()

    except MySQLError as db_err:
        logging.error(f"Database error during forgot-password: {db_err}")
    except Exception as e:
        logging.error(f"Unexpected error: {e}")
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

    # Always return a generic success message to prevent user enumeration
    return jsonify({
        "status": "success",
        "message": "If that account exists, a password reset link has been sent to the associated email address."
    })

@app.route('/reset-password/<token>', methods=['GET'])
def serve_reset_password(token):
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, reset_token_expiry FROM users WHERE reset_token = %s",
            (token,)
        )
        user = cursor.fetchone()
        
        from datetime import datetime
        if user and user['reset_token_expiry'] and user['reset_token_expiry'] > datetime.now():
            # Serve Set New Password page
            return f"""<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SmartPOS - Reset Password</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        :root {{
            --bg-dark: #ffffff;
            --bg-card: #ffffff;
            --bg-input: #ffffff;
            --border-color: #15803d;
            --text-primary: #15803d;
            --text-secondary: #15803d;
            --primary-color: #15803d;
            --primary-hover: #166534;
            --danger-color: #ef4444;
            --border-radius-lg: 16px;
            --border-radius-md: 8px;
            --transition-speed: 0.3s;
            --font-ui: 'Inter', sans-serif;
        }}
        * {{ box-sizing: border-box; margin: 0; padding: 0; }}
        body {{
            font-family: var(--font-ui);
            background-color: var(--bg-dark);
            color: var(--text-primary);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 20px;
        }}
        .reset-card {{
            background-color: var(--bg-card);
            border: 2px solid var(--border-color);
            border-radius: var(--border-radius-lg);
            padding: 40px;
            width: 100%;
            max-width: 420px;
            box-shadow: 0 10px 25px rgba(21, 128, 61, 0.15);
        }}
        .logo {{
            text-align: center;
            margin-bottom: 30px;
        }}
        .logo i {{
            font-size: 3rem;
            color: var(--primary-color);
            margin-bottom: 12px;
        }}
        .logo h2 {{
            font-size: 1.8rem;
            font-weight: 700;
            margin-bottom: 4px;
        }}
        .sub-title {{
            font-size: 0.75rem;
            color: var(--text-secondary);
            text-transform: uppercase;
            letter-spacing: 1.5px;
            font-weight: 600;
        }}
        .form-group {{ margin-bottom: 20px; }}
        label {{
            display: block;
            font-size: 0.875rem;
            font-weight: 600;
            margin-bottom: 8px;
        }}
        input {{
            width: 100%;
            padding: 12px;
            border: 1px solid var(--border-color);
            border-radius: var(--border-radius-md);
            font-size: 1rem;
            outline: none;
            color: var(--text-primary);
            background-color: var(--bg-input);
        }}
        .btn {{
            width: 100%;
            padding: 14px;
            border: none;
            border-radius: var(--border-radius-md);
            background-color: var(--primary-color);
            color: #ffffff;
            font-size: 1rem;
            font-weight: 600;
            cursor: pointer;
            display: inline-flex;
            justify-content: center;
            align-items: center;
            gap: 8px;
            transition: background-color var(--transition-speed);
        }}
        .btn:hover {{ background-color: var(--primary-hover); }}
        .error-msg {{
            color: var(--danger-color);
            font-size: 0.9rem;
            margin-bottom: 15px;
            display: none;
            text-align: center;
        }}
        .back-link {{
            display: block;
            text-align: center;
            margin-top: 20px;
            color: var(--primary-color);
            text-decoration: none;
            font-weight: 600;
            font-size: 0.9rem;
        }}
        .back-link:hover {{ text-decoration: underline; }}
    </style>
</head>
<body>
    <div class="reset-card">
        <div class="logo">
            <i class="fa-solid fa-key"></i>
            <h2>SmartPOS</h2>
            <span class="sub-title">Set New Password</span>
        </div>
        
        <div id="error-alert" class="error-msg"></div>

        <form id="reset-form" method="POST" action="/reset-password/{token}">
            <div class="form-group">
                <label for="new_password">New Password</label>
                <input type="password" id="new_password" name="new_password" required placeholder="Min 6 characters">
            </div>
            <div class="form-group">
                <label for="confirm_password">Confirm Password</label>
                <input type="password" id="confirm_password" required placeholder="Repeat password">
            </div>
            <button type="submit" class="btn">
                <i class="fa-solid fa-check"></i> Reset Password
            </button>
        </form>

        <a href="/" class="back-link">Back to Login</a>

        <script>
            const form = document.getElementById('reset-form');
            const errorAlert = document.getElementById('error-alert');
            const newPassword = document.getElementById('new_password');
            const confirmPassword = document.getElementById('confirm_password');

            form.addEventListener('submit', (e) => {{
                if (newPassword.value.length < 6) {{
                    e.preventDefault();
                    errorAlert.textContent = "Password must be at least 6 characters long.";
                    errorAlert.style.display = 'block';
                    return;
                }}
                if (newPassword.value !== confirmPassword.value) {{
                    e.preventDefault();
                    errorAlert.textContent = "Passwords do not match.";
                    errorAlert.style.display = 'block';
                    return;
                }}
            }});
        </script>
    </div>
</body>
</html>"""
    except Exception as e:
        logging.error(f"Error serving reset password page: {e}")
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

    # Serve Expired or Invalid link page
    return """<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SmartPOS - Reset Link Expired</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <style>
        :root {
            --bg-dark: #ffffff;
            --bg-card: #ffffff;
            --border-color: #ef4444;
            --text-primary: #15803d;
            --text-secondary: #15803d;
            --primary-color: #15803d;
            --primary-hover: #166534;
            --danger-color: #ef4444;
            --border-radius-lg: 16px;
            --border-radius-md: 8px;
            --font-ui: 'Inter', sans-serif;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: var(--font-ui);
            background-color: var(--bg-dark);
            color: var(--text-primary);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            padding: 20px;
        }
        .expired-card {
            background-color: var(--bg-card);
            border: 2px solid var(--danger-color);
            border-radius: var(--border-radius-lg);
            padding: 40px;
            width: 100%;
            max-width: 420px;
            box-shadow: 0 10px 25px rgba(239, 68, 68, 0.15);
            text-align: center;
        }
        .expired-card i {
            font-size: 4rem;
            color: var(--danger-color);
            margin-bottom: 20px;
        }
        .expired-card h2 {
            font-size: 1.8rem;
            font-weight: 700;
            margin-bottom: 15px;
            color: var(--danger-color);
        }
        .expired-card p {
            line-height: 1.5;
            margin-bottom: 25px;
            color: #374151;
        }
        .btn {
            display: inline-flex;
            padding: 12px 24px;
            border-radius: var(--border-radius-md);
            background-color: var(--primary-color);
            color: #ffffff;
            font-weight: 600;
            text-decoration: none;
            align-items: center;
            gap: 8px;
            transition: background-color 0.3s;
        }
        .btn:hover { background-color: var(--primary-hover); }
    </style>
</head>
<body>
    <div class="expired-card">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <h2>Link Expired</h2>
        <p>This password reset link has expired or is invalid. Please request a new one.</p>
        <a href="/" class="btn">
            <i class="fa-solid fa-arrow-left"></i> Back to Login
        </a>
    </div>
</body>
</html>"""

@app.route('/reset-password/<token>', methods=['POST'])
def handle_reset_password(token):
    from werkzeug.security import generate_password_hash
    from flask import redirect
    
    new_password = request.form.get('new_password') or (request.get_json() or {}).get('new_password')
    if not new_password or len(new_password) < 6:
        return "Password must be at least 6 characters long.", 400

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            "SELECT id, reset_token_expiry FROM users WHERE reset_token = %s",
            (token,)
        )
        user = cursor.fetchone()
        
        from datetime import datetime
        if user and user['reset_token_expiry'] and user['reset_token_expiry'] > datetime.now():
            hashed_pwd = generate_password_hash(new_password)
            cursor.execute(
                "UPDATE users SET password_hash = %s, reset_token = NULL, reset_token_expiry = NULL WHERE id = %s",
                (hashed_pwd, user['id'])
            )
            connection.commit()
            return redirect('/?reset=success')
        else:
            return "Invalid or expired token.", 400
    except MySQLError as db_err:
        logging.error(f"Database error during password reset: {db_err}")
        return "Database error occurred.", 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

@app.route('/lookup/<barcode>', methods=['GET'])
@login_required
def lookup_product(barcode):
    """
    Looks up a product by its barcode in the MySQL database.
    Returns:
        JSON: { name, price, stock } if found.
        JSON: { error: message } with 404/500 code otherwise.
    """
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        # Create a dictionary cursor to return rows as dicts
        cursor = connection.cursor(dictionary=True)
        
        sql = "SELECT name, price, stock FROM products WHERE barcode = %s"
        cursor.execute(sql, (barcode,))
        product = cursor.fetchone()
        
        if product:
            # Convert Decimal price to float for JSON serialization
            return jsonify({
                "barcode": barcode,
                "name": product["name"],
                "price": float(product["price"]),
                "stock": product["stock"]
            })
        else:
            return jsonify({"error": f"Product with barcode '{barcode}' not found"}), 404

    except MySQLError as db_err:
        logging.error(f"Database error during product lookup: {db_err}")
        return jsonify({"error": "Database connection or query error. Please check configuration."}), 500
    except Exception as e:
        logging.error(f"Unexpected error: {e}")
        return jsonify({"error": "An unexpected error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

@app.route('/search', methods=['GET'])
@login_required
def search_products():
    """
    Searches products by name matching a LIKE query.
    Returns:
        JSON: List of matching products: [{ barcode, name, price, stock }]
    """
    query = request.args.get('q', '').strip()
    # Handle empty/short queries gracefully (don't search on empty string)
    if not query:
        return jsonify([])

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        sql = "SELECT barcode, name, price, stock FROM products WHERE name LIKE %s LIMIT 10"
        cursor.execute(sql, (f"%{query}%",))
        products = cursor.fetchall()

        # Convert Decimal prices to floats for JSON serialization
        for p in products:
            p["price"] = float(p["price"])

        return jsonify(products)
    except MySQLError as db_err:
        logging.error(f"Database error during product search: {db_err}")
        return jsonify({"error": "Database error occurred."}), 500
    except Exception as e:
        logging.error(f"Unexpected error during product search: {e}")
        return jsonify({"error": "An unexpected error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

def calculate_discount(subtotal):
    """
    Returns automatic discount percentage based on cart subtotal:
    - subtotal < 100: 0%
    - 100 <= subtotal <= 199: 2%
    - 200 <= subtotal <= 349: 5%
    - 350 <= subtotal <= 499: 8%
    - 500 <= subtotal <= 749: 10%
    - subtotal >= 750: 15%
    """
    sub = float(subtotal)
    if sub < 100:
        return 0.0
    elif sub < 200:
        return 2.0
    elif sub < 350:
        return 5.0
    elif sub < 500:
        return 8.0
    elif sub < 750:
        return 10.0
    else:
        return 15.0

@app.route('/checkout', methods=['POST'])
@login_required
def checkout():
    """
    Accepts a JSON list of items (each with barcode and quantity), validates stock,
    updates database stock, and returns a transaction receipt with automatic tiered discount.
    """
    body = request.get_json()

    if isinstance(body, list):
        cart = body
    elif isinstance(body, dict):
        cart = body.get("cart")
    else:
        return jsonify({"error": "Invalid request payload format. Expected a JSON array or object."}), 400

    if not cart or not isinstance(cart, list):
        return jsonify({"error": "Invalid cart data format. Expected a list of items."}), 400

    if len(cart) == 0:
        return jsonify({"error": "Cart is empty."}), 400

    # Sort cart items by barcode (ascending) to prevent database deadlocks under concurrent checkouts
    cart = sorted(cart, key=lambda x: str(x.get("barcode", "")) if isinstance(x, dict) else "")

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        # Start transactional checkout block
        connection.start_transaction()
        
        # Create dictionary cursor
        cursor = connection.cursor(dictionary=True)
        
        receipt_items = []
        subtotal = Decimal('0.00')
        low_stock_items = []

        for item in cart:
            barcode = item.get("barcode")
            quantity_requested = item.get("quantity", 0)

            if not barcode or quantity_requested <= 0:
                connection.rollback()
                return jsonify({"error": f"Invalid item details in cart: {item}"}), 400

            # Lock the row for update to prevent concurrent checkout race conditions
            sql_select = "SELECT id, name, price, stock FROM products WHERE barcode = %s FOR UPDATE"
            cursor.execute(sql_select, (barcode,))
            product = cursor.fetchone()

            if not product:
                connection.rollback()
                return jsonify({"error": f"Product with barcode '{barcode}' not found in database."}), 404

            product_name = product["name"]
            price = product["price"]
            stock_available = product["stock"]

            if stock_available < quantity_requested:
                connection.rollback()
                return jsonify({
                    "error": f"Insufficient stock for '{product_name}'. Requested: {quantity_requested}, Available: {stock_available}"
                }), 400

            # Calculate item total
            item_total = price * Decimal(str(quantity_requested))
            subtotal += item_total

            receipt_items.append({
                "barcode": barcode,
                "name": product_name,
                "price": float(price),
                "quantity": quantity_requested,
                "total": float(item_total)
            })

            # Deduct stock
            new_stock = stock_available - quantity_requested
            sql_update = "UPDATE products SET stock = %s WHERE id = %s"
            cursor.execute(sql_update, (new_stock, product["id"]))

            if new_stock <= 5:
                low_stock_items.append({
                    "name": product_name,
                    "barcode": barcode,
                    "stock": new_stock
                })

        # Calculations
        discount_pct = calculate_discount(subtotal)
        discount_amount = subtotal * Decimal(str(discount_pct / 100.0))

        discounted_subtotal = subtotal - discount_amount
        tax_rate = Decimal('0.05')
        tax = discounted_subtotal * tax_rate
        total = discounted_subtotal + tax

        # Format calculations to 2 decimal places for financial safety
        subtotal_rounded = float(subtotal.quantize(Decimal('0.01')))
        discount_rounded = float(discount_amount.quantize(Decimal('0.01')))
        tax_rounded = float(tax.quantize(Decimal('0.01')))
        total_rounded = float(total.quantize(Decimal('0.01')))

        # Generate unique transaction ID and serialize items
        txn_id = generate_txn_id(cursor)
        items_json_str = json.dumps(receipt_items)

        # Log transaction in database (including discount_percent and discount_amount)
        sql_insert_txn = """
            INSERT INTO transactions (txn_id, items_json, discount_percent, discount_amount, subtotal, tax, total)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """
        cursor.execute(sql_insert_txn, (txn_id, items_json_str, discount_pct, discount_rounded, subtotal_rounded, tax_rounded, total_rounded))

        # Commit changes to database
        connection.commit()

        logging.info(f"Checkout transaction completed. Total: ${total_rounded}, Discount: ${discount_rounded}, TxId: {txn_id}")

        # Asynchronously trigger low stock email alerts
        if low_stock_items:
            import threading
            from email_alerts import send_low_stock_email
            
            def trigger_alerts(items):
                for item in items:
                    send_low_stock_email(item["name"], item["barcode"], item["stock"])
                    
            threading.Thread(target=trigger_alerts, args=(low_stock_items,), daemon=True).start()

        return jsonify({
            "status": "success",
            "txn_id": txn_id,
            "items": receipt_items,
            "discount_percent": discount_pct,
            "discount_amount": discount_rounded,
            "subtotal": subtotal_rounded,
            "tax": tax_rounded,
            "total": total_rounded
        })

    except MySQLError as db_err:
        logging.error(f"Database error during checkout transaction: {db_err}")
        if connection:
            try:
                connection.rollback()
            except Exception as rollback_err:
                logging.error(f"Rollback failed: {rollback_err}")
        return jsonify({"error": "Database error occurred. Checkout transaction aborted."}), 500
    except Exception as e:
        logging.error(f"Unexpected error during checkout: {e}")
        if connection:
            try:
                connection.rollback()
            except Exception as rollback_err:
                logging.error(f"Rollback failed: {rollback_err}")
        return jsonify({"error": "An unexpected error occurred during processing."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

@app.route('/test-low-stock-email/<barcode>', methods=['GET'])
def test_low_stock_email(barcode):
    """
    Manually triggers a low stock email for the product with the given barcode.
    This is for development/testing purposes only.
    """
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        sql = "SELECT name, stock FROM products WHERE barcode = %s"
        cursor.execute(sql, (barcode,))
        product = cursor.fetchone()
        
        if not product:
            return jsonify({"error": f"Product with barcode '{barcode}' not found"}), 404
            
        product_name = product["name"]
        stock = product["stock"]
        
        from email_alerts import send_low_stock_email
        send_low_stock_email(product_name, barcode, stock)
        
        return jsonify({
            "status": "success",
            "message": f"Test email triggered for product '{product_name}' with stock {stock}."
        })
    except MySQLError as db_err:
        logging.error(f"Database error during test email trigger: {db_err}")
        return jsonify({"error": "Database error occurred."}), 500
    except Exception as e:
        logging.error(f"Unexpected error in test route: {e}")
        return jsonify({"error": "An unexpected error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


@app.route('/reports/daily', methods=['GET'])
@owner_required
def get_daily_report():
    """
    Returns daily stats: total transaction count, total revenue, transaction details list,
    and the top 5 best selling products by quantity sold today.
    """
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # 1. Total transaction count today
        cursor.execute("SELECT COUNT(*) as txn_count FROM transactions WHERE DATE(created_at) = CURDATE()")
        txn_count = cursor.fetchone()["txn_count"]

        # 2. Total revenue today
        cursor.execute("SELECT IFNULL(SUM(total), 0) as revenue FROM transactions WHERE DATE(created_at) = CURDATE()")
        revenue = float(cursor.fetchone()["revenue"])

        # 3. List of today's transactions
        cursor.execute("""
            SELECT txn_id, created_at, total, items_json 
            FROM transactions 
            WHERE DATE(created_at) = CURDATE() 
            ORDER BY created_at DESC
        """)
        rows = cursor.fetchall()

        today_transactions = []
        from collections import Counter
        top_products_counter = Counter()
        product_names = {}

        for row in rows:
            # Parse items from items_json
            items = json.loads(row["items_json"])
            qty_sum = sum(item.get("quantity", 0) for item in items)
            
            # Format time to HH:MM AM/PM
            formatted_time = row["created_at"].strftime("%I:%M %p")
            
            today_transactions.append({
                "txn_id": row["txn_id"],
                "time": formatted_time,
                "items_count": qty_sum,
                "total": float(row["total"])
            })

            # Track product quantities for top sellers
            for item in items:
                barcode = item.get("barcode")
                name = item.get("name")
                quantity = item.get("quantity", 0)
                if barcode:
                    top_products_counter[barcode] += quantity
                    product_names[barcode] = name

        # 4. Top 5 best selling products by quantity
        top_5_products = []
        for barcode, qty in top_products_counter.most_common(5):
            top_5_products.append({
                "barcode": barcode,
                "name": product_names[barcode],
                "quantity": qty
            })

        return jsonify({
            "status": "success",
            "today_transactions_count": txn_count,
            "today_revenue": revenue,
            "transactions": today_transactions,
            "top_products": top_5_products
        })
    except MySQLError as db_err:
        logging.error(f"Database error during daily reports generation: {db_err}")
        return jsonify({"error": "Database error occurred."}), 500
    except Exception as e:
        logging.error(f"Unexpected error: {e}")
        return jsonify({"error": "An unexpected error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


@app.route('/reports/transactions', methods=['GET'])
@owner_required
def get_reports_transactions_history():
    """
    Returns a paginated list of all transactions in descending order of creation.
    """
    try:
        page = int(request.args.get('page', 1))
        limit = int(request.args.get('limit', 10))
        if page < 1:
            page = 1
        if limit < 1:
            limit = 10
    except ValueError:
        page = 1
        limit = 10

    offset = (page - 1) * limit

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # Get total count
        cursor.execute("SELECT COUNT(*) as total_count FROM transactions")
        total_count = cursor.fetchone()["total_count"]

        # Get paginated data
        sql = """
            SELECT txn_id, items_json, subtotal, tax, total, created_at 
            FROM transactions 
            ORDER BY created_at DESC 
            LIMIT %s OFFSET %s
        """
        cursor.execute(sql, (limit, offset))
        rows = cursor.fetchall()

        transactions = []
        for row in rows:
            items = json.loads(row["items_json"])
            items_count = sum(item.get("quantity", 0) for item in items)
            transactions.append({
                "txn_id": row["txn_id"],
                "created_at": row["created_at"].strftime("%Y-%m-%d %I:%M %p"),
                "subtotal": float(row["subtotal"]),
                "tax": float(row["tax"]),
                "total": float(row["total"]),
                "items_count": items_count
            })

        total_pages = (total_count + limit - 1) // limit if total_count > 0 else 1

        return jsonify({
            "status": "success",
            "transactions": transactions,
            "total_count": total_count,
            "page": page,
            "limit": limit,
            "total_pages": total_pages
        })
    except MySQLError as db_err:
        logging.error(f"Database error during history generation: {db_err}")
        return jsonify({"error": "Database error occurred."}), 500
    except Exception as e:
        logging.error(f"Unexpected error: {e}")
        return jsonify({"error": "An unexpected error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


@app.route('/products', methods=['GET'])
@owner_required
def get_products():
    try:
        page = request.args.get('page')
        limit = request.args.get('limit')
        
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        
        if page and limit:
            page = int(page)
            limit = int(limit)
            offset = (page - 1) * limit
            
            cursor.execute("SELECT COUNT(*) as total_count FROM products")
            total_count = cursor.fetchone()["total_count"]
            
            cursor.execute("SELECT barcode, name, price, stock FROM products LIMIT %s OFFSET %s", (limit, offset))
            products = cursor.fetchall()
            for p in products:
                p["price"] = float(p["price"])
                
            total_pages = (total_count + limit - 1) // limit if total_count > 0 else 1
            return jsonify({
                "status": "success",
                "products": products,
                "total_count": total_count,
                "page": page,
                "limit": limit,
                "total_pages": total_pages
            })
        else:
            cursor.execute("SELECT barcode, name, price, stock FROM products")
            products = cursor.fetchall()
            for p in products:
                p["price"] = float(p["price"])
            return jsonify({
                "status": "success",
                "products": products
            })
    except Exception as e:
        logging.error(f"Error getting products: {e}")
        return jsonify({"error": "An unexpected error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

@app.route('/products', methods=['POST'])
@owner_required
def add_product():
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON request body."}), 400
    
    barcode = data.get('barcode', '').strip()
    name = data.get('name', '').strip()
    price_val = data.get('price')
    stock_val = data.get('stock')
    
    if not barcode:
        return jsonify({"error": "Barcode is required and cannot be empty."}), 400
    if not name:
        return jsonify({"error": "Name is required and cannot be empty."}), 400
        
    try:
        price = Decimal(str(price_val))
        if price <= 0:
            return jsonify({"error": "Price must be greater than 0."}), 400
    except (ValueError, TypeError, ArithmeticError):
        return jsonify({"error": "Price must be a valid positive decimal number."}), 400
        
    try:
        stock = int(stock_val)
        if stock < 0:
            return jsonify({"error": "Stock must be a non-negative integer."}), 400
    except (ValueError, TypeError):
        return jsonify({"error": "Stock must be a valid integer."}), 400
        
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        
        # Check barcode uniqueness
        cursor.execute("SELECT id FROM products WHERE barcode = %s", (barcode,))
        if cursor.fetchone():
            return jsonify({"error": f"Product with barcode '{barcode}' already exists."}), 400
            
        cursor.execute(
            "INSERT INTO products (barcode, name, price, stock) VALUES (%s, %s, %s, %s)",
            (barcode, name, price, stock)
        )
        connection.commit()
        return jsonify({"status": "success", "message": "Product added successfully."}), 201
    except MySQLError as db_err:
        logging.error(f"Database error during product insertion: {db_err}")
        return jsonify({"error": "Database error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

@app.route('/products/<barcode>', methods=['PUT'])
@owner_required
def edit_product(barcode):
    barcode = barcode.strip()
    data = request.get_json()
    if not data:
        return jsonify({"error": "Missing JSON request body."}), 400
        
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        
        # Check if product exists
        cursor.execute("SELECT id, name, price, stock FROM products WHERE barcode = %s", (barcode,))
        product = cursor.fetchone()
        if not product:
            return jsonify({"error": f"Product with barcode '{barcode}' not found."}), 404
            
        # Prepare updates
        name = data.get('name', product['name']).strip()
        price_val = data.get('price', product['price'])
        stock_val = data.get('stock', product['stock'])
        
        if not name:
            return jsonify({"error": "Name cannot be empty."}), 400
            
        try:
            price = Decimal(str(price_val))
            if price <= 0:
                return jsonify({"error": "Price must be greater than 0."}), 400
        except (ValueError, TypeError, ArithmeticError):
            return jsonify({"error": "Price must be a valid positive decimal number."}), 400
            
        try:
            stock = int(stock_val)
            if stock < 0:
                return jsonify({"error": "Stock must be a non-negative integer."}), 400
        except (ValueError, TypeError):
            return jsonify({"error": "Stock must be a valid integer."}), 400
            
        cursor.execute(
            "UPDATE products SET name = %s, price = %s, stock = %s WHERE barcode = %s",
            (name, price, stock, barcode)
        )
        connection.commit()
        return jsonify({"status": "success", "message": "Product updated successfully."})
    except MySQLError as db_err:
        logging.error(f"Database error during product update: {db_err}")
        return jsonify({"error": "Database error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

@app.route('/products/<barcode>', methods=['DELETE'])
@owner_required
def delete_product(barcode):
    barcode = barcode.strip()
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        
        # Check if product exists
        cursor.execute("SELECT id FROM products WHERE barcode = %s", (barcode,))
        product = cursor.fetchone()
        if not product:
            return jsonify({"error": f"Product with barcode '{barcode}' not found."}), 404
            
        # Check transaction references
        cursor.execute("SELECT COUNT(*) as cnt FROM transactions WHERE items_json LIKE %s", (f'%"barcode": "{barcode}"%',))
        ref_count = cursor.fetchone()["cnt"]
        
        if ref_count > 0:
            return jsonify({
                "error": f"Product cannot be deleted because it has transaction history. Try setting its stock to 0 instead."
            }), 400
            
        cursor.execute("DELETE FROM products WHERE barcode = %s", (barcode,))
        connection.commit()
        return jsonify({"status": "success", "message": "Product deleted successfully."})
    except MySQLError as db_err:
        logging.error(f"Database error during product deletion: {db_err}")
        return jsonify({"error": "Database error occurred."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()


if __name__ == '__main__':
    logging.info("Starting Supermarket Billing Development Server on port 5000...")
    app.run(host='0.0.0.0', port=5000, debug=True)
