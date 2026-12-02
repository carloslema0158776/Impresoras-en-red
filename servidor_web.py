"""Interfaz web local. Ejecutar: python3 servidor_web.py."""

import argparse
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from simulador import Simulador


WEB = Path(__file__).resolve().parent / 'web'
ARCHIVOS = {
    '/': ('index.html', 'text/html; charset=utf-8'),
    '/app.css': ('app.css', 'text/css; charset=utf-8'),
    '/app.js': ('app.js', 'text/javascript; charset=utf-8'),
}


def simular(datos):
    """Valida la petición y ejecuta el mismo simulador que usa la consola."""
    if not isinstance(datos, dict):
        raise ValueError('La configuración debe ser un objeto JSON.')
    clientes = datos.get('clientes', 2)
    impresoras = datos.get('impresoras', 1)
    if type(clientes) is not int or not 2 <= clientes <= 20:
        raise ValueError('Elige entre 2 y 20 personas, sin decimales.')
    if type(impresoras) is not int or not 1 <= impresoras <= 10:
        raise ValueError('Elige entre 1 y 10 impresoras, sin decimales.')
    comparar = datos.get('comparar', False)
    mutex = datos.get('sincronizado', True)
    tipo = datos.get('tipo', 'diccionario')
    if type(comparar) is not bool or type(mutex) is not bool:
        raise ValueError('La protección y la comparación deben ser opciones sí/no.')
    if tipo not in ('entero', 'diccionario'):
        raise ValueError('Selecciona solo cantidad o detalle por impresora.')
    casos = [(t, m) for t in ('entero', 'diccionario') for m in (False, True)] if comparar else [(tipo, mutex)]
    resultados = []
    for t, m in casos:
        r = Simulador().ejecutar(t, m, clientes, impresoras, detallado=True)
        for evento in r['eventos']:
            evento.pop('fin', None)  # El orden ya lo calculó el simulador.
        resultados.append(r)
    return {'configuracion': {'clientes': clientes, 'impresoras': impresoras},
            'resultados': resultados}


class PeticionesWeb(BaseHTTPRequestHandler):
    """Sirve archivos fijos y una API; no crea nuevas clases de hilo."""

    def responder(self, codigo, contenido, tipo='application/json; charset=utf-8'):
        cuerpo = json.dumps(contenido, ensure_ascii=False).encode() if isinstance(contenido, dict) else contenido
        self.send_response(codigo)
        self.send_header('Content-Type', tipo)
        self.send_header('Content-Length', str(len(cuerpo)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        ruta = urlsplit(self.path).path
        if ruta == '/favicon.ico':
            self.responder(204, b'')
        elif ruta in ARCHIVOS:
            nombre, tipo = ARCHIVOS[ruta]
            self.responder(200, (WEB / nombre).read_bytes(), tipo)
        else:
            self.responder(404, {'error': 'No encontramos esa página.'})

    def do_POST(self):
        if urlsplit(self.path).path != '/api/simular':
            self.responder(404, {'error': 'Esa operación no existe.'})
            return
        try:
            longitud = int(self.headers.get('Content-Length', '0'))
            if not 0 < longitud <= 4096:
                raise ValueError('La configuración enviada está vacía o es demasiado grande.')
            datos = json.loads(self.rfile.read(longitud).decode('utf-8'))
            resultado = simular(datos)
        except (ValueError, UnicodeError) as exc:
            self.responder(400, {'error': str(exc)})
        except RuntimeError:
            self.responder(503, {'error': 'Los hilos no pudieron completar la prueba. Intenta de nuevo.'})
        else:
            self.responder(200, resultado)


def main():
    parser = argparse.ArgumentParser(description='Simulador de impresoras en el navegador.')
    parser.add_argument('--puerto', type=int, default=8000)
    args = parser.parse_args()
    if not 1 <= args.puerto <= 65535:
        parser.error('El puerto debe estar entre 1 y 65535.')
    try:
        with HTTPServer(('0.0.0.0', args.puerto), PeticionesWeb) as servidor:
            print(f'Abre http://localhost:{args.puerto} en tu navegador.', flush=True)
            print('En Codespaces: pestaña Puertos > puerto indicado > Abrir en el navegador.', flush=True)
            print('Para cerrar el servidor, pulsa Ctrl+C.', flush=True)
            servidor.serve_forever()
    except KeyboardInterrupt:
        print('\nServidor cerrado.')
    except OSError as exc:
        print(f'No se pudo abrir el puerto {args.puerto}: {exc}. Prueba --puerto 8001.')
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
