import os 
import MySQLdb
from dotenv import load_dotenv

load_dotenv()

DB_CONFIG = {
  "host" : os.getenv("DB_HOST"),
  "user" : os.getenv("DB_USER"),
  "passwd" : os.getenv("DB_PASSWORD"),
  "db" : os.getenv("DB_NAME"),
  "port" : int(os.getenv("DB_PORT",3306))
}

def get_db():
  db = MySQLdb.connect(**DB_CONFIG)

  try:
    yield db
  finally:
    db.close()

