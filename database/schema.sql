-- Supermarket Billing (POS) Database Schema and Seed Data

CREATE DATABASE IF NOT EXISTS supermarket_billing;
USE supermarket_billing;

CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    barcode VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    stock INT NOT NULL DEFAULT 0
);

-- Seed data: 15 sample grocery items
INSERT INTO products (barcode, name, price, stock) VALUES
('4006381333931', 'Organic Whole Milk 1L', 2.49, 50),
('5012345678900', 'Sliced Sourdough Bread 500g', 1.89, 30),
('7613034947933', 'Greek Style Plain Yogurt 500g', 3.19, 45),
('3017230010064', 'Nutella Hazelnut Spread 400g', 4.49, 25),
('8000300192341', 'De Cecco Spaghetti Pasta 500g', 1.29, 100),
('8410014605007', 'Extra Virgin Olive Oil 750ml', 8.99, 15),
('4902505086050', 'Premium Jasmine Green Tea 20 Bags', 5.49, 40),
('9300601362845', 'Organic Clover Honey 500g', 6.79, 20),
('8801007038131', 'Shin Ramyun Spicy Instant Noodles', 1.49, 150),
('4890008100347', 'Premium Light Soy Sauce 500ml', 3.15, 35),
('0079100000025', 'Famous Amos Chocolate Chip Cookies', 2.99, 60),
('7312040017124', 'Premium Orange Juice 1L', 3.49, 28),
('8710400311029', 'Gouda Cheese Block 300g', 4.25, 22),
('6901234567892', 'Jasmine Rice 1kg Bag', 2.99, 80),
('9780201379624', 'Fresh Gala Apples (Bag of 5)', 3.99, 50)
ON DUPLICATE KEY UPDATE 
    name = VALUES(name), 
    price = VALUES(price), 
    stock = VALUES(stock);

CREATE TABLE IF NOT EXISTS transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    txn_id VARCHAR(50) UNIQUE NOT NULL,
    items_json TEXT NOT NULL,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    subtotal DECIMAL(10,2) NOT NULL,
    tax DECIMAL(10,2) NOT NULL,
    total DECIMAL(10,2) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    email VARCHAR(255),
    reset_token VARCHAR(255),
    reset_token_expiry DATETIME
);

-- Seed default users: admin (password: admin123), cashier (password: cashier123)
INSERT INTO users (username, password_hash, role, email) VALUES
('admin', 'scrypt:32768:8:1$RbNoF9qTNrTff4uj$300cda38785b2c1bf9aa0f788c872b1d542495be730806e4a98465a8b1234e08ee17ae9518d0f99f60d9cbc5cc030e3bbd7a146d61a5a0c0ca6d51c9262ecaaf', 'owner', 'vishnusaisangati@gmail.com'),
('cashier', 'scrypt:32768:8:1$AfF6EOwYqTS6EbIB$30504b4318a7d5215f2c5446ded72346b7466712686af6ffb7b390e5e9ae9e00c86c9672a70e283eb241e6f6a479c98fa2ffebde9318a3b031c477d3f800b200', 'cashier', 'vishnusaisangati@gmail.com')
ON DUPLICATE KEY UPDATE
    password_hash = VALUES(password_hash),
    role = VALUES(role),
    email = VALUES(email);

