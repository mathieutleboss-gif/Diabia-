"""Recette locale de out/. Prérequis : playwright Python et Chromium sur le PATH."""
import json
import os
import re
import shutil
from subprocess import Popen, PIPE
from pathlib import Path
from time import perf_counter

from playwright.sync_api import expect, sync_playwright


def run():
    root = Path("out").resolve(strict=True)
    pages = sorted(path.parent.relative_to(root).as_posix() for path in root.rglob("index.html")
                   if not path.parent.name.startswith("_"))
    assert "nutrition" in pages
    server = Popen(["node", "scripts/serve-test-worker.mjs"], stdout=PIPE, text=True)
    origin = f"http://127.0.0.1:{int(server.stdout.readline())}"

    def offline(route):
        url = route.request.url
        if url == origin + "/api/auth/config":
            data = {"available": False, "proxyAvailable": True}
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
                violations = []
                page.expose_function("recordPolicyViolation", lambda directive: violations.append(directive))
                page.add_init_script("document.addEventListener('securitypolicyviolation', e => window.recordPolicyViolation(e.effectiveDirective))")
                timings = {}
                for path in pages:
                    start = perf_counter()
                    response = page.goto(f"{origin}/{path}/")
                    policy = response.headers["content-security-policy"]
                    scripts = next(part for part in policy.split(";") if part.strip().startswith("script-src "))
                    assert "'unsafe-inline'" not in scripts and "'sha256-" in scripts, path
                    assert response.ok, (path, response.status)
                    expect(page.locator("main").first).to_be_visible()
                    expect(page.get_by_text("Ouverture de ton espace Diabia…")).to_have_count(0)
                    timings[path] = round((perf_counter() - start) * 1000)
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, path)
                page.goto(origin + "/nutrition/")
                page.locator("#food-search").fill("fenouil")
                photo = page.get_by_role("img", name="Photographie illustrative : Fenouil, cru")
                expect(photo).to_have_attribute("src", origin + "/foods/ciqual-20028.jpg")
                photo.scroll_into_view_if_needed()
                page.wait_for_function(
                    """() => {
                        const image = document.querySelector('img[src$="/foods/ciqual-20028.jpg"]');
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
                if os.getenv("NEXT_PUBLIC_DIABIA_COFFRE_RECETTE") == "1":
                    secret = "phrase du coffre fictif"
                    page.get_by_label("Phrase du coffre").fill(secret)
                    with page.expect_download() as vault_backup:
                        page.get_by_role("button", name="Télécharger la copie chiffrée").click()
                    page.get_by_label("Copie de récupération").set_input_files(vault_backup.value.path())
                    page.get_by_label("Phrase du coffre").fill(secret)
                    page.get_by_role("button", name="Préparer la copie IndexedDB").click()
                    expect(page.get_by_text("Copie chiffrée préparée.", exact=False)).to_be_visible()
                    page.get_by_label("Phrase du coffre").fill(secret)
                    page.get_by_role("button", name="Déverrouiller le coffre", exact=True).click()
                    expect(page.get_by_text("Copie IndexedDB déchiffrée et authentifiée.")).to_be_visible()
                    page.get_by_role("button", name="Verrouiller le coffre", exact=True).click()
                    expect(page.get_by_role("button", name="Verrouiller le coffre", exact=True)).to_be_disabled()
                page.goto(origin + "/assistant/")
                page.get_by_label("Ta question").fill("Quelle moyenne du jour ?")
                page.get_by_role("button", name="Envoyer", exact=True).click()
                expect(page.get_by_role("log")).to_contain_text("124,5 mg/dL")
                page.get_by_role("button", name="Et le mois ?").click()
                expect(page.get_by_role("log")).to_contain_text("60 mesures fictives")
                premier = page.get_by_role("log").locator("article").first
                premier.locator("summary").click()
                with page.expect_download() as csv:
                    premier.get_by_role("button", name="Exporter les mesures du graphique (CSV)").click()
                assert len(csv.value.path().read_text().splitlines()) == 3
                with page.expect_download() as summary:
                    page.get_by_role("button", name="Exporter la synthèse fictive").click()
                assert "60 mesures fictives" in summary.value.path().read_text()
                page.get_by_text("Sauvegarder ou retrouver une conversation").click()
                secret_chat = "phrase fictive de recette"
                page.get_by_label("Phrase de la conversation").fill(secret_chat)
                with page.expect_download() as archive_chat:
                    page.get_by_role("button", name="Télécharger la conversation chiffrée").click()
                assert "Quelle moyenne" not in archive_chat.value.path().read_text()
                expect(page.get_by_text("Copie chiffrée prête.")).to_be_visible()
                page.get_by_role("button", name="Nouvelle conversation").click()
                expect(page.get_by_role("log")).to_be_empty()
                page.get_by_label("Conversations", exact=True).select_option("1")
                expect(page.get_by_role("log")).to_contain_text("124,5")
                page.get_by_role("button", name="Supprimer cette conversation").click()
                expect(page.get_by_role("log")).to_be_empty()
                page.get_by_label("Phrase de la conversation").fill(secret_chat)
                page.get_by_label("Restaurer une conversation chiffrée").set_input_files(archive_chat.value.path())
                expect(page.get_by_text("Conversation restaurée.")).to_be_visible()
                expect(page.get_by_role("log")).to_contain_text("60 mesures fictives")
                page.get_by_role("button", name="Lire l’exemple local").click()
                expect(page.get_by_text("Exemple local ·", exact=False)).to_contain_text("100")
                page.goto(origin + "/account/reset-password/#token_hash=preuve-fictive&type=recovery")
                password = page.get_by_label("Nouveau mot de passe", exact=True)
                confirmation = page.get_by_label("Confirmer le mot de passe", exact=True)
                expect(password).to_be_visible()
                expect(page).to_have_url(origin + "/account/reset-password/")
                submissions = []

                def reset(route):
                    submissions.append(route.request.post_data_json)
                    return route.fulfill(json={"ok": True})

                page.route(origin + "/api/auth/password", reset)
                password.fill("mot-de-passe-de-recette")
                confirmation.fill("confirmation-differente")
                page.get_by_role("button", name="Enregistrer le nouveau mot de passe").click()
                expect(page.locator("main").get_by_role("alert")).to_contain_text("ne correspondent pas")
                assert submissions == []
                confirmation.fill("mot-de-passe-de-recette")
                page.get_by_role("button", name="Enregistrer le nouveau mot de passe").click()
                expect(page.get_by_text("Ton accès est confirmé.")).to_be_visible()
                assert submissions == [{"token_hash": "preuve-fictive", "password": "mot-de-passe-de-recette",
                                        "confirmation": "mot-de-passe-de-recette"}]
                page.reload()
                expect(page.locator("main").get_by_role("alert")).to_contain_text("absent")
                assert not violations, violations
                assert not errors, errors
                print(f"{width}px : {len(pages)} routes et parcours nutrition validés", flush=True)
                slowest = max(timings, key=timings.get)
                print(f"Ouverture locale la plus lente : {slowest} ({timings[slowest]} ms)", flush=True)
                page.close()
            page = browser.new_page()
            page.route("**/*", offline)
            page.route(origin + "/api/auth/config", lambda route: route.fulfill(
                json={"available": True, "syncAvailable": False, "proxyAvailable": False}))
            page.route(origin + "/api/cloud/session", lambda route: route.fulfill(json={
                "authenticated": True, "provider": "diabia", "syncAvailable": False,
                "user": {"id": "compte-fictif", "email": "compte@example.invalid", "name": "Utilisateur fictif"}}))
            proxy_requests = []
            page.on("request", lambda req: proxy_requests.append(req.url) if req.url == origin + "/api/session" else None)
            page.goto(origin + "/account/")
            expect(page.get_by_role("button", name="Exporter les données en ligne")).to_be_visible()
            page.route(origin + "/api/auth/config", lambda route: route.fulfill(
                json={"available": False, "syncAvailable": False, "proxyAvailable": False}))
            page.reload()
            expect(page.get_by_role("button", name="Continuer dans l’espace local sans compte")).to_be_visible()
            expect(page.get_by_role("link", name="Créer un compte ou se connecter avec ChatGPT")).to_have_count(0)
            assert not proxy_requests
            page.close()
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=10)


if __name__ == "__main__":
    run()
