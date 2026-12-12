"""Optional same-origin sync API. Bind only to a loopback interface."""
import hashlib
import json
import os
import re
import secrets
from pathlib import Path

import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from argon2.low_level import Type
from flask import Flask, request, jsonify
from psycopg.types.json import Jsonb
from werkzeug.exceptions import HTTPException

app = Flask(__name__)
app.config.update(MAX_CONTENT_LENGTH=2_000_000)
origin = os.environ["NQL_ORIGIN"]
web = Path(os.environ.get("NQL_WEB", "../web"))
cookie = "__Host-nql"
passwords = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1, type=Type.ID)
dummy = passwords.hash(secrets.token_urlsafe(32))
games = {}
for name in ("demo", "leonida", "vale"):
    game = json.loads((web / (name + ".json")).read_text())
    games[game["id"]] = game["steps"]
games["leonida-ultimate"] = games["leonida"]
demo = json.loads((web / "locales.json").read_text())["en"]["steps"]


def connect():
    return psycopg.connect("dbname=noquestleft connect_timeout=3", options="-c statement_timeout=5000")


def digest(value):
    return hashlib.sha256(value.encode()).digest()


def valid_save(game, value):
    if not isinstance(value, dict) or set(value) - {"campaign","version","cursor","checked","visits"}:
        return False
    if not isinstance(game, str) or game not in games or value.get("campaign") != game:
        return False
    steps = games[game]
    cursor, checked, visits = value.get("cursor"), value.get("checked"), value.get("visits", [])
    if type(value.get("version")) is not int or value["version"] != 1:
        return False
    if type(cursor) is not int or not 0 <= cursor <= len(steps):
        return False
    for rows, limit in [(checked, 500), (visits, 12000)]:
        if not isinstance(rows, list) or len(rows) > limit:
            return False
        if any(not isinstance(v, str) or not 0 < len(v) <= 150 or "\x00" in v for v in rows):
            return False
        if len(set(rows)) != len(rows):
            return False
    done = set(checked)
    past = {s["id"] for s in steps[:cursor]}
    allowed = set()
    for step in steps[:cursor+1]:
        sid = step["id"]
        if game == "mar-de-vidro-v1":
            tasks = [{"id":f"{sid}/{i}", "deadline":sid} for i in range(len(demo[sid].get("checks", [])))]
        else:
            tasks = step["tasks"]
        for task in tasks:
            if task.get("ultimate") and game != "leonida-ultimate":
                continue
            ident = task["id"]
            allowed.add(ident)
            if task["deadline"] in past and ident not in done:
                return False
            if ident in done and not done.issuperset(task.get("requires", [])):
                return False
    return done <= allowed


@app.before_request
def check_origin():
    if request.headers.get("X-NQL") != "1":
        return {"error":"origin"}, 403
    if request.method != "GET":
        if request.headers.get("Origin") != origin or request.mimetype != "application/json":
            return {"error":"origin"}, 403
    if request.path != "/api/save" and (request.content_length or 0) > 4096:
        return {"error":"size"}, 413


@app.after_request
def secure(response):
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.errorhandler(HTTPException)
def failed(error):
    return {"error":"request"}, error.code


def auth(db):
    token = request.cookies.get(cookie, "")
    if not token:
        return None
    return db.execute("""SELECT a.id,a.username FROM player.sessions s JOIN player.accounts a
        ON a.id=s.owner WHERE s.token=%s AND expires>now()""", (digest(token),)).fetchone()


def allowed(db, action, limit, seconds):
    # The proxy replaces this header. Store only short-lived bucket hashes.
    key = digest(action + "/" + request.headers.get("X-NQL-IP", request.remote_addr))
    row = db.execute("""INSERT INTO player.limits AS l VALUES (%s,1,now()+%s*interval '1 second')
        ON CONFLICT(bucket) DO UPDATE SET
        count=CASE WHEN l.expires<=now() THEN 1 ELSE l.count+1 END,
        expires=CASE WHEN l.expires<=now() THEN excluded.expires ELSE l.expires END
        RETURNING count""", (key, seconds)).fetchone()
    return row[0] <= limit


@app.get("/api/session")
def session():
    if not request.cookies.get(cookie):
        return {"account":None}
    with connect() as db:
        user = auth(db)
        if not user:
            return {"account":None}
        saves = {k:{"revision":v,"data":p} for k,v,p in db.execute(
            "SELECT game,revision,payload FROM player.saves WHERE owner=%s", (user[0],))}
        return {"account":str(user[0]),"username":user[1],"saves":saves}


def verify(stored, password):
    try:
        return passwords.verify(stored, password)
    except VerifyMismatchError:
        return False


@app.post("/api/register")
@app.post("/api/login")
def login():
    data = request.get_json()
    if not isinstance(data, dict):
        return {"error":"invalid"}, 400
    name, password = data.get("username"), data.get("password")
    if (not isinstance(name,str) or not re.fullmatch("[a-zA-Z0-9_-]{3,32}",name)
            or not isinstance(password,str) or not 15 <= len(password) <= 128):
        return {"error":"invalid"}, 400
    with connect() as db:
        if not allowed(db, "auth", 16, 300):
            return {"error":"limited"}, 429
        if auth(db):
            return {"error":"session"},409
        if request.path.endswith("/register"):
            if not allowed(db, "new", 6, 3600):
                return {"error":"limited"}, 429
            user = db.execute("""INSERT INTO player.accounts(username,digest) VALUES (%s,%s)
                ON CONFLICT DO NOTHING RETURNING id""", (name.lower(),passwords.hash(password))).fetchone()
            if not user:
                return {"error":"taken"},409
        else:
            user = db.execute("SELECT id,digest FROM player.accounts WHERE username=%s",(name.lower(),)).fetchone()
            if not verify(user[1] if user else dummy, password) or not user:
                return {"error":"credentials"},401
        token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO player.sessions(token,owner) VALUES (%s,%s)",(digest(token),user[0]))
        response = jsonify(ok=True)
        response.set_cookie(cookie,token,max_age=2592000,secure=True,httponly=True,samesite="Lax",path="/")
        return response


@app.post("/api/logout")
@app.post("/api/delete")
def logout():
    data = request.get_json()
    with connect() as db:
        user = auth(db)
        if user and (not isinstance(data,dict) or str(user[0])!=data.get("account")):
            return {"error":"session"},409
        if request.path.endswith("/delete"):
            if not user:
                return {"error":"session"},401
            if not allowed(db,"auth",16,300):
                return {"error":"limited"},429
            password = data.get("password")
            row = db.execute("SELECT digest FROM player.accounts WHERE id=%s",(user[0],)).fetchone()
            if not isinstance(password,str) or not row or not verify(row[0],password):
                return {"error":"credentials"},401
            db.execute("DELETE FROM player.accounts WHERE id=%s",(user[0],))
        else:
            db.execute("DELETE FROM player.sessions WHERE token=%s",(digest(request.cookies.get(cookie,"")),))
        response = jsonify(ok=True)
        response.delete_cookie(cookie,path="/",secure=True,httponly=True,samesite="Lax")
        return response


@app.post("/api/save")
def save():
    data = request.get_json()
    if not isinstance(data,dict):
        return {"error":"invalid"},400
    game, rev, payload = data.get("game"),data.get("revision"),data.get("data")
    with connect() as db:
        user = auth(db)
        if not user or str(user[0]) != data.get("account"):
            return {"error":"session"},401
        if not allowed(db,"save",300,60):
            return {"error":"limited"},429
        if type(rev) is not int or not 0 <= rev < 2**62 or not valid_save(game,payload):
            return {"error":"invalidSave"},422
        if rev == 0:
            row = db.execute("""INSERT INTO player.saves(owner,game,revision,payload)
                VALUES (%s,%s,1,%s) ON CONFLICT DO NOTHING RETURNING revision""",
                (user[0],game,Jsonb(payload))).fetchone()
        else:
            row = db.execute("""UPDATE player.saves SET revision=revision+1,payload=%s
                WHERE owner=%s AND game=%s AND revision=%s RETURNING revision""",
                (Jsonb(payload),user[0],game,rev)).fetchone()
        if row:
            return {"revision":row[0]}
        current = db.execute("SELECT revision,payload FROM player.saves WHERE owner=%s AND game=%s",
                             (user[0],game)).fetchone()
        if current and current[1]==payload:
            return {"revision":current[0]}
        if not current:
            return {"error":"session"},401
        return {"error":"conflict","revision":current[0],"data":current[1]},409
