import os
from contextlib import asynccontextmanager

import py_eureka_client.eureka_client as eureka_client
import uvicorn
from fastapi import FastAPI

# Le port est lu depuis PORT pour pouvoir lancer plusieurs instances
PORT = int(os.getenv("PORT", "8084"))
HOST = os.getenv("HOST", "127.0.0.1")
EUREKA_SERVER = os.getenv("EUREKA_SERVER", "http://localhost:8761/eureka")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Enregistrement dans Eureka au demarrage
    await eureka_client.init_async(
        eureka_server=EUREKA_SERVER,
        app_name="NOTIFICATION",
        instance_host=HOST,
        instance_ip=HOST,
        instance_port=PORT,
        instance_id=f"{HOST}:notification:{PORT}",
    )
    yield
    # Desinscription a l'arret
    await eureka_client.stop_async()


app = FastAPI(title="Notification", lifespan=lifespan)


@app.get("/api/notifications/hello")
def hello():
    return {"service": "notification", "message": "Hello from Notification", "port": PORT}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=PORT)
