from flask import Blueprint, render_template, request, g, redirect, url_for, flash, session, jsonify, Response
from decorators import login_required, admin_required
import db
import services
import datetime
import csv
import io

bp = Blueprint('admin', __name__, url_prefix='/admin')

@bp.route('/dashboard')
@admin_required
def dashboard():
    database = db.get_db()

    # Reports: Fetch all transactions
    query = """
        SELECT o.id, o.transaction_code, o.total_amount, o.status, o.created_at, u.username as cashier_name
        FROM orders o
        JOIN users u ON o.user_id = u.id
        ORDER BY o.created_at DESC
    """
    with database.cursor() as cursor:
        cursor.execute(query)
        orders = cursor.fetchall()

    return render_template('admin/dashboard.html', orders=orders)

@bp.route('/api/stats')
@admin_required
def get_stats():
    database = db.get_db()
    with database.cursor() as cursor:
        # Daily Revenue
        cursor.execute("""
            SELECT SUM(total_amount) as total
            FROM orders
            WHERE status = 'paid' AND DATE(created_at) = CURRENT_DATE
        """)
        daily_revenue = cursor.fetchone()['total'] or 0

        # Monthly Revenue
        cursor.execute("""
            SELECT SUM(total_amount) as total
            FROM orders
            WHERE status = 'paid'
            AND date_part('month', created_at) = date_part('month', CURRENT_DATE)
            AND date_part('year', created_at) = date_part('year', CURRENT_DATE)
        """)
        monthly_revenue = cursor.fetchone()['total'] or 0

        # Sales Last 7 Days (Bar Chart)
        cursor.execute("""
            SELECT DATE(created_at) as date, SUM(total_amount) as total
            FROM orders
            WHERE status = 'paid' AND created_at >= CURRENT_DATE - INTERVAL '6 days'
            GROUP BY DATE(created_at)
            ORDER BY DATE(created_at)
        """)
        last_7_days = cursor.fetchall()

        # Top 5 Products (Pie Chart)
        cursor.execute("""
            SELECT product_name_snapshot as name, SUM(quantity) as qty
            FROM order_items oi
            JOIN orders o ON oi.order_id = o.id
            WHERE o.status = 'paid'
            GROUP BY product_name_snapshot
            ORDER BY qty DESC
            LIMIT 5
        """)
        top_products = cursor.fetchall()

    return jsonify({
        'daily_revenue': float(daily_revenue),
        'monthly_revenue': float(monthly_revenue),
        'last_7_days': {
            'labels': [str(r['date']) for r in last_7_days],
            'data': [float(r['total']) for r in last_7_days]
        },
        'top_products': {
            'labels': [r['name'] for r in top_products],
            'data': [int(r['qty']) for r in top_products]
        }
    })

@bp.route('/export/csv')
@admin_required
def export_csv():
    database = db.get_db()
    with database.cursor() as cursor:
        cursor.execute("""
            SELECT o.transaction_code, o.created_at, u.username as cashier, o.total_amount, o.status,
                   string_agg(oi.product_name_snapshot || ' (' || oi.quantity || ')', ', ') as items
            FROM orders o
            JOIN users u ON o.user_id = u.id
            LEFT JOIN order_items oi ON o.id = oi.order_id
            GROUP BY o.id, o.transaction_code, o.created_at, u.username, o.total_amount, o.status
            ORDER BY o.created_at DESC
        """)
        rows = cursor.fetchall()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Transaction Code', 'Date', 'Cashier', 'Total Amount', 'Status', 'Items'])

    for row in rows:
        writer.writerow([
            row['transaction_code'],
            row['created_at'],
            row['cashier'],
            row['total_amount'],
            row['status'],
            row['items']
        ])

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-disposition": "attachment; filename=transactions_export.csv"}
    )

@bp.route('/products')
@admin_required
def products():
    database = db.get_db()
    with database.cursor() as cursor:
        cursor.execute("""
            SELECT p.*, c.name as category_name
            FROM products p
            JOIN categories c ON p.category_id = c.id
            ORDER BY p.name
        """)
        products = cursor.fetchall()

        cursor.execute("SELECT * FROM categories")
        categories = cursor.fetchall()

    return render_template('admin/products.html', products=products, categories=categories)

@bp.route('/products/add', methods=['POST'])
@admin_required
def add_product():
    name = request.form['name']
    category_id = request.form['category_id']
    price = request.form['price']
    is_inventory_managed = 'is_inventory_managed' in request.form
    stock_quantity = request.form.get('stock_quantity', 0)

    database = db.get_db()
    with database.cursor() as cursor:
        cursor.execute(
            "INSERT INTO products (name, category_id, price, is_inventory_managed, stock_quantity) VALUES (%s, %s, %s, %s, %s)",
            (name, category_id, price, is_inventory_managed, stock_quantity)
        )
    database.commit()
    return redirect(url_for('admin.products'))

@bp.route('/products/edit/<int:id>', methods=['POST'])
@admin_required
def edit_product(id):
    name = request.form['name']
    category_id = request.form['category_id']
    price = request.form['price']
    is_inventory_managed = 'is_inventory_managed' in request.form
    stock_quantity = request.form.get('stock_quantity', 0)
    is_active = 'is_active' in request.form

    database = db.get_db()
    with database.cursor() as cursor:
        cursor.execute(
            """UPDATE products
               SET name=%s, category_id=%s, price=%s, is_inventory_managed=%s, stock_quantity=%s, is_active=%s
               WHERE id=%s""",
            (name, category_id, price, is_inventory_managed, stock_quantity, is_active, id)
        )
    database.commit()
    return redirect(url_for('admin.products'))

@bp.route('/void/<int:order_id>', methods=['POST'])
@admin_required
def void_transaction(order_id):
    database = db.get_db()
    try:
        services.void_order(database, order_id, session['user_id'])
        flash('Order voided successfully.', 'success')
    except Exception as e:
        flash(f'Error voiding order: {str(e)}', 'error')

    return redirect(url_for('admin.dashboard'))
