import psycopg2
import psycopg2.extras
import click
from flask import current_app, g

def get_db():
    if 'db' not in g:
        g.db = psycopg2.connect(
            dbname="kasir_db",
            user="postgres",
            password="5432",
            host="localhost",
            port="5432",
            cursor_factory=psycopg2.extras.RealDictCursor
        )
    return g.db

def close_db(e=None):
    db = g.pop('db', None)

    if db is not None:
        db.close()

def init_db():
    db = get_db()
    with current_app.open_resource('schema.sql') as f:
        # psycopg2 cannot execute script directly like sqlite3
        # We need to read it and execute.
        # However, executescript is sqlite specific.
        # We can try executing the string, but split by ; might be safer if the driver doesn't support multi-statement.
        # Psycopg2 DOES support multi-statement in one execute() call usually.
        with db.cursor() as cursor:
            cursor.execute(f.read().decode('utf8'))
        db.commit()

@click.command('init-db')
def init_db_command():
    """Clear the existing data and create new tables."""
    init_db()
    click.echo('Initialized the database.')

def init_app(app):
    app.teardown_appcontext(close_db)
    app.cli.add_command(init_db_command)
