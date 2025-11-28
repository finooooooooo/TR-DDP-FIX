from flask import Blueprint, render_template, abort
from decorators import login_required
import db

bp = Blueprint('pos', __name__, url_prefix='/pos')

@bp.route('/')
@login_required
def index():
    return render_template('pos/index.html')

@bp.route('/receipt/<int:order_id>')
@login_required
def receipt(order_id):
    database = db.get_db()
    with database.cursor() as cursor:
        # Fetch Order Header
        cursor.execute("""
            SELECT o.*, u.username as cashier_name
            FROM orders o
            JOIN users u ON o.user_id = u.id
            WHERE o.id = %s
        """, (order_id,))
        order = cursor.fetchone()

        if not order:
            abort(404)

        # Fetch Items
        cursor.execute("""
            SELECT * FROM order_items WHERE order_id = %s
        """, (order_id,))
        items = cursor.fetchall()

    return render_template('pos/receipt.html', order=order, items=items)
