import psycopg2
import psycopg2.extras
import os
from werkzeug.security import generate_password_hash

# Config
DB_CONFIG = {
    "dbname": "kasir_db",
    "user": "postgres",
    "password": "5432",
    "host": "localhost",
    "port": "5432"
}

def get_db_connection():
    db_url = os.environ.get('DATABASE_URL')
    if db_url:
        return psycopg2.connect(db_url)
    return psycopg2.connect(**DB_CONFIG)

def init_db():
    conn = get_db_connection()

    # Read Schema
    with open('schema.sql', 'r') as f:
        schema = f.read()

    with conn.cursor() as cursor:
        cursor.execute(schema)

        # 1. Seed Roles
        print("Seeding Roles...")
        cursor.execute("INSERT INTO roles (name) VALUES ('admin')")
        cursor.execute("INSERT INTO roles (name) VALUES ('cashier')")

        # 2. Seed Admin User
        print("Seeding Admin User...")
        password_hash = generate_password_hash('admin123')
        cursor.execute(
            "INSERT INTO users (role_id, username, password_hash, full_name) VALUES (%s, %s, %s, %s)",
            (1, 'admin', password_hash, 'System Administrator')
        )

        # 3. Seed Cashier User
        print("Seeding Cashier User...")
        cashier_hash = generate_password_hash('cashier123')
        cursor.execute(
            "INSERT INTO users (role_id, username, password_hash, full_name) VALUES (%s, %s, %s, %s)",
            (2, 'cashier', cashier_hash, 'John Cashier')
        )

        # 4. Seed Categories
        print("Seeding Categories...")
        categories = ['Coffee', 'Tea', 'Pastry', 'Beverage']
        for cat in categories:
            cursor.execute("INSERT INTO categories (name) VALUES (%s)", (cat,))

        # 5. Seed Products
        print("Seeding Products...")
        # Coffee (Not inventory managed)
        cursor.execute("""
            INSERT INTO products (category_id, name, price, is_inventory_managed, stock_quantity)
            VALUES (1, 'Latte', 4.50, FALSE, 0)
        """)
        cursor.execute("""
            INSERT INTO products (category_id, name, price, is_inventory_managed, stock_quantity)
            VALUES (1, 'Cappuccino', 4.00, FALSE, 0)
        """)

        # Beverage (Inventory managed)
        cursor.execute("""
            INSERT INTO products (category_id, name, price, is_inventory_managed, stock_quantity)
            VALUES (4, 'Bottled Water', 1.50, TRUE, 50)
        """)
        cursor.execute("""
            INSERT INTO products (category_id, name, price, is_inventory_managed, stock_quantity)
            VALUES (4, 'Orange Juice', 3.00, TRUE, 20)
        """)

    conn.commit()
    conn.close()
    print("Database initialization complete.")

if __name__ == '__main__':
    init_db()
