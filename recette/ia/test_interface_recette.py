import http.client
import json
import threading
import unittest

from interface import serveur


class InterfaceTest(unittest.TestCase):
    def test_origine_session_et_taille(self):
        recus = []
        httpd, url = serveur(lambda: [], lambda q: recus.append(q) or {"texte": "ok"})
        fil = threading.Thread(target=httpd.serve_forever)
        fil.start()
        client = http.client.HTTPConnection("127.0.0.1", httpd.server_port)
        headers = {
            "Authorization": "Bearer " + url.split("#")[1],
            "Origin": url.split("/#")[0],
            "Content-Type": "application/json",
        }

        def appel(methode, corps, h):
            client.request(methode, "/fil", corps, h)
            r = client.getresponse()
            r.read()
            return r.status

        try:
            self.assertEqual(appel("GET", None, {}), 403)
            self.assertEqual(appel("GET", None, headers), 200)
            data = json.dumps({"question": "Quels sont les extrêmes fictifs ?"})
            self.assertEqual(
                appel("POST", data, {**headers, "Origin": "https://example.invalid"}),
                403,
            )
            self.assertEqual(
                appel("POST", data, {**headers, "Host": "example.invalid"}), 403
            )
            self.assertEqual(appel("POST", "x" * 6001, headers), 413)
            self.assertEqual(appel("POST", data, headers), 200)
            self.assertEqual(recus, ["Quels sont les extrêmes fictifs ?"])
        finally:
            client.close()
            httpd.shutdown()
            httpd.server_close()
            fil.join()
