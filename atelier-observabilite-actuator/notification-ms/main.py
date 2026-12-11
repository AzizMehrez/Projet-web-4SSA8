import os
from contextlib import asynccontextmanager

import py_eureka_client.eureka_client as eureka_client
import uvicorn
from fastapi import FastAPI

SERVICE_NAME = "notification"
SERVICE_VERSION = "1.0.0"

# Le port est lu depuis PORT pour pouvoir lancer plusieurs instances
PORT = int(os.getenv("PORT", "8084"))
HOST = os.getenv("HOST", "127.0.0.1")
EUREKA_SERVER = os.getenv("EUREKA_SERVER", "http://localhost:8761/eureka")
BASE_URL = f"http://{HOST}:{PORT}"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Enregistrement dans Eureka au demarrage, avec les URL de sante et de statut
    await eureka_client.init_async(
        eureka_server=EUREKA_SERVER,
        app_name="NOTIFICATION",
        instance_host=HOST,
        instance_ip=HOST,
        instance_port=PORT,
        instance_id=f"{HOST}:{SERVICE_NAME}:{PORT}",
        home_page_url=f"{BASE_URL}/",
        health_check_url=f"{BASE_URL}/health",
        status_page_url=f"{BASE_URL}/info",
    )
    yield
    # Desinscription a l'arret
    await eureka_client.stop_async()


app = FastAPI(title="Notification", version=SERVICE_VERSION, lifespan=lifespan)


@app.get("/api/notifications/hello")
def hello():
    return {"service": SERVICE_NAME, "message": "Hello from Notification", "port": PORT}


@app.get("/health")
def health():
    """Endpoint de sante (equivalent de /actuator/health)."""
    return {"status": "UP"}


@app.get("/info")
def info():
    """Endpoint d'information (equivalent de /actuator/info)."""
    return {
        "app": {
            "name": SERVICE_NAME,
            "version": SERVICE_VERSION,
            "description": "Microservice de notifications (Python / FastAPI)",
        }
    }


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=PORT)
