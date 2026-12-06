"""Debounced article notes from persisted reading exchanges."""
import json
import logging
import re
from pathlib import Path
from time import sleep, time

from backend.config import reader_deepseek_key
from backend.database.connection import connect
from backend.services import llm, store

PROMPT = Path(__file__).resolve().parents[1] / "prompts" / "article-note-summary.md"
TRIVIAL = {"你好", "您好", "好的", "好", "谢谢", "谢谢你", "嗯", "收到", "了解", "ok"}


def enqueue(user_id, article_id, text, assistant_id):
    if not article_id or not re.search(r"\w", text) or re.sub(r"[\W_]", "", text.lower()) in TRIVIAL:
        return
    with connect() as db:
        db.execute("""
            INSERT INTO article_notes(user_id, content_id, revision, due, status)
            SELECT ?, ?, ?, ?, 'pending' WHERE EXISTS (
                SELECT 1 FROM reading_history WHERE user_id=? AND content_id=?
            )
            ON CONFLICT(user_id, content_id) DO UPDATE SET
                revision=excluded.revision, due=excluded.due, status='pending'
        """, (user_id, article_id, assistant_id, time() + 40, user_id, article_id))


def queue_existing(user_id, article_id):
    """Queue one explicitly opened article with a saved reader exchange."""
    with connect() as db:
        if db.execute("SELECT 1 FROM article_notes WHERE user_id=? AND content_id=?", (user_id, article_id)).fetchone():
            return
        rows = db.execute("""
            SELECT id, role, content, session_id FROM messages
            WHERE user_id=? AND content_id=? ORDER BY created_at DESC,rowid DESC
        """, (user_id, article_id)).fetchall()
    replies = {}
    for row in rows:
        session = row["session_id"]
        if row["role"] == "assistant":
            replies[session] = row["id"]
        elif row["role"] == "user" and session in replies:
            text = row["content"]
            if text and re.search(r"\w", text) and re.sub(r"[\W_]", "", text.lower()) not in TRIVIAL:
                enqueue(user_id, article_id, text, replies[session])
                return


def process_one():
    with connect() as db:
        job = db.execute("""
            SELECT * FROM article_notes WHERE status IN ('pending', 'running', 'failed')
            AND due<=? ORDER BY due LIMIT 1
        """, (time(),)).fetchone()
        if job is None:
            return
        user, article, revision = (job[key] for key in ("user_id", "content_id", "revision"))
        key = (user, article, revision)
        claimed = db.execute("""
            UPDATE article_notes SET status='running', due=?
            WHERE user_id=? AND content_id=? AND revision=? AND due<=?
        """, (time() + 120, *key, time())).rowcount
        if not claimed:
            return
        title = db.execute("""SELECT title FROM reading_history
            WHERE user_id=? AND content_id=? ORDER BY opened_at DESC LIMIT 1""", (user, article)).fetchone()
        messages = [dict(row) for row in db.execute("""
            SELECT id, session_id, role, content FROM messages WHERE user_id=? AND content_id=?
            AND role IN ('assistant','user') ORDER BY created_at,rowid
        """, (user, article))]
        notes = [dict(row) for row in db.execute("""
            SELECT note_id, original_text, note_text, record_mode FROM notes
            WHERE user_id=? AND content_id=? ORDER BY created_at,rowid
        """, (user, article))]

    token = reader_deepseek_key.set(store.reader_model_key(user))
    try:
        summary = None
        if title and any(message["role"] == "user" for message in messages):
            raw, provider = llm.complete([
                {"role": "system", "content": PROMPT.read_text(encoding="utf-8")},
                {"role": "user", "content": json.dumps({
                    "title": title["title"], "messages": messages, "notes": notes,
                    "priorSummary": job["summary"],
                }, ensure_ascii=False)},
            ], temperature=0.3, max_tokens=250, response_format={"type": "json_object"})
            if not raw:
                raise ValueError(provider)
            result = json.loads(raw)
            if not isinstance(result, dict) or type(result.get("shouldGenerate")) is not bool:
                raise ValueError("invalid decision")
            if result["shouldGenerate"]:
                summary = result.get("summary")
                if not isinstance(summary, str) or not 2 <= len(summary.strip()) <= 120 or re.search(r"[\r\n`#{}]", summary):
                    raise ValueError("invalid summary")
                summary = summary.strip()
        with connect() as db:
            db.execute("""
                UPDATE article_notes SET status=?, summary=COALESCE(?,summary),
                source_messages=CASE WHEN ? IS NULL THEN source_messages ELSE ? END,
                generated_at=CASE WHEN ? IS NULL THEN generated_at ELSE CURRENT_TIMESTAMP END
                WHERE user_id=? AND content_id=? AND revision=? AND status='running'
            """, ("success" if summary else "skipped", summary, summary,
                  json.dumps([m["id"] for m in messages]), summary, *key))
    except (ValueError, TypeError):
        logging.warning("Article note generation failed")
        with connect() as db:
            db.execute("""
                UPDATE article_notes SET status='failed', due=?
                WHERE user_id=? AND content_id=? AND revision=? AND status='running'
            """, (time() + 900, *key))
    finally:
        reader_deepseek_key.reset(token)


def run_worker():
    while True:
        try:
            process_one()
        except Exception:
            logging.exception("Article note worker failed")
        sleep(5)
