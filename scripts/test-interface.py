"""Recette locale de out/. Prérequis : playwright Python et Chromium sur le PATH."""
import json
import re
import shutil
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import perf_counter

from playwright.sync_api import expect, sync_playwright


class StaticFiles(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # Le navigateur a annulé le préchargement pendant la navigation.

    def log_message(self, *args):
        pass


def run():
    root = Path("out").resolve(strict=True)
    pages = sorted(path.parent.relative_to(root).as_posix() for path in root.rglob("index.html")
                   if not path.parent.name.startswith("_"))
    assert "nutrition" in pages
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=str(root)))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"

    def offline(route):
        url = route.request.url
        if url == origin + "/api/auth/config":
            data = {"available": False}
        elif url == origin + "/api/session":
            data = {"authenticated": True, "user": {"id": "fiction", "email": "fictif@example.invalid"}}
        elif url.startswith(origin + "/api/"):
            return route.fulfill(status=503, json={"error": "Service de recette hors ligne"})
        elif url.startswith(origin + "/"):
            return route.continue_()
        else:
            return route.abort()
        route.fulfill(content_type="application/json", body=json.dumps(data))

    try:
        with sync_playwright() as automation:
            browser = automation.chromium.launch(executable_path=shutil.which("chromium"))
            for width in (375, 768, 1280):
                page = browser.new_page(viewport={"width": width, "height": 900})
                page.route("**/*", offline)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                timings = {}
                for path in pages:
                    start = perf_counter()
                    response = page.goto(f"{origin}/{path}/")
                    assert response.ok, (path, response.status)
                    expect(page.locator("main").first).to_be_visible()
                    expect(page.get_by_text("Ouverture de ton espace Diabia…")).to_have_count(0)
                    timings[path] = round((perf_counter() - start) * 1000)
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, path)
                page.goto(origin + "/nutrition/")
                page.locator("#food-search").fill("fenouil")
                photo = page.get_by_role("img", name="Photographie illustrative : Fenouil, cru")
                expect(photo).to_have_attribute("src", "/foods/ciqual-20028.jpg")
                photo.scroll_into_view_if_needed()
                page.wait_for_function(
                    """() => {
                        const image = document.querySelector('img[src="/foods/ciqual-20028.jpg"]');
                        return image?.complete && image.naturalWidth > 0;
                    }"""
                )
                page.get_by_text("Photographies et crédits", exact=True).click()
                expect(page.get_by_role("link", name="Fenouil, cru", exact=True)).to_have_attribute(
                    "href", "https://commons.wikimedia.org/wiki/File:Fennel_bulb.jpg"
                )
                page.locator("#food-search").fill("oeuf")
                choice = page.locator(".nutrition-food-choice").first
                expect(choice).to_contain_text(re.compile("œuf|oeuf", re.I))
                choice.click()
                portion = page.locator(".nutrition-portion input").first
                portion.fill("150")
                expect(page.locator(".nutrition-total strong")).to_contain_text("g")
                page.get_by_text("Utiliser les glucides de l’étiquette").click()
                page.get_by_label("Glucides de l’étiquette").fill("20")
                expect(page.locator(".nutrition-total strong")).to_have_text("30 g")
                portion.fill("0")
                expect(page.locator(".nutrition-total strong")).to_have_text("Indisponible")
                page.goto(origin + "/profile/")
                expect(page.get_by_role("link", name="Mentions légales")).to_have_attribute("href", "/legal/")
                page.get_by_text("Exporter une sauvegarde chiffrée", exact=True).click()
                page.get_by_label("Phrase secrète", exact=True).fill("phrase de sauvegarde fictive")
                page.get_by_label("Confirmer la phrase secrète").fill("phrase de sauvegarde fictive")
                with page.expect_download() as download:
                    page.get_by_role("button", name="Chiffrer et télécharger").click()
                file = download.value.path()
                assert json.loads(file.read_text())["format"] == "diabia-aes-gcm-v1"
                page.get_by_label("Choisir un export JSON Diabia à restaurer").set_input_files(file)
                page.get_by_label("Phrase secrète", exact=True).fill("phrase de sauvegarde fictive")
                page.get_by_role("button", name="Ouvrir le fichier").click()
                expect(page.get_by_role("dialog")).to_be_visible()
                page.get_by_role("button", name="Restaurer la sauvegarde", exact=True).click()
                expect(page.get_by_text("Sauvegarde restaurée dans ce navigateur.")).to_be_visible()
                page.goto(origin + "/assistant/")
                page.get_by_role("button", name="Lire l’exemple local").click()
                expect(page.get_by_text("Exemple local ·", exact=False)).to_contain_text("100")
                assert not errors, errors
                print(f"{width}px : {len(pages)} routes et parcours nutrition validés", flush=True)
                slowest = max(timings, key=timings.get)
                print(f"Ouverture locale la plus lente : {slowest} ({timings[slowest]} ms)", flush=True)
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    run()
