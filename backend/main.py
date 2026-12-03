from fastapi import FastAPI, Depends
from database import get_db
import MySQLdb

app = FastAPI()

@app.get("/users")
def get_users(db=Depends(get_db)):
  cursor = db.cursor(MySQLdb.cursors.DictCursor)

  try:
    cursor.execute("SELECT * FROM users")
    return cursor.fetchall()
  finally:
    cursor.close()



