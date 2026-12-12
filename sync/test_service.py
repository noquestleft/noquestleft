"""Database-free contract tests for the optional account service."""
import unittest

from service import app, games, valid_save


class SyncTests(unittest.TestCase):
    def test_origin(self):
        client = app.test_client()
        self.assertEqual(client.get("/api/session").status_code, 403)
        response = client.get("/api/session", headers={"X-NQL": "1"})
        self.assertEqual(response.json, {"account": None})
        self.assertIn("no-store", response.headers["Cache-Control"])
        headers = {"X-NQL": "1", "Origin": "https://untrusted.invalid"}
        self.assertEqual(client.post("/api/save", json={}, headers=headers).status_code, 403)

    def test_campaign_contract(self):
        for game, steps in games.items():
            data = dict(campaign=game, version=1, cursor=0, checked=[])
            self.assertTrue(valid_save(game, data))
            for bad in (True, -1, len(steps) + 1, len(steps)):
                self.assertFalse(valid_save(game, dict(data, cursor=bad)))
            self.assertFalse(valid_save(game, dict(data, checked=["unknown"])))
            self.assertFalse(valid_save(game, dict(data, campaign="other")))
            if game.startswith("leonida") or game == "vale":
                data["cursor"] = len(steps)
                data["checked"] = [row["id"] for step in steps for row in step["tasks"]
                                   if game.endswith("-ultimate") or not row.get("ultimate")]
                self.assertTrue(valid_save(game, data))
