import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

SERVICE_TOKEN = os.getenv("VISION_SERVICE_TOKEN", "smartguard-vision-dev-token")
BACKEND_BASE_URL = os.getenv("SMARTGUARD_API_URL", "http://localhost:8080/api")
PUBLIC_BASE_URL = os.getenv("VISION_PUBLIC_BASE_URL", "http://127.0.0.1:8090")

# Timeouts curtos: evita a API/Electron abortarem com "Sem conexão / Tailscale"
OPEN_TIMEOUT_SECONDS = float(os.getenv("RTSP_OPEN_TIMEOUT_SECONDS", "8"))
READ_TIMEOUT_SECONDS = float(os.getenv("RTSP_READ_TIMEOUT_SECONDS", "5"))
HEARTBEAT_SECONDS = float(os.getenv("RTSP_HEARTBEAT_SECONDS", "5"))
RECONNECT_DELAY_SECONDS = float(os.getenv("RTSP_RECONNECT_DELAY_SECONDS", "3"))

# Maior = menos CPU (padrão 8 ≈ 2–4 inferências/s por câmera em stream típico)
DETECTION_EVERY_N_FRAMES = int(os.getenv("DETECTION_EVERY_N_FRAMES", "8"))
YOLO_MODEL = os.getenv("YOLO_MODEL", "yolov8n.pt")
YOLO_POSE_MODEL = os.getenv("YOLO_POSE_MODEL", "yolov8n-pose.pt")
# Resolução de inferência (416 equilibra precisão × calor no Mac)
YOLO_IMGSZ = int(os.getenv("YOLO_IMGSZ", "416"))
# Confiança mais alta = menos falso positivo
YOLO_CONFIDENCE = float(os.getenv("YOLO_CONFIDENCE", "0.50"))
DWELL_SECONDS = float(os.getenv("DWELL_SECONDS", "12"))
ALERT_COOLDOWN_SECONDS = float(os.getenv("ALERT_COOLDOWN_SECONDS", "45"))

# Fase C — comportamento (defaults mais sensíveis para loja/teste)
LOITERING_SECONDS = float(os.getenv("LOITERING_SECONDS", "12"))
LOITERING_MAX_DISPLACEMENT_PX = float(os.getenv("LOITERING_MAX_DISPLACEMENT_PX", "90"))
LOITERING_RECENT_PATH_PX = float(os.getenv("LOITERING_RECENT_PATH_PX", "120"))
MIN_TRACK_HITS = int(os.getenv("MIN_TRACK_HITS", "5"))
CONCEALMENT_MIN_FRAMES = int(os.getenv("CONCEALMENT_MIN_FRAMES", "4"))
CONCEALMENT_WRIST_TO_HIP_RATIO = float(os.getenv("CONCEALMENT_WRIST_TO_HIP_RATIO", "0.38"))
CONCEALMENT_MIN_SCORE = float(os.getenv("CONCEALMENT_MIN_SCORE", "0.60"))
CONCEALMENT_KEYPOINT_CONF = float(os.getenv("CONCEALMENT_KEYPOINT_CONF", "0.35"))
# Presença estável na loja → alerta auxiliar (sobe para a nuvem com Gateway→Nuvem)
PERSON_ALERT_ENABLED = os.getenv("PERSON_ALERT_ENABLED", "true").lower() in {"1", "true", "yes"}
# Mais alto = menos alerta (mais assertivo / menos falso positivo)
MIN_ALERT_CONFIDENCE = float(os.getenv("MIN_ALERT_CONFIDENCE", "0.55"))

# Catálogo estendido
PASSING_MIN_DISPLACEMENT_PX = float(os.getenv("PASSING_MIN_DISPLACEMENT_PX", "180"))
PASSING_MIN_PATH_PX = float(os.getenv("PASSING_MIN_PATH_PX", "140"))
RAPID_PATH_PX = float(os.getenv("RAPID_PATH_PX", "260"))
CROUCH_MIN_FRAMES = int(os.getenv("CROUCH_MIN_FRAMES", "4"))
CARRYING_MIN_FRAMES = int(os.getenv("CARRYING_MIN_FRAMES", "6"))
CARRYING_MIN_SCORE = float(os.getenv("CARRYING_MIN_SCORE", "0.60"))
PICKUP_MIN_FRAMES = int(os.getenv("PICKUP_MIN_FRAMES", "4"))

EVIDENCE_DIR = os.getenv(
    "EVIDENCE_DIR",
    str(Path(__file__).resolve().parents[1] / "data" / "evidence"),
)
# Fotos/clips de evidência locais — alinhado à retenção da API (padrão 7 dias)
EVIDENCE_RETENTION_DAYS = int(os.getenv("EVIDENCE_RETENTION_DAYS", os.getenv("ALERT_RETENTION_DAYS", "7")))
DETECTION_ENABLED = os.getenv("DETECTION_ENABLED", "true").lower() in {"1", "true", "yes"}

# Clip de evidência (~últimos N segundos antes do alerta)
EVIDENCE_CLIP_SECONDS = float(os.getenv("EVIDENCE_CLIP_SECONDS", "8"))
EVIDENCE_CLIP_FPS = float(os.getenv("EVIDENCE_CLIP_FPS", "6"))
