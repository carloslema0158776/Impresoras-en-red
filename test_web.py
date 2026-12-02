import json
import unittest
from http.server import HTTPServer
from threading import Thread
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from servidor_web import PeticionesWeb, simular


class PruebasWeb(unittest.TestCase):
    def test_cuatro_versiones(self):
        for personas, impresoras in [(2, 1), (5, 3), (2, 5), (20, 10)]:
            with self.subTest(personas=personas, impresoras=impresoras):
                datos = simular({'clientes': personas, 'impresoras': impresoras, 'comparar': True})
                self.assertEqual(len(datos['resultados']), 4)
                for r in datos['resultados']:
                    self.assertEqual(r['carrera'], not r['sincronizado'])
                    self.assertEqual(len(r['eventos']), personas)
                    self.assertEqual(len(r['aceptadas']), min(personas, impresoras) if r['sincronizado'] else personas)
                    for e in r['eventos']:
                        self.assertNotIn('fin', e)
                        self.assertIn('antes', e)
                        self.assertIn('despues', e)

    def test_datos_invalidos(self):
        for datos in ([], None, {'clientes': True}, {'clientes': 1}, {'clientes': 21},
                      {'impresoras': 0}, {'impresoras': 11}, {'impresoras': 1.2},
                      {'sincronizado': 'false'}, {'comparar': 1}, {'tipo': 'lista'}):
            with self.subTest(datos=datos), self.assertRaises(ValueError):
                simular(datos)

    def test_no_se_acumulan_reservas(self):
        a = simular({})['resultados'][0]
        b = simular({})['resultados'][0]
        self.assertEqual(len(a['aceptadas']), 1)
        self.assertEqual(len(b['aceptadas']), 1)

    def test_http(self):
        servidor = HTTPServer(('127.0.0.1', 0), PeticionesWeb)
        hilo = Thread(target=servidor.serve_forever, daemon=True)
        hilo.start()
        base = f'http://127.0.0.1:{servidor.server_port}'
        try:
            for ruta, tipo in [('/', 'text/html'), ('/app.css', 'text/css'), ('/app.js', 'text/javascript')]:
                with urlopen(base + ruta, timeout=5) as respuesta:
                    self.assertEqual(respuesta.status, 200)
                    self.assertIn(tipo, respuesta.headers['Content-Type'])
                    self.assertTrue(respuesta.read())
            req = Request(base + '/api/simular', data=json.dumps({'comparar': True}).encode(), headers={'Content-Type': 'application/json'})
            with urlopen(req, timeout=10) as respuesta:
                self.assertEqual(len(json.load(respuesta)['resultados']), 4)
            for ruta, cuerpo, codigo in [('/api/simular', b'{', 400), ('/api/simular', b'[]', 400),
                                         ('/api/desconocida', b'{}', 404)]:
                with self.assertRaises(HTTPError) as error:
                    urlopen(Request(base + ruta, data=cuerpo), timeout=5)
                self.assertEqual(error.exception.code, codigo)
            with self.assertRaises(HTTPError) as error:
                urlopen(base + '/../README.md', timeout=5)
            self.assertEqual(error.exception.code, 404)
        finally:
            servidor.shutdown()
            hilo.join()
            servidor.server_close()


if __name__ == '__main__':
    unittest.main()
