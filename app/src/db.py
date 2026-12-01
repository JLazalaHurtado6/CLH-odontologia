"""Conexión a MySQL.

Los datos de conexión llegan como variables de entorno desde el
docker-compose.yml (que a su vez los lee del archivo .env).
DB_HOST vale "db": es el nombre del servicio de MySQL dentro de la red
interna de Docker.
"""
import os
from contextlib import contextmanager

import pymysql
from pymysql.cursors import DictCursor


def obtener_conexion():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "db"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        database=os.environ["DB_NAME"],
        charset="utf8mb4",
        cursorclass=DictCursor,  # cada fila llega como diccionario {columna: valor}
        autocommit=False,
        connect_timeout=5,
    )


@contextmanager
def transaccion():
    """Abre una conexión y entrega un cursor.

    Si todo sale bien hace COMMIT; si ocurre cualquier error (por ejemplo,
    un trigger que lanza SIGNAL) hace ROLLBACK, así nunca quedan datos a medias.
    """
    conexion = obtener_conexion()
    try:
        with conexion.cursor() as cursor:
            yield cursor
        conexion.commit()
    except Exception:
        conexion.rollback()
        raise
    finally:
        conexion.close()
